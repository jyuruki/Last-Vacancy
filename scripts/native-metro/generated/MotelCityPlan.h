#pragma once
#include "MotelCity.h"
void PlanCityStreets(FMotelCity& City,int Seed,const TArray<FBox2D>& Reserved);
const TCHAR* CityDistrictName(ECityDistrict District);
void DrawCityLane(FCityMesh& M,const FMotelCity& City,int Index);

