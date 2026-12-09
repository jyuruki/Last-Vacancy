#include "MotelRoom.h"
#include "MotelAtlas.h"
#include "MotelRailService.h"
#include "MotelExpedition.h"
void AMotelRoom::PlaceAtlasEquipment()
{
    FacilityPads.Reset();
    const int Theme=MotelAtlas::Theme(Layout.Rooms[0]);
    FRandomStream Draw(uint32(LayoutSeed)^0x8cfe74U);
    TArray<int> Rooms;for(int I=0;I<Layout.Rooms.Num();++I)Rooms.Add(I);
    for(int I=Rooms.Num()-1;I>0;--I)Rooms.Swap(I,Draw.RandRange(0,I));
    TSet<int> Served;
    int MissionPanels=0;
    bool bHasAnchor=false;
    FMotelPassageMask ArrivalWing;
    if(Theme==MotelAtlas::Hotel && Layout.Rooms[0].bVenueArchitecture)
        for(int Edge=0;Edge<Layout.Passages.Num();++Edge)if(Layout.Passages[Edge].Outside)ArrivalWing.Add(Edge);
    for(int Rank=0;Rank<Rooms.Num();++Rank){
        const int I=Rooms[Rank];const auto& R=Layout.Rooms[I];
        const bool TowerLobby=R.bVenueArchitecture && Theme==MotelAtlas::Tower && R.Slot==FIntPoint(0,1);
        const bool NewRail=R.bVenueArchitecture && Theme==MotelAtlas::Rail;
        const bool PlatformStop=NewRail && R.Slot.Y==0 && (R.RailLine>=0 || I==0 || Layout.Rooms[I-1].MallZone!=R.MallZone);
        if(PlatformStop && R.RailAxis>=0){
            for(int Face:{-1,1}){
                if(Face<0 && R.RailForm!=MotelRail::Island)continue;
                const auto Mark=MotelRail::Point(R,0.,MotelRail::ShuttleEdge(R,Face));
                AddStation(EMotelStation::VenueDevice,FName(*FString::Printf(TEXT("Board_%d_%d"),I,Face)),TEXT("AtlasTransit"),
                    MotelAtlas::StationName(R),0,I,Mark,(MotelRail::Across(R)*Face).Rotation().Yaw);
            }
        }else if(PlatformStop && R.RailLine>=0){
            for(int Direction:{-1,1}){
                const bool Island=R.RailAxis>=0 && R.RailForm==MotelRail::Island;
                if(!Island && !MotelRail::Terminus(Layout,R,Direction))continue;
                const double In=MotelRail::OppositeFace(R,Direction)?-1.:1.;
                const auto Mark=MotelRail::Point(R,Direction*MotelRail::BoardingOffset,MotelRail::BoardingEdge(R,Direction)+In*15.);
                const auto Id=FName(*FString::Printf(TEXT("Local_%s_%d"),Direction>0?TEXT("East"):TEXT("West"),I));
                AddStation(EMotelStation::VenueDevice,Id,TEXT("AtlasTransit"),
                    MotelAtlas::StationName(R),0,I,Mark,(MotelRail::Across(R)*In).Rotation().Yaw);
            }
        }else if(PlatformStop){
            AddStation(EMotelStation::VenueDevice,FName(*FString::Printf(TEXT("Local_%d"),I)),TEXT("AtlasTransit"),
                MotelAtlas::Address(R),0,I,R.Center+FVector(0,15.-R.Half.Y,0),90.f);
        }
        if(TowerLobby){
            AddStation(EMotelStation::VenueDevice,FName(*FString::Printf(TEXT("Lift_%d"),I)),TEXT("AtlasTransit"),
                MotelAtlas::Address(R),0,I,R.Center-FVector(0,R.Half.Y,0),90.f);
        }
        struct FMount{FVector Back,Front;};TArray<FMount> Mounts;
        for(int Iter=0;Iter<4;++Iter){
            const int Side=(Iter+I)%4;const auto N=FMotelLayout::Normal(Side);
            if(PlatformStop && R.RailAxis>=0 && N.Dot(MotelRail::Across(R))<-.9)continue;
            const double Half=(Side<2?R.Half.Y:R.Half.X);
            const auto Tangent=FMotelLayout::Tangent(Side);TArray<FVector2D> Holes;
            if(TowerLobby && Side==2)Holes.Add({0.,310.});
            if(Side==0 && FMotelCity::ExitGallery(Layout,I))Holes.Add({0.,470.});
            if(PlatformStop && FMotelLayout::Normal(Side).Dot(MotelRail::Across(R))<-.9)Holes.Add({0.,R.RailLine>=0?452.:295.});
            for(const auto& E:Layout.Entrances)if(E.Room==I && E.Side==Side)Holes.Add({E.Offset,236.});
            for(const auto& E:Layout.Passages){
                const double Margin=R.bVenueArchitecture?E.HalfWidth+100.:236.;
                if(E.A==I && E.SideA==Side)Holes.Add({(E.MouthA-R.Center).Dot(Tangent),Margin});
                if(E.B==I && (E.SideA^1)==Side)Holes.Add({(E.MouthB-R.Center).Dot(Tangent),Margin});}
            for(double Frac:{.76,-.76,.35,-.35,0.}){
                const double Along=(Half-60.)*Frac;
                if(Holes.ContainsByPredicate([&](FVector2D H){return FMath::Abs(H.X-Along)<H.Y;}))continue;
                const auto Back=Layout.WallPoint(I,Side,Along)-N*25.;
                if(R.bVenueArchitecture){
                    FBox2D Approach(ForceInit);Approach+=FVector2D(Back-N*35.);Approach+=FVector2D(Back-N*170.);
                    if(!Interiors[I].FreeDestinationSite(Approach,48.))continue;
                }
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
        const int Mission=R.bVenueArchitecture?MissionPanels:Rank;
        if(Mission<3){
            static const TCHAR* Names[][3]={{TEXT("Guest register"),TEXT("Missing room record"),TEXT("Mirror switchboard")},
                {TEXT("Freefall control"),TEXT("Engineering pass"),TEXT("Rooftop telemetry")},{TEXT("Stationmaster intercom"),TEXT("Timetable archive"),TEXT("Signal repeater")}};
            auto* Panel=Attach(EMotelStation::Expedition,NAME_None,Names[Theme][Mission],0,Mission);
            if(Panel)++MissionPanels;
            if(Mission==MotelExpedition::Output)QuestReceiver=Panel;
        }
        const bool StartCluster=R.bVenueArchitecture && Theme==MotelAtlas::Hotel && Layout.NextRoom(Layout.StartingRoom,I,ArrivalWing)!=INDEX_NONE;
        const bool Stop=Theme==MotelAtlas::Hotel?(Rank%3==0 || I==Layout.StartingRoom || StartCluster):
            (!Served.Contains(R.MallZone) && (Theme==MotelAtlas::Tower || R.District==0 || R.District==16 || Rank>Rooms.Num()/2));
        if(Stop && !NewRail && !(R.bVenueArchitecture && Theme==MotelAtlas::Tower) &&
           Attach(EMotelStation::VenueDevice,TEXT("AtlasTransit"),MotelAtlas::Address(R),0,I))Served.Add(R.MallZone);
        if(I==Layout.StartingRoom || I%3==1){
            const TCHAR* Stock[]={TEXT("Carbine"),TEXT("Scattergun"),TEXT("SMG"),TEXT("Burst"),TEXT("Marksman"),TEXT("Magnum")};
            Attach(EMotelStation::Wall,I==Layout.StartingRoom?FName(TEXT("Carbine")):FName(Stock[I%6]),I==Layout.StartingRoom?TEXT("Roadmaster"):TEXT("Wall requisition"),I==Layout.StartingRoom?450:800,INDEX_NONE);
        }
        const bool Platform=NewRail?PlatformStop:Theme==MotelAtlas::Rail && (R.District==0 || R.District==9 || R.District==16 || R.District==18 || R.District==19);
        if(Platform){
            Attach(EMotelStation::Expedition,NAME_None,TEXT("Call the through express"),MotelExpedition::Panel(MotelExpedition::PassingTrain).Price,MotelExpedition::PassingTrain);
        }else if(Theme==MotelAtlas::Hotel && (R.bVenueArchitecture?Rank>=3 && !bHasAnchor:Rank==3)){
            bHasAnchor=Attach(EMotelStation::Expedition,NAME_None,TEXT("Brass reality anchor"),MotelExpedition::Panel(MotelExpedition::RealityAnchor).Price,MotelExpedition::RealityAnchor)!=nullptr;
        }
        if(R.District>=MotelAtlas::Common){
            Attach(EMotelStation::Expedition,NAME_None,MotelAtlas::RoomTitle(Theme,R.District),750,MotelExpedition::Vault);
        }else if(Rank>=3 && Rank%4==3){
            const int K=Theme==0?MotelExpedition::Frost:Theme==1?(I%2?MotelExpedition::Vent:MotelExpedition::Press):MotelExpedition::Coil;
            Attach(EMotelStation::Expedition,NAME_None,Theme==0?TEXT("Spatial rupture"):Theme==1?(I%2?TEXT("Purge ventilation"):TEXT("Construction hoist")):TEXT("Track isolation relay"),MotelExpedition::Panel(K).Price,K);
        }
        if(R.bVenueArchitecture && Mounts.IsValidIndex(Next)){
            const auto& M=Mounts[Next];
            FacilityPads.Add({I,M.Back,M.Front,Zone,FName(*(Zone.ToString()+TEXT("_B")))});
        }
    }
}
