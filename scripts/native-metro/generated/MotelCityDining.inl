// Included in CityBuilding. Distances are centimetres. Each fixture kit has
// one blocking footprint. Plates, levers and other small pieces are visual.
namespace DiningRoom
{
const FColor Rice(249,242,221),Salmon(242,125,86),Tuna(182,44,57),Nori(37,54,43);
const FColor Matcha(115,156,72),Egg(251,186,47),Copper(188,98,53),Butter(242,183,100);
const FColor Lacquer(111,27,26),Brass(220,171,82),Charcoal(41,37,38),Foam(255,247,235);
const FColor Sweet[]={ {240,176,189},Rice,{153,190,109},{240,172,88},{144,91,65},{202,163,221} };

struct FRoom
{
    FBuilding& B;
    const int T,Mirror,Variant;
    const double W,D,Mid;
    const FColor Wood,Seat,Top;
    explicit FRoom(FBuilding& Shop)
        : B(Shop),T(Shop.Trade),Mirror((uint32(Shop.Lot.Seed)>>18)&1?1:-1),
          Variant(int((uint32(Shop.Lot.Seed)>>10)%37)),W(Shop.W),D(Shop.Front-Shop.Rear),
          Mid((Shop.Front+Shop.Rear)*.5),Wood(Variant%3==0?Cedar:Variant%3==1?Timber:Oak),
          Seat(Shop.Accent),Top(Variant%4==0?Ivory:Variant%4==1?Oak:Sweets(T)?Paper:Cedar) {}

