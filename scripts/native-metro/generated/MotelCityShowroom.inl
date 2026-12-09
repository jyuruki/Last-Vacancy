// Garment and instrument silhouettes use physical centimetres, even when
// their bay stretches. Join horizontal slices to make a closed faceted solid.
struct FSlice {double H,L,R;};
template<int N>
void Profile(double X,double Y,double Z,double Scale,double Deep,const FSlice (&Rows)[N],FColor C,FColor Edge)
{
    const FVector Base=At(X,Y,Z);
    auto P=[&](double A,double T,double H){return Base+(U*A+V*T+FVector(0,0,H))*Scale;};
    auto Quad=[&](FVector A,FVector Q,FVector R,FVector S,FColor Tint){
        if(U.Cross(V).Z>0)B.Mesh.Quad(A,Q,R,S,Tint);
        else B.Mesh.Quad(S,R,Q,A,Tint);
    };
    for(int I=1;I<N;++I){
        const auto A=Rows[I-1],D=Rows[I];
        for(int S:{-1,1}){
            const auto P0=P(A.L,S*Deep,A.H),P1=P(A.R,S*Deep,A.H);
            const auto P2=P(D.R,S*Deep,D.H),P3=P(D.L,S*Deep,D.H);
            if(S>0)Quad(P3,P2,P1,P0,C);else Quad(P0,P1,P2,P3,Edge);
        }
        Quad(P(A.L,-Deep,A.H),P(A.L,Deep,A.H),P(D.L,Deep,D.H),P(D.L,-Deep,D.H),Edge);
        Quad(P(A.R,Deep,A.H),P(A.R,-Deep,A.H),P(D.R,-Deep,D.H),P(D.R,Deep,D.H),Edge);
    }
    const auto A=Rows[0],D=Rows[N-1];
    Quad(P(A.L,Deep,A.H),P(A.R,Deep,A.H),P(A.R,-Deep,A.H),P(A.L,-Deep,A.H),Edge);
    Quad(P(D.L,-Deep,D.H),P(D.R,-Deep,D.H),P(D.R,Deep,D.H),P(D.L,Deep,D.H),Edge);
}

void Instrument(double X,double Y,double Z,double Scale,int Kind,FColor Finish)
{
    const double DX=100.*Scale/Span,DY=100.*Scale/Depth;
    auto Box=[&](double A,double T,double H,double W,double D,double Height,FColor C){
        Part(X+A*DX,Y+T*DY,Z+H*Scale,W*DX,D*DY,Height*Scale,C);
    };
    const FSlice Acoustic[]={{0,-6,6},{3,-14,14},{11,-20,20},{18,-19,19},{27,-12,12},{34,-15,15},{40,-14,14},{46,-8,8},{47,-3,3}};
    const FSlice Jazz[]={{0,-7,8},{4,-15,16},{14,-19,18},{22,-12,12},{31,-16,15},{38,-13,12},{43,-5,5}};
    const FSlice Electric[]={{0,-6,5},{3,-13,13},{12,-17,16},{21,-15,12},{27,-11,10},{36,-14,11},{39,-14,3},{40,-11,0},{48,-13,-10}};
    const FSlice Wing[]={{0,-19,-14},{6,-17,15},{10,-15,16},{28,-10,9},{38,-7,5}};
    const FSlice Bass[]={{0,-5,4},{5,-14,12},{15,-16,17},{23,-12,13},{30,-10,9},{36,-13,12},{41,-12,1},{49,-14,-10}};
    const FSlice Peg[]={{0,-3,3},{5,-4,4},{14,-5,5},{16,-4,4}};
    const bool Hollow=Kind==0 || Kind==4,Archtop=Kind==1;
    const double Head=Kind==3?105.:Kind==4?72.:92.;
    const FColor Edge=Hollow?Timber:Ink;
    if(Hollow)Profile(X,Y,Z,Scale,4.,Acoustic,Finish,Edge);
    else if(Archtop)Profile(X,Y,Z,Scale,4.,Jazz,Finish,Edge);
    else if(Kind==2)Profile(X,Y,Z,Scale,4.,Electric,Finish,Edge);
    else if(Kind==3)Profile(X,Y,Z,Scale,4.,Bass,Finish,Edge);
    else Profile(X,Y,Z,Scale,4.,Wing,Finish,Edge);
    Box(0,2.7,(Head+35.)*.5,5.2,4.,Head-35.,Timber);
    Profile(X,Y+2.7*DY,Z+Head*Scale,Scale,1.5,Peg,Hollow?Oak:Finish,Timber);
    if(!B.Detail)return;
    if(Hollow){
        Disc(X,Y+4.18*DY,Z+29.*Scale,6.*Scale,Ivory);
        Disc(X,Y+4.36*DY,Z+29.*Scale,5.*Scale,Ink);
    }else{
        for(double H:{20.,29.})Box(0,4.5,H,9,1,3,Archtop?Gold:Ivory);
        for(int I=0;I<2;++I)Disc(X+(7.+I*2.)*DX,Y+4.4*DY,Z+(15.+I*4.)*Scale,1.2*Scale,Gold);
        if(Archtop)for(int S:{-1,1})
            Strut(X+9*S*DX,Z+22*Scale,X+12*S*DX,Z+15*Scale,Y+4.6*DY,.7*Scale,Ink);
    }
    Box(0,4.6,13,12,1.1,2.7,Hollow?Timber:Steel);
    for(int I=0;I<10;++I)Box(0,4.82,Head-3.-I*3.9+I*I*.08,5,.24,.36,Steel);
    for(int S:{-1,1}){
        Box(S*.96,5.2,(Head+18.)*.5,.27,.24,Head-8.,Ivory);
        for(int J=0;J<3;++J)Box(S*5.,2.7,Head+4.+J*4.,4.,2.,1.9,Steel);
    }
}

