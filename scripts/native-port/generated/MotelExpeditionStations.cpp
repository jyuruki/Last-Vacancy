#include "MotelRoom.h"

#include "MotelStation.h"
#include "MotelDestination.h"
#include "MotelExpedition.h"




uint8 AMotelRoom::QuestFamily() const {return uint32(RenderedSeed*uint32(0x9e3779b9u)+17u)%3;}
int AMotelRoom::QuestTune() const {return 1+(uint32(RenderedSeed)>>5)%3;}

void AMotelRoom::PlaceExpeditions()
{
    using namespace MotelDestination;using namespace MotelExpedition;
    struct FSocket{int Room; FVector Center,Front;};
    TArray<FSocket> Sockets;
    for(int I=0;I<Layout.Rooms.Num();++I)
    {
        const auto* Plan=GetInteriorPlan(I);
        if(!FMotelLayout::IsDistrict(Layout.Rooms[I].Module) || !Plan || !Plan->ExpeditionPad.IsSet())continue;
        const auto& P=Plan->ExpeditionPad.GetValue();
        Sockets.Add({I,P.Center,-FRotator(0,P.Yaw,0).RotateVector(FVector::RightVector)});
    }
    FRandomStream Rolls(uint32(LayoutSeed)^0xd4708ff5u);
    for(int I=Sockets.Num()-1;I>0;--I)Sockets.Swap(I,Rolls.RandRange(0,I));
    const auto Spawn=[&](const FSocket& S,EPanel Kind){
        const FName Id(*FString::Printf(TEXT("Expedition%d"),S.Room));
        const auto& Info=Panel(Kind);
        AddStation(EMotelStation::Expedition,Id,NAME_None,Info.Title,Info.Price,Kind,S.Center,S.Front.Rotation().Yaw);
        if(Kind==Output && Stations.Num() && Stations.Last()->GetStationId()==Id)QuestReceiver=Stations.Last();
    };
    for(int I=Sockets.Num()-1;I>=0;--I)
    {
        const int DesignId=Layout.Rooms[Sockets[I].Room].District;
        if(!Rare(DesignId))continue;
        Spawn(Sockets[I],EPanel(Vault+DesignId-OrdinaryDesigns));Sockets.RemoveAt(I);
    }
    // A chain only exists when all three reachable physical sockets are available.
    int Used=0;
    if(Sockets.Num()>=3){Spawn(Sockets[0],Receiver);Spawn(Sockets[1],Input);Spawn(Sockets[2],Output);Used=3;}
    for(int I=Used;I<Sockets.Num();++I)
    {
        const auto& R=Layout.Rooms[Sockets[I].Room];const auto& D=DesignForModule(R.Module,R.District);
        EPanel Kind=Vent;
        if(D.Hero==EProp::Press || D.Hero==EProp::Lift || D.Hero==EProp::Sawmill || D.Hero==EProp::Gantry)Kind=Press;
        else if(D.Hero==EProp::Washer || D.Hero==EProp::IceCream || D.Hero==EProp::FishStall || D.Section==ESection::Basin)Kind=Frost;
        else if(Outside(D.Building) || D.Hero==EProp::Dynamo || D.Hero==EProp::Radio)Kind=Coil;
        if(I==Sockets.Num()-1 && Rolls.FRand()<.18f)Kind=Altar;
        Spawn(Sockets[I],Kind);
    }
}
