#include "MotelRoom.h"
#include "MotelDestination.h"
#include "MotelStation.h"




namespace
{
struct FRunFacility
{
    EMotelStation Kind;
    const TCHAR* Id;
    const TCHAR* Item;
    const TCHAR* Label;
    int32 Price;
    double Depth;
};
const FRunFacility Definitions[]={
    {EMotelStation::Power,TEXT("Generator"),TEXT("Power"),TEXT("MAIN BREAKER"),0,27.},
    {EMotelStation::Box,TEXT("Box"),TEXT("Box"),TEXT("MYSTERY BOX"),950,49.},
    {EMotelStation::Perk,TEXT("Revive"),TEXT("Revive"),TEXT("QUICK REVIVE"),750,44.},
    {EMotelStation::Perk,TEXT("Jug"),TEXT("Jug"),TEXT("JUGGERNOG"),1500,44.},
    {EMotelStation::Perk,TEXT("Speed"),TEXT("Speed"),TEXT("SPEED COLA"),1000,44.},
    {EMotelStation::Perk,TEXT("DoubleTap"),TEXT("DoubleTap"),TEXT("DOUBLE TAP"),1250,44.},
    {EMotelStation::Pack,TEXT("Pack"),TEXT("Pack"),TEXT("PACK-A-PUNCH"),2500,60.}
};
TConstArrayView<FRunFacility> RunFacilities(int32 Seed)
{
    // The lodge workshop and ferry engine deck already have a built-in upgrade bench.
    return MakeArrayView(Definitions).Left(UE_ARRAY_COUNT(Definitions)-((FMotelLayout::IsAtlas(Seed) || FMotelLayout::IsMallSeed(Seed) || FMotelLayout::IsNatureSeed(Seed))?0:1));
}
FName FacilityZone(const FMotelLayout::FRoom& Room)
{
    if(Room.Module==FMotelLayout::MallWing)return FName(*FString::Printf(TEXT("MallWing%02d"),Room.District));
    if(FMotelLayout::IsDistrict(Room.Module))return FName(*FString::Printf(TEXT("%sWing%02d"),Room.Module==FMotelLayout::FerryWing?TEXT("Harbor"):TEXT("Lodge"),Room.District));
    return FName(*FString(FMotelLayout::Name(Room.Module)).Replace(TEXT(" "),TEXT("")));
}
}

