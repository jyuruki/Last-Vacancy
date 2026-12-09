#include "MotelCityLoftPlan.h"

TArray<FVector> CityLoftOutline(const FMotelCityLot& Lot)
{
    const CityLoft::FPlan P(Lot);
    TArray<FVector> V={P.P(P.L,-P.D,0),P.P(P.Rear,-P.D,0),P.P(P.Rear,P.Step,0),P.P(P.R,P.Step,0)};
    if(P.Porch<P.D){V.Add(P.P(P.R,P.Porch,0));V.Add(P.P(P.Front,P.Porch,0));}
    V.Add(P.P(P.Front,P.D,0));V.Add(P.P(P.L,P.D,0));
    return V;
}

TArray<FVector> CityLoftDoors(const FMotelCityLot& Lot)
{
    const CityLoft::FPlan P(Lot);
    return {P.P(P.Entry,P.D,0),P.P(P.Rear,P.Side,0)};
}

TArray<FVector> CityLoftEnds(const FMotelCityLot& Lot)
{
    const CityLoft::FPlan P(Lot);
    return {P.End(false),P.End(true)};
}

TArray<FVector> CityLoftLights(const FMotelCityLot& Lot)
{
    const CityLoft::FPlan P(Lot);
    TArray<FVector> Lights;
    for(double H:{255.,595.}){
        Lights.Add(P.P((P.L+CityLoft::Lane+P.Rear)*.5,-P.D*.47,H));
        Lights.Add(P.P((P.L+CityLoft::Lane+P.Front)*.5,P.D*.47,H));
    }
    return Lights;
}

FString CityLoftLabel(const FMotelCityLot& Lot,int Level)
{
    using namespace CityLoft;
    if(!Level)return Lot.Name;
    const TCHAR* Room=TEXT("Collection");
    switch(FPlan(Lot).Upstairs()){
    case EUpper::TeaRoom:Room=TEXT("Tatami room");break;
    case EUpper::Booths:Room=TEXT("Dining lounge");break;
    case EUpper::Library:Room=TEXT("Reading room");break;
    case EUpper::Listening:Room=TEXT("Listening bar");break;
    case EUpper::Exhibition:Room=TEXT("Showroom");break;
    default:break;
    }
    return FString::Printf(TEXT("%s / %s"),*Lot.Name,Room);
}

const FMotelCityLot* CityLoftAt(const FMotelCity& City,FVector World)
{
    const int Id=City.BlockAt(FVector2D(World));
    if(!City.Blocks.IsValidIndex(Id))return nullptr;
    for(const auto& L:City.Blocks[Id].Lots)if(L.Loft){
        const CityLoft::FPlan P(L);
        const auto Q=P.Local(World);
        if(Q.Z>=-20. && Q.Z<2.*CityLoft::Rise && FMath::Abs(Q.Y)<P.D+10. &&
           Q.X>P.L-10. && Q.X<P.Edge(Q.Y)+10.)return &L;
    }
    return nullptr;
}

int CityLoftFloor(const FMotelCityLot& Lot,FVector World)
{
    const CityLoft::FPlan P(Lot);
    const auto Q=P.Local(World);
    return P.Flight(Q)?P.Up*Q.Y>=0.:Q.Z>=CityLoft::Rise-35.;
}

bool CityLoftStairs(const FMotelCity& City,FVector World)
{
    const auto* L=CityLoftAt(City,World);
    if(!L)return false;
    const CityLoft::FPlan P(*L);
    const auto Q=P.Local(World);
    return Q.X<P.L+CityLoft::Lane+32. && FMath::Abs(Q.Y)<CityLoft::Half+164.;
}

// Use the same local collision boxes as the playable mesh. This keeps the upper
// field accurate even on diagonal lanes, at recessed corners and around seating.
void CityLoftUpperWalls(const FMotelCityLot& Lot,TArray<FCityMesh::FSolid>& Out)
{
    FMotelCityLot Local=Lot;
    Local.Front=FVector::ForwardVector;
    FCityMesh Shapes;Shapes.CollisionOnly=true;
    DrawCityLoft(Shapes,Local);
    const FRotator Turn=Lot.Front.Rotation();
    for(auto Box:Shapes.Solids){
        const double H=Box.Center.Z-Lot.Center.Z-CityLoft::Rise;
        if(H+Box.Size.Z*.5<=32. || H-Box.Size.Z*.5>=178.)continue;
        Box.Center=Lot.Center+Turn.RotateVector(Box.Center-Lot.Center);
        Box.Yaw+=Turn.Yaw;
        Out.Add(Box);
    }
    const CityLoft::FPlan P(Lot);
    Out.Add({P.P(P.Axis(),0,CityLoft::Rise),{2.*CityLoft::Half,CityLoft::Lane,1.},float(Turn.Yaw)});
}

bool CityLoftRoute(const FMotelCity& City,FVector From,FVector& Goal,FVector& Next)
{
    using namespace CityLoft;
    const auto* Here=CityLoftAt(City,From);
    const auto* There=CityLoftAt(City,Goal);
    const auto* L=There;
    if(Here){
        const FPlan Start(*Here);
        if(CityLoftFloor(*Here,From) || Start.Flight(Start.Local(From)))L=Here;
    }
    if(!L)return false;
    const FPlan P(*L);
    const auto A=P.Local(From),B=P.Local(Goal);
    const bool Above=Here==L && CityLoftFloor(*L,From);
    const bool Want=There==L && CityLoftFloor(*L,Goal);
    const bool DestFlight=There==L && P.Flight(B);
    if(Here==L && P.Flight(A)){
        Next=DestFlight?Goal:P.End(Want);
        return true;
    }
    if(!DestFlight && Above==Want)return false;
    const FVector Landing=P.End(Above);
    if(Here==L && FMath::Abs(A.X-P.Axis())<65. && FMath::Abs(A.Y-P.Local(Landing).Y)<118.){
        Next=DestFlight?Goal:P.End(!Above);
        return true;
    }
    Goal=Landing;
    return false;
}

