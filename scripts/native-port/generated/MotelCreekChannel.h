#pragma once
#include "MotelNature.h"
#include "MotelNatureMesh.h"

namespace Timberline
{
    struct FCreekChannel
    {
        FCreekChannel(const FMotelLayout::FRoom& Site,TFunctionRef<double(FVector)> DryGround);
        FVector Position(double Along,double Cross=0.) const;
        float BankTint(FVector P) const;
        double Bed(FVector P,double DryHeight) const;
        void BuildWater(FMesh& Stream,FMesh& Pebbles,FRandomStream& Draw,TFunctionRef<double(FVector)> Terrain) const;
    private:
        double Surface(double Along) const;
        double Meander(double Along) const;
        double ChannelWidth(double Along) const;
        FVector Origin,Axis,Across;
        double Bend=137.,Wavelength=411.,Phase=0.,Width=138.,Offset=202.;
        static constexpr int Segments=40;
        static constexpr double Length=2000.;
        double Levels[Segments+1];
    };
}
