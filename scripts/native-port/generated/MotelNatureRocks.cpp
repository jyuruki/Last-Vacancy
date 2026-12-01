#include "MotelRoom.h"
void FMotelInterior::IncludeNatureRocks(const TArray<FBox2D>& Rocks)
{
    if(SnowRouteSeed)return;
    for(const auto& Rock:Rocks){
        const FVector2D Lo=Rock.Min.ComponentMax(Lower),Hi=Rock.Max.ComponentMin(Upper);
        if(Hi.X>Lo.X && Hi.Y>Lo.Y)Obstacles.Emplace(Lo,Hi);
    }
    TArray<FVector> Anchors=MoveTemp(Nodes);
    BakeRoutes(Anchors);
}

