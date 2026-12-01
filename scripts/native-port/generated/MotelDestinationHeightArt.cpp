#include "MotelRoom.h"
#include "MotelDestination.h"
namespace
{
enum class EDeck { None, Dance, Projection, Inspection, Loading };

EDeck DeckKind(const FMotelLayout::FRoom& R)
{
    using namespace MotelDestination;
    const bool Port=R.Module==FMotelLayout::FerryWing;
    const auto& D=DesignForModule(R.Module,R.District);
    if(D.Section!=ESection::Original)
    {
        if(D.Section==ESection::Terraces || D.Section==ESection::Horseshoe)return EDeck::Dance;
        if(D.Section==ESection::Causeway || D.Section==ESection::Belvedere)return EDeck::Projection;
        if(D.Section==ESection::Basin || D.Section==ESection::Switchyard || D.Section==ESection::Sawtooth)return EDeck::Inspection;
        return EDeck::Loading;
    }
    if(D.Hero==EProp::Bandstand || (!Port && D.Hero==EProp::Piano))return EDeck::Dance;
    if(!Port && (D.Hero==EProp::FilmScreen || D.Hero==EProp::Telescope))return EDeck::Projection;
    if(Port && (D.Hero==EProp::Drydock || D.Hero==EProp::Crane || (D.Hero==EProp::Propeller && D.Building==EBuilding::Vault)))return EDeck::Inspection;
    if(Port && (D.Hero==EProp::SailFrame || D.Hero==EProp::Pallet || D.Hero==EProp::Winch))return EDeck::Loading;
    if(R.Half.X<995. || R.Half.Y<735.)return EDeck::None;
    if(!Port && (D.Building==EBuilding::Court || D.Building==EBuilding::Veranda || D.Route==ERoute::Gallery))return EDeck::Projection;
    if(D.Building==EBuilding::Loft || D.Route==ERoute::Bays || D.Building==EBuilding::Shed)return EDeck::Loading;
    if(Port && (D.Building==EBuilding::Yard || D.Building==EBuilding::Court || D.Route==ERoute::Gallery))return EDeck::Inspection;
    if(D.Route==ERoute::Stage || D.Route==ERoute::Courtside)return EDeck::Dance;
    return EDeck::None;
}
struct FDeckSize { double HalfX,HalfY,Height,Run,Width; };
FDeckSize SizeOf(EDeck Kind)
{
    switch(Kind)
    {
    case EDeck::Dance:return {283,183,84,170,340};
    case EDeck::Projection:return {174,149,146,233,130};
    case EDeck::Inspection:return {122,180,180,317,146};
    case EDeck::Loading:return {273,151,113,329,188};
    default:return {};
    }
}
}

void AMotelRoom::BuildGuardCollision(FVector From,FVector To,const TArray<FMotelInterior::FGuard>& Edges)
{
    const FVector Z=FVector::UpVector,Span=To-From,D=Span.GetSafeNormal2D(),Cross(-D.Y,D.X,0);
    auto* Rail=NewObject<UProceduralMeshComponent>(this);
    Rail->SetupAttachment(RootComponent);Rail->SetMobility(EComponentMobility::Static);
    Rail->SetRelativeLocationAndRotation(From,D.Rotation());Rail->ComponentTags.Add(TEXT("MotelGuard"));
    if(FMath::Abs(Span.Z)<1.)
    {
        const FVector Mid=(From+To)*.5;
        for(const auto& G:Edges)
        {
            if(FVector::DistSquared2D(FMath::ClosestPointOnSegment(Mid,G.A,G.B),Mid)>16.)continue;
            Rail->ComponentTags.Add(FVector::DotProduct(Cross,G.Inward)>0.?TEXT("MotelGuardPositive"):TEXT("MotelGuardNegative"));break;
        }
    }
    Rail->bUseComplexAsSimpleCollision=false;Rail->SetCollisionProfileName(TEXT("BlockAll"));
    Rail->SetCollisionObjectType(ECC_WorldStatic);Rail->SetCollisionResponseToChannel(ECC_Visibility,ECR_Ignore);
    Rail->SetGenerateOverlapEvents(false);Rail->CanCharacterStepUpOn=ECB_No;
    Rail->SetWalkableSlopeOverride(FWalkableSlopeOverride(WalkableSlope_Unwalkable,0.f));
    Rail->SetCanEverAffectNavigation(false);
    TArray<FVector> Vertices;
    for(FVector Base:{-D*1.5,Span+D*1.5})
    {
        Vertices.Add(Base-Cross*4.-Z*4.);Vertices.Add(Base+Cross*4.-Z*4.);
        Vertices.Add(Base-Cross*4.+Z*117.);Vertices.Add(Base+Cross*4.+Z*117.);Vertices.Add(Base+Z*127.);
    }
    for(FVector& Point:Vertices)Point=D.Rotation().UnrotateVector(Point);
    Rail->AddCollisionConvexMesh(Vertices);AddInstanceComponent(Rail);Rail->RegisterComponent();
}

