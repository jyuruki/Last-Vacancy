#include "MotelInterior.h"

FMotelLayout FMotelLayout::FerryTerminal()
{
    FMotelLayout L;
    const auto Area=[&](uint8 Type,FIntPoint Parcel,FVector2D Center,FVector2D Half,int Height,double DeckHeight=0.)
    {
        FRoom R;R.Module=Type;R.Slot=Parcel;R.Center=FVector(Center,DeckHeight);R.Half=Half;R.Height=Height;L.Rooms.Add(R);
    };
    Area(DepartureHall,{0,0},{0,0},{960,750},570);
    Area(Baggage,{0,1},{0,1970},{950,810},418);
    Area(ShorePower,{1,1},{2660,2160},{1050,810},473);
    Area(Boarding,{1,0},{2660,0},{1300,960},676);
    Area(MailShed,{-1,1},{-2170,1910},{840,750},389);
    Area(Customs,{-1,0},{-2180,-20},{710,694},378);

    Area(PassengerDeck,{2,0},{5160,0},{615,575},332);
    Area(EngineRoom,{2,1},{5160,1760},{565,575},420,-240.);
    Area(Wheelhouse,{2,-1},{5160,-1760},{525,556},298,270.);

    // The short customs doors and the broad quayside approach occupy different
    // positions on their façades. Unlocking the outer cargo shutters closes a loop.
    const auto Gate=[&](int A,int B,int Side,double OffsetA,double OffsetB,uint8 Kind,float Width)
    {
        FPassage P;P.A=A;P.B=B;P.SideA=Side;P.Style=Kind;P.Outside=Kind>=Breezeway;P.HalfWidth=Width;
        P.MouthA=L.WallPoint(A,Side,OffsetA);P.MouthB=L.WallPoint(B,Side^1,OffsetB);
        const FVector N=Normal(Side);const bool BetweenDecks=FMath::Abs(P.MouthA.Z-P.MouthB.Z)>1.;
        const double Landing=FMath::Min(BetweenDecks?74.:102.,P.Depth()*.22);
        P.GateDepth=Landing*.5;
        P.Path={P.MouthA,P.MouthA+N*Landing,P.MouthB-N*Landing,P.MouthB};
        P.Widths={Width,Width,Width,Width};L.Passages.Add(P);
    };
    Gate(0,1,3,480,480,ServiceShutter,140);
    Gate(0,5,0,180,200,Threshold,113);
    Gate(1,2,1,-175,-274,DeliveryYard,160);
    Gate(2,3,2,40,40,ServiceShutter,134);
    Gate(5,4,3,-145,-155,Breezeway,145);
    Gate(4,1,1,210,150,Threshold,119);
    Gate(0,3,1,-344,-344,Breezeway,155);

    Gate(3,6,1,445,445,DeliveryYard,124);
    Gate(6,7,3,0,0,ServiceShutter,119);
    Gate(6,8,2,0,0,Threshold,115);

    const auto Breach=[&](int R,int Side,float Offset,bool Window,int Hand)
    {
        FEntrance E;E.Room=R;E.Side=Side;E.Offset=Offset;E.Window=Window;E.Hand=Hand;E.Depth=235.;
        E.Threshold=L.WallPoint(R,Side,Offset)+FVector(0,0,90);
        E.Exit=E.Threshold-Normal(Side)*150.;
        E.Hidden=E.Threshold+Normal(Side)*(E.Depth*.38)+Tangent(Side)*(Hand*177.);
        L.Entrances.Add(E);
    };
    Breach(0,2,-410,true,1);Breach(0,0,-462,false,1);Breach(0,3,-675,true,1);
    Breach(1,3,-425,false,-1);Breach(1,2,-740,true,1);
    Breach(2,3,380,false,-1);Breach(2,1,-155,true,1);Breach(2,2,-625,false,-1);
    Breach(3,2,-730,false,-1);Breach(3,0,477,true,1);
    Breach(4,3,391,true,-1);Breach(4,0,-257,false,1);
    Breach(5,0,-270,false,1);Breach(5,2,365,true,-1);
    Breach(6,1,-276,false,-1);Breach(6,0,-307,true,1);
    Breach(7,3,-254,false,1);Breach(7,1,-227,false,-1);
    Breach(8,1,252,false,-1);
    return L;
}

float FMotelLayout::FerryDoorOffset(uint8 Module,int Side)
{
    // Local, clear approach lanes through the ticket wickets, machinery, reclaim belts and pier.
    static constexpr float Mouths[][4]={{180,-344,-410,480},{150,-175,480,-425},
        {-274,390,40,495},{-344,445,-240,40},{-65,210,-145,-155},{-50,200,365,-145}};
    return Mouths[Module-DepartureHall][Side];
}

