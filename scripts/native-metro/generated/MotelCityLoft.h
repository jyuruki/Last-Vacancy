#pragma once
#include "MotelCity.h"

class ACharacter;
FString CityLoftArt(const FMotelCityLot& Lot);
void DrawCityLoft(FCityMesh& Mesh,const FMotelCityLot& Lot);
TArray<FVector> CityLoftLights(const FMotelCityLot& Lot);
const FMotelCityLot* CityLoftAt(const FMotelCity& City,FVector World);
int CityLoftFloor(const FMotelCityLot& Lot,FVector World);
FString CityLoftLabel(const FMotelCityLot& Lot,int Level);
TArray<FVector> CityLoftDoors(const FMotelCityLot& Lot);
TArray<FVector> CityLoftOutline(const FMotelCityLot& Lot);
TArray<FVector> CityLoftEnds(const FMotelCityLot& Lot);
bool CityLoftStairs(const FMotelCity& City,FVector World);
bool CityLoftRoute(const FMotelCity& City,FVector From,FVector& Goal,FVector& Next);
void CityLoftUpperWalls(const FMotelCityLot& Lot,TArray<FCityMesh::FSolid>& Out);
#if !UE_BUILD_SHIPPING
int WalkCityLoft(ACharacter& Pawn,const FMotelCityLot& Lot,FString& Detail);
void CityLoftViews(const FMotelCityLot& Lot,FVector& ExteriorEye,FVector& ExteriorLook,FVector& InteriorEye,FVector& InteriorLook);
#endif