    // One serving, centred on a 48 x 54 cm place setting. A kitchen puts
    // these on trays, a sweet shop stocks them in tiers, a dining room sets
    // them at individual seats. Use the same ingredients at all three scales.
    void Dish(double X,double Y,double Z,int Number)
    {
        if(!B.Detail)return;
        const int N=Number+Variant;
        const FVector Serving=B.At(X,Y,Z);
        const uint32 Meal=HashCombineFast(B.Lot.Seed,GetTypeHash(Serving));
        if(B.Mesh.Dress && Meal%3!=0){
            const TCHAR* Menu=TEXT("Food");
            const TCHAR* Item=nullptr;
            switch(T){
            case Tea:Menu=TEXT("TeaRoom");break;
            case Cafe:case Coffee:case Bakery:case Melonpan:Menu=TEXT("Bakeshop");break;
            case Bento:if(Meal&1)Item=TEXT("StationBento|OnigiriPair");else Menu=TEXT("LunchBoxes");break;
            case Gelato:Item=TEXT("MilkSoftServe|MatchaParfait");break;
            case Sushi:Item=TEXT("SushiSamplerBoard");break;
            case Soba:case Udon:Item=TEXT("UdonCounterBowl");break;
            case Ramen:Item=TEXT("MisoRamenSet");break;
            case Gyoza:Item=TEXT("BambooGyozaSteamer");break;
            case Curry:case Tonkatsu:Item=TEXT("KatsuCurryPlate");break;
            case Yakitori:case Izakaya:Item=TEXT("YakitoriGrill|SakeSet");break;
            case Okonomiyaki:Item=TEXT("TakoyakiBoat");break;
            case Wagashi:case Mochi:Item=TEXT("TaiyakiTray|HanamiDango|GreenTeaService");break;
            default:if(Sweets(T))Menu=TEXT("Desserts");break;
            }
            if((Item || FCString::Strcmp(Menu,TEXT("Food"))!=0)
                && B.Mesh.Display(Menu,Meal,Serving,B.Y,{46.,43.,32.},1.12f,Item))return;
        }
        const FColor Bowl=N%3==0?Glass:N%3==1?Ivory:Lacquer;
        auto Q=[&](double A,double V,double H,double SX,double SY,double SZ,FColor C){
            B.Box(X+A,Y+V,Z+H+SZ*.5,SX,SY,SZ,C);
        };
        auto O=[&](double A,double V,double H,double R,double End,double Height,FColor C){
            B.Drum(X+A,Y+V,Z+H,R,End,Height,C);
        };
        if(T==Tea || T==Coffee || T==Cafe){
            O(0,0,0,13,16,2,Ivory);
            O(0,0,2,6,9,11,T==Tea?Bowl:Paper);
            O(0,0,13,8,8,.6,T==Tea?Matcha:Timber);
            if(T!=Tea){
                Q(10,0,5,5,4,6,Paper);
                O(0,0,13.65,4,4,.4,Foam);
            }
            Q(-17,-2,0,9,23,1,Wood);
            Q(-17,-2,1,7,12,4,T==Tea?Sweet[N%6]:Butter);
            return;
        }
        Q(0,0,0,45,49,2,T==Sushi || T==Unagi?Charcoal:Sweets(T)?Ivory:Wood);
        if(T==Bento || T==Unagi){
            Q(0,0,2,37,39,6,Lacquer);
            Q(0,0,8,33,35,2,Rice);
            if(T==Bento){
                O(-8,-8,10,3,3,2,Red);
                Q(0,0,10,1,34,1,Ink);Q(8,1,10,15,1,1,Ink);
                Q(8,-8,10,12,14,3,N%2?Salmon:Egg);
                for(int I=0;I<3;++I)Q(4+I*4,8,10,4,11,4,Stock[(I+N)%7]);
                Q(-8,10,10,12,8,3,Nori);
            }else for(int I=-1;I<=1;++I){
                Q(0,I*11,10,29,9,4,Copper);
                for(int J=-2;J<=2;++J)Q(J*5,I*11,14,1.5,8,.7,Timber);
            }
        }else if(T==Sushi){
            for(int I:{-1,1})for(int J:{-1,1}){
                const FColor Fish[]={Salmon,Tuna,Egg,Paper};
                Q(I*9,J*10,2,12,15,6,Rice);
                Q(I*9,J*10,8,14,18,4,Fish[(N+(I+1)+(J+1)/2)%4]);
                Q(I*9,J*10,12,15,2,.6,J<0?Nori:Ivory);
            }
        }else if(T==Yakitori || T==Izakaya){
            for(int I=-1;I<=1;++I){
                Q(I*11,0,3,1.4,44,1.4,Butter);
                for(int J=-2;J<=1;++J)
                    Q(I*11,J*7,4,9,7,7,J==0?Matcha:(I+N)%2?Copper:Gold);
            }
        }else if(T==Okonomiyaki){
            O(0,0,2,18,18,6,Butter);O(0,0,8,18,17,1,Timber);
            for(int I=-2;I<=2;++I)Q(I*5,0,9,1.6,31-FMath::Abs(I)*3,1,Rice);
            for(int I=-2;I<=2;++I)Q(I*4,I*I-3,10,3,3,1,Matcha);
        }else if(T==Gyoza || T==Tonkatsu || T==Tempura || T==Curry){
            O(0,0,2,16,21,4,Paper);
            if(T==Curry){O(0,0,6,19,19,1,Copper);O(-8,0,7,10,5,5,Rice);Q(11,3,7,4,6,2,Tuna);}
            else if(T==Gyoza)for(int I=-2;I<=2;++I){
                O(I*6,I*I-5,6,5,4,5,Butter);Q(I*6,I*I-5,11,2,8,1,Rice);
            }else{
                Q(-8,0,6,11,22,4,Matcha);
                for(int I=-2;I<=2;++I){
                    Q(4,I*6,6,19-FMath::Abs(I)*2,5,6,T==Tonkatsu?Copper:Butter);
                    Q(T==Tonkatsu?4:13,I*6,12,T==Tonkatsu?3:5,4,1,T==Tonkatsu?Timber:Salmon);
                }
            }
        }else if(T==Ramen || T==Soba || T==Udon){
            const FColor Broth[]={Copper,{226,200,153},Timber,Gold};
            O(0,0,2,8,18,12,Bowl);O(0,0,14,16,16,.8,Broth[Variant%4]);
            for(int I=-2;I<=2;++I)Q(I*2,0,15,1.3,17-I,1,T==Soba?Oak:T==Udon?Rice:Butter);
            Q(-9,-4,15,8,3,9,Nori);O(8,4,15,5,5,2,Rice);O(8,4,17,2.8,2.8,.6,Egg);
            O(-2,9,15,5,5,2,T==Ramen?Salmon:Matcha);
            if(N%3==0)for(int I=-1;I<=1;++I)Q(5+I*3,-8,15,2,7,2,Matcha);
            else if(N%3==1){O(5,-8,15,4,4,1,Rice);O(5,-8,16,2,2,.5,Salmon);}
            else Q(5,-8,15,11,6,2,Butter);
            for(int I:{0,3})Q(21-I,0,2,1,39,1,Timber);
        }else if(T==Gelato || T==FruitParlor || T==Crepes){
            O(0,0,2,T==Crepes?2:8,13,16,T==Crepes?Butter:Glass);
            for(int I=0;I<3;++I)O(I==0?-6:6,I==2?5:-4,18,7,5,7,Sweet[(N+I)%6]);
            Q(-4,3,19,5,3,16,T==Gelato?Butter:Salmon);
        }else if(T==Chocolates){
            Q(0,0,2,36,35,3,Timber);
            for(int I=-1;I<=1;++I)for(int J=-1;J<=1;++J){
                Q(I*11,J*11,5,9,9,4,(I+J+N)%2?Copper:Charcoal);
                Q(I*11,J*11,9,2,6,.7,Gold);
            }
        }else for(int I:{-1,1})for(int J:{-1,1}){
            const FColor C=Sweet[(N+I+J+2)%6];
            if(T==Donuts){
                O(I*10,J*11,2,9,9,5,Butter);O(I*10,J*11,7,9,8,2,C);O(I*10,J*11,9,3,3,.3,Timber);
            }else if(T==Mochi || T==Wagashi){
                O(I*10,J*11,2,8,6,8,C);
                if(T==Wagashi)O(I*10,J*11,10,2,1,1,Egg);
            }else{
                O(I*10,J*11,2,9,7,8,N%2?Butter:Oak);
                for(int K:{-3,3}){
                    Q(I*10+K,J*11,10,1,11,.6,Paper);
                    if(T==Melonpan)Q(I*10,J*11+K,10,11,1,.6,Paper);
                }
            }
        }
    }

