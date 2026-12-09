#include "MotelCity.h"

namespace CityGardens
{
const FColor Bark(81,57,44),Wood(165,102,54),Soot(39,47,50),Granite(138,145,141),Ash(197,193,174),
    Ivory(247,229,184),Gold(227,169,64),Lacquer(195,53,28),Jade(47,99,81),Water(62,143,149),
    Moss(91,129,76),Grass(136,159,91),Blue(41,98,139);

FColor Shade(FColor C,double Gain)
{
    auto Channel=[Gain](int V){return uint8(FMath::Clamp(int(V*Gain),0,255));};
    return FColor(Channel(C.R),Channel(C.G),Channel(C.B));
}

// A tapered limb or rod. Both ends terminate inside larger volumes.
void Rod(FCityMesh& M,FVector A,FVector B,double R,double Tip,FColor Color)
{
    FVector X,Y;
    (B-A).GetSafeNormal().FindBestAxisVectors(X,Y);
    const FVector Corners[]={X+Y,-X+Y,-X-Y,X-Y};
    for(int I=0;I<4;++I){
        const FVector U=Corners[I],V=Corners[(I+1)%4];
        M.Quad(A+U*R,A+V*R,B+V*Tip,B+U*Tip,Color);
    }
}

// Uneven shoulders hide the seams between overlapping crowns. Dark lower
// facets, sunlit upper facets and changing profiles also work on the rocky beds.
void Mass(FCityMesh& M,FVector O,FVector Ext,FColor Color,int Seed,bool Full=false)
{
    FRandomStream Rand(Seed);
    const int N=Full?7:5;
    FVector Belt[7],Shoulder[7];
    const double Turn=Rand.FRand()*6.28;
    for(int I=0;I<N;++I){
        const double A=Turn+6.283185*I/N;
        const FVector D(FMath::Cos(A)*Ext.X,FMath::Sin(A)*Ext.Y,0.);
        Belt[I]=O+D*(.84+Rand.FRand()*.24)+FVector(0,0,Ext.Z*(Rand.FRand()*.36-.37));
        Shoulder[I]=O+D*(.54+Rand.FRand()*.22)+FVector(0,0,Ext.Z*(.35+Rand.FRand()*.37));
    }
    const FVector Top=O+FVector(.08*Ext.X,-.11*Ext.Y,Ext.Z),Bottom=O-FVector(0,0,Ext.Z);
    for(int I=0;I<N;++I){
        const int J=(I+1)%N;
        M.Quad(Belt[J],Belt[I],Bottom,Bottom,Shade(Color,.68));
        M.Quad(Belt[I],Belt[J],Shoulder[J],Shoulder[I],Shade(Color,.88+Rand.FRand()*.15));
        M.Quad(Shoulder[I],Shoulder[J],Top,Top,Shade(Color,1.06+Rand.FRand()*.10));
    }
}
}

