#include "MotelCity.h"
#include "MotelShopFootprint.h"

namespace CityBuilding
{
// The first twelve leases share their wordmarks with the station concourses.
enum ETrade
{
    Ramen, Bento, Books, Cafe, Tea, Mart, Flowers, Soba, Bakery, CameraShop,
    Press, Coffee, Records, Laundry, Barber, Produce, Izakaya, Ceramics, Pharmacy, Sushi,
    Arcade, Claw, Gacha, Karaoke, Manga, RetroGames, Electronics, HiFi,
    Guitars, Piano, Synth, Apparel, Denim, Kimono, Sneakers, Bags, Watches, Optics,
    Bikes, Camping, Sports, Toys, Plush, Models, Stationery, Prints, Gallery, Lamps,
    Bonsai, Seeds, Lanterns, Dolls, Fans, Tatami, Furniture, Fabric,
    Curry, Udon, Yakitori, Tempura, Gyoza, Tonkatsu, Okonomiyaki, Unagi,
    Mochi, Wagashi, Gelato, Crepes, FruitParlor, Donuts, Melonpan, Chocolates,
    Sake, Pickles, Tofu, TeaLeaf, Fish, Rice, Candy, Souvenir, ComicCafe, CapsulePhoto,
    TradeCount
};
enum EFacade { Machiya, House, Apartment, Office, Workshop, Terrace };
const TCHAR* Chains[]={
    TEXT("Yoru Ramen"),TEXT("Hana Ekiben"),TEXT("Aoi Books"),TEXT("Kissa Hato"),
    TEXT("Uji Cha"),TEXT("Midori Mart"),TEXT("Tsubomi Flowers"),TEXT("Koma Soba"),
    TEXT("Kogane Bakery"),TEXT("Mori Camera"),TEXT("Kasumi Press"),TEXT("Mameya Coffee")
};
const TCHAR* Trades[]={
    TEXT("Ramen"),TEXT("Bento"),TEXT("Books"),TEXT("Coffee"),TEXT("Tea"),TEXT("Mart"),
    TEXT("Flowers"),TEXT("Soba"),TEXT("Bakery"),TEXT("Camera"),TEXT("Press"),TEXT("Roasters"),
    TEXT("Records"),TEXT("Laundry"),TEXT("Barber"),TEXT("Market"),TEXT("Izakaya"),
    TEXT("Pottery"),TEXT("Pharmacy"),TEXT("Sushi"),
    TEXT("Arcade"),TEXT("Crane Club"),TEXT("Capsules"),TEXT("Karaoke"),TEXT("Manga"),TEXT("Retro Games"),TEXT("Electronics"),TEXT("Hi-Fi"),
    TEXT("Guitars"),TEXT("Piano Room"),TEXT("Synth Studio"),TEXT("Clothing"),TEXT("Denim"),TEXT("Kimono"),TEXT("Sneakers"),TEXT("Bags"),TEXT("Watches"),TEXT("Optical"),
    TEXT("Cycles"),TEXT("Outdoor"),TEXT("Sports"),TEXT("Toys"),TEXT("Plush"),TEXT("Model Works"),TEXT("Paper"),TEXT("Print Studio"),TEXT("Gallery"),TEXT("Lighting"),
    TEXT("Bonsai"),TEXT("Seed House"),TEXT("Lanterns"),TEXT("Dolls"),TEXT("Folding Fans"),TEXT("Tatami"),TEXT("Furniture"),TEXT("Textiles"),
    TEXT("Curry"),TEXT("Udon"),TEXT("Yakitori"),TEXT("Tempura"),TEXT("Gyoza"),TEXT("Tonkatsu"),TEXT("Okonomiyaki"),TEXT("Unagi"),
    TEXT("Mochi"),TEXT("Wagashi"),TEXT("Gelato"),TEXT("Crepes"),TEXT("Fruit Parlor"),TEXT("Donuts"),TEXT("Melonpan"),TEXT("Chocolate"),
    TEXT("Sake"),TEXT("Pickles"),TEXT("Tofu"),TEXT("Tea Leaves"),TEXT("Fish Market"),TEXT("Rice"),TEXT("Candy"),TEXT("Souvenirs"),TEXT("Comic Cafe"),TEXT("Photo Booth")
};
static_assert(UE_ARRAY_COUNT(Trades)==TradeCount);
constexpr int TenantMix[][24]={
    {Mart,CameraShop,Books,Bento,Pharmacy,Cafe,Press,Laundry,Coffee,Ramen,Records,Sushi,Electronics,HiFi,Sneakers,Apparel,Watches,Optics,Guitars,Stationery,Gallery,Gelato,Arcade,Chocolates},
    {Izakaya,Records,Sushi,Ramen,Barber,Mart,Arcade,Claw,Gacha,Karaoke,Manga,RetroGames,Electronics,Synth,Denim,Toys,Models,ComicCafe,CapsulePhoto,Yakitori,Okonomiyaki,Gyoza,Curry,Sake},
    {Soba,Tea,Bakery,Books,Ramen,Produce,Flowers,Barber,Izakaya,Ceramics,Bento,Sushi,Kimono,Lanterns,Dolls,Fans,Tatami,Fabric,Unagi,Wagashi,TeaLeaf,Sake,Pickles,Tofu},
    {Laundry,Mart,Flowers,Barber,Bakery,Pharmacy,Produce,Cafe,Books,Ramen,Tea,Press,Bikes,Furniture,Optics,Lamps,Stationery,Sports,Mochi,Donuts,Tonkatsu,Udon,Rice,Fish},
    {Produce,Soba,Camping,Tea,Seeds,Bonsai,Bikes,Rice,Bags,Pickles,Tofu,TeaLeaf,Fish,Furniture,Lanterns,Ceramics,Bakery,Udon,Unagi,Sake,Curry,Mart,Bento,CameraShop},
    {Tea,Ceramics,Soba,Flowers,Bakery,TeaLeaf,Cafe,Books,Ceramics,Bento,Produce,Coffee,Mochi,Wagashi,Fans,Kimono,Prints,Bonsai,Souvenir,Gelato,FruitParlor,Seeds,Candy,Camping}
};
int DistrictIndex(ECityDistrict D)
{
    switch(D){
    case ECityDistrict::Urban:return 0;
    case ECityDistrict::Neon:return 1;
    case ECityDistrict::OldTown:return 2;
    case ECityDistrict::Residential:return 3;
    case ECityDistrict::Forest:return 4;
    default:return 5;
    }
}
bool Food(int T){return T==Ramen || T==Soba || T==Tea || T==Cafe || T==Coffee || T==Bento || T==Bakery || T==Sushi || T==Izakaya || (T>=Curry && T<=Chocolates);}
bool Sweets(int T){return T==Bakery || T==Bento || (T>=Mochi && T<=Chocolates);}
bool Night(int T){return T==Arcade || T==Karaoke || T==Gacha || T==Claw || T==CapsulePhoto || T==RetroGames;}
const FColor Ink(39,45,49),Slate(63,74,80),Smoke(120,131,135),Steel(166,175,174);
const FColor Paper(247,234,200),Ivory(224,217,197),Glow(255,224,149),Glass(58,87,101);
const FColor Cedar(143,92,55),Oak(187,137,79),Timber(80,51,39),Gold(214,166,78),Red(188,58,41);
const FColor Brand[]={
    {130,44,47},{144,66,48},{39,69,79},{84,66,51},{54,87,57},{24,110,85},
    {143,76,99},{45,62,72},{180,102,45},{40,67,94},{87,106,83},{80,52,46},
    {56,48,89},{46,135,156},{40,67,82},{64,106,65},{141,41,35},{84,94,113},{33,128,110},{29,59,81}
};
const FColor Stock[]={Red,Gold,{98,131,92},{65,102,138},Ivory,{205,126,104},{120,89,112}};

bool UsesChain(const FMotelCityLot& Lot)
{
    return Lot.Kind>=0 && Lot.Kind<UE_ARRAY_COUNT(Chains) && Lot.Name==Chains[Lot.Kind];
}

// All local distances are centimetres. Positive Y points out to the street.
// Reuse the exact same solids and random choices at both detail levels.
struct FBuilding
{
    FCityMesh& Mesh;
    const FMotelCityLot& Lot;
    FVector X,Y;
    double W,Front,Rear;
    int Trade,Style,Levels;
    FColor Wall,Trim,Accent;
    FColor Highlight,Light;
    int District,Scheme,SignType,Arrangement;
    bool HighRise=false;
    bool Detail;
    FBuilding(FCityMesh& InMesh,const FMotelCityLot& InLot);

