#include "MotelStation.h"

void AMotelStation::DrawConcourseClosure()
{
    const FColor Enamel(37,83,78),Gunmetal(60,67,63),Steel(166,168,151),Ivory(241,229,201);
    const bool Market=Def.Item==TEXT("MarketDelivery");
    const bool Event=Def.Item==TEXT("EventQueue");
    const FColor Webbing=Market?FColor(174,105,45):Event?FColor(139,53,64):FColor(49,114,102);
    const double Half=Def.ApertureHalfWidth;
    Gate=Part(RootComponent,Cube,{0,0,185},{12,Half*2.,370},Enamel,FRotator::ZeroRotator,true);
    Gate->SetVisibility(false);
    Gate->SetCollisionResponseToAllChannels(ECR_Ignore);
    Gate->SetCollisionResponseToChannel(ECC_Pawn,ECR_Block);

    // A belt reaches its next socket over the entire width of the pedestrian route.
    const double End=FMath::Max(45.,Half-10.);
    const int Spans=FMath::Max(1,FMath::CeilToInt(2.*End/283.));
    const double Run=2.*End/Spans;
    for(int I=0;I<=Spans;++I)
    {
        const double Y=-End+I*Run;
        Part(RootComponent,Cylinder,{0,Y,.6},{22,22,1.2},Steel);
        Part(Moving,Cylinder,{0,Y,46},{7,7,91},Gunmetal);
        Part(Moving,Cylinder,{0,Y,86},{10,10,13},Webbing);
        Part(Moving,Cylinder,{0,Y,94},{11,11,3},Steel);
        if(I==Spans)break;
        auto* Belt=Part(Moving,Cube,{0,Y+Run*.5,85},{1.5,Run,5.7},Webbing);
        ConcourseBelts.Add(Belt);
    }

    // Printed guest-service placards are readable from either approach.
    const auto Letter=[&](const TCHAR* Caption,double Y,double Z,double Size,FColor Ink,int Facing)
    {
        auto* Text=Write(Caption,{Facing*2.5,Y,Z},Size,Ink);
        Text->AttachToComponent(Moving,FAttachmentTransformRules::KeepRelativeTransform);
        Text->SetRelativeRotation(FRotator(0,Facing<0?180.f:0.f,0));
    };
    const FColor Gold(231,184,101);
    const FString Price=FString::Printf(TEXT("%d PTS"),Def.Price);
    const double StandY=-End+Run*(Spans/2);
    Part(Moving,Cube,{0,StandY,108},{4.,65.,35.},Enamel);
    Part(Moving,Cube,{0,StandY,125.7},{4.2,65.,1.6},Gold);
    for(int Face:{-1,1})
    {
        Letter(TEXT("PALM COURT"),StandY,118.,4.2,Ivory,Face);
        Letter(Market?TEXT("DELIVERIES"):Event?TEXT("EVENT ACCESS"):TEXT("FLOOR CARE"),StandY,108.,6.1,Ivory,Face);
        Letter(*Price,StandY,97.,4.7,Gold,Face);
    }

    // Park the equipment at the end of the line, clear of the through route.
    const double Bay=End-FMath::Min(89.,Run*.38);
    if(Market)
    {
        const FColor Timber(158,109,68),Stock(75,102,75),Label(225,196,144);
        for(int X:{-1,1})for(int S:{-1,1})
            Part(RootComponent,Cylinder,{27.+X*15.,Bay+S*25.,6.5},{10.,10.,5.},Gunmetal,FRotator(90,0,0));
        Part(RootComponent,Cube,{27.,Bay,12.},{48.,72.,6.},Enamel);
        for(int Tier=0;Tier<2;++Tier)
        {
            const double Height=16.+Tier*28.;
            Part(RootComponent,Cube,{27.,Bay,Height+11.},{39.,60.,21.},Stock);
            for(int S:{-1,1})for(int Slat=0;Slat<3;++Slat)
                Part(RootComponent,Cube,{27.+S*21.,Bay,Height+4.+Slat*9.},{3.,67.,6.},Timber);
            for(int S:{-1,1})Part(RootComponent,Cube,{27.,Bay+S*32.,Height+13.},{44.,3.,25.},Timber);
            Part(RootComponent,Cube,{49.8,Bay+7.,Height+13.},{1.,18.,9.},Label);
        }
        for(int S:{-1,1})Part(RootComponent,Cube,{27.+S*18.,Bay+36.,51.},{3.,3.,75.},Steel);
        Part(RootComponent,Cube,{27.,Bay+36.,88.},{39.,3.,4.},Gunmetal);
    }
    else if(!Event)
    {
        const FColor Yellow(223,162,47);
        for(int Face:{-1,1})
        {
            const double F=Face;
            const FVector Bottom(40.+F*16.,Bay,3),Top(40.,Bay,67);
            Part(RootComponent,Cube,(Top+Bottom)*.5,{3,38,(Top-Bottom).Size()},Yellow,
                FRotationMatrix::MakeFromZY(Top-Bottom,FVector::RightVector).Rotator());
            auto* Caution=Write(TEXT("WET FLOOR"),{40.+F*10.5,Bay,36.},4.4,Gunmetal);
            Caution->SetRelativeRotation(FRotator(0,Face<0?180.f:0.f,0));
        }
        Part(RootComponent,Cube,{40.,Bay,67.},{5.,39.,4.},Gunmetal);
    }
}

