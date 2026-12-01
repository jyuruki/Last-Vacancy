#include "MotelRoom.h"
#include "MotelAtlas.h"
#include "MotelExpedition.h"
void AMotelRoom::PlaceAtlasEquipment()
{
    FacilityPads.Reset();
    const int Theme=MotelAtlas::Theme(Layout.Rooms[0]);
    FRandomStream Draw(uint32(LayoutSeed)^0x8cfe74U);
    TArray<int> Rooms;for(int I=0;I<Layout.Rooms.Num();++I)Rooms.Add(I);
    for(int I=Rooms.Num()-1;I>0;--I)Rooms.Swap(I,Draw.RandRange(0,I));
    TSet<int> Served;
    for(int Rank=0;Rank<Rooms.Num();++Rank){
        const int I=Rooms[Rank];const auto& R=Layout.Rooms[I];
        struct FMount{FVector Back,Front;};TArray<FMount> Mounts;
        for(int Iter=0;Iter<4;++Iter){
            const int Side=(Iter+I)%4;const auto N=FMotelLayout::Normal(Side);
            const double Half=(Side<2?R.Half.Y:R.Half.X);
            const auto Tangent=FMotelLayout::Tangent(Side);TArray<double> Holes;
            for(const auto& E:Layout.Entrances)if(E.Room==I && E.Side==Side)Holes.Add(E.Offset);
            for(const auto& E:Layout.Passages){
                if(E.A==I && E.SideA==Side)Holes.Add((E.MouthA-R.Center).Dot(Tangent));
                if(E.B==I && (E.SideA^1)==Side)Holes.Add((E.MouthB-R.Center).Dot(Tangent));}
            for(double Frac:{.76,-.76,.35,-.35,0.}){
                const double Along=(Half-60.)*Frac;
                if(Holes.ContainsByPredicate([&](double H){return FMath::Abs(H-Along)<236.;}))continue;
                const auto Back=Layout.WallPoint(I,Side,Along)-N*25.;
                if(Mounts.ContainsByPredicate([&](const auto& M){return FVector::DistSquared(M.Back,Back)<FMath::Square(325.);}))continue;
                Mounts.Add({Back,-N});
            }
        }
        if(Mounts.IsEmpty())continue;
        const FName Zone(*FString::Printf(TEXT("Atlas_%d_%d"),Theme,I));
        FacilityPads.Add({I,Mounts[0].Back,Mounts[0].Front,Zone,Zone});
        int Next=1;
        auto Attach=[&](EMotelStation Kind,FName Item,const FString& Label,int Price,int Edge){
            if(!Mounts.IsValidIndex(Next))return static_cast<AMotelStation*>(nullptr);
            const auto& M=Mounts[Next++];const FName Key(*FString::Printf(TEXT("A%d_%d"),I,Next));
            AddStation(Kind,Key,Item,Label,Price,Edge,M.Back+M.Front*7.,M.Front.Rotation().Yaw);
            return Stations.Num() && Stations.Last()->GetStationId()==Key?Stations.Last():nullptr;
        };
        if(Rank<3){
            static const TCHAR* Names[][3]={{TEXT("Guest register"),TEXT("Missing room record"),TEXT("Mirror switchboard")},
                {TEXT("Freefall control"),TEXT("Engineering pass"),TEXT("Rooftop telemetry")},{TEXT("Stationmaster intercom"),TEXT("Timetable archive"),TEXT("Signal repeater")}};
            auto* Panel=Attach(EMotelStation::Expedition,NAME_None,Names[Theme][Rank],0,Rank);
            if(Rank==MotelExpedition::Output)QuestReceiver=Panel;
        }
        const bool Stop=Theme==MotelAtlas::Hotel?(Rank%3==0 || I==Layout.StartingRoom):
            (!Served.Contains(R.MallZone) && (Theme==MotelAtlas::Tower || R.District==0 || R.District==16 || Rank>Rooms.Num()/2));
        if(Stop && Attach(EMotelStation::VenueDevice,TEXT("AtlasTransit"),MotelAtlas::Address(R),0,I))Served.Add(R.MallZone);
        if(I==Layout.StartingRoom || I%3==1){
            const TCHAR* Stock[]={TEXT("Carbine"),TEXT("Scattergun"),TEXT("SMG"),TEXT("Burst"),TEXT("Marksman"),TEXT("Magnum")};
            Attach(EMotelStation::Wall,I==Layout.StartingRoom?FName(TEXT("Carbine")):FName(Stock[I%6]),I==Layout.StartingRoom?TEXT("Roadmaster"):TEXT("Wall requisition"),I==Layout.StartingRoom?450:800,INDEX_NONE);
        }
        const bool Platform=Theme==MotelAtlas::Rail && (R.District==0 || R.District==9 || R.District==16 || R.District==18 || R.District==19);
        if(Platform){
            Attach(EMotelStation::Expedition,NAME_None,TEXT("Call the through express"),MotelExpedition::Panel(MotelExpedition::PassingTrain).Price,MotelExpedition::PassingTrain);
        }else if(Theme==MotelAtlas::Hotel && Rank==3){
            Attach(EMotelStation::Expedition,NAME_None,TEXT("Brass reality anchor"),MotelExpedition::Panel(MotelExpedition::RealityAnchor).Price,MotelExpedition::RealityAnchor);
        }
        if(R.District>=MotelAtlas::Common){
            Attach(EMotelStation::Expedition,NAME_None,MotelAtlas::RoomTitle(Theme,R.District),750,MotelExpedition::Vault);
        }else if(Rank>=3 && Rank%4==3){
            const int K=Theme==0?MotelExpedition::Frost:Theme==1?(I%2?MotelExpedition::Vent:MotelExpedition::Press):MotelExpedition::Coil;
            Attach(EMotelStation::Expedition,NAME_None,Theme==0?TEXT("Spatial rupture"):Theme==1?(I%2?TEXT("Purge ventilation"):TEXT("Construction hoist")):TEXT("Track isolation relay"),MotelExpedition::Panel(K).Price,K);
        }
    }
}