void Amplifier(double X,double Z,double Width,FColor Leather,bool Stack)
{
    const double H=Stack?74.:42.;
    Part(X,4,Z+H*.5,Width,50,H,Leather);
    Part(X,29.5,Z+H*.44,Width*.91,2,H*.77,Panel);
    Part(X,30,Z+H-5,Width*.92,3,8,Ink);
    if(!B.Detail)return;
    for(int J=0;J<5;++J)Part(X+Width*(J-2)*.141,32,Z+H-5,1.5,2,3.,Gold);
    for(int J=1;J<=9;++J)Part(X,31,Z+H*(.05+.077*J),Width*.9,.6,.55,Smoke);
    Plate(X,32.,Z+H*.56,Width*.67,6,TEXT("HIBIKI"),Ivory);
    if(Stack){
        Part(X,5,Z+H+11,Width*.91,43,22,Leather);
        Part(X,27,Z+H+10,Width*.84,2,9,Gold);
        for(int J=0;J<6;++J)Part(X+Width*(J-3)*.1,29,Z+H+10,1.2,2,3,Ink);
    }
    Part(X,3,Z+H+(Stack?24.:2.),Width*.25,4,4,Ink);
}

void Instruments()
{
    const FColor Finishes[]={FColor(175,46,29),FColor(50,132,141),Ivory,FColor(47,57,108),FColor(171,44,65),Ink};
    const int Mode=int((Key>>19)%7);
    const int Count=FMath::Clamp(int(Span/67.),1,5);
    const bool Hung=Wall() && Mode!=2;
    Part(0,0,11,97,92,14,Frame);
    if(Hung){
        Part(0,-36,103,97,10,198,Mode%2?Timber:Slate);
        Part(0,-27,166,96,8,8,Oak);
        Part(0,-22,199,98,35,6,Ink);
        Part(0,-12,195,95,7,2,Ivory,true);
    }
    if(Mode==2 || (Low() && Mode==5)){
        for(int J=0;J<Count;++J)Amplifier((J+.5)*94./Count-47.,18.,86./Count,J%2?Timber:Ink,!Low() || J%2);
        return;
    }
    for(int J=0;J<Count;++J){
        const double X=(J+.5)*94./Count-47.;
        if(!Hung && J%3==2){Amplifier(X,18.,83./Count,Ink,!Low());continue;}
        const int Kind=Mode==0?(J%2?4:0):Mode==1?(J%2?2:3):int(((Key>>11)+J*5u)%6u);
        const double Scale=(Kind==4?.73:1.)*(Low()?.86:1.);
        const FColor Finish=Kind==0?FColor(221,149,66):Kind==4?Cedar:Finishes[((Key>>6)+J)%6];
        const double Top=Kind==3?105.:Kind==4?72.:92.;
        const double Base=Hung?166.-Top*Scale:24.;
        if(Hung)Part(X,-13,166.,5,34,3,Steel);
        else{
            Part(X,-7,23,17,21,10,Ink);
            Part(X,-8,45,2,3,44,Steel);
            Part(X,-4,65,6,10,2,Steel);
        }
        Instrument(X,0,Base,Scale,Kind,Finish);
        if(Hung && Base>=67.)Amplifier(X,18.,74./Count,J%2?Ink:Timber,false);
        else if(Hung && B.Detail)for(int I=-1;I<=1;++I){
            const double A=X+I*18./Count;
            Part(A,18,22.,13./Count,21,8,Swatch(I+J));
            Part(A,25,26.,10./Count,6,2,Steel);
        }
    }
}

