#pragma once
#include "MotelLayout.h"

namespace MotelAtlas
{
    enum ETheme { Hotel, Tower, Rail };
    inline int Theme(const FMotelLayout::FRoom& R){return R.Module-FMotelLayout::ImpossibleHotel;}
    inline bool IsRoom(const FMotelLayout::FRoom& R){return R.Module>=FMotelLayout::ImpossibleHotel;}
    constexpr int Common=19;
    const TCHAR* RoomTitle(int Theme,int Design);
    FString StationName(int Zone);
    FString StationName(const FMotelLayout::FRoom& Room);
    FString Address(const FMotelLayout::FRoom& R);
    FName Weapon(int Theme);
    const TCHAR* Boss(int Theme);
    const TCHAR* Secret(int Theme);
    int Fixture(int Theme,int Design);
}

