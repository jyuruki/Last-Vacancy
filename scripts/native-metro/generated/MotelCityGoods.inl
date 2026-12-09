// Retail bays are built in their own frame. Horizontal coordinates span
// -50..50, depth increases towards the customer and heights are centimetres.
// A long wall can carry several coordinated displays, with independent stock.
namespace Goods
{
const FColor Leaf(63,129,72),Lime(149,179,70),Peach(237,156,117),Rose(243,119,157),Aqua(81,192,189),Blue(44,80,135);
const FColor Bright[]={Rose,Gold,Aqua,Peach,Blue,Red,Lime,Ivory};
struct FBay
{
    FBuilding& B;
    FVector Origin,U,V;
    double Span,Depth;
    int Variant,Form;
    uint32 Key;
    FColor Frame,Panel,Dye;
    bool Low()const{return Form==1;}
    bool Wall()const{return Form==0;}
    FColor Swatch(int I)const{return Bright[(Key+uint32(I)*3u)%8];}
    FVector At(double X,double Y,double Z)const{return Origin+U*(X*Span*.01)+V*(Y*Depth*.01)+FVector(0,0,Z);}
    void Part(double X,double Y,double Z,double W,double D,double H,FColor C,bool GlowOnly=false){
        const FVector S=U.GetAbs()*(W*Span*.01)+V.GetAbs()*(D*Depth*.01)+FVector(0,0,H);
        if(GlowOnly)B.Mesh.Neon(At(X,Y,Z),S,C);else B.Mesh.Box(At(X,Y,Z),S,C);
    }
    void Plate(double X,double Y,double Z,double W,double H,const TCHAR* Text,FColor C){
        B.Mesh.Sign(At(X,Y,Z),V,W*Span*.01,H,Text,C);
    }
    // Faceted vase, bottle, planter or lamp shade.
    void Turn(double X,double Y,double Z,double R,double End,double H,FColor C){
        const double Unit=FMath::Min(Span,Depth)*.01;
        const FVector P=At(X,Y,Z),Q=P+FVector(0,0,H);
        FVector Last=U*Unit;
        for(int I=1;I<=8;++I){
            const double T=PI*.25*I;
            const FVector Next=(U*FMath::Cos(T)+V*FMath::Sin(T))*Unit;
            B.Mesh.Quad(P+Last*R,Q+Last*End,Q+Next*End,P+Next*R,C);
            B.Mesh.Quad(Q,Q+Next*End,Q+Last*End,Q,C);Last=Next;
        }
    }
    // Vertical rings and faces. Use the same physical radius in both axes.
    void Disc(double X,double Y,double Z,double R,FColor C,double Hole=0.){
        const FVector P=At(X,Y,Z);
        FVector Last=U;
        for(int I=1;I<=12;++I){
            const double T=PI*I/6.;
            const auto Next=U*FMath::Cos(T)+FVector(0,0,FMath::Sin(T));
            const auto A=P+Last*R,D=P+Next*R,E=P+Next*Hole,F=P+Last*Hole;
            B.Mesh.Quad(A,D,E,F,C);B.Mesh.Quad(F,E,D,A,C);Last=Next;
        }
    }
    void Strut(double X,double Z,double EX,double EZ,double Y,double Thickness,FColor C){
        const auto A=At(X,Y,Z),D=At(EX,Y,EZ);
        const auto R=(D-A).GetSafeNormal().Cross(V)*Thickness;
        const auto T=V*Thickness;
        const FVector Corners[]={R+T,R-T,-R-T,-R+T};
        for(int I=0;I<4;++I){
            const auto P=Corners[I],Q=Corners[(I+1)%4];
            B.Mesh.Quad(A+P,A+Q,D+Q,D+P,C);
        }
    }
    void Counter(){
        const bool Studio=B.Trade==Bikes || B.Trade==Guitars || B.Trade==Models || B.Trade==Electronics;
        const bool Gift=B.Trade==Flowers || B.Trade==Apparel || B.Trade==Bags || B.Trade==Kimono;
        Part(0,0,46,96,90,84,Studio?Slate:Frame);
        Part(0,0,91,100,98,6,Studio?Oak:Panel);
        if(!B.Detail)return;
        if(Variant%2)for(int I=-5;I<=5;++I)Part(I*8.,46,47,4,2,71,Panel);
        else Part(0,46,70,93,2,3,Dye);
        if(!B.Mesh.Display(TEXT("Market"),Key,At(-24,4,94),V,{Depth*.49,Span*.35,44.},1.f,TEXT("CounterReceiptTill"))){
            Part(-24,4,96,31,21,5,Ink);Part(-24,4,106,5,5,17,Ink);
            Part(-24,6,119,29,5,21,Ink);Part(-24,9,119,25,1,15,Glass);
            Part(-24,10,119,16,1,2,Aqua,true);
        }
        const TCHAR* CounterItem=B.Trade==Mart?TEXT("KonbiniHotCase"):
            B.Trade==Kimono?TEXT("YukataGetaPair"):Gift?TEXT("ShopLuckyCat"):B.Trade==Souvenir?TEXT("DarumaDoll"):nullptr;
        if(CounterItem && B.Mesh.Display(TEXT("Market"),Key,At(22,0,94),V,{Depth*.79,Span*.42,66.},1.f,CounterItem))return;
        if(Studio){
            Part(19,0,95,43,52,2,Leaf);
            Part(12,4,98,22,23,5,Steel);Part(17,3,101,9,11,3,Ink);
            for(int I=0;I<3;++I){Part(29+4*I,-5,97,2,22,2,Steel);Part(29+4*I,8,97,3,8,3,Swatch(I));}
            Plate(0,48,57,78,14,TEXT("REPAIR"),Ivory);
        }else if(Gift){
            for(int I=0;I<2;++I){
                const double X=I?29:11;
                Part(X,4,107,15,11,26,Swatch(I));
                for(int S:{-1,1})Part(X+S*3,4,123,1,1,8,Timber);
                Part(X,4,127,7,1,1,Timber);
            }
        }else{
            Part(21,7,95,23,17,2,Ink);
            Turn(35,-15,94,6,6,3,Timber);Turn(35,-15,97,5,2,6,Gold);
            Part(5,-14,105,13,3,22,Paper);Part(5,-12,109,10,1,3,Dye);
        }
    }
    void GameCabinet(){
        // Mix the high bits as well as the index. Consecutive bays in a row
        // often share the low bits of the shop's seed.
        const uint32 Mix=(Key^(Key>>16))*0x45d9f3bu;
        const int Game=int((Mix>>10)%7);
        const bool Alt=(Mix&512u)!=0;
        const TCHAR* Titles[][2]={{TEXT("BAY DRIFT"),TEXT("TOUGE 86")},{TEXT("MATSURI"),TEXT("DON BEAT")},
            {TEXT("DOJO IX"),TEXT("NEON DUEL")},{TEXT("GALAXY"),TEXT("LUNA RAID")},
            {TEXT("ICE RINK"),TEXT("PUCK POP")},{TEXT("STEP MIX"),TEXT("PARA STAR")},
            {TEXT("BLOCK JAM"),TEXT("GEM DROP")}};
        const FColor Black(18,19,33),Pink(237,41,108),Cyan(48,182,228);
        const FColor Livery[]={Red,Gold,Blue,Aqua,Cyan,Pink,Lime};
        const auto Paint=Alt?Livery[(Game+4)%7]:Livery[Game];
        const auto Shell=Game==1?Timber:Game==2 || Game==5?Ivory:Black;
        const double K=Low()?.67:1.;
        auto Block=[&](double X,double Y,double Z,double W,double D,double H,FColor C,bool Lit=false){
            Part(X,Y,4+Z*K,W,D,H*K,C,Lit);
        };
        if(Game==4){
            // A low hockey table with a suspended score gantry.
            Part(0,0,38,81,77,68,Black);Part(0,0,78,96,92,12,Paint);
            Part(0,0,85,91,87,3,Ivory);
            for(int S:{-1,1}){
                Part(46*S,0,89,4,88,9,Black);Part(0,45*S,89,94,3,9,Paint);
                Part(0,45*S,Low()?107:120,2,3,Low()?36:62,Steel);
            }
            Part(0,0,Low()?124:149,17,95,7,Black);
            if(!B.Detail)return;
            Part(0,0,87,1,86,1,Red);
            for(int S:{-1,1}){
                Turn(28*S,12*S,87,8,8,3,S<0?Red:Blue);Turn(28*S,12*S,90,4,3,7,S<0?Red:Blue);
                Part(46*S,0,90,2,31,4,Cyan,true);
            }
            Turn(-11,3,87,5,5,2,Ink);
            Part(0,40,Low()?122:151,46,11,21,Black);
            Plate(0,46,Low()?122:151,42,12,Titles[Game][Alt],Glow);
            return;
        }
        const bool Race=Game==0,DrumGame=Game==1,Dance=Game==5,Retro=Game==3 || Game==6;
        const double W=Retro?65.:Dance?93.:Race?89.:82.;
        const double Top=Race?168.:DrumGame?190.:Retro?208.:199.;
        const double Screen=Race?111.:DrumGame?133.:131.;
        const double Height=Retro?85.:Dance?85.:62.;
        Block(0,-17,43,W-8,59,86,Shell);
        Block(0,-22,(75+Top)*.5,W,41,Top-75,Shell);
        Block(0,0,Screen,W-8,4,Height+6,Black);
        if(!Dance)Block(0,4,78,W,31,10,Paint);
        for(int S:{-1,1})Block(S*(W*.5-2),-1,Screen,4,8,Height+12,Paint,true);
        Block(0,0,Top-11,W+3,18,23,Paint);
        Block(0,10,Top-11,W-3,3,19,Black);
        if(Race){
            Block(0,19,12,55,57,21,Slate);Block(0,35,37,40,26,29,Paint);
            Block(0,44,70,39,8,72,Paint);Block(0,39,76,27,3,54,Ink);
            Block(0,43,112,22,8,20,Black);
        }else if(Dance){
            Block(0,21,9,91,54,15,Steel);
            for(int S:{-1,1})Block(S*34,44,56,3,3,84,Red);
            Block(0,44,98,70,3,5,Red);
        }else if(DrumGame){
            for(int S:{-1,1}){
                Block(S*23,27,42,34,36,78,Red);
                Block(S*23,28,79,37,39,9,Ivory);
            }
        }else{
            Block(0,17,79,W-5,28,8,Shell);
            Block(0,16,74,W-6,27,3,Paint,true);
        }
        if(!B.Detail)return;
        Plate(0,12,4+(Top-11)*K,W-10,15*K,Titles[Game][Alt],Paper);
        // Pixel graphics are part of the cabinet geometry so no screen
        // texture or per-machine render target needs to be streamed.
        auto Pixel=[&](double X,double Z,double SX,double SZ,FColor C){
            Block(X*W*.38,4,Screen+Z*Height*.44,SX*W*.38,.8,SZ*Height*.44,C,true);
        };
        if(Race){
            Pixel(0,.56,2,.67,Blue);Pixel(.55,.6,.24,.32,Gold);
            for(int J=0;J<6;++J){
                const double Z=.14-J*.19,Shift=(Alt?1.:-1.)*.018*(5-J)*(5-J);
                for(int S:{-1,1})Pixel(Shift+S*(.12+.118*J),Z,.10,.19,J%2?Red:Ivory);
                if(!(J%2))Pixel(Shift,Z,.035,.13,Paper);
            }
            Pixel(0,-.67,.43,.24,Red);Pixel(0,-.49,.29,.15,Aqua);
            Disc(0,20,4+85*K,18*K,Steel,14*K);Block(0,20,85,19,2,3,Ink);
            Block(19,17,87,3,4,19,Steel);Block(19,17,98,5,5,6,Red);
        }else if(DrumGame){
            for(int S:{-1,1}){
                Pixel(0,.48*S,2,.04,Gold);
                for(int J=0;J<6;++J)Disc(-24+J*9,5,4+(Screen+S*9)*K,(J%3?5:7)*K,J%2?Cyan:Red);
                for(int I:{-1,1})Block(S*23+I*6,28,86,1.5,27,3,Oak);
            }
        }else if(Dance){
            for(int I=-1;I<=1;++I)for(int J=-1;J<=1;++J)
                Block(I*29,21+J*16,17,27,15,2,(I==0)!=(J==0)?(I?Pink:Cyan):Ink,I==0 || J==0);
            for(int J=0;J<10;++J){
                const double X=((J*3+J/3)%4-1.5)*.49,Z=.83-(J%5)*.38;
                Pixel(X,Z,.07,.25,J%2?Pink:Cyan);
                for(int S:{-1,1})Pixel(X+S*.06,Z+.05,.09,.09,Paper);
            }
        }else{
            if(Game==2){
                for(int S:{-1,1}){
                    Pixel(.49*S,.79,.86,.09,S<0?Gold:Cyan);
                    const FColor C=S<0?Red:Blue;
                    Pixel(S*.43,.23,.23,.27,Peach);Pixel(S*.43,-.19,.31,.58,C);
                    Pixel(S*.24,.01,.37,.14,C);
                    for(int I:{-1,1})Pixel(S*.43+I*.13,-.66,.13,.39,C);
                }
                Pixel(0,-.93,2,.05,Gold);
            }else if(Game==3){
                for(int J=-2;J<=2;++J)for(int I=0;I<2;++I){
                    Pixel(J*.39,.72-I*.40,.21,.12,I?Pink:Lime);
                    for(int S:{-1,1})Pixel(J*.39+S*.1,.62-I*.40,.06,.10,I?Pink:Lime);
                }
                Pixel(.15,-.13,.032,.25,Gold);Pixel(.15,-.71,.12,.29,Paper);Pixel(.15,-.86,.46,.12,Cyan);
            }else{
                for(int J=-3;J<=3;++J)for(int I=0;I<1+((J+6)*5)%4;++I)
                    Pixel(J*.27,-.82+I*.25,.24,.22,Swatch(J+I));
                Pixel(-.14,.71,.48,.16,Pink);Pixel(.02,.53,.16,.24,Pink);
            }
            const int Players=Game==2?2:1;
            for(int I=0;I<Players;++I){
                const double X=Players==2?I*39.-19.5:0.;
                Block(X-10,18,89,2,3,13,Steel);Block(X-10,18,97,5,6,6,I?Blue:Red);
                for(int J=0;J<4;++J)Block(X+4+J%2*6,15+J/2*7,84,4,4,3,Swatch(J),true);
            }
            Block(0,14,43,10,2,15,Slate);Block(0,16,43,2,1,8,Gold);
        }
    }
    void Machine(){
        if(B.Trade==Arcade || B.Trade==RetroGames){GameCabinet();return;}
        const double Top=Low()?138.:205.;
        const int T=B.Trade;
        const bool Coin=T==Laundry,Gashapon=T==Gacha,Crane=T==Claw;
        const bool Booth=T==Karaoke || T==CapsulePhoto;
        Part(0,-11,Top*.5+2,94,71,Top-4,Coin?Ivory:Booth?Dye:Ink);
        if(!B.Detail)return;
        if(Coin){
            const int Rows=Low() || Variant%3==0?1:2;
            for(int I=0;I<Rows;++I){
                const double Z=53.+I*94;
                Part(0,26,Z,89,6,89,Steel);
                const double R=FMath::Min(34.,Span*.30);
                Disc(0,30,Z-5,R,Slate);Disc(0,31,Z-5,R*.8,Glass);
                Disc(-4,32,Z,R*.47,Variant%2?Smoke:Blue);
                Part(19,30,Z+33,32,3,11,Ink);Part(20,32,Z+33,20,1,3,Aqua,true);
            }
            Part(0,26,Top-8,90,3,13,Blue);
            Plate(0,29,Top-8,80,10,Variant%2?TEXT("DRY"):TEXT("WASH"),Paper);return;
        }
        if(Booth){
            Part(0,28,Top*.47,72,9,Top*.88,Ink);
            for(int J=-4;J<=4;++J)Part(J*7.,34,Top*.47,7,6+(J&1)*5,Top*.8,J&1?Dye:B.Accent);
            Part(0,34,Top-12,95,8,23,Ink);
            Plate(0,39,Top-12,85,17,T==Karaoke?TEXT("KARAOKE"):TEXT("PHOTO"),Glow);
            for(int S:{-1,1})Part(S*43,34,Top*.47,3,4,Top*.87,B.Light,true);
            return;
        }
        if(Gashapon){
            const int Rows=Low()?1:2;
            for(int S:{-1,1})for(int J=0;J<Rows;++J){
                const double X=23*S,Z=56.+J*96;
                Part(X,30,Z,43,22,93,Swatch(J+S));Part(X,42,Z+17,39,3,43,Glass);
                for(int K=-1;K<=1;++K)Disc(X+K*10,44,Z+9+(K==0?10:0),FMath::Min(7.,Span*.05),Swatch(K+J));
                Disc(X,43,Z-16,8,Ivory);Part(X,44,Z-33,23,3,11,Ink);
            }
            return;
        }
        Part(0,26,Top-13,94,6,21,Dye);Plate(0,30,Top-13,80,15,Crane?TEXT("PRIZE"):Variant%2?TEXT("RUSH"):TEXT("ORBIT"),Ivory);
        Part(0,25,Top*.62,84,4,Top*.49,Glass);
        for(int S:{-1,1})Part(S*44,27,Top*.62,2,4,Top*.51,B.Light,true);
        if(Crane){
            for(int J=-2;J<=2;++J){
                Part(J*15,32,Top*.42,14,12,16,Swatch(J));
                for(int S:{-1,1})Part(J*15+S*5,32,Top*.42+10,4,6,6,Swatch(J));
            }
            Part(-12,34,Top*.78,2,2,Top*.18,Steel);
            for(int S:{-1,1})Strut(-12,Top*.70,-12+S*7,Top*.61,34,1.,Ivory);
            Part(0,27,24,38,5,18,Slate);
        }else{
            for(int J=-2;J<=2;++J)Part(J*13.,29,Top*.60+(J*J%3)*8,8,1,8,Swatch(J),true);
            Part(0,29,Top*.52,44,1,3,B.Light,true);
        }
        Part(0,35,Top*.34,89,28,9,Dye);
        Part(-22,37,Top*.34+10,2,3,15,Steel);Part(-22,37,Top*.34+17,6,7,6,Red);
        for(int J=0;J<3;++J)Part(12+J*8,37,Top*.34+6,5,6,3,Swatch(J));
    }

