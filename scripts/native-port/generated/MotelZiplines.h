#pragma once
#include "CoreMinimal.h"

struct FMotelZipline
{
    FString Names[2];
    FVector Feet[2];
    int Areas[2];
    TArray<FVector> Cable;
    double Length=0.;
};