    void NoodleLine(int Side,double X,double Y,double Length)
    {
        const double Face=X-Side*46.,Back=X+Side*30.,Step=Length*.30;
        const bool Cold=B.Plan==1 && Side!=Mirror;
        const TCHAR* Broths[]={TEXT("MISO"),TEXT("TONKOTSU"),TEXT("SHOYU"),TEXT("SHIO")};
        const TCHAR* Special=T==Soba?TEXT("ZARU SOBA"):T==Udon?TEXT("KITSUNE"):Broths[Variant%4];
        const FColor Metal=Variant%2?Copper:Steel;
        // Three cabinet fronts, with a vent under the boiler.
        for(int I=-1;I<=1;++I){
            const double V=Y+I*Step;
            B.Box(Face,V,52,3,Step-4,77,I==0?Slate:Metal);
            B.Box(Face-Side*3,V,81,4,Step*.43,4,Charcoal);
            if(!I)for(int J=0;J<4;++J)B.Box(Face-Side*2,V,27+J*7,2,Step*.76,2,Ink);
        }
        B.Box(X,Y,231,95,Length*.94,23,Cold?Wood:Metal);
        B.Tube(Face,Y,218,4,Length*.89,2,Glow);
        // Price cards sit on the backsplash above the ingredients.
        const TCHAR* Cards[]={Special,TEXT("EGG"),TEXT("CHASHU"),TEXT("GYOZA")};
        const double CardSpan=FMath::Min(62.,Length*.13);
        for(int I=0;I<4;++I){
            const double V=Y+Side*((I-1.5)*CardSpan-Step*.49);
            B.Box(Back,V,190,4,CardSpan-3,50,I?Rice:Lacquer);
            B.Mesh.Sign(B.At(Back-Side*3,V,199),-Side*B.X,CardSpan-6,13,Cards[I],I?Ink:Paper);
            const int Prices[]={850+10*(Variant%11),100,240,330};
            B.Mesh.Sign(B.At(Back-Side*3,V,178),-Side*B.X,CardSpan-8,13,FString::FromInt(Prices[I]),I?Lacquer:Paper);
        }
        const double PrintW=FMath::Min(129.,Length*.285);
        B.Mesh.Print(B.At(Back-Side*2,Y+Side*Step,183),-Side*B.X,PrintW,PrintW*.61,
            TEXT("/Game/Motel/Atlas/T_NoodleMenu"));
        if(Cold){
            // Open prep refrigerator, divided garnish tubs and a warming shelf.
            B.Box(X,Y,110,68,Step*1.55,14,Steel);
            const FColor Toppings[]={Matcha,Salmon,Egg,Nori,Butter,Rice};
            for(int I=0;I<6;++I)B.Box(X+(I%2?15:-15),Y+(I/2-1)*Step*.48,118,27,Step*.43,4,Toppings[I]);
            B.Box(X,Y-Step,129,57,Step*.37,52,Glass);
            B.Box(X,Y-Step,157,62,Step*.41,5,Steel);
            B.Box(Face+Side*16,Y-Step,129,2,Step*.31,32,Ink);
            B.Tube(Face+Side*14,Y-Step,142,2,Step*.28,3,Glow);
        }else{
            // One handled stock kettle beside the noodle boiler and strainers.
            const double V=Y-Step;
            B.Drum(X,V,103,26,27,42,Metal);
            B.Drum(X,V,145,29,18,6,Smoke);
            B.Box(X,V,154,14,6,6,Ink);
            for(int J:{-1,1})B.Box(X,V+J*29,134,8,12,6,Ink);
            B.Box(X,Y,111,64,Step*.82,16,Steel);
            B.Box(X,Y,120,60,Step*.78,2,Ink);
            for(int J:{-1,1}){
                const double V0=Y+J*Step*.18;
                B.Drum(X,V0,121,14,16,7,Smoke);
                B.Drum(X,V0,128,14,14,1,Butter);
                B.Box(X+Side*14,V0,137,4,4,24,Wood);
            }
        }
        for(int I:{-1,1})for(int J=0;J<4;++J)
            B.Drum(X+I*16,Y+Step,103+J*6,8,15,10,J%2?Rice:Glass);
    }