    FVector At(double A,double B,double H) const {return Lot.Center+X*A+Y*B+FVector(0,0,H);}
    void Box(double A,double B,double H,double Width,double Depth,double Height,FColor Color,bool Solid=false)
    {
        const FVector Size=X.GetAbs()*Width+Y.GetAbs()*Depth+FVector(0,0,Height);
        Mesh.Box(At(A,B,H),Size,Color,Solid);
    }
    void Label(double A,double B,double H,double Width,double Height,const FString& Text,FColor Color) const
    {
        if(Detail)Mesh.Sign(At(A,B,H),Y,Width,Height,Text,Color);
    }
    void Tube(double A,double B,double H,double SX,double SY,double SZ,FColor Tint){
        Mesh.Neon(At(A,B,H),X.GetAbs()*SX+Y.GetAbs()*SY+FVector(0,0,SZ),Tint);
    }
    void Tower();
    void SignsAbove();
    void Porch();
    void SideElevation(int Side);
    void BalconyLife(double Base,double Offset,double Half,int Floor);
    FString Ad() const;
    void Drum(double A,double B,double H,double Bottom,double Top,double Height,FColor Color);
    void Roof(double Base);
    void UpperFloors();
    void ClosedFront();
    void ShopShell();
    void ShopSign();
    void Lantern(double A,double B,double Top,FColor Color);
    void Pot(double A,double B,double Base,double Scale,int Variety);
    int Plan=0;
    void Dining();
    void Fixture(double A,double B,double Width,double Depth,int Facing,int Index,int Form);
    void Interior();
    void Entrance();
    void FinishRoom();
};
}

void FMotelCityLot::ChooseStyle()
{
    using namespace CityBuilding;
    if(!Shop){Kind=INDEX_NONE;Name.Reset();return;}
    FRandomStream Draw(Seed^0x1d3a7681);
    const int Area=DistrictIndex(District);
    Kind=TenantMix[Area][Draw.RandHelper(24)];
    if(Draw.RandHelper(4)==0){
        const int Candidate=Draw.RandHelper(TradeCount);
        if(Area<2 || !Night(Candidate))Kind=Candidate;
    }
    if(Kind<UE_ARRAY_COUNT(Chains) && Draw.RandHelper(9)==0){
        Name=Chains[Kind];
        return;
    }
    static const TCHAR* Names[]={
        TEXT("Aoba"),TEXT("Mikado"),TEXT("Hinode"),TEXT("Nagi"),TEXT("Suzume"),TEXT("Tsubaki"),
        TEXT("Otowa"),TEXT("Kohaku"),TEXT("Kita"),TEXT("Sango"),TEXT("Shima"),TEXT("Kanade"),
        TEXT("Daichi"),TEXT("Mugi"),TEXT("Hibiki"),TEXT("Kaya"),TEXT("Hoshi"),TEXT("Amaya"),
        TEXT("Matsu"),TEXT("Hasu"),TEXT("Minato"),TEXT("Tsuru"),TEXT("Sakura"),TEXT("Mizu"),
        TEXT("Natsume"),TEXT("Kiri"),TEXT("Sumire"),TEXT("Azuma"),TEXT("Neko"),TEXT("Ume"),
        TEXT("Komorebi"),TEXT("Yuzu"),TEXT("Kaede"),TEXT("Tsuki"),TEXT("Hisui"),TEXT("Sora"),
        TEXT("Aoi"),TEXT("Umi"),TEXT("Haru"),TEXT("Hikari"),TEXT("Nami"),TEXT("Kitano"),
        TEXT("Yuki"),TEXT("Nishiki"),TEXT("Daifuku"),TEXT("Futaba"),TEXT("Akari"),TEXT("Hiyori"),
        TEXT("Takeda"),TEXT("Takahashi"),TEXT("Yamane"),TEXT("Okuda"),TEXT("Kawada"),TEXT("Yoshida"),
        TEXT("Mori"),TEXT("Kondo"),TEXT("Sugimoto"),TEXT("Hanazono"),TEXT("Sato"),TEXT("Inoue"),
        TEXT("Tomoe"),TEXT("Murasaki"),TEXT("Senri"),TEXT("Midori"),TEXT("Fuji"),TEXT("Mikazuki"),
        TEXT("Suzuran"),TEXT("Kumo"),TEXT("Tanuki"),TEXT("Asahi"),TEXT("Ame"),TEXT("Hana"),
        TEXT("Mikan"),TEXT("Botan"),TEXT("Yamabuki"),TEXT("Hotaru"),TEXT("Fujita"),TEXT("Kame")
    };
    const FString Stem=Names[Draw.RandHelper(UE_ARRAY_COUNT(Names))];
    const FString Category=Trades[Kind];
    static const TCHAR* Icons[]={TEXT("Fox"),TEXT("Crane"),TEXT("Maple"),TEXT("Lotus"),TEXT("Rabbit"),TEXT("Pine"),TEXT("Moon"),TEXT("Heron"),TEXT("Cloud"),TEXT("Bell"),TEXT("Koi"),TEXT("Sparrow")};
    static const TCHAR* Colors[]={TEXT("Red"),TEXT("Blue"),TEXT("Silver"),TEXT("Golden"),TEXT("White"),TEXT("Amber"),TEXT("Black"),TEXT("Jade")};
    switch(Draw.RandHelper(10)){
    case 0:Name=FString(Colors[Draw.RandHelper(UE_ARRAY_COUNT(Colors))])+TEXT(" ")+Icons[Draw.RandHelper(UE_ARRAY_COUNT(Icons))]+TEXT(" ")+Category;break;
    case 1:Name=Category+TEXT(" ")+Stem;break;
    case 2:Name=Stem+TEXT(" & Co. ")+Category;break;
    case 3:Name=Stem+TEXT("ya ")+Category;break;
    case 4:Name=Stem+TEXT(" ")+Category+TEXT(" House");break;
    case 5:Name=Area<2?FString::Printf(TEXT("%s %s %02d"),*Stem,*Category,Draw.RandRange(1,99)):Stem+TEXT(" Family ")+Category;break;
    default:Name=Stem+TEXT(" ")+Category;break;
    }
}

