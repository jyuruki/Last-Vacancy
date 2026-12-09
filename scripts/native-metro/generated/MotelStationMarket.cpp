#include "MotelStationMarket.h"
#include "MotelRoom.h"
#include "MotelAtlas.h"
#include "MotelRailService.h"

using namespace MotelMarket;
namespace
{
    struct FLease
    {
        FVector Center;
        double W,D;
    };

    FLease Lease(const FMotelLayout::FRoom& R)
    {
        const double Hand=(R.DistrictSeed&8)?1.:-1.;
        return {{Hand*R.Half.X*.10,0,0},FMath::Min(505.,R.Half.X*.44),FMath::Min(290.,R.Half.Y*.44)};
    }
}

const TCHAR* MotelMarket::Title(int District)
{
    switch(District){
    case 2:return TEXT("Tsuru Exchange");
    case 3:return TEXT("Kissa Hato");
    case 5:return TEXT("Midori Mart");
    case 6:return TEXT("Yoru Ramen");
    case 10:return TEXT("Hana Ekiben");
    case 11:return TEXT("Aoi Books");
    case 12:return TEXT("Tsubomi Flowers");
    case 15:return TEXT("Uji Tea");
    default:return MotelAtlas::RoomTitle(MotelAtlas::Rail,District);
    }
}

void MotelMarket::Plan(const FMotelLayout::FRoom& R,FMotelInterior& P,TArray<FVector>& Anchors)
{
    if(R.RailDistrict>=0){PlanDistrict(R,P,Anchors);return;}
    const auto Shop=Lease(R);
    auto Place=[&](EMarketFixture Model,FVector C,double W,double D){
        const auto At=R.Center+C;
        const FVector2D Half(W*.5,D*.5);
        P.Fixtures.Add({At,Half,Model});
    };
    const double W=Shop.W,D=Shop.D;
    const auto C=Shop.Center;
    if(R.District==2){
        // The main hall is open under the mobile. Ticketing and tea service flank the central crossing.
        Place(TicketMachines,{-R.Half.X*.51, R.Half.Y*.38,0},284.,69.);
        Place(Information,{0,R.Half.Y*.31,0},248.,86.);
        Place(TeaStand,{R.Half.X*.49,R.Half.Y*.36,0},151.,79.);
        Place(NetworkBoard,{0,R.Half.Y*.74,0},FMath::Min(645.,R.Half.X*.84),26.);
        P.ViewFloor=R.Center+FVector(-R.Half.X*.56,-R.Half.Y*.67,0);
        P.ViewTarget=R.Center+FVector(30,70,R.Height*.56);
    }else{
        switch(R.District){
        case 11:
            Place(Books,C+FVector(-W*.57,0,0),W*.25,D*1.16);
            Place(Books,C+FVector(W*.57,D*.15,0),W*.25,D*1.16);break;
        case 12:
            Place(Florist,C+FVector(-W*.43,0,0),W*.53,D*.80);
            Place(Florist,C+FVector(W*.42,D*.28,0),W*.48,D*.62);break;
        case 5:
            Place(Groceries,C+FVector(-W*.46,-D*.12,0),W*.59,D*.58);
            Place(Cooler,C+FVector(W*.36,D*.48,0),W*.80,65.);break;
        case 3:
            Place(Coffee,C+FVector(-W*.27,D*.42,0),W*.95,83.);
            Place(Booth,C+FVector(W*.57,-D*.27,0),W*.36,D*.68);break;
        case 15:
            Place(Tea,C+FVector(0,D*.32,0),W*1.16,97.);break;
        case 10:
            Place(Bento,C+FVector(0,D*.31,0),W*1.25,96.);break;
        default:
            Place(Groceries,C+FVector(-W*.49,0,0),W*.52,D*.52);
            Place(TicketMachines,C+FVector(W*.48,D*.25,0),186.,64.);break;
        }
        // Entrance and back alley stay connected through each tenancy even when neighbouring units are locked.
        for(int S:{-1,1})for(int K:{-1,1})
            Anchors.Add(R.Center+C+FVector(S*(W+85.),K*D*.79,0));
        P.ViewFloor=R.Center+C+FVector(-W*.56,-D-270.,0);
        P.ViewTarget=R.Center+C+FVector(0,0,144.);
    }
}