FMotelLayout FMotelLayout::GeneratedWaterfront(int32 Seed,bool Adjoining)
{
    auto L=FerryTerminal();
    FRandomStream Roll(uint32(Seed)*2246822519u+56723u);
    const auto Original=L.Rooms;
    constexpr int Pier=3;
    const FIntPoint Steps[]={{-1,0},{1,0},{0,-1},{0,1}};
    const auto Berth=L.Rooms[Pier].Center;
    TArray<int> Shore={0,1,2,4,5};
    for(int I=Shore.Num()-1;I>0;--I)Shore.Swap(I,Roll.RandRange(0,I));
    L.Rooms[Pier].Slot={0,0};
    TArray<int> Placed={Pier};
    L.Passages.RemoveAll([](const FPassage& P){return P.A<6 && P.B<6;});
    const double QuayWidth=Roll.RandRange(3050,3370),QuayDepth=Roll.RandRange(2510,2820);
    const auto Link=[&](int A,int B,int Side)
    {
        FPassage P;P.A=A;P.B=B;P.SideA=Side;
        P.MouthA=L.WallPoint(A,Side,FerryDoorOffset(L.Rooms[A].Module,Side));
        P.MouthB=L.WallPoint(B,Side^1,FerryDoorOffset(L.Rooms[B].Module,Side^1));
        P.Style=Roll.RandRange(0,3);P.Outside=P.Style>=Breezeway;
        P.HalfWidth=Roll.RandRange(112,146);
        const double Landing=FMath::Min(110.,P.Depth()*.22);
        P.GateDepth=Landing*.5;
        P.Path={P.MouthA,P.MouthA+Normal(Side)*Landing,P.MouthB-Normal(Side)*Landing,P.MouthB};
        // Cross sections are drawn parallel to the facade. Give diagonal dock
        // walks enough perpendicular clearance for the player and a pursuer.
        const double Along=FVector::DotProduct((P.Path[2]-P.Path[1]).GetSafeNormal2D(),Normal(Side));
        const float WalkWidth=FMath::Max(P.HalfWidth,float(47.+57./Along));
        P.Widths={P.HalfWidth,WalkWidth,WalkWidth,P.HalfWidth};L.Passages.Add(P);
    };
    for(int I:Shore)
    {
        TArray<FIntPoint> Sockets;
        for(int Host:Placed)for(int S=0;S<4;++S)
        {
            const FIntPoint Cell=L.Rooms[Host].Slot+Steps[S];
            if(Cell.X>0 || (Host==Pier && S==1) || Placed.ContainsByPredicate([&](int K){return L.Rooms[K].Slot==Cell;}))continue;
            // Weight infill a little higher: those lots can grow a second way back.
            Sockets.Add({Host,S});
            for(int J:Placed)if(J!=Host && (L.Rooms[J].Slot-Cell).SizeSquared()==1)Sockets.Add({Host,S});
        }
        const auto Pick=Sockets[Roll.RandRange(0,Sockets.Num()-1)];
        auto& R=L.Rooms[I];R.Slot=L.Rooms[Pick.X].Slot+Steps[Pick.Y];
        R.Center=Berth+FVector(R.Slot.X*QuayWidth,R.Slot.Y*QuayDepth,0);
        Link(Pick.X,I,Pick.Y);Placed.Add(I);
    }
    for(int A:Placed)for(int B:Placed)
    {
        if(B<=A || L.Connection(A,B)!=INDEX_NONE)continue;
        for(int S=0;S<4;++S)if(L.Rooms[A].Slot+Steps[S]==L.Rooms[B].Slot && Roll.FRand()<.74f)Link(A,B,S);
    }
    if(Adjoining)
    {
        L.FitAdjoiningParcels(6,Pier);
        for(auto& P:L.Passages)
        {
            if(P.A>=6 || P.B>=6)continue; // the gangway and enclosed deck stairs follow the ship's hull
            const int A=P.A,B=P.B,S=P.SideA;
            const auto Rank=[](uint8 Type){return Type==Boarding?4:Type==ShorePower?3:Type==Baggage?2:Type==DepartureHall?1:0;};
            const bool First=Rank(L.Rooms[A].Module)>=Rank(L.Rooms[B].Module);
            const float Offset=First?FerryDoorOffset(L.Rooms[A].Module,S):FerryDoorOffset(L.Rooms[B].Module,S^1);
            const FVector N=Normal(S);
            P.MouthA=L.WallPoint(A,S,Offset);P.MouthB=L.WallPoint(B,S^1,Offset);
            P.Path={P.MouthA,P.MouthA+N*18.,P.MouthB-N*18.,P.MouthB};
            P.HalfWidth=117.;P.Widths.Init(P.HalfWidth,4);
            P.GateDepth=14.;P.Outside=false;P.Style=P.Style%2?ServiceShutter:Threshold;
        }
    }
    // Reattach each breach to its actual facade after the parcels change dimensions.
    for(auto& E:L.Entrances){
        const FVector Shift=Adjoining?L.WallPoint(E.Room,E.Side,E.Offset)+FVector(0,0,90)-E.Threshold:
            L.Rooms[E.Room].Center-Original[E.Room].Center;
        E.Threshold+=Shift;E.Exit+=Shift;E.Hidden+=Shift;
    }
    const auto GateClear=[&](const FEntrance& E){
        const int Edge=L.PassageOn(E.Room,E.Side);if(Edge<0)return true;
        const auto& P=L.Passages[Edge];
        const auto Mouth=P.A==E.Room?P.MouthA:P.MouthB;
        return FMath::Abs(FVector::DotProduct(Mouth-E.Threshold,Tangent(E.Side)))>P.HalfWidth+273.;
    };
    L.Entrances.RemoveAll([&](const auto& E){return E.Room<6 && !GateClear(E);});
    // Additional authored approach points can serve as a breach on an unused facade.
    for(int I:Placed)for(int S=0;S<4;++S)
    {
        if(L.PassageOn(I,S)!=INDEX_NONE || (I==Pier && S==1))continue;
        FEntrance E;E.Room=I;E.Side=S;E.Offset=FerryDoorOffset(L.Rooms[I].Module,S);
        E.Depth=235;E.Hand=E.Offset>0?-1:1;E.Window=Roll.RandRange(0,1)!=0;
        E.Threshold=L.WallPoint(I,S,E.Offset)+FVector(0,0,90);
        if(L.Entrances.ContainsByPredicate([&](const auto& H){return H.Room==I && FVector::Dist2D(E.Threshold,H.Threshold)<460.;}))continue;
        E.Exit=E.Threshold-Normal(S)*150.;E.Hidden=E.Threshold+Normal(S)*(E.Depth*.38)+Tangent(S)*(E.Hand*177.);
        L.Entrances.Add(E);
    }
    return L;
}