void AMotelRoom::BuildDestinationHeight(int Index)
{
    using F=EFinish;
    const auto& Plan=Interiors[Index];if(Plan.Platforms.IsEmpty())return;
    const EDeck Kind=DeckKind(Layout.Rooms[Index]);
    const bool Dance=Kind==EDeck::Dance,Projection=Kind==EDeck::Projection,Loading=Kind==EDeck::Loading;
    const F Apron=Dance?F::Maroon:Projection?F::Petrol:Loading?F::Walnut:F::Dust;
    const F Top=Dance?F::Oak:Projection?F::Walnut:Loading?F::Oak:F::Steel;
    const F Edge=Dance?F::Brass:Loading?F::Cream:F::Brass;
    const FVector Z=FVector::UpVector;
    for(const auto& Deck:Plan.Platforms)
    {
        const double H=Deck.Min.Z-Plan.Origin.Z;
        const FVector C=(Deck.Max+Deck.Min)*.5,Size=Deck.Max-Deck.Min;
        Box(Apron,C-Z*(H*.5+3),{Size.X,Size.Y,H-6.},FRotator::ZeroRotator,true);
        Box(Top,C-Z*3.,{Size.X,Size.Y,6.},FRotator::ZeroRotator,true);
        if(Dance)
        {
            // A flush inlaid dance floor can be crossed or dropped from on any open side.
            for(int Side:{-1,1})
            {
                Box(Edge,C+FVector(Side*(Size.X*.5-14),0,.4),{3,Size.Y-22,.8});
                Box(Edge,C+FVector(0,Side*(Size.Y*.5-14),.4),{Size.X-31,3,.8});
            }
            for(int I=-2;I<=2;++I)
                Box(F::Walnut,C+Plan.Axis*(I*54.)+Z*.4,{21,21,.8},FRotator(0,45,0));
        }
        else
        {
            const bool LongX=Size.X>=Size.Y;
            const double Length=LongX?Size.X:Size.Y;
            for(double U=-Length*.5+31.;U<Length*.5-5;U+=Loading?44.:56.)
                Box(Projection?F::Oak:F::Coal,C+(LongX?FVector(U,0,.5):FVector(0,U,.5)),LongX?FVector(2.,Size.Y-8,1.):FVector(Size.X-8,2.,1.));
        }
    }
    // Mount equipment on the outer face of the plinth. The full deck and every stair mouth remain walkable.
    const auto& Main=Plan.Platforms[0];
    const FVector C=(Main.Max+Main.Min)*.5,Span=Main.Max-Main.Min;
    const double A=FMath::Abs(FVector::DotProduct(Span,Plan.Axis))*.5,B=FMath::Abs(FVector::DotProduct(Span,Plan.Out))*.5;
    const FRotator LocalYaw=Plan.Axis.Rotation();
    const auto Back=[&](double U,double FaceOffset,double AboveFloor){
        return FVector(C.X,C.Y,Plan.Origin.Z)+Plan.Axis*U-Plan.Out*(B+FaceOffset)+Z*AboveFloor;
    };
    if(Dance)
    {
        for(int Side:{-1,1})
        {
            for(int I=0;I<4;++I)
            {
                const FVector Stud=Back(Side*(49.+I*51.),1.,46);
                Box(F::Walnut,Stud,{43,2.4,36},LocalYaw);
                Box(F::Brass,Stud-Plan.Out*1.8,{27,1.8,17},LocalYaw);
                Shape(Ball,F::Bulb,Stud-Plan.Out*3.,{6,6,6});
            }
        }
    }
    else if(Projection && Plan.Stairs.Num()==1)
    {
        // A vintage optical head rests on a bracket outside the projecting booth's rear rail.
        const bool StarScope=MotelDestination::DesignForModule(Layout.Rooms[Index].Module,Layout.Rooms[Index].District).Hero==MotelDestination::EProp::Telescope;
        const FVector Mount=Back(0,19.,C.Z-Plan.Origin.Z+54.);
        Box(F::Steel,Back(0,7.,C.Z-Plan.Origin.Z-5.),{36,23,17},LocalYaw);
        Pipe(F::Brass,Back(0,16.,C.Z-Plan.Origin.Z-6.),Mount,11.);
        if(StarScope)
        {
            const FVector Line=(Plan.Axis*.72+Plan.Out*.42+Z*.46).GetSafeNormal();
            Pipe(F::Steel,Mount-Line*19.,Mount+Line*43.,11.);
            Pipe(F::Brass,Mount+Line*40.,Mount+Line*54.,17.);
        }
        else
        {
            Box(F::Petrol,Mount+Z*12.,{36,16,21},LocalYaw);
            for(int Side:{-1,1})
            {
                const FVector Reel=Mount+Plan.Axis*(Side*11.)+Z*32.;
                Pipe(F::Steel,Reel-Plan.Out*4.,Reel+Plan.Out*4.,20.);
                Pipe(F::Brass,Reel-Plan.Out*4.8,Reel+Plan.Out*4.8,6.);
            }
            Pipe(F::Coal,Mount+Plan.Axis*14.+Z*13.,Mount+Plan.Axis*32.+Z*13.,9.);
        }
        for(int I=-2;I<=2;++I)Box(F::Steel,Back(I*24.,1.,71),{15,2.4,29},LocalYaw);
    }
    else if(Loading && Plan.Stairs.Num()==1)
    {
        for(int Side:{-1,1})
        {
            const FVector Bumper=Back(Side*(A*.60),3.5,C.Z-Plan.Origin.Z-24.);
            Box(F::Coal,Bumper,{93,8,31},LocalYaw);
            for(int Rib=-3;Rib<=3;++Rib)Box(F::Steel,Bumper+Plan.Axis*(Rib*11.)-Plan.Out*4.4,{4,1.5,23},LocalYaw);
        }
    }
    else if(Plan.Stairs.Num()==1)
    {
        const FVector PipeBegin=Back(-A+13.,5.,61),PipeEnd=Back(A-13.,5.,61);
        Pipe(F::Rust,PipeBegin,PipeEnd,8.);
        for(int I=-1;I<=1;++I)
        {
            const FVector Valve=Back(I*A*.61,8.,69);
            Pipe(F::Steel,Valve-Z*9.,Valve+Z*13.,7.);
            Pipe(F::Brass,Valve+Z*12.,Valve+Z*16.,19.);
            Box(F::Coal,Back(I*A*.61,1.,39),{35,2.2,11},LocalYaw);
        }
    }
    TArray<FVector> Posts;
    auto Rail=[&](FVector A,FVector B)
    {
        if(FVector::Dist2D(A,B)<8.)return;
        const F Finish=Projection?F::Oak:Loading?F::Petrol:F::Steel;
        const int N=FMath::Max(1,FMath::CeilToInt(FVector::Dist2D(A,B)/79.));
        for(int I=0;I<=N;++I)
        {
            const FVector P=FMath::Lerp(A,B,double(I)/N);
            if(Posts.ContainsByPredicate([&](FVector Existing){return Existing.Equals(P,1.);}))continue;
            Posts.Add(P);Box(Finish,P+Z*61.,{7,7,122});
            Box(Edge,P+Z*3.,{14,14,6});
        }
        Pipe(Finish,A+Z*123.,B+Z*123.,8.);Pipe(Finish,A+Z*66.,B+Z*66.,5.);
        BuildGuardCollision(A,B,Plan.GuardEdges);
    };
    for(const auto& G:Plan.GuardEdges)Rail(G.A,G.B);
    for(const auto& S:Plan.Stairs)
    {
        const FVector D=S.EntryDir(),Across(-D.Y,D.X,0),Rise=S.Top-S.Foot;
        const FRotator Facing(0,D.Rotation().Yaw,0);
        const double Run=Rise.Size2D();
        if(Loading)
        {
            const FRotator Tilt=Rise.Rotation();const FVector Normal=Tilt.RotateVector(Z);
            Box(F::Steel,(S.Top+S.Foot)*.5-Normal*4.,{Rise.Size(),S.Width,8.},Tilt,true);
            for(int I=0;I<12;++I)
            {
                const FVector P=FMath::Lerp(S.Foot,S.Top,(I+.5)/12.);
                Box(F::Coal,P+Normal*.4,{3.,S.Width-17.,.8},Tilt);
                const double Height=P.Z-Plan.Origin.Z-12.;
                if(Height>0.)Box(F::Walnut,{P.X,P.Y,Plan.Origin.Z+Height*.5},{Run/12.,S.Width-14.,Height},Facing,true);
            }
        }
        else
        {
            const int Count=FMath::CeilToInt(Rise.Z/(Dance?12.8:14.5));
            const double Depth=Run/Count;
            for(int I=0;I<Count;++I)
            {
                const FVector P=S.Foot+D*(Depth*(I+.5));
                const double Level=Rise.Z*(I+1)/Count;
                Box(Top,P+Z*(Level*.5),{Depth,S.Width,Level},Facing,true);
                Box(Edge,P-D*(Depth*.5-2.)+Z*(Level+.55),{3.,S.Width-3.,1.1},Facing);
                if(Dance)
                    for(int Side:{-1,1})Box(F::Bulb,P-D*(Depth*.5+.8)+Across*(Side*S.Width*.39)+Z*(Level-5.),{1.6,8,3.5},Facing);
            }
        }
        if(!Dance)for(int Side:{-1,1})Rail(S.Foot+Across*(Side*S.Width*.5),S.Top+Across*(Side*S.Width*.5));
    }
}
