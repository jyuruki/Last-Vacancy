#include "MotelRoom.h"
#include "MotelDestination.h"
void AMotelRoom::SpawnStations()
{
    // Every run rebuilds its own initial access mask, including replays of the same seed.
    OpenEdges=FMotelPassageMask();
    if(FMotelLayout::IsOpenWorld(LayoutSeed))
        OpenEdges=Layout.AllOpen();
    else if(FMotelLayout::HasVenueArchitecture(LayoutSeed)){
        // Public suite arches and balcony corridors stay open inside each purchased wing.
        for(int I=0;I<Layout.Passages.Num();++I)if(Layout.Passages[I].Outside)OpenEdges.Add(I);
    }
    else if(FMotelLayout::IsOpenMallSeed(LayoutSeed))
        OpenEdges=Layout.PublicConcourseEdges();
    else if(FMotelLayout::IsMallSeed(LayoutSeed))
    {
        // Start with a public stretch of promenade linking two destinations.
        int PublicWalk=INDEX_NONE;
        double Best=MAX_dbl;
        for(int I=0;I<Layout.Passages.Num();++I)
        {
            const auto& Walk=Layout.Passages[I];
            if(Walk.A!=Layout.StartingRoom && Walk.B!=Layout.StartingRoom)continue;
            const double Cost=FMath::Abs(Walk.MouthA.Z-Walk.MouthB.Z)*6.+Walk.Depth();
            if(Cost<Best){PublicWalk=I;Best=Cost;}
        }
        if(PublicWalk!=INDEX_NONE)OpenEdges.Add(PublicWalk);
    }
    for(int e=0;e<Layout.Passages.Num();++e)
    {
        if(OpenEdges.Has(e))continue;
        const auto& E=Layout.Passages[e];
        static const TCHAR* Hardware[]={TEXT("Swing doors"),TEXT("Roll-up shutter"),TEXT("Folding gate"),TEXT("Chain gate")};
        const auto Destination=Layout.Rooms[E.B].Module;
        FString Label=Hardware[E.Style];
        const bool PublicFront=E.A==Layout.StartingRoom || E.B==Layout.StartingRoom ||
            (FMotelLayout::IsMallSeed(LayoutSeed) &&
             (Layout.NextRoom(Layout.StartingRoom,E.A,OpenEdges)!=INDEX_NONE || Layout.NextRoom(Layout.StartingRoom,E.B,OpenEdges)!=INDEX_NONE));
        int Cost=PublicFront?400:650;
        if(FMotelLayout::HasVenueArchitecture(LayoutSeed)){
            const bool Arrival=Layout.NextRoom(Layout.StartingRoom,E.A,OpenEdges)!=INDEX_NONE ||
                Layout.NextRoom(Layout.StartingRoom,E.B,OpenEdges)!=INDEX_NONE;
            Cost=Arrival?400:650;
            Label=Destination==FMotelLayout::TowerFloor?TEXT("Service access"):TEXT("Guest wing");
        }
        if(Destination==FMotelLayout::PassengerDeck){Label=TEXT("Board M.V. Kestrel");Cost=750;}
        if(Destination==FMotelLayout::EngineRoom){Label=TEXT("Engine room companionway");Cost=1000;}
        if(Destination==FMotelLayout::Wheelhouse){Label=TEXT("Wheelhouse companionway");Cost=1250;}
        if(FMotelLayout::IsDistrict(Destination) && Layout.Rooms[E.B].District==MotelDestination::OrdinaryDesigns){Label=TEXT("Vault security gate");Cost=1350;}
        const float Facing=(-FMotelLayout::Normal(E.SideA)).Rotation().Yaw;
        const FName Skins[]={TEXT("Swing"),TEXT("Shutter"),TEXT("Lattice"),TEXT("Chain")};
        FName Skin=Skins[E.Style];
        if(FMotelLayout::IsMallSeed(LayoutSeed))
        {
            if(FMath::Abs(E.MouthA.Z-E.MouthB.Z)>50.)
            {
                Skin=TEXT("MallEscalator");Label=TEXT("Unhook the escalator ropes");
            }
            else if(FMotelLayout::IsOpenMallSeed(LayoutSeed))
            {
                const int Zone=FMath::Max(Layout.Rooms[E.A].MallZone,Layout.Rooms[E.B].MallZone);
                if(Zone==3){Skin=TEXT("MarketDelivery");Label=TEXT("Clear the market delivery");}
                else if(Zone==2){Skin=TEXT("EventQueue");Label=TEXT("Open the event concourse");}
                else {Skin=TEXT("CourtService");Label=TEXT("Reopen the promenade");}
            }
            else if(HashCombineFast(uint32(LayoutSeed),uint32(e+1)*2654435761u)%3==0)
            {
                Skin=TEXT("MallDelivery");Label=TEXT("Clear the delivery carts");
            }
            else
            {
                Skin=TEXT("MallCleaning");Label=TEXT("Reopen the wet floor");
            }
        }
        AddStation(EMotelStation::Door,FName(*FString::Printf(TEXT("Door%d"),e)),Skin,Label,Cost,e,E.GatePoint(),Facing);
    }
    if(FMotelLayout::IsAtlas(LayoutSeed)){PlaceAtlasEquipment();PlaceRunFacilities();return;}
    if(FMotelLayout::IsNatureSeed(LayoutSeed)){PlaceNatureTrailheads();PlaceRunFacilities();return;}
    TSet<int> ZonesWithWallGun;
    for(int r=0;r<Layout.Rooms.Num();++r)
    {
        const auto& R=Layout.Rooms[r];
        const FVector Scale(R.Half.X/770.,R.Half.Y/540.,1);
        auto At=[&](EMotelStation Kind,const TCHAR* Id,const TCHAR* Item,const TCHAR* Text,int Price,FVector Where,float Yaw)
        {
            FVector Location=R.Center+Where*Scale;
            if(const auto* Plan=GetInteriorPlan(r))
            {
                const bool Upper=Kind==EMotelStation::Pack || R.Module==FMotelLayout::Diner;
                Location=Upper?Plan->UpperStation:Plan->LowerStation;
                Yaw=Upper?Plan->UpperYaw:Plan->LowerYaw;
            }
            else if(Kind==EMotelStation::Wall)
            {
                const FVector Front=FRotator(0,Yaw,0).Vector();
                const int Side=FMath::Abs(Front.X)>.5?(Front.X>0?0:1):(Front.Y>0?2:3);
                const double Along=FVector::DotProduct(Location-R.Center,FMotelLayout::Tangent(Side));
                FWallMount Mount;
                if(ReserveWall(r,FName(Id),Side,Along,80,65,158,170,Mount))
                {
                    Location=Mount.Surface+Mount.Front*5.;
                    Yaw=Mount.Front.Rotation().Yaw;
                }
                else UE_LOG(LogTemp,Error,TEXT("No mount for %s in %s"),Id,FMotelLayout::Name(R.Module));
            }
            AddStation(Kind,FName(Id),FName(Item),Text,Price,INDEX_NONE,Location,Yaw);
        };
        if(FMotelLayout::IsDistrict(R.Module))
        {
            static const TCHAR* Weapons[]={TEXT("Scattergun"),TEXT("Carbine"),TEXT("SMG"),TEXT("Burst"),TEXT("Coach"),TEXT("Drum"),TEXT("Marksman")};
            static const int Prices[]={700,550,750,900,850,1500,950};
            const int Pick=(R.District+(uint32(R.DistrictSeed)>>5)%7)%7;
            // Both the gun and the vending apron need frontage. Reserve the
            // finished bay's exact span before the wall-gun mount searches.
            if(const auto* Plan=GetInteriorPlan(r); Plan && Plan->StationPad.IsSet())
            {
                const auto& Pad=Plan->StationPad.GetValue();
                const FVector Back=FRotator(0,Pad.Yaw,0).RotateVector(FVector::RightVector);
                const int Side=FMath::Abs(Back.X)>.5?(Back.X<0?0:1):(Back.Y<0?2:3);
                const double Along=FVector::DotProduct(Pad.Center-R.Center,FMotelLayout::Tangent(Side));
                const FName BayId(TEXT("WallFacilityBay"));
                if(!WallMounts.ContainsByPredicate([&](const FWallMount& M){return M.Room==r && M.Id==BayId;}))
                    WallMounts.Add({r,Side,BayId,Pad.Center+Back*54.,-Back,Along,122.,0.,210.});
            }
            const FName Id(*FString::Printf(TEXT("WallDistrict%d"),R.District));
            FWallMount Mount;
            int GunSide=R.District%4;double GunAlong=R.Half.Y*.3;
            const auto* Plan=GetInteriorPlan(r);
            if(R.MallZone!=INDEX_NONE && (ZonesWithWallGun.Contains(R.MallZone) || !Plan || !Plan->GunPad.IsSet()))continue;
            if(Plan && Plan->GunPad.IsSet()){
                const auto& Pad=Plan->GunPad.GetValue();const FVector Back=FRotator(0,Pad.Yaw,0).RotateVector(FVector::RightVector);
                GunSide=FMath::Abs(Back.X)>.5?(Back.X<0?0:1):(Back.Y<0?2:3);
                GunAlong=FVector::DotProduct(Pad.Center-R.Center,FMotelLayout::Tangent(GunSide));
            }
            if(ReserveWall(r,Id,GunSide,GunAlong,81.,65.,158.,173.,Mount)){
                AddStation(EMotelStation::Wall,Id,FName(Weapons[Pick]),Weapons[Pick],Prices[Pick],INDEX_NONE,Mount.Surface+Mount.Front*5.,Mount.Front.Rotation().Yaw);
                if(R.MallZone!=INDEX_NONE)ZonesWithWallGun.Add(R.MallZone);
            }
            continue;
        }
        if(FMotelLayout::IsFerrySeed(LayoutSeed))
        {
            const auto Fixture=[&](EMotelStation Kind,const TCHAR* Id,const TCHAR* Item,const TCHAR* Label,int Price,FVector Pos,float Facing)
            {At(Kind,Id,Item,Label,Price,Pos/Scale,Facing);};
            switch(R.Module)
            {
                case FMotelLayout::DepartureHall:
                    Fixture(EMotelStation::Wall,TEXT("WallCarbine"),TEXT("Carbine"),TEXT("CARBINE"),550,{-180,724,0},-90);break;
                case FMotelLayout::Baggage:
                    Fixture(EMotelStation::Wall,TEXT("WallSMG"),TEXT("SMG"),TEXT("SMG"),750,{899,434,0},180);break;
                case FMotelLayout::ShorePower:
                    Fixture(EMotelStation::Wall,TEXT("WallDrum"),TEXT("Drum"),TEXT("NIGHT PORTER"),1500,{744,780,0},-90);break;
                case FMotelLayout::Boarding:
                    Fixture(EMotelStation::Pack,TEXT("Pack"),TEXT("Pack"),TEXT("PACK-A-PUNCH"),2500,{},0);
                    Fixture(EMotelStation::Wall,TEXT("WallBurst"),TEXT("Burst"),TEXT("TRIPLICATE"),900,{},0);break;
                case FMotelLayout::Customs:
                    Fixture(EMotelStation::Wall,TEXT("WallScattergun"),TEXT("Scattergun"),TEXT("SCATTERGUN"),700,{-684,25,0},0);break;
                case FMotelLayout::MailShed:
                    Fixture(EMotelStation::Wall,TEXT("WallCoach"),TEXT("Coach"),TEXT("TWIN PINES"),850,{561,-711,0},90);break;
            }
            continue;
        }
        switch(R.Module)
        {
            case FMotelLayout::Office:
                At(EMotelStation::Wall,TEXT("WallCarbine"),TEXT("Carbine"),TEXT("CARBINE"),550,{-190,481,0},-90);
                break;
            case FMotelLayout::Laundry:
                At(EMotelStation::Wall,TEXT("WallSMG"),TEXT("SMG"),TEXT("SMG"),750,{-350,480,0},-90);break;
            case FMotelLayout::Guest:
                At(EMotelStation::Wall,TEXT("WallScattergun"),TEXT("Scattergun"),TEXT("SCATTERGUN"),700,{409,-472,0},90);break;
            case FMotelLayout::Workshop:
                At(EMotelStation::Pack,TEXT("Pack"),TEXT("Pack"),TEXT("PACK-A-PUNCH"),2500,{390,392,0},-90);break;
        }
        switch(R.Module)
        {
            case FMotelLayout::Diner:At(EMotelStation::Wall,TEXT("WallBurst"),TEXT("Burst"),TEXT("TRIPLICATE"),900,{385,-476,0},90);break;
            case FMotelLayout::Workshop:At(EMotelStation::Wall,TEXT("WallDrum"),TEXT("Drum"),TEXT("NIGHT PORTER"),1500,{450,-450,0},90);break;
            case FMotelLayout::Court:At(EMotelStation::Wall,TEXT("WallMarksman"),TEXT("Marksman"),TEXT("LOOKOUT"),1100,{-420,450,0},-90);break;
            case FMotelLayout::IceHouse:At(EMotelStation::Wall,TEXT("WallCoach"),TEXT("Coach"),TEXT("TWIN PINES"),850,{435,-445,0},90);break;
            case FMotelLayout::Guest:At(EMotelStation::Wall,TEXT("WallMachinePistol"),TEXT("MachinePistol"),TEXT("WAKE-UP CALL"),650,{-276,-449,0},90);break;
        }
    }
    PlaceRunFacilities();
    PlaceExpeditions();
    PlaceVenueDevices();
}