void MotelMarket::PlanPlatform(const FMotelLayout::FRoom& R,FMotelInterior& P)
{
    // A refreshment stand on the long platform leaves both the yellow edge lane and the
    // opposite pedestrian street unobstructed. Its rear remains open around the column bank.
    const bool Stand=(R.DistrictSeed&4)!=0;
    const FVector C=R.Center+FVector((Stand?-.40:.40)*R.Half.X,R.Half.Y*.34,0);
    const FVector2D H(Stand?78.:89.,Stand?39.:34.);
    P.Fixtures.Add({C,H,static_cast<uint8>(Stand?TeaStand:Cooler)});
}

void AMotelRoom::BuildStationMarket(int I)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[I];const auto Shop=Lease(R);
    const auto Up=FVector::UpVector;const auto CS=Shop.Center;
    const double W=Shop.W,D=Shop.D,Z=R.Height;
    const FColor Cream(255,235,193),Black(30,36,34);
    const bool Hall=R.District==2;
    const F Trim=R.District==3?F::DarkWood:R.District==10?F::Rust:R.District==12?F::Jade:
        R.District==15?F::Teal:R.District==11?F::BlueGlass:F::Petrol;
    const FColor LightColor=R.District==12?FColor(222,242,211):R.District==11?FColor(229,215,168):FColor(255,213,161);
    auto TeaJar=[&](FVector C,double Diameter,double Tall,F Color){
        Shape(Round,Color,C+Up*Tall*.46,{Diameter,Diameter,Tall*.92});
        Shape(Round,F::Brass,C+Up*Tall*.94,{Diameter+2.,Diameter+2.,Tall*.12});
        Box(F::Cream,C+FVector(0,-Diameter*.49,Tall*.46),{Diameter*.42,2,Tall*.44});
        Box(F::Teal,C+FVector(0,-Diameter*.50-1,Tall*.46),{2,1,Tall*.29});
    };
    if(R.RailDistrict>=0 && R.Slot.Y){
        BuildPublicDistrict(I);
    }else if(R.Slot.Y==0){
        // Platform canopies and vaults follow the tracks; only the leased stand is freestanding.
    }else if(Hall){
        BuildStationCranes(I);
    }else{
        // The canopies are hung off the station roof. All four sides stay open to the public walkways.
        for(int S:{-1,1}){
            const auto Face=CS+FVector(0,S*D,258.);
            Box(Trim,Face,{2*W+16.,16.,54.});
            Box(F::Brass,Face-Up*27.,{2*W+19.,20,3.});
            Lettering(*FString(MotelMarket::Title(R.District)).ToUpper(),Face+FVector(0,S*10.,0),S*90.,31.,Cream);
            for(int J:{-1,1}){
                const auto Hang=CS+FVector(J*(W-14.),S*(D-8.),0);
                Pipe(F::Steel,Hang+Up*280.,Hang+Up*(Z-3),3);
            }
        }
        if(R.District==12 || R.District==15){
            for(int X=-5;X<=5;++X){
                const auto At=CS+FVector(X*W*.19,0,291.);
                Box(F::Oak,At,{12.,2*D+64.,17.});
            }
            for(int Y:{-1,0,1})Box(F::Walnut,CS+FVector(0,Y*D*.86,286.),{W*2.+33.,16.,12.});
            if(R.District==15)for(int J=-3;J<=3;++J){
                const auto Flag=CS+FVector(J*W*.245,-D,211.);
                Box(J%2?F::Teal:F::Jade,Flag,{W*.219,4.,40.},FRotator(0,0,J*2.));
                Shape(Round,F::Cream,Flag+FVector(0,-3.,0),{12,12,1.},FRotator(0,0,90));
            }
        }else if(R.District==10){
            // Two sloping eaves and a ridge above the bento serving windows.
            for(int S:{-1,1}){
                const auto Eave=CS+FVector(0,S*D*.52,302.);
                Box(F::Walnut,Eave,{W*2.+65.,D*1.05,16.},FRotator(0,0,-S*9.));
                Box(F::Rust,CS+FVector(0,S*(D+6.),285.),{W*2.+65.,12.,12.});
            }
            Box(F::Brass,CS+Up*326.,{W*2.+75.,14.,15.});
        }else{
            const F SurfaceFinish=R.District==11?F::Oak:R.District==3?F::Walnut:F::White;
            Box(SurfaceFinish,CS+Up*289.,{W*2.+26.,D*2.+25.,15.});
            for(int S:{-1,1})Box(F::Bulb,CS+FVector(S*W*.53,0,279.),{6.,D*1.22,3.});
        }
        Lamp(CS+FVector(0,-D*.36,236.),LightColor,195.f,800.f);
        const TCHAR* Print=R.District==10?TEXT("/Game/Motel/Atlas/T_Ekiben"):R.District==15?
            TEXT("/Game/Motel/Atlas/T_UjiTea"):R.District==11?TEXT("/Game/Motel/Atlas/T_AoiBooks"):nullptr;
        if(Print){
            // A perpendicular illuminated flag can be read approaching along the arcade.
            const auto Flag=CS+FVector(-W+27.,D*.14,218.);
            Box(F::DarkWood,Flag,{8.,139.,93.});
            for(int S:{-1,1})FerryPrint(Print,Flag+FVector(S*5.,0,0),FVector(S,0,0),132.,88.,false,.96f);
            Pipe(F::Steel,Flag+Up*94.,Flag+Up*46.,3.);
        }
    }
    for(const auto& Ob:Interiors[I].Fixtures){
        if(R.RailDistrict>=0 && Ob.AgainstWall)continue; // Fitted and oriented by BuildRailRetail.
        const auto C=Ob.Center-R.Center;const double Width=Ob.Half.X*2.,Depth=Ob.Half.Y*2.;
        switch(Ob.Model){
        case NetworkBoard:BuildRailDirectory(I,C,Width);break;
        case TicketMachines:{
            const int Machines=Width>220?3:2;
            const auto MachineAt=[&](int J){return C+FVector(Width*((J+.5)/Machines-.5),0,0);};
            const FVector Envelope(Depth+6.,Width/Machines-2.,198.);
            if(Indoor(TEXT("Transit"),TEXT("LineTicketMachine"),MachineAt(0),-90.,Envelope,1.)){
                for(int J=1;J<Machines;++J)Indoor(TEXT("Transit"),TEXT("LineTicketMachine"),MachineAt(J),-90.,Envelope,1.);
                Box(F::Petrol,C+Up*224.,{Width,22.,34.});
                for(int Hand:{-1,1})Pipe(F::Steel,C+FVector(Hand*Width*.42,0,143.),C+FVector(Hand*Width*.42,0,214.),4.);
                Lettering(TEXT("TICKETS   /   IC RECHARGE"),C+FVector(0,-11.5,224.),-90,9.,Cream);
                break;
            }
            Box(F::Petrol,C+Up*83.,{Width,Depth,166.},{},true);
            Box(F::Cream,C+Up*169.,{Width+11,Depth+9,9.});
            for(int J=0;J<Machines;++J){
                const auto Front=C+FVector(Width*((J+.5)/Machines-.5),-Depth*.5-2.,0);
                Box(F::Steel,Front+Up*83.,{Width/Machines-5.,4.,156.});
                Box(F::Coal,Front+FVector(0,-4.,121.),{50.,6.,39.});
                Box(F::Moon,Front+FVector(0,-8.,122.),{42.,2.,28.});
                Box(F::White,Front+FVector(0,-6.,86.),{54,11.,7.});
                Box(F::Coal,Front+FVector(10,-5.,61.),{22.,6.,5.});
                Box(F::Brass,Front+FVector(-15,-6.,69.),{9.,5.,13.});
            }
            Lettering(TEXT("TICKETS   /   IC RECHARGE"),C+FVector(0,-Depth*.5-5.,155.),-90,9.,Black);
            break;
        }
        case Information:{
            Box(F::Oak,C+Up*46.,{Width,Depth,92.},{},true);
            Box(F::White,C+Up*96.,{Width+5.,Depth+4.,8.});
            for(int J=-2;J<=2;++J)Box(F::Walnut,C+FVector(J*Width*.18,-Depth*.5-1.,43.),{4.,3.,75.});
            const auto Blinder=C+FVector(Width*.18,9.,0);
            Box(F::Steel,Blinder+Up*114.,{8.,7.,33.});
            Box(F::Coal,Blinder+Up*137.,{68,8,38.});
            Lettering(TEXT("i     INFORMATION"),C+FVector(0,-Depth*.5-4.,70.),-90,12.,Cream);
            break;
        }
        case TeaStand:
        case Tea:{
            Box(F::Walnut,C+Up*46.,{Width,Depth,92.},{},true);
            Box(F::Oak,C+Up*96.,{Width+6.,Depth+5.,8.});
            for(int J=0;J<6;++J){
                const auto Tin=C+FVector(Width*(J*.132-.34),Depth*.18,100.);
                TeaJar(Tin,Ob.Model==Tea?24.:15.,Ob.Model==Tea?35.:24.,J%3==0?F::Jade:J%3==1?F::Leather:F::Teal);
                Shape(Ball,F::Cream,C+FVector(Width*(J*.132-.34),-Depth*.22,104.),{15.,15.,9.});
            }
            Shape(Ball,F::Coal,C+FVector(-Width*.36,0,118.),{35.,31.,26.});
            if(Ob.Model==TeaStand){
                Box(F::Teal,C+Up*215.,{Width+17,Depth+15,19.});
                for(int S:{-1,1})Pipe(F::Oak,C+FVector(S*Width*.43,Depth*.35,96.),C+FVector(S*Width*.43,Depth*.35,213.),6.);
                Lettering(TEXT("TEA"),C+FVector(0,-Depth*.5-9.,215.),-90,12.,Cream);
            }
            break;
        }
        case Coffee:{
            Box(F::DarkWood,C+Up*49.,{Width,Depth,98.},{},true);
            Box(F::Brass,C+Up*101.,{Width+6.,Depth+4.,5.});
            const auto Brew=C+FVector(-Width*.22,0,116.);
            Box(F::Steel,Brew,{73,46,26});Box(F::Rust,Brew+Up*33.,{87.,49.,33.});
            for(int S:{-1,1}){Pipe(F::Steel,Brew+FVector(S*23,-17,14),Brew+FVector(S*23,-30,6),5.);
                Shape(Round,F::Cream,Brew+FVector(S*23,-15,1),{14.,14.,11.});}
            for(int J=0;J<5;++J){
                const auto Cup=C+FVector(Width*.05+J*Width*.068,-Depth*.19,110.);
                Shape(Round,F::White,Cup,{15.,15.,15.});
                Shape(Round,F::Leather,Cup+Up*8.,{12.,12.,1.4});
            }
            for(int S:{-1,1}){
                const auto Drop=C+FVector(S*Width*.29,0,225.);
                Pipe(F::Brass,Drop+Up*6.,Drop+Up*51.,2.);
                Shape(Ball,F::Cream,Drop,{28,28,24});
            }
            break;
        }
        case Booth:
            Box(F::Walnut,C+Up*22.,{Width,Depth,44.},{},true);
            Box(F::Leather,C+Up*46.,{Width,Depth,12.});
            Box(F::Leather,C+FVector(Width*.44,0,69.),{Width*.12,Depth,49.},{},true);
            for(int S:{-1,1})Box(F::Brass,C+FVector(Width*.44,S*Depth*.26,69.),{Width*.13,2.,47.});
            break;
        case Bento:{
            Box(F::Rust,C+Up*44.,{Width,Depth,88.},{},true);
            Box(F::Walnut,C+Up*91.,{Width+8.,Depth+8.,8.});
            for(int Row=0;Row<2;++Row)for(int J=0;J<7;++J){
                const auto Tray=C+FVector((J-3)*Width*.13,(Row-.5)*Depth*.49,96.+Row*10.);
                const double TrayW=Width*.118,TrayD=Depth*.40;
                Box(F::Leather,Tray,{TrayW,TrayD,9.});
                Box(F::White,Tray+FVector(-TrayW*.18,0,5.),{TrayW*.53,TrayD*.87,4.});
                Shape(Ball,F::Rust,Tray+FVector(-TrayW*.18,1.,9.),{7.,7.,5.});
                for(int K=0;K<3;++K)Shape(Ball,K==2?F::Jade:F::Tobacco,Tray+FVector(TrayW*.24,(K-1)*TrayD*.25,8.),{TrayW*.30,TrayD*.27,7.});
            }
            for(int S:{-1,1})Pipe(F::Brass,C+FVector(S*Width*.48,-Depth*.36,96.),C+FVector(S*Width*.48,-Depth*.36,140.),3.);
            Box(F::White,C+FVector(0,-Depth*.36,143.),{Width+4.,17.,5.});
            break;
        }
        case Books:{
            Box(F::DarkWood,C+Up*65.,{Width*.23,Depth,130.},{},true);
            for(int K=0;K<4;++K){
                Box(F::Oak,C+Up*(12.+K*36.),{Width,Depth,5.},{},true);
                for(int S:{-1,1})for(int J=0;J<13;++J){
                    const F Bind[]={F::Teal,F::Leather,F::Cream,F::Petrol,F::Tobacco,F::Maroon};
                    const double Tall=16+(J*7+K*3)%11;
                    const auto Book=C+FVector(S*Width*.27,(J-6)*Depth*.072,15.+K*36.+Tall*.5);
                    Box(Bind[(J+K*2+(S>0?2:0))%6],Book,{Width*.40,Depth*.060,Tall});
                    if(J%3==0)Box(F::Brass,Book+FVector(S*Width*.202,0,Tall*.29),{1.2,Depth*.055,2.});
                }
            }
            break;
        }
        case Florist:{
            Box(F::Walnut,C+Up*15.,{Width,Depth,30.},{},true);
            const F Petals[]={F::Cream,F::Maroon,F::Rust,F::White};
            for(int J=0;J<4;++J)for(int K=0;K<2;++K){
                const auto Tub=C+FVector((J-1.5)*Width*.23,(K-.5)*Depth*.45,0);
                Shape(Round,F::Steel,Tub+Up*44.,{31.,30.,30.});
                for(int Stem=0;Stem<4;++Stem){
                    const double Ang=(Stem*1.65+J*2.+K);
                    const auto Top=Tub+FVector(14.*FMath::Sin(Ang),14.*FMath::Cos(Ang),84.+(J*9+Stem*5+K)%18);
                    Pipe(F::Jade,Tub+Up*55.,Top,1.6);
                    Shape(Ball,F::Teal,(Top+Tub+Up*55.)*.5,{8.,5.,18.},FRotator(28,Ang*30,18.));
                    for(int Petal=0;Petal<3;++Petal){const double A=Petal*2.1;
                        Shape(Ball,Petals[(K+J)%4],Top+FVector(4*FMath::Sin(A),4*FMath::Cos(A),0),{9,9,7});}
                    Shape(Ball,F::Brass,Top+Up*2.,{5,5,5});
                }
            }
            break;
        }
        case Groceries:{
            Box(F::Petrol,C+Up*54.,{Width,Depth*.24,108.},{},true);
            for(int K=0;K<3;++K){
                Box(F::Cream,C+Up*(23.+K*35.),{Width,Depth,4.},{},true);
                for(int J=0;J<7;++J)for(int S:{-1,1}){
                    const F Wrap[]={F::Rust,F::Teal,F::Cream,F::Walnut};
                    const auto G=C+FVector((J-3)*Width*.13,S*Depth*.26,38.+K*35.);
                    Box(Wrap[(J+K)%4],G,{Width*.10,Depth*.30,23.});
                    Box(F::White,G+FVector(0,S*Depth*.153,0),{Width*.062,2.,7.});
                }
            }
            break;
        }
        case Cooler:{
            Box(F::Cream,C+Up*90.,{Width,Depth,180.},{},true);
            Box(F::Teal,C+FVector(0,-Depth*.51,164.),{Width-3.,4.,19.});
            for(int J=0;J<3;++J){
                const auto Door=C+FVector((J-1)*Width*.32,-Depth*.5-3.,83.);
                Box(F::Coal,Door,{Width*.31,8,143});
                Box(F::BlueGlass,Door+FVector(0,-5,0),{Width*.287,3,133});
                for(int K=0;K<4;++K){
                    Box(F::Steel,Door+FVector(0,-7,-53.+K*30),{Width*.27,3,3});
                    for(int B=0;B<4;++B){
                        Box((B+K)%3==0?F::Rust:(B+K)%3==1?F::Cream:F::Jade,
                            Door+FVector((B-1.5)*Width*.061,-7.,-42.+K*30.),{Width*.046,2,16.});
                    }
                }
                Box(F::Steel,Door+FVector(Width*.109,-11,0),{3,6,26});
            }
            break;
        }
        }
    }
}

