#include "MotelStationMarket.h"
#include "MotelRoom.h"

namespace
{
using namespace MotelMarket;
struct FShop {
    const TCHAR* Name;
    const TCHAR* Product;
    EMarketFixture Counter;
    const TCHAR* Print;
};
const FShop Tenants[]={
    {TEXT("YORU RAMEN"),TEXT("SHOYU   /   MISO   /   SHIO"),NoodleBar,TEXT("/Game/Motel/Atlas/T_NoodleMenu")},
    {TEXT("HANA EKIBEN"),TEXT("SEASONAL STATION BENTO"),Bento,TEXT("/Game/Motel/Atlas/T_Ekiben")},
    {TEXT("AOI BOOKS"),TEXT("BUNKO   /   MAGAZINES"),Books,TEXT("/Game/Motel/Atlas/T_AoiBooks")},
    {TEXT("KISSA HATO"),TEXT("HAND DRIP COFFEE"),Coffee,nullptr},
    {TEXT("UJI CHA"),TEXT("SENCHA   /   MATCHA"),Tea,TEXT("/Game/Motel/Atlas/T_UjiTea")},
    {TEXT("MIDORI MART"),TEXT("DAILY GOODS   /   DRINKS"),Groceries,nullptr},
    {TEXT("TSUBOMI"),TEXT("CUT FLOWERS"),Florist,nullptr},
    {TEXT("KOMA SOBA"),TEXT("TEMPURA   /   KAKE SOBA"),NoodleBar,nullptr},
    {TEXT("KOGANE PAN"),TEXT("SHIO PAN   /   ANPAN"),Bento,nullptr},
    {TEXT("MORI CAMERA"),TEXT("FILM   /   PRINT"),Cooler,nullptr},
    {TEXT("KASUMI PRESS"),TEXT("NEWS   /   STATIONERY"),Books,nullptr},
    {TEXT("MAMEYA"),TEXT("ROASTED BEANS"),Coffee,nullptr},
};
struct FTenancy {
    FVector Front,Side,AtWall; // origin at the front of the solid stockroom, facing the pavement
    double Width,Depth;
    int Trade;
    FVector At(double X,double Y,double Z) const {return AtWall+Side*X+Front*Y+FVector(0,0,Z);}
};
struct FBank {
    FVector Center;
    FVector2D Half;
    TArray<FTenancy,TInlineAllocator<3>> Shops;
};
TArray<FBank,TInlineAllocator<4>> Floorplan(const FMotelLayout::FRoom& R)
{
    TArray<FBank,TInlineAllocator<4>> Banks;
    FRandomStream Dice(R.DistrictSeed);
    TArray<int,TInlineAllocator<12>> Order;
    for(int I=0;I<UE_ARRAY_COUNT(Tenants);++I)Order.Add(I);
    for(int I=Order.Num()-1;I>0;--I)Order.Swap(I,Dice.RandRange(0,I));
    int Anchor=R.District==6?0:R.District==3?3:R.District==15?4:R.District==11?2:R.District==12?6:R.District==10?1:5;
    if(R.RailDistrict==1)Order.Swap(0,Order.IndexOfByKey(Anchor));
    const int Turn=Dice.RandRange(0,1);int Trade=0;
    auto Lease=[&](FVector Mid,FVector Ext,FVector Front){
        const auto Side=FVector::UpVector.Cross(Front);
        const double W=FMath::Abs(Ext.Dot(Side))*2,D=FMath::Abs(Ext.Dot(Front))*2;
        const double ShopDepth=FMath::Min(362.,D*.40);
        auto& B=Banks.AddDefaulted_GetRef();
        B.Center=Mid-Front*ShopDepth*.5;
        B.Half=FVector2D(Ext-Front.GetAbs()*ShopDepth*.5);
        const auto Wall=Mid+Front*(D*.5-ShopDepth);
        const int Count=R.MetroMain?FMath::Clamp(FMath::RoundToInt(W/705.),1,3):W>863.?2:1;
        const double Step=W/Count;
        double L=-W*.5;
        for(int I=0;I<Count;++I){
            const double H=I+1==Count?W*.5:(I+1)*Step-W*.5+Step*Dice.FRandRange(-.13f,.13f);
            B.Shops.Add({Front,Side,Wall+Side*((H+L)*.5),H-L,ShopDepth,Order[Trade++%Order.Num()]});
            L=H;
        }
    };
    for(int X:{-1,1})for(int Y:{-1,1}){
        // Pinwheel four shopfronts around two intersecting streets. The outer service
        // alley connects neighbouring banks and keeps platform and staff entrances accessible.
        FVector Inset(Dice.FRandRange(194.f,286.f),Dice.FRandRange(196.f,274.f),0);
        const FVector Outer(R.Half.X-292.,R.Half.Y-294.,0);
        const bool FaceX=R.Half.X<1200.?false:R.Half.Y<1200.?true:((X==Y)==bool(Turn));
        const auto NX=FVector(-X,0,0),NY=FVector(0,-Y,0);
        auto Block=[&](FVector Inner,FVector Far,FVector Normal){
            Lease({(Far.X+Inner.X)*.5*X,(Far.Y+Inner.Y)*.5*Y,0},(Far-Inner)*.5,Normal);
        };
        if(!R.MetroMain){Block(Inset,Outer,FaceX?NX:NY);continue;}
        // A waterside promenade, broad clock court, garden pockets, narrow
        // lantern street, staggered mountain lodges and a central rotunda.
        const int Long=R.Half.X>R.Half.Y?0:1;
        const bool Diagonal=(X==Y)==bool(Turn);
        switch(R.MetroTheme){
        case 0:Inset[1-Long]=435.;break;
        case 1:Inset=FVector(428.,417.,0);break;
        case 2:Inset[Diagonal?0:1]=596.;break;
        case 3:Inset[1-Long]=232.;break;
        case 4:Inset[Long]=Diagonal?545.:270.;break;
        default:Inset=FVector(478.,482.,0);break;
        }
        // Cross lanes pierce the blocks. Some open straight through, while
        // others dogleg around a second row facing into the new lane.
        const int Cut=(R.MetroTheme==1 || R.MetroTheme==2)?(Diagonal?0:1):Long;
        const double Span=Outer[Cut]-Inset[Cut];
        if(Span<1460. || (!Diagonal && (R.MetroTheme==2 || R.MetroTheme==4))){
            Block(Inset,Outer,FaceX?NX:NY);continue;
        }
        const double Gap=R.MetroTheme==3?234.:309.;
        const double At=Inset[Cut]+(Span-Gap)*(Diagonal?.47:.54);
        FVector End=Outer,Begin=Inset;
        End[Cut]=At;Begin[Cut]=At+Gap;
        Block(Inset,End,Cut?NX:NY);
        Block(Begin,Outer,Diagonal || R.MetroTheme==3?(Cut?NY:NX):(Cut?NX:NY));
    }
    return Banks;
}
double DisplayWidth(const FTenancy& S){return FMath::Min(S.Width*.58,345.);}
}

