#pragma once
#include "CoreMinimal.h"

struct FMotelCityField;
struct FMotelCityExit;
struct FMotelCity;

// Reverse paths are shared by the horde. Keep only the immediate neighborhood
// of active destinations, independent of the size of the rail network.
struct FMotelCityNavigation
{
    TArray<TSharedPtr<FMotelCityField>> Fields;
    void Reset(){Fields.Reset();}
    const FMotelCityField& Toward(const FMotelCity& City,FVector Goal);
    static const FMotelCityExit* Stairs(const FMotelCity& City,FVector P);
};

