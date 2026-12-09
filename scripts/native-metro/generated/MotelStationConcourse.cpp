#include "MotelStationConcourse.h"
#include "MotelStationMarket.h"
#include "MotelRailService.h"
#include "MotelInterior.h"
#include "MotelAtlas.h"
#include "MotelRoom.h"

namespace
{
    enum EStationFixture : uint8 { Pier, Bench, NoodleKitchen, KioskShelves, CoffeeCounter, NewsRack, CounterStool };
    struct FShopPlan
    {
        FVector Origin;
        double W,D;
        int Trade;
    };
    FShopPlan ShopPlan(const FMotelLayout::FRoom& R)
    {
        const double Offset=((uint32(R.DistrictSeed)>>5)&1u)?1.:-1.;
        return {FVector(-Offset*R.Half.X*.12,R.Half.Y*.13,0), FMath::Min(610.,R.Half.X*.52),
                FMath::Min(340.,R.Half.Y*.45), R.District==6?0:R.District==3?1:R.District==11?3:2};
    }
}

void MotelTerminal::BuildLayout(FMotelLayout& L,int Target,FRandomStream& Draw)
{
    // A rail alignment fixes the track gauge and platform edge for the entire line.
    // The ticketed concourses grow off its other side. Shops form a second street
    // wherever adjoining arcade lots meet, with the same fare boundary on both streets.
    const int Cols=FMath::Clamp(FMath::RoundToInt(Target*Draw.FRandRange(.55f,.68f)),4,Target-2);
    const double PlatformDepth=Draw.RandRange(1020,1400);
    const double ArcadeDepth=Draw.RandRange(720,940);
    const int High=Draw.RandRange(650,815);
    const int DesiredZones=FMath::Clamp(FMath::RoundToInt(Cols/3.3),2,22);
    TArray<int> ZoneSizes;ZoneSizes.Init(1,DesiredZones);
    for(int Spare=Cols-DesiredZones;Spare>0;--Spare)++ZoneSizes[Draw.RandRange(0,DesiredZones-1)];
    TArray<int> ZoneAt;
    for(int G=0;G<ZoneSizes.Num();++G)for(int J=0;J<ZoneSizes[G];++J)ZoneAt.Add(G);
    TArray<int> ArcadeOrder;
    for(int I=0;I<Cols;++I)ArcadeOrder.Add(I);
    for(int I=Cols-1;I>0;--I)ArcadeOrder.Swap(I,Draw.RandRange(0,I));
    const int ArcadeCount=Target-Cols;
    TArray<int> Arcade;Arcade.Init(INDEX_NONE,Cols);
    double End=0.;
    auto Add=[&](int Col,int Row,double X,double HalfX,int Kind){
        const int G=ZoneAt[Col],Index=L.Rooms.Num();auto& R=L.Rooms.AddDefaulted_GetRef();
        R.Module=FMotelLayout::RailStation;R.Slot={Col,Row};R.MallZone=G;R.MallRole=Index;
        R.Center={X,Row?PlatformDepth+ArcadeDepth+8.:0.,0};
        R.Half={HalfX,Row?ArcadeDepth:PlatformDepth};R.Height=Row?High-160:High;
        R.District=Kind;R.DistrictSeed=Draw.RandHelper(MAX_int32);return Index;
    };
    auto Link=[&](int From,int To,int Side){
        const auto& A=L.Rooms[From];const auto& B=L.Rooms[To];
        auto& E=L.Passages.AddDefaulted_GetRef();E.A=From;E.B=To;E.SideA=Side;
        E.Outside=A.MallZone==B.MallZone;
        const double Half=Side==1?A.Half.Y:A.Half.X;
        E.HalfWidth=E.Outside?Half*Draw.FRandRange(.72f,.89f):Draw.RandRange(264,385);
        const double Lane=E.Outside?0.:Draw.FRandRange(-.24f,.24f)*Half;
        E.MouthA=L.WallPoint(From,Side,Lane);E.MouthB=L.WallPoint(To,Side^1,Lane);
        E.Path={E.MouthA,E.MouthB};E.Widths.Init(E.HalfWidth,2);E.GateDepth=E.Depth()*.5;
    };
    for(int C=0;C<Cols;++C){
        const double HalfX=Draw.RandRange(950,1510);
        const int Programs[]={0,1,2,4,8,16,17};
        Add(C,0,End+HalfX,HalfX,(C==0 || ZoneAt[C]!=ZoneAt[C-1])?0:Programs[Draw.RandHelper(UE_ARRAY_COUNT(Programs))]);
        End+=2*HalfX+8.;
        if(C)Link(C-1,C,1);
    }
    const int Trades[]={6,3,10,11,5};
    const int TradeOffset=Draw.RandRange(0,4);
    for(int J=0;J<ArcadeCount;++J){
        const int C=ArcadeOrder[J];const auto X=L.Rooms[C].Center.X,W=L.Rooms[C].Half.X;
        Arcade[C]=Add(C,1,X,W,Trades[(J+TradeOffset)%5]);
        Link(C,Arcade[C],3);
    }
    // Guarantee at least one noodle counter on even the smallest line.
    L.Rooms[Arcade[ArcadeOrder[0]]].District=6;
    for(int C=1;C<Cols;++C)if(Arcade[C]>=0 && Arcade[C-1]>=0)Link(Arcade[C-1],Arcade[C],1);
    L.StartingRoom=Draw.RandRange(0,Cols-1);
    for(int I=0;I<L.Rooms.Num();++I){
        const auto& R=L.Rooms[I];
        // Platform rooms open onto the track undercroft. Their access hatch shares
        // a glazed barrier along the track edge. The retail street has back-of-house portals.
        const int Side=R.Slot.Y?3:2;
        const auto N=FMotelLayout::Normal(Side),T=FMotelLayout::Tangent(Side);
        for(int S:{-1,1}){
            auto& E=L.Entrances.AddDefaulted_GetRef();E.Room=I;E.Side=Side;
            E.Offset=S*R.Half.X*.71;E.Hand=S;E.Depth=110.;E.Window=S==1;
            E.Threshold=L.WallPoint(I,Side,E.Offset)+FVector(0,0,90);
            E.Exit=E.Threshold-N*156.;E.Hidden=E.Threshold+N*58.+T*(E.Hand*73.);
        }
    }
}

