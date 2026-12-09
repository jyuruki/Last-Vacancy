#pragma once
#include "MotelCity.h"

class ACharacter;

void DrawCityDepartment(FCityMesh& M,const FMotelCityLot& Lot);
int CityShopFloor(const FMotelCityLot& Lot,FVector World);
FString CityDepartmentLabel(const FMotelCityLot& Lot,int Floor);
TArray<FVector> CityDepartmentLights(const FMotelCityLot& Lot);
const FMotelCityLot* CityDepartmentAt(const FMotelCity& City,FVector World);
bool CityDepartmentStairs(const FMotelCity& City,FVector World);
// Return a direct stair waypoint, or project Goal onto a landing on this level
// for the ordinary street field to reach around displays and walls.
bool CityDepartmentRoute(const FMotelCity& City,FVector From,FVector& Goal,FVector& Next);
void CityDepartmentShafts(const FMotelCityLot& Lot,TArray<FBox2D>& Out);
#if !UE_BUILD_SHIPPING
int WalkCityDepartment(ACharacter& Pawn,const FMotelCityLot& Lot,FString& Detail);
void CityDepartmentViews(const FMotelCityLot& Lot,FVector& ExteriorEye,FVector& ExteriorLook,FVector& InteriorEye,FVector& InteriorLook);
#endif