namespace CityBuilding
{
FBuilding::FBuilding(FCityMesh& InMesh,const FMotelCityLot& InLot)
    :Mesh(InMesh),Lot(InLot),X(FVector::CrossProduct(FVector::UpVector,Lot.Front)),Y(Lot.Front),
     W(Lot.Width*.5-34.),Front(Lot.Depth*.5-106.),Rear(-Lot.Depth*.5+44.),
     Trade(Lot.Kind),Detail(Mesh.Detail)
{
    static constexpr int Styles[][8]={
        {Office,Apartment,Office,Terrace,Apartment,Office,Apartment,Terrace},
        {Machiya,Machiya,House,Terrace,Machiya,Apartment,Machiya,Terrace},
        {House,Apartment,House,House,Terrace,House,Apartment,Machiya},
        {Machiya,House,Machiya,House,Machiya,Terrace,House,House},
        {Workshop,Apartment,Workshop,House,Workshop,Terrace,Apartment,Workshop},
        {Office,Terrace,Apartment,Machiya,Office,Terrace,Apartment,Office}
    };
    Plan=Lot.FloorPlan;
    FRandomStream Draw(Lot.Seed^0x5318b1a3);
    District=DistrictIndex(Lot.District);
    const int Archetype[]={0,5,1,2,4,3};
    Style=Styles[Archetype[District]][Draw.RandHelper(8)];
    if(District==4)Style=Draw.RandHelper(5)==0?Workshop:Draw.RandHelper(2)?House:Machiya;
    if((Trade==Soba || Trade==Izakaya || Trade==Tea) && Draw.RandHelper(2))Style=Machiya;
    static constexpr int Low[]={1,2,3,4,1,2},High[]={2,3,6,9,2,4};
    Levels=Draw.RandRange(Low[Style],High[Style]);
    if(District<2){
        // Slender infill and broad office towers have different profiles.
        // Keep a mix of low roofs at street level so distant crowns remain visible.
        const int Roll=Draw.RandHelper(100);
        HighRise=Roll<(District==0?64:51);
        if(HighRise){
            Style=Office;
            const bool Broad=Lot.Width>1320 && Lot.Depth>1350;
            Levels=Broad && Roll<17?Draw.RandRange(29,50):Draw.RandRange(9,Broad?27:19);
        }else Levels=FMath::Min(Levels,6);
    }
    static const FColor Walls[]={{197,177,146},{214,209,187},{185,188,178},{164,151,140},{204,191,173},{157,170,173},{178,145,119}};
    static const FColor Siding[]={{103,129,140},{144,158,147},{160,104,74},{192,194,173},{90,113,116}};
    static const FColor Tiles[]={{52,66,79},{86,93,99},{126,71,56},{73,98,88},{70,71,75}};
    Wall=Walls[Draw.RandHelper(UE_ARRAY_COUNT(Walls))];
    Trim=Tiles[Draw.RandHelper(UE_ARRAY_COUNT(Tiles))];
    if(Style==Machiya)Trim=Timber;
    if(Style==Workshop)Wall=Siding[Draw.RandHelper(UE_ARRAY_COUNT(Siding))];
    Scheme=Draw.RandHelper(12);SignType=Draw.RandHelper(6);Arrangement=Draw.RandHelper(6);
    Accent=Lot.Shop?Brand[Trade%UE_ARRAY_COUNT(Brand)]:Trim;
    if(Lot.Shop && !UsesChain(Lot) && Draw.RandHelper(4))Accent=Brand[Draw.RandHelper(UE_ARRAY_COUNT(Brand))];
    const FColor Secondary[]={Gold,Paper,{172,221,197},{224,130,104},{172,191,214},{231,191,200}};
    Highlight=Secondary[Draw.RandHelper(UE_ARRAY_COUNT(Secondary))];
    const FColor Neons[]={{254,54,115},{35,226,234},{254,144,37},{174,82,255},{89,225,142},{245,46,63}};
    Light=District==1 || Night(Trade)?Neons[Draw.RandHelper(UE_ARRAY_COUNT(Neons))]:Glow;
    if(District==1){Wall=Draw.RandHelper(3)?Slate:Smoke;Trim=Ink;}
    if(District>=4 || Style==Machiya){Wall=Draw.RandHelper(2)?Ivory:FColor(180,147,107);Trim=Timber;}
}

void FBuilding::Drum(double A,double B,double H,double Bottom,double Top,double Height,FColor Color)
{
    const auto Center=At(A,B,H);
    auto Point=[&](int I,double Radius,double Z){
        const double Angle=I*PI*.25;
        return Center+FVector(FMath::Cos(Angle)*Radius,FMath::Sin(Angle)*Radius,Z);
    };
    for(int I=0;I<8;++I){
        const auto P=Point(I,Top,Height),Q=Point(I+1,Top,Height);
        Mesh.Quad(Point(I,Bottom,0),Point(I+1,Bottom,0),Q,P,Color);
        const auto Lid=Center+FVector(0,0,Height);
        Mesh.Quad(P,Q,Lid,Lid,Color);
    }
}

void FBuilding::Roof(double Base)
{
    const double Depth=Front-Rear,Mid=(Front+Rear)*.5;
    if(Style==Machiya || Style==House || Style==Workshop){
        const double Rise=Style==Workshop?104.:FMath::Min(280.,Depth*.22);
        const double Ridge=Mid+((Lot.Seed&4)?.14:-.14)*Depth;
        const FColor Tile=Style==Machiya?Slate:Trim;
        for(int End:{-1,1}){
            const double Eave=End<0?Rear-25.:Front+66.;
            const auto L=At(-W-21.,Eave,Base),R=At(W+21.,Eave,Base);
            const auto A=At(-W-21.,Ridge,Base+Rise),B=At(W+21.,Ridge,Base+Rise);
            Mesh.Quad(L,R,B,A,Tile);
            Box(0,Eave,Base-5.,2*W+45.,12,17,Trim);
            const double Side=End*(W+2.);
            const auto Tip=At(Side,Ridge,Base+Rise);
            Mesh.Quad(At(Side,Rear,Base-2.),At(Side,Front,Base-2.),Tip,Tip,Wall);
            if(Detail)for(double Rib=-W;Rib<W;Rib+=Style==Workshop?61.:38.){
                Mesh.Quad(At(Rib,Eave,Base+1.),At(Rib+3.,Eave,Base+1.),
                    At(Rib+3.,Ridge,Base+Rise+1.),At(Rib,Ridge,Base+Rise+1.),Slate);
            }
        }
        Box(0,Ridge,Base+Rise,2*W+56.,25,15,Ink);
        return;
    }
    Box(0,Mid,Base,2*W+6.,Depth+8.,20,Smoke);
    for(int Side:{-1,1}){
        Box(Side*(W-7.),Mid,Base+27.,14,Depth,42,Wall);
        Box(0,Side>0?Front-7.:Rear+7.,Base+27.,2*W,14,42,Wall);
    }
    Box(W*.39,Mid,Base+121.,W*.51,287,227,Wall);
    Box(W*.39,Mid,Base+239.,W*.51+19.,307,13,Trim);
    if(Lot.Seed&8){
        Box(-W*.49,Mid,Base+61.,126,126,104,Slate);
        Drum(-W*.49,Mid,Base+113.,85.,85.,148.,Steel);
        Drum(-W*.49,Mid,Base+261.,90.,61.,22.,Ivory);
    }
    if(Detail){
        Box(W*.39,Mid+145.,Base+110.,93,7,202,Slate);
        Box(W*.49,Mid,Base+363.,5,5,236,Ink);
        for(int I=0;I<4;++I)Box(W*.49,Mid,Base+420.+I*17.,98.-I*12.,4,4,Steel);
    }
}

FString FBuilding::Ad() const
{
    // Categories track the art sheet, independent of the simulation's trade IDs.
    constexpr int Index[]={
        0,5,19,12,13,45,18,23,15,29,19,12,27,44,33,17,4,20,34,1,
        25,25,35,24,19,25,30,30,26,26,30,31,31,31,32,31,42,31,
        43,46,32,35,35,35,41,41,28,30,18,18,22,35,22,22,22,31,
        7,3,6,9,8,10,2,11,16,13,17,14,17,15,15,14,4,39,39,13,11,39,16,46,19,29
    };
    static_assert(UE_ARRAY_COUNT(Index)==TradeCount);
    return FString::Printf(TEXT("Ad%d"),Trade<0?36:Index[Trade]);
}

void FBuilding::Tower()
{
    if(Mesh.CollisionOnly)return;
    const double Depth=Front-Rear,Mid=(Front+Rear)*.5;
    const FColor Glazing[]={{46,76,95},{58,93,108},{48,58,79},{40,59,66},{99,118,131},{71,79,90}};
    const FColor GlassTone=Glazing[Scheme%6];
    const FColor Stone=Scheme%3==0?Ivory:Scheme%3==1?Trim:Steel;
    const bool Fins=Scheme%2==0;
    const int Podium=FMath::Min(6,2+Scheme%5);
    const int Split=Scheme%4==1?FMath::Max(Podium+1,Levels*2/3):Levels;
    const int Tiers[]={1,Podium,Split,Levels};
    double LastWidth=W,LastDepth=Depth;
    for(int Tier=0;Tier<3;++Tier){
        const int Count=Tiers[Tier+1]-Tiers[Tier];if(!Count)continue;
        const double Scale=Tier==0?1.:Tier==1?.86:.68;
        LastWidth=W*Scale;LastDepth=Depth*(Tier==0?1.:Tier==1?.88:.75);
        const double Base=339.+(Tiers[Tier]-1)*302.,H=Count*302.;
        Box(0,Mid,Base+H*.5,2*LastWidth,LastDepth,H,GlassTone);
        Box(0,Mid,Base+H-12.,2*LastWidth+11.,LastDepth+10.,24,Stone);
        // Planar spandrels and continuous fins keep even a fifty-storey
        // elevation inexpensive. The silhouette is shared at every distance.
        for(int Axis=0;Axis<2;++Axis)for(int S:{-1,1}){
            const double Half=Axis?LastDepth*.5:LastWidth;
            const auto N=(Axis?X:Y)*S,T=FVector::UpVector.Cross(N),Z=FVector::UpVector;
            const auto O=At(0,Mid,Base)+N*((Axis?LastWidth:LastDepth*.5)+1.);
            auto Panel=[&](double A,double B,double Low,double High,FColor Color,double Lift){
                const FVector P=O+N*Lift;
                Mesh.Quad(P+T*A+Z*Low,P+T*B+Z*Low,P+T*B+Z*High,P+T*A+Z*High,Color);
            };
            for(int I=0;I<Count;++I){
                const double L=I*302.;
                Panel(-Half,Half,L,L+(Fins?32.:86.),Stone,0.);
                if((I*13+S+Axis+Scheme+2)%4==0){
                    const double A=Half*(.21*((I*7+Axis+Scheme)%7)-.70);
                    Panel(A,A+Half*.37,L+95.,L+265.,District==1?FColor(234,178,123):FColor(128,161,177),.4);
                }
                if(Detail && Tier==0)Panel(-Half,Half,L+238.,L+246.,Trim,.4);
            }
            const int Bays=FMath::Clamp(int(Half/(Fins?75.:142.)),3,14);
            for(int J=0;J<=Bays;++J){
                const double A=FMath::Lerp(-Half+13.,Half-13.,double(J)/Bays);
                const double T0=J==0 || J==Bays?12.:Fins?8.:2.;
                Panel(A-T0,A+T0,0.,H-16.,Stone,1.);
            }
        }
        if(District==1 || Scheme%4==0)Tube(0,Mid+LastDepth*.5+9.,Base+H-31.,LastWidth*2,5,8,Light);
    }
    const double RoofZ=339.+302.*(Levels-1);
    const double Crown=Levels>25?520.:210.;
    Box(0,Mid,RoofZ+Crown*.5,LastWidth*1.15,LastDepth*.57,Crown,Stone);
    if(Scheme%3!=2){
        const double Height=Levels>25?1090.:430.;
        Box(0,Mid,RoofZ+Crown+Height*.5,18,18,Height,Steel);
        Box(0,Mid,RoofZ+Crown+Height*.18,61,61,Height*.36,Trim);
        Tube(0,Mid,RoofZ+Crown+Height,19,19,24,Red);
    }else{
        Box(0,Mid,RoofZ+Crown,LastWidth*1.22,LastDepth*.6,35,Trim);
        Tube(0,Mid,RoofZ+Crown+19,LastWidth*1.2,LastDepth*.58,9,Light);
    }
}

void FBuilding::SignsAbove()
{
    if(Mesh.CollisionOnly || Levels<2 || District>1)return;
    const bool Neon=District==1;
    if(!Neon && Scheme%3==0)return;
    const double Top=339.+302.*(FMath::Min(Levels,HighRise?2+Scheme%5:Levels)-1);
    const int Count=FMath::Clamp(int((Top-332.)/226.),1,Neon?6:3);
    const int Side=(Lot.Seed&1)?-1:1;
    const double A=Side*(W-78.),B=Front+134.;
    const FColor Tints[]={{250,54,106},{76,199,248},{255,181,55},{138,108,246},{82,244,187}};
    // One double-sided directory per building, with separate tenant blades.
    Box(A,B,346.+Count*113.,26.,116.,Count*226.,Ink);
    for(int J=0;J<Count;++J){
        const double H=459.+J*226.;
        const FColor Tint=Neon?Tints[(Scheme+J)%5]:Highlight;
        Box(A,Front+62.,H,11,130,13,Steel);
        Tube(A,B,H-107.,29,118,9,Tint);
        const FString Graphic=J==0 && Lot.Shop?Ad():FString::Printf(TEXT("Ad%d"),int((Scheme*7+J*13+(uint32(Lot.Seed)>>16))%48));
        if(Detail)for(int Face:{-1,1})Mesh.Print(At(A+Face*14.,B,H),X*Face,109,163,Graphic);
        else Box(A,B,H,28,109,163,J%2?Accent:Tint);
    }
    Tube(A,B+59.,346.+Count*113.,24,4,Count*226.,Light);
    if(Top<815. || (!Neon && Scheme%2))return;
    // Offset a billboard so open windows and the address strip remain visible.
    const double Span=FMath::Min(W*.65,Neon?349.:260.),H=Span*1.5;
    const double L=-Side*W*.54,Bottom=385.;
    Box(L,Front+103.,Bottom+H*.5,Span+21,20,H+22,Ink);
    for(double V:{Bottom+12.,Bottom+H-12.})Box(L,Front+51.,V,Span*.66,100.,12,Steel);
    for(int J:{-1,1})Tube(L+J*(Span*.5+7.),Front+115.,Bottom+H*.5,5,6,H+18,Light);
    if(Detail)Mesh.Print(At(L,Front+115.,Bottom+H*.5),Y,Span,H,Lot.Shop?Ad():FString::Printf(TEXT("Ad%d"),(Scheme*7+24)%48));
    else Box(L,Front+115.,Bottom+H*.5,Span,2,H,Accent);
    if(Neon)for(int J=0;J<=Count;++J){
        const double V=342.+J*226.;
        Tube(0,Front+98.,V,2*W,4,6,J%2?Light:Highlight);
        for(int S:{-1,1})Box(S*(W-6.),Front+48.,V,6,101,6,Trim);
    }
}

void FBuilding::Porch()
{
    if(District<2 || Lot.Shop)return;
    const bool Country=District>=4 || Style==Machiya;
    const double Door=(Lot.Seed&1?1.:-1.)*W*.48;
    // Deep eaves, rain chains and a sheltered timber entry give the house
    // a distinct threshold while leaving the lane and the garden paths open.
    if(Country){
        Box(0,Front+72.,249.,W*2+32.,144.,13.,Slate);
        Box(0,Front+139.,242.,W*2+33.,12.,13.,Timber);
        for(int S:{-1,1})Box(S*(W-19.),Front+119.,122.,14,14,244,Timber,true);
        for(int S:{-1,1})Box(Door+S*95.,Front+111.,119.,9,9,238,Cedar,true);
        Box(Door,Front+64.,9.,209,125,17,Oak);
        if(Detail){
            for(int J=-5;J<=5;++J)Box(-Door+J*W*.07,Front+27.,149.,6,6,143,Cedar);
            Lantern(Door-71.,Front+105.,235.,Glow);
            for(double A=-W;A<W;A+=49.)Box(A,Front+79.,257.,6,134,5,Smoke);
            for(int S:{-1,1}){
                Box(S*(W-7.),Rear-7.,163.,11,11,326,Cedar);
                Box(S*W*.38,Rear-10.,155.,6,8,107,Timber);
            }
        }
    }else if(Detail){
        Box(Door,Front+124.,27.,109,16,6,Steel);
        for(int J:{-1,1})Box(Door+J*48.,Front+124.,17.,6,6,25,Steel);
        Box(-Door,Rear-7.,152.,7,8,107,Steel);
    }
    if(Detail){
        const double A=Door+(Door>0?-1.:1.)*108.;
        Box(A,Front+16.,163.,56,5,29,Ink);
        Label(A,Front+19.,163.,47,15,FString::Printf(TEXT("%d-%d"),Scheme+1,int(uint32(Lot.Seed)%69)+1),Paper);
    }
}

// The public lane often passes a shop sideways. Continue the fascia around the
// corner, group windows into bays and reserve the rear bay for building services.
// Everything stays within the 34 cm side setback, including the window hoods.
void FBuilding::SideElevation(int Side)
{
    const double Depth=Front-Rear;
    const bool Wood=Style==Machiya || District==2 || District>=4;
    const bool NightStreet=District==1;
    const int Variant=(Scheme+(Side>0?3:0)+Arrangement)%7;
    const FColor Frame=Wood?Timber:Trim;
    auto Face=[&](double Out,double B,double Z,double Thick,double Length,double H,FColor Tint){
        Box(Side*(W+Out),B,Z,Thick,Length,H,Tint);
    };
    const double Mid=(Front+Rear)*.5;
    Face(2,Mid,32,4,Depth,64,Frame);
    Face(4,Mid,65,8,Depth,4,Wood?Oak:Steel);
    if(Lot.Shop){
        Face(3,Mid,286,6,Depth,59,Wood?Timber:Accent);
        Face(9,Mid,319,18,Depth,9,Frame);
        if(NightStreet)Tube(Side*(W+9.),Mid,258,5,Depth,5,Light);
    }
    const double FrontBay=Front-Depth*.15;
    const int Bays=FMath::Clamp(int(Depth/286.),3,6);
    const double Pitch=Depth*.70/Bays;
    for(int I=0;I<Bays;++I){
        const double B=FrontBay-I*Pitch;
        if(Lot.Shop && I==0){
            const double H=Wood?163.:181.,L=H*2./3.;
            Face(7,B,155,14,L+14.,H+14.,Frame);
            if(Detail){
                Face(15,B,155,3,L+5.,H+5.,Ivory);
                Mesh.Print(At(Side*(W+18.),B,155),X*Side,L,H,Ad());
                Mesh.Sign(At(Side*(W+8.),Front-Depth*.32,286),X*Side,Depth*.53,28,Lot.Name.ToUpper(),Paper);
                Face(15,B,159.+H*.5,30,L+23.,8,Frame);
                Tube(Side*(W+25.),B,153.+H*.5,7,L*.90,3,NightStreet?Light:Glow);
            }
            continue;
        }
        const double Span=Pitch*(Wood?.72:Variant%2?.81:.65);
        const double H=Wood?118.:Variant%3==0?76.:131.;
        const double Z=Wood?151.:Variant%3==0?187.:157.;
        Face(5,B,Z,10,Span+9,H+12,Frame);
        Face(11,B,Z,4,Span,H,Variant==4 && I==1?Highlight:Glass);
        Face(10,B,Z-H*.5-5.,20,Span+15.,7,Frame);
        if(!Detail)continue;
        Face(15,B,Z+H*.5+8.,30,Span+24.,8,Frame);
        Face(15,B,Z,4,5,H,Frame);
        if(Wood){
            for(int J=-3;J<=3;++J)if(J)Face(17,B+J*Span*.13,Z,6,5,H,Cedar);
            Face(17,B,Z+H*.24,6,Span,5,Cedar);
        }else if((Variant+I)%3==0){
            Face(15,B,Z+H*.19,4,Span,H*.62,Steel);
            for(int J=0;J<5;++J)Face(18,B,Z+H*(.48-.14*J),4,Span,3,Smoke);
        }else{
            Face(14,B+Span*.31,Z,2,Span*.3,H-4.,I%2?Ivory:Highlight);
            Face(16,B,Z+H*.27,4,Span,4,Steel);
        }
    }
    if(!Detail)return;
    const double Service=Rear+Depth*.103;
    Face(7,Rear+21.,167.,11,11,334,Frame);
    Face(4,Rear+21.,277.,9,19,6,Steel);
    if(!Lot.Shop && (Wood || Variant%2==0)){
        // A wall-trained vine occupies a single trellis, leaving the lane open.
        Face(12,Service,20,24,101,40,Cedar);
        for(int J=-1;J<=1;++J)Face(10,Service+J*38.,126,5,4,179,Timber);
        for(int J=0;J<5;++J)Face(10,Service,55+J*39.,6,89,4,Timber);
        const FColor Leaves[]={{57,97,72},{86,127,77},{112,146,83}};
        for(int J=0;J<10;++J){
            const double B=Service+FMath::Sin((J+Variant)*1.27)*25.;
            Face(18,B,44+J*18.,17,39-(J%3)*7.,33,Leaves[(J+Variant)%3]);
            if(District==5 && J%2)Face(27,B+7.,52+J*18.,5,11,9,{229,166,183});
        }
    }else{
        Face(8,Service,98,7,7,196,Steel);
        Face(14,Service,143,23,35,49,Ivory);
        Face(27,Service,149,3,22,14,Smoke);
        if(!Mesh.Display(TEXT("Street"),Lot.Seed,At(Side*(W+17.),Service,189.),X*Side,{32.,90.,64.},1.f,TEXT("OutdoorCondenser"))){
            Face(14,Service,220,27,108,63,Ivory);
            for(int J=-2;J<=2;++J)Face(29,Service,220.+J*8.,3,85,4,Steel);
        }
        for(int S:{-1,1})Face(16,Service+S*19.,185,32,6,8,Frame);
    }
}

void FBuilding::BalconyLife(double Base,double Offset,double Half,int Floor)
{
    const int Dressing=(Floor*5+Scheme+Arrangement)%7;
    const double S=(Floor+Scheme)%2?1.:-1.;
    const double Unit=Offset+S*(Half-65.);
    Box(Unit,Front+34.,Base+44.,81,46,59,Ivory);
    for(int I=0;I<4;++I)Box(Unit,Front+58.,Base+29.+I*9.,60,3,3,Smoke);
    if(Dressing==0)return;
    const double A=Offset-S*(Half-115.);
    if(Dressing==1 || Dressing==4){
        for(int I=-1;I<=1;++I)Pot(A+I*53.,Front+54.,Base+8.,I==0?128.:82.,I+1);
        return;
    }
    if(Dressing==2){
        // A futon folded over the railing, with a contrasting bound hem.
        Box(A,Front+89.,Base+104.,148,21,12,Ivory);
        Box(A,Front+98.,Base+67.,148,5,76,Ivory);
        Box(A,Front+101.,Base+37.,148,2,6,Highlight);
        return;
    }
    Box(A,Front+66.,Base+197.,191,4,4,Steel);
    for(int J:{-1,1})Box(A+J*93.,Front+36.,Base+197.,4,60,4,Steel);
    for(int J=-1;J<=1;++J){
        const double P=A+J*59.;
        const FColor Cloth=J==0?Ivory:Stock[(Dressing+Floor+J+7)%7];
        if((J+Dressing)%2){
            Box(P,Front+66.,Base+192.,3,3,10,Steel);
            Box(P,Front+66.,Base+156.,35,3,62,Cloth);
            Box(P,Front+66.,Base+176.,53,4,19,Cloth);
        }else{
            Box(P,Front+66.,Base+154.,43,4,87,Cloth);
            Box(P,Front+69.,Base+119.,43,2,5,Highlight);
        }
    }
}

void FBuilding::UpperFloors()
{
    const double Depth=Front-Rear,Mid=(Front+Rear)*.5,Height=(Levels-1)*302.;
    Roof(339.+Height);
    if(Levels==1)return;
    Box(0,Mid,339.+Height*.5,2*W,Depth,Height,Wall);
    const bool Balcony=Style==Apartment || Style==Terrace;
    const int Bays=FMath::Clamp(FMath::RoundToInt(W/160.),2,5);
    const double Pitch=(2*W-96.)/Bays;
    FRandomStream Draw(Lot.Seed^0x729c3021);
    const bool OfficeGlass=Style==Office;
    for(int Floor=1;Floor<Levels;++Floor){
        const double Base=339.+(Floor-1)*302.;
        const double PaneHeight=OfficeGlass?209.:Balcony?204.:147.;
        const double Center=Base+(Balcony?112.:151.);
        const FColor Tint=Floor%2?Glass:FColor(77,104,115);
        for(int Side:{-1,1}){
            const double Face=Side>0?Front:Rear;
            const double Span=OfficeGlass?2*W-54.:2*W-106.;
            Box(0,Face+Side*3.,Center,Span,6,PaneHeight,Tint);
            Box(Side*(W+2.),Mid,Base+157.,5,Depth*.62,OfficeGlass?167.:91.,Tint);
            if(Detail){
                Box(0,Face+Side*8.,Center+PaneHeight*.5+4.,Span+14.,12,10,Trim);
                Box(0,Face+Side*9.,Center-PaneHeight*.5-3.,Span+20.,17,8,Steel);
                for(int Bay=0;Bay<Bays;++Bay){
                    const double A=(Bay-(Bays-1)*.5)*Pitch;
                    if(Bay)Box(A-Pitch*.5,Face+Side*7.,Center,OfficeGlass?10.:44.,12,PaneHeight+3.,OfficeGlass?Trim:Wall);
                    Box(A,Face+Side*9.,Center,5,9,PaneHeight,Steel);
                    if(Style==Machiya || Style==Workshop){
                        for(int Slat=-4;Slat<=4;++Slat)
                            Box(A+Slat*Pitch*.085,Face+Side*12.,Center,6,6,PaneHeight,Trim);
                    }else if(Draw.RandHelper(3)){
                        const double Width=Pitch*Draw.FRandRange(.15f,.39f);
                        Box(A+(Pitch-Width)*.5-24.,Face+Side*7.,Center,Width,2,PaneHeight-4.,Draw.RandHelper(3)?Ivory:Glow);
                    }
                }
                for(int Bay=-2;Bay<=2;++Bay)
                    Box(Side*(W+5.),Mid+Bay*Depth*.13,Base+157.,7,OfficeGlass?12.:Depth*.064,OfficeGlass?169.:94.,OfficeGlass?Trim:Wall);
            }
        }
        if(Balcony){
            const double Half=(Scheme%3==0?.67:Scheme%3==1?.83:1.)*(W-26.);
            const double Offset=(Arrangement%2?1.:-1.)*(W-26.-Half);
            const bool OpenRails=(Scheme+Arrangement)%3==1;
            Box(Offset,Front+45.,Base,2*Half,96,14,Wall);
            if(!OpenRails)Box(Offset,Front+89.,Base+48.,2*Half,8,82,Style==Terrace?Trim:Steel);
            else for(int I=1;I<=4;++I)Box(Offset,Front+89.,Base+I*19.,2*Half,5,5,Trim);
            Box(Offset,Front+89.,Base+103.,2*Half+4.,10,5,Ink);
            for(int Bay=0;Bay<=Bays;++Bay)Box(Offset+Half*(2.*Bay/Bays-1.),Front+89.,Base+55.,6,8,98,Ink);
            for(int Side:{-1,1})Box(Offset+Side*(Half-2.),Front+46.,Base+53.,7,86,96,Steel);
            if(Detail){
                BalconyLife(Base,Offset,Half,Floor);
            }
        }else{
            Box(0,Front+11.,Base+289.,2*W+10.,27,13,Trim);
        }
    }
    if(Detail)for(int Side:{-1,1})Box(Side*(W-13.),Rear-7.,(339.+Height)*.5,9,9,339.+Height,Smoke);
}

void FBuilding::Pot(double A,double B,double Base,double Scale,int Variety)
{
    const FColor Leaf[]={FColor(76,118,78),FColor(96,138,80),FColor(55,97,75)};
    Box(A,B,Base+Scale*.16,Scale*.52,Scale*.52,Scale*.32,Variety%2?Ivory:FColor(163,90,62));
    Box(A,B,Base+Scale*.31,Scale*.57,Scale*.57,Scale*.07,Timber);
    for(int J=-1;J<=1;++J){
        const double H=Scale*(J==0?.64:.44);
        Box(A+J*Scale*.18,B,Base+Scale*.32+H*.5,Scale*.22,Scale*.38,H,Leaf[(Variety+J+3)%3]);
        if(Trade==Flowers && Variety%4)
            Box(A+J*Scale*.18,B,Base+Scale*.32+H,Scale*.18,Scale*.23,Scale*.19,Stock[(Variety+J+7)%7]);
    }
}

void FBuilding::ClosedFront()
{
    // These are closed storefronts. A low continuous railing marks the
    // frontage so a recessed display never reads as an accessible doorway.
    if(Mesh.Dress && District<2 && (Lot.Seed&1) && Front-Rear>420. && W>235.){
        const int Bays=FMath::Clamp(FMath::FloorToInt(W*2./480.),1,4);
        const double Width=W*2./Bays;
        Box(0,(Front+Rear-216.)*.5,169.5,W*2,Front-Rear-216.,339,Wall);
        Box(0,Front-108.,8.,W*2,216,16,Trim);
        Box(0,Front-108.,329.,W*2,216,20,Trim);
        for(int I=0;I<=Bays;++I){
            const double A=-W+Width*I;
            Box(A,Front-108.,161.,15,216,318,Wall);
            Box(A,Front,45.,9,9,90,Steel);
            if(I<Bays)Mesh.Display(TEXT("Shopfronts"),HashCombineFast(Lot.Seed,I),At(A+Width*.5,Front-108.,16),Y,
                {204.,Width-22.,300.},1.1f);
        }
        Box(0,Front,92.,W*2,7,6,Steel);
        Box(0,Front,44.,W*2,5,4,Steel);
        return;
    }
    Box(0,(Front+Rear)*.5,169.5,2*W,Front-Rear,339,Wall,true);
    Box(0,Front+2.,33.,2*W,6,66,Trim);
    const bool Garage=Style==Workshop;
    const double Door=(Lot.Seed&1?1.:-1.)*W*.48;
    const bool Country=District>=4 || Style==Machiya;
    const int Entry=(Scheme+SignType)%4;
    const FColor Panel=Entry==0?Cedar:Entry==1?Slate:Entry==2?Trim:Timber;
    if(!Country && Entry!=0){
        // A vertical panel ties the entry canopy to the upper wall.
        Box(Door,Front+2.,160.,231,4,320,Panel);
        Box(Door,Front+39.,246.,248,80,16,Panel);
        if(Entry==2)Box(-Door,Front+16.,226.,W*.9,34,9,Trim);
    }else if(!Country)Box(0,Front+48.,248.,W*1.95,101,14,Trim);
    Box(Door,Front+5.,115.,152,13,230,Trim);
    Box(Door,Front+13.,113.,120,5,210,Entry==0?Timber:Ink);
    Box(-Door,Front+4.,Garage?116.:148.,W*.85,9,Garage?232.:137.,Garage?Smoke:Glass);
    Box(0,Rear-3.,153.,W*1.2,6,106,Glass);
    if(!Detail)return;
    Box(Door+37.,Front+19.,102.,5,5,41,Steel);
    Box(Door+96.,Front+9.,134.,34,21,26,Red);
    Box(Door+96.,Front+21.,141.,25,2,3,Ink);
    Box(Door,Front+23.,225.,45,27,9,Glow);
    Box(Door,Front+51.,8.,179,98,16,Smoke);
    if(Country || Entry==0){
        for(int I=-3;I<=3;++I)Box(Door+I*13.,Front+16.,122.,6,3,158,Cedar);
    }else if(Entry==1){
        Box(Door-11.,Front+16.,121.,82,2,177,Glass);
        for(int I=-2;I<=2;++I)Box(Door-11.,Front+18.,121.+I*31.,83,4,5,Steel);
    }else{
        Box(Door-9.,Front+16.,116.,87,3,196,Entry==2?Cedar:Slate);
        Box(Door-39.,Front+18.,125.,12,2,153,Highlight);
        for(int I=-2;I<=2;++I)Box(Door+1.,Front+18.,119.+I*31.,62,2,2,Ink);
    }
    if(Garage){
        for(int I=1;I<=16;++I)Box(-Door,Front+11.,I*13.,W*.85,2,2,Slate);
        Box(-Door,Front+15.,235.,W*.89,28,25,Trim);
    }else{
        Box(-Door,Front+11.,148.,8,9,139,Steel);
        Box(-Door,Front+15.,77.,W*.88,28,8,Trim);
        Box(-Door,Front+9.,148.,W*.85,7,5,Trim);
        if(!Country && Entry==1){
            // Slatted rain shutter partly drawn over the living room.
            const double H=Scheme%2?81.:42.;
            Box(-Door,Front+17.,218.-H*.5,W*.86,6,H,Steel);
            for(double Z=216.;Z>218.-H;Z-=9.)Box(-Door,Front+21.,Z,W*.86,3,2,Smoke);
        }else if(!Country && Entry==3){
            for(int I=-4;I<=4;++I)Box(-Door+I*W*.087,Front+19.,148.,9,14,139,Oak);
        }
        if(Arrangement%3==0){
            Box(-Door,Front+27.,58.,W*.56,34,23,Panel);
            for(int J=-2;J<=2;++J)Box(-Door+J*W*.11,Front+27.,76.,W*.10,29,21,J%2?FColor(75,119,71):FColor(114,146,88));
        }else if(Arrangement%3==1)Pot(-Door,Front+55.,0.,137.,Entry);
        else for(int I:{-1,1})Pot(-Door+I*W*.18,Front+55.,0.,I<0?116.:76.,I+1);
    }
    Box(W*.58,Rear-18.,45.,94,36,82,Ivory);
    for(int J=0;J<6;++J)Box(W*.58,Rear-37.,25.+J*8.,70,3,3,Smoke);
}

void FBuilding::Lantern(double A,double B,double Top,FColor Color)
{
    Box(A,B,Top-7.,4,4,14,Ink);
    Drum(A,B,Top-74.,16.,23.,19.,Color);
    Drum(A,B,Top-55.,23.,23.,26.,Color);
    Drum(A,B,Top-29.,23.,16.,16.,Color);
    for(double Z:{-75.,-14.})Box(A,B,Top+Z,29,29,6,Ink);
    if(Trade==Ramen || Trade==Izakaya)
        for(double Z:{-61.,-27.})Drum(A,B,Top+Z,23.5,23.5,2.,Paper);
}

void FBuilding::ShopSign()
{
    const bool Traditional=Style==Machiya || (District!=1 && (Trade==Soba || Trade==Izakaya || Trade==Sushi || Trade==Tea));
    const int Face=Traditional?0:District==1?4+SignType%2:SignType;
    const FColor Fascia=Face==0?Timber:Face==2?Ivory:Face==5?Ink:Accent;
    Box(0,Front+12.,289.,2*W,28,96,Fascia);
    Box(0,Front+26.,337.,2*W+10.,54,9,Trim);
    Box(0,Front+23.,241.,2*W,38,5,Highlight);
    if(Face==0){
        if(!Mesh.Display(TEXT("Market"),Lot.Seed,At(0,Front+18.,199.),Y,{6.,245.,43.},1.f,TEXT("TeaHouseCurtains")))
            for(int I=-2;I<=2;++I)Box(I*49.,Front+18.,222.,46,3,36,Accent);
        Box(0,Front+18.,241.,261,6,5,Cedar);
        for(int S:{-1,1}){
            const double A=S*(W-69.);
            Box(A,Front+47.,253.,6,70,7,Ink);
            const bool NoodleLamp=Trade==Ramen && Mesh.Display(TEXT("Food"),Lot.Seed,At(A,Front+72.,186.),Y,{43.,43.,64.},1.f,TEXT("HangingRamenLantern"));
            if(!NoodleLamp && !Mesh.Display(TEXT("Market"),Lot.Seed,At(A,Front+37.,184.),-X,{58.,63.,70.},1.f,TEXT("LanternSideBracket")))
                Lantern(A,Front+72.,252.,Trade==Tea?Paper:Red);
            if(Detail)for(int J=0;J<7;++J)Box(S*(W-23.-J*13.),Front+15.,126.,5,7,223,Cedar);
        }
    }else if(Face==1 || Face==3){
        // Striped canvas shades or a taller single scalloped cafe canopy.
        for(int S:{-1,1}){
            const double A=S*133.,B=S*(W-7.);
            if(W>428. && Mesh.Display(TEXT("Market"),Lot.Seed,At((A+B)*.5,Front+69.,189.),Y,
                {111.,FMath::Abs(B-A),68.},1.f,TEXT("StripedShopAwning")))continue;
            const int Stripes=Detail?5+2*(Scheme%4):1;
            for(int I=0;I<Stripes;++I){
                const double L=FMath::Lerp(A,B,double(I)/Stripes),R=FMath::Lerp(A,B,double(I+1)/Stripes);
                const FColor Canvas=I%2 && Face==1?Ivory:Accent;
                const double Overhang=Face==1?98.:136.;
                Mesh.Quad(At(L,Front+16.,242.),At(R,Front+16.,242.),At(R,Front+Overhang,214.),At(L,Front+Overhang,214.),Canvas);
                Box((L+R)*.5,Front+Overhang,209.,FMath::Abs(R-L),4,Face==3?14.+6.*(I%2):10.,Canvas);
            }
        }
    }else if(Face==2){
        Box(0,Front+44.,244.,2*W,97,14,Paper);
        Box(0,Front+95.,246.,2*W,5,5,Accent);
        Box(0,Front+95.,239.,2*W,5,4,Highlight);
    }else{
        for(double H:{246.,332.})Tube(0,Front+33.,H,W*2,5,5,Light);
        for(int S:{-1,1}){
            Tube(S*(W-12.),Front+21.,127.,5,5,223,Light);
            if(Face==5)Tube(S*128.,Front+9.,125.,6,6,222,Highlight);
        }
    }
    if(!Detail)return;
    const double SignY=Front+31.;
    if(UsesChain(Lot)){
        const double Span=FMath::Min(490.,W*1.4);
        Mesh.Print(At(0,SignY,289.),Y,Span,FMath::Min(89.,Span*192./1024.),FString::Printf(TEXT("/Game/Motel/Atlas/T_ShopSign%02d"),Trade));
    }else{
        const bool Split=Scheme%3==0 && W>435.;
        Label(Split?-W*.31:0,SignY,289.,W*(Split?1.15:1.76),SignType%2?49.:39.,Lot.Name.ToUpper(),Face==2?Ink:Paper);
        if(Split){
            Box(W*.61,SignY-3.,289.,W*.63,4,67,Ink);
            Label(W*.61,SignY,289.,W*.56,21.,FString(Trades[Trade]).ToUpper(),Highlight);
        }
    }
    const double Board=-(Lot.Seed&1?1.:-1.)*(W-154.);
    const TCHAR* Stand=Trade==Bakery?TEXT("BakeryBreadBins"):TEXT("UmbrellaReturnStand");
    const bool Threshold=(Trade==Bakery || Scheme%5==0) && W>338. &&
        Mesh.Display(TEXT("Market"),Lot.Seed,At(Board,Front+55.,4.),Y,{76.,133.,150.},1.f,Stand);
    if(!Threshold && Scheme%3==0){
        // Cloth nobori on a weighted foot.
        Box(Board,Front+55.,8.,38,42,16,Steel);
        Box(Board,Front+55.,112.,3,3,221,Ink);
        Box(Board+31.,Front+55.,219.,68,3,3,Ink);
        Box(Board+33.,Front+55.,158.,58,2,114,Accent);
        Mesh.Print(At(Board+33.,Front+57.,162.),Y,54,81,Ad());
    }else if(!Threshold){
        Box(Board,Front+33.,76.,78,12,145,Timber);
        Box(Board,Front+33.,8.,91,48,14,Ink);
        Mesh.Print(At(Board,Front+40.,82.),Y,65,98,Ad());
        Label(Board,Front+41.,23.,61,10,TEXT("OPEN"),Paper);
    }
    const double Blade=(Lot.Seed&1?1.:-1.)*(W-26.);
    if(Trade==Barber && Mesh.Display(TEXT("Market"),Lot.Seed,At(Blade,Front+42.,95.),Y,{29.,29.,130.},1.f,TEXT("BarberSpiralPole"))){
        Box(Blade,Front+21.,156.,13,26,11,Ink);
        return;
    }
    if(Trade==Karaoke && Mesh.Display(TEXT("Market"),Lot.Seed,At(Blade,Front+61.,202.),X,{23.,77.,188.},1.f,TEXT("NeonKaraokeBlade"))){
        for(double Z:{233.,344.})Box(Blade,Front+14.,Z,11,29,7,Ink);
        return;
    }
    if(District<2 && Levels>=2)return;
    Box(Blade,Front+76.,326.,11,153,7,Ink);
    Box(Blade,Front+119.,273.,15,69,101,Accent);
    for(int S:{-1,1})Mesh.Print(At(Blade+S*9.,Front+119.,273.),X*S,61,92,Ad());
}

#include "MotelCityGoods.inl"
#include "MotelCityDining.inl"
#include "MotelCityRetail.inl"
#include "MotelCityShopfront.inl"
}