void AMotelRoom::BuildStationCranes(int I)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[I];const double X=R.Half.X,Y=R.Half.Y,Z=R.Height;
    const auto Up=FVector::UpVector;
    // Three rafts of staggered timber slats make a dark backdrop for the suspended paper.
    for(int J=-9;J<=9;++J){
        const double Position=J*X*.104;
        const double Dip=17.*FMath::Cos(J*.48);
        Box(F::Walnut,{Position,0,Z-29.+Dip},{X*.064,Y*1.91,26.});
        if(J%3==0)Box(F::Cream,{Position,0,Z-44.+Dip},{X*.043,Y*1.70,4.});
    }
    for(int S:{-1,1}){
        Pipe(F::Brass,{-X*.93,S*Y*.69,Z-71},{X*.93,S*Y*.69,Z-71},8);
        for(int J=-3;J<=3;++J){
            const auto Top=FVector(J*X*.253,S*Y*.69,Z-72.);
            const auto Lantern=Top-Up*(62.+19.*FMath::Cos(J*1.28+S));
            Pipe(F::Coal,Top,Lantern+Up*27.,2);
            Shape(Ball,J%3==0?F::Cream:F::Rust,Lantern,{41,41,58});
            for(int Rib:{-15,0,15})Shape(Round,J%3==0?F::Brass:F::Leather,Lantern+Up*Rib,{Rib?36.:42.,Rib?36.:42.,2.2});
            Shape(Round,F::Walnut,Lantern-Up*27.,{22,22,4});
        }
    }
    // Folded faces meet at a diamond keel, with a bent neck and sharply creased wings.
    // Batch all birds by paper finish; the sculpture has no gameplay collision.
    struct FPaper {TArray<FVector> Points,Normals;TArray<int32> Indices;};
    FPaper Paper[4];
    auto Bird=[&](FVector Center,double Span,FRotator Pose,int Color){
        const FQuat Q=Pose.Quaternion();
        auto Face=[&](int Stock,FVector A,FVector B,FVector C){
            auto& P=Paper[Stock];
            A=Center+Q.RotateVector(A*Span);B=Center+Q.RotateVector(B*Span);C=Center+Q.RotateVector(C*Span);
            const auto N=FVector::CrossProduct(B-A,C-A).GetSafeNormal();
            const int Base=P.Points.Num();
            P.Points.Append({A,B,C,A,B,C});
            P.Indices.Append({Base,Base+2,Base+1,Base+3,Base+4,Base+5});
            P.Normals.Append({N,N,N,-N,-N,-N});
        };
        const FVector Breast(.22,0,.03),Tail(-.24,0,.01),Crown(0,0,.14),Keel(0,0,-.14);
        for(int S:{-1,1}){
            const FVector Root(.015,S*.16,0),WingTip(-.16,S*1.0,.42),WingFold(.12,S*.57,.16);
            Face(Color,Crown,Breast,Root);Face(3,Root,Breast,Keel);Face(Color,Crown,Root,Tail);
            Face(3,Keel,Tail,Root);Face(Color,Tail,Root,WingTip);
            Face(Color,Root,WingFold,WingTip);Face(3,Root,Breast,WingFold);
            const FVector Neck(.48,S*.018,.43),Tip(.62,0,.32),TailTip(-.70,0,.32);
            Face(Color,Breast,Root,Neck);Face(Color,Neck,Breast,Tip);
            Face(3,Neck,Tip,FVector(.51,0,.40));
            Face(Color,Root,Tail,TailTip);
        }
        Pipe(F::Steel,Center+Q.RotateVector(Crown*Span),FVector(Center.X,Center.Y,Z-24.),1.5);
    };
    Bird({-X*.05,0,Z*.65},FMath::Min(270.,X*.32),FRotator(4,-48,-12),0);
    for(int J=0;J<7;++J){
        const double T=J/6.,Angle=-.18+T*PI*1.48;
        const double Height=Z*.63+67.*FMath::Sin(Angle);
        Bird({X*.53*FMath::Cos(Angle),Y*.45*FMath::Sin(Angle),Height},48.+(J%3)*12.,
            FRotator(1.+J*2.,35.+FMath::RadiansToDegrees(Angle),J%2?17.:-14.),J%3);
    }
    auto* Mesh=NewObject<UProceduralMeshComponent>(this);
    Mesh->SetupAttachment(RootComponent);Mesh->SetRelativeLocation(BuildingAt);
    Mesh->SetMobility(EComponentMobility::Static);Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Mesh->SetCanEverAffectNavigation(false);
    const FColor Stock[]={{229,213,160},{188,72,48},{232,227,206},{182,145,94}};
    for(int K=0;K<4;++K){
        const auto& P=Paper[K];
        Mesh->CreateMeshSection_LinearColor(K,P.Points,P.Indices,P.Normals,{},{},{},false);
        if(auto* Material=UMaterialInstanceDynamic::Create(Surface,this)){
            Material->SetVectorParameterValue(TEXT("Color"),FLinearColor(Stock[K]));
            Material->SetScalarParameterValue(TEXT("Roughness"),K==3?.42f:.72f);
            Mesh->SetMaterial(K,Material);
        }
    }
    AddInstanceComponent(Mesh);Mesh->RegisterComponent();
    Lamp({-X*.19,-Y*.32,Z*.62},{255,216,163},390,850);
    Lamp({X*.32,Y*.12,Z*.78},{211,230,243},240,790);
    const auto HallName=FVector(0,Y*.57,Z*.58);
    Box(F::Petrol,HallName,{434,12,70});
    Box(F::Brass,HallName-Up*35.,{435,15,4});
    Lettering(TEXT("TSURU   EXCHANGE"),HallName+FVector(0,-8.,0),-90,26.,{247,223,187},1.);
    for(int S:{-1,1})Pipe(F::Brass,HallName+FVector(S*189,0,35),{HallName.X+S*189,HallName.Y,Z-10},3);
}

