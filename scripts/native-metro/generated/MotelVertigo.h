#pragma once
#include "MotelLayout.h"

namespace MotelVertigo
{
    void BuildLayout(FMotelLayout& Layout,int Target,FRandomStream& Draw);
    inline bool LiftLobby(const FMotelLayout::FRoom& R){return R.Slot==FIntPoint(0,1);}
    inline int BreachSide(const FMotelLayout::FRoom& R)
    {
        if(R.Slot.Y!=0)return R.Slot.Y>0?3:2;
        return R.Slot.X>0?1:0;
    }
}