FMotelInterior FMotelInterior::StationConcourse(const FMotelLayout& L,int I)
{
    const auto& R=L.Rooms[I];
    if(R.RailAxis>=0 && !R.Slot.Y)return NetworkPlatform(L,I);
    FMotelInterior P;P.Type=R.Module;P.Origin=R.Center;
    P.Lower=FVector2D(R.Center)-R.Half;P.Upper=FVector2D(R.Center)+R.Half;
    P.ViewFloor=R.Center+FVector(-R.Half.X*.54,R.Half.Y*.52,0.);
    P.ViewTarget=R.Center+FVector(R.Half.X*.55,-R.Half.Y,125.);
    TArray<FVector> Anchors={R.Center,P.ViewFloor};
    if(FMotelCity::ExitGallery(L,I)){
        const FMotelCityExit Exit{I,L.WallPoint(I,0,0)};
        Anchors.Add(Exit.Door());
    }
    auto Solid=[&](FVector Where,double W,double D,uint8 Model){
        const auto C=R.Center+Where;const FVector2D H(W*.5,D*.5);
        P.Fixtures.Add({C,H,Model});P.Obstacles.Add(FBox2D(FVector2D(C)-H,FVector2D(C)+H));
    };
    if(R.Slot.Y==0){
        // The boarding lane, central walking lane and outer retail lane stay clear through every bay.
        for(int S:{-1,1})Solid({S*R.Half.X*.58,-R.Half.Y*.13,0},52,66,Pier);
        Solid({0,-R.Half.Y*.13,0},241,56,Bench);
        if(R.RailLine>=0)MotelMarket::PlanPlatform(R,P);
    }else if(R.RailAxis>=0 || (R.RailLine>=0 && R.District!=6)){
        MotelMarket::Plan(R,P,Anchors);
    }else{
        const auto Shop=ShopPlan(R);
        const uint8 Model=Shop.Trade==0?NoodleKitchen:Shop.Trade==1?CoffeeCounter:Shop.Trade==2?KioskShelves:NewsRack;
        Solid(Shop.Origin+FVector(0,Shop.D*.31,0),Shop.W*.97,Shop.D*.35,Model);
        if(Shop.Trade==0 || Shop.Trade==1){
            for(int Seat=0;Seat<4;++Seat)Solid(Shop.Origin+FVector((Seat-1.5)*Shop.W*.22,Shop.D*.135-45.,0),34.,34.,CounterStool);
        }
        for(int S:{-1,1}){
            Solid(Shop.Origin+FVector(S*(Shop.W-18),0.,0),35,Shop.D*.77,Pier);
            Anchors.Add(R.Center+Shop.Origin+FVector(S*Shop.W,-Shop.D*.76,0));
        }
        P.ViewTarget=R.Center+Shop.Origin+FVector(0,0,142);
        P.ViewFloor=R.Center+Shop.Origin+FVector(-Shop.W*.48,-Shop.D-170.,0);
    }
    for(const auto& ShopFixture:P.Fixtures)if(ShopFixture.Model>=32){
        const FVector2D Center(ShopFixture.Center);
        P.Obstacles.Add(FBox2D(Center-ShopFixture.Half,Center+ShopFixture.Half));
    }
    for(const auto& E:L.Passages){
        const bool AtA=E.A==I;if(!AtA && E.B!=I)continue;
        const auto In=FMotelLayout::Normal(E.SideA)*(AtA?-1.:1.);
        Anchors.Add((AtA?E.MouthA:E.MouthB)+In*118.);
    }
    for(const auto& E:L.Entrances)if(E.Room==I)Anchors.Add(E.Exit);
    P.Cells.Add({R.Center,FBox2D(P.Lower,P.Upper),MotelAtlas::Address(R)});
    P.BakeRoutes(Anchors);return P;
}