void Outfit(double X,double Z,double Scale,int Type,FColor Cloth,bool Dummy)
{
    const double DX=Scale*100./Span,DY=Scale*100./Depth;
    auto Box=[&](double A,double T,double H,double W,double D,double Height,FColor C){
        Part(X+A*DX,T*DY,Z+H*Scale,W*DX,D*DY,Height*Scale,C);
    };
    const FSlice Coat[]={{-80,-23,23},{-45,-16,16},{-18,-21,21},{-7,-20,20},{0,-8,8}};
    const FSlice Tee[]={{-53,-20,20},{-27,-18,18},{-9,-21,21},{0,-9,9}};
    const FSlice Dress[]={{-112,-34,34},{-77,-24,24},{-40,-14,14},{-12,-19,19},{0,-9,9}};
    const FSlice Robe[]={{-129,-22,22},{-51,-17,17},{-10,-20,20},{0,-9,9}};
    const FSlice Left[]={{-91,-20,-4},{-33,-19,0},{-11,-19,0},{0,-18,0}};
    const FSlice Right[]={{-91,4,20},{-33,0,19},{-11,0,19},{0,0,18}};
    const bool Jeans=Type==4,KimonoDress=Type==3;
    if(Dummy){
        Part(X,0,Z*.5,3,4,Z,Steel);
        Part(X,0,14,32*DX,28*DY,5,Ink);
        Box(0,0,5,11,10,12,Ivory);
        Turn(X,0,Z+10*Scale,9*Scale*100./FMath::Min(Span,Depth),8*Scale*100./FMath::Min(Span,Depth),17*Scale,Ivory);
    }else{
        Box(0,0,5,1,2,11,Steel);
        for(int S:{-1,1})Strut(X,Z+3*Scale,X+S*17*DX,Z-6*Scale,0,Scale,Oak);
    }
    if(Jeans){
        Profile(X,0,Z,Scale,5,Left,Cloth,Cloth);
        Profile(X,0,Z,Scale,5,Right,Cloth,Cloth);
        Box(0,5.3,-4,35,1,2,Timber);
        for(int S:{-1,1}){
            Box(S*12,0,-88,16,11,5,Steel);
            Box(S*10,5.4,-14,12,1,11,Blue);
            Box(S*10,6,-17,11,1,1,Gold);
        }
        return;
    }
    if(Type==0)Profile(X,0,Z,Scale,6,Tee,Cloth,Cloth);
    if(Type==1)Profile(X,0,Z,Scale,7,Coat,Cloth,Cloth);
    if(Type==2)Profile(X,0,Z,Scale,6,Dress,Cloth,Cloth);
    if(KimonoDress)Profile(X,0,Z,Scale,6,Robe,Cloth,Cloth);
    if(KimonoDress){
        for(int S:{-1,1}){
            Box(S*32,0,-35,27,10,58,Cloth);
            Box(S*32,0,-62,27,11,3,Gold);
            Box(0,S*7,-48,39,3,17,Dye);
            Box(0,S*9,-48,39,1,2,Gold);
        }
        Strut(X-9*DX,Z,X+13*DX,Z-39*Scale,7*DY,1.6*Scale,Ivory);
        Strut(X+9*DX,Z,X,Z-17*Scale,7*DY,1.6*Scale,Ivory);
        Box(0,-12,-48,24,9,12,Dye);
        if(B.Detail)for(int J=0;J<6;++J){
            const double A=X+(-14.+J*5.)*DX,H=Z-(117.-J*5.)*Scale;
            for(int S:{-1,1})Disc(A,S*6.5*DY,H,4.*Scale,J%2?Gold:Ivory);
        }
    }else{
        for(int S:{-1,1}){
            Strut(X+S*16*DX,Z-12*Scale,X+S*29*DX,Z-(Type==1?60.:24.)*Scale,0,6*Scale,Cloth);
            if(Type==0){
                Box(0,S*6.2,-19,18,1,8,Dye);
                Box(0,S*6.8,-26,18,1,2,Ivory);
            }else Box(0,S*7.3,-39,32,1,4,Type==1?Timber:Gold);
        }
        if(Type==1){
            Box(0,7.5,-40,1,1,77,Ink);
            for(int I=0;I<5;++I)Box(3,8,-16-I*11.,2,1,2,Gold);
            for(int S:{-1,1})Box(S*12,8,-59,11,1,2,Ink);
        }
        if(Type==2)Box(0,0,-107,65,13,3,Dye);
        if(Dummy && Type!=2)for(int S:{-1,1}){
            Box(S*10,0,-94,15,12,87,Blue);
            Box(S*10,5,-139,15,23,8,Ink);
        }
    }
}