// A pad fits the largest animated chest lid as well as a vending cabinet.
// Scan after the static scenery, doors, wall guns and upgrade bench exist.
void AMotelRoom::CollectFacilityPads()
{
    FacilityPads.Reset();
    FCollisionObjectQueryParams Objects;
    Objects.AddObjectTypesToQuery(ECC_WorldStatic);Objects.AddObjectTypesToQuery(ECC_WorldDynamic);
    FCollisionQueryParams Query(SCENE_QUERY_STAT(MotelFacilityPad),false);
    const FVector Up=FVector::UpVector;
    for(int RoomIndex=0;RoomIndex<Layout.Rooms.Num();++RoomIndex)
    {
        const auto& R=Layout.Rooms[RoomIndex];
        const auto* Plan=GetInteriorPlan(RoomIndex);
        const FName Zone=FacilityZone(R);
        TArray<TPair<FVector,FVector>> ProtectedRoutes;
        if(Plan && !FMotelLayout::IsDistrict(R.Module))
        {
            // Core interiors plan their paths before actors exist. A machine
            // must leave their planned portal, stair and landmark routes clear.
            TArray<FVector> Targets;
            for(const auto& Cell:Plan->Cells)Targets.Add(Cell.Center);
            for(const auto& Stair:Plan->Stairs)Targets.Add(Stair.Approach());
            for(const auto& Deck:Plan->Platforms)Targets.Add((Deck.Min+Deck.Max)*.5);
            Targets.Add(Plan->LowerStation+FRotator(0,Plan->LowerYaw,0).Vector()*166.);
            Targets.Add(Plan->UpperStation+FRotator(0,Plan->UpperYaw,0).Vector()*(R.Module==FMotelLayout::Workshop?205.:166.));
            for(const auto& E:Layout.Entrances)if(E.Room==RoomIndex)Targets.Add({E.Exit.X,E.Exit.Y,R.Center.Z});
            for(const auto& G:Layout.Passages)
            {
                const auto N=FMotelLayout::Normal(G.SideA)*91.;
                if(G.A==RoomIndex)Targets.Add(G.MouthA-N);
                if(G.B==RoomIndex)Targets.Add(G.MouthB+N);
            }
            for(FVector Target:Targets)for(int Reverse=0;Reverse<2;++Reverse)
            {
                const FVector Start=Reverse?Target:R.Center, End=Reverse?R.Center:Target;
                TArray<FVector> Route;FVector From=Start;
                if(Plan->Route(Start+Up*88.,End+Up*88.,Route))
                    for(FVector To:Route){ProtectedRoutes.Emplace(From,To);From=To;}
            }
        }
        const int First=FacilityPads.Num();
        const TCHAR* Reason=TEXT("unreserved");
        const auto Try=[&](FVector Back,const FVector& Front,int Serial)
        {
            // Find the actual wall face. Ship bulkheads and motel masonry have
            // different thicknesses. Check the ends to avoid spanning a window.
            const FVector Across=FVector::CrossProduct(Up,Front);
            FHitResult Wall;
            for(double Along:{0.,-83.,83.})
            {
                for(double Z:{44.,152.})
                {
                    const FVector Point=Back+Across*Along+Up*Z;
                    if(!GetWorld()->LineTraceSingleByChannel(Wall,Point+Front*22.,Point-Front*22.,ECC_Visibility,Query)
                        || Wall.GetActor()!=this || FVector::DotProduct(Wall.ImpactNormal,Front)<.96){Reason=TEXT("backing");return;}
                    const double Offset=FVector::DotProduct(Wall.ImpactPoint-Point,Front);
                    if(Along==0. && Z==44.)Back+=Front*Offset;
                    else if(FMath::Abs(Offset)>4.){Reason=TEXT("back-plane");return;}
                }
            }
            const FVector Origin=Back+Front*51.;
            const FVector Extent=Front.GetAbs()*50.+Across.GetAbs()*92.;
            if(!CanFurnish(RoomIndex,FVector2D(Origin-R.Center),FVector2D(Extent))){Reason=TEXT("mouth");return;}
            const FVector Mid=Back+Front*59.+Up*104.;
            const FVector Body=Front.GetAbs()*48.+Across.GetAbs()*94.+Up*98.;
            const FBox MachineBounds(Mid-Body,Mid+Body);
            if(!ClearDressing(MachineBounds))
            {
                Reason=TEXT("dressing");
#if !UE_BUILD_SHIPPING
                if(FMotelLayout::IsDistrict(R.Module) && FParse::Param(FCommandLine::Get(),TEXT("MotelMachinePads")))
                {
                    for(const auto& Bucket:DressingBounds)
                        if(const auto* Part=Bucket.Value.FindByPredicate([&](const FBox& Obstacle){return Obstacle.Intersect(MachineBounds);}))
                        {
                            UE_LOG(LogTemp,Display,TEXT("MOTEL_FACILITY_DRESSING zone=%s pad=%s relative=%s size=%s"),*Zone.ToString(),
                                *(Back-R.Center).ToCompactString(),*(Part->GetCenter()-Back).ToCompactString(),*Part->GetSize().ToCompactString());break;
                        }
                }
#endif
                return;
            }
            if(GetWorld()->OverlapAnyTestByObjectType(Mid,FQuat::Identity,Objects,FCollisionShape::MakeBox(Body),Query)){Reason=TEXT("body");return;}
            const FBox Obstacle(Origin-Extent-FVector(47,47,18),Origin+Extent+FVector(47,47,201));
            for(const auto& Segment:ProtectedRoutes)
                if(FMath::LineBoxIntersection(Obstacle,Segment.Key,Segment.Value,Segment.Value-Segment.Key)){Reason=TEXT("route-edge");return;}
            // Include the longest and shortest interaction distance. A player
            // at either machine can approach facing its front at full height.
            const FVector Stand=Back+Front*255.;
            if(GetWorld()->SweepTestByObjectType(Back+Front*138.+Up*92.,Stand+Up*92.,FQuat::Identity,Objects,FCollisionShape::MakeCapsule(40,87),Query)){Reason=TEXT("approach");return;}
            for(double Forward:{9.,94.,192.,254.})for(double Side:{-1.,1.})
            {
                const FVector Point=Back+Front*Forward+Across*Side*(Forward<100.?85.:25.);
                FHitResult Floor;
                if(!GetWorld()->LineTraceSingleByObjectType(Floor,Point+Up*12.,Point-Up*18.,Objects,Query)
                    || Floor.ImpactNormal.Z<.96 || FMath::Abs(Floor.ImpactPoint.Z-Back.Z)>3.){Reason=TEXT("floor");return;}
            }
            if(Stations.ContainsByPredicate([&](const auto& S){
                if(!IsValid(S) || FMath::Abs(S->GetActorLocation().Z-Origin.Z)>206.)return false;
                return FVector::Dist2D(S->GetUseLocation(),Origin)<202. || FVector::Dist2D(S->GetApproachLocation(),Origin)<151.;
            })){Reason=TEXT("station");return;}
            TArray<FVector> Route;
            const FVector Reach=Stand+Up*88.;
            if(Plan?!Plan->Route(R.Center+Up*88.,Reach,Route):!LegacyRoomRoute(RoomIndex,R.Center,Stand,Route)){Reason=TEXT("walk");return;}
            const FName Site(*FString::Printf(TEXT("%sP%d"),*Zone.ToString(),Serial));
            for(int I=First;I<FacilityPads.Num();++I)if(FVector::Dist2D(FacilityPads[I].Back,Back)<395.)return;
            FacilityPads.Add({RoomIndex,Back,Front,Zone,Site});
        };
        if(FMotelLayout::IsDistrict(R.Module))
        {
            if(R.Module!=FMotelLayout::MallWing && MotelDestination::Rare(R.District))continue;
            if(Plan && Plan->StationPad.IsSet())
            {
                const auto& Pad=Plan->StationPad.GetValue();
                const FVector Back=FRotator(0,Pad.Yaw,0).RotateVector(FVector::RightVector);
                Try(Pad.Center+Back*54.,-Back,0);
            }
            if(FParse::Param(FCommandLine::Get(),TEXT("MotelMachinePads")))
                UE_LOG(LogTemp,Display,TEXT("MOTEL_FACILITY_PAD zone=%s pad=%d valid=%d reason=%s"),*Zone.ToString(),Plan && Plan->StationPad.IsSet(),FacilityPads.Num()>First,Reason);
            continue;
        }
        for(int Side=0;Side<4;++Side)
        {
            const FVector Front=-FMotelLayout::Normal(Side);
            const double Span=(Side<2?R.Half.Y:R.Half.X)-118.;
            // Center and both extremities are useful in the small ship cabins;
            // longer buildings provide additional stops along the same wall.
            const double Fractions[]={-.65,.65,0.,-.95,.95,-.35,.35,-.80,.80,-.16,.16};
            const int Start=FacilityPads.Num();
            for(int Slot=0;Slot<UE_ARRAY_COUNT(Fractions) && FacilityPads.Num()-Start<2;++Slot)
            {
                const FVector Back=Layout.WallPoint(RoomIndex,Side,Span*Fractions[Slot])+Front*20.;
                Try(Back,Front,Side*20+Slot);
            }
        }
    }
}