FMotelInterior FMotelInterior::TerminalConcourse(const FMotelLayout& L,int32 Room)
{
    FMotelInterior P;const auto& R=L.Rooms[Room];P.Type=R.Module;P.Origin=R.Center;
    P.Lower=FVector2D(R.Center)-R.Half;P.Upper=FVector2D(R.Center)+R.Half;
    const auto At=[&](double X,double Y,double H=0.){return R.Center+FVector(X,Y,H);};
    constexpr double H=246.;
    // A long baggage gangplank climbs to the inboard arm of the boarding stage;
    // passengers can return via a narrower steel accommodation stair on the north face.
    P.Platforms={{At(570,-686,H),At(1279,250,H)},{At(-95,-617,H),At(605,-361,H)},
                 {At(739,-939,H),At(1240,-535,H)}};
    P.DeckMin=P.Platforms[0].Min;P.DeckMax=P.Platforms[0].Max;
    P.LookoutMin=P.Platforms[1].Min;P.LookoutMax=P.Platforms[1].Max;
    P.UpperStation=At(1065,-877,H);P.UpperYaw=90.;
    P.LowerStation=At(-1275.5,185);P.LowerYaw=0.;
    P.ViewFloor=At(265,385);P.ViewTarget=At(2060,-65,282);
    TArray<FVector> Anchors={P.Origin,P.ViewFloor,P.LowerStation+FVector(166.,0.,0.)};
    const auto Flight=[&](FVector Foot,FVector Top,double Width,bool Ramp)
    {
        FStair S;S.Foot=Foot;S.Top=Top;S.Width=S.FootWidth=Width;S.Form=Ramp?LoadingRamp:StaffStair;
        S.Path={Foot,Top};P.Stairs.Add(S);Anchors.Add(S.Approach());
        const FVector D=(Top-Foot).GetSafeNormal2D(),T(-D.Y,D.X,0);
        FBox2D Barrier(ForceInit);Barrier+=FVector2D(Foot-T*(Width*.5+4.));Barrier+=FVector2D(Foot+T*(Width*.5+4.));
        Barrier+=FVector2D(Top-T*(Width*.5+4.));Barrier+=FVector2D(Top+T*(Width*.5+4.));P.Obstacles.Add(Barrier);
    };
    Flight(At(-733,-489),At(-95,-489,H),212.,true);
    Flight(At(920,677),At(920,250,H),161.,false);
    P.Columns=3;P.Rows=1;
    for(int i=0;i<3;++i)
    {
        const double Left=-R.Half.X+2.*R.Half.X*i/3.;
        const double Right=-R.Half.X+2.*R.Half.X*(i+1)/3.;
        const FVector Center=At((Left+Right)*.5,0.);Anchors.Add(Center);
        P.Cells.Add({Center,FBox2D(FVector2D(At(Left,-R.Half.Y)),FVector2D(At(Right,R.Half.Y))),TEXT("Concourse")});
    }
    for(const auto& E:L.Entrances)if(E.Room==Room)Anchors.Add(E.Exit);
    for(const auto& E:L.Passages)if(E.A==Room || E.B==Room)
        Anchors.Add(E.A==Room?E.MouthA-FMotelLayout::Normal(E.SideA)*92.:E.MouthB+FMotelLayout::Normal(E.SideA)*92.);
    P.BakeRoutes(Anchors);P.BuildPlatformEdges(R);return P;
}