void ClothingRack()
{
    const bool Jeans=B.Trade==Denim,Silk=B.Trade==Kimono;
    const int Style=int((Key>>13)%7);
    const FColor Cloth[]={FColor(41,51,74),FColor(151,45,57),FColor(56,117,112),Ivory,FColor(193,122,49),FColor(116,83,135)};
    auto Color=[&](int J){
        if(Jeans)return J%3==0?Blue:J%3==1?Steel:Ink;
        return Cloth[((Key>>20)+uint32(J))%6];
    };
    Part(0,0,9,96,84,10,Frame);
    if((Low() && Style%3!=0) || Style==6){
        // Folded stacks on stepped oak display tables.
        const int Levels=Wall()?3:1;
        for(int S:{-1,1})Part(S*44,0,44+34*(Levels-1),4,60,65+68*(Levels-1),Frame);
        for(int I=0;I<Levels;++I){
            const double H=73.+I*68.;
            Part(0,0,H,98,82,5,Oak);
            const int Count=FMath::Clamp(int(Span/44.),2,6);
            for(int J=0;J<Count;++J){
                const double X=(J+.5)*92./Count-46.;
                const int N=2+int(((Key>>10)+J+I)%4);
                for(int K=0;K<N;++K){
                    Part(X,0,H+6+K*7,73./Count,48,6.8,Color(J+I+K/3));
                    if(K==N-1)Part(X,0,H+10+K*7,12./Count,46,1.4,Silk?Gold:Paper);
                }
                Part(X,41,H+1,15./Count,2,6,Paper);
            }
        }
        return;
    }
    if(!Silk && !Low() && Style==3){
        // A side-on run of jackets or trousers on individual wood hangers.
        Part(0,0,167,92,3,4,Steel);
        for(int S:{-1,1})Part(S*45,0,90,2,4,155,Steel);
        const int Count=FMath::Clamp(int(Span/16.),4,12);
        for(int J=0;J<Count;++J){
            const double X=(J+.5)*80./Count-40.;
            const double Length=Jeans?98.:54.+(J/3%2)*26.;
            Part(X,0,161,1,2,12,Steel);
            Part(X,0,155,2,49,3,Oak);
            Part(X,0,153-Length*.5,53./Count,44,Length,Color(J/3));
            Part(X,0,143,55./Count,Jeans?45:63,18,Color(J/3));
            Part(X,22,143,20./Count,1,6,Paper);
        }
        return;
    }
    const bool Dummy=!Low() && !Jeans && (Style==0 || Style==4);
    const int Count=FMath::Clamp(int(Span/(Silk?103.:75.)),1,4);
    const double Scale=FMath::Min(Low()?.74:1.,Span*.90/Count/(Silk?95.:74.));
    const double Top=Low()?121.:Dummy?157.:171.;
    if(!Dummy){
        for(int S:{-1,1})Part(S*47,0,(Top+25)*.5,2,4,Top-3,Frame);
        Part(0,0,Top+10*Scale,96,3,3,Frame);
    }
    for(int J=0;J<Count;++J){
        const double X=(J+.5)*88./Count-44.;
        Outfit(X,Top,Scale,Jeans?4:Silk?3:int(((Key>>16)+J)%3),Color(J),Dummy);
    }
}

