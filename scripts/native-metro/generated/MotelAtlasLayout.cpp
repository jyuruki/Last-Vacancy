#include "MotelAtlas.h"
#include "MotelInterior.h"
#include "MotelStationConcourse.h"
#include "MotelVertigo.h"
#include "MotelInbetween.h"
#include "MotelRailService.h"
#include "MotelStationMarket.h"

namespace MotelAtlas
{
    const TCHAR* RoomTitle(int Theme,int Design){
        static const TCHAR* Names[][24]={
            {TEXT("Reception"),TEXT("Guest wing"),TEXT("Grand ballroom"),TEXT("Winter garden"),TEXT("Looking glass gallery"),TEXT("Dining room"),TEXT("Library"),TEXT("Service laundry"),TEXT("Velvet lounge"),TEXT("Indoor baths"),TEXT("Chapel of stars"),TEXT("Clock gallery"),TEXT("Conference suite"),TEXT("Housekeeping"),TEXT("Bell lobby"),TEXT("Projection theatre"),TEXT("Supper club"),TEXT("Portrait corridor"),TEXT("Astral court"),TEXT("Room 000"),TEXT("Infinite Ballroom"),TEXT("Observation Room"),TEXT("Red Corridor"),TEXT("False Lobby")},
            {TEXT("Sky lobby"),TEXT("Trading floor"),TEXT("Executive offices"),TEXT("Data centre"),TEXT("Mechanical plant"),TEXT("Staff canteen"),TEXT("Security control"),TEXT("Residential suites"),TEXT("Observation gallery"),TEXT("Parking deck"),TEXT("Construction floor"),TEXT("Clinic"),TEXT("Sky pool"),TEXT("Boardroom"),TEXT("Electrical distribution"),TEXT("Fitness club"),TEXT("Penthouse terrace"),TEXT("Wind garden"),TEXT("Helipad"),TEXT("Executive Vault"),TEXT("Hidden Penthouse"),TEXT("Black Server"),TEXT("Missing Floor"),TEXT("Observation Suite")},
            {TEXT("Island platform"),TEXT("Station concourse"),TEXT("Ticket hall"),TEXT("Kissa coffee shop"),TEXT("Transfer passage"),TEXT("Coin lockers"),TEXT("Ramen counter"),TEXT("Signal room"),TEXT("Station office"),TEXT("Train depot"),TEXT("Shopping passage"),TEXT("News stand"),TEXT("Lost property"),TEXT("Electrical substation"),TEXT("Carriage works"),TEXT("Bicycle entrance"),TEXT("Local platform"),TEXT("Ventilation gallery"),TEXT("Last train siding"),TEXT("Platform 0"),TEXT("The Last Train"),TEXT("Forgotten Station"),TEXT("Underground Arcade"),TEXT("Central Control")}
        };
        return Names[Theme][FMath::Clamp(Design,0,23)];
    }
    FString StationName(int Zone){
        static const TCHAR* Names[]={TEXT("Hoshino"),TEXT("Shiokawa"),TEXT("Midorizaka"),TEXT("Akebono"),TEXT("Futamori"),
            TEXT("Nishihara"),TEXT("Asahibashi"),TEXT("Kawatsuki"),TEXT("Sakuragawa"),TEXT("Yunomori"),TEXT("Higashino"),TEXT("Shirogane")};
        return Names[Zone%UE_ARRAY_COUNT(Names)];
    }
    FString StationName(const FMotelLayout::FRoom& R){
        if(R.RailName<0)return StationName(R.MallZone);
        static const TCHAR* Roots[]={TEXT("Kawase"),TEXT("Aoyagi"),TEXT("Asahibashi"),TEXT("Shirogane"),TEXT("Mizuhara"),TEXT("Shiokawa"),TEXT("Wakaba"),TEXT("Kogane"),TEXT("Sakuragawa"),TEXT("Tsukimi"),TEXT("Futamori"),TEXT("Yanagicho"),TEXT("Hoshino"),TEXT("Takezawa"),TEXT("Sumire"),TEXT("Sengoku"),TEXT("Kiyose"),TEXT("Yunomori"),TEXT("Hibari"),TEXT("Akebono"),TEXT("Hanazono"),TEXT("Kasumi"),TEXT("Sakuraba"),TEXT("Midorizaka")};
        static const TCHAR* Prefix[]={TEXT(""),TEXT("Shin-"),TEXT("Higashi-"),TEXT("Nishi-"),TEXT("Kita-")};
        const int N=R.RailName;
        return FString(Prefix[N/UE_ARRAY_COUNT(Roots)])+Roots[N%UE_ARRAY_COUNT(Roots)];
    }
    FString Address(const FMotelLayout::FRoom& R){
        if(R.RailLine>=0){
            const TCHAR* Place=R.Slot.Y==0 || R.District>=Common?RoomTitle(Rail,R.District):MotelMarket::Title(R.District);
            if(R.RailAxis>=0){
                if(R.Slot.Y)Place=MotelMarket::PublicName(R);
                else if(R.RailForm==MotelRail::Island)Place=TEXT("Island platforms");
                else if(R.RailForm==MotelRail::Bay)Place=TEXT("Terminal bay");
                else Place=TEXT("Side platform");
            }
            return FString::Printf(TEXT("B%d  /  %c%02d %s  /  %s"),R.RailLevel+1,MotelRail::Code(R.RailLine),MotelRail::StopNumber(R),*StationName(R),Place);
        }
        if(Theme(R)==Tower)return FString::Printf(TEXT("L%02d  /  %s"),R.MallZone+1,RoomTitle(Tower,R.District));
        if(Theme(R)==Rail){const TCHAR Lines[]={TEXT('R'),TEXT('B'),TEXT('G')};return FString::Printf(TEXT("%c%02d %s / %s"),Lines[R.MallZone%3],1+R.MallZone/3,*StationName(R.MallZone),RoomTitle(Rail,R.District));}
        return FString::Printf(TEXT("%03d  /  %s"),101+R.MallRole,RoomTitle(Hotel,R.District));
    }
    const TCHAR* Boss(int T){const TCHAR* S[]={TEXT("The Other"),TEXT("The Fallen"),TEXT("The Conductor")};return S[T];}
    FName Weapon(int T){const FName S[]={TEXT("RealityFracture"),TEXT("GravityBreaker"),TEXT("Railstorm")};return S[T];}
    const TCHAR* Secret(int T){const TCHAR* S[]={TEXT("The missing guest"),TEXT("Project Freefall"),TEXT("The unscheduled service")};return S[T];}
    int Fixture(int T,int Id){
        static const uint8 Types[][24]={{0,1,2,3,4,5,6,7,0,3,4,2,5,7,0,6,5,4,2,1,2,4,4,0},
            {0,1,1,2,3,4,2,5,6,7,7,5,6,4,3,7,5,6,7,2,5,2,3,6},
            {0,1,2,3,0,4,3,5,5,6,7,3,4,5,6,2,0,6,0,0,6,1,7,5}};
        return Types[T][Id];
    }
}

