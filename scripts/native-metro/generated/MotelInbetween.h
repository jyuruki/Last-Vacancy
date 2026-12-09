#pragma once

#include "MotelLayout.h"

namespace MotelInbetween
{
    enum class EChamber : uint8 { VanishingHall, Stairwell, Orrery, Ballroom, Stacks, CheckIn };
    EChamber Chamber(int District);
    void BuildLayout(FMotelLayout& Layout, int Target, FRandomStream& Draw);

    // World-space passage plane. Center is at the carpet. Crossing either face folds into the paired plane.
    struct FThreshold { FVector Center, Normal, Right; };
    bool FoldPair(const FMotelLayout& Layout, int Room, FThreshold (&Out)[2]);

    struct FChamberFrame
    {
        FVector Origin, Along, Across;
        double Length, Width;
        explicit FChamberFrame(const FMotelLayout::FRoom& Room);
        FVector At(double X,double Y,double Z=0.) const { return Origin+Along*X+Across*Y+FVector(0,0,Z); }
        FVector Relative(double X,double Y,double Z=0.) const { return At(X*Length,Y*Width,Z)-Origin; }
    };
}

