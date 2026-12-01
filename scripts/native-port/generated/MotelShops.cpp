#include "MotelRoom.h"
#include "MotelRetailWindows.h"

void AMotelRoom::BuildMallShop(const FMotelInterior::FShop& S)
{
    using F=EFinish;
    using Shop=FMotelInterior::FShop;
    using Solid=Shop::FSolid;
    using Trade=Shop::ETrade;
    BuildingAt=FVector::ZeroVector;
    const FRotator Rot=S.Along.Rotation();
    const auto Block=[&](F Mat,double X,double Y,double Z,double W,double D,double H,bool Collides=false){
        Box(Mat,S.At(X,Y,Z),{W,D,H},Rot,Collides);
    };
    const auto Disc=[&](F Mat,double X,double Y,double Z,double W,double D,double H){
        Shape(Round,Mat,S.At(X,Y,Z),{W,D,H},Rot);
    };
    const auto Rod=[&](F Mat,FVector A,FVector B,double Width){
        Pipe(Mat,S.At(A.X,A.Y,A.Z),S.At(B.X,B.Y,B.Z),Width);
    };
    const int Type=int(S.Trade);
    const F Accents[]={F::Maroon,F::Petrol,F::Jade,F::Teal};
    const F Accent=Accents[Type];
    const F Goods[]={F::Rust,F::Jade,F::Cream,F::Tobacco,F::Maroon,F::BlueGlass,F::Brass};
    const FColor Ivory(248,233,202);
    MotelRetail::FWindows SleeveArt;
    const TCHAR* Names[][3]={{TEXT("SUNDIAL RECORDS"),TEXT("SIDE B"),TEXT("PALOMAR SOUND")},
        {TEXT("MARGIN & SPINE"),TEXT("AFTERWORD BOOKS"),TEXT("PAPER TRAIL")},
        {TEXT("THE FERNERY"),TEXT("PALM NURSERY"),TEXT("STEM HOUSE")},
        {TEXT("RIPCURRENT SURF"),TEXT("REEF SUPPLY"),TEXT("SOUTH SWELL")}};
    const TCHAR* Lines[]={TEXT("VINYL   /   LISTENING BAR"),TEXT("BOOKS   /   PRINT EDITIONS"),
        TEXT("PLANTS   /   CUT FLOWERS"),TEXT("BOARDS   /   COASTAL GOODS")};
    const auto Label=[&](const TCHAR* Words,double X,double Y,double Z,FVector Normal,double Size,FColor Ink){
        Lettering(Words,S.At(X,Y,Z),Normal.Rotation().Yaw,Size,Ink,.3f);
    };
    auto* Panes=NewObject<UInstancedStaticMeshComponent>(this);
    Panes->SetupAttachment(RootComponent);Panes->SetMobility(EComponentMobility::Static);
    Panes->SetStaticMesh(Cube);
    Panes->SetMaterial(0,LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Motel/Mall/ClearShopGlass.ClearShopGlass")));
    Panes->SetCastShadow(false);Panes->SetCollisionProfileName(TEXT("BlockAll"));
    Panes->SetCanEverAffectNavigation(false);Panes->SetGenerateOverlapEvents(false);
    AddInstanceComponent(Panes);Panes->RegisterComponent();
    const F Floor=S.Trade==Trade::Books || S.Trade==Trade::Records?F::Oak:F::Cream;
    Block(Floor,0,0,1.4,2*S.W,2*S.D,2.);
    for(double X=-S.W+45.;X<S.W;X+=49.)Block(F::TileAlt,X,0,2.55,.7,2*S.D,.2);
    Block(Accent,S.FrontDoor(),S.D-27.,2.85,148.,48.,.6);
    for(int J=0;J<5;++J)Block(F::Brass,S.FrontDoor(),S.D-46.+J*9.,3.24,121.,1.3,.2);

    // Merchandise and openings share physical dimensions with the pursuit graph.
    // A continuous center aisle passes through both side exits. The display table
    // forms a second loop between the front window and the merchandise wall.
    for(const auto& Piece:S.Solids())
    {
        const double X=Piece.Center.X,Y=Piece.Center.Y,W=Piece.Size.X,D=Piece.Size.Y;
        if(Piece.Kind==Solid::BackWall){
            Block(S.Trade==Trade::Records?F::Walnut:F::Cream,X,Y,133.,W,D,266.,true);
            Block(Accent,X,Y+9.,220.,W-8.,5.,37.);
            Label(Lines[Type],0,Y+12.,220.,S.Front,15.,Ivory);
        }else if(Piece.Kind==Solid::Stock){
            const int Bays=FMath::Max(3,FMath::FloorToInt(W/148.));
            const double Bay=W/Bays;
            Block(F::Walnut,X,Y,20.,W,D,40.,true);
            for(int I=0;I<=Bays;++I)Block(F::Oak,-W*.5+I*Bay,Y-3.,103.,4.,D-1.,171.);
            const auto Plant=[&](double PX,double PY,double Z,int Seed,double Scale){
                Disc(Seed%2?F::Rust:F::Cream,PX,PY,Z+6*Scale,18*Scale,18*Scale,12*Scale);
                Disc(F::Tobacco,PX,PY,Z+13.*Scale,17*Scale,17*Scale,2*Scale);
                for(int Leaf=0;Leaf<6;++Leaf){
                    const double A=(Seed*17+Leaf*60.)*PI/180.;
                    const FVector Stem(PX,PY,Z+12*Scale);
                    const FVector Tip=Stem+FVector(FMath::Cos(A)*11.,FMath::Sin(A)*11.,20.+(Leaf%3)*4.)*Scale;
                    const FVector Direction=S.At(Tip.X,Tip.Y,Tip.Z)-S.At(Stem.X,Stem.Y,Stem.Z);
                    Shape(Ball,Leaf%3?F::Jade:F::Petrol,S.At((Stem.X+Tip.X)*.5,(Stem.Y+Tip.Y)*.5,(Stem.Z+Tip.Z)*.5),
                        {6.5*Scale,3.7*Scale,Direction.Size()+2.},FRotationMatrix::MakeFromZ(Direction).Rotator());
                }
            };
            for(int I=0;I<Bays;++I){
                const double Mid=-W*.5+(I+.5)*Bay;
                if(S.Trade==Trade::Surf){
                    const double H=128.+I%3*16.;
                    const auto Place=S.At(Mid,Y+6.,49.+H*.5);
                    Shape(Ball,Goods[(I+2)%7],Place,{Bay*.32,12.,H},Rot);
                    Block(F::Cream,Mid,Y+12.5,54.+H*.47,3.,1.5,H*.82);
                    for(int Band=0;Band<2;++Band)Block(Accent,Mid,Y+12.,60.+H*.31+Band*6.,Bay*.27,1.6,3.);
                    Rod(F::Brass,{Mid-Bay*.18,Y+14.,62.},{Mid+Bay*.18,Y+14.,62.},4.);
                    continue;
                }
                for(int Row=0;Row<3;++Row){
                    const double Z=44.+Row*49.;
                    Block(F::Oak,Mid,Y,Z,Bay-2.,D,4.);
                    if(S.Trade==Trade::Books){
                        double BX=Mid-Bay*.45;
                        for(int J=0;J<14;++J){
                            const double BW=3.+(I*3+J*7+Row)%7,BH=23.+(J*13+I*7+Row*3)%17;
                            if(BX+BW>Mid+Bay*.43)break;
                            const F Cover=Goods[(I+J*3+Row)%7];
                            Block(Cover,BX+BW*.5,Y+8.,Z+2.+BH*.5,BW,19.+J%5,BH);
                            Block(F::Brass,BX+BW*.5,Y+18.1+double(J%5)*.5,Z+BH*.74,BW*.76,1.4,1.6);
                            BX+=BW+1.2;
                        }
                    }else if(S.Trade==Trade::Botanicals){
                        for(int J=-1;J<=1;++J)Plant(Mid+J*(Bay*.30),Y+3.,Z+2.,I*5+J+Row+2,.84+.12*((I+J+Row+2)%3));
                    }else{
                        for(int J=-1;J<=1;++J){
                            const double BX=Mid+J*Bay*.30;
                            Block(Goods[(I+J+Row+7)%7],BX,Y+8.,Z+18.,31.,3.,31.);
                            const int SKU=(Row*3+I*5+J+1+S.Address)%8;
                            SleeveArt.Display(SKU,S.At(BX,Y+9.8,Z+18.)-S.Center,S.Front,30.7,30.7);
                            if((Row+I+J)%4==0)
                                Shape(Round,F::Coal,S.At(BX+6.,Y+7.1,Z+20.),
                                    {29.,29.,1.},FRotationMatrix::MakeFromZ(S.Front).Rotator());
                        }
                    }
                }
            }
        }else if(Piece.Kind==Solid::Table){
            for(int Hand:{-1,1})Block(F::Walnut,X+Hand*(W*.5-13.),Y,41.,11.,D-7.,78.,true);
            Block(F::Walnut,X,Y,17.,W-16.,D-15.,5.);
            Block(F::Oak,X,Y,83.,W,D,7.,true);
            if(S.Trade==Trade::Records){
                for(int I=0;I<3;++I){
                    const double U=X+W*(I-1)*.308;
                    Block(F::Coal,U,Y,89.,W*.27,D-10.,6.);
                    Disc(F::Steel,U-5,Y,93.,38.,38.,3.);
                    Disc(F::Coal,U-5,Y,95.,34.,34.,2.);
                    Disc(F::Rust,U-5,Y,96.5,11.,11.,1.);
                    Rod(F::Brass,{U+25.,Y-14.,95.},{U+6.,Y+8.,98.},2.);
                }
            }else if(S.Trade==Trade::Books){
                for(int J=0;J<6;++J)for(int I=0;I<3+J%2;++I){
                    const double U=X+W*((J+.5)/6.-.5);
                    Block(Goods[(J+I)%7],U,Y,88.+3.6*I,24.,32.,3.7);
                    Block(F::Cream,U,Y+16.2,88.+3.6*I,21.,.8,1.7);
                }
            }else if(S.Trade==Trade::Botanicals){
                for(int J=0;J<7;++J){
                    const double U=X+W*((J+.5)/7.-.5);
                    Disc(F::Steel,U,Y,101.,16.,16.,29.);
                    for(int I=0;I<3;++I){
                        const double TX=U+(I-1)*6.,TY=Y+FMath::Sin(double(J+I))*5.;
                        Rod(F::Jade,{U,Y,112.},{TX,TY,137.+I*3.},1.9);
                        Shape(Ball,Goods[(J/2+1)%7],S.At(TX,TY,139.+I*3.),{10.,10.,6.},Rot);
                    }
                }
            }else{
                for(int J=0;J<5;++J)for(int I=0;I<3;++I)
                    Block(Goods[(J+4)%7],X+W*((J+.5)/5.-.5),Y,89.+I*4.,38.,27.,4.);
            }
        }else{
            const bool Face=Piece.Kind==Solid::FrontCase;
            const double Length=Face?W:D;
            Block(Accent,X,Y,25.,W,D,50.,true);
            Block(F::Brass,X,Y,51.5,W+1.,D+1.,3.);
            const int Panels=FMath::Max(1,FMath::RoundToInt(Length/125.));
            for(int I=0;I<=Panels;++I){
                const double Shift=(I/double(Panels)-.5)*(Length-4.);
                Block(F::Petrol,X+(Face?Shift:0.),Y+(Face?0.:Shift),132.,Face?4.:10.,Face?10.:4.,162.);
            }
            Block(F::Brass,X,Y,190.,W,D,3.);
            Block(F::Petrol,X,Y,214.,W,D,7.);
            // The floor-to-transom glass is clear; only its channel and mullions are opaque.
            Panes->AddInstance(FTransform(Rot,S.At(X,Y,133.),FVector(Face?W:1.4,Face?1.4:D,162.)/100.));
        }
    }
    // A timber clerestory admits daylight to the middle of the shop.
    const double RoofDepth=(S.D*2.-64.)*.5;
    for(int Hand:{-1,1}){
        Block(F::Walnut,0,Hand*(32.+RoofDepth*.5),267.,2*S.W+32.,RoofDepth+14.,12.);
        Block(F::Cream,0,Hand*(32.+RoofDepth*.5),260.,2*S.W+26.,RoofDepth+11.,2.);
        Block(F::Brass,0,Hand*33.,271.,2*S.W+26.,5.,14.);
        Block(Accent,Hand*S.W,0,239.,16.,2*S.D+20.,46.);
        Block(F::Oak,Hand*S.W,0,215.,18.,2*S.D+20.,4.);
        Block(Accent,0,Hand*S.D,239.,2*S.W+18.,16.,46.);
        Block(F::Brass,0,Hand*(S.D+8.),217.,2*S.W+15.,4.,3.);
        if(S.BackWall==INDEX_NONE || Hand>0)
            Label(Names[Type][S.Address],0,Hand*(S.D+9.),241.,S.Front*Hand,29.,Ivory);
        Label(TEXT("ARCADE"),Hand*(S.W-10.),0,235.,S.Along*(-Hand),15.,Ivory);
    }
    for(double X=-S.W+37.;X<=S.W-15.;X+=87.)Block(F::Oak,X,0,269.,6.,79.,8.);
    for(int K:{-1,0,1}){
        const double X=K*S.W*.62;
        Rod(F::Steel,{X,-S.D*.48,259.},{X,-S.D*.48,231.},2.5);
        Shape(Round,Accent,S.At(X,-S.D*.48,226.),{29.,29.,11.},Rot);
        Disc(F::Cream,X,-S.D*.48,220.,25.,25.,2.);
    }
    Lamp(S.At(0.,-S.D*.38,202.),FColor(255,221,182),76.,530.,false)->SetMaxDrawDistance(4750.);
    SleeveArt.Install(this,INDEX_NONE,S.Center,TEXT("/Game/Motel/Mall/RecordSleeves.RecordSleeves"),.47f);
}