FMotelLayout FMotelLayout::BuildAtlas(int32 Seed)
{
    using namespace MotelAtlas;
    const int Theme=SizedVenue(Seed)-4,Target=TargetSpaces(Seed);
    FRandomStream Draw(IsStandardSite(Seed)?0x430122+Theme*997+SizeOf(Seed)*131:uint32(Seed));
    FMotelLayout L;
    TArray<int> Programs;for(int I=0;I<Common;++I)Programs.Add(I);
    for(int I=Programs.Num()-1;I>0;--I)Programs.Swap(I,Draw.RandRange(0,I));
    auto Add=[&](FIntPoint Slot,int Zone,FVector Center,FVector2D Half,int Program){
        auto& R=L.Rooms.AddDefaulted_GetRef();const int I=L.Rooms.Num()-1;
        R.Module=uint8(ImpossibleHotel+Theme);R.District=Program<0?Programs[I%Programs.Num()]:Program;
        R.Slot=Slot;R.Center=Center;R.Half=Half;R.MallZone=Zone;R.MallRole=I;
        R.Height=Theme==Tower?421:Theme==Hotel && (R.District==2 || R.District==10 || R.District==18)?668:Draw.RandRange(352,443);
        R.DistrictSeed=Draw.RandHelper(MAX_int32);return I;
    };
    const auto Link=[&](int A,int B,int Side){
        if(A==B || L.Connection(A,B)>=0)return;
        auto& E=L.Passages.AddDefaulted_GetRef();E.A=A;E.B=B;E.SideA=Side;E.Style=uint8(Draw.RandRange(0,1));
        E.HalfWidth=100.;const auto TangentAxis=Tangent(Side),N=Normal(Side);
        const auto& Ra=L.Rooms[A];const auto& Rb=L.Rooms[B];const int C=Side<2?1:0;
        const double Lo=FMath::Max(Ra.Center[C]-Ra.Half[C],Rb.Center[C]-Rb.Half[C])+182.;
        const double Hi=FMath::Min(Ra.Center[C]+Ra.Half[C],Rb.Center[C]+Rb.Half[C])-182.;
        const double Lane=Draw.FRandRange(Lo,Hi);
        E.MouthA=L.WallPoint(A,Side,Lane-Ra.Center[C]);E.MouthB=L.WallPoint(B,Side^1,Lane-Rb.Center[C]);
        const double Apron=FMath::Min(59.,E.Depth()*.16);
        E.Path={E.MouthA,E.MouthA+N*Apron,E.MouthB-N*Apron,E.MouthB};E.Widths.Init(E.HalfWidth,4);E.GateDepth=Apron*.55;
    };
    if(HasVenueArchitecture(Seed)){
        switch(Theme){
        case Hotel: MotelInbetween::BuildLayout(L,Target,Draw);break;
        case Tower: MotelVertigo::BuildLayout(L,Target,Draw);break;
        case Rail:
            if(IsMetro(Seed))MotelTerminal::BuildMetro(L,Target,Draw);
            else if(IsRailNetwork(Seed))MotelTerminal::BuildRailNetwork(L,Target,Draw);
            else if(IsInterchange(Seed))MotelTerminal::BuildInterchange(L,Target,Draw);
            else MotelTerminal::BuildLayout(L,Target,Draw);
            break;
        }
        for(auto& Room:L.Rooms)Room.bVenueArchitecture=true;
        if(IsRailNetwork(Seed)){
            int Zones=0;for(const auto& Room:L.Rooms)Zones=FMath::Max(Zones,1+int(Room.MallZone));
            TArray<int> Names;
            for(int I=0;I<FMath::Clamp(Zones+18,24,120);++I)Names.Add(I);
            FRandomStream Naming(uint32(Seed)^0x7af3e781u);
            for(int I=Names.Num()-1;I>0;--I)Names.Swap(I,Naming.RandRange(0,I));
            for(auto& Room:L.Rooms)if(Names.IsValidIndex(Room.MallZone))Room.RailName=Names[Room.MallZone];
        }
    }else if(Theme==Hotel){
        TArray<FIntPoint> Lots={{0,0}};TArray<int> Parents={INDEX_NONE};
        while(Lots.Num()<Target){
            const int Parent=Draw.RandRange(0,Lots.Num()-1);const auto D=Normal(Draw.RandRange(0,3));
            const auto Lot=Lots[Parent]+FIntPoint(int(D.X),int(D.Y));if(Lots.Contains(Lot))continue;
            Lots.Add(Lot);Parents.Add(Parent);
        }
        TMap<int,double> X,Y;
        auto Half=[&](int V,int Salt){FRandomStream Row(uint32(Draw.GetInitialSeed())^uint32(V*int64(6947)+Salt));return double(Row.RandRange(622,1125));};
        auto Center=[&](int V,int Salt){double P=0.;for(int J=0;J<FMath::Abs(V);++J){const int A=V>0?J:-J,B=V>0?J+1:-J-1;P+=Half(A,Salt)+Half(B,Salt)+82.;}return V<0?-P:P;};
        for(const auto& P:Lots)Add(P,0,{Center(P.X,701),Center(P.Y,1093),0.},{Half(P.X,701),Half(P.Y,1093)},-1);
        for(int I=0;I<Lots.Num();++I)for(int S=0;S<4;++S){
            const FVector D=Normal(S);const int J=Lots.Find(Lots[I]+FIntPoint(int(D.X),int(D.Y)));
            if(J>I && (Parents[J]==I || Draw.FRand()<.42f))Link(I,J,S);
        }
        L.StartingRoom=Draw.RandRange(0,L.Rooms.Num()-1);
    }else{
        const int Groups=Theme==Tower?FMath::Clamp(FMath::RoundToInt(Target/5.0),2,18):FMath::Clamp(FMath::RoundToInt(Target/7.0),2,12);
        const int Width=Theme==Tower?3:FMath::Max(4,FMath::DivideAndRoundUp(Target,2*Groups));
        TMap<FIntVector,int> Sites;
        TArray<FIntPoint> Rails={{0,0}};TArray<int> RailParents={INDEX_NONE};
        if(Theme==Rail)while(Rails.Num()<Groups){
            const int Parent=Draw.RandRange(0,Rails.Num()-1),Side=Draw.RandRange(0,3);
            const auto N=Normal(Side);const auto Pos=Rails[Parent]+FIntPoint(int(N.X),int(N.Y));
            if(Rails.Contains(Pos))continue;Rails.Add(Pos);RailParents.Add(Parent);
        }
        for(int G=0;G<Groups;++G){
            const int Count=Target/Groups+(G<Target%Groups);
            const int Aisle=Theme==Tower?G%2:0,Direction=Theme==Tower && Aisle?-1:1;
            const FIntPoint RailOrigin=Theme==Rail?FIntPoint(Rails[G].X*Width,Rails[G].Y*2):FIntPoint::ZeroValue;
            const double ConcourseLift=Draw.RandRange(0,1)?74.:-68.;
            for(int J=0;J<Count;++J){
                const int RawX=J%Width;
                // Fold the fire stairs along the shared facade of alternating banks of floors.
                const int X=Theme==Tower?(Aisle?Width:Width-1)+RawX*(Aisle?1:-1):RailOrigin.X+RawX;
                const int Y=Theme==Tower?J/Width:RailOrigin.Y+J/Width;
                const double East=Theme==Tower?X*1600.+(Aisle?890.:0.):X*1780.;
                const double North=Theme==Tower?Y*1500.:Y*1800.;
                int Program=-1;
                if(Theme==Tower && G==Groups-1 && J==0)Program=18;
                else if(Theme==Rail && J==0)Program=(G%3==1?16:0);
                const int I=Add({X,Y},G,{East,North,Theme==Tower?G*536.:(J>=Width?ConcourseLift:0.)},Theme==Tower?FVector2D(761.,706.):FVector2D(834.,718.),Program);
                Sites.Add({X,Y,G},I);
                if(J){const int Parent=J>=Width?I-Width:I-1;
                    const auto Delta=L.Rooms[I].Slot-L.Rooms[Parent].Slot;
                    Link(Parent,I,Delta.X?(Delta.X>0?1:0):(Delta.Y>0?3:2));}
                if(J>=Width && RawX && Draw.FRand()<.72f)Link(I-1,I,Theme==Tower?-Direction<0?0:1:1);
            }
            if(G){
                if(Theme==Tower){
                    for(int Y=0;Y<2;++Y){
                        const int OldX=Aisle?Width-1:Width,NewX=Aisle?Width:Width-1;
                        const int* A=Sites.Find({OldX,Y,G-1});const int* B=Sites.Find({NewX,Y,G});
                        // One inclined fire stair per floor transition, alternating the front and back cores.
                        if(A && B && (Y==(G%2) || (Y==0 && !Sites.Contains({NewX,1,G})))){Link(*A,*B,Aisle?1:0);break;}
                    }
                }else{
                    const auto LinkStations=[&](int Old){
                        const FIntPoint Dir=Rails[G]-Rails[Old];const int Side=Dir.X?(Dir.X>0?1:0):(Dir.Y>0?3:2);
                        const auto N=Normal(Side);int A=INDEX_NONE,B=INDEX_NONE;double Best=MAX_dbl;
                        for(int Id=0;Id<L.Rooms.Num();++Id)if(L.Rooms[Id].MallZone==Old){
                            for(int Other=0;Other<L.Rooms.Num();++Other)if(L.Rooms[Other].MallZone==G){
                                const FVector D=L.Rooms[Other].Center-L.Rooms[Id].Center;
                                if(FMath::Abs(D.Dot(Tangent(Side)))>1. || D.Dot(N)<100.)continue;
                                const double Cost=D.SizeSquared();if(Cost<Best){A=Id;B=Other;Best=Cost;}
                            }
                        }
                        if(A!=INDEX_NONE)Link(A,B,Side);
                    };
                    LinkStations(RailParents[G]);
                    for(int Old=0;Old<G;++Old)if(Old!=RailParents[G] &&
                       FMath::Abs(Rails[G].X-Rails[Old].X)+FMath::Abs(Rails[G].Y-Rails[Old].Y)==1 && Draw.FRand()<.55f)LinkStations(Old);
                }
            }
        }
        L.StartingRoom=Draw.RandRange(0,FMath::Min(Width,L.Rooms.Num())-1);
    }
    // Discoveries roll once per run, independently of its size.
    const int NoodleCounter=Theme==Rail && HasVenueArchitecture(Seed)
        ? L.Rooms.IndexOfByPredicate([](const FRoom& R){return R.Slot.Y==1 && R.District==6;})
        : INDEX_NONE;
    const int ExchangeHall=IsInterchange(Seed)
        ? L.Rooms.IndexOfByPredicate([](const FRoom& R){return R.Slot.Y==1 && R.District==2;})
        : INDEX_NONE;
    constexpr float Chance[]={.05f,.032f,.022f,.035f,.009f};
    for(int Rare=0;Rare<5;++Rare)if(Draw.FRand()<Chance[Rare]){
        const int I=Draw.RandRange(0,L.Rooms.Num()-1);
        if(I!=L.StartingRoom && I!=NoodleCounter && I!=ExchangeHall && L.Rooms[I].District<Common)L.Rooms[I].District=Common+Rare;
    }
    for(int I=0;I<L.Rooms.Num();++I){
        const auto& R=L.Rooms[I];const int Turn=Draw.RandRange(0,3);
        if(R.bVenueArchitecture && Theme==Rail)continue; // Service portals are placed with the concourse.
        for(int K=0;K<3;++K){
            if(R.bVenueArchitecture && Theme==Tower && K>=2)break;
            const int Side=R.bVenueArchitecture && Theme==Tower?MotelVertigo::BreachSide(R):(Turn+K)%4;
            const auto T=Tangent(Side),N=Normal(Side);
            double Offset=(Side<2?R.Half.Y:R.Half.X)*.63*((I+K)%2?1.:-1.);
            // More than one floor may share the same facade. Never cut a hatch across its landing.
            for(const auto& E:L.Passages)if((E.A==I && E.SideA==Side)||(E.B==I && (E.SideA^1)==Side)){
                const double Lane=((I==E.A?E.MouthA:E.MouthB)-R.Center).Dot(T);
                if(FMath::Abs(Lane-Offset)<292.)Offset=-Offset;
            }
            auto& E=L.Entrances.AddDefaulted_GetRef();E.Room=I;E.Side=Side;E.Offset=Offset;E.Hand=Offset<0?-1:1;E.Depth=96.;
            E.Window=K==1;E.Threshold=L.WallPoint(I,Side,Offset)+FVector(0,0,90);E.Exit=E.Threshold-N*156.;
            E.Hidden=E.Threshold+N*45.+T*(E.Hand*73.);
        }
    }
    return L;
}

