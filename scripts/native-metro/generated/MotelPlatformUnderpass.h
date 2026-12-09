#pragma once

#include "MotelRailService.h"

namespace MotelUnderpass
{
    // A cross-passage sits below the track bed. The axial stair wells meet its near wall.
    constexpr double WellHalf=236.,Top=-515.,Bottom=435.,Depth=472.,GalleryEnd=815.;
    constexpr double GalleryAxis=(Bottom+GalleryEnd)*.5;

    inline double WellCenter(const FMotelLayout::FRoom& R,int Side)
    {
        const double Edge=MotelRail::ShuttleEdge(R,Side);
        return (Edge+Side*MotelRail::AcrossHalf(R))*.5;
    }
}

