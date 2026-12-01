#include "MotelInterior.h"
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

void FMotelInterior::PlanDestinationHeight(const FMotelLayout::FRoom& R,TArray<FBox2D>& Reserved,TArray<FVector>& Anchors)
{
    const EDeck Kind=DeckKind(R);if(Kind==EDeck::None)return;
    if(PlanThroughDeck(R,Reserved,Anchors,Kind==EDeck::Loading?LoadingRamp:Kind==EDeck::Dance?SupperStair:StaffStair))return;
    const FDeckSize S=SizeOf(Kind);
    const FVector2D RC(R.Center);
    // Start with occupied set pieces and door aprons. Never trade a chase circuit or an entrance for a platform.
    const FBox2D KeepCenter(RC-FVector2D(105),RC+FVector2D(105));
    const FBox2D Inside(Lower+FVector2D(149),Upper-FVector2D(149));
    for(FVector2D Offset:{FVector2D(.49,.46),{-.47,.49},{.47,-.48},{-.47,-.48},{.57,0.},{-.57,0.},{0.,.57},{0.,-.57}})
    {
        FVector C(RC+Offset*R.Half,R.Center.Z);
        for(int Turn=0;Turn<4;++Turn)
        {
            const int Inward=FMath::Abs(Offset.X)>FMath::Abs(Offset.Y)?(Offset.X<0?1:0):(Offset.Y<0?3:2);
            const FVector Front=FMotelLayout::Normal((Inward+Turn)%4);
            const FVector Along(Front.Y,-Front.X,0);
            const auto Local=[&](double X,double Y,double Z=0.){return C+Along*X+Front*Y+FVector(0,0,Z);};
            const auto Rect=[&](double X0,double Y0,double X1,double Y1)
            {
                FBox2D B(ForceInit);B+=FVector2D(Local(X0,Y0));B+=FVector2D(Local(X1,Y1));return B;
            };
            TArray<FBox2D,TInlineAllocator<2>> Surfaces;
            Surfaces.Add(Rect(-S.HalfX,-S.HalfY,S.HalfX,S.HalfY));
            if(Kind==EDeck::Inspection)Surfaces.Add(Rect(S.HalfX,-S.HalfY,S.HalfX+294.,-S.HalfY+169.));
            const double EntryX=Kind==EDeck::Projection?-56.:Kind==EDeck::Loading?90.:0.;
            const FBox2D Flight=Rect(EntryX-S.Width*.5,S.HalfY,EntryX+S.Width*.5,S.HalfY+S.Run);
            const FBox2D Apron=Rect(EntryX-S.Width*.5-26.,S.HalfY+S.Run,EntryX+S.Width*.5+26.,S.HalfY+S.Run+100.);
            auto Fits=[&](const FBox2D& B)
            {
                return FreeDestinationSite(B,42.) && Inside.IsInsideOrOn(B.Min) && Inside.IsInsideOrOn(B.Max) && !KeepCenter.Intersect(B)
                    && !Reserved.ContainsByPredicate([&](const FBox2D& V){return V.Intersect(B.ExpandBy(12.));})
                    && !Obstacles.ContainsByPredicate([&](const FBox2D& V){return V.Intersect(B.ExpandBy(113.));});
            };
            if(!Fits(Flight) || !Fits(Apron) || Surfaces.ContainsByPredicate([&](const FBox2D& B){return !Fits(B);}))continue;
            Axis=Along;Out=Front;
            for(const FBox2D& B:Surfaces)
            {
                Platforms.Add({FVector(B.Min,R.Center.Z+S.Height),FVector(B.Max,R.Center.Z+S.Height)});
                Obstacles.Add(B);Reserved.Add(B.ExpandBy(105.));
            }
            DeckMin=Platforms[0].Min;DeckMax=Platforms[0].Max;
            LookoutMin=Platforms.Last().Min;LookoutMax=Platforms.Last().Max;
            auto& Stair=Stairs.AddDefaulted_GetRef();
            Stair.Foot=Local(EntryX,S.HalfY+S.Run);
            Stair.Top=Local(EntryX,S.HalfY,S.Height);
            Stair.Path={Stair.Foot,Stair.Top};
            Stair.Width=Stair.FootWidth=S.Width;
            Stair.Form=Kind==EDeck::Loading?LoadingRamp:Kind==EDeck::Dance?SupperStair:StaffStair;
            Obstacles.Add(Flight);Reserved.Add(Flight.ExpandBy(108.));Reserved.Add(Apron.ExpandBy(95.));
            Anchors.Add(Stair.Approach());
            BuildPlatformEdges(R);
            if(Kind==EDeck::Dance)GuardEdges.Reset();
            else if(Kind==EDeck::Loading)
                GuardEdges.RemoveAll([&](const FGuard& G){return FVector::DotProduct(G.Inward,Front)>.95;});
            return;
        }
    }
}