FMotelInterior FMotelInterior::Atlas(const FMotelLayout& L,int I)
{
    if(L.Rooms[I].bVenueArchitecture){
        switch(L.Rooms[I].Module){
        case FMotelLayout::ImpossibleHotel:return Inbetween(L,I);
        case FMotelLayout::TowerFloor:return Vertigo(L,I);
        case FMotelLayout::RailStation:return StationConcourse(L,I);
        }
    }
    FMotelInterior P;
    const auto& R=L.Rooms[I];P.Type=R.Module;P.Origin=R.Center;
    P.Lower=FVector2D(R.Center)-R.Half;P.Upper=FVector2D(R.Center)+R.Half;
    P.ViewFloor=R.Center+FVector(-R.Half.X*.28,-R.Half.Y*.32,0);P.ViewTarget=R.Center+FVector(275.,176.,135.);
    TArray<FVector> Anchors={R.Center,P.ViewFloor};
    const int Theme=MotelAtlas::Theme(R), Model=MotelAtlas::Fixture(Theme,R.District);
    FRandomStream Decor(R.DistrictSeed);
    const double Hand=Decor.RandRange(0,1)?1.:-1.;
    const int Art=R.District;
    // Occupied suites have a corridor and two cut-through doors. Assembly spaces have a raised
    // through-route with a stair at each end. Leave the wall aprons free for stores and landings.
    const bool Gallery=Theme==MotelAtlas::Hotel?(Art==2 || Art==5 || Art==10 || Art==15 || Art==20):
        Theme==MotelAtlas::Tower?(Art==0 || Art==4 || Art==8 || Art==10 || Art==11 || Art==12 || Art==17 || Art==23):
        (Art==1 || Art==4 || Art==9 || Art==12 || Art==17 || Art==22);
    if(Gallery){
        P.Axis=R.Half.X>=R.Half.Y?FVector::ForwardVector:FVector::RightVector;
        P.Out=FVector::CrossProduct(FVector::UpVector,P.Axis)*Hand;
        const double Along=FMath::Max(R.Half.X,R.Half.Y),Depth=FMath::Min(R.Half.X,R.Half.Y);
        const double Run=Theme==MotelAtlas::Rail?204.:168.,Tall=Theme==MotelAtlas::Hotel?81.:108.;
        const double Len=FMath::Min(Along*.34,Along-Run-195.),HalfWidth=96.;
        const FVector Mid=R.Center+P.Out*(Depth*.47);
        auto Rect=[](FVector A,FVector B){FBox2D Box(ForceInit);Box+=FVector2D(A);Box+=FVector2D(B);return Box;};
        const auto Deck=Rect(Mid-P.Axis*Len-P.Out*HalfWidth,Mid+P.Axis*Len+P.Out*HalfWidth);
        P.DeckMin=FVector(Deck.Min,Mid.Z+Tall);P.DeckMax=FVector(Deck.Max,Mid.Z+Tall);
        P.LookoutMin=P.DeckMin;P.LookoutMax=P.DeckMax;P.Platforms.Add({P.DeckMin,P.DeckMax});P.Obstacles.Add(Deck);
        for(int Side:{-1,1}){
            auto& Stair=P.Stairs.AddDefaulted_GetRef();const auto Dir=P.Axis*Side;
            Stair.Foot=Mid+Dir*(Len+Run);Stair.Top=Mid+Dir*Len+FVector(0,0,Tall);
            Stair.FootWidth=Stair.Width=HalfWidth*2.;Stair.Form=Theme==MotelAtlas::Hotel?SupperStair:LoadingRamp;
            Stair.Path={Stair.Foot,Stair.Top};P.Obstacles.Add(Rect(Stair.Foot-P.Out*HalfWidth,Stair.Top+P.Out*HalfWidth));
            Anchors.Add(Stair.Approach());Anchors.Add(Mid-P.Out*(HalfWidth+94)+Dir*(Len+Run));
        }
        P.BuildPlatformEdges(R);
    }else if((Theme==MotelAtlas::Hotel && (Model==1 || Model==4 || Model==6 || Art==17)) ||
             (Theme==MotelAtlas::Tower && (Model==1 || Model==2 || Model==5)) ||
             (Theme==MotelAtlas::Rail && (Model==2 || Model==3 || Model==7))){
        const double Long=R.Half.X*.66;
        for(int Bank:{-1,1}){
            const double Y=Bank*R.Half.Y*.30,Cut=Hand*Bank*Long*.37;
            auto Section=[&](double Start,double End){
                if(End-Start<64.)return;
                const auto A=R.Center+FVector(Start,Y,0),B=R.Center+FVector(End,Y,0);
                P.Walls.Add({A,B,float(Theme==MotelAtlas::Hotel?R.Height:Theme==MotelAtlas::Tower?206.:234.),0});
                P.Obstacles.Add(FBox2D(FVector2D(A)-FVector2D(1,9),FVector2D(B)+FVector2D(1,9)));
            };
            Section(-Long,Cut-99.);Section(Cut+99.,Long);
            for(int S:{-1,1})Anchors.Add(R.Center+FVector(Cut,Y+S*86.,0));
        }
    }
    auto Island=[&](double X,double Y,double W,double D){
        const FVector C=R.Center+FVector(X*R.Half.X,Y*R.Half.Y,0);
        const FVector2D H(W*R.Half.X,D*R.Half.Y);
        if(P.Obstacles.ContainsByPredicate([&](const FBox2D& O){return O.Intersect(FBox2D(FVector2D(C)-H,FVector2D(C)+H).ExpandBy(58.));}))return;
        P.Fixtures.Add({C,H,uint8(Model),0,false});
        P.Obstacles.Add(FBox2D(FVector2D(C)-H,FVector2D(C)+H));
    };
    switch((Model+Decor.RandRange(0,2))%5){
        case 0: Island(.32*Hand,.32,.30,.11);Island(-.38*Hand,-.31,.14,.21);break;
        case 1: for(int Side:{-1,1}){Island(.34*Side,.33,.14,.13);Island(.34*Side,-.33,.14,.13);}break;
        case 2: Island(.32*Hand,0,.10,.43);Island(-.35*Hand,.30,.16,.13);break;
        case 3: Island(0,.31*Hand,.39,.12);Island(.27,-.36*Hand,.13,.10);break;
        default: Island(0,0,.20,.15);Island(-.43,.43,.10,.09);Island(.43,-.43,.10,.09);break;
    }
    for(const auto& E:L.Passages){
        if(E.A==I)Anchors.Add(E.MouthA-FMotelLayout::Normal(E.SideA)*110.);
        if(E.B==I)Anchors.Add(E.MouthB+FMotelLayout::Normal(E.SideA)*110.);
    }
    for(const auto& E:L.Entrances)if(E.Room==I)Anchors.Add(E.Exit);
    P.Cells.Add({R.Center,FBox2D(P.Lower,P.Upper),MotelAtlas::Address(R)});
    P.BakeRoutes(Anchors);return P;
}