    void Studio(){
        const int T=B.Trade;
        const bool Keys=T==Piano || T==Synth;
        if(T==Barber){
            if(!Low()){
                Part(0,-36,111,91,13,210,Frame);Part(0,-28,150,73,3,101,Steel);
                for(int S:{-1,1})Part(S*39,-27,150,3,4,103,Glow,true);
            }
            Part(0,-29,80,96,35,80,Panel);
            Part(0,18,14,34,40,20,Steel);Part(0,18,36,10,12,31,Smoke);
            Part(0,18,55,42,42,14,Dye);Part(0,36,84,42,9,52,Dye);
            Part(0,36,117,23,8,17,Dye);
            for(int S:{-1,1})Part(S*21,16,70,5,37,17,Ink);
            return;
        }
        if(Keys){
            Part(0,-19,66,94,53,124,T==Piano?Timber:Slate);
            Part(0,7,86,92,23,8,Ivory);
            Part(0,27,27,37,21,46,Frame);Part(0,27,53,39,25,8,Dye);
            if(!B.Detail)return;
            for(int I=0;I<28;++I)if(I%7!=2 && I%7!=6)Part(-41+I*3.,1,92,1.7,12,4,Ink);
            if(T==Synth)for(int J=-4;J<=4;++J)Part(J*8.,9,110,6,3,7,Swatch(J),true);
            else {Part(0,9,109,29,1,24,Paper);for(int I=0;I<5;++I)Part(0,10,102+I*3,24,1,1,Ink);}
            return;
        }
        const bool Amp=T==HiFi;
        Part(0,0,34,94,85,60,Frame);Part(0,0,66,97,88,5,Panel);
        if(Amp){
            for(int S:{-1,1}){
                const double X=S*31.,H=Low()?69.:Variant%2?105.:129.;
                Part(X,0,69+H*.5,29,47,H,Ink);
                if(B.Detail){
                    const double R=FMath::Min(20.,Span*.115);
                    Disc(X,24,69+H*.37,R,Smoke);Disc(X,25,69+H*.37,R*.64,Slate);
                    Disc(X,24,69+H*.79,R*.54,Gold);
                }
            }
            Part(0,0,84,29,48,30,Steel);Part(0,25,85,17,1,5,Aqua,true);
        }else if(T==Records){
            Part(0,0,75,86,62,13,Slate);
            Turn(-12,0,82,18,18,3,Ink);Turn(-12,0,85,6,6,1,Dye);
            Part(12,4,87,2,26,4,Steel);
            if(!Low())for(int S:{-1,1}){
                Part(S*22,-34,119,37,4,80,Swatch(S));
                Disc(S*22,-31,121,FMath::Min(28.,Span*.16),Ink);Disc(S*22,-30,121,8,Gold);
            }
        }else{
            const double H=Low()?43.:Variant%2?64.:82.;
            Part(0,-8,86,6,12,38,Steel);
            Part(0,-8,95+H*.5,82,9,H,Ink);Part(0,-3,95+H*.5,76,2,H-6,Glass);
            Part(0,-1,98+H*.5,34,1,5,B.Light,true);
            Part(0,18,71,39,14,4,Ink);
            if(T==ComicCafe)Part(0,38,41,39,20,74,Dye);
        }
    }
    void Showroom(){
        const int T=B.Trade;
        Part(0,0,10,97,94,12,Panel);
        if(T==Furniture){
            if(Variant%3){
                Part(0,1,36,91,78,40,Dye);Part(0,-32,69,91,15,58,Dye);
                for(int S:{-1,1}){
                    Part(43*S,1,54,8,74,42,Dye);
                    Part(25*S,-18,71,21,14,30,Swatch(S));
                }
            }else{
                for(int S:{-1,1})for(int J:{-1,1})Part(S*35,J*31,49,5,7,66,Timber);
                Part(0,0,84,88,78,5,Oak);Turn(0,0,87,11,6,20,Dye);
            }
            return;
        }
        if(T==Camping){
            for(int S:{-1,1}){
                const FVector P=At(S*43,-38,16),Q=At(S*43,38,16),H=At(0,38,134),G=At(0,-38,134);
                B.Mesh.Quad(P,Q,H,G,Dye);B.Mesh.Quad(G,H,Q,P,Dye);
                Strut(S*43,16,0,134,38,2,Gold);
            }
            auto Tri=[&](double Y,double R,double H,FColor C){
                const auto P=At(-R,Y,16),Q=At(R,Y,16),G=At(0,Y,H);
                B.Mesh.Quad(P,Q,G,G,C);B.Mesh.Quad(Q,P,G,G,C);
            };
            Tri(-38,43,134,Dye);Tri(38,43,134,Dye);Tri(39,26,100,Timber);return;
        }
        if(T==Bikes){
            const double R=FMath::Min(31.,Span*.174),Z=17+R;
            for(int S:{-1,1}){
                Disc(S*28,0,Z,R,Ink,R-4);
                Disc(S*28,0,Z,4,Steel);
                Strut(S*28,Z,S*15,Z+35,0,2,Dye);
                Strut(S*28,Z,0,Z,0,1.6,Steel);
            }
            Strut(-15,Z+35,0,Z,0,2,Dye);Strut(0,Z,15,Z+35,0,2,Dye);
            Strut(-15,Z+(Variant%2?35:18),15,Z+35,0,2,Dye);
            Part(-15,0,Z+45,3,4,22,Steel);Part(-15,0,Z+56,16,11,4,Timber);
            Part(15,0,Z+49,3,3,31,Steel);Part(15,0,Z+64,4,50,4,Ink);return;
        }
        const double H=Low()?111.:180.;
        if(T==Tatami || T==Fabric){
            for(int J=0;J<4;++J){
                const double X=J*23.-35.,Height=H-J*8;
                Part(X,0,16+Height*.5,20,59,Height,T==Tatami?FColor(201,182,121):Swatch(J));
                for(int S:{-1,1})Part(X+S*9,30,16+Height*.5,2,2,Height,Frame);
                Part(X,31,16+Height*.61,19,1,10,Paper);
            }
            return;
        }
    }
#include "MotelCityShowroom.inl"
#include "MotelCityCollections.inl"
    // One group fits a shelf slot 30 units wide and 46 cm high.
    void StockGroup(double X,double Z,int I){
        const int T=B.Trade;
        const auto C=Swatch(I),D=Swatch(I+1);
        auto P=[&](double A,double Y,double H,double W,double L,double Height,FColor Tint){
            Part(X+A,Y,Z+H,W,L,Height,Tint);
        };
        switch(T){
        case Books:case Manga:case Press:case Stationery:case ComicCafe:BookshelfStock(X,Z,I);break;
        case Records:
            P(0,0,15,26,32,30,C);Disc(X,18,Z+15,13,Ink);Disc(X,19,Z+15,4,D);break;
        case Ceramics:case Lamps:case Lanterns:{
            if(T==Lamps){
                P(0,0,2,18,34,4,Frame);P(0,0,15,2,4,27,Gold);
                Turn(X,0,Z+26,14,8,17,C);Part(X,0,Z+25,13,20,2,Glow,true);
            }else if(T==Lanterns){
                Turn(X,0,Z,7,7,5,Ink);Turn(X,0,Z+5,9,13,16,I?Red:Ivory);
                Turn(X,0,Z+21,13,9,15,I?Red:Ivory);Turn(X,0,Z+36,7,7,5,Ink);
                P(0,12,20,4,2,13,Timber);
            }else if((I+Variant)%2){
                Turn(X,0,Z,9,14,19,C);Turn(X,0,Z+19,14,6,13,C);Turn(X,0,Z+32,6,7,9,Panel);
            }else for(int J=0;J<=2;++J)Turn(X,0,Z+J*7,8,14,12,J%2?D:Ivory);
            break;
        }
        case CameraShop:case Electronics:case RetroGames:
            P(0,1,12,25,26,23,T==RetroGames?C:Ink);
            if(T==CameraShop){
                P(0,0,26,10,19,7,Steel);Disc(X,15,Z+12,10,Steel);Disc(X,16,Z+12,8,Glass);
            }else{P(0,15,15,19,2,11,Glass);P(7,16,5,4,2,3,D);}
            break;
        case Sneakers:
            P(0,0,3,28,25,6,Paper);P(0,0,10,27,24,10,C);
            P(-7,0,18,13,23,Variant%2?19:11,C);P(0,13,11,15,2,4,D);break;
        case Bags:
            P(0,0,14,25,27,28,C);P(0,14,11,18,2,14,D);
            for(int S:{-1,1})P(S*6,0,33,2,4,11,Frame);
            P(0,0,39,14,4,3,Frame);break;
        case Watches:case Optics:
            P(0,0,11,22,22,22,Panel);
            if(T==Watches){P(0,12,15,6,3,30,Timber);Disc(X,15,Z+17,8,Gold);Disc(X,16,Z+17,6,Paper);P(0,17,19,1,1,4,Ink);}
            else {P(0,12,18,17,2,2,Ink);for(int S:{-1,1})Disc(X+S*7,14,Z+18,FMath::Min(9.,Span*.063),Glass);}
            break;
        case Models:case Toys:{
            P(0,0,10,28,33,12,C);P(-2,0,21,16,28,11,Glass);
            for(int S:{-1,1})Disc(X+S*8,18,Z+7,7,Ink);break;
        }
        case Plush:case Dolls:case Souvenir:
            P(0,0,12,18,22,24,C);P(0,0,30,23,25,18,T==Plush?C:Peach);
            for(int S:{-1,1}){
                P(S*5,13,31,2,2,3,Ink);P(S*11,0,15,5,14,13,C);
                if(T==Plush)P(S*8,0,41,6,8,8,C);
            }
            if(T!=Plush)P(0,0,40,25,27,6,Ink);break;
        case Sports:
            Turn(X,0,Z,6,14,15,C);Turn(X,0,Z+15,14,6,15,D);break;
        case Fish:
            P(0,0,3,28,51,6,Steel);P(0,0,7,27,49,2,Ivory);
            for(int J:{-1,1}){
                P(-2,12*J,13,18,11,9,Glass);P(9,12*J,13,5,19,5,Blue);P(-8,12*J,18,2,3,1,Ink);
            }
            break;
        case Produce:case Candy:
            P(0,0,6,28,59,12,Oak);
            for(int J:{-1,1})for(int K:{-1,1})P(6*J,14*K,17,11,21,13,T==Produce?(I%2?Lime:Red):Swatch(J+2*K));
            P(0,30,7,13,1,7,Paper);break;
        case Rice:case Tofu:
            P(0,0,14,24,43,28,Ivory);P(0,22,15,12,1,15,T==Rice?Red:Blue);
            P(0,0,30,26,12,4,Paper);break;
        case Sake:case Pickles:case TeaLeaf:case Pharmacy:case Mart:
        default:{
            const bool Bottle=T==Sake || (T==Mart && I%2);
            for(int S:{-1,1}){
                const double H=Bottle?27.:T==Pickles?18.:34.;
                const auto Body=T==Sake?(I%2?Leaf:Timber):T==Pharmacy?Paper:C;
                P(7*S,0,H*.5,12,28,H,Body);
                P(7*S,15,H*.47,11,2,H*.56,T==Pharmacy?Aqua:Ivory);
                P(7*S,17,H*.49,6,1,3,D);
                if(Bottle)P(7*S,0,H+6,5,11,13,Body);
                P(7*S,0,H+(Bottle?13.:1.),Bottle?6.:12.,Bottle?12.:27.,3,Gold);
            }
            break;
        }}
    }
    void Art(){
        const double H=Low()?128.:201.;
        Part(0,0,21,97,91,34,Frame);
        Part(0,-13,H*.5+16,89,9,H-32,Panel);
        if(!B.Detail)return;
        if(B.Trade==Fans){
            const double R=FMath::Min(Span*.37,H*.36),Z=H*.47;
            auto Point=[&](double T){return At(0,0,Z)+U*(R*FMath::Sin(T))+FVector(0,0,R*FMath::Cos(T));};
            for(int I=-7;I<7;++I)B.Mesh.Quad(At(0,0,Z),Point(I*.2),Point((I+1)*.2),At(0,0,Z),I%2?Dye:Gold);
        }else{
            const double Height=H-61,Width=FMath::Min(Span*.73,Height*1.1);
            Part(0,-7,H*.5+17,100*Width/Span+5,4,Height+8,Frame);
            B.Mesh.Print(At(0,-4,H*.5+17),V,Width,Height,FString::Printf(TEXT("Poster%d"),int(Key%12)));
        }
    }
    void Shelf(){
        const bool Market=B.Trade==Produce || B.Trade==Fish || B.Trade==Tofu || B.Trade==Rice;
        const bool Boutique=B.Trade==Bonsai || B.Trade==Watches || B.Trade==Optics || B.Trade==Ceramics;
        const int Rows=Low()?(Market || Boutique?1:2):Market?2:Boutique?3:Variant%2?4:3;
        const double Base=Low()?(Rows==1?80.:40.):Rows==4?15.:42.;
        const double Pitch=Low() || Rows==4?49.:Market?55.:65.;
        const double Top=Base+Pitch*(Rows-1);
        Part(0,0,2+Base*.5,97,85,Base-4,Frame);
        if(!Low())Part(0,-41,(Base+Top+51)*.5,97,9,Top+51-Base,Panel);
        if(!B.Detail)return;
        if(!Low() && !Boutique)for(int S:{-1,1})Part(S*48,0,(Base+Top+48)*.5,2,85,Top+48-Base,Frame);
        for(int J=0;J<Rows;++J){
            const double Z=Base+J*Pitch;
            Part(0,0,Z,99,89,4,Panel);
            const int Count=Boutique && Variant%2?2:3;
            for(int I=0;I<Count;++I)StockGroup(((I+.5)/Count-.5)*91.,Z+2,J*3+I);
        }
    }
    // A shop gets feature displays alongside its usual stocked shelves.
    // Fit everything inside the fixture's existing collision and aisle envelope.
    bool FeatureBay(){
        const int T=B.Trade;
        const TCHAR* Showcase=nullptr;
        switch(T){
        case Bags:Showcase=TEXT("Handbag");break;
        case Sneakers:Showcase=TEXT("Sneaker");break;
        case CameraShop:Showcase=TEXT("Camera");break;
        case HiFi:Showcase=TEXT("Radio");break;
        case TeaLeaf:Showcase=TEXT("TeaTin");break;
        case Ceramics:Showcase=TEXT("Pottery");break;
        case Plush:Showcase=TEXT("Teddy");break;
        case Pharmacy:Showcase=TEXT("Perfume");break;
        case Watches:Showcase=TEXT("Watch");break;
        case Models:Showcase=TEXT("Sailboat");break;
        default:break;
        }
        const FVector Bounds(Depth*.89,Span*.94,Low()?101.:189.);
        // Replace a whole merchandise bay only where the fixture fits the trade.
        // Short loose stock sits on a counter instead of disappearing at floor level.
        if((Key>>9)%3==0){
            const TCHAR* StockType=nullptr;
            const TCHAR* Group=TEXT("Market");
            bool Raised=false;
            switch(T){
            case Gacha:StockType=TEXT("CapsuleToyDispenser");break;
            case Claw:StockType=TEXT("CranePrizeCabinet");break;
            case Mart:StockType=TEXT("OpenDrinkCooler");break;
            case Fish:StockType=TEXT("FreshFishCounter");break;
            case Records:StockType=TEXT("VinylListeningBin");break;
            case Manga:StockType=TEXT("MangaSpinner");break;
            case Souvenir:StockType=TEXT("FestivalMaskRack");break;
            case Kimono:StockType=TEXT("TailorKimonoStand");break;
            case Laundry:StockType=TEXT("BathHouseLinenBaskets");break;
            case Flowers:StockType=TEXT("FloristBucketDisplay");break;
            case Produce:Group=TEXT("Food");StockType=TEXT("YuzuProduceBox");Raised=true;break;
            case Sake:Group=TEXT("Food");StockType=TEXT("SodaCrate");Raised=true;break;
            default:break;
            }
            if(StockType && B.Mesh.Display(Group,Key,At(0,0,Raised?59.:4.),V,Bounds,1.16f,StockType)){
                if(Raised)Part(0,0,31.5,96,94,55,Frame);
                return true;
            }
        }
        if(Showcase && (Key&1) && B.Mesh.Display(TEXT("ShopDisplays"),Key,At(0,0,4),V,Bounds,1.18f,Showcase))return true;
        const TCHAR* Family=nullptr;
        const TCHAR* Match=nullptr;
        bool Full=false;
        switch(T){
        case Arcade:case Gacha:case Claw:case CapsulePhoto:
            Family=TEXT("Arcade");Full=true;
            Match=T==Claw?TEXT("Catcher"):T==Gacha?TEXT("Capsules"):T==CapsulePhoto?TEXT("Booth"):nullptr;
            break;
        case Karaoke:Family=TEXT("Leisure");Match=TEXT("Jukebox|Speaker|Listening|Microphone");Full=true;break;
        case Guitars:Family=TEXT("MusicShop");Full=true;break;
        case Synth:case Piano:Family=TEXT("Rhythm");break;
        case Apparel:case Denim:case Kimono:
            Full=T==Kimono || !(Key&2);
            Family=Full?TEXT("Outfits"):TEXT("Millinery");
            if(T==Kimono)Match=TEXT("Yukata");
            break;
        case Bags:Family=TEXT("Bags");break;
        case Sneakers:Family=TEXT("Shoes");break;
        case Optics:Family=TEXT("Accessories");Match=TEXT("Wire|Aviators|CatEye|Reader|SunShield|Frames|Goggles|Monocle|Glasses");break;
        case Watches:Family=TEXT("Accessories");Match=TEXT("Watch|Bangle|Necklace|Chain|Bracelet");break;
        case Stationery:case Books:case Press:Family=TEXT("Stationery");break;
        case Prints:case Gallery:Family=TEXT("ArtStudio");break;
        case HiFi:case Records:Family=TEXT("AudioShop");break;
        case CameraShop:case Electronics:Family=TEXT("Gadgets");if(T==CameraShop)Match=TEXT("Camera|Bellows");break;
        case Flowers:case Seeds:Family=TEXT("Florist");break;
        case Produce:Family=TEXT("Greengrocer");break;
        case Souvenir:case Dolls:Family=TEXT("Keepsakes");break;
        case Plush:Family=TEXT("Plushies");break;
        case Toys:case Models:Family=TEXT("TinToys");break;
        case Manga:case ComicCafe:case RetroGames:Family=TEXT("TableGames");break;
        case Sports:Family=TEXT("SportsShop");break;
        case Ceramics:case TeaLeaf:Family=TEXT("Tableware");break;
        case Lamps:Family=TEXT("Lighting");Match=TEXT("TaskLamp");break;
        default:return false;
        }
        if(Full){
            if(!B.Mesh.Display(Family,Key,At(0,0,9),V,Bounds,1.12f,Match))return false;
            Part(0,0,6.5,97,93,5,Frame);
            return true;
        }
        const int Rows=Low() || T==Produce?1:2;
        const int Columns=FMath::Clamp(int(Span/58.),1,3);
        const double Pitch=100./Columns;
        for(int Row=0;Row<Rows;++Row){
            const double Z=Rows==1?63.:57.+Row*68.;
            for(int I=0;I<Columns;++I){
                const uint32 Pick=HashCombineFast(Key,Row*3+I);
                if(!B.Mesh.Display(Family,Pick,At((I+.5)*Pitch-50.,3,Z),V,{Depth*.73,Span*.84/Columns,Rows==1?44.:60.},1.28f,Match)
                    && !I && !Row)return false;
            }
            Part(0,0,Z-2,96,94,4,Frame);
            Part(0,47,Z-2,83,1,1,Dye,true);
        }
        Part(0,0,Rows==1?31.:28.,93,86,Rows==1?56.:50.,Panel);
        if(Rows==2){
            Part(0,-42,109,94,6,108,Panel);
            for(int Side:{-1,1})Part(Side*46,0,89,2,91,66,Frame);
        }
        return true;
    }
    void Draw(){
        const int T=B.Trade;
        if(Form==3){Counter();return;}
        if(B.Mesh.Dress && ((Key>>15)%5)<2 && FeatureBay())return;
        if(T==Guitars){Instruments();return;}
        if(T==Apparel || T==Denim || T==Kimono){ClothingRack();return;}
        if(T==Flowers || T==Seeds || T==Bonsai){Florist();return;}
        if(T==Laundry || T==Arcade || T==Karaoke || T==Claw || T==Gacha || T==CapsulePhoto ||
           (T==RetroGames && Variant%2)){Machine();return;}
        if(T==Barber || T==Piano || T==Synth || T==HiFi ||
           ((T==Records || T==Electronics || T==ComicCafe) && Variant%2)){Studio();return;}
        if(T==Bikes || T==Camping || T==Furniture || T==Tatami || T==Fabric){Showroom();return;}
        if(T==Gallery || T==Prints || T==Fans){Art();return;}
        Shelf();
    }
};
}