void AMotelRoom::BuildStationSigns(int I)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[I];const auto Up=FVector::UpVector;
    const FColor Warm(253,238,200);const auto Color=MotelRail::Color(R.RailLine);
    const F LineColors[]={F::Teal,F::Rust,F::Maroon,F::BlueGlass,F::Brass};
    if(R.Slot.Y==0){
        BuildPlatformIdentity(I);
        // Broad illuminated advertisements and outlined route roundels across the train tracks.
        const double Back=-R.Half.Y-1267.;
        FerryPrint(TEXT("/Game/Motel/Atlas/T_KasumiRail"),{R.Half.X*.56,Back,224.},FVector::RightVector,278.,186.,false,1.12f);
        const auto Marker=FVector(-R.Half.X*.44,Back+4.,193.);
        Shape(Round,LineColors[R.RailLine%5],Marker,{125.,125.,7.},FRotator(0,0,90));
        Shape(Round,F::Cream,Marker+FVector(0,5.,0),{106.,106.,4.},FRotator(0,0,90));
        const auto Token=FString::Printf(TEXT("%c%02d"),MotelRail::Code(R.RailLine),MotelRail::StopNumber(R));
        Lettering(*Token,Marker+FVector(0,8.,0),90,34.,{34,47,51});
        Lettering(*FString::Printf(TEXT("B%d   /   %s LINE"),1+R.RailLevel,*FString(MotelRail::Name(R.RailLine)).ToUpper()),
            Marker+FVector(0,8.,-88),90,17.,Warm);
    }
    for(const auto& Link:Layout.Passages){
        const bool A=Link.A==I;
        if(!A && Link.B!=I)continue;
        const auto& Dest=Layout.Rooms[A?Link.B:Link.A];
        const bool Transfer=Dest.RailLevel!=R.RailLevel;
        if(!Transfer && (R.Slot.Y!=0 || Dest.Slot.Y==0))continue;
        // Overhead blades at real junctions point to the line and level the bank actually serves.
        const auto N=FMotelLayout::Normal(A?Link.SideA:Link.SideA^1);
        const auto Tangent=FVector::CrossProduct(Up,N),Front=-N;
        const auto Mouth=(A?Link.MouthA:Link.MouthB)-R.Center;
        const auto Board=Mouth-N*36.+Up*(Transfer?307.:335.);
        const double W=Transfer?328.:299.;
        Box(F::Coal,Board,{13.,W,72.},N.Rotation());
        Box(LineColors[Dest.RailLine%5],Board-Up*35.,{17.,W,7.},N.Rotation());
        const auto Title=Transfer?FString::Printf(TEXT("%s    B%d   /   %s LINE"),Dest.RailLevel>R.RailLevel?TEXT("DOWN"):TEXT("UP"),1+Dest.RailLevel,*FString(MotelRail::Name(Dest.RailLine)).ToUpper()):
            FString(MotelMarket::Title(Dest.District)).ToUpper();
        Lettering(*Title,Board+Front*9.+Up*8.,Front.Rotation().Yaw,17.,Warm);
        Lettering(Transfer?TEXT("STAIRS     /     ESCALATORS"):TEXT("STATION ARCADE"),
            Board+Front*9.-Up*18.,Front.Rotation().Yaw,10.5f,Transfer?MotelRail::Color(Dest.RailLine):Color);
        for(int S:{-1,1}){
            const auto At=Board+Tangent*(S*W*.39);
            Pipe(F::Steel,At+Up*36.,At+Up*(R.Height-Board.Z-13.),3);
        }
    }
}

