#include "MotelStation.h"

void AMotelStation::DrawMallBarrier()
{
    const FColor Chrome(177,189,184),Rubber(32,38,38),Brass(203,165,91),Velvet(118,35,57);
    const FColor Yellow(246,194,48),Black(39,37,29),Blue(51,116,125),Linen(225,219,194);
    const double Half=Def.ApertureHalfWidth;
    const auto Rod=[&](USceneComponent* Parent,FVector A,FVector B,double Dia,FColor Color)
    {
        const FVector Axis=B-A;
        Part(Parent,Cylinder,(A+B)*.5,{Dia,Dia,Axis.Size()},Color,FRotationMatrix::MakeFromZ(Axis).Rotator());
    };
    const auto Print=[&](const FString& Text,FVector P,float Size,FColor Color,int Face)
    {
        auto* Label=Write(Text,P,Size,Color);
        Label->AttachToComponent(Moving,FAttachmentTransformRules::KeepRelativeTransform);
        Label->SetRelativeRotation(FRotator(0,Face<0?180.:0.,0));
    };
    Gate=Part(RootComponent,Cube,{0,0,181},{13,Half*2.,362},Rubber,FRotator::ZeroRotator,true);
    Gate->SetVisibility(false);
    if(Def.Item==TEXT("MallEscalator"))
    {
        const double End=FMath::Max(55.,Half-14.);
        for(int Sign:{-1,1})
        {
            const double Y=Sign*End;
            Part(RootComponent,Cylinder,{0,Y,3},{30,30,6},Rubber);
            Part(RootComponent,Cylinder,{0,Y,8},{23,23,6},Brass);
            Part(RootComponent,Cylinder,{0,Y,51},{5,5,84},Chrome);
            Part(RootComponent,Cylinder,{0,Y,94},{11,11,8},Brass);
            Part(RootComponent,Cylinder,{0,Y,102},{7,7,10},Brass);
        }
        FVector Last(0,-End,94);
        for(int I=1;I<=14;++I)
        {
            const double T=I/14.,Y=FMath::Lerp(-End,End,T);
            const FVector Next(0,Y,94.-25.*4.*T*(1.-T));
            Rod(Moving,Last,Next,5.4,(I==1||I==14)?Brass:Velvet);
            Last=Next;
        }
        for(double Y:{-22.,22.})Rod(Moving,{0,Y,70.},{0,Y,58.},1.5,Brass);
        Part(Moving,Cube,{0,0,49},{2.5,68,22},Velvet);
        for(int S:{-1,1})
        {
            Print(TEXT("ESCALATOR CLOSED"),{S*1.4,0,55},5.6,Linen,S);
            Print(FString::Printf(TEXT("%d PTS"),Def.Price),{S*1.4,0,44},6.0,Brass,S);
        }
        return;
    }
    const auto Wheels=[&](double Y,double Track,double Length)
    {
        for(int X:{-1,1})for(int Sign:{-1,1})
        {
            const FVector Hub(X*Track,Y+Sign*Length,8);
            Part(Moving,Cylinder,Hub,{13,13,6},Rubber,FRotator(90,0,0));
            Part(Moving,Cube,Hub+FVector(0,0,6),{4,7,11},Chrome);
        }
    };
    if(Def.Item==TEXT("MallDelivery"))
    {
        // Open steel stock trolleys, stacked shipping cartons and a clipboard.
        for(int I=-1;I<=1;++I)
        {
            const double C=Half*.63*I;
            Wheels(C,20,39);
            Part(Moving,Cube,{0,C,18},{56,96,7},Blue);
            for(int X:{-1,1})for(int S:{-1,1})
                Rod(Moving,{X*25.,C+S*43.,20.},{X*25.,C+S*43.,106.},2.8,Chrome);
            for(int S:{-1,1})for(double Z:{53.,82.,106.})
                Rod(Moving,{-25.,C+S*43.,Z},{25.,C+S*43.,Z},3.,Chrome);
            for(int J=0;J<(I==0?3:2);++J)
            {
                const double Y=C+(J==0?-19.:J==1?19.:-12.),Z=J<2?39.:71.;
                Part(Moving,Cube,{0,Y,Z},{49,36,33},J==1?FColor(156,108,66):FColor(189,151,98));
                Part(Moving,Cube,{0,Y,Z+16.9},{50,5,1.5},Linen);
                Part(Moving,Cube,{25.,Y-6,Z},{1,14,7},Linen);
            }
        }
        for(int S:{-1,1})Print(FString::Printf(TEXT("DELIVERY / %d PTS"),Def.Price),{S*25.5,0,39},5.,Black,S);
        return;
    }
    // Rubber-footed A-frame signs bracket a recognizable housekeeping cart.
    const double SignY=Half*.64;
    for(int Side:{-1,1})
    {
        const double Y=SignY*Side;
        for(int S:{-1,1})
        {
            const FVector Bottom(S*15.,Y,5.),Top(0,Y,70);
            Part(Moving,Cube,(Top+Bottom)*.5,{3,42,(Top-Bottom).Size()},Yellow,
                FRotationMatrix::MakeFromZY(Top-Bottom,FVector::RightVector).Rotator());
            for(int K:{-1,1})Part(Moving,Cube,{S*15.,Y+K*16.,3},{6,9,6},Rubber);
            Print(TEXT("CAUTION"),{S*4.8,Y,59},5.7,Black,S);
            Print(TEXT("WET FLOOR"),{S*11.9,Y,29},5.3,Black,S);
            const double X=S*8.9;
            Rod(Moving,{X,Y-8,36},{X,Y,50},1.35,Black);
            Rod(Moving,{X,Y,50},{X,Y+8,36},1.35,Black);
            Rod(Moving,{X,Y+8,36},{X,Y-8,36},1.35,Black);
        }
        Rod(Moving,{0,Y-20.,70.},{0,Y+20.,70.},3.,Black);
    }
    Wheels(0,19,30);
    Part(Moving,Cube,{0,0,18},{54,82,6},Rubber);
    Part(Moving,Cube,{0,14,48},{42,43,53},Blue);
    Part(Moving,Cube,{0,14,75},{45,47,4},Chrome);
    Part(Moving,Cube,{0,-23,33},{40,26,25},Yellow);
    Part(Moving,Cube,{0,-23,46},{35,22,2},Rubber);
    for(int X:{-1,1})Rod(Moving,{X*21.,37.,19.},{X*21.,39.,88.},3.,Chrome);
    Rod(Moving,{-21,39,88},{21,39,88},4.,Rubber);
    Rod(Moving,{2,-24,44},{-7,-12,128},3.,Linen);
    for(int S:{-1,1})
    {
        Print(TEXT("GUEST SERVICES"),{S*21.3,14.,56},4.2,Linen,S);
        Print(FString::Printf(TEXT("%d PTS"),Def.Price),{S*21.3,14.,45},5.3,Linen,S);
    }
}