void AMotelRoom::PlaceRunFacilities()
{
    const auto Facilities=RunFacilities(LayoutSeed);
    if(FacilityPads.IsEmpty())CollectFacilityPads();
    CurrentFacilityRooms.Reset();BoxSite=NAME_None;ValidBoxSites=FacilityPads.Num();
    FRandomStream Draw;Draw.GenerateNewSeed();
    // Plan every assignment before spawning the replicated actors. Draw rooms
    // uniformly, even if a large hall has more usable wall segments.
    TArray<int32> Best;
    if(RequestedFacilityLocations.Num()==Facilities.Num()){
        for(const FVector& At:RequestedFacilityLocations){
            const int Pad=FacilityPads.IndexOfByPredicate([&](const auto& Site){return Site.Back.Equals(At,2.);});
            if(Pad==INDEX_NONE || Best.Contains(Pad)){Best.Reset();break;}
            Best.Add(Pad);
        }
    }
    const bool Replaying=Best.Num()==Facilities.Num();
    FacilityLocations.Init(FVector::ZeroVector,Facilities.Num());
    int BestScore=MIN_int32;
    for(int Attempt=0;!Replaying && Attempt<48;++Attempt)
    {
        TArray<int32> Seats,Chosen;Chosen.Init(INDEX_NONE,Facilities.Num());
        TSet<int32> UsedRooms;
        int Score=0;bool Ship=false,Destination=false;
        for(int I=0;I<Facilities.Num();++I)Seats.Add(I);
        for(int I=Seats.Num()-1;I>0;--I)Seats.Swap(I,Draw.RandRange(0,I));
        for(int Machine:Seats)
        {
            int BestLocal=MIN_int32,ChosenPad=INDEX_NONE;
            const FName LastZone=LastFacilityRooms.FindRef(FName(Facilities[Machine].Id));
            TArray<int32> Zones;
            for(int I=0;I<FacilityPads.Num();++I)
            {
                const auto& Pad=FacilityPads[I];
                if(Chosen.Contains(I) || (Machine==1 && Pad.Site==PreviousSite) || (Machine==0 && Pad.Room==Layout.StartingRoom))continue;
                const int Local=(UsedRooms.Contains(Pad.Room)?0:8)+(Pad.Zone==LastZone?0:32);
                if(Local>BestLocal){BestLocal=Local;Zones.Reset();}
                if(Local==BestLocal)Zones.AddUnique(Pad.Room);
            }
            if(Zones.Num())
            {
                const int Room=Zones[Draw.RandRange(0,Zones.Num()-1)];
                TArray<int32> Options;
                for(int I=0;I<FacilityPads.Num();++I)
                    if(FacilityPads[I].Room==Room && !Chosen.Contains(I) && !(Machine==1 && FacilityPads[I].Site==PreviousSite))Options.Add(I);
                ChosenPad=Options[Draw.RandRange(0,Options.Num()-1)];
                const auto& Pad=FacilityPads[ChosenPad];
                UsedRooms.Add(Pad.Room);Chosen[Machine]=ChosenPad;Score+=100+BestLocal;
                Ship|=FMotelLayout::IsShip(Layout.Rooms[Room].Module);
                Destination|=FMotelLayout::IsDistrict(Layout.Rooms[Room].Module);
            }
        }
        // Include a life aboard ship and a reason to explore side wings when
        // those regions offer approved pads. Each type can draw either region.
        Score+=int(Ship)+int(Destination);
        if(Score>BestScore){BestScore=Score;Best=MoveTemp(Chosen);}
        if(BestScore>=140*Facilities.Num()+1+int(FMotelLayout::IsFerrySeed(LayoutSeed)))break;
    }
    for(int I=0;I<Facilities.Num();++I)
    {
        if(!Best.IsValidIndex(I) || !FacilityPads.IsValidIndex(Best[I])){UE_LOG(LogTemp,Error,TEXT("No eligible run facility pad for %s on %d"),Facilities[I].Id,LayoutSeed);continue;}
        const auto& Pad=FacilityPads[Best[I]];const auto& Def=Facilities[I];
        AddStation(Def.Kind,Def.Id,Def.Item,Def.Label,Def.Price,INDEX_NONE,Pad.Back+Pad.Front*(Def.Depth+1.),Pad.Front.Rotation().Yaw);
        CurrentFacilityRooms.Add(FName(Def.Id),Pad.Zone);
        FacilityLocations[I]=Pad.Back;
        if(Def.Kind==EMotelStation::Box)BoxSite=Pad.Site;
    }
    LastFacilityRooms=CurrentFacilityRooms;
    UE_LOG(LogTemp,Display,TEXT("MOTEL_FACILITY_RUN seed=%d pads=%d power=%s box=%s revive=%s jug=%s speed=%s double=%s"),LayoutSeed,FacilityPads.Num(),
        *CurrentFacilityRooms.FindRef(TEXT("Generator")).ToString(),*CurrentFacilityRooms.FindRef(TEXT("Box")).ToString(),
        *CurrentFacilityRooms.FindRef(TEXT("Revive")).ToString(),*CurrentFacilityRooms.FindRef(TEXT("Jug")).ToString(),
        *CurrentFacilityRooms.FindRef(TEXT("Speed")).ToString(),*CurrentFacilityRooms.FindRef(TEXT("DoubleTap")).ToString());
}

