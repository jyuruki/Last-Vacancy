#pragma once
#include "CoreMinimal.h"
namespace Timberline {
template<class T>inline FVector GroundAt(const T&,FVector p){assert(false&&"Nature reference not linked");return p;}
inline bool RidgeFooting(FVector){assert(false&&"Nature reference not linked");return false;}
inline bool RouteOnSnow(int,FVector,FVector,TArray<FVector>&){assert(false&&"Nature reference not linked");return false;}
inline FVector MountainGround(FVector p){assert(false&&"Nature reference not linked");return p;}
inline FVector WildGround(int,FVector p){assert(false&&"Nature reference not linked");return p;}
}