void FBuilding::Fixture(double A,double B,double Width,double Depth,int Facing,int Index,int Form)
{
    const FVector N=Facing==0?Y:Facing==1?-X:Facing==2?-Y:X;
    const FVector Right=FVector::UpVector.Cross(N);
    const double Span=Facing%2?Depth:Width,Deep=Facing%2?Width:Depth;
    const uint32 Key=HashCombineFast(uint32(Lot.Seed)^0x9c19d1u,uint32(Index)*0x85ebca6bu);
    const int Variant=int((Key>>8)%7);
    const FColor Frames[]={Timber,Ink,Ivory,Cedar,Slate,Accent};
    const FColor Panels[]={Oak,Steel,Paper,Timber,Smoke,Highlight};
    const int Finish=(Plan+Scheme)%6;
    const double Height=Form==3?92.:Form==1?99.:
        Trade==Furniture || Trade==Bikes?92.:Trade==Barber || Trade==Camping?125.:
        Trade==Produce || Trade==Fish || Trade==Tofu || Trade==Rice?120.:190.;
    Mesh.Solids.Add({At(A,B,4.+Height*.5),X.GetAbs()*(Width*.96)+Y.GetAbs()*(Depth*.91)+FVector(0,0,Height),0.f});
    if(Mesh.CollisionOnly)return;
    // Tall gondolas have two customer faces. Wide islands get stock on
    // both sides too. Single sculptures and hanging rails can stand alone.
    const bool Open=Trade==Bikes || Trade==Furniture || Trade==Camping || Trade==Apparel ||
        Trade==Denim || Trade==Kimono || Trade==Tatami || Trade==Fabric;
    const bool Split=!Open && (Form==2 || (Form==1 && Deep>150.));
    for(int Side=0;Side<=(Split?1:0);++Side){
        const double Sign=Side?-1.:1.;
        Goods::FBay Bay{*this,At(A,B,0)+N*(Split?Sign*Deep*.25:0.),Right*Sign,N*Sign,Span,Deep*(Split?.5:1.),
            Variant,Form,Key+uint32(Side)*5u,Frames[Finish],Panels[Finish],Goods::Bright[(Key+Side)%8]};
        Bay.Draw();
    }
}


