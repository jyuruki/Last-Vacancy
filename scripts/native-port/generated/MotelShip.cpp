#include "MotelRoom.h"

void AMotelRoom::BuildShipArea(int32 Room)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[Room];
    const bool Bridge=R.Module==FMotelLayout::Wheelhouse, Engine=R.Module==FMotelLayout::EngineRoom;
    const auto B=[&](F Finish,FVector At,FVector Size,bool Solid=false){Box(Finish,At,Size,FRotator::ZeroRotator,Solid);};
    const auto BlockPerch=[&](double X,double Y,double HalfX,double HalfY)
    {
        auto* Guard=NewObject<UBoxComponent>(this);Guard->SetupAttachment(RootComponent);
        Guard->SetMobility(EComponentMobility::Static);
        Guard->SetRelativeLocation(BuildingAt+FVector(X,Y,R.Height*.5));Guard->SetBoxExtent({HalfX,HalfY,R.Height*.5});
        Guard->SetCollisionEnabled(ECollisionEnabled::QueryOnly);Guard->SetCollisionObjectType(ECC_WorldStatic);
        Guard->SetCollisionResponseToAllChannels(ECR_Ignore);Guard->SetCollisionResponseToChannel(ECC_Pawn,ECR_Block);
        Guard->SetGenerateOverlapEvents(false);Guard->SetCanEverAffectNavigation(false);AddInstanceComponent(Guard);Guard->RegisterComponent();
    };
    B(Bridge?F::Walnut:Engine?F::Steel:F::TileAlt,{0,0,-10},{2*R.Half.X,2*R.Half.Y,20},true);
    B(Bridge?F::Cream:F::Petrol,{0,0,R.Height+7.},{2*R.Half.X+21,2*R.Half.Y+21,14},true);
    for(int S=0;S<4;++S)
    {
        const FVector N=FMotelLayout::Normal(S),T=FMotelLayout::Tangent(S);
        const double Edge=S<2?R.Half.X:R.Half.Y, Span=S<2?R.Half.Y:R.Half.X;
        const auto Panel=[&](F Mat,double Depth,double Mid,double Z,double Thickness,double Width,double Height,bool Solid=false)
        {
            if(Width<.1 || Height<.1)return;
            Box(Mat,N*Depth+T*Mid+FVector(0,0,Z),{Thickness,Width,Height},N.Rotation(),Solid);
        };
        const auto Entire=[&](double Lo,double Hi)
        {
            const double Center=(Lo+Hi)*.5,Width=Hi-Lo;
            if(Width<1)return;
            const bool Glass=!Engine && (Bridge?S!=3:S<2) && Width>=124.;
            if(Glass)
            {
                const double Sill=Bridge?104.:123.,Upper=Bridge?246.:237.;
                Panel(Bridge?F::Cream:F::Petrol,Edge-7,Center,Sill*.5,14,Width,Sill,true);
                Panel(F::Cream,Edge-7,Center,(R.Height+Upper)*.5,14,Width,R.Height-Upper,true);
                auto* Pane=NewObject<UBoxComponent>(this);Pane->SetupAttachment(RootComponent);
                Pane->SetMobility(EComponentMobility::Static);
                Pane->SetRelativeLocation(BuildingAt+N*(Edge-7)+T*Center+FVector(0,0,(Sill+Upper)*.5));
                Pane->SetBoxExtent(S<2?FVector(5,Width*.5,(Upper-Sill)*.5):FVector(Width*.5,5,(Upper-Sill)*.5));
                Pane->SetCollisionProfileName(TEXT("BlockAll"));Pane->SetCanEverAffectNavigation(false);
                AddInstanceComponent(Pane);Pane->RegisterComponent();
                const int Count=FMath::Max(1,FMath::RoundToInt(Width/(Bridge?142.:158.)));
                for(int n=0;n<=Count;++n)
                    Panel(F::Steel,Edge-8,Lo+4.+(Width-8.)*n/Count,(Sill+Upper)*.5,19,8,Upper-Sill);
                for(double Z:{Sill,Upper})Panel(F::Brass,Edge-9,Center,Z,21,Width,5);
                if(!Bridge)Panel(F::Cream,Edge-8,Center,Upper-22.,17,Width,5);
            }
            else
            {
                Panel(Engine?F::Petrol:F::Cream,Edge-7,Center,R.Height*.5,14,Width,R.Height,true);
                Panel(Engine?F::Steel:Bridge?F::Walnut:F::Jade,Edge-15,Center,43.,4,Width,86);
                for(double U=Lo+44.;U<Hi-12.;U+=128.)
                    Panel(Engine?F::Steel:F::Brass,Edge-17,U,(R.Height+95.)*.5,6,4,R.Height-95.);
            }
            Panel(F::Steel,Edge-17,Center,8.,9,Width,16);
            Panel(Bridge?F::Walnut:F::Cream,Edge+1,Center,R.Height-14.,5,Width,11);
        };
        struct FCut{double Offset,Half,Top;};
        TArray<FCut> Cuts;
        for(const auto& P:Layout.Passages)
        {
            if(P.A==Room && P.SideA==S)Cuts.Add({FVector::DotProduct(P.MouthA-R.Center,T),P.HalfWidth,248.});
            if(P.B==Room && (P.SideA^1)==S)Cuts.Add({FVector::DotProduct(P.MouthB-R.Center,T),P.HalfWidth,248.});
        }
        for(const auto& E:Layout.Entrances)if(E.Room==Room && E.Side==S)Cuts.Add({E.Offset,73.,E.Window?209.:222.});
        Cuts.Sort([](const FCut& A,const FCut& Bc){return A.Offset<Bc.Offset;});
        double Left=-Span;
        for(const auto& C:Cuts)
        {
            Entire(Left,C.Offset-C.Half);Left=C.Offset+C.Half;
            Panel(Engine?F::Petrol:F::Cream,Edge-7,C.Offset,(C.Top+R.Height)*.5,14,2*C.Half,R.Height-C.Top,true);
            for(int Side:{-1,1})Panel(F::Steel,Edge-8,C.Offset+Side*(C.Half+3.),C.Top*.5,24,6,C.Top);
            Panel(F::Steel,Edge-8,C.Offset,C.Top,24,C.Half*2+12,6);
        }
        Entire(Left,Span);
    }
    for(int Side:{-1,1})for(int k=-1;k<=1;++k)
    {
        const double X=Side*(R.Half.X*.54),Y=k*R.Half.Y*.63;
        const double Z=R.Height-19.;
        B(F::Steel,{X,Y,Z+7},{31,77,22});B(F::Bulb,{X,Y,Z-5},{18,62,5});
        for(int n:{-1,1})B(F::Steel,{X,Y+n*17,Z-8},{20,3,4});
        Lamp({X,Y,Z-33},Engine?(Side<0?FColor(250,169,98):FColor(162,223,202)):
            Bridge?FColor(251,215,166):FColor(255,222,187),Engine?286:203,Engine?758:684);
    }
    if(Engine)
    {
        // Parallel marine diesels leave a central service alley from the companionway.
        for(int Side:{-1,1})
        {
            const double X=Side*278.;
            BlockPerch(X,67.,80.,247.);BlockPerch(X,-278.,33.,116.);
            B(F::Steel,{X,67,15},{160,493,30},true);
            B(F::Petrol,{X,67,74},{141,465,104},true);
            for(int k=0;k<6;++k)
            {
                const double Y=-118.+k*68.;
                B(F::Jade,{X,Y,145},{117,47,47});
                B(F::Steel,{X,Y,170},{126,54,7});
                for(int s:{-1,1})Shape(Round,F::Brass,{X+s*45.,Y,176},{8,8,8});
                Pipe(F::Steel,{X+Side*50.,Y,157},{X+Side*76.,Y,205},12.);
                Pipe(F::Rust,{X+Side*76.,Y,205},{X+Side*111.,Y,205},14.);
            }
            Pipe(F::Rust,{X+Side*110.,-132,205},{X+Side*110.,252,205},23.);
            Pipe(F::Rust,{X+Side*110.,252,205},{X+Side*110.,252,399},25.);
            Shape(Round,F::Rust,{X,-191,84},{100,100,32},FRotator(0,0,90));
            Pipe(F::Brass,{X,-210,84},{X,-395,84},27.);
            B(F::Steel,{X,-334,38},{65,63,76},true);
        }
        FerryPrint(TEXT("ShoreCircuit"),{170,554,278},{0,-1,0},257,150);
        for(int Side:{-1,1})for(int k=-1;k<=1;++k)
            B(F::Brass,{Side*96.,k*135.,.9},{4,106,1.5});
        Lettering(TEXT("DIESEL  /  02"),{542,180,232},180,22,FColor(244,211,156));
    }
    else if(Bridge)
    {
        // A chart table, brass helm, binnacle and engine telegraph sit below a
        // wraparound pilothouse window. The central door has a clear line to the helm.
        BlockPerch(0.,-383.,179.,50.);BlockPerch(0.,-319.,21.,19.);BlockPerch(232.,-316.,21.,21.);
        BlockPerch(-384.,95.,88.,79.);
        B(F::Petrol,{0,-386,47},{344,85,94},true);B(F::Walnut,{0,-388,98},{367,97,10});
        for(int k=-2;k<=2;++k)
        {
            const double X=k*57.;Shape(Round,F::Brass,{X,-397,107},{37,37,6});
            Shape(Round,F::Cream,{X,-397,111},{31,31,4});
            Pipe(F::Coal,{X,-397,114},{X+6,-387,114},2.2);
        }
        const FVector Hub(0,-313,107);
        B(F::Walnut,{0,-325,58},{38,41,116},true);
        Shape(Round,F::Brass,Hub,{22,22,20},FRotator(0,0,90));
        for(int k=0;k<10;++k)
        {
            const double A=2*PI*k/10.,Next=2*PI*(k+1)/10.;
            const FVector D(FMath::Sin(A),0,FMath::Cos(A)),D2(FMath::Sin(Next),0,FMath::Cos(Next));
            Pipe(F::Walnut,Hub+D*6.,Hub+D*48.,6.);Pipe(F::Brass,Hub+D*36.,Hub+D2*36.,6.);
            Shape(Ball,F::Walnut,Hub+D*47.,{9,9,9});
        }
        Shape(Round,F::Brass,{232,-316,47},{40,40,92},FRotator::ZeroRotator,true);
        Shape(Round,F::Brass,{232,-316,107},{51,51,21},FRotator(0,0,90));
        Shape(Round,F::Cream,{232,-303,107},{42,42,4},FRotator(0,0,90));
        Pipe(F::Brass,{232,-298,107},{247,-298,135},5.);Shape(Ball,F::Walnut,{247,-298,136},{11,11,11});
        B(F::Walnut,{-384,95,46},{168,154,92},true);B(F::Oak,{-384,95,96},{181,163,8});
        B(F::Cream,{-384,95,101},{148,126,2});
        for(int k=0;k<5;++k)Box(F::Jade,{-410.+k*13.,81.+k*6.,103.},{38,1.8,1.2},FRotator(0,15.+k*5.,0));
        FerryPrint(TEXT("PilotChart"),{-275,540,172},{0,-1,0},199,120);
        Lettering(TEXT("M.V.  KESTREL"),{231,539,174},-90,24,FColor(76,69,52));
    }
    else
    {
        for(int Side:{-1,1})for(int Row=0;Row<3;++Row)
        {
            const double X=Side*291.,Y=-217.+Row*185.;
            BlockPerch(X,Y-1.,89.,30.);
            for(int End:{-1,1})B(F::Steel,{X+End*69.,Y,20},{11,40,40},true);
            B(F::Leather,{X,Y,48},{178,55,17},true);B(F::Maroon,{X,Y-24.,78},{178,10,60},true);
            B(F::Brass,{X,Y-25.,109},{181,13,4});
            for(int n=-1;n<=1;++n)B(F::Tobacco,{X+n*44.,Y-18.,80},{2.5,3,50});
        }
        for(int Side:{-1,1})
        {
            B(F::Walnut,{Side*336.,-551.,128.},{235,8,193});
            FerryPrint(Side<0?TEXT("Orison"):TEXT("MailRoutes"),{Side*336.,-545.,128.},{0,1,0},198,159,false);
        }
        Lettering(TEXT("M A I N    S A L O O N"),{0,556,285},-90,20,FColor(76,70,56));
    }
}
