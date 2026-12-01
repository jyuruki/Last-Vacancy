#include "MotelRoom.h"
#include "MotelPool.h"

namespace
{
bool PassesBox(const FBox2D& Box,FVector A,FVector B)
{
    return FMath::LineBoxIntersection(FBox(FVector(Box.Min,-1000),FVector(Box.Max,1000)),A,B,B-A);
}
}

bool AMotelRoom::PoolRoute(int Room,FVector From,FVector To,TArray<FVector>& Path) const
{
    const FMotelPool Pool(Layout.Rooms[Room]);const auto Bounds=Pool.Bounds();
    const double LandingX=FMotelPool::West-64./Pool.Scale.X,FootX=FMotelPool::LastRiser+65./Pool.Scale.X;
    const FVector Head=Pool.At(LandingX,FMotelPool::LaneY),Foot=Pool.At(FootX,FMotelPool::LaneY,FMotelPool::Bottom);
    enum class ELevel {Deck,Flight,Basin};
    const auto Level=[&](FVector Capsule)
    {
        const FVector P=Pool.Local(Capsule);
        const double H=Capsule.Z-87.;
        if(P.Y>FMotelPool::StairsY+17./Pool.Scale.Y && P.Y<FMotelPool::North-10./Pool.Scale.Y &&
           P.X>=FMotelPool::West && P.X<FMotelPool::LastRiser)return ELevel::Flight;
        if(P.X>=FMotelPool::West && P.X<=FMotelPool::East && P.Y>=FMotelPool::South && P.Y<=FMotelPool::North && H<-17.)return ELevel::Basin;
        return ELevel::Deck;
    };
    const auto Floor=[&](FVector P,ELevel L)
    {
        if(L==ELevel::Basin)P.Z=FMotelPool::Bottom;
        else if(L==ELevel::Deck)P.Z=0.;
        else
        {
            const double X=Pool.Local(P).X;
            const int Index=FMath::FloorToInt((X-FMotelPool::West)/FMotelPool::StairRun);
            P.Z=Index<0?0.:Index>=FMotelPool::Treads?FMotelPool::Bottom:FMotelPool::TreadHeight(Index);
        }
        return P;
    };
    const auto Append=[&](FVector Point){if(Path.IsEmpty()||!Path.Last().Equals(Point,1.))Path.Add(Point);};
    const auto Deck=[&](FVector A,FVector B)
    {
        // Keep a 37 cm half-width along the rim. A pawn can stand on the lip;
        // project such an endpoint to the closest safe side before walking around.
        const FBox2D Avoid=Bounds.ExpandBy(34.);
        const auto Rim=[&](FVector P)
        {
            if(!Avoid.IsInside(FVector2D(P)))return P;
            const double Edge[]={FMath::Abs(P.X-Avoid.Min.X),FMath::Abs(P.X-Avoid.Max.X),FMath::Abs(P.Y-Avoid.Min.Y),FMath::Abs(P.Y-Avoid.Max.Y)};
            int Side=0;for(int i=1;i<4;++i)if(Edge[i]<Edge[Side])Side=i;
            if(Side==0)P.X=Avoid.Min.X-3.;else if(Side==1)P.X=Avoid.Max.X+3.;
            else if(Side==2)P.Y=Avoid.Min.Y-3.;else P.Y=Avoid.Max.Y+3.;
            return P;
        };
        const FVector A0=Rim(A),B0=Rim(B);TArray<FVector> Part;
        if(!FlatRoomRoute(Room,A0,B0,Part,&Avoid))return false;
        if(!A0.Equals(A,1.))Append(A0);
        for(FVector G:Part)Append(G);
        if(!B0.Equals(B,1.))Append(B);
        return true;
    };
    const auto Basin=[&](FVector A,FVector B)
    {
        // The floor has a notch where the steps are solid. Approach the foot on
        // its open east side, including when starting beneath its south flank.
        const FBox2D Block(FVector2D(Pool.At(FMotelPool::West,FMotelPool::StairsY))-FVector2D(30.),
            FVector2D(Pool.At(FMotelPool::LastRiser,FMotelPool::North))+FVector2D(30.));
        if(PassesBox(Block,A,B))
            Append({Block.Max.X+8.,Block.Min.Y-8.,FMotelPool::Bottom});
        Append(B);
    };
    Path.Reset();
    ELevel A=Level(From);const ELevel B=Level(To);
    const FVector Local=Pool.Local(From);
    // Only use the landings to ENTER the stair lane. After leaving the last
    // step a pursuer is free to turn toward its target instead of doubling back.
    if(Local.Y>FMotelPool::StairsY+22./Pool.Scale.Y && Local.Y<FMotelPool::North-14./Pool.Scale.Y)
    {
        if(A==ELevel::Deck && B!=ELevel::Deck && Local.X>=LandingX-2. && Local.X<FMotelPool::West)A=ELevel::Flight;
        if(A==ELevel::Basin && B!=ELevel::Basin && Local.X>=FMotelPool::LastRiser && Local.X<=FootX+2.)A=ELevel::Flight;
    }
    From=Floor(From,A);To=Floor(To,B);
    if(A==ELevel::Deck && B==ELevel::Deck)return Deck(From,To);
    if(A==ELevel::Basin && B==ELevel::Basin){Basin(From,To);return true;}
    if(A==ELevel::Deck){if(!Deck(From,Head))return false;Append(Head);}
    if(A==ELevel::Basin){Basin(From,Foot);}
    if(B==ELevel::Flight){Append(To);return true;}
    if(B==ELevel::Deck){Append(Head);return Deck(Head,To);}
    Append(Foot);Basin(Foot,To);return true;
}