    // Back of house is visible through the pass. Copper espresso boilers,
    // deck ovens, sake bottles and steam kettles have different silhouettes.
    void Kitchen(int Side,double Y,double Length)
    {
        const double X=Side*(W-73.),Run=Length*.33;
        B.Box(X,Y,51,90,Length,94,Wood,true);
        B.Box(X,Y,100,94,Length,6,Steel);
        B.Box(X+Side*38,Y,164,10,Length,124,Variant%2?Ivory:Glass);
        if(!B.Detail)return;
        const double Face=X-Side*7;
        if(Length>205. && Variant%3==0 && B.Mesh.Dress){
            const TCHAR* Equipment=T==Udon?TEXT("UdonBoiler"):T==Ramen?TEXT("RamenCondimentCaddy"):
                T==Sushi?TEXT("SeaBreamIceBox"):T==Bento?TEXT("CoveredRiceCooker"):nullptr;
            if(Equipment){
                for(int J=-1;J<=1;++J){
                    const auto Spot=B.At(Face,Y+J*Run,103);
                    const TCHAR* Tool=!J?Equipment:T==Sushi?TEXT("SushiSamplerBoard"):
                        T==Udon?TEXT("UdonCounterBowl"):T==Bento?TEXT("StationBento"):TEXT("MisoRamenSet");
                    B.Mesh.Display(TEXT("Food"),Variant+J,Spot,-Side*B.X,{75.,Run*.94,83.},1.f,Tool);
                }
                return;
            }
        }
        if(T==Ramen || T==Udon || T==Soba){
            NoodleLine(Side,X,Y,Length);
        }else if(T==Tea || T==Izakaya || T==Sushi){
            for(int J=0;J<2;++J){
                B.Box(X,Y,J*56+154,82,Length,5,Timber);
                const int Count=FMath::Clamp(int(Length/34),4,14);
                for(int I=0;I<Count;++I){
                    const double V=Y+Length*((I+.5)/Count-.5);
                    const FColor C=Stock[(I/3+J+Variant)%7];
                    B.Box(Face,V,172+J*56,19,17,30,C);
                    B.Box(Face-Side*10,V,169+J*56,1,13,12,Paper);
                    B.Box(Face,V,191+J*56,T==Tea?20:7,T==Tea?18:7,T==Tea?5:12,Brass);
                }
            }
            B.Drum(X,Y,103,20,24,21,Ink);B.Drum(X,Y,124,23,5,8,Slate);
        }else if(T==Coffee || T==Cafe){
            B.Box(X,Y,138,66,118,70,Variant%2?Copper:Seat);
            B.Box(X-Side*33,Y,133,3,104,47,Ink);
            B.Box(X,Y,174,73,127,7,Steel);
            for(int S:{-1,1}){
                B.Box(Face-Side*32,Y+S*27,152,15,14,15,Steel);
                B.Drum(Face-Side*30,Y+S*27,103,8,10,14,Paper);
                B.Drum(X,Y+S*Run,103,17,16,40,Charcoal);
                B.Drum(X,Y+S*Run,143,8,22,32,Timber);
                B.Drum(X,Y+S*Run,175,23,23,5,Brass);
            }
            for(int I=-2;I<=2;++I)B.Drum(X,Y+I*21,178,8,9,13,Ivory);
        }else if(T==Gelato || T==FruitParlor || T==Chocolates || T==Bento || T==Wagashi || T==Mochi){
            // Open chilled display with colour-sorted pans or wrapped stock.
            B.Box(X+Side*25,Y,172,8,Length-8,140,Glass);
            B.Box(X,Y,240,89,Length-6,8,Steel);
            B.Tube(X,Y,234,59,Length-13,3,Glow);
            for(int J=0;J<2;++J){
                const double Base=103+J*60;
                B.Box(X,Y,Base,86,Length-10,5,Steel);
                const int Count=FMath::Clamp(int(Length/52),3,9);
                for(int I=0;I<Count;++I){
                    const double V=Y+(Length-14)*((I+.5)/Count-.5);
                    const double Span=(Length-14)/Count-5;
                    const FColor C=Sweet[(I+J+Variant)%6];
                    B.Box(Face,V,Base+14,52,Span,22,T==Bento?Lacquer:Ivory);
                    B.Box(Face,V,Base+26,46,Span-4,4,T==Chocolates?Timber:C);
                    if(T==Gelato || T==FruitParlor){
                        for(int K:{-1,1})B.Drum(Face+K*10,V,Base+28,12,6,8,C);
                    }else B.Box(Face,V,Base+29,9,Span,2,Brass);
                    B.Box(Face-Side*27,V,Base+14,2,19,11,Paper);
                }
            }
        }else if(Sweets(T)){
            for(int S:{-1,1}){
                const double V=Y+S*Length*.2;
                B.Box(X,V,155,74,Length*.34,104,Steel);
                for(int J:{0,1}){
                    B.Box(X-Side*38,V,131+J*46,3,Length*.30,30,Charcoal);
                    B.Tube(X-Side*40,V,124+J*46,2,Length*.26,3,Glow);
                    B.Box(X-Side*41,V,150+J*46,5,Length*.27,4,Brass);
                }
            }
        }else{
            B.Box(X,Y,225,100,Length*.91,27,Steel);
            B.Tube(X-Side*27,Y,210,7,Length*.85,3,Glow);
            if(T==Yakitori || T==Okonomiyaki || T==Gyoza){
                B.Box(X,Y,106,69,Length*.83,6,Charcoal);
                for(int I=-2;I<=2;++I)B.Tube(X,Y+I*Length*.14,110,54,3,2,Salmon);
            }else for(int I=-1;I<=1;++I){
                const double V=Y+I*Run;
                B.Drum(X,V,103,29,30,50,I?Steel:Copper);
                B.Drum(X,V,153,32,22,6,Smoke);
                B.Box(X,V,161,12,6,5,Ink);
            }
        }
    }
    void Counter(double X,double Y,double Length,bool Case,bool Seats,int Side)
    {
        B.Box(X,Y,49,82,Length,90,Seat,true);
        B.Box(X,Y,97,93,Length+4,7,Top);
        B.Box(X,Y,15,84,Length,12,Wood);
        const int Count=FMath::Clamp(int(Length/93.),2,6);
        if(Case){
            for(int S:{-1,1})for(int J:{-1,1})B.Box(X+S*39,Y+J*(Length*.5-4),144,4,4,87,Brass);
            B.Box(X,Y,186,87,Length,6,Wood);
            B.Tube(X,Y,182,60,Length-13,2,Glow);
            B.Box(X,Y,140,81,Length,4,Steel);
        }
        for(int I=0;I<Count;++I){
            const double V=Y+Length*((I+.5)/Count-.5);
            if(Seats)Stool(X-Side*81,V);
            if(!B.Detail)continue;
            Dish(X,V,101,I);
            if(Case)Dish(X,V,142,I+2);
            else {
                if((T==Ramen || T==Soba || T==Udon) && I%2){
                    B.Box(X+Side*31,V+14,109,13,13,16,Wood);
                    for(int J=-2;J<=2;++J)
                        B.Box(X+Side*31,V+14+J*2,121+J,1.4,1.4,22,Butter);
                    B.Box(X+Side*31,V-6,107,12,14,12,Ink);
                    B.Box(X+Side*31,V-6,115,13,15,4,Lacquer);
                }else{
                    B.Box(X+Side*31,V+14,110,11,10,18,Red);
                    B.Box(X+Side*31,V+14,121,7,7,5,Ink);
                }
            }
            if(Variant%2)for(int J=-2;J<=2;++J)
                B.Box(X-Side*42,V+J*Length/(Count*5),54,3,6,71,Wood);
        }
    }
    void Stool(double X,double Y)
    {
        B.Box(X,Y,35,38,38,62,Seat,true);
        if(!B.Detail)return;
        B.Box(X,Y,26,40,40,43,Wood);
        B.Box(X,Y,65,45,45,6,Seat);
        B.Box(X,Y,47,40,40,4,Brass);
    }

