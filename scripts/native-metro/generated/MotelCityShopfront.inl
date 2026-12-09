// The front and the interior finish are selected independently of the trade.
// All entrances meet the same public pavement and retain a central doorway.
void FBuilding::Entrance()
{
    const int A=Lot.ShopFront;
    const double Span=W-132.,C=(W+132.)*.5;
    auto Panel=[&](FVector P,FVector Q,FVector R,FVector T,FColor Color){
        Mesh.Quad(P,Q,R,T,Color);Mesh.Quad(T,R,Q,P,Color);
    };
    auto Arch=[&](double Center,double Width,double Spring,double Rise,FColor Border,FColor Field){
        for(int I=0;I<16;++I){
            auto P=[&](int J,double Offset,double Yoff){
                const double T=PI*J/16.;
                return At(Center-(Width*.5-Offset)*FMath::Cos(T),Front+Yoff,Spring+(Rise-Offset)*FMath::Sin(T));
            };
            const auto V=P(I,0,13),U=P(I+1,0,13);
            Panel(V,U,U+FVector(0,0,Lot.Center.Z+333.-U.Z),V+FVector(0,0,Lot.Center.Z+333.-V.Z),Field);
            Panel(P(I,13,15),P(I+1,13,15),P(I+1,0,15),P(I,0,15),Border);
        }
    };
    if(A==0){ShopSign();}
    const FColor Face=A==1?Timber:A==2?FColor(231,206,166):A==3?Ink:A==4?Ivory:A==5?Slate:A==6?Cedar:Accent;
    const FColor Edge=A==2?FColor(156,73,47):A==1?Oak:A==4?Accent:A==6?Timber:Highlight;
    if(A!=0){
        Box(0,Front-4.,289.,2*W,26,100,Face);
        Box(0,Front+15.,336.,2*W+9.,42,7,Trim);
    }
    // Recess the two window bays behind the outer columns on gallery fronts.
    // Market shutters fold all the way aside and open most of the frontage.
    for(int S:{-1,1}){
        const double U=S*C;
        if(A==7){
            Box(S*(W-32.),Front-12.,125.,63,24,250,Ink,true);
            for(int J=0;J<5;++J)Box(S*(W-7.-J*12.),Front+4.,122.,7,25,238,J%2?Steel:Slate);
            Tube(S*(W-62.),Front+9.,132.,5,4,211,Light);
            continue;
        }
        const double Sill=A==2?71.:A==3?22.:A==4?48.:A==5?31.:86.;
        const double Recess=A==3?26.:10.;
        Box(U,Front-Recess,Sill*.5,Span,20,Sill,Face,true);
        Box(U,Front-Recess,Sill,Span,27,5,Edge);
        for(double V:{125.,W-9.})Box(S*V,Front-7.,122.,16,24,244,Face,true);
        if(A==0){
            Box(U,Front,225.,Span,18,25,Trim);
            if(Style==Machiya)for(double V=145.;V<W-19.;V+=23.)Box(S*V,Front,154.,6,7,127,Cedar);
        }else if(A==1){
            // Deep tiled eaves, a timber lattice and split noren curtains.
            for(double V=143.;V<W-15.;V+=18.)Box(S*V,Front,165.,5,8,152,Cedar);
            for(double J:{118.,194.,230.})Box(U,Front+4.,J,Span,7,5,Oak);
            Lantern(S*155.,Front+60.,234.,Trade==Tea?Paper:Red);
        }else if(A==2){
            Arch(U,Span,162.,75.,Edge,Face);
            for(double V:{134.,W-10.})Box(S*V,Front+13.,115.,15,8,230,Edge);
            Box(U,Front,119.,5,7,219,Edge);
            Box(U,Front,159.,Span,7,5,Edge);
        }else if(A==3){
            // Splayed bronze reveals and tall fluted masonry fins.
            for(double V:{134.,W-12.}){
                Panel(At(S*V,Front-36.,8.),At(S*(V-9.),Front+34.,8.),At(S*(V-9.),Front+34.,250.),At(S*V,Front-36.,250.),Gold);
                for(int I=0;I<4;++I)Box(S*(V-11.+6.*I),Front+36.,127.,4,11,248,Edge);
            }
            Tube(U,Front-15.,231.,Span,5,4,Glow);
            if(Detail)Mesh.Print(At(U,Front-18.,154.),Y,92,138,Ad());
            Box(U,Front-20.,154.,98,3,145,Ink);
            Box(U,Front-20.,230.,3,3,14,Gold);
        }else if(A==4){
            // Canvas awnings with a curved hem and painted casement frames.
            const int N=FMath::Max(5,int(Span/42.));
            for(int J=0;J<N;++J){
                const double V=U-Span*.5+Span*J/N,Q=V+Span/N;
                const auto Color=J%2?Paper:Accent;
                Panel(At(V,Front,252),At(Q,Front,252),At(Q,Front+112,220),At(V,Front+112,220),Color);
                for(int K=0;K<5;++K){
                    const double P=V+(Q-V)*(K+.5)/5.;
                    Box(P,Front+112.,221.-(K==2?10.:K==0||K==4?7.:9.),(Q-V)/5.+.1,4,K==2?20:K==0||K==4?14:18,Color);
                }
            }
            for(double V:{-.25,0.,.25})Box(U+Span*V,Front,143.,6,7,193,Edge);
            Box(U,Front,194.,Span,8,6,Edge);
            if(Detail)for(int J=-1;J<=1;++J)Pot(U+J*Span*.27,Front+3.,Sill+3.,47.,J+2);
        }else if(A==5){
            // Layered illuminated portal, tall panels and projecting marquee.
            Box(U,Front,132.,Span,13,208,Ink,true);
            for(double V:{-1.,1.})Tube(U+V*(Span*.5-12.),Front+9.,137.,6,6,202,Light);
            if(Detail)Mesh.Print(At(U,Front+8.,133.),Y,115,173,Ad());
            for(int J=0;J<3;++J)Tube(S*(123.+J*9.),Front+J*12.,122.,5,5,241,J==1?Highlight:Light);
        }else{
            // Open farm stand with a timber truss and half-height shutters.
            Box(U,Front,108.,Span,17,36,Cedar);
            for(double V=137;V<W-10;V+=27.)Box(S*V,Front+3.,60.,20,6,110,Oak);
            for(double V:{142.,W-14.})Box(S*V,Front+8.,124.,21,24,248,Timber);
            if(Detail)for(int J=0;J<3;++J)Lantern(U+(J-1)*Span*.27,Front+47.,227.,J%2?Red:Paper);
        }
    }
    if(!A)return;
    if(A==1 || A==6){
        const double Reach=A==1?115.:94.;
        for(double V=-W;V<W;V+=26.){
            const double End=FMath::Min(V+26.,W);
            Panel(At(V,Front+8.,283.),At(End,Front+8.,283.),At(End,Front+Reach,237.),At(V,Front+Reach,237.),A==1?Slate:Cedar);
            Box(V,Front+Reach,238.,7,14,10,A==1?Ink:Timber);
        }
        Box(0,Front+Reach,232.,2*W,13,10,Timber);
        if(A==1)for(int J=-2;J<=2;++J)Box(J*47.,Front+20.,218.,44,4,45,Accent);
    }
    if(A==2)Arch(0,240.,205.,48.,Edge,Face);
    if(A==3 || A==5 || A==7){
        const double Ext=A==5?103.:63.;
        Box(0,Front+Ext*.5,245.,W*2,Ext,12,Face);
        Tube(0,Front+Ext,245.,W*2,4,5,A==3?Glow:Light);
        if(A==7)for(int I=0;I<6;++I)Box(0,Front+11.,211.+I*5.,W*2-120.,5,4,Steel);
        if(A==5)for(int J=0;J<3;++J)Tube(0,Front+J*12.,240.,246.+18.*J,6,6,J==1?Highlight:Light);
    }
    const double SignHeight=A==1||A==6?307.:292.;
    const auto Letter=A==2||A==4?Ink:Paper;
    if(A==2 || A==6 || A==3){
        Box(0,Front+15.,SignHeight,W*1.32,11,57,A==2?Paper:Timber);
        for(int S:{-1,1})Box(0,Front+21.,SignHeight+S*26.,W*1.32,2,2,Gold);
    }
    Label(0,Front+23.,SignHeight,W*1.27,39.,Lot.Name.ToUpper(),Letter);
    if(Detail && (A==2 || A==4 || A==7)){
        const int S=(Lot.Seed&1)?1:-1;
        Box(S*(W-21.),Front+57.,307.,8,115,8,Ink);
        Box(S*(W-21.),Front+94.,252.,12,64,101,Face);
        for(int J:{1,-1})Mesh.Print(At(S*(W-21.)+J*7.,Front+94.,252.),J*X,60,90,Ad());
    }
}

