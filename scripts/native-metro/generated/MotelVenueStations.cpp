#include "MotelRoom.h"
#include "MotelStation.h"











namespace Venue
{
const FName Phone(TEXT("ServicePhone")), Valve(TEXT("Washdown")), Shutter(TEXT("ShopShutter"));
constexpr float RingTime=9.f, PhoneRecharge=25.f, FlushTime=2.6f, ValveRecharge=17.f;
constexpr double JetLength=740.;
bool FloorAt(UWorld* World,FVector P,FVector& Floor)
{
    FHitResult Hit;
    if(!World->LineTraceSingleByChannel(Hit,P+FVector(0,0,48),P-FVector(0,0,56),ECC_Visibility)
        || Hit.ImpactNormal.Z<.86)return false;
    Floor=Hit.ImpactPoint;
    return true;
}

// Check the actual floor and the clear span of the pressure jet before installing fixtures.
bool FitDevice(const AMotelRoom& Site,int Room,FName Kind,FVector Guess,double Yaw,FVector& Base)
{
    const auto* World=Site.GetWorld();
    const auto& Plan=Site.GetFloorPlan();
    if(!FloorAt(Site.GetWorld(),Guess,Base) || Plan.At(Base+FVector(0,0,80))!=Room)return false;
    const bool IsValve=Kind==Venue::Valve;
    const FQuat Rot(FVector::UpVector,FMath::DegreesToRadians(Yaw));
    const double Start=-32.;
    const double End=IsValve?665.:150.;
    const double Width=IsValve?59.:41.;
    const FVector Offset=Rot.RotateVector(FVector((Start+End)*.5,0,0));
    if(World->OverlapBlockingTestByChannel(Base+Offset+FVector(0,0,80),Rot,ECC_Visibility,
        FCollisionShape::MakeBox(FVector((End-Start)*.5,Width,62))))return false;
    for(double X:{Start,(Start+End)*.5,End})for(double Y:{-Width,Width}){
        FVector Floor;
        const FVector Point=Base+Rot.RotateVector(FVector(X,Y,0));
        if(Plan.At(Point+FVector(0,0,80))!=Room || !FloorAt(Site.GetWorld(),Point,Floor)
            || FMath::Abs(Floor.Z-Base.Z)>9.)return false;
    }
    return true;
}
}

void AMotelRoom::PlaceVenueDevices()
{
    RingingPhone.Reset();
    if(!HasAuthority() || Layout.Rooms.IsEmpty() || FMotelLayout::IsNatureSeed(LayoutSeed))return;
    if(FMotelLayout::IsMallSeed(LayoutSeed)){
        for(int R=0;R<Interiors.Num();++R){
            if(!Interiors[R].Shop.IsSet())continue;
            SetShopShutterClosed(R,false);
            const auto& Shop=Interiors[R].Shop.GetValue();
            const auto Outward=Shop.ShutterSide()*Shop.Along;
            AddStation(EMotelStation::VenueDevice,FName(*FString::Printf(TEXT("ShopShutter_%d"),R)),
                Venue::Shutter,TEXT("Storefront shutter"),0,R,Shop.ShutterCenter(),Outward.Rotation().Yaw);
        }
        return;
    }
    const FName Kind=FMotelLayout::IsFerrySeed(LayoutSeed)?Venue::Valve:Venue::Phone;
    TArray<int> Order{Layout.StartingRoom};
    if(Kind==Venue::Valve){
        for(int R=0;R<Layout.Rooms.Num();++R)
            if(FMotelLayout::IsShip(Layout.Rooms[R].Module))Order.AddUnique(R);
    }
    for(const auto& Edge:Layout.Passages){
        if(Edge.A==Layout.StartingRoom)Order.AddUnique(Edge.B);
        if(Edge.B==Layout.StartingRoom)Order.AddUnique(Edge.A);
    }
    for(int R=0;R<Layout.Rooms.Num();++R)Order.AddUnique(R);
    int Placed=0;
    for(int R:Order){
        const auto& Cell=Layout.Rooms[R];
        const uint32 Salt=HashCombineFast(uint32(LayoutSeed),uint32(R+1));
        FVector Base=Cell.Center;double Yaw=0.;
        bool Found=false;
        // Prioritize the outside thirds to keep the principal escape aisle open.
        constexpr double Lanes[]={-.54,.54,-.26,.26,0.,-.72,.72};
        for(int J=0;J<49 && !Found;++J){
            const double X=Lanes[(J/7+Salt%7)%7]*Cell.Half.X;
            const double Y=Lanes[(J%7+(Salt>>4)%7)%7]*Cell.Half.Y;
            const FVector Guess=Cell.Center+FVector(X,Y,0);
            const bool Reserved=Stations.ContainsByPredicate([&](const AMotelStation* S){
                return IsValid(S) && FMath::Abs(Guess.Z-S->GetActorLocation().Z)<140.
                    && FVector::DistSquared2D(Guess,S->GetActorLocation())<FMath::Square(190.);
            });
            if(Reserved)continue;
            for(int D=0;D<4 && !Found;++D){
                Yaw=90.*((D+Salt)%4);
                Found=Venue::FitDevice(*this,R,Kind,Guess,Yaw,Base);
            }
        }
        if(!Found)continue;
        const FString Label=Kind==Venue::Phone?FString::Printf(TEXT("Extension %03d"),201+Placed):
            FString(TEXT("Deck washdown"));
        const FName Id(*FString::Printf(TEXT("%s_%d"),*Kind.ToString(),R));
        AddStation(EMotelStation::VenueDevice,Id,Kind,Label,0,R,Base,Yaw);
        if(++Placed>=(Kind==Venue::Phone?7:4))break;
    }
}