void CityTree(FCityMesh& M,FVector Ground,int Seed,bool Blossom)
{
    using namespace CityGardens;
    FRandomStream Rand(Seed);
    const int Species=Rand.RandHelper(5);
    const FColor Leaves[]={FColor(74,137,78),FColor(120,156,67),FColor(50,108,88),FColor(93,146,83),FColor(214,169,47)};
    const FColor Leaf=Blossom?FColor(245,161+Rand.RandHelper(38),188+Rand.RandHelper(19)):Leaves[Species];
    const bool Tall=!Blossom && (Species==2 || Species==4);
    const double H=(Tall?780.:590.)+Rand.FRand()*102.,Span=(Tall?157.:204.)+Rand.FRand()*42.;
    const double Phase=Rand.FRand()*6.28;
    const FVector Fork=Ground+FVector(0,0,225);
    M.Box(Ground+FVector(0,0,119),FVector(32,32,242),Bark,true);
    Rod(M,Fork,Ground+FVector(0,0,H*.89),16,4,Bark);
    Mass(M,Ground+FVector(0,0,H*.79),FVector(Span*.76,Span*.73,H*.25),Leaf,Seed,M.Detail);
    for(int I=0;I<4;++I){
        const double A=Phase+I*2.40,Length=Span*(.50+.18*Rand.FRand());
        const FVector Out(FMath::Cos(A),FMath::Sin(A),0);
        const FVector Root=Fork+FVector(0,0,I*24.),Elbow=Root+Out*(Length*.45)+FVector(0,0,65);
        const FVector Crown=Ground+Out*Length+FVector(0,0,H*(.56+.042*I));
        Rod(M,Root,Elbow,10,8,Bark);
        Rod(M,Elbow,Crown,8,3,Bark);
        Mass(M,Crown,FVector(Span*.67,Span*.65,H*.18),Shade(Leaf,.93+I*.026),Seed^(I*419),M.Detail);
        if(M.Detail){
            const FVector Bud=Crown+Out*(Span*.40)+FVector(0,0,I%2?47.:-19.);
            Rod(M,Elbow,Bud,5,2,Bark);
            Mass(M,Bud,FVector(Span*.38,Span*.42,62.),Shade(Leaf,1.04),Seed^(I*37));
            if(Blossom){
                for(int J=0;J<6;++J){
                    const double T=A+J*1.04;
                    const FVector P=Bud+FVector(Span*.33*FMath::Cos(T),Span*.36*FMath::Sin(T),J%2?12.:-21.);
                    const FVector U(14.*FMath::Cos(T),14.*FMath::Sin(T),0),V(-U.Y,U.X,0);
                    M.Quad(P+U,P+V,P-U,P-V-FVector(0,0,17),FColor(255,218,229));
                }
            }
        }
    }
}

