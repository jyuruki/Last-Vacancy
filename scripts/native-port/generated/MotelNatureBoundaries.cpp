#include "MotelRoom.h"
#include "MotelNature.h"
#include "MotelNatureMesh.h"
#include "MotelWildReserve.h"

namespace
{
    struct FBoundary
    {
        FVector First,Last,Outside;
        bool Exterior;
        int Area,Neighbor;
    };

    TArray<FBoundary> Boundaries(const FMotelLayout& Layout,bool Wild)
    {
        TArray<FBoundary> Out;
        // The broad cirque partly overlaps the older narrow ridge. Split an edge
        // wherever its neighbour changes, including the two exposed shoulders.
        for(int I=0;I<Layout.Rooms.Num();++I){
            const auto& R=Layout.Rooms[I];
            if(!Wild && !Timberline::IsSummit(R) && !Timberline::IsRidge(R))continue;
            for(int Side=0;Side<4;++Side){
                const FVector N=FMotelLayout::Normal(Side),T=FMotelLayout::Tangent(Side);
                const double Half=FVector2D(T).Dot(R.Half)+65.;
                const FVector Mid=R.Center+N*(FVector2D(N).GetAbs().Dot(R.Half)+65.);
                TArray<double> Cuts={-Half,Half};
                struct FAlong{int Room;double Low,High;};
                TArray<FAlong,TInlineAllocator<5>> Neighbors;
                for(int J=0;J<Layout.Rooms.Num();++J)if(I!=J){
                    const auto& Other=Layout.Rooms[J];const FVector Diff=Other.Center-Mid;
                    const double Near=Diff.Dot(N)-FVector2D(N).GetAbs().Dot(Other.Half)-65.;
                    if(FMath::Abs(Near)>145.)continue;
                    const double Span=FVector2D(T).Dot(Other.Half)+65.;
                    const double Lo=FMath::Max(-Half,Diff.Dot(T)-Span),Hi=FMath::Min(Half,Diff.Dot(T)+Span);
                    if(Hi-Lo<1.)continue;
                    Neighbors.Add({J,Lo,Hi});Cuts.Add(Lo);Cuts.Add(Hi);
                }
                Cuts.Sort();
                for(int K=1;K<Cuts.Num();++K){
                    const double A=Cuts[K-1],B=Cuts[K],Center=(A+B)*.5;
                    if(B-A<1.)continue;
                    const auto* Other=Neighbors.FindByPredicate([&](const FAlong& F){return Center>=F.Low && Center<=F.High;});
                    if(Other && Other->Room<I && (Wild || Timberline::IsRidge(Layout.Rooms[Other->Room]) ||
                        Timberline::IsSummit(Layout.Rooms[Other->Room])))continue;
                    const int Link=Other?Layout.Connection(I,Other->Room):INDEX_NONE;
                    const auto Append=[&](double L,double H){
                        if(H-L>1.)Out.Add({Mid+T*L,Mid+T*H,N,!Other,I,Other?Other->Room:INDEX_NONE});
                    };
                    if(Link==INDEX_NONE){Append(A,B);continue;}
                    const auto& Gate=Layout.Passages[Link];
                    const double GateAt=(Gate.Mid()-Mid).Dot(T);
                    Append(A,FMath::Min(B,GateAt-Gate.HalfWidth-8.));
                    Append(FMath::Max(A,GateAt+Gate.HalfWidth+8.),B);
                }
            }
        }
        return Out;
    }
}

namespace
{
    using namespace Timberline;
    struct FGlacialSlope
    {
        FMesh Snow,Loam;
        double Snowline;
        void Face(FVector A,FVector B,FVector C,bool Rock=false)
        {
            FVector Normal=FVector::CrossProduct(B-A,C-A).GetSafeNormal();
            if(!Rock && Normal.Z<0.){Swap(B,C);Normal=-Normal;}
            const FVector Mid=(A+B+C)/3.;
            const float Shade=float(FMath::Clamp(.49+.5*Noise(Mid.X/510.,Mid.Y/650.)+.09*FMath::Sin(Mid.Z/95.+Mid.X/310.),0.,1.));
            const bool High=Mid.Z>Snowline;
            const double Cover=FMath::SmoothStep(Rock?.48:.28,Rock?.84:.72,Normal.Z+.23*Noise(Mid.X/310.,Mid.Y/195.));
            const auto Schist=FMath::Lerp(Tint(63,74,88),Tint(139,149,155),Shade);
            const auto Moss=FMath::Lerp(Tint(84,103,71),Tint(142,147,115),Shade);
            const auto Firn=FMath::Lerp(Tint(184,201,215),Tint(238,240,239),Shade);
            const auto TintAtFace=FMath::Lerp(Schist,High?Firn:Moss,float(Rock && !High?0.:Cover));
            auto& Mesh=High || Rock?Snow:Loam;
            Mesh.Tri(A,B,C,TintAtFace);
        }