void AMotelRoom::BuildStationConcourse(int I)
{
    if(Layout.Rooms[I].RailAxis>=0 && Layout.Rooms[I].Slot.Y!=0){BuildRailDistrict(I);return;}
    using F=EFinish;
    const auto& R=Layout.Rooms[I];const auto H=R.Half;
    if(R.RailAxis>=0 && !R.Slot.Y){
        BuildNetworkPlatform(I);
        if(R.MetroTheme>=0){
            BuildMetroExpressPortals(I);
            BuildMetroArchitecture(I);
        }
        return;
    }
    const FVector Up=FVector::UpVector;
    const bool Platform=R.Slot.Y==0;
    const double Z=R.Height,Length=2*H.X+8.;
    const F LineFinishes[]={F::Teal,F::Rust,F::Maroon,F::BlueGlass,F::Brass};
    const F Stripe=R.RailLine>=0?LineFinishes[R.RailLine%5]:R.MallZone%3==0?F::Teal:R.MallZone%3==1?F::Maroon:F::Petrol;
    const FColor Cream(255,236,191),Ink(36,46,50);
    auto Barrier=[&](FVector C,FVector Extent,FRotator Rotation){
        auto* Stop=NewObject<UBoxComponent>(this);Stop->SetupAttachment(RootComponent);
        Stop->SetRelativeLocationAndRotation(BuildingAt+C,Rotation);Stop->SetBoxExtent(Extent);
        Stop->SetCollisionProfileName(TEXT("BlockAll"));Stop->SetCanEverAffectNavigation(false);
        Stop->SetGenerateOverlapEvents(false);AddInstanceComponent(Stop);Stop->RegisterComponent();
    };
    Box(F::TileAlt,{0,0,-20},{Length,2*H.Y+8.,40},{},true);
    for(double X=-H.X+118.;X<H.X;X+=118.)Box(F::Dust,{X,0,.32},{1.5,2*H.Y,1});
    for(double Y=-H.Y+118.;Y<H.Y;Y+=118.)Box(F::Dust,{0,Y,.38},{Length,1.5,1});
    Box(F::Coal,{0,0,Z+47.},{Length,2*H.Y+8.,56},{},true);
    if(Platform){
        // One continuous cut-and-cover tunnel. Tracks are below pedestrian grade.
        const double RailY=-H.Y-635.;
        Box(F::DarkWood,{0,-H.Y-647.,-108.},{Length,1294,32});
        Box(F::Dust,{0,-H.Y-65.,-64.},{Length,130,129});
        for(double Track:{RailY,-H.Y-270.,-H.Y-985.}){
            for(double X=-H.X+36;X<H.X;X+=77.)Box(F::Walnut,{X,Track,-81},{20,236,14});
            for(int S:{-1,1}){
                Box(F::Steel,{0,Track+S*74.,-64.},{Length,8,27});
                Box(F::White,{0,Track+S*74.,-50.},{Length,13,4});
            }
        }
        Box(F::Plaster,{0,-H.Y-1291.,Z*.42},{Length,24,Z+170});
        Box(Stripe,{0,-H.Y-1275.,139.},{Length,9,67});
        Box(F::Coal,{0,-H.Y-1275.,350.},{Length,9,17});
        for(int K=0;K<3;++K)Box(F::Steel,{0,-H.Y-1270.,381.+K*17},{Length,7,7});
        Box(F::Steel,{0,-H.Y-1256.,349.},{H.X*.93,31,17});
        Box(F::Moon,{0,-H.Y-1254.,339.},{H.X*.88,19,3});
        Lamp({0,RailY-160.,304.},{196,222,232},510.f,1360.f);
        Lettering(*MotelAtlas::StationName(R.MallZone).ToUpper(),{0,-H.Y-1266.,199},90,44,Cream);
        const double Inner=-H.Y-1279.,Outer=H.Y;
        auto Arch=[&](int K){
            const double A=K*PI/12.;
            return FVector(0,FMath::Lerp(Inner,Outer,K/12.),Z-215.+210.*FMath::Sin(A));};
        for(int K=0;K<12;++K){
            const auto A=Arch(K),B=Arch(K+1),D=B-A;auto Rot=FRotationMatrix::MakeFromXY(FVector::ForwardVector,D).Rotator();
            const bool New=R.RailLine>=0;
            const F Roof=New && R.RailLine==1 ? (K%3?F::Leather:F::Walnut)
                :New && R.RailLine==2?(K%3?F::DarkWood:F::Oak):(K%3?F::Plaster:F::Tile);
            Box(Roof,(A+B)*.5+Up*12,{Length,D.Size()+4,25},Rot);
            for(int S:{-1,1})Box(New?Stripe:F::Steel,(A+B)*.5+FVector(S*H.X*.52,0,-7.),{New?33.:20.,D.Size()+5,19.},Rot);
        }
        const double Line=-H.Y+57;
        Box(F::Brass,{0,Line,1.1},{Length,35,1.4});
        Box(F::Cream,{0,Line+38,1.},{Length,9,1.2});
        for(double X=-H.X+12;X<H.X;X+=42.)Box(F::Tobacco,{X,Line,2.1},{5,21,1.2});
        for(int S:{-1,1}){
            const FVector Base(S*H.X*.52,-H.Y*.25,0);
            Box(F::Coal,Base+Up*(Z-58.),{H.X*.84,29,18});
            Box(F::Bulb,Base+Up*(Z-71.),{H.X*.82,12,5});
        }
        const auto Sign=FVector(H.X*.36,-H.Y*.23,385.);
        const double BoardW=342.;
        Box(F::Coal,Sign,{BoardW,15,94});
        Box(Stripe,Sign-Up*47.,{BoardW,17,9});
        for(int S:{-1,1}){
            Pipe(F::Steel,Sign+FVector(S*137,0,46),Sign+FVector(S*137,0,Z-391.),4);
            Lettering(*FString::Printf(TEXT("%02d   %s"),1+R.MallZone,*MotelAtlas::StationName(R.MallZone).ToUpper()),
                      Sign+FVector(0,S*9.,13.),S*90.,23,Cream);
            const FString Route=R.RailLine>=0?FString::Printf(TEXT("B%d   |   %s LINE   /   LOCAL"),1+R.RailLevel,*FString(MotelRail::Name(R.RailLine)).ToUpper()):
                S>0?TEXT("LOCAL  /  ALL STOPS"):TEXT("TRANSFER  /  NORTH ARCADE");
            Lettering(*Route,
                      Sign+FVector(0,S*9.,-20.),S*90.,10,{244,161,76});
        }
        if(R.District==0 || R.District==2 || R.District==16){
            // A double-faced analogue clock cantilevers out from the tiled column.
            const FVector Dial(-H.X*.58,-H.Y*.13+112.,287.);
            Pipe(F::Steel,Dial+FVector(0,-110,44),Dial+Up*44.,8);
            for(int S:{-1,1}){
                const auto Face=Dial+FVector(7*S,0,0);
                Shape(Round,F::Coal,Dial,{84,84,12},FRotator(90,0,0));
                Shape(Round,F::Cream,Face,{76,76,3},FRotator(90,0,0));
                for(int Mark=0;Mark<12;++Mark){
                    const double Angle=PI*Mark/6.;
                    const auto Rad=FVector(0,FMath::Sin(Angle)*S,FMath::Cos(Angle));
                    Pipe(F::Coal,Face+FVector(2*S,0,0)+Rad*29.,Face+FVector(2*S,0,0)+Rad*34.,2.8);
                }
                Pipe(F::Coal,Face+FVector(4*S,0,0),Face+FVector(4*S,-14*S,9),4);
                Pipe(F::Coal,Face+FVector(5*S,0,0),Face+FVector(5*S,13*S,24),3);
            }
        }
    }
    // Perimeter walls belong to the station envelope. Public joins keep a wide sightline.
    for(int Side=0;Side<4;++Side){
        const auto N=FMotelLayout::Normal(Side),T=FMotelLayout::Tangent(Side);const auto Rot=N.Rotation();
        const double Depth=Side<2?H.X:H.Y,Width=Side<2?H.Y:H.X;
        TArray<FVector2D> Cuts;bool Joint=false;
        for(const auto& E:Layout.Passages){
            const bool Start=E.A==I&&E.SideA==Side,End=E.B==I&&(E.SideA^1)==Side;
            if(!Start&&!End)continue;
            const double Lane=((Start?E.MouthA:E.MouthB)-R.Center).Dot(T);
            Cuts.Add({Lane-E.HalfWidth,Lane+E.HalfWidth});Joint=true;
        }
        for(const auto& E:Layout.Entrances)if(E.Room==I&&E.Side==Side)Cuts.Add({E.Offset-69.,E.Offset+69.});
        const bool Track=Platform&&Side==2;
        if(Track && R.RailLine>=0)for(int Direction:{-1,1}){
            if(!MotelRail::Terminus(Layout,R,Direction))continue;
            const double Mark=Direction*MotelRail::BoardingOffset*T.X;
            Cuts.Add({Mark-MotelRail::GateHalfWidth,Mark+MotelRail::GateHalfWidth});
        }
        auto Span=[&](double A,double B){
            const double W=B-A;if(W<2)return;const auto C=N*Depth+T*((A+B)*.5);
            if(Track || Joint){
                // Open metal pickets preserve views of the trains and the concourse beyond the gates.
                Barrier(C+Up*(Z*.48),{9,W*.5,Z*.5},Rot);
                Box(Track?F::Steel:F::Petrol,C+Up*19.,{19,W,38},Rot);
                Box(F::Steel,C+Up*107.,{13,W,7},Rot);
                for(double S=-W*.5+10;S<W*.5;S+=Track?98.:24.)Box(F::Steel,C+T*S+Up*58.,{10,7,98},Rot);
                if(!Track)Box(F::Steel,C+Up*(Z-53.),{26,W,85},Rot);
            }else{
                Box(F::Tile,C+Up*(Z*.5),{17,W,Z},Rot,true);
                Box(Stripe,C-N*11+Up*147.,{8,W,32},Rot);
                Box(F::Petrol,C-N*9.+Up*30.,{6,W,60},Rot);
                for(double S=-W*.5+130.;S<W*.5;S+=130.)Box(F::Dust,C-N*10.+T*S+Up*92.,{2,2,64},Rot);
                if(W>670){
                    const bool Poster=R.RailLine>=0;
                    FerryPrint(Poster?TEXT("/Game/Motel/Atlas/T_KasumiRail"):TEXT("/Game/Motel/Atlas/T_LinePrint"),
                        C-N*15.+Up*231.,-N,Poster?167.:216.,Poster?112.:93.,true,1.15f);
                }
            }
        };
        Cuts.Sort([](const auto& A,const auto& B){return A.X<B.X;});
        double Cursor=-Width;
        for(const auto& Cut:Cuts){
            Span(Cursor,Cut.X);
            if(!Joint&&!Track)Box(F::Tile,N*Depth+T*((Cut.X+Cut.Y)*.5)+Up*((Z+235.)*.5),
                                   {17,Cut.Y-Cut.X,Z-235.},Rot,true);
            Cursor=FMath::Max(Cursor,Cut.Y);
        }
        Span(Cursor,Width);
    }
    if(R.RailLine>=0)BuildStationSigns(I);
    if(R.RailLine>=0 && (Platform || R.District!=6)){
        BuildStationMarket(I);
    }else if(!Platform){
        const auto Shop=ShopPlan(R);const auto C=Shop.Origin;const double W=Shop.W,D=Shop.D;
        const F Trim=Shop.Trade==0?F::Maroon:Shop.Trade==1?F::Teal:Shop.Trade==2?F::Rust:F::Petrol;
        const TCHAR* Name=Shop.Trade==0?TEXT("YORU   RAMEN"):Shop.Trade==1?TEXT("KISSA   24"):Shop.Trade==2?TEXT("MIDORI   MART"):TEXT("THE MORNING POST");
        Box(F::Coal,C+Up*301.,{2*W+42.,2*D+32.,26});
        Box(F::Oak,C+Up*284.,{2*W+36.,2*D+25.,11});
        for(int S:{-1,1}){
            const auto Face=C+FVector(0,S*D,259);
            Box(Trim,Face,{2*W+32,20,52});
            Lettering(Name,Face+FVector(0,S*11.,0),S*90.,26.,Cream);
            for(int K=-2;K<=2;++K){
                const double X=K*W*.35;
                if(Shop.Trade!=0)continue;
                const auto Curtain=C+FVector(X,S*(D-4),218);
                Box(K%2?F::Leather:F::Maroon,Curtain,{W*.306,6,35},FRotator(0,0,S*4.));
                Box(F::Cream,Curtain+FVector(0,S*4.,0),{16,2,3});
            }
        }
        for(int S:{-1,1})for(int K:{-1,1}){
            const auto Foot=C+FVector(S*(W-17),K*(D-20),0);
            // Narrow canopy hangers clear the two lateral entrances.
            Pipe(F::Steel,Foot+Up*298.,Foot+Up*(Z-1.),4.);
            if(Shop.Trade==0){
                const FVector Lantern=Foot+Up*216.;
                Pipe(F::Coal,Lantern+Up*23.,Foot+Up*276.,2.);
                Shape(Ball,F::Rust,Lantern,{38,38,51});
                for(int Ht:{-17,-8,0,8,17})Shape(Round,F::Leather,Lantern+Up*Ht,{Ht==0?39.:36.,Ht==0?39.:36.,2});
                Shape(Round,F::Brass,Lantern+Up*25.,{20,20,5});
            }
        }
        for(int S:{-1,1}){
            const auto A=C+FVector(S*W*.82,-D*.48,279.);
            Box(F::Bulb,A,{46,7,3});
        }
        if(Shop.Trade==0)Lamp(C+FVector(0,-D*.12,235.),{255,183,102},180,700);
        // Hanging service trunks and fluorescent strips over the public arcade, visible around the kiosk roof.
        for(int S:{-1,1}){
            Box(F::Steel,{0,S*H.Y*.72,Z-27.},{Length,51,35});
            Box(F::Bulb,{0,S*H.Y*.72,Z-48.},{Length*.82,11,4});
        }
    }
    for(const auto& Ob:Interiors[I].Fixtures){
        if(Ob.Model>=32)continue; // These are built in the market from the same footprint.
        const auto C=Ob.Center-R.Center;const double W=Ob.Half.X*2.,D=Ob.Half.Y*2.;
        if(Ob.Model==Pier){
            const double Tall=Platform?Z-23.:282.;
            Box(Platform?F::Tile:F::Walnut,C+Up*(Tall*.5),{W,D,Tall},{},true);
            Box(Stripe,C+Up*134.,{W+4,D+4,22});
            Box(F::Steel,C+Up*9.,{W+7,D+7,18});
            continue;
        }
        if(Ob.Model==Bench){
            for(int S:{-1,1})Box(F::Steel,C+FVector(S*W*.32,0,23),{11,D*.77,46},{},true);
            Box(F::Steel,C+Up*42.,{W,D,6},{},true);
            for(int S=-1;S<=1;++S){
                Box(F::Oak,C+FVector(S*W*.30,0,47),{W*.28,D,7});
                Box(F::Oak,C+FVector(S*W*.30,D*.43,68),{W*.28,6,37},FRotator(0,0,7.));}
            continue;
        }
        if(Ob.Model==CounterStool){
            Shape(Round,F::Coal,C+Up*3.,{34,34,6},{},true);
            Shape(Round,F::Steel,C+Up*29.,{11,11,53},{},true);
            Shape(Round,F::Brass,C+Up*23.,{27,27,4});
            Shape(Round,F::DarkWood,C+Up*56.,{37,37,8},{},true);
            Shape(Round,F::Maroon,C+Up*62.,{36,36,8},{},true);
            continue;
        }
        const bool Food=Ob.Model==NoodleKitchen,Drink=Ob.Model==CoffeeCounter;
        Box(Food||Drink?F::Walnut:F::Petrol,C+Up*46.,{W,D,92},{},true);
        Box(Food?F::Oak:F::Cream,C+Up*96.,{W+8,D+10,10});
        if(Food){
            for(int J=-2;J<=2;++J){
                const auto Bowl=C+FVector(J*W*.178,-D*.22,103.);
                Shape(Ball,F::Cream,Bowl,{26,26,15});
                Shape(Round,F::Leather,Bowl+Up*6.,{23,23,2});
                Shape(Ball,F::White,Bowl+FVector(3.,-2.,8.),{9,6,3});
                Pipe(F::Brass,Bowl+FVector(-7,2,9),Bowl+FVector(9,18,20),1.8);
            }
            for(int S:{-1,1})Shape(Round,F::Steel,C+FVector(S*W*.29,D*.24,114.),{34,34,29});
            const auto Menu=C+FVector(W*.20,D*.33,192.);
            Box(F::Coal,Menu,{216,12,146});
            for(int S:{-1,1})FerryPrint(TEXT("/Game/Motel/Atlas/T_NoodleMenu"),Menu+FVector(0,S*8.,0),
                                         FVector(0,S,0),207,138,false,1.12f);
            for(int S:{-1,1})Pipe(F::Steel,Menu+FVector(S*89,0,72.),Menu+FVector(S*89,0,91.),3);
            // The cook line faces the dining stools. Stacks of bowls and a stainless extraction
            // hood sit above a glazed backsplash. Leave both end aisles open to the platform.
            const auto Galley=C+FVector(-W*.28,D*.35,0);
            Box(F::Tile,Galley+Up*151.,{W*.36,11,94});
            Box(F::Steel,Galley+FVector(0,-14.,213.),{W*.40,54,16});
            Box(F::Steel,Galley+Up*247.,{39,32,54});
            Box(F::Bulb,Galley+FVector(0,-27.,203.),{W*.32,5,2});
            for(int Pot:{-1,1}){
                const auto Burner=Galley+FVector(Pot*W*.088,-30.,105.);
                Shape(Round,F::Coal,Burner,{42,42,6});
                Shape(Round,F::Steel,Burner+Up*15.,{36,36,26});
                Shape(Round,F::Coal,Burner+Up*29.,{29,29,2});
                Pipe(F::Oak,Burner+FVector(3,1,28),Burner+FVector(16,8,50),3);
            }
            for(int S:{-1,1}){
                const auto Rack=C+FVector(S*W*.45,-D*.10,102.);
                for(int Dish=0;Dish<6;++Dish)Shape(Round,F::Cream,Rack+Up*(Dish*2.5),{27,27,4});
                for(int Jar=0;Jar<3;++Jar){
                    const auto Base=C+FVector(S*W*.41+Jar*9.,-D*.36,107.);
                    Shape(Round,Jar==1?F::Rust:F::Tobacco,Base,{7,7,10});
                    Shape(Round,F::Coal,Base+Up*6.,{7,7,3});
                }
            }
            for(int Strip=0;Strip<16;++Strip)Box(F::Oak,C+FVector((Strip-7.5)*W/16.,-D*.51,45.),{4,3,78});
        }else if(Drink){
            Box(F::Steel,C+Up*125.,{W*.31,D*.63,49});
            for(int K=-2;K<=2;++K)Shape(Round,F::Cream,C+FVector(K*25,-D*.29,108),{11,11,14});
            Box(F::BlueGlass,C+FVector(W*.30,0,119),{W*.23,D*.72,38});
        }else{
            for(int Shelf=0;Shelf<3;++Shelf){
                Box(F::Cream,C+Up*(106.+Shelf*27),{W,D*.8,4});
                for(int Item=0;Item<10;++Item){
                    const F Goods[]={F::Maroon,F::Cream,F::Teal,F::Rust,F::Brass};
                    Box(Goods[(Item+Shelf)%5],C+FVector(-W*.43+W*.095*Item,0,118.+Shelf*27),
                        {W*.075,D*.41,Ob.Model==NewsRack?11.:19.},FRotator(0,0,Ob.Model==NewsRack?-12.:0.));
                }
            }
        }
    }
    for(int S:{-1,1}){
        const FVector P(S*H.X*.52,S*H.Y*.30,Platform?356.:315.);
        Lamp(P,Platform?FColor(235,232,213):FColor(243,218,184),Platform?880.f:620.f,FMath::Max(H.X,H.Y)*1.78);
    }
}

