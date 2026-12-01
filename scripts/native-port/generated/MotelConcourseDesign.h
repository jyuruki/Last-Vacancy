#pragma once
#include "CoreMinimal.h"

// These fixtures belong to the district-wide landscape plan. Their footprints
// are reserved before rendering the benches, trees and other small components.
enum class EMallFurnishing : uint8
{
    SunFountain=200, FountainBench, PalmBench, ArrivalClock, TicketOffice,
    ProduceStall, FlowerStall, TerraceTable, ShadePergola, DiningShade, PatioPlanter, GardenBorder
};
