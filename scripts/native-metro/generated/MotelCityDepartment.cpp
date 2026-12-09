#include "MotelCityDepartment.h"
#include "MotelDepartmentPlan.h"

namespace DepartmentPlan
{
const FColor Ink(23,28,46),Cream(248,239,200),Gold(255,193,30),Red(235,40,58),White(248,249,246);
const FColor Steel(121,139,155),Glass(51,81,108),Tile(212,201,183),Dark(46,51,59),Wood(153,86,45);
struct FRange {const TCHAR* Name;int Art;FColor Tone;const TCHAR* Aisles[3];};
const FRange Goods[]={
    {TEXT("FOOD HALL"),39,{212,47,42},{TEXT("Snacks"),TEXT("Bento"),TEXT("Drinks")}},
    {TEXT("BEAUTY"),40,{196,61,123},{TEXT("Skin care"),TEXT("Fragrance"),TEXT("Cosmetics")}},
    {TEXT("PAPER & GIFTS"),41,{19,132,123},{TEXT("Notebooks"),TEXT("Art supplies"),TEXT("Gift wrap")}},
    {TEXT("CAMERAS & AUDIO"),30,{40,78,184},{TEXT("Cameras"),TEXT("Speakers"),TEXT("Hi-fi")}},
    {TEXT("TOY LAND"),35,{208,73,27},{TEXT("Plush toys"),TEXT("Miniatures"),TEXT("Robots")}},
    {TEXT("STREET STYLE"),31,{124,57,164},{TEXT("Streetwear"),TEXT("Sneakers"),TEXT("Basics")}},
    {TEXT("TRAVEL"),46,{26,116,153},{TEXT("Suitcases"),TEXT("Day packs"),TEXT("Travel kits")}},
    {TEXT("WATCHES"),42,{124,81,46},{TEXT("Watches"),TEXT("Alarm clocks"),TEXT("Timepieces")}},
    {TEXT("RECORDS"),27,{138,46,74},{TEXT("Vinyl"),TEXT("New releases"),TEXT("Imports")}}
};
int Range(int Seed,int Level)
{
    if(!Level)return 0;
    // Odd strides cycle through the upper-floor departments without repeats.
    const uint32 U=uint32(Seed);
    return 1+int(((U>>5)+(Level-1)*(1+2*((U>>12)%4)))%8);
}
FString Ad(int Id){return FString::Printf(TEXT("Ad%d"),Id);}
// The same rectangles drive physical fixtures, display dressing and upper-floor
// pathfinding. Keep both stair landings clear and a route past the central hall.
TArray<FPlan::FFixture> FPlan::Fixtures(int Level) const
{
    TArray<FFixture> Out;
    const double C=W-478.;
    const int Pattern=Layout(Level);
    const int Mirror=((uint32(Lot.Seed)>>Level)&1u)?1:-1;
    auto Put=[&](double A,double T,double Width,double Depth,int Form){
        Out.Add({A*Mirror,T,Width*.5,Depth*.5,Form});
    };
    // 0 tall stock rack, 1 open island, 2 canopied concession,
    // 3 wall display, 4 checkout or demonstration counter.
    for(int S:{-1,1}){
        const int Count=FMath::Clamp(int((C-38.)/290.),1,4);
        const double Pitch=(C-100.)/Count;
        switch(Pattern){
        case 0: // Long supermarket aisles, alternating high and low shelves.
            for(int J=0;J<Count;++J)Put(S*(110.+Pitch*(J+.5)),0,126,555,J%2);
            break;
        case 1: // A pair of shop-in-shop halls facing across a central street.
            Put(S*C*.51,0,194,480,2);
            if(C>930.)Put(S*(C-144.),0,112,550,3);
            break;
        case 2: // Short transverse bays with a cross passage between them.
            for(int T:{-1,1})Put(S*C*.5,T*208.,C-315.,138,T==S?0:1);
            break;
        case 3: // Offset concessions with long sightlines around the ends.
            Put(S*C*.56,S*166.,C*.58,205,2);
            Put(S*C*.42,-S*183.,C*.39,128,4);
            break;
        case 4: // A broad gallery flanked by intimate display tables.
            Put(S*(C-131.),0,108,555,3);
            for(int T:{-1,1})Put(S*C*.39,T*189.,146,171,1);
            break;
        default: // One long display spine opposite pairs of short islands.
            for(int J=0;J<Count;++J){
                const double A=S*(110.+Pitch*(J+.5));
                if(S<0)Put(A,0,145,513,J%2?2:0);
                else for(int T:{-1,1})Put(A,T*183.,127,160,J%2?1:4);
            }
        }
        for(int T:{-1,1}){
            const bool Back=D>1407.;
            const double Depth=D-655.-(Back?278.:0.);
            const double Mid=655.+Depth*.5;
            if((Pattern+Level+(S==T?1:0))%3==0){
                Put(S*W*.51,T*Mid,W*.61,156,T>0?4:2);
            }else{
                const int CountBays=FMath::Clamp(int((W-160.)/336.),2,4);
                const double Step=(W-170.)/CountBays;
                for(int J=0;J<CountBays;++J)
                    Put(S*(170.+(J+.5)*Step),T*Mid,125,FMath::Min(Depth-150.,480.),(J+Level+(T>0?1:0))%3);
            }
            if(Back)Put(S*W*.54,T*(D-83.),W*.71,84,3);
        }
    }
    return Out;
}

struct FStore: FPlan
{
    FCityMesh& M;
    FColor Brand,Accent;
    explicit FStore(FCityMesh& In,const FMotelCityLot& L):FPlan(L),M(In){
        const FColor BrandColors[]={{24,44,142},{177,31,48},{15,125,121},{86,36,127},{25,48,66}};
        const FColor Highlights[]={Gold,{252,233,117},{255,158,40},{255,97,150},{0,230,206}};
        const int K=(uint32(L.Seed)>>3)%5;Brand=BrandColors[K];Accent=Highlights[K];
    }
    void B(double A,double T,double H,double Width,double Depth,double Height,FColor C,bool Solid=false){
        M.Box(P(A,T,H),X.GetAbs()*Width+Y.GetAbs()*Depth+FVector(0,0,Height),C,Solid);
    }
    void Glow(double A,double T,double H,double Width,double Depth,double Height,FColor C){
        if(!M.CollisionOnly)M.Neon(P(A,T,H),X.GetAbs()*Width+Y.GetAbs()*Depth+FVector(0,0,Height),C);
    }
    void Print(double A,double T,double H,FVector N,double Width,double Height,int Id){
        if(M.Detail)M.Print(P(A,T,H),N,Width,Height,Ad(Id));
    }
    void Label(double A,double T,double H,FVector N,double Width,double Height,const FString& Text,FColor C=White){
        if(M.Detail)M.Sign(P(A,T,H),N,Width,Height,Text,C);
    }
    void Shell();
    void Tower();
    void Storefront();
    void Mascot(double A,double T,double H,double U);
    void StairsAndSlabs();
    void SalesFloor(int Level);
    void Fixture(const FFixture& R,int Level,int Index);
    void Product(FVector Center,FVector Right,FVector Face,int Kind,int Pattern,FColor C);
};

void FStore::Tower()
{
    if(M.CollisionOnly)return;
    // The shopping podium steps back into a slim office or hotel tower.
    // Its silhouette is identical at all distances, including from a train.
    const uint32 Key=uint32(Lot.Seed);
    const int Stories=16+int((Key>>8)%25),Style=(Key>>17)%3;
    const double Top=Lot.Floors*Rise;
    const FColor Stone=Style==0?FColor(207,209,204):Style==1?FColor(100,124,143):FColor(72,78,92);
    const FColor Window=Style==0?Glass:Style==1?FColor(45,66,92):FColor(70,121,151);
    double A=0.,U=W*.864,V=D*.73,T=-D*.1;
    for(int I=0;I<Stories;++I){
        if(I==Stories*2/3 || I==Stories-3){
            const double Old=U;U*=.81;V*=.82;
            A+=(Old-U)*(Style==0?-.65:Style==1?.65:0.);
        }
        const double H=Top+34.+I*353.;
        B(A,T,H+177.,2*U,2*V,354,Window);
        B(A,T,H+36.,2*U+17.,2*V+17.,72,Stone);
        for(int S:{-1,1}){
            B(A+S*(U-32.),T,H+177.,65,2*V+12.,354,Stone);
            if(I%5==0)Glow(A+S*(U-32.),T+V+9.,H+177.,11,5,355,Accent);
            if(M.Skyline)continue;
            for(int J=-3;J<=3;++J){
                B(A+U*J*.24,T+S*(V+3.),H+207.,11,7,270,Stone);
                B(A+S*(U+3.),T+V*J*.24,H+207.,7,11,270,Stone);
                const uint32 Pattern=HashCombineFast(Key,uint32(I*19+J+S*7));
                if(Pattern%9==0)B(A+U*(J*.24+.08),T+S*(V+2.),H+194.,U*.14,3,217,Cream);
            }
        }
    }
    const double Roof=Top+Stories*353.+34.;
    B(A,T,Roof+60.,2*U+25.,2*V+25.,120,Stone);
    Glow(A,T,Roof+126.,2*U+31.,2*V+31.,16,Accent);
    B(A,T,Roof+267.,U*1.35,V*1.1,300,Ink);
    Label(A,T+V*.55+2.,Roof+277.,Y,U*1.22,164,Lot.Name.ToUpper(),Accent);
    B(A,T,Roof+652.,18,18,488,Steel);
    Glow(A,T,Roof+896.,24,24,20,Red);
}

void FStore::Mascot(double A,double T,double H,double U)
{
    // A relief of a beckoning shop cat, with a raised paw, red collar and coin.
    auto Part=[&](double X0,double Z,double Depth,double SX,double SZ,FColor C){
        B(A+U*X0,T+Depth,H+U*Z,U*SX,5,U*SZ,C);
    };
    Part(0,0,0,12,12,Ink);Part(0,0,3,11,11,Cream);
    const int Icon=(uint32(Lot.Seed)>>21)%3;
    for(int S:{-1,1}){
        const double Ear=Icon==1?7.:Icon==2?2.5:4.;
        Part(S*4.,6,0,4,Ear,Ink);Part(S*4.,6,3,3,Ear-1,Cream);Part(S*4.,6,6,1.6,Ear-2,Red);
        if(Icon==2){
            Part(S*2.6,1,6,4,2.7,Ink);Part(S*2.5,1,9,1.5,1.4,Cream);
        }else{
            Part(S*2.5,1,6,2,.65,Ink);Part(S*2.5,.5,6,.65,1,Ink);
        }
        Part(S*4.,-1,6,1.4,.65,Red);
    }
    Part(0,-.6,6,1.4,.9,Red);Part(0,-2.,6,2,.55,Ink);
    Part(0,-4.,6,11,1.4,Red);Part(0,-5.4,9,2,2,Gold);
    Part(-7.,-1.,0,4,9,Ink);Part(-7.,-1.,3,3,8,Cream);
    for(int K=-1;K<=1;++K)Part(-7.+K*.71,1.8,6,.32,1.2,Ink);
}

void FStore::Storefront()
{
    if(M.CollisionOnly)return;
    const double Top=Rise*Lot.Floors;
    if(Facade()!=0){
        const bool Timber=Facade()==1,Deco=Facade()==2;
        const FColor Frame=Timber?FColor(83,47,33):Deco?FColor(243,223,177):Ink;
        const FColor Line=Timber?FColor(255,181,92):Deco?Gold:Accent;
        const double Directory=(uint32(Lot.Seed)&1u?1.:-1.)*(W-164.);
        // A full-height corner directory doubles as a street blade sign.
        B(Directory,D+46.,Top*.5,289,93,Top,Frame);
        for(int I=0;I<Lot.Floors;++I){
            const auto& G=Goods[Range(Lot.Seed,I)];
            const double H=Rise*I+166.;
            B(Directory,D+95.,H,260,9,299,G.Tone);
            Label(Directory,D+101.,H+36.,Y,219,104,FString::Printf(TEXT("%dF"),I+1),Cream);
            Label(Directory,D+101.,H-74.,Y,227,34,G.Name);
            for(int S:{-1,1}){
                B(S*(W+12.),0,H,26,445,300,Frame);
                Print(S*(W+26.),0,H,S*X,176,264,G.Art);
            }
            if(I==0)continue;
            if(Timber){
                // Deep cedar eaves and alternating bands of timber fins.
                B(0,D+52.,H+136.,W*2,108,25,Wood);
                B(0,D+56.,H+151.,W*2+13.,116,9,Ink);
                for(double A=-W+25.;A<W;A+=49.){
                    if(FMath::Abs(A-Directory)<170. || FMath::Abs(A)<W*.73)continue;
                    B(A,D+45.,H,13,75,242,Wood);
                }
            }else if(Deco){
                for(int S:{-1,1})for(int J=0;J<3;++J){
                    const double A=S*(W*.19+J*22.);
                    B(A,D+47.,H,20,93,342,Frame);
                    Glow(A,D+95.,H,3,3,341,Line);
                }
            }else{
                // Offset glowing display panels break the regular window grid.
                const double A=(I%2?1.:-1.)*W*.18;
                B(A,D+38.,H,392,78,322,Frame);
                Glow(A,D+78.,H,363,5,309,Line);
                B(A,D+82.,H,345,4,295,Ink);
                Print(A,D+86.,H,Y,187,277,G.Art);
            }
        }
        const FColor Canopy=Deco?Ink:Frame;
        if(Deco)for(int I=0;I<3;++I){
            B(0,D+39.,Top+45.+I*73.,W*(1.15-.24*I),83,74,Frame);
            Glow(0,D+82.,Top+71.+I*73.,W*(1.15-.24*I),6,7,Gold);
        }
        B(0,D+47.,322.,W*1.35,138,137,Canopy);
        Label(0,D+118.,320.,Y,W*1.23,102,Lot.Name.ToUpper(),Cream);
        Glow(0,D+117.,256.,W*1.35,6,8,Line);
        for(int S:{-1,1}){
            B(S*259.,D+31.,126.,53,63,252,Frame);
            Glow(S*259.,D+65.,126.,7,5,250,Line);
            if(Timber)for(int J=0;J<5;++J){
                const double A=S*(344.+J*86.);
                B(A,D+69.,213.,79,6,74,Brand);
                B(A,D+74.,193.,74,2,4,Cream);
            }
        }
        if(!Deco){B(Directory,D+38.,Top+89.,231,49,189,Frame);Mascot(Directory,D+65.,Top+106.,13.);}
        return;
    }
    // A projecting marquee, a blade sign for the cross street, and a floor
    // directory visible from the sidewalk. Keep the full entrance clear.
    B(0,D+36.,322.,2*W+44.,146,134,Brand);
    Glow(0,D+109.,256.,2*W+46.,8,9,Accent);
    Glow(0,D+109.,389.,2*W+46.,8,10,Accent);
    Label(0,D+112.,321.,Y,W*1.42,106,Lot.Name.ToUpper(),Cream);
    for(int S:{-1,1}){
        B(S*(W-82.),D+29.,Top*.5,133,83,Top,Brand);
        Glow(S*(W-82.),D+74.,Top*.5,21,8,Top,Accent);
        B(S*W*.48,D+10.,123.,177,24,237,Ink);
        Print(S*W*.48,D+24.,123.,Y,147,218,S>0?37:36);
        for(int I=0;I<Lot.Floors;++I){
            const double H=I*Rise+194.;
            const auto& G=Goods[Range(Lot.Seed,I)];
            B(S*(W+7.),0,H,19,288,253,Brand);
            Print(S*(W+18.),0,H,S*X,155,229,G.Art);
        }
    }
    const double Blade=(uint32(Lot.Seed)&1?1.:-1.)*(W-95.);
    B(Blade,D+123.,Top*.5+178.,31,212,Top-455.,Ink);
    for(int S:{-1,1}){
        for(int I=1;I<Lot.Floors;++I){
            const auto& G=Goods[Range(Lot.Seed,I)];
            const double H=Rise*I+167.;
            B(Blade+S*17.,D+123.,H,4,193,301,G.Tone);
            Print(Blade+S*20.,D+123.,H+39.,X*S,126,187,G.Art);
            Label(Blade+S*20.,D+123.,H-91.,X*S,173,35,FString::Printf(TEXT("%dF"),I+1),Cream);
        }
    }
    B(0,D+28.,Top*.5+192.,572,56,Top-392.,Brand);
    for(int S:{-1,1})Glow(S*279.,D+59.,Top*.5+192.,12,8,Top-392.,Accent);
    Mascot(0,D+60.,Top-173.,18.);
    for(int I=0;I<Lot.Floors;++I){
        const auto& G=Goods[Range(Lot.Seed,I)];
        const double Pitch=(Top-740.)/Lot.Floors,H=406.+(I+.5)*Pitch;
        B(0,D+60.,H,518,7,Pitch-8.,G.Tone);
        Label(-201.,D+65.,H,Y,87,Pitch*.68,FString::Printf(TEXT("%dF"),I+1),Cream);
        Label(45.,D+65.,H,Y,354,Pitch*.51,G.Name);
    }
    B(0,D+40.,Top+16.,2*W+28.,97,31,Brand);
    Glow(0,D+90.,Top+11.,2*W+32.,5,11,Accent);
}

void FStore::Shell()
{
    const double Top=Rise*Lot.Floors;
    if(M.Skyline){
        B(0,0,Top*.5,2*W,2*D,Top,Glass);
        for(int I=0;I<Lot.Floors;++I)B(0,0,Rise*I+285.,2*W+11.,2*D+11.,98,Brand);
    }else{
        for(int S:{-1,1}){
            B(S*(W-10.),0,Top*.5,20,2*D,Top,Ink,true);
            // Lay out windows as real openings with a continuous solid sill.
            // A fine grille keeps customers and pursuers inside on upper floors.
            for(int I=0;I<Lot.Floors;++I){
                const double H=Rise*I;
                B(0,S*(D-10.),H+283.,2*W,20,114,Brand,true);
                const double Gap=I?0.:213.;
                for(int T:{-1,1}){
                    const double Mid=T*(W+Gap)*.5;
                    B(Mid,S*(D-10.),H+54.,W-Gap,20,108,Brand,true);
                    const int Bars=FMath::Max(2,FMath::RoundToInt32((W-Gap)/63.));
                    for(int J=0;J<=Bars;++J){
                        if(!J && I && T<0)continue;
                        const double A=T*FMath::Lerp(Gap,W-10.,double(J)/Bars);
                        B(A,S*(D-10.),H+165.,11,18,124,Steel,true);
                    }
                }
                Glow(0,S*(D+3.),H+269.,2*W,6,10,Accent);
                if(I>0){
                    for(int T:{-1,1}){
                        const auto& G=Goods[Range(Lot.Seed,I)];
                        const double A=T*(W*.54);
                        B(A,S*(D+12.),H+169.,445,27,281,G.Tone);
                        Print(A-T*108.,S*(D+28.),H+168.,S*Y,166,250,G.Art);
                        Label(A+T*92.,S*(D+28.),H+201.,S*Y,190,79,FString::Printf(TEXT("%dF"),I+1),Cream);
                        Label(A+T*92.,S*(D+28.),H+125.,S*Y,191,34,G.Name);
                    }
                }
                B(S*(W+3.),0,H+123.,8,2*D,244,Glass);
                B(S*(W+6.),0,H+293.,12,2*D,93,Brand);
                if(M.Detail)for(double T=-D+70.;T<D;T+=151.)
                    B(S*(W+10.),T,H+124.,7,9,247,Steel);
            }
            Label(0,S*(D-24.),262.,-S*Y,336,36,S>0?TEXT("EXIT   /   MAIN STREET"):TEXT("EXIT   /   BACK STREET"),Cream);
        }
        Label(0,-D-5.,286.,-Y,W,53,Lot.Name.ToUpper(),Cream);
        StairsAndSlabs();
        for(int I=0;I<Lot.Floors;++I)SalesFloor(I);
    }
    Storefront();
    Tower();
}

void FStore::StairsAndSlabs()
{
    const double Core=W-478.;
    B(0,0,Rise*Lot.Floors-12.,2*W,2*D,24,Dark,true);
    for(int I=0;I<Lot.Floors;++I){
        const double H=I*Rise+(I?0.:4.);
        const auto& G=Goods[Range(Lot.Seed,I)];
        const FColor Floors[]={Tile,{240,216,219},{199,169,114},{116,137,155},{232,192,120},{142,139,160},{169,197,202},{153,122,92},{129,86,62}};
        const FColor Deck=Floors[Range(Lot.Seed,I)];
        B(0,0,H-11.,2*Core,Run,22,Deck,true);
        for(int S:{-1,1}){
            B(0,S*(Half+D)*.5,H-11.,2*W,D-Half,22,Deck,true);
            B(S*(Core+10.),0,I*Rise+Rise*.5,20,Run,Rise,Ink,true);
            B(S*(W-244.),0,I*Rise+Rise*.5,14,Run,Rise,Steel,true);
            B(S*(Core-3.),0,H+168.,8,Run-9,270,G.Tone);
            Label(S*(Core-9.),0,H+189.,-S*X,450,126,FString::Printf(TEXT("%dF"),I+1),Cream);
            Label(S*(Core-9.),0,H+84.,-S*X,475,43,G.Name);
            for(int LaneId=0;LaneId<2;++LaneId){
                const double A=Lane(S,LaneId);
                const int Side=LaneId==(I&1)?Entry(S,I):-Entry(S,I-1);
                const bool Ascend=LaneId==(I&1),Open=Ascend?I<Lot.Floors-1:I>0;
                if(!Open){
                    B(A,0,H+154.,217,Run,310,Brand,true);
                    for(int T:{-1,1})Print(A,T*(Half+1.),H+153.,T*Y,152,228,T==1?37:38);
                    continue;
                }
                const int Destination=I+(Ascend?1:-1);
                // Close the dead end of each shaft. The approach above a
                // descending flight must leave headroom under the next run.
                B(A,-Side*(Half-9.),H+137.,215,18,274,Brand,true);
                Print(A,-Side*(Half+1.),H+141.,-Side*Y,131,195,G.Art);
                B(A,Side*(Half+12.),H+266.,213,24,67,Brand);
                Glow(A,Side*(Half+25.),H+234.,210,3,4,Accent);
                Label(A,Side*(Half+26.),H+266.,Side*Y,185,33,
                    FString::Printf(TEXT("%s   %dF"),Ascend?TEXT("UP"):TEXT("DOWN"),Destination+1),Cream);
                if(!Ascend)continue;
                for(int J=0;J<20;++J){
                    const double T=Side*(Half-17.-34.*J),Top=I*Rise+(J+1)*17.;
                    B(A,T,Top-19.,215,34,38,Dark,true);
                    B(A,T+Side*13.,Top+.3,214,5,.6,Gold);
                    if(M.Detail){
                        for(int Hand:{-1,1}){
                            B(A+Hand*101.,T,Top+88.,6,35,18,Accent);
                            if(J%4==1)B(A+Hand*101.,T,Top+44.,4,4,88,Steel);
                        }
                    }
                }
            }
        }
        if(!M.Detail)continue;
        for(double T=-D+95.;T<D;T+=110.){
            const double Width=FMath::Abs(T)<Half?2*Core:2*W-23.;
            B(0,T,H+.15,Width,1,.3,{142,149,142});
        }
        for(int S:{-1,1}){
            B(S*159.,0,H+.4,12,2*D-31.,.4,G.Tone);
            for(int T:{-1,1})B(S*(Core*.5+80.),T*Landing,H+.4,Core-160.,11,.4,G.Tone);
        }
        for(double T=-D+141.;T<D-90.;T+=362.)for(int S:{-1,1}){
            const double A=S*Core*.49;
            B(A,T,I*Rise+303.,247,29,11,Dark);
            Glow(A,T,I*Rise+297.,232,18,3,Cream);
        }
    }
}

void FStore::Product(FVector Center,FVector Right,FVector Face,int Kind,int Pattern,FColor C)
{
    auto Piece=[&](double A,double B0,double H,double SX,double SY,double SZ,FColor Color){
        M.Box(Center+Right*A+Face*B0+FVector(0,0,H),Right.GetAbs()*SX+Face.GetAbs()*SY+FVector(0,0,SZ),Color);
    };
    auto Disc=[&](double A,double B0,double H,double Radius,FColor Tint){
        const FVector O=Center+Right*A+Face*B0+FVector(0,0,H);
        auto Rim=[&](double Angle){return O+Right*(FMath::Cos(Angle)*Radius)+FVector(0,0,FMath::Sin(Angle)*Radius);};
        for(int J=0;J<12;++J){
            const auto U=Rim(J*PI/6.),V=Rim((J+1)*PI/6.);
            if(Right.Cross(FVector::UpVector).Dot(Face)>0)M.Quad(O,U,V,O,Tint);
            else M.Quad(O,V,U,O,Tint);
        }
    };
    if(Kind==0 && Pattern%3==1){
        // Box lunches with rice, pickles and grilled fish.
        Piece(0,0,4,33,23,8,Ink);Piece(0,0,8,31,20,1,Red);
        Piece(-7,0,10,13,17,4,White);Piece(-7,1,13,4,4,2,Red);
        Piece(7,-4,11,12,8,5,{219,134,74});Piece(7,6,10,11,6,3,{97,158,74});
        Piece(0,10,10,27,2,2,Cream);return;
    }
    if(Kind==1 && Pattern%3){
        if(Pattern%3==1){
            Piece(0,0,8,24,15,16,C);Piece(0,0,18,7,8,5,Gold);
            Piece(0,0,24,13,9,7,Ink);Piece(0,8,8,13,1,8,Cream);
        }else for(int J=-1;J<=1;++J){
            Piece(J*10.,0,7,8,8,14,Ink);Piece(J*10.,0,15,7,7,3,Gold);
            Piece(J*10.,0,20,5,5,8,J?Red:C);
        }
        return;
    }
    if(Kind==2 && Pattern%2){
        for(int I=0;I<4;++I){
            Piece(I%2*2.,0,3+I*6,31,21,6,I%2?Cream:C);
            Piece(I%2*2.,11,3+I*6,27,1,4,White);
        }
        return;
    }
    if(Kind==3 && Pattern%3){
        if(Pattern%3==1){
            Piece(0,0,16,22,21,32,Wood);
            Disc(0,11,12,9,Ink);Disc(0,11.5,12,4,Steel);Disc(0,11,25,3,Ink);
        }else{
            Piece(0,0,7,34,23,14,Steel);Piece(0,12,8,31,1,10,Ink);
            Disc(9,13,8,4,White);Piece(-6,13,8,11,1,4,C);
        }
        return;
    }
    if(Kind==4 && Pattern%3){
        if(Pattern%3==1){
            Piece(0,0,9,32,15,9,C);Piece(0,0,16,17,14,8,C);
            Piece(0,7,16,13,1,5,Glass);
            for(int S:{-1,1})Disc(S*10.,8,5,5,Ink);
        }else{
            Piece(0,0,11,19,14,20,Steel);Piece(0,0,26,22,17,11,C);
            Piece(0,9,26,15,1,4,Ink);
            for(int S:{-1,1})Piece(S*14.,0,12,7,8,14,C);
        }
        return;
    }
    if(Kind==5 && Pattern%2){
        for(int S:{-1,1}){
            Piece(S*8.,0,2,12,25,4,White);Piece(S*8.,0,7,12,23,7,C);
            Piece(S*8.,-6,13,12,11,7,C);Piece(S*8.,1,11,9,6,1,Cream);
        }
        return;
    }
    if(Kind==6 && Pattern%2){
        Piece(0,0,14,23,17,28,C);Piece(0,10,10,19,6,12,Ink);
        Piece(0,12,15,16,3,2,Gold);Piece(0,0,29,10,4,4,Dark);return;
    }
    if(Kind==7 && Pattern%2){
        Piece(0,0,4,22,18,8,Wood);Piece(0,0,19,9,8,26,C);
        Disc(0,6,20,10,Gold);Disc(0,6.4,20,8,Ink);
        Piece(0,7,23,1,1,6,White);Piece(2,7,20,5,1,1,White);return;
    }
    if(Kind==1 || (Kind==0 && Pattern%3==0)){
        // Bottles with shoulders, caps and wraparound labels.
        for(int S:{-1,1}){
            Piece(S*8,0,12,12,13,24,C);Piece(S*8,0,26,7,7,5,Gold);
            Piece(S*8,7,13,11,1,8,Cream);
        }
    }else if(Kind==3 || Kind==7){
        Piece(0,0,13,33,22,26,Kind==3?Ink:C);
        Piece(0,12,13,19,4,19,Steel);
        Piece(0,15,13,14,3,14,Kind==3?Glass:Cream);
        if(Kind==7){
            Piece(0,17,16,1,1,7,Ink);Piece(2,17,13,5,1,1,Ink);
        }else Piece(9,0,27,8,7,3,Red);
    }else if(Kind==4){
        Piece(0,0,12,23,17,24,C);
        for(int S:{-1,1}){
            Piece(S*9,0,26,7,8,6,C);Piece(S*5,9,16,3,2,3,Ink);
            Piece(S*7,9,4,6,6,5,Cream);
        }
        Piece(0,9,10,8,2,5,Cream);
    }else if(Kind==5){
        for(int K=0;K<3;++K)Piece(K-1.,0,4+K*7,31,23,7,K==1?Cream:C);
    }else if(Kind==6){
        Piece(0,0,15,24,21,27,C);Piece(0,0,30,11,5,5,Steel);
        for(int S:{-1,1})Piece(S*7,0,2,4,7,4,Ink);
    }else if(Kind==8){
        Piece(0,0,15,32,21,30,C);
        Disc(0,11.,15,12.,Ink);Disc(0,11.5,15,4.,Gold);
    }else{
        const double Height=23.+Pattern%9;
        Piece(0,0,Height*.5,30,21,Height,C);
        Piece(0,11,Height*.67,26,1,6,Cream);
        Piece(-7,11,Height*.27,9,1,6,Gold);
        if(Kind==2)for(int K=-2;K<=2;++K)Piece(K*6.,12,Height*.5,1,1,Height,Ink);
    }
}

void FStore::Fixture(const FFixture& R,int Level,int Index)
{
    const int Kind=Range(Lot.Seed,Level);
    const auto& G=Goods[Kind];
    const double H=Level*Rise+(Level?0.:4.);
    const bool Across=R.HX>=R.HY;
    const FVector Right=Across?X:Y,Face=Across?Y:X;
    const double U=Across?R.HX:R.HY,V=Across?R.HY:R.HX;
    const bool Stall=R.Form==2,Counter=R.Form==4,High=R.Form==0 || R.Form==3;
    const int Rows=High?(Kind==7?3:4):1;
    const double Deck=High?16.:Counter?97.:Stall?88.:68.;
    const double Top=Deck+39.*Rows;
    const FColor Base=(Kind==2 || Kind==7 || Kind==8)?Wood:Kind==1?White:Ink;
    const FColor Trim=Kind==7?Gold:G.Tone;
    const auto Center=P(R.A,R.T,H);
    auto Part=[&](double A,double T,double Z,double SX,double SY,double SZ,FColor C){
        M.Box(Center+Right*A+Face*T+FVector(0,0,Z),Right.GetAbs()*SX+Face.GetAbs()*SY+FVector(0,0,SZ),C);
    };
    auto Shine=[&](double A,double T,double Z,double SX,double SY,double SZ,FColor C){
        M.Neon(Center+Right*A+Face*T+FVector(0,0,Z),Right.GetAbs()*SX+Face.GetAbs()*SY+FVector(0,0,SZ),C);
    };
    if(M.CollisionOnly){
        const double Height=High?Top:Deck;
        B(R.A,R.T,H+Height*.5,R.HX*2,R.HY*2,Height,Base,true);
        if(Stall)for(int S:{-1,1})for(int T:{-1,1})
            B(R.A+S*(R.HX-7.),R.T+T*(R.HY-7.),H+124.,11,11,248,Base,true);
        return;
    }
    Part(0,0,Deck*.5,U*2-6.,V*2-6.,Deck,Base);
    Part(0,0,Deck,U*2,V*2,5,Kind==0?Wood:Steel);
    if(High)Part(0,0,(Deck+Top)*.5,U*2-5.,2*V-64.,Top-Deck,Base);
    if(Stall){
        for(int S:{-1,1})for(int T:{-1,1})Part(S*(U-7.),T*(V-7.),124.,11,11,248,Base);
        Part(0,0,249.,2*U,2*V,44,Trim);
        Shine(0,0,226.,2*U,2*V,3,Cream);
        if(Kind==0)for(int J=-3;J<=3;++J)
            Part(J*U*.27,0,275.,U*.13,V*2,8,White);
    }
    if(!M.Detail)return;
    const FColor Colors[]={Red,Cream,Gold,G.Tone,{72,166,143},{88,122,208},{232,119,68}};
    const int Category=Index%3;
    const bool Rail=Kind==5 && High && Category!=1;
    if(Rail)Part(0,0,Top-13.,U*2,2*V-14.,4,Steel);
    for(int S:{-1,1}){
        const double SignZ=Stall?249.:High?Top+14.:Deck*.54;
        if(High)Part(0,S*(V-4.),SignZ,2*U,8,29,Trim);
        if(!High && !Stall)Part(0,S*(V-2.),SignZ,U*1.55,4,32,Trim);
        M.Sign(Center+Face*(S*(V+1.))+FVector(0,0,SignZ),Face*S,U*1.46,20,
            Counter && !Level?TEXT("CHECKOUT"):G.Aisles[Category],Cream);
        const int Count=FMath::Clamp(int((U*2.-16.)/(Rail?52.:45.)),1,10);
        if(High){
            const double Height=FMath::Min(107.,V*2.35);
            Part(S*(U-2.),0,Top*.5,4,2*V,Top,Base);
            M.Print(Center+Right*(S*(U+1.))+FVector(0,0,Top*.52),Right*S,Height*.65,Height,Ad(G.Art));
        }
        if(Counter && !Level){
            Part(0,S*18.,Deck+12.,9,7,24,Dark);
            Part(0,S*18.,Deck+31.,43,7,28,Ink);
            Part(0,S*22.,Deck+31.,37,2,22,Glass);
            Part(0,S*23.5,Deck+34.,26,1,3,Cream);
            continue;
        }
        for(int Row=0;Row<(Rail?1:Rows);++Row){
            const double Z=Deck+Row*39.;
            const double Offset=S*(V-16.);
            if(High){
                Part(0,Offset,Z,2*U,32,4,Steel);
                Shine(0,S*(V-.5),Z,2*U,1,2,Kind==7?Gold:Cream);
            }
            for(int J=0;J<Count;++J){
                const double A=((J+.5)/Count-.5)*(U*2.-(Stall?34.:14.));
                const int Pattern=int((uint32(Lot.Seed)+Index*17+Row*5+J+Level*11)%103u);
                const auto C=Colors[Pattern%7];
                if(Rail){
                    Part(A,Offset,Top-21.,3,3,16,Steel);
                    Part(A,Offset,Top-61.,32,7,64,C);
                    Part(A,Offset,Top-40.,48,8,20,C);
                    Part(A,Offset+S*5.,Top-33.,11,2,5,White);
                    Part(A,Offset+S*5.,Top-52.,16,2,9,G.Tone);
                }else{
                    // Vary packaging within an aisle while matching its sign.
                    const int Stock=Kind==0?(Category+2)%3:Kind==5?int(Category==1):Category;
                    const int Variant=Kind==5?Stock:Stock+6*Pattern;
                    // One featured product per shelf keeps the floor legible and
                    // limits the number of unique meshes in a multi-storey block.
                    if(M.Dress && J==Count/2 && (!High || Row==2)){
                        const TCHAR* Line=nullptr;
                        const TCHAR* Match=nullptr;
                        switch(Kind){
                        case 0:if(Category!=2)Line=Category==1?TEXT("LunchBoxes"):TEXT("Desserts");break;
                        case 2:Line=Category==1?TEXT("ArtStudio"):TEXT("Stationery");break;
                        case 3:Line=Category==0?TEXT("Gadgets"):TEXT("AudioShop");
                            if(Category==0)Match=TEXT("Camera|Bellows");
                            break;
                        case 4:Line=Category==0?TEXT("Plushies"):TEXT("TinToys");break;
                        case 5:Line=Category==1?TEXT("Shoes"):TEXT("Millinery");break;
                        case 6:Line=TEXT("Bags");break;
                        case 7:if(Category!=1){Line=TEXT("Accessories");Match=TEXT("PocketWatch");}break;
                        case 8:Line=TEXT("AudioShop");Match=TEXT("VinylDeck|Headphones|CDPlayer");break;
                        default:break;
                        }
                        const auto Spot=Center+Right*A+Face*Offset+FVector(0,0,Z+(High?2.:2.5));
                        if(Line && M.Display(Line,HashCombineFast(Lot.Seed,GetTypeHash(Spot)),Spot,Face*S,{30.,39.,High?34.:46.},1.15f,Match))continue;
                    }
                    Product(Center+Right*A+Face*Offset+FVector(0,0,Z+3.),Right,Face*S,Kind,Variant,C);
                }
            }
        }
    }
    // Hero displays in the centre of low islands are visible over the stock.
    if(!High && !Counter && V>48.){
        Part(0,0,Deck+27.,U*1.18,17,54,Trim);
        for(int S:{-1,1})M.Sign(Center+Face*(S*9.)+FVector(0,0,Deck+36.),Face*S,U,19,G.Name,Cream);
        if(Kind==4){
            Part(0,0,Deck+85.,56,40,60,Gold);
            for(int S:{-1,1}){
                Part(S*23.,0,Deck+116.,16,25,17,Gold);
                for(int T:{-1,1})Part(S*12.,T*21.,Deck+91.,6,3,6,Ink);
                Part(0,S*22.,Deck+76.,18,5,8,Cream);
            }
        }
    }
}

void FStore::SalesFloor(int Level)
{
    const int Kind=Range(Lot.Seed,Level);
    const auto& G=Goods[Kind];
    const double H=Level*Rise,Core=W-478.;
    int Id=0;
    for(const auto& R:Fixtures(Level))Fixture(R,Level,Id++);
    if(!M.Detail)return;
    // Distinct overhead silhouettes identify a department from the stair door.
    if(Kind==0 || Kind==2 || Kind==8){
        for(int J=-5;J<=5;++J){
            B(0,J*64.,H+294.,Core*1.88,19,33,Wood);
            if(J%2==0)Glow(0,J*64.,H+276.,Core*1.81,9,4,Cream);
        }
    }else if(Kind==1 || Kind==7){
        for(int J=0;J<4;++J){
            const double A=106.+J*64.,T=117.+J*58.;
            for(int S:{-1,1}){
                Glow(S*A,0,H+287.,7,T*2,7,Kind==7?Gold:Cream);
                Glow(0,S*T,H+287.,A*2,7,7,Kind==7?Gold:Cream);
            }
        }
    }else{
        for(int J=-2;J<=2;++J){
            const double T=J*134.;
            B(0,T,H+298.,Core*1.45,15,19,Steel);
            for(int S:{-1,1}){
                const double A=S*(J%2?78.:120.);
                B(A,T,H+269.,4,4,54,Steel);
                B(A,T,H+238.,48,46,34,Kind==4?(J%2?Red:Gold):G.Tone);
                Glow(A,T,H+219.,45,44,4,Cream);
            }
        }
    }
    // Hanging directories are readable from both entrances. Each end leads
    // to a different stair core, so its up/down information is reversed.
    for(int T:{-1,1}){
        const double B0=T*(Half+184.);
        B(0,B0,H+258.,387,13,83,Ink);
        for(int Pin:{-1,1})B(Pin*159.,B0,H+306.,4,4,30,Steel);
        Glow(0,B0,H+215.,389,14,4,G.Tone);
        for(int Face:{-1,1}){
            const int UpSide=(Level&1)?-T:T;
            const bool Right=Face==-UpSide;
            FString Line;
            if(Level<Lot.Floors-1)Line=Right?TEXT("UP  >"):TEXT("<  UP");
            if(Level>0){
                const FString Down=Right?TEXT("<  DOWN"):TEXT("DOWN  >");
                Line=Line.IsEmpty()?Down:Right?Down+TEXT("      ")+Line:Line+TEXT("      ")+Down;
            }
            Label(0,B0+Face*8.,H+274.,Y*Face,356,29,FString::Printf(TEXT("%dF    %s"),Level+1,G.Name),Cream);
            Label(0,B0+Face*8.,H+236.,Y*Face,321,23,Line,Gold);
        }
    }
}
}

void DrawCityDepartment(FCityMesh& M,const FMotelCityLot& Lot)
{
    DepartmentPlan::FStore Store(M,Lot);
    Store.Shell();
}

FString CityDepartmentLabel(const FMotelCityLot& Lot,int Floor)
{
    return DepartmentPlan::Goods[DepartmentPlan::Range(Lot.Seed,Floor)].Name;
}

TArray<FVector> CityDepartmentLights(const FMotelCityLot& Lot)
{
    const DepartmentPlan::FPlan Plan(Lot);
    TArray<FVector> Lights;
    for(int I=0;I<Lot.Floors;++I){
        for(int S:{-1,1}){
            for(int T:{-1,1})Lights.Add(Plan.P(S*Plan.W*.50,T*Plan.D*.63,I*DepartmentPlan::Rise+244.));
            Lights.Add(Plan.P(S*(Plan.W-478.)*.51,0,I*DepartmentPlan::Rise+255.));
            Lights.Add(Plan.P(S*(Plan.W-244.),DepartmentPlan::Landing*Plan.Entry(S,I),I*DepartmentPlan::Rise+253.));
        }
    }
    return Lights;
}