    void Booth(int Side,double Y,bool Mat,bool Screen)
    {
        const double X=Side*(W-147.);
        if(Mat){
            B.Box(X,Y,11,219,221,14,{186,183,117},true);
            B.Box(X-Side*106,Y,18,6,221,1,Matcha);
        }
        const double H=Mat?55.:81.;
        B.Box(X,Y,H*.5,96,94,H,Wood,true);
        B.Box(X,Y,H,119,104,6,Top);
        Dish(X,Y,H+3,1);
        for(int S:{-1,1}){
            B.Box(X,Y+S*77,Mat?25:28,114,47,Mat?14:48,Seat,true);
            if(!Mat)B.Box(X,Y+S*102,61,114,12,111,Seat,true);
        }
        if(Screen){
            B.Box(X,Y-115,103,212,9,201,Wood,true);
            if(!B.Detail)return;
            for(int S:{-1,1}){
                const double V=Y-115+S*5;
                B.Box(X,V,131,199,2,130,Rice);
                for(int J=-3;J<=3;++J)B.Box(X+J*27,V+S*2,131,3,2,130,Wood);
                for(int J=-1;J<=1;++J)B.Box(X,V+S*2,131+J*36,198,2,3,Wood);
            }
        }
    }

    // Freestanding market frames enclose the counter. The fabric strips and
    // lit menu hang from a beam supported by the two full-height posts.
    void Stall(double X,double Y,double Length,int Side)
    {
        Counter(X,Y,Length-19,Sweets(T),false,Side);
        for(int S:{-1,1})B.Box(X,Y+S*(Length*.5-5),121,13,12,234,Wood,true);
        B.Box(X,Y,238,132,Length+5,12,Wood);
        B.Tube(X,Y,228,48,Length-10,5,Glow);
        if(!B.Detail)return;
        for(int I=0;I<5;++I)B.Box(X-Side*58,Y+Length*(I-2)*.2,213,3,Length*.19,46,I==2?Paper:Seat);
        B.Mesh.Sign(B.At(X-Side*60,Y,212),-Side*B.X,Length*.17,18,FString(Trades[T]).Left(1).ToUpper(),Seat);
        B.Box(X,Y+Length*.5+4,214,110,4,45,Charcoal);
        B.Label(X,Y+Length*.5+7,214,103,18,FString(Trades[T]).ToUpper(),Paper);
    }

