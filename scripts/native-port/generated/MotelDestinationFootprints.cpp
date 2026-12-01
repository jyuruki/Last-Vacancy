#include "MotelInterior.h"
#include "MotelDestination.h"


namespace
{
FVector2D Outward(FVector2D A,FVector2D B)
{
    const FVector2D D=(B-A).GetSafeNormal();
    return {D.Y,-D.X};
}
enum class EPlan { Rotunda, Headland, Dogleg, Arcade, Fork, Slips, Courts, Foundry };
EPlan GroundPlan(const MotelDestination::FDesign& D)
{
    using namespace MotelDestination;
    using R=ERoute;using P=EProp;
    switch(D.Hero){
    case P::Telescope:case P::Compass:case P::FerryBell:case P::Fountain:return EPlan::Rotunda;
    case P::Tender:case P::FilmScreen:case P::Trailer:case P::WaterTower:return EPlan::Headland;
    case P::SailFrame:case P::Drydock:case P::Crane:case P::Canoe:return EPlan::Slips;
    case P::Engine:case P::Propeller:case P::Boiler:case P::Kiln:return EPlan::Foundry;
    default:break;}
    switch(D.Route){
    case R::Crossroad:case R::Pairs:return EPlan::Fork;
    case R::Promenade:case R::Gallery:return EPlan::Arcade;
    case R::Courtside:case R::Plaza:case R::Stage:return EPlan::Courts;
    case R::Bays:case R::Chicane:return EPlan::Dogleg;
    case R::Horseshoe:return EPlan::Headland;
    default:return EPlan::Slips;}
}
}
bool FMotelInterior::FBuildingMass::Blocks(FVector2D From,FVector2D To,double Margin) const
{
    double Enter=0,Exit=1;
    for(int I=0;I<Footprint.Num();++I){
        const auto A=Footprint[I],N=Outward(A,Footprint[(I+1)%Footprint.Num()]);
        const double Offset=N.Dot(From-A)-Margin,Travel=N.Dot(To-From);
        if(FMath::Abs(Travel)<.00001){if(Offset>0.)return false;continue;}
        const double Cut=-Offset/Travel;
        if(Travel<0.)Enter=FMath::Max(Enter,Cut);else Exit=FMath::Min(Exit,Cut);
        if(Enter>Exit)return false;
    }
    return true;
}
bool FMotelInterior::FBuildingMass::Touches(const FBox2D& Box,double Margin) const
{
    FBox2D Bound(ForceInit);for(auto P:Footprint)Bound+=P;
    if(!Bound.ExpandBy(Margin).Intersect(Box))return false;
    const FVector2D Center=Box.GetCenter(),Extent=Box.GetExtent();
    for(int I=0;I<Footprint.Num();++I){
        const auto A=Footprint[I],N=Outward(A,Footprint[(I+1)%Footprint.Num()]);
        if(N.Dot(Center-A)>Margin+FMath::Abs(N.X)*Extent.X+FMath::Abs(N.Y)*Extent.Y)return false;
    }
    return true;
}
FVector2D FMotelInterior::FBuildingMass::OutsideCorner(int Index,double Gap) const
{
    const int Count=Footprint.Num();const auto V=Footprint[Index];
    const auto N=Outward(Footprint[(Index+Count-1)%Count],V),M=Outward(V,Footprint[(Index+1)%Count]);
    return V+(N+M)*(Gap/FMath::Max(.12,1.+N.Dot(M)));
}
bool FMotelInterior::FreeDestinationSite(const FBox2D& Bounds,double Clearance) const
{
    return !Masses.ContainsByPredicate([&](const FBuildingMass& Mass){return Mass.Touches(Bounds,Clearance);})
        && !Obstacles.ContainsByPredicate([&](const FBox2D& B){return B.ExpandBy(Clearance).Intersect(Bounds);});
}
void FMotelInterior::PlanBuildingMasses(const FMotelLayout::FRoom& R,const TArray<FBox2D>& Frontages)
{
    const auto& Design=MotelDestination::DesignForModule(R.Module,R.District);
    const EPlan Scheme=GroundPlan(Design);
    // These corners are occupied building wings. Trim depth responds to a real purchased
    // portal or zombie entrance on either adjoining facade, never to an arbitrary tile grid.
    const FVector2D Center(R.Center);const int MirrorX=(R.DistrictSeed&1)?1:-1,MirrorY=(R.DistrictSeed&2)?1:-1;
    const auto Add=[&](TArray<FVector2D> Vertices,bool Island=false)
    {
        double Winding=0.;for(int I=0;I<Vertices.Num();++I)Winding+=FVector2D::CrossProduct(Vertices[I]-Center,Vertices[(I+1)%Vertices.Num()]-Center);
        if(Winding<0.)Algo::Reverse(Vertices);
        FBuildingMass M;M.Footprint=MoveTemp(Vertices);M.Island=Island;
        if(Frontages.ContainsByPredicate([&](const FBox2D& B){return M.Touches(B,34.);}))return false;
        Masses.Add(MoveTemp(M));return true;
    };
    enum class ECorner { Bevel, Return, Pavilion };
    const auto Corner=[&](int SX,int SY,double H,double V,ECorner Kind)
    {
        const FVector2D Sign(SX*MirrorX,SY*MirrorY),Tip=Center+R.Half*Sign;
        // Select the largest candidate that leaves all the doors and their approaches open.
        for(double Product:{1.,.82,.65,.48,.32,.20,.12,.075})for(int Along=0;Along<=4;++Along){
            const double K=FMath::Pow(Product,double(Along)*.25);
            const double DX=R.Half.X*H*K,DY=R.Half.Y*V*Product/K;
            if(DX<85. || DY<85.)continue;
            const auto At=[&](double X,double Y){return Tip-FVector2D(X*DX,Y*DY)*Sign;};
            TArray<FVector2D> Verts={Tip,At(1.,0.)};
            if(Kind==ECorner::Return)Verts.Add(At(1.,1.));
            if(Kind==ECorner::Pavilion){Verts.Add(At(1.,.52));Verts.Add(At(.48,1.));}
            Verts.Add(At(0.,1.));if(Add(MoveTemp(Verts)))return;
        }
    };
    using C=ECorner;
    using S=MotelDestination::ESection;
    if(Design.Section!=S::Original)
    {
        // Positive convex masses are the actual rooms around the walkable area.
        // All doors keep a full approach apron; scenery, pathfinding and map ink
        // consume these same polygons. Never grow two solids into one another.
        const auto Core=[&](double U,double V,double X,double Y,int Sides,double Skew=0.)
        {
            const FVector2D Anchor=Center+R.Half*FVector2D(U*MirrorX,V*MirrorY);
            for(double Size:{1.,.82,.65}){
                TArray<FVector2D> Poly;
                for(int I=0;I<Sides;++I){
                    const double A=2.*PI*(I+.5)/Sides;
                    const double H=Y*Size*FMath::Sin(A);
                    Poly.Add(Anchor+FVector2D((X*Size*FMath::Cos(A)+Skew*H)*R.Half.X,H*R.Half.Y));
                }
                FBox2D Bounds(ForceInit);for(const auto P:Poly)Bounds+=P;
                if(Bounds.ExpandBy(125.).IsInsideOrOn(Center) || !FreeDestinationSite(Bounds,145.))continue;
                if(Add(MoveTemp(Poly),true))return true;
            }
            return false;
        };
        switch(Design.Section)
        {
            case S::SplitNave:
                Corner(-1,-1,.57,.90,C::Return);Corner(1,1,.62,.94,C::Return);
                Core(-.25,.38,.44,.14,4);Core(.26,-.37,.40,.14,4);break;
            case S::Terraces:
                Corner(1,-1,.96,.61,C::Pavilion);Corner(-1,1,.91,.74,C::Pavilion);
                Core(.42,.35,.29,.19,6);break;
            case S::Hairpin:
                Corner(-1,-1,.88,.81,C::Bevel);Corner(-1,1,.72,.71,C::Bevel);
                Core(.09,.40,.65,.16,6);break;
            case S::Switchyard:
                Corner(1,-1,.88,.53,C::Bevel);Corner(-1,1,.88,.53,C::Bevel);
                Core(-.37,-.20,.35,.19,4,.73);Core(.38,.21,.35,.19,4,.73);break;
            case S::Crossing:
                Corner(-1,-1,.65,.70,C::Return);Corner(1,1,.58,.79,C::Return);
                Corner(1,-1,.57,.57,C::Pavilion);Corner(-1,1,.59,.56,C::Pavilion);break;
            case S::TwinCourts:
                Corner(1,1,.83,.59,C::Pavilion);Corner(-1,-1,.85,.63,C::Pavilion);
                Core(-.40,.07,.18,.35,8);Core(.40,-.07,.18,.35,8);break;
            case S::Cloister:
                Corner(-1,1,.75,.71,C::Bevel);Corner(1,-1,.75,.71,C::Bevel);
                Core(.20,.36,.47,.22,8);Core(-.29,-.39,.31,.15,6);break;
            case S::Causeway:
                Corner(-1,-1,1.25,.64,C::Pavilion);Corner(1,1,1.2,.64,C::Pavilion);
                Core(.38,-.24,.27,.17,6);break;
            case S::Belvedere:
                Corner(-1,1,1.03,.80,C::Bevel);Corner(1,1,.78,.87,C::Bevel);Corner(-1,-1,.45,.55,C::Return);
                Core(.32,-.31,.25,.23,10);break;
            case S::Sawtooth:
                Corner(1,-1,.98,.69,C::Bevel);Corner(-1,1,.84,.72,C::Bevel);
                Core(-.35,-.39,.28,.20,3,.48);Core(.38,.33,.31,.22,3,.48);break;
            case S::Basin:
                Corner(-1,-1,.75,.78,C::Bevel);Corner(1,-1,.75,.78,C::Bevel);Corner(1,1,.72,.75,C::Bevel);
                Core(-.18,.36,.51,.22,8);break;
            case S::Horseshoe:
                Corner(-1,-1,.87,.70,C::Pavilion);Corner(-1,1,.87,.70,C::Pavilion);
                Core(.37,0.,.21,.51,6);break;
            default:break;
        }
        // A second authored decision controls which ground-level lane rejoins
        // the main circulation. Fit its actual solid outside the entrance aprons.
        using B=MotelDestination::EBypass;
        const auto Split=[&](double U,double V,double W,double D,int Sides,double Shear=0.){
            if(Core(U,V,W,D,Sides,Shear))return;
            if(Core(-U,V,W,D,Sides,-Shear))return;
            Core(U,-V,W,D,Sides,Shear);
        };
        switch(Design.Bypass){
            case B::FlankingAisles:Split(.59,.13,.105,.39,4);break;
            case B::CrescentApron:Split(.04,-.66,.26,.18,9);break;
            case B::Crosscut:Split(-.54,.34,.24,.105,4,.9);break;
            case B::NarrowSpur:Split(.65,-.16,.12,.30,5,.54);break;
            case B::IslandTurn:Split(.51,.41,.22,.19,7);break;
            case B::OffsetGate:Split(-.28,-.55,.30,.10,3,-.34);break;
            case B::OuterWalk:Split(.15,.65,.39,.10,6);break;
            default:break;
        }
        return;
    }
    switch(Scheme){
    case EPlan::Rotunda:
        Corner(-1,-1,.76,.85,C::Bevel);Corner(1,-1,.78,.76,C::Bevel);
        Corner(1,1,.73,.77,C::Bevel);Corner(-1,1,.76,.86,C::Bevel);break;
    case EPlan::Headland:
        Corner(1,-1,.93,.74,C::Return);Corner(-1,1,.76,.89,C::Bevel);break;
    case EPlan::Dogleg:
        Corner(-1,-1,1.02,.88,C::Return);Corner(1,1,.82,.69,C::Pavilion);break;
    case EPlan::Arcade:
        Corner(-1,1,.62,.91,C::Return);Corner(1,1,.66,.91,C::Return);Corner(1,-1,.85,.63,C::Bevel);break;
    case EPlan::Fork:
        Corner(-1,-1,.71,.90,C::Pavilion);Corner(-1,1,.75,.58,C::Return);break;
    case EPlan::Slips:
        Corner(1,-1,1.16,.82,C::Bevel);Corner(-1,1,1.10,.86,C::Bevel);Corner(1,1,.48,.46,C::Return);break;
    case EPlan::Courts:
        Corner(-1,-1,.87,.68,C::Pavilion);Corner(1,-1,.68,.72,C::Pavilion);Corner(-1,1,.52,.66,C::Bevel);break;
    case EPlan::Foundry:
        Corner(1,-1,.95,.92,C::Return);Corner(-1,-1,.55,.58,C::Bevel);Corner(1,1,.63,.53,C::Return);break;
    }
    // A round instrument house, a long loading island or a freestanding service core
    // separates the inner shortcut from a longer outer escape lane.
    if(Scheme==EPlan::Rotunda || Scheme==EPlan::Fork || Scheme==EPlan::Foundry || Scheme==EPlan::Arcade)
    {
        const int Sides=Scheme==EPlan::Rotunda?10:Scheme==EPlan::Foundry?6:4;
        const double RX=R.Half.X*(Scheme==EPlan::Arcade?.32:.21),RY=R.Half.Y*(Scheme==EPlan::Arcade?.105:.15);
        const FVector2D C0=Center+FVector2D(-.10*MirrorX*R.Half.X,.37*MirrorY*R.Half.Y);
        TArray<FVector2D> Poly;
        for(int I=0;I<Sides;++I){
            const double Angle=2.*PI*(I+(Sides==4?.5:0.))/Sides;
            Poly.Add(C0+FVector2D(RX*FMath::Cos(Angle),RY*FMath::Sin(Angle)));}
        Add(MoveTemp(Poly),true);
    }
}