namespace CityGardens
{
struct FCourt
{
    FCityMesh& M;
    FVector O,X,Y;
    double W,D;
    int Seed;
    FVector P(double A,double B,double H) const {return O+X*A+Y*B+FVector(0,0,H);}
    void Bx(double A,double B,double H,double SX,double SY,double SZ,FColor Color,bool Solid=false){
        M.Box(P(A,B,H),X.GetAbs()*SX+Y.GetAbs()*SY+FVector(0,0,SZ),Color,Solid);
    }
    void Label(double A,double B,double H,double Width,double Height,const TCHAR* Text,FColor Color){
        if(M.Detail)M.Sign(P(A,B,H),-Y,Width,Height,Text,Color);
    }
    void Bench(double A,double B){
        Bx(A,B,24,182,51,45,Bark,true);
        Bx(A,B,47,191,55,7,Wood);
        Bx(A,B+22,76,191,7,33,Wood);
        if(M.Detail)for(int S:{-1,1}){
            Bx(A+S*79,B+22,63,6,9,65,Soot);
            Bx(A+S*91,B,58,7,54,7,Soot);
        }
    }
    void Lantern(double A,double B){
        Bx(A,B,17,79,79,32,Granite,true);
        Bx(A,B,83,32,32,111,Granite,true);
        Bx(A,B,133,68,68,14,Ash);
        Bx(A,B,160,44,44,43,Ivory);
        Bx(A,B,186,83,83,12,Granite);
        Bx(A,B,199,54,54,16,Granite);
        Bx(A,B,217,19,19,21,Ash);
        if(M.Detail)for(int I:{-1,1})for(int J:{-1,1})Bx(A+I*21,B+J*21,161,7,7,43,Granite);
    }
    void Shrine();
    void Pond();
    void Playground();
    void Clock();
    void Market();
    void Border(bool Pink);
};

void FCourt::Border(bool Pink)
{
    // Paired planted corners leave a through path on both axes.
    const int Rows=FMath::Clamp(int((D-480.)/700.),1,4);
    for(int S:{-1,1})for(int T:{-1,1}){
        const double A=S*(W-246.),L=D-392.,Mid=T*(D-L*.5-90.);
        Bx(A,Mid,20,356,L,37,Granite,true);
        Bx(A,Mid,40,332,L-24,7,Moss);
        for(int I=0;I<Rows;++I){
            const double B=Mid+(I-(Rows-1)*.5)*(L/Rows);
            const int Key=Seed^(I*113+S*787+T*509);
            if(!Pink && L/Rows>390. && uint32(Key)%7==0 &&
                M.Display(TEXT("Transit"),Key,P(A,B,43.5),-X*S,{179.,331.,246.},1.f,TEXT("ShelteredBusBench")))continue;
            if(!Pink && L/Rows>645. && uint32(Key)%5==0 &&
                M.Display(TEXT("RailDistrict"),Key,P(A,B,43.5),-X*S,{316.,L/Rows*.94,373.},1.f,
                    TEXT("WaitingBay|CyclePort|TicketQueue|TransferHall|LuggageStop")))continue;
            if(Pink && uint32(Key)%4==0 && M.Display(TEXT("ShrineGrounds"),Key,P(A,B,43.5),-X*S,{315.,L/Rows*.91,375.},1.1f))continue;
            CityTree(M,P(A,B,40),Key,Pink || (Key&15)==0);
            if(M.Detail)for(int K:{-1,1})
                Mass(M,P(A+K*91.,B+T*109.,64),FVector(78,92,58),K==1?Grass:Jade,Key^K);
        }
        if(W>1370.)Bench(A-S*304.,Mid);
    }
}

void FCourt::Shrine()
{
    const double Hall=D*.54,Gate=-D*.54;
    // Twin vermilion torii, with a gently kicked black lintel.
    for(int I=0;I<2;++I){
        const double B=Gate-I*308.;
        if(B<-D+100.)continue;
        for(int S:{-1,1}){
            Bx(S*234.,B,206,38,38,410,Lacquer,true);
            Bx(S*234.,B,35,46,46,68,Soot);
            Bx(S*234.,B,407,59,59,15,Gold);
            Rod(M,P(S*269.,B,438),P(S*351.,B,455),22,23,Soot);
        }
        Bx(0,B,345,609,23,22,Lacquer);
        Bx(0,B,420,679,38,21,Lacquer);
        Bx(0,B,439,557,46,23,Soot);
        Bx(0,B,382,65,32,54,Gold);
        Bx(0,B-18,382,54,7,45,Soot);
    }
    const double Half=FMath::Min(575.,W*.38),Depth=FMath::Min(D*.25,369.);
    const double Front=Hall-Depth;
    Bx(0,Hall,27,2*Half+82,2*Depth+76,52,Granite,true);
    Bx(0,Hall,211,2*Half,2*Depth,319,Lacquer,true);
    Bx(0,Hall,75,2*Half+71,2*Depth+66,38,Wood);
    Bx(0,Front-4,208,1.14*Half,14,239,Bark);
    Bx(0,Front-14,208,Half,9,225,Soot);
    for(int S:{-1,1}){
        Bx(S*Half*.91,Front-18,223,39,39,296,Lacquer);
        Bx(S*Half*.75,Front-2,204,Half*.21,10,162,Ivory);
        Bx(S*Half*.61,Front-18,223,34,39,296,Lacquer);
        Lantern(S*335.,Gate+298.);
        Lantern(S*335.,Front-209.);
    }
    Bx(0,Front-35,328,2*Half+60,35,26,Gold);
    Bx(0,Front-100,55,235,106,108,Bark,true);
    Bx(0,Front-100,113,254,119,10,Wood);
    Bx(0,Front-114,237,10,10,211,Ivory);
    Bx(0,Front-114,310,45,45,37,Gold);
    // Swept eaves, with a gold end cap on each end of the ridge.
    for(int S:{-1,1}){
        auto RoofPoint=[&](int I,double T,double Drop){
            const double U=I*.25;
            return P(U*(Half+118.-85.*T),Hall+S*(Depth+148.)*(1.-T),
                370.+238.*T*T+47.*T+49.*FMath::Pow(U,4.)*(1.-T)-Drop);
        };
        for(int I=-4;I<4;++I){
            for(int J=0;J<4;++J){
                const double T=J*.25;
                M.Quad(RoofPoint(I,T,0),RoofPoint(I+1,T,0),RoofPoint(I+1,T+.25,0),RoofPoint(I,T+.25,0),J==0?Jade:Soot);
            }
            M.Quad(RoofPoint(I,0,0),RoofPoint(I+1,0,0),RoofPoint(I+1,0,17),RoofPoint(I,0,17),Gold);
        }
        // The shadowed gables sit inside the swept eave, leaving an overhang.
        for(int Side:{-1,1})for(int J=0;J<4;++J){
            const double T=J*.25;
            auto Gable=[&](double R){
                const double U=4.*Half/(Half+118.-85.*R);
                const int K=int(U);
                return FMath::Lerp(RoofPoint(Side*K,R,0),RoofPoint(Side*(K+1),R,0),U-K);
            };
            const FVector A=Gable(T),B=Gable(T+.25);
            const FVector C=P(Side*Half,Hall,369.);
            const FVector U=C+Y*Y.Dot(A-C),V=C+Y*Y.Dot(B-C);
            M.Quad(U,V,B,A,Bark);
        }
        Bx(S*(Half+52.),Hall,676,27,36,69,Gold);
    }
    Bx(0,Hall,663,2*Half+115,38,36,Soot);
    if(M.Detail){
        for(int I=-8;I<=8;++I)Bx(I*Half*.058,Front-22,207,8,7,223,Wood);
        for(int I=-3;I<=3;++I)Bx(31.*I,Front-100,120,12,107,6,Bark);
        for(int I=-5;I<=5;++I){
            const double H=300.+I*I*.75;
            Bx(I*55.,Front-55,H,56,12,11,Gold);
            if(I%2==0){Bx(I*55.,Front-55,H-17,13,3,25,Ivory);Bx(I*55.+9,Front-55,H-35,13,3,23,Ivory);}
        }
    }
}

void FCourt::Pond()
{
    const double Length=FMath::Min(W-580.,1250.),Breadth=FMath::Min(D*.55,1010.);
    // Paired basins flank a level crossing. The short open ends of the
    // railings make the entrance legible from either side.
    for(int S:{-1,1}){
        const double A=S*(173.+Length*.5);
        Bx(A,0,22,Length,Breadth,42,Granite,true);
        Bx(A,0,42,Length-31,Breadth-31,5,Water);
        Bx(S*167.,0,88,12,Breadth,11,Lacquer);
        Bx(S*167.,0,65,8,Breadth,6,Lacquer);
        for(int I=-2;I<=2;++I){
            Bx(S*167.,I*Breadth*.246,56,17,17,106,Lacquer);
            Bx(S*167.,I*Breadth*.246,115,21,21,13,Gold);
        }
        Lantern(A,Breadth*.5+89.);
        if(M.Display(TEXT("TeaGardens"),Seed^S,P(A,0,44.5),-Y,{Breadth*.86,Length*.86,470.},1.35f))continue;
        FRandomStream Rand(Seed^S);
        for(int I=0;I<6;++I){
            const double U=A+(Rand.FRand()-.5)*(Length-210.),V=(Rand.FRand()-.5)*(Breadth-230.);
            if(I<2){
                Mass(M,P(U,V,48),FVector(84,63,105),Granite,Seed^I);
                Mass(M,P(U+31,V-27,45),FVector(52,54,64),Moss,Seed^S);
            }else if(M.Detail){
                for(int J=0;J<5;++J){
                    const double T=J*2.4;
                    Mass(M,P(U+53.*FMath::Cos(T),V+45.*FMath::Sin(T),46),FVector(28,24,3),J%2?Moss:Grass,Seed^J);
                }
                Mass(M,P(U,V,52),FVector(15,15,14),FColor(246,167,185),Seed);
                for(int J=0;J<3;++J){
                    const double F=U-76.+J*25.,G=V-79.+J*15.;
                    Mass(M,P(F,G,45),FVector(9,24,2),J==0?Ivory:Lacquer,Seed^J);
                    Bx(F,G,47.2,9,10,1,J==1?Ivory:Gold);
                }
            }
        }
    }
    Bx(0,0,4,336,Breadth,4,Bark);
    if(M.Detail)for(double T=-Breadth*.5+11;T<Breadth*.5;T+=24.)Bx(0,T,6,331,22,2,Wood);
}

void FCourt::Playground()
{
    const double A=FMath::Min(W*.32,710.);
    Bx(0,0,2,2*A+735,1370,1,FColor(216,179,127));
    // The slide has an enclosed play tower and a sloped chute.
    Bx(A,256,105,237,237,206,Blue,true);
    Bx(A,256,213,258,258,19,Gold);
    for(int I:{-1,1})for(int J:{-1,1})Bx(A+I*105,256+J*105,309,16,16,190,Lacquer);
    for(int I=0;I<6;++I)Bx(A,256,405+I*19,292-I*44,292-I*44,20,Lacquer);
    Bx(A,-116,13,124,519,22,Blue,true);
    for(int S:{-1,1}){
        Rod(M,P(A+S*65,143,243),P(A+S*65,-376,48),13,13,Gold);
        M.Quad(P(A+S*63,-381,19),P(A+S*63,141,19),P(A+S*63,141,220),P(A+S*63,-381,31),Blue);
        Bx(A+S*65,-412,47,23,77,28,Gold);
        Bx(A+S*65,378,109,9,9,220,Soot);
    }
    M.Quad(P(A-64,-381,31),P(A+64,-381,31),P(A+64,141,220),P(A-64,141,220),Ash);
    Bx(A,-413,27,132,74,7,Ash);
    for(int I=0;I<7;++I)Bx(A,385,22+I*29,132,8,8,Gold);
    // Two swings with angled supports, suspension chains and separate seats.
    Bx(-A,0,317,576,20,20,Lacquer);
    for(int S:{-1,1}){
        for(int T:{-1,1}){
            Bx(-A+S*263,T*152,17,50,50,32,Granite,true);
            Rod(M,P(-A+S*263,T*152,22),P(-A+S*263,0,317),12,12,Blue);
            Bx(-A+S*119+T*36,0,184,4,4,254,Soot);
        }
        Bx(-A+S*119,0,56,86,45,12,Gold,true);
    }
    for(int I=-2;I<=2;++I)Bx(I*131.,-553.,29,63,63,54,I%2?Blue:Gold,true);
}

void FCourt::Clock()
{
    Bx(0,0,28,438,438,53,Granite,true);
    Bx(0,0,87,276,276,68,Ash);
    Bx(0,0,372,109,109,510,Jade,true);
    Bx(0,0,659,278,278,267,Soot);
    Bx(0,0,805,308,308,25,Gold);
    for(int I=0;I<5;++I)Bx(0,0,831+I*24,271-I*52,271-I*52,25,Jade);
    for(int I=0;I<4;++I){
        const FVector N=I==0?X:I==1?Y:I==2?-X:-Y;
        const FVector R=FVector::CrossProduct(FVector::UpVector,N),U=FVector::UpVector;
        const FVector C=P(0,0,660)+N*141;
        auto Dial=[&](double T){return R*FMath::Sin(T)+U*FMath::Cos(T);};
        for(int K=0;K<12;++K){
            const FVector V=Dial(K*PI/6.),Next=Dial((K+1)*PI/6.);
            M.Quad(C+Next*113.,C+V*113.,C,C,Ivory);
            Rod(M,C+N*2.+V*80.,C+N*2.+V*102.,3,3,Soot);
        }
        Rod(M,C+N*7.,C+N*7.+Dial(5.24)*57.,5,5,Soot);
        Rod(M,C+N*9.,C+N*9.+Dial(1.05)*82.,4,4,Soot);
    }
    for(int S:{-1,1})for(int T:{-1,1}){
        const double A=S*W*.33,B=T*D*.39;
        Bx(A,B,29,384,211,56,Ash,true);
        const uint32 Corner=HashCombineFast(Seed,GetTypeHash(P(A,B,0)));
        Bench(A,B-148.);
        if(Corner%2==0 && M.Display(TEXT("Pavements"),Corner,P(A,B,57),-Y*T,{207,378,310},1.1f))continue;
        Bx(A,B,58,353,178,6,Moss);
        for(int I=-1;I<=1;++I)Mass(M,P(A+I*102.,B,71),FVector(84,88,89),Jade,Seed^I);
    }
}

void FCourt::Market()
{
    static const TCHAR* Names[]={TEXT("TAKOYAKI"),TEXT("YAKITORI"),TEXT("DANGO"),TEXT("TAIYAKI"),TEXT("YAKISOBA"),TEXT("KAKIGORI")};
    const FColor Colors[]={Lacquer,Jade,Blue,FColor(182,82,97),Gold,FColor(70,159,170)};
    // Frame the market approach, keeping the centre clear at pedestrian height.
    if(D>1280.){
        const double Approach=-D*.67;
        if(!M.Display(TEXT("Street"),Seed,P(0,Approach,0),-Y,{39,545,418},1.f,TEXT("LanternLaneArch"))){
            for(int S:{-1,1})Bx(S*250,Approach,172,22,23,344,Bark,true);
            Bx(0,Approach,350,542,27,25,Lacquer);
        }
        const double Fest=D*.67;
        for(int S:{-1,1})Bx(S*198,Fest,183,10,10,366,Bark,true);
        if(!M.Display(TEXT("Street"),Seed,P(0,Fest,280),Y,{26,401,81},1.f,TEXT("FestivalLanternString")))
            Bx(0,Fest,350,404,4,4,Soot);
    }
    const int Count=W>2050.?3:2;
    for(int Row:{-1,1})for(int I=0;I<Count;++I){
        const double A=(I-(Count-1)*.5)*704.,B=Row*D*.32;
        const int K=(int(uint32(Seed)%6)+I+(Row>0?Count:0))%6;
        const FColor C=Colors[K];
        const uint32 Vendor=HashCombineFast(Seed,GetTypeHash(P(A,B,0)));
        const bool Classic=Vendor%7==0;
        if(Vendor%4!=0 && M.Display(Classic?TEXT("Market"):TEXT("Yatai"),Vendor,P(A,B,12),-Y*Row,
            {209,386,302},1.3f,Classic?TEXT("NightRamenYatai|FestivalTakoyakiStand"):nullptr)){
            Bx(A,B,6,430,211,12,Wood);
            for(int Side:{-1,1}){
                Bx(A+Side*201.,B-Row*109.,47,17,17,94,Bark);
                Bx(A+Side*201.,B-Row*109.,99,20,20,10,C);
            }
            continue;
        }
        Bx(A,B,47,430,203,92,Bark,true);
        Bx(A,B,99,456,215,12,Wood);
        Bx(A,B-104,51,428,5,86,C);
        for(int S:{-1,1})for(int T:{-1,1})Bx(A+S*205,B+T*91,183,9,9,180,Bark);
        for(int J=-4;J<=4;++J)Bx(A+J*57,B,275,57,302,20,(J&1)?Ivory:C);
        Bx(A,B-148,241,513,13,57,C);
        Label(A,B-156,241,341,40,Names[K],Ivory);
        Bx(A,B+148,241,513,13,57,C);
        Bx(A,B+104,51,428,5,86,C);
        if(M.Detail){
            M.Sign(P(A,B+156,241),Y,341,40,Names[K],Ivory);
            // A double-sided yatai counter serves both aisles of the market.
            const int Print[]={10,6,2,7,0,3};
            for(int Face:{-1,1}){
                Bx(A,B+Face*109.,50,405,5,4,Gold);
                Bx(A+158.,B+Face*103.,147,69,6,89,Bark);
                M.Print(P(A+158.,B+Face*107.,147),Y*Face,60,80,FString::Printf(TEXT("Poster%d"),Print[K]));
                Bx(A-165.,B+Face*110.,154,37,37,61,Lacquer);
                for(double H:{121.,186.})Bx(A-165.,B+Face*110.,H,28,28,7,Soot);
                Bx(A-165.,B+Face*110.,215,2,2,55,Soot);
                for(int Slat=-4;Slat<=4;++Slat)Bx(A+Slat*46.,B+Face*143.,207,42,4,16,C);
            }
        }
        Bx(A,B,114,247,94,18,Soot);
        for(int S:{-1,1}){
            Bx(A+S*209,B-137,191,28,28,52,Lacquer);
            Bx(A+S*209,B-137,219,20,20,14,Soot);
            Bx(A+S*209,B-137,162,20,20,8,Soot);
        }
        if(M.Detail)for(int J=-3;J<=3;++J){
            Bx(A+J*33.,B,127,25,72,7,Ash);
            for(int L=-1;L<=1;++L)Bx(A+J*33.,B+L*20.,137,18,18,13,K==2?Ivory:K==5?Blue:Gold);
        }
    }
}
}

