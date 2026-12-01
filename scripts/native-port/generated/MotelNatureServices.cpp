#include "MotelRoom.h"
#include "MotelNature.h"
#include "MotelStation.h"

FVector AMotelRoom::TrailSurface(FVector P) const
{
    FHitResult Hit;
    for(const auto& Part:TrailTerrain)if(Part.IsValid() && Part->LineTraceComponent(Hit,P+FVector(0,0,1400),P-FVector(0,0,1400),FCollisionQueryParams::DefaultQueryParam))
        return Hit.ImpactPoint;
    return P;
}

void AMotelRoom::PlaceNatureTrailheads()
{
    using namespace Timberline;
    static const TCHAR* Guns[]={TEXT("Carbine"),TEXT("Scattergun"),TEXT("Marksman"),TEXT("Burst")};
    static const int Prices[]={550,700,950,900};
    FacilityPads.Reset();
    for(int I=0;I<Layout.Rooms.Num();++I){
        const auto& R=Layout.Rooms[I];const FVector D=Forward(R),T(-D.Y,D.X,0),Pad=TrailSurface(Kiosk(R));
        const auto Zone=FName(*FString::Printf(TEXT("Trail%02d_%d_%d"),R.District,R.Slot.X,R.Slot.Y));
        FacilityPads.Add({I,Pad-D*40.+FVector(0,0,16.),D,Zone,Zone});
        if(I!=Layout.StartingRoom && I%4!=0)continue;
        const int Weapon=I==Layout.StartingRoom?0:1+(R.District%3);
        // The sign's reverse side serves as the outfitter rack; its approach is independent of the vending side.
        AddStation(EMotelStation::Wall,FName(*FString::Printf(TEXT("TrailGear%d"),I)),Guns[Weapon],Guns[Weapon],Prices[Weapon],
            INDEX_NONE,Pad-D*58.+FVector(0,0,17.),(-D).Rotation().Yaw);
    }
}