void MotelMarket::PlanRetail(const FMotelLayout::FRoom& R,FMotelInterior& P,TArray<FVector>& Anchors)
{
    for(const auto& Bank:Floorplan(R)){
        P.Fixtures.Add({R.Center+Bank.Center,Bank.Half,RetailCore,0,true});
        for(const auto& S:Bank.Shops){
            const double W=DisplayWidth(S);
            const auto Counter=S.At(S.Width*.04,S.Depth*.48,0);
            const auto Ext=S.Side.GetAbs()*(W*.5)+S.Front.GetAbs()*35.;
            P.Fixtures.Add({R.Center+Counter,FVector2D(Ext),uint8(Tenants[S.Trade].Counter),float(S.Front.Rotation().Yaw),true});
            const auto Fin=S.At(-S.Width*.5,46.,0);
            const auto FinExtent=S.Side.GetAbs()*7.+S.Front.GetAbs()*46.;
            P.Fixtures.Add({R.Center+Fin,FVector2D(FinExtent),RetailPartition,0,true});
            Anchors.Add(R.Center+S.At(-S.Width*.38,S.Depth*.53,0));
        }
    }
}

void AMotelRoom::BuildRailRetail(int I)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[I];const auto Up=FVector::UpVector;
    const F Signs[]={F::Maroon,F::Rust,F::Petrol,F::Walnut,F::Jade,F::Teal,F::Maroon,F::Petrol,F::Oak,F::BlueGlass,F::Tobacco,F::Walnut};
    const F Packages[]={F::Maroon,F::Teal,F::Cream,F::Oak,F::Rust,F::BlueGlass};
    const FColor Ivory(251,241,215);
    for(const auto& B:Floorplan(R)){
        const auto& First=B.Shops[0];const auto N=First.Front,T=First.Side;
        const auto Rot=T.Rotation();const float Yaw=N.Rotation().Yaw;
        const double W=FMath::Abs(T.Dot(FVector(B.Half,0)))*2,D=FMath::Abs(N.Dot(FVector(B.Half,0)))*2;
        const double Crown=FMath::Min(R.Height-12.,426.);
        // A full-depth occupied stockroom supports the retail soffit and encloses the service side.
        Box(F::Tile,B.Center+Up*Crown*.5,{W,D,Crown},Rot,true);
        const auto Rear=B.Center-N*D*.5;
        Box(F::TileAlt,Rear-N*2.+Up*39.,{W,4.,78.},Rot);
        for(int Side:{-1,1}){
            const auto Out=T*Side,End=B.Center+Out*(W*.5+1.);
            const auto EndRot=N.Rotation();
            Box(F::Oak,End+Up*278.,{D,10,14},EndRot);
            const auto Door=End+Out*5.-N*(D*.20);
            Box(F::Steel,Door+Up*108.,{113.,6.,216.},EndRot);
            Box(F::Petrol,Door+Out*4.+Up*106.,{102.,4.,208.},EndRot);
            Box(F::BlueGlass,Door+Out*7.+Up*160.,{61.,2.,44.},EndRot);
            Box(F::Brass,Door+Out*10.+N*32.+Up*93.,{16.,5.,4.},EndRot);
            const auto Case=End+N*(D*.21)+Out*9.;
            const double Span=FMath::Min(218.,D*.32);
            Box(F::Walnut,Case+Up*147.,{Span+8,13,148},EndRot);
            const auto& Deli=Tenants[(B.Shops[Side>0?0:B.Shops.Num()-1].Trade)];
            if(Deli.Print)FerryPrint(Deli.Print,Case+Out*8.+Up*147.,Out,Span,134.,false,.87f);
            else{
                Box(Signs[First.Trade],Case+Out*8.+Up*147.,{Span,4.,131.},EndRot);
                Lettering(Deli.Name,Case+Out*12.+Up*163.,Out.Rotation().Yaw,16.,Ivory);
                Lettering(Deli.Product,Case+Out*12.+Up*124.,Out.Rotation().Yaw,8.5f,Ivory);
            }
        }
        const auto Shutter=Rear-N*4.+Up*114.;
        Box(F::Steel,Shutter,{W*.73,5.,217.},Rot);
        for(int Slat=0;Slat<13;++Slat)Box(F::TileAlt,Shutter-N*4.+Up*(Slat*16.-94.),{W*.72,3,3},Rot);
        Box(F::Petrol,Rear-N*8.+Up*236.,{W*.75,19,15},Rot);
        for(const auto& S:B.Shops){
            const auto& Shop=Tenants[S.Trade];const auto Color=Signs[S.Trade];
            const bool Food=Shop.Counter==NoodleBar || Shop.Counter==Bento;
            const bool Drink=Shop.Counter==Tea || Shop.Counter==Coffee;
            const double H=Food?289.:Drink?304.:321.;
            const double Width=S.Width;
            // Different rooflines and light fittings at pedestrian height.
            // Keep projections above the shop signs and outside the walk path.
            if(R.MetroMain){
                const double Y=S.Depth;
                const int Count=FMath::Max(3,FMath::RoundToInt(Width/117.));
                const double Pitch=Width/Count;
                const int Theme=R.MetroTheme%6;
                const F Back[]={F::Petrol,F::Maroon,F::Walnut,F::DarkWood,F::Steel,F::Coal};
                Box(Back[Theme],S.At(0,Y*.5,379),{Width-1.,Y+4.,91},Rot);
                if(Theme==0){
                    // A stepped, blue enamel wave wraps the seafood arcade.
                    for(int K=0;K<Count*3;++K){
                        const double X=(K+.5)*Pitch/3.-Width*.5;
                        const double Height=404.+32.*FMath::Sin((X/Width)*2.*PI);
                        Box(F::BlueGlass,S.At(X,Y+12,350.+(Height-350.)*.5),{Pitch/3.+.5,25,Height-350.},Rot);
                        Box(F::Moon,S.At(X,Y+26,Height),{Pitch/3.,4,4},Rot);
                    }
                }else if(Theme==1){
                    // Iron arcade with a fanlight above each pair of columns.
                    Box(F::BlueGlass,S.At(0,Y+4.,386),{Width-7.,8,85},Rot);
                    for(int K=0;K<=Count;++K){
                        const double X=K*Pitch-Width*.5;
                        Box(F::Coal,S.At(X,Y+11.,386.),{8,10,87},Rot);
                        if(K==Count)continue;
                        for(int Hand:{-1,1})Pipe(F::Brass,S.At(X+Pitch*.5,Y+14.,345.),
                            S.At(X+Pitch*(.5+.48*Hand),Y+14.,420.),5.);
                    }
                    Box(F::Rust,S.At(0,Y+27,440),{Width,106,22},Rot);
                }else if(Theme==2){
                    Box(F::Oak,S.At(0,Y+41.,359),{Width,125,11},Rot);
                    for(int K=0;K<Count*4;++K)
                        Box(F::Walnut,S.At((K+.5)*Pitch*.25-Width*.5,Y+40,376),{10,146,31},Rot);
                    Box(F::Bulb,S.At(0,Y+97,352),{Width-6.,5.,3.},Rot);
                }else if(Theme==3){
                    // Tiled shop eaves, hanging split cloth and paper lanterns.
                    for(int K=0;K<6;++K)
                        Box(K%2?F::Coal:F::Steel,S.At(0,Y+14.*K,404.-K*8.),{Width,24,13},Rot);
                    for(int K=0;K<Count*2;++K)
                        Box(K%3?F::Maroon:F::Rust,S.At((K+.5)*Pitch*.5-Width*.5,Y+74,332),{Pitch*.5-4,3,47},Rot);
                    for(int Hand:{-1,1}){
                        const double X=Hand*(Width*.5-29.);
                        Pipe(F::Coal,S.At(X,Y+66,362),S.At(X,Y+66,253),4.);
                        Shape(Ball,F::Bulb,S.At(X,Y+66,239),{37,37,54});
                        Box(F::Maroon,S.At(X,Y+66,212),{24,24,6},Rot);
                    }
                }else if(Theme==4){
                    for(int K=0;K<Count;++K){
                        const double X=(K+.5)*Pitch-Width*.5;
                        for(int Hand:{-1,1}){
                            const auto Eave=S.At(X+Hand*Pitch*.5,Y+22.,354.);
                            const auto Peak=S.At(X,Y+22.,424.);
                            Box(F::White,(Peak+Eave)*.5,{(Peak-Eave).Size()+4.,77,13},(Peak-Eave).Rotation());
                            Pipe(F::Oak,Eave+N*39.,Peak+N*39.,7.);
                        }
                    }
                }else{
                    for(int K=0;K<Count;++K){
                        const double X=(K+.5)*Pitch-Width*.5;
                        Pipe(F::Brass,S.At(X,Y+34,422),S.At(X,Y+34,342),4.);
                        Shape(Ball,F::Moon,S.At(X,Y+34,342),{27,27,27});
                    }
                    Box(F::Brass,S.At(0,Y+21,423),{Width,67,6},Rot);
                }
            }
            Box(Food?F::Walnut:F::Plaster,S.At(0,S.Depth*.50,H+14.),{Width+3.,S.Depth+8.,28.},Rot);
            Box(Food?F::TileAlt:Drink?F::Oak:F::Tile,S.At(0,S.Depth*.48,.9),{Width,S.Depth,1.4},Rot);
            Box(Color,S.At(0,S.Depth+4.,H-5.),{Width-3.,15.,55.},Rot);
            Box(F::Brass,S.At(0,S.Depth+5.,H-34.),{Width-3.,18.,2.5},Rot);
            const FString Fascia=FString::Printf(TEXT("/Game/Motel/Atlas/T_ShopSign%02d"),S.Trade);
            FerryPrint(*Fascia,S.At(0,S.Depth+12.,H-5.),N,FMath::Min(Width-10.,325.),53.,false,.98f);
            Box(F::Bulb,S.At(0,S.Depth*.33,H-3.),{Width*.80,9.,4.},Rot);
            Lamp(S.At(0,S.Depth*.71,H-46.),Food?FColor(255,226,186):FColor(245,239,220),101.f,850.f);
            Box(Food?F::Petrol:Drink?F::Walnut:Color,S.At(0,2.,131.),{Width-5,5,261},Rot);
            Box(F::Oak,S.At(-Width*.5,46.,H*.49),{14.,92.,H*.98},Rot,true);
            Box(F::Brass,S.At(-Width*.5,93.,H*.49),{15.,3.,H*.98},Rot);
            // The fluted timber, glazed backsplash and upper transom belong to this tenant.
            if(Drink || Shop.Counter==Books){
                for(int Slat=-8;Slat<=8;++Slat)
                    Box(F::Oak,S.At(Slat*Width*.056,8.,231.),{12.,8.,54.},Rot);
            }else if(Food){
                for(int Course=0;Course<6;++Course){
                    Box(F::Steel,S.At(0,6.,98.+Course*21.),{Width-12.,2.,1.7},Rot);
                    for(int Tile=-4;Tile<4;++Tile)
                        Box(F::Steel,S.At((Tile+.5*(Course%2))*Width*.11,6.,108.+Course*21.),{1.7,2.,20.},Rot);
                }
            }
            const auto Back=S.At(Width*.22,7,146.);
            if(Shop.Print){
                FerryPrint(Shop.Print,Back+N*4.,N,FMath::Min(Width*.39,187.),116.,true,.97f);
            }else{
                Box(Color,Back,{Width*.42,6.,67.},Rot);
                Lettering(Shop.Product,Back+N*4.,Yaw,FMath::Min(14.,Width*.034),Ivory);
            }
            for(int Shelf=0;Shelf<(Shop.Counter==NoodleBar?0:3);++Shelf){
                const auto Rack=S.At(-Width*.24,14.,68.+Shelf*48.);
                Box(F::Oak,Rack,{Width*.39,29.,5.},Rot);
                for(int J=-2;J<=2;++J){
                    const auto Item=Rack+T*(Width*.066*J)+Up*17.;
                    if(Food || Drink){
                        Shape(Round,Packages[(S.Trade+J+Shelf+6)%6],Item,{19,19,28.});
                        Box(F::Cream,Item+N*9.,{12,2,9},Rot);
                    }else{
                        Box(Packages[(S.Trade+J+Shelf+6)%6],Item,{Width*.041,16,27.+(J+2)*1.8},Rot);
                    }
                }
            }
            const double CW=DisplayWidth(S);
            const auto Counter=S.At(Width*.04,S.Depth*.48,0);
            Box(Food?F::Walnut:Color,Counter+Up*46.,{CW,70.,92.},Rot,true);
            Box(Drink?F::Oak:F::Cream,Counter+Up*96.,{CW+3.,74.,8.},Rot);
            if(Shop.Counter==NoodleBar){
                const double Kitchen=Width*.44;
                const auto Hob=S.At(-Width*.235,22.,0);
                Box(F::Steel,Hob+Up*50.,{Kitchen,39.,99.},Rot);
                Box(F::Coal,Hob+Up*102.,{Kitchen-5.,44.,6.},Rot);
                for(int Pot=-1;Pot<=1;++Pot){
                    const auto Boiler=Hob+T*(Pot*Kitchen*.265)+Up*119.;
                    Shape(Round,F::Steel,Boiler,{33.,33.,30.});
                    Shape(Round,F::Coal,Boiler+Up*16.,{29.,29.,2.});
                    for(int Sgn:{-1,1})Pipe(F::Steel,Boiler+T*(Sgn*14.)+Up*7.,Boiler+T*(Sgn*22.)+Up*9.,3.);
                }
                Box(F::Steel,Hob+Up*211.,{Kitchen+11.,66.,22.},Rot);
                Box(F::Walnut,Hob+Up*223.,{Kitchen*.85,49.,6.},Rot);
                Pipe(F::Steel,Hob+Up*228.,Hob+Up*(H+2.),22.);
                for(int Card=-2;Card<=2;++Card){
                    const auto Tag=S.At(Card*CW*.182,S.Depth*.48+37.,72.);
                    Box(F::Cream,Tag,{CW*.12,3.,27.},Rot);
                    const FString Cost=FString::FromInt(680+40*(Card+2));
                    Lettering(*Cost,Tag+N*2.,Yaw,13.,{54,39,33});
                }
                for(int J=-2;J<=2;++J){
                    const auto Bowl=Counter+T*(CW*.187*J)+Up*110.;
                    if(Indoor(TEXT("Food"),S.Trade==7?TEXT("UdonCounterBowl"):TEXT("MisoRamenSet"),
                        Bowl-Up*10.,Yaw,{58.,CW*.18,34.}))continue;
                    Shape(Ball,F::Cream,Bowl,{29,29,20});
                    Shape(Round,F::Tobacco,Bowl+Up*7.,{27,27,3});
                    for(int K:{-1,1})Pipe(F::Oak,Bowl+T*8.+N*(K*2.)+Up*8.,Bowl+T*23.+N*(K*2.)+Up*17.,1.6);
                }
                for(int J=-2;J<=2;++J)Box(Color,S.At(Width*.155*J,S.Depth+2.,H-52.),{Width*.147,4.,34.},Rot);
            }else if(Shop.Counter==Bento){
                Box(F::Steel,Counter+Up*151.,{CW+3.,63.,5.},Rot);
                for(int P:{-1,1})Pipe(F::Steel,Counter+T*(P*(CW*.5-4.))+N*27.+Up*99.,Counter+T*(P*(CW*.5-4.))+N*27.+Up*150.,3.);
                for(int J=-2;J<=2;++J)for(int K:{-1,1}){
                    const auto Tray=Counter+T*(CW*.185*J)+N*(17.*K)+Up*103.;
                    if(Indoor(S.Trade==8?TEXT("Bakeshop"):TEXT("LunchBoxes"),nullptr,Tray-Up*3.,Yaw,{31.,CW*.18,38.}))continue;
                    if(S.Trade==8)Shape(Ball,F::Tobacco,Tray+Up*6.,{32,22,16},Rot);
                    else{
                        Box(F::Maroon,Tray,{CW*.17,29.,7.},Rot);
                        Box(F::White,Tray-T*6.+Up*4.,{CW*.077,24.,3.},Rot);
                        for(int M=0;M<3;++M)Shape(Ball,M==1?F::Jade:F::Rust,Tray+T*9.+N*((M-1)*8.)+Up*6.,{13.,8.,8.});
                    }
                }
            }else if(Shop.Counter==Coffee || Shop.Counter==Tea){
                const auto Maker=Counter-T*(CW*.23)+Up*123.;
                if(Shop.Counter==Coffee){
                    Box(F::Steel,Maker,{65.,40.,39.},Rot);
                    Box(Color,Maker+Up*23.,{72.,45.,12.},Rot);
                    for(int J:{-1,1})Pipe(F::Coal,Maker+T*(J*15.)+N*19.,Maker+T*(J*15.)+N*31.-Up*8.,4.);
                }else Shape(Ball,F::Jade,Maker,{42,38,41});
                Indoor(Shop.Counter==Tea?TEXT("TeaRoom"):TEXT("Desserts"),nullptr,Counter+Up*100.-T*(CW*.052),Yaw,{48.,CW*.12,33.});
                for(int J=0;J<5;++J)Shape(Round,F::Cream,Counter+T*(CW*(.04+J*.085))+Up*110.,{14,14,20.});
            }else if(Shop.Counter==Florist){
                for(int J=-2;J<=2;++J){
                    if(Indoor(TEXT("Florist"),nullptr,Counter+T*(CW*.18*J)+Up*100.,Yaw,{57.,CW*.17,76.}))continue;
                    const auto Tub=Counter+T*(CW*.18*J)+Up*111.; Shape(Round,F::Steel,Tub,{26,26,25});
                    for(int K=-1;K<=1;++K){
                        const auto Tip=Tub+T*(K*10.)+N*(J%2*6.)+Up*(44.+(J+2)*3.);
                        Pipe(F::Jade,Tub,Tip,2.);
                        Shape(Ball,K==0?F::Maroon:F::Cream,Tip,{16.,13.,12.});
                    }
                }
            }else{
                for(int Shelf=0;Shelf<2;++Shelf){
                    const auto Rack=Counter+Up*(102.+44.*Shelf);Box(F::Oak,Rack,{CW,58.,4.},Rot);
                    for(int J=-3;J<=3;++J){
                        const double Height=Shop.Counter==Books?31.+((J+3)*7%11):22.;
                        const auto Item=Rack+T*(J*CW*.127)+Up*(Height*.5+3.);
                        const TCHAR* Stock=S.Trade==9?TEXT("Gadgets"):S.Trade==5?TEXT("Greengrocer"):TEXT("Stationery");
                        if((S.Trade==9 || (J+Shelf)%3==0) && Indoor(Stock,S.Trade==9?TEXT("Camera|Bellows"):nullptr,
                            Item-Up*(Height*.5+1.),Yaw,{50.,CW*.116,37.},0.,1.4f))continue;
                        Box(Packages[(S.Trade+J+Shelf+6)%6],Item,{CW*.105,24.,Height},Rot);
                        Box(F::Cream,Item+N*12.5,{CW*.081,2.,6.},Rot);
                        if(Shop.Counter==Cooler)Shape(Ball,F::Coal,Item+N*15.,{10,10,10});
                    }
                }
            }
            // A projecting sign and pendant lanterns can be read from down the arcade.
            const auto Blade=S.At(-Width*.40,S.Depth+33.,H-42.);
            Box(Color,Blade,{8.,64.,74.},Rot);
            for(int Side:{-1,1}){
                const auto Mark=Blade+T*(Side*5.);
                const FString Seal=FString::Printf(TEXT("/Game/Motel/Atlas/T_ShopMark%02d"),S.Trade);
                FerryPrint(*Seal,Mark,T*Side,63.,70.,false,.88f);
            }
            if(Food || Drink){
                const auto Bulb=S.At(Width*.39,S.Depth-40.,214.);
                Pipe(F::Steel,Bulb+Up*22.,S.At(Width*.39,S.Depth-40.,H),3.);
                Shape(Ball,Food?F::Rust:F::Bulb,Bulb,{36,36,49});
                for(int Z:{-21,21})Shape(Round,F::Coal,Bulb+Up*Z,{26,26,4});
            }
        }
    }
}