    void Menu(int Side,double Y,double Z)
    {
        if(!B.Detail)return;
        const double X=Side*(W-25.);
        B.Box(X,Y,Z,12,155,94,Charcoal);
        const TCHAR* Sheet=T==Ramen || T==Soba || T==Udon?TEXT("T_NoodleMenu"):T==Bento?TEXT("T_Ekiben"):T==Tea?TEXT("T_UjiTea"):nullptr;
        if(Sheet){
            B.Mesh.Print(B.At(X-Side*7,Y,Z),-Side*B.X,147,87,FString(TEXT("/Game/Motel/Atlas/"))+Sheet);
            return;
        }
        const TCHAR* Titles[]={TEXT("TODAY"),TEXT("HOUSE SET"),TEXT("SPECIALS"),TEXT("SEASONAL")};
        B.Mesh.Sign(B.At(X-Side*7,Y,Z+26),-Side*B.X,131,17,Titles[Variant%4],Glow);
        B.Mesh.Sign(B.At(X-Side*7,Y,Z),-Side*B.X,132,20,FString(Trades[T]).ToUpper(),Rice);
        B.Mesh.Sign(B.At(X-Side*7,Y,Z-26),-Side*B.X,132,14,FString::Printf(TEXT("SET    %d"),680+(Variant%8)*90),Rice);
    }

