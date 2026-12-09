#pragma once
#include "MotelLayout.h"
#include "MotelWildReserve.h"

namespace Timberline
{
    constexpr double Parcel=2580.;
    constexpr double Shore=1160.;
    constexpr int Landforms=12,Patterns=9;
    enum EForm {Falls,SpruceGrove,HighMeadow,GraniteTor,AspenGlade,CreekBend,FireLookout,FernHollow,OldCampsite,TalusGarden,TrailWorks,Moraine};
    enum EFeature:uint8 {Outcrop,Firs,Aspens,Snag,Camp,Lookout,BridgeLog,Wildflowers,Cairn};
    double Bed(double X,double Y);
    inline FVector Ground(FVector P){P.Z=Bed(P.X,P.Y);return P;}
    double MountainHeightAt(double X,double Y);
    inline FVector MountainGround(FVector P){P.Z=MountainHeightAt(P.X,P.Y);return P;}
    FVector AlpineGround(int32 Seed,FVector P);
    FVector SummitPoint(int32 Seed,double T);
    FVector SpurPoint(int32 Seed,double T);
    double SnowTrailDistance(int32 Seed,FVector P);
    FLinearColor SnowSurfaceColor(int32 Seed,FVector P,FVector Normal);
    bool RouteOnSnow(int32 Seed,FVector From,FVector To,TArray<FVector>& Path);
    inline bool IsSummit(const FMotelLayout::FRoom& R){return FMotelLayout::IsSummitSeed(R.SnowSeed) && R.Slot==FIntPoint(0,4);}
    inline FVector GroundAt(const FMotelLayout::FRoom& R,FVector P){return FMotelLayout::IsWildNatureSeed(R.SnowSeed)?WildGround(R.SnowSeed,P):R.SnowSeed?AlpineGround(R.SnowSeed,P):R.MountainTerrain?MountainGround(P):Ground(P);}
    inline bool IsRidge(const FMotelLayout::FRoom& R){return R.MountainTerrain && !FMotelLayout::IsWildNatureSeed(R.SnowSeed) && R.Slot==FIntPoint(0,3);}
    FVector RidgePoint(bool Upper,double T);
    double RidgeTrailDistance(FVector P);
    bool ExposedGranite(FVector P);
    bool RidgeFooting(FVector P);
    inline int Form(const FMotelLayout::FRoom& R){return R.District%Landforms;}
    const TCHAR* Name(int Form);
    void AddMountainSites(TArray<FIntPoint>& Sites,FRandomStream& Draw,bool Procedural);
    int ChooseStartingTrail(const TArray<FMotelLayout::FRoom>& Rooms,int32 Seed);
    FVector Kiosk(const FMotelLayout::FRoom& R);
    FVector Forward(const FMotelLayout::FRoom& R);
    double TrailDistance(const FMotelLayout::FRoom& R,FVector P);
}
