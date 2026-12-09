#pragma once
#include "MotelCity.h"

void DrawCityCountry(FCityMesh& M,const FMotelCity& City,int Index);
bool CityCountryView(const FMotelCityBlock& Block,FVector& Eye,FVector& Look);
void DrawMountainCell(FCityMesh& M,const FMotelCity& City,int I,int J,bool Blossom,int Seed);
void DrawCountryRim(FCityMesh& M,const FMotelCityBlock& Block,int Side);

