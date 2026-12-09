#pragma once
#include "MotelInterior.h"

namespace MotelMarket
{
    enum EMarketFixture : uint8 { TicketMachines=32, Information, Bento, Tea, Florist, Books, Coffee, Groceries, Cooler, Booth, TeaStand, NetworkBoard, Bell, RockGarden, Display, Lockers, NoodleBar, StockWall, DiningTable, ClockTower, Lanterns, RetailCore, RetailPartition };
    const TCHAR* Title(int District);
    const TCHAR* PublicName(const FMotelLayout::FRoom& Room);
    void PlanRetail(const FMotelLayout::FRoom& Room, FMotelInterior& Interior,TArray<FVector>& Anchors);
    void PlanDistrict(const FMotelLayout::FRoom& Room, FMotelInterior& Interior,TArray<FVector>& Anchors);
    void Plan(const FMotelLayout::FRoom& Room, FMotelInterior& Interior, TArray<FVector>& Anchors);
    void PlanPlatform(const FMotelLayout::FRoom& Room, FMotelInterior& Interior);
}