void AMotelRoom::BuildPlatformIdentity(int I)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[I];
    const double X=R.Half.X,Y=R.Half.Y,Z=R.Height;
    const auto Up=FVector::UpVector;
    // Tactile guide from the longitudinal spine to this platform's real shopping access.
    const auto Mouth=Layout.Passages.FindByPredicate([&](const auto& E){
        return (E.A==I && E.SideA==3) || (E.B==I && (E.SideA^1)==3);
    });
    if(Mouth){
        const auto Gate=(Mouth->A==I?Mouth->MouthA:Mouth->MouthB)-R.Center;
        const double Walk=Y*.60;
        for(int Groove=-1;Groove<=1;++Groove){
            Box(F::Brass,{0,Walk+Groove*8.,1.2},{2*X,4.,1.5});
            Box(F::Brass,{Gate.X+Groove*8.,(Walk+Gate.Y)*.5,1.3},{4.,Gate.Y-Walk,1.5});
        }
        for(int A=-2;A<=2;++A)for(int B=-2;B<=2;++B)
            Shape(Round,F::Brass,{Gate.X+A*9.,Walk+B*9.,2.6},{5.,5.,1.});
    }
    if(R.RailLine%5==0){
        // A bent-laminate wave runs above the waiting benches on the Nami platform.
        for(int J=-13;J<=13;++J){
            const double T=J/13.,At=T*X*.91;
            const double Lift=41.*FMath::Cos(T*PI*1.55),Turn=12.*FMath::Sin(T*PI*1.55);
            const FVector Center(At,Y*.15,Z-123.+Lift);
            Box(F::Oak,Center,{X*.044,304.,16.},FRotator(Turn,0,4.));
            if(J%4==0)Pipe(F::Steel,Center,Center+Up*100.,4.);
        }
        for(int S:{-1,1})Box(F::Teal,{0,Y*.15+S*137.,Z-110.},{X*1.92,8.,10.});
    }else if(R.RailLine%5==1){
        // Riveted, branching portal trusses spread the column loads beneath the brick vault.
        for(int S:{-1,1}){
            const auto Head=FVector(S*X*.58,-Y*.13,Z*.60);
            for(int Arm:{-1,1}){
                const auto End=Head+FVector(Arm*X*.14,0,Z*.28);
                Pipe(F::Rust,Head,End,21.);
                Pipe(F::Steel,Head+Up*45.,End+Up*22.,7.);
                for(int Pin=0;Pin<6;++Pin)
                    Shape(Round,F::Brass,FMath::Lerp(Head,End,Pin/6.)+FVector(0,-11.,0),{8.,8.,4.},FRotator(0,0,90));
            }
            Box(F::Rust,Head+Up*17.,{85,83,63});
            Box(F::Steel,Head+Up*47.,{93,89,9});
        }
    }else if(R.RailLine%5==2){
        // The Kiku vault uses an open timber diamond lattice, visible end-on from the galleries.
        for(int J=-5;J<=5;++J)for(int S:{-1,1}){
            const auto A=FVector(J*X*.165,-Y*.49,Z-127.);
            const auto B=A+FVector(S*X*.16,Y*.72,39.);
            Pipe(F::Oak,A,B,12.);
            if(J%2==0)Shape(Round,F::Brass,A,{29.,29.,9.});
        }
    }else if(R.RailLine%5==3){
        // Suspended folded-steel baffles create a sawtooth profile above the Sora waiting area.
        for(int J=-6;J<=6;++J){
            const FVector A(J*X*.14,Y*.20,Z-122.);
            Box(F::Steel,A,{X*.070,430,15},FRotator(13.,0,-7.));
            Box(F::BlueGlass,A+FVector(X*.067,0,0),{X*.070,430,15},FRotator(-13.,0,-7.));
        }
    }else{
        // Long brass reflectors over the deep-line platforms gather the warm strip lighting.
        for(int J=-3;J<=3;++J){
            const double Offset=J*54.;
            const auto A=FVector(0,Y*.21+Offset,Z-131.+FMath::Abs(J)*11.);
            Box(F::Brass,A,{X*1.80,40.,9.},FRotator(0,0,J*7.));
            if(J==-1 || J==1)Box(F::Bulb,A-Up*8.,{X*1.72,5.,3.});
        }
    }
}

