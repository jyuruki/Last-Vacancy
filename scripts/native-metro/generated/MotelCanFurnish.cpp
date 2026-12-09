#include "MotelRoom.h"
#include "MotelStation.h"

bool AMotelRoom::CanFurnish(int32 Index,FVector2D Center,FVector2D HalfSize) const
{
    const auto& R=Layout.Rooms[Index];
    Center=FVector2D(R.Center)+Center*FVector2D(ArtScale);
    HalfSize=HalfSize*FVector2D(ArtScale)+FVector2D(57.);
    const FBox2D Footprint(Center-HalfSize,Center+HalfSize);
    const auto Covers=[&](FVector Mouth,FVector Face)
    {
        const FVector2D Outside(Mouth+Face*16.),Inside(Mouth-Face*261.);
        FBox2D Throat(ForceInit);Throat+=Outside;Throat+=Inside;
        return Footprint.Intersect(Throat);
    };
    if(R.BaySide!=INDEX_NONE && Covers(Layout.WallPoint(Index,R.BaySide,R.BayOffset),FMotelLayout::Normal(R.BaySide)))
        return false;
    for(const auto& E:Layout.Passages)
    {
        if(E.A==Index && Covers(E.MouthA,FMotelLayout::Normal(E.SideA)))return false;
        if(E.B==Index && Covers(E.MouthB,-FMotelLayout::Normal(E.SideA)))return false;
    }
    for(const auto& E:Layout.Entrances)
        if(E.Room==Index && Covers(E.Threshold,FMotelLayout::Normal(E.Side)))return false;
    return true;
}

// Small existing suites keep their authentic beds, shelves and pool loungers.
// Where a newly placed exterior door faces furniture, walk around the obstruction.
bool AMotelRoom::LegacyRoomRoute(int32 Room,FVector From,FVector To,TArray<FVector>& Out) const
{
    return Layout.Rooms[Room].Module==FMotelLayout::Pool?PoolRoute(Room,From,To,Out):FlatRoomRoute(Room,From,To,Out);
}

bool AMotelRoom::FlatRoomRoute(int32 Room,FVector From,FVector To,TArray<FVector>& Out,const FBox2D* Avoid) const
{
    const double Deck=Layout.Rooms[Room].Center.Z;
    Out.Reset();From.Z=Deck;To.Z=Deck;
    FCollisionObjectQueryParams Objects;Objects.AddObjectTypesToQuery(ECC_WorldStatic);Objects.AddObjectTypesToQuery(ECC_WorldDynamic);
    FCollisionQueryParams Query(SCENE_QUERY_STAT(MotelSuitePath),false);
    for(const auto& S:Stations)if(IsValid(S) && S->GetKind()==EMotelStation::Door)Query.AddIgnoredActor(S);
    const auto Clear=[&](FVector A,FVector B)
    {
        A.Z=B.Z=Deck+94.;
        if(Avoid && FMath::LineBoxIntersection(FBox(FVector(Avoid->Min,-100.),FVector(Avoid->Max,200.)),A,B,B-A))return false;
        FHitResult Hit;
        return !GetWorld()->SweepSingleByObjectType(Hit,A,B,FQuat::Identity,Objects,FCollisionShape::MakeCapsule(38,87),Query);
    };
    if(Clear(From,To)){Out.Add(To);return true;}
    const auto& R=Layout.Rooms[Room];
    TArray<FVector,TInlineAllocator<52>> Choices;
    const auto Add=[&](FVector P)
    {
        P.Z=Deck;
        if(FMath::Abs(P.X-R.Center.X)<R.Half.X-44 && FMath::Abs(P.Y-R.Center.Y)<R.Half.Y-44)Choices.Add(P);
    };
    if(Avoid)
        for(double X:{Avoid->Min.X-3.,Avoid->Max.X+3.})for(double Y:{Avoid->Min.Y-3.,Avoid->Max.Y+3.})Add({X,Y,0});
    Add({From.X,To.Y,0});Add({To.X,From.Y,0});Add(R.Center);
    const FVector D=(To-From).GetSafeNormal2D(),Side(-D.Y,D.X,0);
    for(int Distance:{115,235,375})for(int Sign:{-1,1})Add((From+To)*.5+Side*(Distance*Sign));
    for(int X=-2;X<=2;++X)for(int Y=-2;Y<=2;++Y)
        Add(R.Center+FVector(X*(R.Half.X-86.)*.5,Y*(R.Half.Y-86.)*.5,0));
    Choices.Sort([&](const FVector& A,const FVector& B)
    {return FVector::Dist2D(From,A)+FVector::Dist2D(A,To)<FVector::Dist2D(From,B)+FVector::Dist2D(B,To);});
    TArray<FVector,TInlineAllocator<38>> Start,End;
    for(FVector P:Choices)
    {
        const bool First=Clear(From,P),Last=Clear(P,To);
        if(First && Last){Out.Add(P);Out.Add(To);return true;}
        if(First)Start.Add(P);
        if(Last)End.Add(P);
    }
    for(FVector A:Start)for(FVector B:End)if(Clear(A,B)){Out={A,B,To};return true;}
    return false;
}