namespace CityGardens
{
enum { Temple, Pool, Play, Tower, Stalls };
int GardenType(int Theme,FRandomStream& Rand)
{
    static constexpr int Types[][8]={
        {Tower,Tower,Tower,Stalls,Stalls,Pool,Temple,Play},
        {Temple,Temple,Stalls,Stalls,Stalls,Pool,Tower,Play},
        {Play,Play,Play,Play,Temple,Pool,Pool,Tower},
        {Temple,Temple,Temple,Temple,Pool,Pool,Pool,Play},
        {Pool,Pool,Play,Tower,Tower,Tower,Stalls,Stalls},
        {Stalls,Stalls,Stalls,Stalls,Tower,Tower,Temple,Pool}
    };
    return Types[FMath::Clamp(Theme,0,5)][Rand.RandHelper(8)];
}
FVector GardenAxis(int Turn)
{
    return Turn==0?FVector::ForwardVector:Turn==1?FVector::RightVector:Turn==2?-FVector::ForwardVector:-FVector::RightVector;
}
}

const TCHAR* CityGardenName(const FMotelCityBlock& Block,FVector* Approach)
{
    FRandomStream Rand(Block.Seed^0x391e274);
    const auto X=CityGardens::GardenAxis(Rand.RandHelper(4));
    if(Approach)*Approach=FVector::CrossProduct(FVector::UpVector,X);
    const TCHAR* Names[]={TEXT("Shrine"),TEXT("Pond garden"),TEXT("Playground"),TEXT("Clock tower"),TEXT("Market")};
    return Names[CityGardens::GardenType(Block.Theme,Rand)];
}