        // Glacially fractured blocks share a strike. Peaks and tilts vary even
        // within a single pile, with the bottom ring buried in the actual slope.
        void Talus(FRandomStream& Roll,FVector Foot,FVector Axis,FVector Size)
        {
            FMesh Block;
            Block.Boulder(Roll,FVector::ZeroVector,Size,FLinearColor::White);
            const FVector Across(-Axis.Y,Axis.X,0.);
            const double Dip=Roll.FRandRange(-.25,.25);
            auto Place=[&](FVector Q){return Foot+Axis*Q.X+Across*Q.Y+FVector(0,0,Q.Z+Dip*Q.X);};
            for(int I=0;I<Block.V.Num();I+=3)
                Face(Place(Block.V[I]),Place(Block.V[I+1]),Place(Block.V[I+2]),true);
        }
    };

    void OuterShoulder(FGlacialSlope& Art,const FBoundary& E,FRandomStream& Roll,
        TFunctionRef<FVector(FVector)> Ground)
    {
        const FVector T=(E.Last-E.First).GetSafeNormal2D(),N=E.Outside;
        const double Length=FVector::Dist2D(E.First,E.Last);
        const double Phase=Roll.FRandRange(-PI,PI),Phase2=Roll.FRandRange(-PI,PI);
        const int Count=FMath::Max(3,FMath::CeilToInt(Length/134.));
        FVector Last[8];
        for(int J=0;J<=Count;++J){
            const double S=Length*J/Count;
            const FVector Foot=Ground(E.First+T*S);
            const double End=FMath::SmoothStep(0.,690.,FMath::Min(S,Length-S));
            const double Bend=.56*FMath::Sin(S/665.+Phase)+.30*FMath::Sin(S/313.+Phase2)+.14*Noise(Foot.Y/210.,Foot.X/310.);
            const double Out=End*(255.+330.*Bend);
            const double Wide=1.+End*(.37*FMath::Sin(S/725.+Phase2)+.22*FMath::Sin(S/273.+Phase));
            const double Tor=FMath::SmoothStep(-.54,.72,Bend);
            // A narrow rock crest stays above a running jump even where the
            // ground falls away on the far side of a convex mountainside.
            double Launch=Foot.Z;
            for(double Offset:{-490.,-290.,-120.,0.,155.,320.})
                Launch=FMath::Max(Launch,Ground(Foot+N*Offset).Z);
            const double Height=156.+End*(80.+490.*Tor+48.*FMath::Sin(S/263.+Phase));
            const double Crest=Launch+Height;
            const double CrestOffset[]={-382.,-245.,-103.,-32.,39.,156.,383.,673.};
            const double Profile[]={0.,.10,.37,.74,1.,.68,.20,0.};
            FVector Row[8];
            for(int K=0;K<8;++K){
                const double Splay=(K==4?20.:68.)*End*FMath::Sin(S/239.+Phase2+K*.68);
                Row[K]=Ground(Foot+N*(Out+Wide*CrestOffset[K]+Splay)+T*(End*42.*FMath::Sin(S/137.+K*.61)));
                Row[K].Z=FMath::Lerp(Row[K].Z-43.,FMath::Max(Row[K].Z+Height*.84,Crest),Profile[K]);
            }
            if(J)for(int K=0;K<7;++K){
                Art.Face(Last[K],Row[K],Last[K+1]);Art.Face(Last[K+1],Row[K],Row[K+1]);
            }
            for(int K=0;K<8;++K)Last[K]=Row[K];
        }
        // Broken tors grow across the landform and rotate off its axis. The
        // broad snow saddle remains visible between clusters.
        for(double S=Roll.FRandRange(320.,930.);S<Length-260.;S+=Roll.FRandRange(960.,2410.)){
            const FVector Centre=E.First+T*S+N*Roll.FRandRange(5.,260.);
            const auto Strike=T.RotateAngleAxis(Roll.FRandRange(-67.,67.),FVector::UpVector);
            const int Masses=Roll.RandRange(2,5);
            for(int I=0;I<Masses;++I){
                const auto P=Ground(Centre+Strike*(I*Roll.FRandRange(78.,199.)));
                const double W=Roll.FRandRange(149.,308.),H=Roll.FRandRange(199.,557.);
                Art.Talus(Roll,P+FVector(0,0,H*.23),Strike,{W,W*Roll.FRandRange(.53,.98),H});
            }
        }
    }

