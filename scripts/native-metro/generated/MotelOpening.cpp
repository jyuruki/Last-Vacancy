#include "MotelRoom.h"
#include "MotelNature.h"
FTransform AMotelRoom::OpeningTransform(int Seat) const
{
    const int I=Layout.StartingRoom;
    const auto& R=Layout.Rooms[I];
    TArray<FVector> Spots;
    FVector Eye,Look;GetRoomView(I,Eye,Look);Spots.Add(Eye);
    for(const auto& Gate:Layout.Passages){
        if(Gate.A==I)Spots.Add(Gate.MouthA-FMotelLayout::Normal(Gate.SideA)*160.);
        if(Gate.B==I)Spots.Add(Gate.MouthB+FMotelLayout::Normal(Gate.SideA)*160.);
    }
    for(double X:{0.,-.33,.33,-.65,.65})for(double Y:{0.,-.33,.33,-.65,.65})
        Spots.Add(R.Center+FVector(R.Half.X*X,R.Half.Y*Y,0));
    FCollisionObjectQueryParams Solid;Solid.AddObjectTypesToQuery(ECC_WorldStatic);Solid.AddObjectTypesToQuery(ECC_WorldDynamic);
    FCollisionQueryParams Query(SCENE_QUERY_STAT(MotelArrival),false);
    for(int Attempt=0;Attempt<Spots.Num();++Attempt){
        FVector Spot=Spots[(Attempt+Seat)%Spots.Num()];
        FHitResult Ground;
        if(R.MountainTerrain)Spot=Timberline::GroundAt(R,Spot);
        const double Probe=R.MountainTerrain?85.:45.;
        if(!GetWorld()->LineTraceSingleByObjectType(Ground,Spot+FVector(0,0,Probe),Spot-FVector(0,0,Probe),Solid,Query) || Ground.ImpactNormal.Z<.8)continue;
        // The lower hemisphere needs slightly more vertical clearance on a hillside.
        const double HillClearance=R.MountainTerrain?43.*(1./Ground.ImpactNormal.Z-1.):0.;
        Spot=Ground.ImpactPoint+FVector(0,0,93.+HillClearance);
        if(GetWorld()->OverlapAnyTestByObjectType(Spot,FQuat::Identity,Solid,FCollisionShape::MakeCapsule(43.,90.),Query))continue;
        return FTransform((Look-Spot).GetSafeNormal2D().Rotation(),Spot);
    }
    // Every chosen opening has breach aprons reserved in the floor plan.
    for(const auto& E:Layout.Entrances)if(E.Room==I)
        return FTransform((-FMotelLayout::Normal(E.Side)).Rotation(),E.Exit+FVector(0,0,4));
    return FTransform(FRotator::ZeroRotator,R.Center+FVector(0,0,93));
}
void AMotelRoom::GetRoomView(int R,FVector& Floor,FVector& Look) const
{
    if(!Layout.Rooms.IsValidIndex(R)){Floor=FVector::ZeroVector;Look={600,0,120};return;}
    if(const FMotelInterior* Plan=GetInteriorPlan(R)){Plan->Vantage(Floor,Look);return;}
    const uint8 Module=Layout.Rooms[R].Module;
    if((Module==FMotelLayout::Linen || Module==FMotelLayout::Store) && GetLandmarkView(R,Floor,Look))
    {
        const FVector Back=(Floor-Look).GetSafeNormal2D();
        TArray<FVector> Path;
        if(LegacyRoomRoute(R,Floor,Floor+Back*110.,Path) && Path.Num()==1)Floor+=Back*110.;
        return;
    }
    const auto& Cell=Layout.Rooms[R];const FVector Scale(Cell.Half.X/770.,Cell.Half.Y/540.,1.);
    FVector From(-440,-140,0),Target(401,250,127);
    switch(Cell.Module)
    {
        case FMotelLayout::Office: From={-615,-145,0};Target={530,102,147};break;
        case FMotelLayout::Generator: From={420,-115,0};Target={-250,304,141};break;
        case FMotelLayout::Court:From={485,140,0};Target={-328,-289,122};break;
        case FMotelLayout::Diner:From={63,86,0};Target={-403,-388,141};break;
        case FMotelLayout::Workshop:From={128,9,0};Target={-374,-390,116};break;
        case FMotelLayout::IceHouse:From={-460,107,0};Target={330,-236,140};break;
        case FMotelLayout::Pool:From={280,-105,0};Target={421,355,-9};break;
    }
    Floor=Cell.Center+From*Scale;Look=Cell.Center+Target*Scale;
}

