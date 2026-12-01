#include "MotelRoom.h"
#include "MotelAtlas.h"
#include "MotelStation.h"
#include "MotelExpedition.h"


void AMotelRoom::BuildAtlasRoom(int I)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[I];const int T=MotelAtlas::Theme(R);
    const bool Hotel=T==MotelAtlas::Hotel,Tower=T==MotelAtlas::Tower,Rail=T==MotelAtlas::Rail;
    const auto H=R.Half;const double Z=R.Height;
    const bool Roof=Tower && R.District==18;
    const F Wall=Hotel?F::Cream:Tower?F::Steel:F::Tile;
    const F Accent=Hotel?F::Brass:Tower?F::Petrol:R.MallZone%3==0?F::Maroon:R.MallZone%3==1?F::Teal:F::Jade;
    const FColor Light=Hotel?FColor(255,209,150):Tower?FColor(213,232,255):FColor(233,240,218);
    const FVector Up=FVector::UpVector;
    Box(Hotel?F::Maroon:Tower?F::Dust:F::TileAlt,{0,0,-11},{2*H.X+2,2*H.Y+2,22},{},true);
    if(!Roof)Box(Hotel?F::Plaster:F::Coal,{0,0,Z+10},{2*H.X+14,2*H.Y+14,20},{},true);
    if(Hotel){
        for(int S:{-1,1})for(double Offset:{0.,12.}){
            Box(F::Tobacco,{0,S*(H.Y-95.-Offset),.6},{2*H.X-160,4,1});
            Box(F::Tobacco,{S*(H.X-95.-Offset),0,.6},{4,2*H.Y-160,1});
        }
        for(int X=-2;X<=2;++X)for(int Y=-2;Y<=2;++Y){
            const FVector C(X*H.X*.35,Y*H.Y*.35,1.);
            for(int S:{-1,1})for(int K:{-1,1})Box(F::Leather,C+FVector(11.*S,11.*K,0),{32,3,1},FRotator(0,-45.*S*K,0));
        }
        if(R.District==2 || R.District==10 || R.District==18 || R.District==20){
            const bool Chapel=R.District==10 || R.District==18;
            for(int Bay:{-1,0,1}){
                const double X=Bay*H.X*.62;
                for(int S:{-1,1}){
                    const double Y=S*H.Y*.71;
                    Shape(Round,F::Walnut,{X,Y,Z*.23},{38,38,Z*.46});
                    Shape(Round,F::Brass,{X,Y,21},{65,65,42});
                    const FVector Foot(X,Y,Z*.45),Crown(X,0,Z-36.);
                    FVector Last=Foot;
                    for(int Arc=1;Arc<=9;++Arc){const double A=Arc*PI/18.;
                        const FVector Next(X,Y*FMath::Cos(A),FMath::Lerp(Foot.Z,Crown.Z,FMath::Sin(A)));
                        Pipe(Chapel?F::Oak:F::Brass,Last,Next,Chapel?12.:7.);Last=Next;}
                }
                if(Chapel)for(int Star=0;Star<10;++Star){
                    const double Y=FMath::Sin(Star*19.7+Bay)*H.Y*.73;
                    Shape(Ball,F::Bulb,{X+FMath::Cos(Star*9.)*115.,Y,Z-10.-(Star%3)*5.},{3,3,3});}
            }
        }
    }else if(Rail){
        const bool Platform=R.District==0 || R.District==9 || R.District==14 || R.District==16 || R.District>=18;
        for(int S:{-1,1}){
            const double LineY=S*H.Y*(Platform?.67:.76);
            Box(F::Brass,{0,LineY,1.},{2*H.X-75,26,1.5});
            for(double X=-H.X+64;X<H.X-35;X+=38.)Box(F::Tobacco,{X,LineY,2.1},{6,16,1});
            if(Platform){
                const double BedY=S*H.Y*.83;
                Box(F::Coal,{0,BedY,1.2},{2*H.X-85,H.Y*.23,2});
                for(double X=-H.X+72;X<H.X-52;X+=61.)Box(F::DarkWood,{X,BedY,4},{15,H.Y*.21,4});
                for(int RailSide:{-1,1})Box(F::Steel,{0,BedY+RailSide*H.Y*.073,8},{2*H.X-90,7,7});
            }
        }
        for(int Bay:{-1,0,1}){
            const double X=Bay*H.X*.69;
            Box(F::Steel,{X,0,Z-27.},{16,2*H.Y-15,38});
            if(Platform)for(int S:{-1,1}){
                Pipe(F::Steel,{X,S*H.Y*.62,Z-35},{X,S*H.Y*.76,Z-90},8);
                Box(F::Coal,{X,S*H.Y*.56,Z-76},{12,125,34});
                Box(Accent,{X+8,S*H.Y*.56,Z-87},{3,119,6});
            }
        }
        if(Platform || R.District==1 || R.District==2){
            const auto Sign=FVector(-H.X*.26,H.Y*.24,Z-86.);
            Box(F::Cream,Sign,{227,11,52});Box(Accent,Sign-Up*19.,{227,14,9});
            for(int S:{-1,1}){Pipe(F::Steel,Sign+FVector(S*88,0,25),Sign+FVector(S*88,0,84),3);
                Lettering(*MotelAtlas::StationName(R.MallZone),Sign+FVector(0,S*8.,5),S>0?90.:-90.,15,{35,53,55});}
        }
    }else if(Roof){
        for(int S:{-1,1})Box(F::Cream,{0,S*77.,.8},{232,24,1.5});
        Box(F::Cream,{0,0,.8},{25,156,1.5});
    }
    for(int Side=0;Side<4;++Side){
        const auto N=FMotelLayout::Normal(Side),A=FMotelLayout::Tangent(Side);
        const double Along=Side<2?H.Y:H.X,Depth=Side<2?H.X:H.Y;const auto Rot=N.Rotation();
        TArray<FVector2D> Cuts;bool Outer=true;
        for(const auto& E:Layout.Passages){
            const bool AtA=E.A==I && E.SideA==Side,AtB=E.B==I && (E.SideA^1)==Side;
            if(!AtA && !AtB)continue;
            const double Lane=((AtA?E.MouthA:E.MouthB)-R.Center).Dot(A);
            Cuts.Add({Lane-E.HalfWidth,Lane+E.HalfWidth});Outer=false;
            const int Dest=AtA?E.B:E.A;
            Lettering(*MotelAtlas::Address(Layout.Rooms[Dest]),N*(Depth-14.)+A*Lane+Up*251.,(-N).Rotation().Yaw,14,Light);
        }
        for(const auto& E:Layout.Entrances)if(E.Room==I && E.Side==Side)Cuts.Add({E.Offset-60.,E.Offset+60.});
        Cuts.Sort([](const FVector2D& L,const FVector2D& Rhs){return L.X<Rhs.X;});
        auto Span=[&](double Begin,double End,bool Header){
            if(End-Begin<1.)return;
            const double Width=End-Begin;const auto P=N*Depth+A*((Begin+End)*.5);
            if(Header){if(!Roof)Box(Wall,P+Up*((Z+231.)*.5),{17,Width,Z-231.},Rot,true);return;}
            if(Tower && Outer && Width>165.){
                Box(F::Steel,P+Up*51.,{25,Width,102},Rot,true);
                if(!Roof){
                    auto* Glass=NewObject<UBoxComponent>(this);Glass->SetupAttachment(RootComponent);
                    Glass->SetRelativeLocationAndRotation(BuildingAt+P+Up*(Z*.5),Rot);Glass->SetBoxExtent({7.,Width*.5,Z*.5});
                    Glass->SetCollisionProfileName(TEXT("BlockAll"));Glass->SetCanEverAffectNavigation(false);AddInstanceComponent(Glass);Glass->RegisterComponent();
                    Box(F::Steel,P+Up*(Z-20.),{20,Width,40},Rot);
                    for(double Y=-Width*.5+14;Y<Width*.5;Y+=135.)Box(F::Coal,P+A*Y+Up*(Z*.5),{19,9,Z},Rot);
                }
                Box(F::Brass,P-N*12.+Up*102.,{9,Width,4},Rot);return;
            }
            Box(Wall,P+Up*(Z*.5),{17,Width,Z},Rot,true);
            Box(Hotel?F::DarkWood:Accent,P-N*10.+Up*(Hotel?43.:129.),{8,Width,Hotel?86.:26.},Rot);
            if(Hotel)for(double Y=-Width*.5+22.;Y<Width*.5-5;Y+=74.)Box(F::Walnut,P-N*15.+A*Y+Up*44.,{4,4,72},Rot);
            Box(Accent,P-N*14.+Up*(Hotel?89.:145.),{6,Width,4},Rot);
            if(Width>340. && (Side+I)%3==0){
                const TCHAR* Plate=Hotel?TEXT("/Game/Motel/Atlas/T_GuestPrint"):Tower?TEXT("/Game/Motel/Atlas/T_TowerPrint"):TEXT("/Game/Motel/Atlas/T_LinePrint");
                FerryPrint(Plate,P-N*17.+Up*198.,-N,164.,79.,false,1.6f);
            }
        };
        double Edge=-Along;
        for(auto Cut:Cuts){Cut.X=FMath::Clamp(Cut.X,-Along,Along);Cut.Y=FMath::Clamp(Cut.Y,-Along,Along);
            Span(Edge,Cut.X,false);Span(FMath::Max(Edge,Cut.X),Cut.Y,true);Edge=FMath::Max(Edge,Cut.Y);}
        Span(Edge,Along,false);
    }
    const auto& Plan=Interiors[I];
    for(const auto& Deck:Plan.Platforms){
        const double Height=Deck.Max.Z-R.Center.Z;const FVector Size=Deck.Max-Deck.Min;
        const auto C=(Deck.Min+Deck.Max)*.5-R.Center;
        Box(Hotel?F::DarkWood:F::Steel,C-Up*(Height*.5),{Size.X,Size.Y,Height},{},true);
        Box(Hotel?F::Oak:Rail?F::TileAlt:F::Coal,C-Up*2.,{Size.X+1.,Size.Y+1.,4.},{},true);
    }
    for(const auto& Stair:Plan.Stairs){
        const auto A=Stair.Foot-R.Center,B=Stair.Top-R.Center,D=B-A;
        const auto Mid=(A+B)*.5;const double W=Stair.Width;
        Box(Hotel?F::Oak:Rail?F::TileAlt:F::Steel,Mid-Up*(5.*D.Size()/D.Size2D()),{D.Size()+2.,W,10},D.Rotation(),true);
        for(int I=0;I<9;++I)Box(Accent,A+D*((I+.5)/9.),{3,W-4,2},D.Rotation());
    }
    for(const auto& G:Plan.GuardEdges){
        const auto A=G.A-R.Center,B=G.B-R.Center;const int Piers=FMath::Max(1,FMath::CeilToInt(FVector::Dist2D(A,B)/108.));
        for(int K=0;K<=Piers;++K){const auto P=FMath::Lerp(A,B,double(K)/Piers);Pipe(Hotel?F::Brass:F::Steel,P,P+Up*81.,6);}
        Pipe(Hotel?F::Brass:F::Steel,A+Up*80.,B+Up*80.,8);
        Pipe(Hotel?F::DarkWood:F::Steel,A+Up*46.,B+Up*46.,4);
    }
    for(const auto& Screen:Plan.Walls){
        const auto Mid=(Screen.A+Screen.B)*.5-R.Center;const double W=FVector::Dist2D(Screen.A,Screen.B),High=Screen.Height;
        Box(Hotel?F::Plaster:Tower?F::BlueGlass:F::Cream,Mid+Up*(High*.5),{W,14,High},{},true);
        Box(Hotel?F::Walnut:Accent,Mid+Up*39.,{W+1.,17,78});
        Box(Accent,Mid+Up*81.,{W,20,5});Box(Hotel?F::Walnut:F::Steel,Mid+Up*(High-4.),{W+4.,20,8});
        for(double X=-W*.5+3;X<W*.5;X+=Tower?82.:138.)Box(Hotel?F::Oak:F::Steel,Mid+FVector(X,0,High*.5),{4,19,High});
        if(Rail && W>210.)for(int K=0;K<6;++K){
            const auto Curtain=Mid+FVector(-W*.37+W*.14*K,0,High-29.);
            Box(K%3?F::Maroon:F::Cream,Curtain,{W*.12,22,43});}
        if(Hotel && W>230.)FerryPrint(TEXT("/Game/Motel/Atlas/T_GuestPrint"),Mid+FVector(0,-13,153),-FVector::RightVector,74,42,true,1.f);
    }
    for(const auto& Fixture:Plan.Fixtures){
        const FVector C=Fixture.Center-R.Center;const double W=Fixture.Half.X*2,D=Fixture.Half.Y*2;
        auto Part=[&](F Finish,double X,double Y,double Height,double SX,double SY,double SZ,bool Solid=false){
            Box(Finish,C+FVector(X,Y,Height),{SX,SY,SZ},{},Solid);};
        auto Disc=[&](F Finish,double X,double Y,double Height,double SX,double SY,double SZ){
            Shape(Round,Finish,C+FVector(X,Y,Height),{SX,SY,SZ});};
        const int Model=Fixture.Model;
        if(Hotel && (Model==1 || Model==7) || Tower && Model==5){
            if(Model==7){for(int S:{-1,1}){Part(F::White,W*.23*S,0,54,W*.47,D,108,true);
                Shape(Round,F::Coal,C+FVector(W*.23*S,-D*.51,52),{64,64,4},FRotator(0,0,90));}continue;}
            Part(F::Walnut,0,0,21,W,D,42,true);Part(F::Cream,0,0,48,W*.95,D*.94,20);
            Part(Hotel?F::Maroon:F::Teal,-W*.13,0,59,W*.58,D*.93,5);
            Part(F::White,W*.32,0,62,W*.21,D*.78,12);Part(F::DarkWood,W*.48,0,53,8,D,98);continue;
        }
        if(Hotel && Model==2 || Tower && Model==7){
            for(int S:{-1,1}){
                Disc(F::Steel,W*.33*S,0,12,47,47,24);Disc(Hotel?F::Cream:F::Steel,W*.33*S,0,Z*.45,29,29,Z*.88);
                Disc(Accent,W*.33*S,0,Z*.89,46,46,13);
            }
            Part(Accent,0,0,Z*.90,W,D*.30,22);
            if(Hotel){Pipe(F::Brass,C+Up*(Z*.9),C+Up*(Z*.68),4);for(int K=0;K<6;++K){
                const double B=K*PI/3.;const auto Tip=C+FVector(50.*FMath::Cos(B),50.*FMath::Sin(B),Z*.67);
                Pipe(F::Brass,C+Up*(Z*.63),Tip,4);Shape(Ball,F::Cream,Tip+Up*7.,{12,12,19});}}
            continue;
        }
        if(Hotel && (Model==3 || Model==4) || Tower && Model==6){
            Part(Hotel?F::Walnut:F::Steel,0,0,18,W,D,36,true);
            if(Hotel && Model==4){
                Part(F::Brass,0,0,112,W*.83,12,172);Part(F::BlueGlass,0,-8,113,W*.75,5,159);
                Part(F::BlueGlass,0,8,113,W*.75,5,159);
                for(int K=-2;K<=2;++K)Part(F::Steel,K*W*.13,-11,111,2,2,142);
            }else{Part(F::BlueGlass,0,0,37,W*.91,D*.84,3);Disc(F::Cream,0,0,59,22,22,45);Disc(F::Tile,0,0,82,67,67,7);}
            continue;
        }
        if(Hotel && Model==6 || Tower && Model==2 || Rail && (Model==4 || Model==5)){
            Part(Hotel?F::DarkWood:F::Coal,0,0,92,W,D,184,true);
            for(int Side:{-1,1})for(int Row=0;Row<4;++Row){
                const double Y=Side*(D*.5+1.5),Zs=27.+Row*41;
                Part(Accent,0,Y,Zs-16,W*.97,3,4);
                for(int K=0;K<9;++K){const double X=W*(-.43+K*.107);
                    Part(Hotel?(K%3==0?F::Maroon:K%3==1?F::Leather:F::Jade):F::Steel,X,Y,Zs,W*.085,5,27+(K%3)*2.);
                    if(!Hotel)Part(K%3?F::Teal:F::Brass,X,Y+Side*4.,Zs+6,5,2,3);}
            }continue;
        }
        if(Tower && Model==3 || Rail && Model==6){
            Part(F::Steel,0,0,54,W,D,108,true);Part(Accent,0,0,112,W*.95,D*.93,8);
            if(Tower){for(int S:{-1,1}){Disc(F::Coal,W*.25*S,0,119,D*.64,D*.64,6);
                for(int K=0;K<5;++K)Box(F::Steel,C+FVector(W*.25*S,0,124),{D*.57,5,3},FRotator(0,K*36.,0));}}
            else for(int S:{-1,1}){Part(F::Tile,W*.47*S,0,157,9,D,92);Part(F::BlueGlass,W*.47*S,-D*.25,160,12,D*.33,49);}
            continue;
        }
        if(Rail && (Model==1 || Model==2 || Model==7)){
            for(int S:{-1,1}){Part(Accent,W*.25*S,0,51,W*.44,D,102,true);Part(F::Steel,W*.25*S,0,105,W*.45,D,7);
                Part(F::Coal,W*.25*S,-D*.26,113,W*.29,D*.23,10);Part(F::Teal,W*.25*S,-D*.26,119,W*.20,D*.16,2);
                if(Model!=1){Part(F::Coal,W*.25*S,D*.24,139,W*.38,15,66);Part(F::BlueGlass,W*.25*S,D*.23-8,145,W*.29,3,37);}}
            continue;
        }
        const bool Table=(Hotel && Model==5)||(Tower && (Model==1 || Model==4))||(Rail && Model==3);
        const bool Bench=Rail && Model==0;const double Height=Bench?43.:Table?78.:103.;
        for(int S:{-1,1})for(int K:{-1,1})Part(F::Steel,W*.38*S,D*.33*K,Height*.5,9,9,Height);
        if(!Table && !Bench)Part(Hotel?F::Walnut:F::Petrol,0,0,Height*.5,W*.94,D*.89,Height,true);
        Part(Hotel?F::Oak:Bench?F::Petrol:F::TileAlt,0,0,Height,W,D,9,true);
        if(Bench){Part(F::Steel,0,D*.38,69,W,8,53);for(int S:{-1,1})Part(F::Coal,W*.3*S,0,55,6,D,7);}
        else if(Tower && Model==1){for(int S:{-1,1}){Part(F::Coal,W*.24*S,0,97,6,6,32);
            Part(F::Coal,W*.24*S,0,118,W*.37,5,34);Part(F::BlueGlass,W*.24*S,-3,118,W*.33,2,29);
            const double X=W*.24*S,Y=-D*.52-13.;
            Disc(F::Steel,X,Y,24,6,6,44);Part(F::Coal,X,Y,5,47,6,5);Part(F::Coal,X,Y,5,6,47,5);
            Part(F::Petrol,X,Y,47,44,44,8);Part(F::Petrol,X,Y-19.,66,43,7,38);
            Part(F::Coal,X,-D*.28,86,W*.18,13,3);}}
        else if(Table){for(int K:{-1,1}){Disc(F::White,K*W*.27,0,Height+6,22,22,2);Disc(F::Cream,K*W*.27+16,8,Height+10,8,8,10);}}
        else{Part(F::Leather,-W*.23,0,Height+7,45,32,5);Disc(F::Brass,W*.19,0,Height+11,16,16,14);}
    }
    for(int S:{-1,1}){
        const FVector L(S*H.X*.45,-S*H.Y*.32,Z-14.);
        if(!Roof){Box(F::Coal,L,{142,20,9});Box(F::Bulb,L-Up*6.,{128,12,3});}
        Lamp(L-Up*48.,Light,Hotel?148.f:Rail?173.f:122.f,FMath::Max(H.X,H.Y)*1.60);
    }
}
void AMotelRoom::BuildAtlasPassage(const FMotelLayout::FPassage& E)
{
    using F=EFinish;
    for(int K=1;K<E.Path.Num();++K){
        const auto A=E.Path[K-1],B=E.Path[K],D=B-A;const double Flat=D.Size2D();
        if(Flat<1.)continue;
        const auto Mid=(A+B)*.5,Side=D.GetSafeNormal2D().RotateAngleAxis(90.,FVector::UpVector);
        const double W=E.HalfWidth,Thick=16.;const FRotator Rot=D.Rotation();
        Box(F::TileAlt,Mid-FVector(0,0,Thick*.5*D.Size()/Flat),{D.Size()+2.,2*W+4.,Thick},Rot,true);
        for(int S:{-1,1}){
            Box(F::Steel,Mid+Side*((W+8.)*S)+FVector(0,0,80.),{D.Size()+2.,14,176},Rot,true);
            Pipe(F::Brass,A+Side*(S*W)+FVector(0,0,114),B+Side*(S*W)+FVector(0,0,114),5);}
        if(FMath::Abs(D.Z)>16.){
            const int Count=FMath::CeilToInt(FMath::Abs(D.Z)/13.);
            for(int J=0;J<Count;++J){const auto Foot=A+D*((J+.5)/Count);
                Box(F::Cream,Foot+FVector(0,0,1.3),{4,2*W-4,2},Rot);}
            Lamp(Mid+FVector(0,0,250),{228,221,199},105,710);
        }
    }
}
void AMotelRoom::BuildAtlasExterior()
{
    if(MotelAtlas::Theme(Layout.Rooms[0])!=MotelAtlas::Tower){
        auto* Exposure=NewObject<UPostProcessComponent>(this);
        Exposure->SetupAttachment(RootComponent);Exposure->bUnbound=true;Exposure->Priority=6;
        auto& Grade=Exposure->Settings;
        Grade.bOverride_AutoExposureMinBrightness=Grade.bOverride_AutoExposureMaxBrightness=true;
        Grade.AutoExposureMinBrightness=Grade.AutoExposureMaxBrightness=3.1f;
        Grade.bOverride_BloomIntensity=true;Grade.BloomIntensity=.13f;
        AddInstanceComponent(Exposure);Exposure->RegisterComponent();return;
    }
    BuildDaylight(false);BuildDestinationSky();
    FRandomStream Sky(uint32(LayoutSeed)^0x9e102u);
    const double Top=Layout.Rooms.Last().Center.Z;
    for(int I=0;I<65;++I){
        const double Angle=I*2.39996,Radius=Sky.FRandRange(9700,23400),W=Sky.FRandRange(650,1800),D=Sky.FRandRange(720,1920);
        const double Roof=Sky.FRandRange(-900.,FMath::Max(2800.,Top+1900.));
        const FVector C(4300.+Radius*FMath::Cos(Angle),Radius*FMath::Sin(Angle),Roof);
        Box(I%3?EFinish::Petrol:EFinish::Steel,C-FVector(0,0,5400),{W,D,10800});Box(EFinish::Coal,C,{W+18,D+18,44});
        for(int Row=0;Row<15;++Row)for(int Axis:{0,1}){
            const FVector P=Axis?FVector(0,-FMath::Sign(C.Y)*D*.503,0):FVector(-FMath::Sign(C.X-4300.)*W*.503,0,0);
            Box((Row+I)%4?EFinish::BlueGlass:EFinish::Cream,C+P-FVector(0,0,150.+Row*286),
                Axis?FVector(W*.83,9,64):FVector(9,D*.86,64));
        }
    }
}
