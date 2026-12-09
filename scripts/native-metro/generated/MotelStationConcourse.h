#pragma once
#include "MotelLayout.h"

namespace MotelTerminal
{
    void BuildLayout(FMotelLayout& Layout,int Target,FRandomStream& Draw);
    void BuildInterchange(FMotelLayout& Layout,int Target,FRandomStream& Draw);
    void BuildRailNetwork(FMotelLayout& Layout,int Target,FRandomStream& Draw);
    void BuildMetro(FMotelLayout& Layout,int Target,FRandomStream& Draw);
#if !UE_BUILD_SHIPPING
    bool CheckMetroPlan(int32 Seed);
#endif
}