    // A small depositional fan, long axis angled downhill. At both ends and
    // around its elliptical perimeter its surface disappears beneath the soil.
    void SlideFan(FGlacialSlope& Art,FRandomStream& Roll,FVector Centre,FVector Axis,
        double Length,double Width,double Rise,TFunctionRef<FVector(FVector)> Ground)
    {
        const FVector Across(-Axis.Y,Axis.X,0.);
        const double Phase=Roll.FRandRange(-PI,PI);
        FVector Last[7];
        for(int J=0;J<=11;++J){
            const double U=J/11.,Lobe=FMath::Pow(FMath::Max(0.,FMath::Sin(U*PI)),.72);
            auto Mid=Centre+Axis*((U-.5)*Length)+Across*(Width*.29*Lobe*FMath::Sin(5.*U+Phase));
            FVector Row[7];
            for(int K=0;K<7;++K){
                const double V=(K-3)/3.;auto P=Ground(Mid+Across*(Width*V*(.06+.94*Lobe)));
                const double Shape=FMath::Max(0.,1.-V*V)*Lobe*(.81+.19*FMath::Sin(10.*U+.8*V+Phase));
                P.Z+=Shape*Rise-29.;Row[K]=P;
                if(J && K){Art.Face(Last[K-1],Row[K-1],Last[K]);Art.Face(Last[K],Row[K-1],Row[K]);}
            }
            for(int K=0;K<7;++K)Last[K]=Row[K];
        }
    }

    void MeshSection(UProceduralMeshComponent* Part,int Slot,const FMesh& Shape,UMaterialInterface* Mat,bool Solid)
    {
        if(Shape.V.IsEmpty())return;
        Part->CreateMeshSection_LinearColor(Slot,Shape.V,Shape.T,Shape.N,Shape.UV,Shape.C,{},Solid);
        if(Mat)Part->SetMaterial(Slot,Mat);
    }
}