void FBuilding::FinishRoom()
{
    const int F=Lot.Finish;
    const double D=Front-Rear,M=(Front+Rear)*.5;
    const FColor Floors[]={Cedar,{176,76,48},{173,181,184},{199,188,152},{223,197,175},Ink,Oak,{104,130,122}};
    const FColor Walls[]={Timber,{235,202,151},{139,145,148},Ivory,{244,214,201},{50,44,71},{193,179,143},{214,231,219}};
    const FColor Tops[]={Cedar,Ivory,Slate,Paper,Ivory,Ink,Timber,Glass};
    const FColor Floor=Floors[F],Plaster=Walls[F],Ceiling=Tops[F];
    Box(0,M,2.,W*2,D,4,Floor);
    Box(0,M,320.,W*2,D,38,Ceiling);
    for(int S:{-1,1}){
        Box(S*(W-10.),M,151.,20,D,302,Plaster,true);
        Box(S*(W+121.)*.5,Rear+10.,151.,W-121.,20,302,Plaster,true);
    }
    Box(0,Rear+10.,265.,244,20,72,Trim);
    if(!Detail)return;
    // Draw thin floor patterns as single faces. Keep collision at street grade.
    auto Tile=[&](double A,double B,double U,double V,double H,FColor Color){
        auto P=At(A,B,H);
        Mesh.Quad(P,P+Y*V,P+Y*V+X*U,P+X*U,Color);
    };
    const double L=W-21.,Start=Rear+22.,End=Front-25.;
    FRandomStream R(Lot.Seed^0x47160a);
    if(F==0 || F==6){
        // Staggered planks run across the shop or lengthwise.
        for(double A=-L;A<L;A+=38.){
            const double Width=FMath::Min(38.,L-A);
            for(double B=Start-R.FRand()*223.;B<End;B+=223.){
                const double Low=FMath::Max(Start,B),High=FMath::Min(End,B+223.);
                if(High-Low>1.)Tile(A,Low,Width-.65,High-Low-.65,4.22,
                    (FLinearColor(Floor)*R.FRandRange(.68f,1.31f)).ToFColorSRGB());
            }
        }
    }else if(F==1 || F==4 || F==7){
        const double Pitch=F==4?63.:F==1?48.:83.;
        for(int I=0;I*Pitch<2*L-1.;++I)for(int J=0;Start+J*Pitch<End-1.;++J){
            const double A=I*Pitch-L,B=Start+J*Pitch;
            const auto Color=F==4?((I+J)%2?Paper:Accent):F==1?((I+J)%2?FColor(186,94,63):FColor(166,81,54)):
                (I%4==0 || J%4==0?Glass:Ivory);
            Tile(A,B,FMath::Min(Pitch, L-A)-.8,FMath::Min(Pitch,End-B)-.8,4.25,Color);
        }
    }else{
        const double Pitch=F==3?92.:162.;
        for(double A=-L+Pitch;A<L;A+=Pitch)Tile(A,Start,1.3,End-Start,4.25,F==3?Timber:Smoke);
        for(double B=Start+Pitch;B<End;B+=Pitch)Tile(-L,B,2*L,1.3,4.25,F==3?Timber:Smoke);
    }
    for(int S:{-1,1}){
        Box(S*(W-22.),M,19.,4,D-50.,30,F==5?Ink:Trim);
        Box(S*(W-22.),M,251.,4,D-50.,12,F==6?Timber:Accent);
        Box(S*126.,Rear+21.,117.,10,9,228,Trim);
        Box(S*(W+125.)*.5,Rear+21.,65.,W-127.,4,121,F==0?Cedar:F==5?Ink:Accent);
        if(F==0 || F==6 || F==3){
            for(double B=Start+7.;B<End;B+=F==0?34.:133.)Box(S*(W-23.),B,149.,6,7,292,Cedar);
            for(double A=141.;A<W-28.;A+=24.)Box(S*A,Rear+24.,65.,6,4,119,Timber);
        }
        if(F==5 || F==7){
            Tube(S*(W-24.),M,253.,5,D-53.,6,Light);
            Tube(S*(W-25.),M,7.,5,D-53.,3,Highlight);
        }
        if(S==1)Mesh.Print(At(S*(W+126.)*.5,Rear+24.,190.),Y,77,115,Ad());
        else Label(S*(W+126.)*.5,Rear+24.,191.,W-159.,23.,FString(Trades[Trade]).ToUpper(),F==0||F==5?Paper:Ink);
    }
    Box(0,Rear+22.,247.,117,5,28,{24,122,93});
    Label(0,Rear+26.,247.,97,19,Lot.Shape?TEXT("ANNEX"):TEXT("EXIT"),Paper);
    if(F==0 || F==6){
        for(double A=-L;A<L;A+=F==0?36.:91.)Box(A,M,293.,8,D,15,F==0?Timber:Oak);
        for(double B=Start+60.;B<End;B+=184.)Box(0,B,283.,2*L,21,19,Timber);
    }else if(F==2){
        // Exposed supply duct, cross pipes and suspended lighting tracks.
        Box(-L*.47,M,279.,53,D-45.,37,Steel);
        for(double B=Start+55.;B<End;B+=131.)Box(-L*.47,B,279.,55,6,39,Smoke);
        for(double A:{.2,.26,.32})Box(L*A,M,291.,9,D-45.,8,A==.2?Red:Steel);
    }else if(F==1 || F==3 || F==7){
        for(double B=Start;B<End;B+=117.)Box(0,B,294.,2*L,8,12,F==7?Steel:Trim);
        for(int I=-2;I<=2;++I)Box(I*L*.4,M,294.,7,D-45.,13,F==7?Steel:Trim);
    }else if(F==5){
        for(int J=-1;J<=1;++J){
            const double B=M+J*D*.28;
            Tube(0,B,287.,L*1.47,7,6,J?Light:Highlight);
            for(int S:{-1,1})Tube(S*L*.73,B,288.,6,D*.28,6,J?Light:Highlight);
        }
    }
    for(int J=-1;J<=1;++J)for(int S:{-1,1}){
        const double A=S*L*.48,B=M+J*D*.305;
        if(F==0 || F==1 || F==4 || F==6){
            Box(A,B,286.,3,3,30,Ink);
            Drum(A,B,264.,F==4?29:17,12,13,F==0?Red:Accent);
            Tube(A,B,263.,24,24,5,Glow);
        }else{
            Box(A,B,264.,F==3?83:15,F==3?46:109,8,Trim);
            Box(A,B,282.,4,4,37,Trim);
            Tube(A,B,259.,F==3?78:12,F==3?42:104,3,F==5?Light:Paper);
        }
    }
}
void FBuilding::ShopShell()
{
    FinishRoom();
    Entrance();
    if(Detail && !Lot.Shape)Mesh.Sign(At(0,Rear-2.,253.),-Y,223.,20.,Lot.Name.ToUpper(),Paper);
}