void DrawCityGarden(FCityMesh& M,const FMotelCityBlock& Block)
{
    using namespace CityGardens;
    const FVector2D Size=Block.Bounds.GetSize()*.5-FVector2D(950.,950.);
    if(FMath::Min(Size.X,Size.Y)<1090.)return;
    FRandomStream Rand(Block.Seed^0x391e274);
    const int Turn=Rand.RandHelper(4);
    const FVector X=GardenAxis(Turn),Y=FVector::CrossProduct(FVector::UpVector,X);
    FCourt G{M,FVector(Block.Bounds.GetCenter(),1500.),X,Y,Turn%2?Size.Y:Size.X,Turn%2?Size.X:Size.Y,Block.Seed};
    const int Type=GardenType(Block.Theme,Rand);
    G.Bx(0,0,.7,2*G.W,2*G.D,1.2,Type==Tower?Ash:FColor(197,180,145));
    G.Bx(0,0,1.45,356,2*G.D,.2,Type==Temple?Granite:Ivory);
    G.Border(Type==Temple || Type==Pool || Rand.RandHelper(4)==0);
    switch(Type){
    case Temple:G.Shrine();break;
    case Pool:G.Pond();break;
    case Play:G.Playground();break;
    case Tower:G.Clock();break;
    case Stalls:G.Market();break;
    }
}

