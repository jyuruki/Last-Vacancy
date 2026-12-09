#pragma once
#include "MotelCityDepartment.h"

namespace DepartmentPlan
{
constexpr double Rise=340.,Run=680.,Half=Run*.5,Landing=Half+139.;
struct FPlan
{
    const FMotelCityLot& Lot;
    FVector X,Y;
    double W,D;
    explicit FPlan(const FMotelCityLot& In):Lot(In),X(FVector::UpVector.Cross(In.Front)),Y(In.Front),
        W(In.Width*.5-72.),D(In.Depth*.5-114.){}
    FVector P(double A,double B,double H) const {return Lot.Center+A*X+B*Y+FVector(0,0,H);}
    FVector Local(FVector World) const {
        const auto V=World-Lot.Center;
        return {V.Dot(X),V.Dot(Y),V.Z};
    }
    FBox2D Rect(double A,double B,double U,double V) const {
        FBox2D Box(ForceInit);Box+=FVector2D(P(A,B,0));Box+=FVector2D(P(U,V,0));return Box;
    }
    struct FFixture {double A,T,HX,HY;int Form;};
    TArray<FFixture> Fixtures(int Level) const;
    int Layout(int Level) const {return int(((uint32(Lot.Seed)>>7)+Level*5u)%6u);}
    int Facade() const {return int((uint32(Lot.Seed)>>13)%4u);}
    // A pair of mirrored stair cores creates two independent vertical routes.
    // Each lane alternates by floor. Both flights meet on a broad cross aisle.
    double Lane(int Side,int Flight) const {return Side*(W-((Flight&1)?354.:134.));}
    int Entry(int Side,int Flight) const {return (Flight&1)?-Side:Side;}
    FVector End(int Side,int Flight,bool High) const {
        return P(Lane(Side,Flight),Entry(Side,Flight)*(High?-Landing:Landing),
                 Rise*(Flight+int(High))+89.);
    }
    struct FFlight {int Side=0,Level=INDEX_NONE;};
    FFlight Stairs(FVector World) const {
        const FVector Q=Local(World);
        if(FMath::Abs(Q.Y)>Half+53.)return {};
        const int Side=Q.X<0?-1:1;
        for(int K=0;K<Lot.Floors-1;++K){
            if(FMath::Abs(Q.X-Lane(Side,K))>109.)continue;
            const double T=FMath::Clamp((Half-Q.Y*Entry(Side,K))/Run,0.,1.);
            if(FMath::Abs(Q.Z-89.-Rise*(K+T))<185.)return {Side,K};
        }
        return {};
    }
};
}

