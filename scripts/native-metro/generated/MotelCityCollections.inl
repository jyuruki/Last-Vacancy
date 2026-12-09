// Shop-wide collections keep neighbouring shelves related. Individual slots
// can hold new releases, complete sets, used stacks or a featured cover.
void BookshelfStock(double X,double Z,int I)
{
    FRandomStream R(int32(Key^((I+7)*0x51d7347u)));
    const int Edition=(uint32(B.Lot.Seed)>>7)%4;
    const FColor Bindings[][6]={
        {Timber,{100,46,39},{39,72,60},{89,58,46},Ink,{86,42,28}},
        {Paper,Steel,Glass,Blue,Red,Ink},
        {Aqua,Rose,Lime,Gold,Peach,Blue},
        {Slate,Ink,Timber,Paper,Red,Ivory}
    };
    auto Color=[&](){return Bindings[Edition][R.RandHelper(6)];};
    const bool Series=B.Trade==Manga || B.Trade==ComicCafe;
    const int Mode=R.RandHelper(10);
    if(B.Trade==Press || Mode<(Edition==3?5:2)){
        const double Width=FMath::Min(32.,Span*.22),Height=Width*1.26;
        Part(X,9,Z+Height*.5,100*Width/Span,7,Height,Color());
        // Printed jacket faces, also batched by the street poster renderer.
        const FString Cover=Series?FString::Printf(TEXT("Ad%d"),24+R.RandHelper(12)):
            FString::Printf(TEXT("Poster%d"),R.RandHelper(12));
        B.Mesh.Print(At(X,12.6,Z+Height*.5),V,Width*.96,Height*.95,Cover);
        Part(X,15,Z+2,25,3,4,Frame);
    }else if(Mode<5 && !Series){
        double H=0;
        const int N=R.RandRange(2,5);
        for(int J=0;J<N;++J){
            const double Thick=R.RandRange(4,8),Width=R.RandRange(16,25),A=X+R.FRandRange(-1.5f,1.5f);
            Part(A,5,Z+H+Thick*.5,Width,31,Thick,Color());
            Part(A,20.7,Z+H+Thick*.5,Width-1,1,Thick-1.5,Ivory);
            H+=Thick;
        }
    }else{
        const int N=R.RandRange(4,8);
        const double Pitch=27./N,SetHeight=R.RandRange(24,38);
        const auto Band=Color();
        for(int J=0;J<N;++J){
            const double A=X+Pitch*(J-(N-1)*.5),H=Series?SetHeight:R.RandRange(19,41);
            const double FrontEdge=R.RandRange(16,22);
            Part(A,FrontEdge-15,Z+H*.5,Pitch-.21,30,H,Series?Paper:Color());
            Part(A,FrontEdge+.2,Z+H*.76,Pitch*.84,.6,Series?8.:2.5,Series?Band:Edition==0?Gold:Ivory);
            if(Edition==0 || Series)Part(A,FrontEdge+.2,Z+4,Pitch*.81,.6,1.5,Series?Ink:Gold);
        }
    }
}
void Florist()
{
    const bool Dwarf=B.Trade==Bonsai,Seed=B.Trade==Seeds;
    const int Steps=Low()?2:Variant%2?3:2;
    const double Rise=Low()?24.:45.;
    const FColor Petals[]={Ivory,Gold,Rose,Red,{196,160,235},{244,156,70}};
    for(int J=0;J<Steps;++J){
        const double D=84./Steps,Y=42.-D*(J+.5),H=29.+J*Rise;
        Part(0,Y,(H+4)*.5,96,D,H-4,Frame);
        Part(0,Y,H,98,D,4,Panel);
        if(!B.Detail)continue;
        const int Count=Span>169?4:3;
        for(int I=0;I<Count;++I){
            const int K=(I+J*3+Variant)%6;
            const double X=90.*((I+.5)/Count-.5),Size=FMath::Min(11.,D*.45);
            if(Seed && K%2){
                Part(X,Y,H+12,19,14,20,Paper);
                B.Mesh.Print(At(X,Y+7.2,H+12),V,FMath::Min(Span*.17,18.),19,TEXT("Ad18"));
                continue;
            }
            const double PotH=Dwarf?9.:K%3==0?24.:14.;
            Turn(X,Y,H+2,Size*.68,Size,PotH,K%2?Cedar:Ivory);
            const double Base=H+PotH+2;
            if(Dwarf){
                Part(X,Y,Base+9,2,4,20,Timber);
                Part(X+3,Y,Base+19,7,4,4,Timber);
                Part(X+6,Y,Base+26,2,3,14,Timber);
                for(int N=0;N<3;++N)Turn(X+(N==1?-5:5),Y,Base+12+N*9,8,4,10,N==1?Leaf:Lime);
            }else for(int N=-1;N<=1;++N){
                const double StemX=X+N*6.,Height=18+((K+N+2)*7)%19;
                Part(StemX,Y,Base+Height*.5,1.1,1.4,Height,Leaf);
                Part(StemX+(N?N:1)*2.,Y,Base+Height*.49,5,4,9,Lime);
                Turn(StemX,Y,Base+Height-5,2,4,8,Petals[(K+(J%2?N+1:0))%6]);
                if(K%2)Part(StemX,Y+2.,Base+Height,2,2,3,Gold);
            }
        }
    }
    if(B.Detail && Wall() && !Dwarf){
        Part(0,-42,130,94,4,110,Frame);
        Part(0,-39,168,91,2,4,Gold);
        for(int I=-1;I<=1;++I){
            Part(I*26,-35,153,1,2,30,Oak);
            Turn(I*26,-35,122,8,5,20,Leaf);
            Turn(I*26,-35,115,9,7,10,Petals[(Variant+I+2)%6]);
        }
    }
}

