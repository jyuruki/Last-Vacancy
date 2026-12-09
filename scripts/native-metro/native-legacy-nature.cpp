#include "MotelNature.h"
#include "MotelInterior.h"
namespace {[[noreturn]]void Legacy(){fprintf(stderr,"Legacy pre-sized Nature branch unavailable; choose a current map seed\n");std::exit(2);}}
namespace Timberline{
 double MountainHeightAt(double,double){Legacy();}FVector AlpineGround(int32,FVector){Legacy();}FVector SummitPoint(int32,double){Legacy();}FVector SpurPoint(int32,double){Legacy();}double SnowTrailDistance(int32,FVector){Legacy();}FLinearColor SnowSurfaceColor(int32,FVector,FVector){Legacy();}bool RouteOnSnow(int32,FVector,FVector,TArray<FVector>&){Legacy();}FVector RidgePoint(bool,double){Legacy();}double RidgeTrailDistance(FVector){Legacy();}bool ExposedGranite(FVector){Legacy();}bool RidgeFooting(FVector){Legacy();}
}
FMotelInterior FMotelInterior::MountainTraverse(const FMotelLayout&,int){Legacy();}
