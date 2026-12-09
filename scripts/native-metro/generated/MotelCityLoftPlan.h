#pragma once
#include "MotelCityLoft.h"

namespace CityLoft
{
constexpr double Rise=340.,Half=288.,Lane=222.,Door=212.;
enum class EUpper { TeaRoom, Booths, Library, Listening, Exhibition, Collection };
struct FPlan
{
    const FMotelCityLot& Lot;
    int Mirror,Up;
    FVector X,Y;
    double L,R,D,Rear,Step,Front,Porch,Entry,Side;

    explicit FPlan(const FMotelCityLot& In):Lot(In)
    {
        const uint32 S=uint32(In.Seed);
        Mirror=(S&64)?1:-1;Up=(S&256)?1:-1;
        X=FVector::UpVector.Cross(In.Front)*Mirror;Y=In.Front;
        L=-In.Width*.5+43.;R=In.Width*.5-178.;D=In.Depth*.5-56.;
        Rear=R-FMath::Min(R-L-645.,141.+double((S>>11)%141));
        Step=D*(.04-.3*((S>>6)%3));Step=FMath::Max(Step,-D+455.);
        Front=(S&512)?R-FMath::Min(157.,R-L-732.):R;
        Porch=(S&512)?D-188.:D;
        Entry=L+(Front-L)*(.47+.09*((S>>15)%3));
        Side=(-D+Step)*.5;
    }
    EUpper Upstairs() const
    {
        const uint32 S=uint32(Lot.Seed);
        if(CityDiningTrade(Lot.Kind))return (S&1024)?EUpper::TeaRoom:EUpper::Booths;
        else {
            const FString Trade=CityTradeName(Lot.Kind);
            if(Trade==TEXT("Books") || Trade==TEXT("Manga") || Trade==TEXT("Paper") || Trade==TEXT("Press"))return EUpper::Library;
            else if(Trade==TEXT("Records") || Trade==TEXT("Hi-Fi") || Trade==TEXT("Synth Studio") || Trade==TEXT("Guitars"))return EUpper::Listening;
            else return (S&2048)?EUpper::Exhibition:EUpper::Collection;
        }
    }
    FVector P(double A,double B,double H) const {return Lot.Center+A*X+B*Y+FVector(0,0,H);}
    FVector Local(FVector World) const {const FVector V=World-Lot.Center;return {V.Dot(X),V.Dot(Y),V.Z};}
    double Edge(double B) const {return B<Step?Rear:B>Porch?Front:R;}
    double Axis() const {return L+Lane*.5;}
    FVector End(bool High) const {return P(Axis(),Up*(High?1.:-1.)*(Half+128.),89.+(High?Rise:0.));}
    // Carry the capsule clear of the railing before turning across a landing.
    bool Flight(FVector Q) const {return Q.X<L+Lane && FMath::Abs(Q.Y)<Half+64.;}
};
}

