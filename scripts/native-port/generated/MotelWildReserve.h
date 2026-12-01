#pragma once
#include "MotelLayout.h"

namespace Timberline
{
    enum class EPeakShape : uint8 { Horn, WhaleBack, Arete, Table };
    struct FWildPeak
    {
        FIntPoint Slot;
        FVector Crown;
        FVector2D Axis;
        double Rise=0.,Radius=0.,Length=0.;
        EPeakShape Shape=EPeakShape::Horn;
    };
    struct FWildReserve
    {
        int32 Seed=0;
        bool AlpineOnly=false;
        double Spacing=0.,Base=0.,ForestCeiling=0.,Phase=0.;
        int Start=0;
        TArray<FIntPoint> Sites;
        TArray<FWildPeak> Peaks;
        // Shared passes are indexed on the half-parcel grid. XY stores climb
        // grade, and Z is the height of the trail through the saddle.
        TMap<FIntPoint,FVector> Saddles;
        FVector2D RainDirection;
    };
    const FWildReserve& Wildland(int32 Seed);
    FVector WildGround(int32 Seed,FVector P);
    FMotelLayout MakeWildLayout(int32 Seed);
}