void AMotelRoom::BuildNatureBoundaries()
{
    using namespace Timberline;
    const bool Wild=FMotelLayout::IsWildNatureSeed(LayoutSeed);
    if(!Wild && !FMotelLayout::IsSummitSeed(LayoutSeed))return;
    const auto Ground=[&](FVector P){return Wild?WildGround(LayoutSeed,P):AlpineGround(LayoutSeed,P);};
    auto* Snow=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Motel/Nature/M_GlasshornSnow.M_GlasshornSnow"));
    auto* Soil=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Motel/Nature/M_TimberlineGround.M_TimberlineGround"));
    auto* Fabric=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Motel/Nature/M_TimberlineSurface.M_TimberlineSurface"));
    const auto Up=FVector::UpVector;
    FGlacialSlope Perimeter,Slides;
    Perimeter.Snowline=Slides.Snowline=Wild?Wildland(LayoutSeed).ForestCeiling+170.:4220.;
    FRandomStream Roll(LayoutSeed^0x0aa75b23);
    auto MakePart=[&](){
        auto* Part=NewObject<UProceduralMeshComponent>(this);
        Part->SetupAttachment(RootComponent);Part->SetMobility(EComponentMobility::Static);
        Part->SetCanEverAffectNavigation(false);Part->SetGenerateOverlapEvents(false);Part->bUseComplexAsSimpleCollision=true;
        return Part;
    };
    auto Register=[&](UProceduralMeshComponent* Part){AddInstanceComponent(Part);Part->RegisterComponent();};
    for(const auto& E:Boundaries(Layout,Wild)){
        if(E.Exterior){OuterShoulder(Perimeter,E,Roll,Ground);continue;}
        const FVector T=(E.Last-E.First).GetSafeNormal2D(),N=E.Outside;
        const double Length=FVector::Dist2D(E.First,E.Last);
        if(Length<10.)continue;
        const double Phase=Roll.FRandRange(-PI,PI);
        // Interior openings are primarily ordinary landscape. Only a few
        // frontages collect a low fan or a cluster on one side of the pass.
        if(Wild && Length>1050. && Roll.FRand()<.57){
            const FVector Centre=Ground(E.First+T*Roll.FRandRange(460.,Length-460.)+
                N*Roll.FRandRange(-250.,250.));
            const auto Axis=T.RotateAngleAxis(Roll.FRandRange(-63.,63.),Up);
            SlideFan(Slides,Roll,Centre,Axis,Roll.FRandRange(410.,770.),Roll.FRandRange(115.,243.),Roll.FRandRange(61.,143.),Ground);
            const int Blocks=Roll.RandRange(1,4);
            for(int I=0;I<Blocks;++I){
                const FVector P=Ground(Centre+Axis*Roll.FRandRange(-182.,182.)+N*Roll.FRandRange(-68.,72.));
                const double W=Roll.FRandRange(43.,129.);
                Slides.Talus(Roll,P+Up*(I?2.:19.),Axis,{W,W*Roll.FRandRange(.62,1.),W*Roll.FRandRange(.60,1.05)});
            }
        }

        // A patroller's flag line denotes the closure while this terrain is
        // locked. Both its collision and its flags go away once both basins
        // are accessible, leaving broad alternate routes across the snow.
        FMesh Curtain,Flagging;
        const auto BaseAt=[&](double S){
            const double U=S/Length;
            return Ground(E.First+T*S+N*(FMath::Sin(PI*U)*(75.*FMath::Sin(S/430.+Phase)+31.*FMath::Sin(S/209.+Phase))));
        };
        const int Steps=FMath::Max(1,FMath::CeilToInt(Length/155.));
        const FLinearColor Clay=Tint(206,114,61),Cord=Tint(98,90,69),Post=Tint(101,104,96);
        FVector LastLo=FVector::ZeroVector,LastHi=FVector::ZeroVector;
        for(int J=0;J<=Steps;++J){
            const double S=Length*J/Steps;
            auto P=BaseAt(S);const auto Low=P-Up*115.;double Launch=P.Z;
            for(double D:{-500.,-210.,210.,500.})Launch=FMath::Max(Launch,Ground(P+N*D).Z);
            auto High=P;High.Z=Launch+184.;
            if(J){Curtain.Tri(LastLo,Low,LastHi,Cord);Curtain.Tri(LastHi,Low,High,Cord);}
            LastLo=Low;LastHi=High;
        }
        const int Poles=FMath::Max(1,FMath::CeilToInt(Length/580.));
        FVector Previous;
        for(int J=0;J<=Poles;++J){
            auto Foot=TrailSurface(BaseAt(Length*J/Poles));
            auto Tip=Foot+Up*Roll.FRandRange(79.,103.)+N*Roll.FRandRange(-6.,6.);
            Flagging.Rod(Foot-Up*4.,Tip+Up*6.,3.1,2.5,Post,5);
            if(J){
                const auto Sag=(Previous+Tip)*.5-Up*13.;
                Flagging.Rod(Previous,Sag,.82,.82,Cord,4);Flagging.Rod(Sag,Tip,.82,.82,Cord,4);
                Flagging.Tri(Sag-T*9.,Sag+T*9.,Sag-Up*20.+N*7.,Clay);
            }
            Previous=Tip;
        }
        auto* Part=MakePart();
        Part->SetCollisionObjectType(ECC_WorldDynamic);Part->SetCollisionResponseToAllChannels(ECR_Ignore);
        Part->SetCollisionResponseToChannel(ECC_Pawn,ECR_Block);Part->CanCharacterStepUpOn=ECB_No;
        MeshSection(Part,0,Curtain,nullptr,true);Part->SetMeshSectionVisible(0,false);
        MeshSection(Part,1,Flagging,Fabric,false);Register(Part);
        TrailClosures.Add({E.Area,E.Neighbor,Part});
    }
    auto Upload=[&](const FGlacialSlope& Features,bool Rim){
        if(Features.Snow.V.IsEmpty() && Features.Loam.V.IsEmpty())return;
        auto* Part=MakePart();
        Part->ComponentTags.Add(Rim?FName(TEXT("TimberlineRockRim")):FName(TEXT("TimberlineTalus")));
        Part->SetCollisionObjectType(ECC_WorldStatic);Part->SetCollisionResponseToAllChannels(ECR_Block);
        Part->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);
        if(Rim){
            Part->CanCharacterStepUpOn=ECB_No;
            Part->SetWalkableSlopeOverride(FWalkableSlopeOverride(WalkableSlope_Unwalkable,0.f));
        }
        MeshSection(Part,0,Features.Snow,Snow,true);MeshSection(Part,1,Features.Loam,Soil,true);Register(Part);
    };
    Upload(Perimeter,true);Upload(Slides,false);
}

