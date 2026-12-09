#include "MotelCityLoft.h"
#include "MotelCityLoftPlan.h"

namespace CityLoft
{
namespace
{
const FColor Wood(142,84,51),Honey(193,141,86),Dark(48,43,42),Cream(237,219,181),Paper(252,239,205),
    Slate(59,76,85),Warm(255,210,133),Brick(167,64,45),Green(62,110,91),Blue(47,74,116);

struct FBuilder : FPlan
{
    FCityMesh& M;
    bool Traditional;
    FColor Wall,Frame,Brand;
    int Serial=0;
    FBuilder(FCityMesh& Mesh,const FMotelCityLot& In):FPlan(In),M(Mesh)
    {
        Traditional=In.District==ECityDistrict::OldTown || In.District==ECityDistrict::Sakura ||
            In.District==ECityDistrict::Forest || (uint32(In.Seed)%5u)==0;
        const FColor Palette[]={Brick,Green,Blue,{118,50,76},{46,96,111},{128,77,37}};
        Brand=Palette[(uint32(In.Seed)>>5)%UE_ARRAY_COUNT(Palette)];
        Wall=Traditional?Cream:(uint32(In.Seed)&8)?FColor(196,202,196):FColor(223,213,203);
        Frame=Traditional?Wood:Slate;
    }
    void B(double A,double T,double H,double W,double Dp,double Z,FColor C,bool Solid=false)
    {
        M.Box(P(A,T,H),{Dp,W,Z},C,Solid);
    }
    void Lit(double A,double T,double H,double W,double Dp,double Z,FColor C=Warm)
    {
        M.Neon(P(A,T,H),{Dp,W,Z},C);
    }
    void Slab(double A,double U,double T,double V,double Top,double Thickness,FColor C,bool Solid)
    {
        if(U>A && V>T)B((A+U)*.5,(T+V)*.5,Top-Thickness*.5,U-A,V-T,Thickness,C,Solid);
    }
    void Goods(double A,double T,double H,double W,double Dp,int Facing,int Form)
    {
        if(Mirror<0 && (Facing&1))Facing=4-Facing;
        DrawCityLoftFixture(M,Lot,Mirror*A,T,H,W,Dp,Facing,Serial++,Form);
    }
    void Floors()
    {
        const double Cut=L+Lane;
        // Finish the inside face of the recessed wing, including the return at
        // the side passage. Only the upper slab has an opening for the stairs.
        const double Bounds[]={-D,Step,Porch,D};
        for(int I=0;I<3;++I){
            const double A=Bounds[I],T=Bounds[I+1],E=Edge((A+T)*.5);
            if(T<=A)continue;
            Slab(L,E,A,T,4,8,Traditional?Honey:Cream,false);
            Slab(Cut,E,A,T,Rise,22,Traditional?Honey:Cream,true);
            Slab(L,Cut,A,FMath::Min(T,-Half),Rise,22,Honey,true);
            Slab(L,Cut,FMath::Max(A,Half),T,Rise,22,Honey,true);
            Slab(L-5,E+5,A,T,2*Rise,19,Frame,true);
        }
        B(L,0,Rise,18,2*D,2*Rise,Wall,true);
        B((L+Rear)*.5,-D,Rise,Rear-L,18,2*Rise,Wall,true);
        B((Rear+R)*.5,Step,Rise,R-Rear,18,2*Rise,Wall,true);
        B(R,(Step+Porch)*.5,Rise,18,Porch-Step,2*Rise,Wall,true);
        if(Porch<D){
            B((Front+R)*.5,Porch,Rise,R-Front,18,2*Rise,Wall,true);
            B(Front,(Porch+D)*.5,Rise,18,D-Porch,2*Rise,Wall,true);
        }
        for(int S:{-1,1}){
            const double EndY=S<0?-D:Step,StartY=Side+S*Door*.5;
            B(Rear,(EndY+StartY)*.5,Rise,18,FMath::Abs(EndY-StartY),2*Rise,Wall,true);
            B(Rear,StartY,120,27,10,240,Frame);
        }
        B(Rear,Side,460,18,Door,440,Wall,true);
        B(Rear,Side,268,28,Door+20,56,Brand);
        M.Sign(P(Rear+15,Side,268),X,174,32,Lot.Name,Paper);
        M.Sign(P(Rear-15,Side,268),-X,154,28,TEXT("SIDE EXIT"),Paper);
        // Stone paving traces the alley from the street around the return.
        Slab(R+11,R+159,Step,D,3,4,{155,156,144},false);
        Slab(Rear+11,R+159,-D,Step,3,4,{155,156,144},false);
        for(int I=0;I<2;++I){
            const double H=I*Rise;
            Lit(R-26,(Step+Porch)*.5,H+246,7,Porch-Step-48,5);
            Lit(L+27,0,H+285,6,D*1.55,6);
        }
    }
    void Bay(double A,double U,double Base)
    {
        const double C=(A+U)*.5,W=U-A;
        B(C,D,Base+36,W,19,72,Frame,true);
        B(C,D,Base+264,W,19,152,Wall,true);
        // Open picture windows show real stock and the street. A transparent
        // collision pane keeps jumping characters inside the building.
        M.Solids.Add({P(C,D,Base+130),{11,W,116},0.f});
        B(C,D,Base+72,W,27,6,Honey);
        const int N=FMath::Max(1,FMath::RoundToInt(W/(Traditional?74.:152.)));
        for(int I=0;I<=N;++I)B(A+W*I/N,D,Base+130,7,17,119,Frame);
        B(C,D,Base+179,W,15,5,Frame);
        if(Traditional)for(int I=0;I<N;++I)B(A+W*(I+.5)/N,D+4,Base+130,3,6,114,Wood);
    }
    void Frontage()
    {
        Bay(L,Entry-Door*.5,0);Bay(Entry+Door*.5,Front,0);Bay(L,Front,Rise);
        const double C=(L+Front)*.5,W=Front-L;
        B(Entry,D,291,Door,19,98,Wall,true);
        for(int S:{-1,1})B(Entry+S*Door*.5,D,121,12,24,242,Frame);
        B(C,D+17,284,W+12,18,72,Brand);
        M.Sign(P(C,D+27,284),Y,W*.74,48,Lot.Name,Paper);
        B(C,D+29,247,W+18,57,8,Frame);
        Lit(C,D+48,241,W-20,4,4);
        B(C,D+19,653,W+26,52,19,Frame);
        if(Traditional){
            B(C,D+28,410,W,64,13,Dark);
            B(C,D+55,467,W,8,8,Wood);
            for(double A=L+12;A<Front;A+=24)B(A,D+55,439,5,6,55,Wood);
            for(int I=0;I<5;++I){
                B(Entry+(I-2)*40,D+13,224,37,3,39,Brand);
                B(Entry+(I-2)*40,D+15,210,37,1,3,Cream);
            }
        }else{
            B(C,D+13,552,W,12,14,Brand);
            for(double A=L+10;A<Front;A+=66)B(A,D+14,603,8,12,81,Frame);
            Lit(C,D+26,550,W,3,4,Paper);
        }
        B(Front-34,D+44,429,16,80,120,Brand);
        for(int S:{-1,1})M.Sign(P(Front-34+9*S,D+44,429),S*X,62,44,TEXT("2F"),Paper);
    }
    // Decorative surfaces share the slab cuts with collision, including the
    // opening over the stair. Only nearby blocks need individual board seams.
    void FinishFloor(double A,double U,double T,double V,double H)
    {
        if(U<=A || V<=T)return;
        const bool Timber=Traditional || H>Rise*.5;
        const FColor Boards[]={{169,126,89},{188,143,103},{179,133,95},{195,154,112}};
        const FColor Tiles[]={{185,181,168},{196,193,180},{190,186,173},{201,197,182}};
        const double Pitch=Timber?25.:63.,Run=Timber?172.:63.;
        auto Face=[&](double X0,double X1,double Y0,double Y1,double Z,FColor C){
            const auto A0=P(X0,Y0,Z),A1=P(X1,Y0,Z),A2=P(X1,Y1,Z),A3=P(X0,Y1,Z);
            if(Mirror>0)M.Quad(A0,A3,A2,A1,C);
            else M.Quad(A0,A1,A2,A3,C);
        };
        Face(A,U,T,V,H+.12,Timber?Wood:FColor(123,123,113));
        for(int I=FMath::FloorToInt(A/Pitch);I*Pitch<U;++I){
            const double Stagger=Timber?((I+3000)%3)*Run/3.:0.;
            for(int J=FMath::FloorToInt((T-Stagger)/Run);J*Run+Stagger<V;++J){
                const double X0=FMath::Max(A,I*Pitch+.38),X1=FMath::Min(U,(I+1)*Pitch-.38);
                const double Y0=FMath::Max(T,J*Run+Stagger+.4),Y1=FMath::Min(V,(J+1)*Run+Stagger-.4);
                const uint32 Tone=HashCombineFast(uint32(I),uint32(J)^uint32(Lot.Seed))%4;
                if(X1>X0 && Y1>Y0)Face(X0,X1,Y0,Y1,H+.48,Timber?Boards[Tone]:Tiles[Tone]);
            }
        }
    }
    void Disc(FVector Center,FVector Normal,double Radius,FColor Tint)
    {
        const auto Across=FVector::UpVector.Cross(Normal);
        auto Rim=[&](double T){return Center+(Across*FMath::Cos(T)+FVector::UpVector*FMath::Sin(T))*Radius;};
        for(int I=0;I<16;I+=2)
            M.Quad(Center,Rim(I*PI/8.),Rim((I+1)*PI/8.),Rim((I+2)*PI/8.),Tint);
    }
    void ListeningWall(double A,double T,double H,double W)
    {
        const FColor Covers[]={Brick,{49,105,129},{224,159,61},Green,{141,80,98},Paper};
        B(A,T,H+150,5,W,192,Dark);
        const int Count=FMath::Clamp(FMath::FloorToInt((W-36.)/67.),3,8);
        const double Pitch=(W-28.)/Count,Size=FMath::Min(58.,Pitch-8.);
        for(int Row=0;Row<2;++Row){
            const double Z=H+111+Row*65.;
            B(A-9,T,Z-30,19,W-22,4,Honey);
            for(int I=0;I<Count;++I){
                const double V=T+(I+.5-Count*.5)*Pitch;
                const int K=I+Row*Count;
                const FColor Cover=Covers[(K+(uint32(Lot.Seed)>>5))%6];
                B(A-5,V,Z,3,Size,Size,Cover);
                const bool Vinyl=(K+Row)%3!=1;
                if(Vinyl){
                    Disc(P(A-7,V,Z),-X,Size*.39,Slate);
                    Disc(P(A-7.5,V,Z),-X,Size*.35,{26,29,34});
                    Disc(P(A-8,V,Z),-X,Size*.12,K%2?Paper:Brick);
                    Disc(P(A-8.4,V,Z),-X,1.2,Dark);
                }else{
                    for(int J=-2;J<=2;++J)B(A-7,V+J*Size*.14,Z+J*3.,1,Size*.08,Size*.46,J%2?Cream:Dark);
                    B(A-7,V,Z+Size*.38,1,Size*.61,3,Paper);
                }
                B(A-18,T+(I+.5-Count*.5)*Pitch,Z-30,1,17,3,Paper);
            }
        }
        M.Sign(P(A-3,T,H+223),-X,W*.78,20,TEXT("STAFF PICKS   /   VINYL"),Cream);
    }
    void FeatureWall()
    {
        // The long return opposite the stair is the focal point upstairs.
        const double A=Rear-12,W=Step+D-44.;
        const auto Theme=Upstairs();
        B(A,Side,Rise+148,5,W,273,Frame);
        for(double T=Side-W*.5+6;T<Side+W*.5;T+=12.)B(A-3,T,Rise+148,4,7,273,Wood);
        if(Theme==EUpper::Listening)ListeningWall(A-6,Side,Rise,W*.81);
        else{
            const double Span=FMath::Min(187.,W*.41);
            B(A-6,Side,Rise+162,6,Span+15,156,Dark);
            M.Print(P(A-10,Side,Rise+162),-X,Span,142,CityLoftArt(Lot));
            const double Wing=(W-Span)*.5-35.;
            for(int S:{-1,1}){
                const double V=Side+S*(W+Span)*.25;
                B(A-6,V,Rise+162,6,Wing,155,Brand);
                B(A-10,V,Rise+162,2,Wing-10,144,Cream);
                if(Theme==EUpper::Library){
                    for(int J=0;J<2;++J){
                        const double Z=Rise+114+J*61.;
                        B(A-18,V,Z,20,Wing-12,4,Wood);
                        for(int K=0;K<7;++K)B(A-17,V+(K-3)*(Wing-25)/7.,Z+17+K%3,12,(Wing-31)/7.,30+2*(K%3),K%3==0?Green:K%2?Brick:Blue);
                    }
                }else{
                    Disc(P(A-12,V,Rise+186),-X,FMath::Min(31.,Wing*.27),S<0?Brick:Green);
                    M.Sign(P(A-12,V,Rise+126),-X,Wing-16,17,S<0?Lot.Name:FString(CityTradeName(Lot.Kind)),Dark);
                }
            }
        }
        B(A-12,Side,Rise+287,29,W,7,Dark);
        Lit(A-21,Side,Rise+282,5,W-13,3);
    }
    void InteriorFinish()
    {
        if(!M.Detail || M.CollisionOnly)return;
        const double Cut=L+Lane,Bounds[]={-D,Step,Porch,D};
        for(int I=0;I<3;++I){
            const double T=Bounds[I],V=Bounds[I+1],E=Edge((T+V)*.5);
            if(V<=T)continue;
            FinishFloor(L,E,T,V,4);
            FinishFloor(Cut,E,T,V,Rise);
            FinishFloor(L,Cut,T,FMath::Min(V,-Half),Rise);
            FinishFloor(L,Cut,FMath::Max(T,Half),V,Rise);
        }
        for(int Level=0;Level<2;++Level){
            const double H=Level*Rise,Top=H+315;
            const double MinA=Level?L+20:Cut+20;
            B(L+11,0,H+15,6,2*D,24,Frame);
            B(R-11,(Porch+Step)*.5,H+15,6,Porch-Step,24,Frame);
            B((Rear+L)*.5,-D+11,H+15,Rear-L,6,24,Frame);
            B((Rear+L)*.5,-D+12,H+259,Rear-L,9,8,Honey);
            B(Rear-11,Side,H+259,6,Step+D,6,Honey);
            for(int S:{-1,1}){
                const double Start=Level?Side:Side+S*Door*.5,EndY=S<0?-D:Step;
                B(Rear-11,(Start+EndY)*.5,H+15,6,FMath::Abs(EndY-Start),24,Frame);
            }
            // A pair of tracks and repeated timber ribs follow the changing
            // width of the ceiling. The lower ribs stop at the open stair.
            const int Bays=FMath::CeilToInt(2*D/214.);
            for(int I=0;I<Bays;++I){
                const double T=D*(2.*(I+.5)/Bays-1.),E=FMath::Min(Edge(T-9),Edge(T+9))-15;
                B((E+MinA)*.5,T,Top,E-MinA,13,9,Traditional?Wood:Dark);
                for(double A:{Cut+72.,Rear-108.}){
                    B(A,T,Top-10,15,28,13,Dark);
                    Lit(A,T,Top-17,11,21,2,Paper);
                }
            }
            for(double A:{Cut+72.,Rear-108.})B(A,0,Top-5,6,2*D-19,6,Frame);
            const double C=(L+Rear)*.5;
            B(C,-D+13,H+181,235,8,87,Brand);
            M.Sign(P(C,-D+18,H+188),Y,215,25,Lot.Name,Paper);
            M.Sign(P(C,-D+18,H+159),Y,212,13,Level?TEXT("2F"):TEXT("1F   /   STREET"),Cream);
        }
        FeatureWall();
    }
    void WindowDisplays()
    {
        if(!M.Detail || M.CollisionOnly)return;
        const auto Theme=Upstairs();
        const double A=(L+Entry-Door*.5)*.5,U=(Front+Entry+Door*.5)*.5;
        const double W=Entry-Door*.5-L,V=Front-Entry-Door*.5;
        // A printed silk banner floats inside a narrow strip of the glass,
        // leaving the centre of the window open to the shop beyond.
        const double Banner=FMath::Min(83.,V*.55);
        B(U,D-14,134,Banner,3,111,Brand);
        B(U,D-14,189,Banner+10,6,5,Wood);
        M.Print(P(U,D-11,134),Y,Banner-7,102,CityLoftArt(Lot));
        B(A,D,78,W-11,41,9,Wood);
        const int N=FMath::Clamp(FMath::FloorToInt(W/49.),2,10);
        for(int I=0;I<N;++I){
            const double Q=A+(I+.5-N*.5)*(W-16)/N;
            const FColor C=I%3==0?Brick:I%2?Blue:Green;
            if(Theme==EUpper::Listening){
                B(Q,D-6,101,35,4,36,C);
                Disc(P(Q,D-3,101),Y,15,Dark);
                Disc(P(Q,D-2,101),Y,4,Paper);
            }else if(CityDiningTrade(Lot.Kind)){
                B(Q,D-4,86,32,20,6,Cream);
                B(Q,D-4,95,21,18,13,C);
                B(Q,D-4,102,19,16,2,Honey);
            }else{
                B(Q,D-6,101,25,8,37,C);
                B(Q,D-1,108,19,1,4,Cream);
                B(Q,D-1,94,14,1,9,Honey);
            }
        }
        B(A,D-3,185,W-14,15,7,Frame);
        Lit(A,D-4,180,W-21,6,3);
        const double Blade=L+45;
        B(Blade,D+17,471,64,8,136,Brand);
        B(Blade,D+17,539,74,22,5,Frame);
        B(Blade,D+17,403,74,22,5,Frame);
        M.Print(P(Blade,D+23,471),Y,56,126,CityLoftArt(Lot));
        M.Sign(P(A,D+13,375),Y,W*.83,22,CityTradeName(Lot.Kind),Paper);
        // A framed wayfinding panel on the street-facing corner of the
        // recessed side passage is visible before the alley entrance.
        const double T=Porch-125;
        B(R+11,T,149,7,155,166,Frame);
        M.Print(P(R+16,T,164),X,144,115,CityLoftArt(Lot));
        M.Sign(P(R+16,T,86),X,136,19,TEXT("SIDE ENTRY"),Cream);
        Lit(R+18,T,235,6,157,5);
    }
    void Stairs()
    {
        const double Cut=L+Lane;
        for(int I=0;I<18;++I){
            const double H=Rise*(I+1)/18.,T=Up*(-Half+(I+.5)*32.);
            B(Axis(),T,H*.5,Lane,32,H,Frame,true);
            B(Axis(),T,H-2,Lane,32,4,Honey);
            B(Axis(),T-Up*13,H+.4,Lane,3,.8,Cream);
            if(I%2==0){
                B(L+24,T,H+43,5,5,86,Dark);
                B(L+24,T,H+86,7,65,7,Wood);
            }
        }
        // A full-height partition keeps the ground-floor aisle separate from
        // the flight. The low second-floor balustrade protects the opening.
        B(Cut,0,Rise*.5,14,2*Half,Rise,Frame,true);
        B(Cut,0,Rise+52,13,2*Half,104,Dark,true);
        B(Cut,0,Rise+105,18,2*Half,6,Honey);
        B(Axis(),-Up*Half,Rise+52,Lane,12,104,Dark,true);
        B(Axis(),-Up*Half,Rise+105,Lane,17,6,Honey);
        B(Cut+8,0,235,3,425,53,Brand);
        M.Sign(P(Cut+10,0,235),X,394,31,FString::Printf(TEXT("%s  2F  %s"),Up*Mirror>0?TEXT("<"):TEXT(">"),*CityLoftLabel(Lot,1)),Paper);
        for(int S:{-1,1}){
            Lit(Axis(),S*Half,2*Rise-29,138,8,7);
            B(L+12,S*Half,500,4,26,130,Brand);
        }
    }
    void Table(double A,double T,bool Low)
    {
        const double H=Low?39.:76.;
        if(Low){
            B(A,T,Rise+3,178,222,6,{190,179,122});
            for(int S:{-1,1})B(A+S*84,T,Rise+6,5,222,1,Green);
        }
        B(A,T,Rise+H-3,124,82,6,Honey,true);
        for(int S:{-1,1}){
            B(A+52*S,T,Rise+H*.5,8,67,H-6,Wood);
            if(!Low){
                B(A,T+S*78,Rise+22,136,50,44,Frame,true);
                B(A,T+S*78,Rise+46,136,50,8,Brand);
                B(A,T+S*101,Rise+64,136,7,78,Brand,true);
            }else B(A,T+S*78,Rise+12,59,50,12,Brand);
            B(A,T+S*21,Rise+H+1,61,30,2,Cream);
            B(A+17,T+S*21,Rise+H+7,9,9,11,Green);
            B(A-9,T+S*21,Rise+H+3,19,19,3,Paper);
        }
        B(A,T,Rise+288,2,2,51,Dark);
        Lit(A,T,Rise+256,34,34,24);
    }
    void FoodCounter()
    {
        const double A=R-119,T=(Step+Porch)*.5,W=Porch-Step-48.;
        B(A,T,49,85,W,98,Wood,true);
        B(A,T,101,97,W+3,7,Honey);
        B(R-29,T,158,35,W,10,Frame);
        const FString Trade=CityTradeName(Lot.Kind);
        const bool Drinks=Trade==TEXT("Coffee") || Trade==TEXT("Tea") || Trade==TEXT("Roasters");
        const bool Trays=Trade==TEXT("Sushi") || Trade==TEXT("Bento") || Trade==TEXT("Skewers");
        const bool Pastry=Trade==TEXT("Bakery") || Trade==TEXT("Donuts") || Trade==TEXT("Melonpan") ||
            Trade==TEXT("Chocolate") || Trade==TEXT("Mochi") || Trade==TEXT("Wagashi");
        const int N=FMath::Max(2,FMath::FloorToInt(W/85.));
        if(Pastry){
            B(A,T,153,75,W,4,Frame);
            for(int S:{-1,1})B(A,T+S*(W*.5-4),128,74,6,48,Frame);
            Lit(A-29,T,150,4,W-16,3);
        }else if(Drinks){
            B(A,T,124,52,68,39,Slate);
            B(A,T,146,52,68,5,Cream);
            for(int S:{-1,1})B(A-27,T+15*S,127,5,9,9,Dark);
        }
        for(int I=0;I<N;++I){
            const double V=T+W*((I+.5)/N-.5);
            if(Pastry || Trays){
                B(A,V,107,43,56,4,Trays?Dark:Paper);
                for(int J=-1;J<=1;++J)for(int S:{-1,1}){
                    B(A+10*S,V+J*16,113,14,13,8,Trays?Paper:Honey);
                    B(A+10*S,V+J*16,118,15,14,3,Trays?(J==0?Green:Brick):(J==0?Cream:Wood));
                }
            }else if(Drinks){
                if(FMath::Abs(V-T)>45.){
                    B(A,V,107,17,17,4,Paper);
                    B(A,V,114,11,11,12,Brand);
                    B(A,V,120,9,9,1,Wood);
                    B(A,V+7,115,3,4,5,Brand);
                }
            }else{
                B(A,V,107,29,39,4,Paper);
                B(A,V,114,20,20,12,Brand);
                B(A,V,121,17,17,2,I%2?Honey:Green);
                for(int J:{-1,1})B(A,V+J*2,123,29,1,1,Wood);
            }
            B(R-30,V,179,12,13,33,I%2?Green:Brick);
            B(R-30,V,198,6,7,7,Dark);
            if(I%2==0)Lit(A,V,242,24,24,38);
        }
        B(R-12,T,212,4,163,119,Frame);
        M.Print(P(R-15,T,212),-X,155,111,CityLoftArt(Lot));
        B(Rear-135,-D+61,52,216,96,104,Slate,true);
        B(Rear-135,-D+61,107,219,99,5,Cream);
        for(int I=0;I<3;++I)B(Rear-209+I*72,-D+63,122,53,49,26,Dark);
    }
    void Furnish()
    {
        const EUpper Use=Upstairs();
        const bool Dining=CityDiningTrade(Lot.Kind);
        const double T=(Step+Porch)*.5,Span=Porch-Step-48.;
        const int N=FMath::Max(2,FMath::CeilToInt(Span/239.));
        if(Dining)FoodCounter();
        else{
            for(int I=0;I<N;++I)Goods(R-66,T+Span*((I+.5)/N-.5),4,98,Span/N-4,1,0);
            Goods(Rear-144,-D+71,4,234,102,0,3);
            Goods(L+Lane+62,0,4,97,204,3,1);
        }
        // Wide lots have a second merchandising aisle. Keep a continuous
        // passage on the staircase side and across both door thresholds.
        if(Rear-L>1180.){
            const double A=(L+Lane+Rear)*.5;
            if(Dining){
                Table(A,0,Use==EUpper::TeaRoom);
                for(int I=-1;I<=1;++I){
                    B(A,I*125,47,78,113,94,Wood,true);
                    B(A,I*125,97,85,117,6,Honey);
                    B(A,I*125,107,20,20,14,Green);
                    Lit(A,I*125,240,22,22,33);
                }
            }else{
                for(int S:{-1,1}){
                    Goods(A,S*121,4,121,218,1,2);
                    Goods(A+S*69,S*162,Rise,138,147,0,1);
                }
            }
        }

        if(Dining){
            const bool Low=Use==EUpper::TeaRoom;
            Table(Rear-113,-D+154,Low);
            Table(FMath::Min(Edge(-117),Edge(117))-116,0,Low);
            Table(Front-116,D-143,Low);
            if(D>727.)Table(FMath::Min(Edge(166),Edge(400))-116,283,Low);

            return;
        }
        // Long shelves surround reading and listening tables. Smaller galleries
        // feature single exhibits on islands, with an open sightline between them.
        Goods(Rear-136,-D+74,Rise,224,105,0,0);
        if(Use==EUpper::Exhibition){
            for(int I=0;I<3;++I){
                const double V=(I-1)*(D*.54),A=FMath::Min(Edge(V-85),Edge(V+85))-164;
                Goods(A,V,Rise,140,134,1,1);
                Lit(A,V,Rise+295,56,46,8);
            }
            B(L+14,0,Rise+167,6,160,169,Wood);
            M.Print(P(L+19,0,Rise+167),X,151,160,CityLoftArt(Lot));
        }else{
            for(int I=0;I<N;++I)Goods(R-66,T+Span*((I+.5)/N-.5),Rise,98,Span/N-4,1,0);
            if(Use==EUpper::Collection){
                Goods(L+Lane+71,93,Rise,109,232,3,2);
                Goods(Rear-88,Side,Rise,128,194,1,1);
            }else{
                const bool Music=Use==EUpper::Listening;
                B(L+Lane+65,0,Rise+40,98,376,80,Honey,true);
                for(int I=-1;I<=1;++I){
                    const double A=L+Lane+64,V=I*120.;
                    B(A+85,V,Rise+23,39,39,46,Brand,true);
                    B(A,V,Rise+82,48,65,5,Music?Dark:Paper);
                    if(Music){
                        B(A,V,Rise+86,32,32,3,Slate);
                        B(A,V,Rise+88,10,10,2,Brick);
                        B(A-33,V,Rise+99,16,31,38,Dark);
                    }else{
                        B(A,V,Rise+85,46,2,1,Wood);
                        B(A-32,V,Rise+99,3,3,38,Frame);
                        Lit(A-28,V,Rise+118,17,22,6);
                    }
                }
            }
        }
    }
};
}
}

void DrawCityLoft(FCityMesh& Mesh,const FMotelCityLot& Lot)
{
    CityLoft::FBuilder Builder(Mesh,Lot);
    Builder.Floors();
    Builder.Frontage();
    if(Mesh.Skyline)return;
    Builder.Stairs();
    Builder.Furnish();
    Builder.InteriorFinish();
    Builder.WindowDisplays();
}

