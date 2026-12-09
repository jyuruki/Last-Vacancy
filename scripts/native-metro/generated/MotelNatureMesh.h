#pragma once
#include "CoreMinimal.h"

namespace Timberline
{
    struct FMesh
    {
        bool MountainTerrain=false;
        TArray<FVector> V,N;
        TArray<FVector2D> UV;
        TArray<int32> T;
        TArray<FLinearColor> C;
        void Tri(FVector A,FVector B,FVector D,FLinearColor Color);
        void Tri(FVector A,FVector B,FVector D,FLinearColor CA,FLinearColor CB,FLinearColor CD,FVector Normal);
        void Rod(FVector A,FVector B,double R,double End,FLinearColor Color,int Sides=7);
        FBox Boulder(FRandomStream& Seed,FVector Center,FVector Extent,FLinearColor Color);
        void Pine(FRandomStream& Seed,FVector Foot,double Height,bool Distant=false);
        void Aspen(FRandomStream& Seed,FVector Foot,double Height);
        void Flowers(FRandomStream& Seed,FVector Foot,double Radius,bool Fern);
    };
    void AppendAlpineRanges(FMesh& Scenery,int32 Seed);
    inline FLinearColor Tint(uint8 R,uint8 G,uint8 B){return FLinearColor(FColor(R,G,B));}
    inline double Noise(double X,double Y){return FMath::PerlinNoise2D(FVector2D(X,Y));}
}
