#include "MotelDepartmentPlan.h"

int CityShopFloor(const FMotelCityLot& Lot,FVector World)
{
    if(Lot.Floors<2)return 0;
    return FMath::Clamp(FMath::FloorToInt32((World.Z-Lot.Center.Z+42.)/DepartmentPlan::Rise),0,Lot.Floors-1);
}

const FMotelCityLot* CityDepartmentAt(const FMotelCity& City,FVector World)
{
    const int Id=City.BlockAt(FVector2D(World));
    if(!City.Blocks.IsValidIndex(Id))return nullptr;
    for(const auto& L:City.Blocks[Id].Lots)if(L.Floors>=2){
        const DepartmentPlan::FPlan Plan(L);
        const auto Q=Plan.Local(World);
        if(FMath::Abs(Q.X)<Plan.W+17 && FMath::Abs(Q.Y)<Plan.D+17 && Q.Z>=-20. && Q.Z<L.Floors*DepartmentPlan::Rise)return &L;
    }
    return nullptr;
}

bool CityDepartmentStairs(const FMotelCity& City,FVector World)
{
    const auto* Lot=CityDepartmentAt(City,World);
    if(!Lot)return false;
    const DepartmentPlan::FPlan Plan(*Lot);
    if(Plan.Stairs(World).Side)return true;
    const auto Q=Plan.Local(World);
    return FMath::Abs(Q.X)>Plan.W-490. && FMath::Abs(Q.Y)<DepartmentPlan::Landing+35.;
}

void CityDepartmentShafts(const FMotelCityLot& Lot,TArray<FBox2D>& Out)
{
    const DepartmentPlan::FPlan Plan(Lot);
    for(int Side:{-1,1})
        Out.Add(Plan.Rect(Side*(Plan.W-478.),-DepartmentPlan::Half,Side*Plan.W,DepartmentPlan::Half));
}

bool CityDepartmentRoute(const FMotelCity& City,FVector From,FVector& Goal,FVector& Next)
{
    using namespace DepartmentPlan;
    const auto* Here=CityDepartmentAt(City,From);
    const auto* There=CityDepartmentAt(City,Goal);
    if(!Here && !There)return false;
    // If the chase crosses two buildings, leave the first one at street level.
    const int Floor=Here?CityShopFloor(*Here,From):0,Target=There?CityShopFloor(*There,Goal):0;
    const auto* Lot=Here && (Floor || FPlan(*Here).Stairs(From).Side)?Here:There;
    if(!Lot)return false;
    const FPlan Plan(*Lot);
    const auto Flight=Here==Lot?Plan.Stairs(From):FPlan::FFlight{};
    const auto Dest=There==Lot?Plan.Stairs(Goal):FPlan::FFlight{};
    const int Want=There==Lot?Target:0;
    if(Flight.Side){
        if(Flight.Side==Dest.Side && Flight.Level==Dest.Level){Next=Goal;return true;}
        const bool Higher=Dest.Side?Dest.Level>=Flight.Level:Want>Flight.Level;
        Next=Plan.End(Flight.Side,Flight.Level,Higher);return true;
    }
    const bool EnterFlight=Dest.Side && (Floor==Dest.Level || Floor==Dest.Level+1);
    const int Destination=Dest.Side?Dest.Level:Want;
    if(!EnterFlight && Floor==Destination)return false;
    const bool Down=EnterFlight?Floor>Dest.Level:Floor>Destination;
    const int K=EnterFlight?Dest.Level:Floor-int(Down);
    int Side=EnterFlight?Dest.Side:0;
    if(!Side){
        // Select by approach and exit distance. Once in the shaft the chosen
        // direction stays fixed until the next landing, even if the player moves.
        auto Cost=[&](int S){
            return FVector::Dist2D(From,Plan.End(S,K,Down))+.22*FVector::Dist2D(Goal,Plan.End(S,K,!Down));
        };
        Side=Cost(1)<=Cost(-1)?1:-1;
    }
    const FVector Approach=Plan.End(Side,K,Down);
    const auto A=Plan.Local(From),B=Plan.Local(Approach);
    if(Here==Lot && FMath::Abs(A.X-B.X)<72. && FMath::Abs(A.Y-B.Y)<122.){
        Next=EnterFlight?Goal:Plan.End(Side,K,!Down);return true;
    }
    Goal=Approach;return false;
}

