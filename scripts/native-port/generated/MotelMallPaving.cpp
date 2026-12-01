#include "MotelRoom.h"
#include "MotelStation.h"

namespace
{
    int Neighbor(const FMotelLayout& Layout,int I,int Side)
    {
        const FVector N=FMotelLayout::Normal(Side);
        const auto Slot=Layout.Rooms[I].Slot+FIntPoint(int(N.X),int(N.Y));
        return Layout.Rooms.IndexOfByPredicate([&](const auto& R){return R.Slot==Slot;});
    }
}

void AMotelRoom::BuildMallPaving(int32 Index)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[Index];
    BuildingAt=R.Center;
    Box(F::Tile,{0,0,-15},{2.*R.Half.X,2.*R.Half.Y,30},FRotator::ZeroRotator,true);
    const FVector D=R.MallAlong,T=FVector::CrossProduct(FVector::UpVector,D);
    const double X=FMath::Abs(D.X)>.5?R.Half.X:R.Half.Y,Y=FMath::Abs(D.X)>.5?R.Half.Y:R.Half.X;
    const double U=R.Center.Dot(D),V=R.Center.Dot(T);
    const auto Band=[&](F Kind,double Along,double Across,double Height,double L,double W)
    {
        Box(Kind,D*(Along-U)+T*(Across-V)+FVector(0,0,Height),{L,W,.22},D.Rotation());
    };
    // The datum for the staggered limestone bond is the survey origin of the entire
    // center. Any two abutting paving slabs carry the same stone size and joint phase.
    constexpr double Row=112.,Stone=224.;
    const int First=FMath::FloorToInt((V-Y)/Row),Last=FMath::FloorToInt((V+Y)/Row);
    for(int I=First;I<=Last;++I)
    {
        const double Edge=I*Row,Low=FMath::Max(Edge,V-Y),High=FMath::Min(Edge+Row,V+Y);
        if(High-Low<.15)continue;
        if(Edge>=V-Y && Edge<V+Y)Band(F::TileAlt,U,Edge+.40,.30,2.*X,.8);
        const double Phase=(I&1)*Stone*.5;
        for(double J=FMath::CeilToDouble((U-X-Phase)/Stone)*Stone+Phase;J<U+X;J+=Stone)
            Band(F::TileAlt,J,(High+Low)*.5,.32,.8,High-Low);
    }
    double Low=DBL_MAX,High=-DBL_MAX;
    for(const auto& Lot:Layout.Rooms)if(Lot.MallZone==0)
    {
        const double Half=FMath::Abs(D.X)>.5?Lot.Half.Y:Lot.Half.X;
        Low=FMath::Min(Low,Lot.Center.Dot(T)-Half);High=FMath::Max(High,Lot.Center.Dot(T)+Half);
    }
    for(int S:{-1,1})
    {
        const double Course=(Low+High)*.5+S*(High-Low)*.31;
        const double A=FMath::Max(V-Y,Course-16.),B=FMath::Min(V+Y,Course+16.);
        if(B>A)Band(F::Cream,U,(A+B)*.5,.60,2.*X,B-A);
        for(double P:{Course-14.,Course+14.})if(P>=V-Y && P<V+Y)Band(F::Brass,U,P,.90,2.*X,1.5);
    }
}

bool AMotelRoom::BuildLegacyMallJoint(int32 Index,int32 Side)
{
    const int Adjacent=Neighbor(Layout,Index,Side);
    if(Adjacent==INDEX_NONE)return false;
    using F=EFinish;
    const auto& R=Layout.Rooms[Index];
    const auto& Other=Layout.Rooms[Adjacent];
    const FVector N=FMotelLayout::Normal(Side),T=FMotelLayout::Tangent(Side);
    const double Edge=Side<2?R.Half.X:R.Half.Y,Span=Side<2?R.Half.Y:R.Half.X;
    const double Gap=(Layout.WallPoint(Adjacent,Side^1)-Layout.WallPoint(Index,Side)).Dot(N);
    if(Gap<1. || Gap>75.)return false;
    const auto Beam=[&](F Finish,double Along,double Depth,double Z,double L,double W,double H,bool Solid=false){
        Box(Finish,N*(Edge+Depth)+T*Along+FVector(0,0,Z),Side<2?FVector(W,L,H):FVector(L,W,H),FRotator::ZeroRotator,Solid);
    };
    const double Rise=Other.Center.Z-R.Center.Z;
    const bool OwnFloor=Rise>0. || (Rise==0. && Index<Adjacent);
    const int Link=Layout.PassageOn(Index,Side);
    double Left=0.,Right=0.;
    if(Link!=INDEX_NONE)
    {
        const auto& E=Layout.Passages[Link];
        const double Center=((E.A==Index?E.MouthA:E.MouthB)-R.Center).Dot(T);
        Left=Center-E.HalfWidth-8.;Right=Center+E.HalfWidth+8.;
    }
    if(OwnFloor)
    {
        // Cover the old 54 cm slot all the way to each corner. Sitting just below
        // the legacy portal slab preserves collision at its two comb plates.
        Beam(F::Tile,0,Gap*.5,-16.,2.*Span+Gap,Gap+.3,30,true);
        for(auto Limits:{FVector2D(-Span,Left),FVector2D(Right,Span)})
        {
            if(Link==INDEX_NONE)Limits=FVector2D(-Span,Span);
            const double M=(Limits.X+Limits.Y)*.5,W=Limits.Y-Limits.X;
            if(W<.5)continue;
            if(Rise>0.)
            {
                Beam(F::Plaster,M,Gap*.5,Rise*.5,W,Gap+5.,Rise,true);
                Beam(F::TileAlt,M,Gap*.5,Rise-13.,W,Gap+7.,21.);
                Beam(F::Steel,M,Gap*.5,Rise+48.,W,6.,94.,true);
                Beam(F::Brass,M,Gap*.5,Rise+98.,W,9.,6.);
            }
            else
            {
                Beam(F::TileAlt,M,Gap*.5,41.,W,Gap+20.,82.,true);
                Beam(F::Cream,M,Gap*.5,85.,W,Gap+25.,6.);
                Beam(F::Jade,M,Gap*.5,101.,FMath::Max(1.,W-8.),Gap+6.,29.,true);
            }
            if(Link==INDEX_NONE)break;
        }
    }
    const auto& Plan=Interiors[Index];
    for(const auto* Pad:{&Plan.StationPad,&Plan.GunPad,&Plan.ExpeditionPad})if(Pad->IsSet())
    {
        const auto& Mount=Pad->GetValue();
        if(FRotator(0,Mount.Yaw,0).RotateVector(FVector::RightVector).Dot(N)<.99)continue;
        const double A=(Mount.Center-R.Center).Dot(T);
        if(Link!=INDEX_NONE && A+110.>Left && A-110.<Right)continue;
        Beam(F::Petrol,A,Gap*.5,116.,220.,Gap+11.,232.,true);
        Beam(F::Brass,A,Gap*.5,234.,223.,Gap+13.,4.);
    }
    return true;
}