    // A transverse service pass runs out from the wall. Both the display
    // trays and the hanging price board face the entrance, like a food hall.
    void Peninsula(int Side,double Y,double Inner,bool Header)
    {
        const double Length=W-34.-Inner;
        const double X=Side*(Inner+Length*.5);
        B.Box(X,Y,51,Length,84,94,Seat,true);
        B.Box(X,Y,100,Length+6,92,7,Wood);
        B.Box(X,Y+43,73,Length-5,3,4,Brass);
        const int Count=FMath::Clamp(int(Length/72),2,7);
        for(int I=0;I<Count;++I)Dish(X+Length*((I+.5)/Count-.5),Y,104,I);
        if(!Header)return;
        for(int S:{-1,1})B.Box(X+S*(Length*.5-7),Y-37,170,10,10,143,Wood);
        B.Box(X,Y-35,219,Length,13,53,Charcoal);
        B.Label(X,Y-27,220,Length*.91,25,FString(Trades[T]).ToUpper(),Paper);
        B.Tube(X,Y-35,190,Length-28,10,3,Glow);
    }

    void RoundBar()
    {
        // An octagonal counter with a raised central display. Keep an entire
        // loop open on both sides, including the narrowest eight-metre lot.
        const double Radius=FMath::Min(W-221.,FMath::Min(201.,D*.19));
        B.Drum(0,Mid,4,Radius-13,Radius-13,86,Seat);
        B.Drum(0,Mid,90,Radius,Radius,8,Top);
        B.Drum(0,Mid,98,Radius*.56,Radius*.56,35,Wood);
        B.Drum(0,Mid,133,Radius*.61,Radius*.61,5,Brass);
        B.Drum(0,Mid,138,28,28,50,Seat);
        B.Drum(0,Mid,188,39,39,6,Wood);
        B.Box(0,Mid,47,Radius*1.84,Radius*.82,85,Seat,true);
        B.Box(0,Mid,47,Radius*.82,Radius*1.84,85,Seat,true);
        B.Box(0,Mid,47,Radius*1.28,Radius*1.28,85,Seat,true);
        for(int I=0;I<8;++I){
            const double A=I*PI*.25,X=FMath::Cos(A),Y=FMath::Sin(A);
            Dish(X*Radius*.78,Mid+Y*Radius*.78,98,I);
            if(B.Detail && I%2==0)Dish(X*Radius*.37,Mid+Y*Radius*.37,138,I+2);
            if(I%4==2 || (I%2 && D>1160.))Stool(X*(Radius+49),Mid+Y*(Radius+49));
        }
        if(B.Detail){
            B.Box(0,Mid,216,151,8,46,Charcoal);
            B.Label(0,Mid+5,216,142,19,FString(Trades[T]).ToUpper(),Paper);
        }
        for(int S:{-1,1}){
            Menu(S,Mid,164);
            Kitchen(S,Mid+S*D*.32,D*.23);
        }
    }