const TCHAR* CityTradeName(int Kind){
    return Kind>=0 && Kind<CityBuilding::TradeCount?CityBuilding::Trades[Kind]:TEXT("");
}
bool CityDiningTrade(int Kind){return CityBuilding::Food(Kind);}

void DrawDistantBuilding(FCityMesh& M,const FMotelCityLot& Lot)
{
    CityBuilding::FBuilding B(M,Lot);
    if(B.HighRise){
        B.Box(0,(B.Front+B.Rear)*.5,169.5,2*B.W,B.Front-B.Rear,339,B.Wall);
        B.Tower();B.SignsAbove();return;
    }
    const double Height=340.+302.*(B.Levels-1),Depth=B.Front-B.Rear,Mid=(B.Front+B.Rear)*.5;
    B.Box(0,Mid,Height*.5,2*B.W,Depth,Height,B.Wall);
    B.Box(0,Mid,Height+10,2*B.W+12,Depth+12,20,B.Trim);
    for(int Floor=1;Floor<B.Levels;++Floor)
        B.Box(0,Mid,485.+302.*(Floor-1),B.W*1.7,Depth+3,124,{77,100,116});
    if(Lot.Shop)B.Box(0,B.Front+6,271,B.W*1.95,18,65,B.Accent);
    B.SignsAbove();
}

#include "MotelShopCourts.inl"

FString CityLoftArt(const FMotelCityLot& Lot)
{
    FCityMesh Mesh;
    return CityBuilding::FBuilding(Mesh,Lot).Ad();
}

void DrawCityLoftFixture(FCityMesh& M,const FMotelCityLot& Lot,double A,double B,double Height,double Width,double Depth,int Facing,int Index,int Form)
{
    FMotelCityLot Local=Lot;
    Local.Center.Z+=Height;
    Local.Front=FVector::ForwardVector;
    CityBuilding::FBuilding(M,Local).Fixture(A,B,Width,Depth,Facing,Index,Form);
}

void DrawCityBuilding(FCityMesh& M,const FMotelCityLot& Lot)
{
    CityBuilding::FBuilding Building(M,Lot);
    if(Lot.Shop){
        Building.ShopShell();
        Building.Interior();
    }else{
        Building.ClosedFront();
        Building.Porch();
    }
    if(!M.CollisionOnly)for(int Side:{-1,1})Building.SideElevation(Side);
    if(Building.HighRise)Building.Tower();
    else if(!M.CollisionOnly)Building.UpperFloors();
    Building.SignsAbove();
}

