#pragma once
#include "CoreMinimal.h"

namespace MotelExpedition
{
    enum EPanel { Receiver, Input, Output, Vent, Coil, Press, Frost, Vault, Lab, Altar, Market, Anomaly, PassingTrain, RealityAnchor };
    struct FPanel { const TCHAR* Title; int Price; float On,Rest,Range; };
    inline const FPanel& Panel(int Index)
    {
        static constexpr FPanel Panels[]={
            {TEXT("Dispatch receiver"),0,0,0,0},{TEXT("Auxiliary circuit"),0,0,0,0},{TEXT("Service relay"),0,0,0,0},
            {TEXT("Emergency purge"),250,7,30,1100},{TEXT("Arc contactor"),600,6,40,455},
            {TEXT("Stamping clutch"),450,7,32,325},{TEXT("Brine release"),350,8,35,470},
            {TEXT("Payroll strongbox"),1150,0,0,0},{TEXT("Prototype cradle"),0,0,0,0},{TEXT("Pact seal"),900,0,0,0},
            {TEXT("Bonded exchange"),1650,0,0,0},{TEXT("Phase aperture"),0,0,0,0},
            {TEXT("Express signal"),650,5.3f,38,0},{TEXT("Reality anchor"),375,0,0,0}
        };
        return Panels[Index];
    }
    inline bool Trap(int Index){return (Index>=Vent && Index<=Frost) || Index==PassingTrain;}
    inline FName Pact(int Seed){
        const FName Names[]={TEXT("Glass Heart"),TEXT("Heavy Hand"),TEXT("Second Life")};
        return Names[uint32(Seed)%3];
    }
    inline const TCHAR* Terms(FName Name){
        if(Name==TEXT("Glass Heart"))return TEXT("+60% gun damage, -35% maximum health");
        if(Name==TEXT("Heavy Hand"))return TEXT("+40% gun damage, 65% longer reloads");
        return TEXT("Survive one fatal hit at half health; lose all points");
    }
    constexpr uint8 Started=1,First=2,Second=4,Complete=8;
    constexpr int ChargeNeeded=4;
}