    void Furnish()
    {
        const int S=Mirror;
        const bool SweetCase=Sweets(T);
        switch(B.Plan){
        case 0:{
            // Long open kitchen with a continuous line of counter seats.
            Kitchen(S,Mid,D*.70);
            Counter(S*(W-223.),Mid,D*.72,SweetCase,!SweetCase && W>419.,S);
            Menu(-S,Mid,172);
            const int Count=FMath::Clamp(int(D/283.),2,4);
            for(int I=0;I<Count;++I)Booth(-S,Mid+D*((I+.5)/Count-.5)*.89,false,false);
            break;
        }
        case 1:
            // A central market kiosk with two independent aisles. Shelving
            // stays flush to the outer walls at either end of the island.
            Stall(0,Mid,D*.53,S);
            if(!SweetCase){
                // Leave at least 152 cm between stool and opposite equipment.
                for(int J:{-1,1})for(int K=-1;K<=1;++K){
                    if(W<382. && J*S*K<=0)continue;
                    Stool(J*82.,Mid+K*D*.159);
                }
            }
            Kitchen(S,Mid-D*.19,D*.42);
            Kitchen(-S,Mid+D*.19,D*.42);
            for(int J:{-1,1})Menu(J,Mid+J*S*D*.21,165);
            break;
        case 2:{
            // Screened tatami alcoves on alternating sides of a central hall.
            const int Count=FMath::Clamp(int(D/295.),2,5);
            for(int J:{-1,1}){
                for(int I=0;I<Count;++I){
                    const double Y=Mid+D*((I+.5)/Count-.5)*.93;
                    if(J==S && I==0)Stall(J*(W-131.),Y,233.,J);
                    else Booth(J,Y,true,true);
                }
            }
            break;
        }
        case 3:
            // Offset counters make an S route with a kitchen behind the first.
            Peninsula(S,Mid+D*.215,-48.,true);
            Peninsula(-S,Mid-D*.215,-48.,false);
            Kitchen(S,Mid-D*.035,D*.28);
            Menu(-S,Mid+D*.16,166);
            Menu(S,Mid-D*.31,166);
            break;
        case 4:RoundBar();break;
        case 5:{
            // L-shaped show kitchen, with a broad return across the rear.
            const double Inner=FMath::Max(140.,W*.25);
            const double Y=Mid-D*.31;
            Peninsula(S,Y,Inner-45.,true);
            Counter(S*Inner,Mid+D*.065,D*.62,SweetCase,false,S);
            Kitchen(S,Mid+D*.065,D*.56);
            const int Count=FMath::Clamp(int(D/314.),2,5);
            for(int I=0;I<Count;++I)Booth(-S,Mid+D*((I+.5)/Count-.5)*.87,false,I%2==0);
            break;
        }
        case 6:{
            // A miniature indoor market. Short individually framed stalls,
            // a seated corner and one exposed preparation bench.
            for(int J:{-1,1}){
                Stall(J*W*.56,Mid+J*S*D*.225,D*.34,J);
                if(J==S)Kitchen(J,Mid-D*.21,D*.34);
                else Booth(J,Mid+D*.235,false,false);
            }
            break;
        }
        default:{
            // Communal refectory with a single shared table and long benches.
            const double X=S*FMath::Max(218.,W*.55),Run=D*.67;
            B.Box(X,Mid,42,111,Run,76,Wood,true);
            B.Box(X,Mid,81,139,Run+6,8,Top);
            for(int J:{-1,1}){
                B.Box(X+J*97,Mid,27,39,Run-15,46,Seat,true);
                B.Box(X+J*97,Mid,49,41,Run-9,5,Wood);
            }
            const int Count=FMath::Clamp(int(Run/113.),3,6);
            for(int I=0;I<Count;++I)for(int J:{-1,1})
                Dish(X+J*38,Mid+Run*((I+.5)/Count-.5),85,I+(J+1)/2);
            Kitchen(-S,Mid,D*.62);
            Menu(S,Mid,161);
            break;
        }
        }
    }
};
}

void FBuilding::Dining()
{
    DiningRoom::FRoom(*this).Furnish();
}

