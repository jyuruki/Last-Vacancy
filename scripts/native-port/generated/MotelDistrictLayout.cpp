#include "MotelLayout.h"
#include "MotelDestination.h"

int FMotelLayout::PlayableRoomCount() const { return Rooms.Num(); }

bool FMotelLayout::ExpandDistricts(int32 Seed)
{
    using namespace MotelDestination;
    const bool Port=IsFerrySeed(Seed);
    const bool Adjoining=IsAdjoiningSeed(Seed);
    FRandomStream Dice(uint32(Seed)*2654435761u+0x39a1d24du);
    const int Core=Rooms.Num();
    const auto Axis=[](FVector2D Half,int Side){return Side<2?Half.X:Half.Y;};
    const auto Area=[](FVector Center,FVector2D Half){return FBox2D(FVector2D(Center)-Half,FVector2D(Center)+Half);};
    TArray<FBox2D> Occupied;
    for(const FRoom& R:Rooms)
    {
        Occupied.Add(Area(R.Center,R.Half));
        if(R.BaySide!=INDEX_NONE)
        {
            const FVector N=Normal(R.BaySide),T=Tangent(R.BaySide);
            const FVector Middle=R.Center+N*(Axis(R.Half,R.BaySide)+R.BayDepth*.5)+T*R.BayOffset;
            Occupied.Last()+=Area(Middle,FVector2D(N.GetAbs()*R.BayDepth*.5+T.GetAbs()*R.BayHalf));
        }
    }
    const auto CorridorBox=[](const FPassage& P){
        FBox2D Bounds(ForceInit);
        for(const auto& Point:P.Path)Bounds+=FVector2D(Point);
        return Bounds.ExpandBy(P.HalfWidth+42.);
    };
    TArray<FBox2D> Paths;
    for(const auto& P:Passages)Paths.Add(CorridorBox(P));
    const auto FreeMouth=[&](int Room,int Side,double Offset){
        if(Rooms[Room].BaySide==Side || PassageOn(Room,Side)!=INDEX_NONE)return false;
        return !Entrances.ContainsByPredicate([&](const auto& E){
            return E.Room==Room && E.Side==Side && FMath::Abs(E.Offset-Offset)<380.;});
    };
    const auto Connect=[&](int A,int B,int Side,double OffsetA,double OffsetB){
        FPassage P;P.A=A;P.B=B;P.SideA=Side;P.HalfWidth=Dice.RandRange(113,145);
        P.Style=Dice.RandRange(0,3);P.Outside=P.Style>=Breezeway;
        if(Adjoining){P.Style=P.Style%2?Threshold:ServiceShutter;P.Outside=false;}
        P.MouthA=WallPoint(A,Side,OffsetA);P.MouthB=WallPoint(B,Side^1,OffsetB);
        const double Landing=FMath::Min(87.,P.Depth()*.24);
        P.GateDepth=Landing*.42;const FVector N=Normal(Side);
        P.Path={P.MouthA,P.MouthA+N*Landing,P.MouthB-N*Landing,P.MouthB};
        P.Widths.Init(P.HalfWidth,4);Passages.Add(P);Paths.Add(CorridorBox(P));
    };
    const auto ClearLink=[&](FVector A,FVector B,int Host,int Dest){
        FBox2D Pad(FVector2D(A.ComponentMin(B)),FVector2D(A.ComponentMax(B)));
        Pad=Pad.ExpandBy(171.);
        for(int I=0;I<Occupied.Num();++I)if(I!=Host && I!=Dest && Occupied[I].Intersect(Pad))return false;
        for(const auto& Existing:Paths)if(Existing.Intersect(Pad))return false;
        return true;
    };

    TArray<int> Catalog,CoreDoors;CoreDoors.Init(0,Core);
    DrawCatalog(Port,Seed,Catalog,Dice);
    // The preset opens on a curated selection. Subsequent procedural visits
    // pull intact destinations from the full setting-specific catalogue.
    if(Seed==0 || Seed==FerrySeed)
    {
        const int MotelTour[]={0,3,7,9,20,27,36};
        const int FerryTour[]={0,5,9,12,18,25,31};
        for(int I=0;I<PerVisit;++I)Catalog[I]=(Port?FerryTour:MotelTour)[I];
    }
    const int Wings=SizedVenue(Seed)>=0?FMath::Clamp(TargetSpaces(Seed)-Core,0,Catalog.Num()):PerVisit;
    for(int Serial=0;Serial<Wings;++Serial)
    {
        const int Plan=Catalog[Serial];const auto& DesignSpec=Design(Port,Plan);
        FRoom NewRoom;NewRoom.Module=Port?FerryWing:MotelWing;NewRoom.District=Plan;NewRoom.DistrictSeed=Dice.GetUnsignedInt();
        NewRoom.Half={double(DesignSpec.HalfX),double(DesignSpec.HalfY)};NewRoom.Height=DesignSpec.Height;NewRoom.Slot={52+Serial,52};
        struct FSocket {int Host,Side;float Rank;};
        TArray<FSocket> Options;
        for(int I=Port && HasRandomOpening(Seed)?0:1;I<Rooms.Num();++I)
        {
            const auto& Host=Rooms[I];
            if(IsShip(Host.Module) || Host.Module==Boarding || (IsDistrict(Host.Module) && Rare(Host.District)))continue;
            const bool New=I>=Core;
            const bool Simple=Host.Module==Store || Host.Module==Linen || Host.Module==Customs || Host.Module==MailShed || Host.Module==Guest || Host.Module==Arcade || Host.Module==IceHouse;
            // Fixed props inside the domestic and dock buildings already leave
            // approach lanes on these facades. Keep the ship and quay unobstructed.
            if(!New && !Simple && !(Port && HasRandomOpening(Seed)))continue;
            for(int S=0;S<4;++S)
            {
                if(!New && Port && !HasRandomOpening(Seed) && (S==1 || (Host.Module==Customs && S==3) || (Host.Module==MailShed && S==2)))continue;
                if(Host.BaySide==S || PassageOn(I,S)!=INDEX_NONE)continue;
                const float Rank=Dice.FRand()+(New?(Serial>=3?1.15f:0.f):(CoreDoors[I]==0?2.2f:.35f));
                Options.Add({I,S,Rank});
            }
        }
        Options.Sort([](const auto& A,const auto& B){return A.Rank>B.Rank;});
        bool Placed=false;
        for(const auto& Slot:Options)
        {
            const int I=Slot.Host,S=Slot.Side;const FVector N=Normal(S),T=Tangent(S);
            const double Span=Axis(Rooms[I].Half,S^2),Reach=Axis(NewRoom.Half,S^2);
            const int Hand=Dice.RandRange(0,1)?1:-1;
            for(double Fra:{0.,Hand*.51,-Hand*.51,Hand*.75,-Hand*.75})
            {
                const bool DockSocket=Port && HasRandomOpening(Seed) && I<Core;
                // With no breach on its original through lane, a dock can use the same clearance for a wing.
                const double Offset=DockSocket && Fra==0.?FerryDoorOffset(Rooms[I].Module,S):FMath::Clamp(Span*Fra,-Span+212.,Span-212.);
                if(!FreeMouth(I,S,Offset))continue;
                const FVector Door=WallPoint(I,S,Offset);
                for(double Slide:{0.,Hand*.51,-Hand*.51,Hand*.73,-Hand*.73})
                {
                    // Separate doglegs behind hostile openings from neighboring
                    // walls. The gates themselves occupy short, straight thresholds.
                    const double Gap=Adjoining?76.:392.+(uint32(NewRoom.DistrictSeed)%230);
                    const double Inset=FMath::Clamp(Reach*Slide,-Reach+214.,Reach-214.);
                    NewRoom.Center=Door+N*(Axis(NewRoom.Half,S)+Gap)-T*Inset;
                    const auto Box=Area(NewRoom.Center,NewRoom.Half);
                    if(Port && Box.Max.X>3900.)continue;
                    if(Occupied.ContainsByPredicate([&](const auto& Existing){return Existing.Intersect(Box.ExpandBy(Adjoining?20.:295.));}))continue;
                    if(Paths.ContainsByPredicate([&](const auto& Existing){return Existing.Intersect(Box.ExpandBy(Adjoining?12.:100.));}))continue;
                    if(!ClearLink(Door,Door+N*Gap,I,INDEX_NONE))continue;
                    const int Next=Rooms.Add(NewRoom);Occupied.Add(Box);Connect(I,Next,S,Offset,Inset);
                    if(I<Core)++CoreDoors[I];
                    Placed=true;break;
                }
                if(Placed)break;
            }
            if(Placed)break;
        }
        if(!Placed)return false;
    }
    // Where independent branches meet, cut a second gate directly between
    // neighboring destinations. This can also rejoin an earlier core building.
    for(int B=Core;B<Rooms.Num();++B)for(int A=1;A<B;++A)
    {
        if(Passages.Num()>=(SizedVenue(Seed)>=0?Wings+Core+Wings/4+3:28) || Connection(A,B)!=INDEX_NONE || IsShip(Rooms[A].Module) || Rooms[A].Module==Boarding)continue;
        if(A<Core && !(Rooms[A].Module==Store || Rooms[A].Module==Linen || Rooms[A].Module==MailShed || Rooms[A].Module==Customs || Rooms[A].Module==Guest || Rooms[A].Module==IceHouse || Rooms[A].Module==Arcade))continue;
        for(int S=0;S<4;++S)
        {
            const FVector N=Normal(S),T=Tangent(S);
            const double Depth=FVector::DotProduct(Rooms[B].Center-Rooms[A].Center,N)-Axis(Rooms[A].Half,S)-Axis(Rooms[B].Half,S);
            if(Adjoining?(Depth<48. || Depth>90.):(Depth<322. || Depth>1220.))continue;
            const double Ac=FVector::DotProduct(Rooms[A].Center,T),Bc=FVector::DotProduct(Rooms[B].Center,T);
            const double Lo=FMath::Max(Ac-Axis(Rooms[A].Half,S^2),Bc-Axis(Rooms[B].Half,S^2))+213.;
            const double Hi=FMath::Min(Ac+Axis(Rooms[A].Half,S^2),Bc+Axis(Rooms[B].Half,S^2))-213.;
            if(Lo>=Hi)continue;
            const double At=(Lo+Hi)*.5;
            if(FreeMouth(A,S,At-Ac) && FreeMouth(B,S^1,At-Bc) && ClearLink(WallPoint(A,S,At-Ac),WallPoint(B,S^1,At-Bc),A,B)){
                Connect(A,B,S,At-Ac,At-Bc);break;}
        }
    }
    // Emergence pockets have real exterior return walls. Two nearby wings can
    // face each other across a narrow service gap, even with clear interior lanes.
    const auto Pocket=[&](const FEntrance& E){
        const FVector N=Normal(E.Side),T=Tangent(E.Side)*E.Hand;
        FBox2D B(ForceInit);
        for(double Depth:{-33.,double(E.Depth)+7.})for(double Along:{-93.,236.})
            B+=FVector2D(E.Threshold+N*Depth+T*Along);
        return B;
    };
    for(int I=Core;I<Rooms.Num();++I)
    {
        int Count=0;
        constexpr double Stops[]={-.55,.55,-.29,.29,-.75,.75,0.};
        for(int K=0;K<int(UE_ARRAY_COUNT(Stops))*4 && Count<3;++K)
        {
            const int Side=(K+I)%4;const double Span=Axis(Rooms[I].Half,Side^2);
            const double Offset=Span*Stops[K/4];const int Edge=PassageOn(I,Side);
            if(Edge!=INDEX_NONE)
            {
                const auto& P=Passages[Edge];const FVector Mouth=P.A==I?P.MouthA:P.MouthB;
                if(FMath::Abs(FVector::DotProduct(Mouth-Rooms[I].Center,Tangent(Side))-Offset)<384.)continue;
            }
            FEntrance E;E.Room=I;E.Side=Side;E.Offset=Offset;E.Hand=Offset>0?-1:1;E.Depth=212.;E.Window=Count%2==0;
            E.Threshold=WallPoint(I,Side,Offset)+FVector(0,0,90.);E.Exit=E.Threshold-Normal(Side)*146.;
            for(int Attempt=0;Attempt<2;++Attempt,E.Hand*=-1){
                const FBox2D Bounds=Pocket(E).ExpandBy(9.);
                if(Entrances.ContainsByPredicate([&](const auto& Other){
                    return FMath::Abs(Other.Threshold.Z-E.Threshold.Z)<252. && Pocket(Other).Intersect(Bounds);
                }) || Paths.ContainsByPredicate([&](const FBox2D& Other){return Other.Intersect(Bounds);}))continue;
                bool InBuilding=false;
                for(int J=0;J<Rooms.Num() && !InBuilding;++J){
                    if(J==I || FMath::Abs(Rooms[J].Center.Z-Rooms[I].Center.Z)>=252.)continue;
                    InBuilding=Area(Rooms[J].Center,Rooms[J].Half).Intersect(Bounds);
                }
                if(InBuilding)continue;
                E.Hidden=E.Threshold+Normal(Side)*(E.Depth*.38)+Tangent(Side)*(E.Hand*177.);
                Entrances.Add(E);++Count;break;
            }
        }
    }
    TSet<int> Gateways;
    for(const auto& Gate:Passages)if(Gate.A<Core && Gate.B>=Core)Gateways.Add(Gate.A);
    // The motel core varies between runs, so discard a cramped core when all
    // seven destinations could only be entered through the same old building.
    return Gateways.Num()>=FMath::Min(2,Wings);
}
