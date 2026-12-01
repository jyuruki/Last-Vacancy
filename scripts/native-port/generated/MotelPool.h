#pragma once
#include "MotelLayout.h"

// Rendering, collision and pursuit share these authored terrace coordinates.
struct FMotelPool
{
    static constexpr double West=167,East=640,South=205,North=472;
    static constexpr double StairsY=324,StairRun=32,Bottom=-53;
    static constexpr int Treads=4;
    static constexpr double LastRiser=West+Treads*StairRun;
    static constexpr double LaneY=(StairsY+North)*.5;
    FVector Origin,Scale;
    explicit FMotelPool(const FMotelLayout::FRoom& R):Origin(R.Center),Scale(R.Half.X/770.,R.Half.Y/540.,1.){}
    FVector At(double X,double Y,double Z=0.) const {return Origin+Scale*FVector(X,Y,Z);}
    FVector Local(FVector P) const{return (P-Origin)/Scale;}
    FBox2D Bounds() const {return FBox2D(FVector2D(At(West,South)),FVector2D(At(East,North)));}
    static double WalkingSurface(FVector2D P)
    {
        if(P.X<West || P.X>=East || P.Y<South || P.Y>=North)return 0.;
        if(P.Y>=StairsY && P.X<LastRiser)return TreadHeight(FMath::FloorToInt((P.X-West)/StairRun));
        return Bottom;
    }
    static double TreadHeight(int Index){return Bottom*(Index+1)/(Treads+1);}
};
