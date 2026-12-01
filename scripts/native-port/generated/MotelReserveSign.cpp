#include "MotelRoom.h"
#include "MotelNature.h"

void AMotelRoom::BuildReserveSign(int Index)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[Index];
    const FVector D=Timberline::Forward(R),T(-D.Y,D.X,0.);
    const FVector Site=Timberline::GroundAt(R,Timberline::Kiosk(R)+T*237.);
    const auto Yaw=D.Rotation();
    // All measurements are relative to the planted post center. Step each
    // shoe down to the local terrain; the cabinet and shallow roof stay level.
    const auto P=[&](double U,double V,double H){return Site+T*U+D*V+FVector(0,0,H)-BuildingAt;};
    const auto B=[&](F Mat,double U,double V,double Z,double X,double Y,double H){
        Box(Mat,P(U,V,Z),{Y,X,H},Yaw);
    };
    for(int Side:{-1,1}){
        const double X=76.*Side;
        const double Base=TrailSurface(Timberline::GroundAt(R,Site+T*X)).Z-Site.Z;
        B(F::Steel,X,-4.,Base+8.,13.5,15.,22.);
        B(F::Walnut,X,-4.,(Base+14.+204.)*.5,11.5,12.,204.-Base-14.);
        for(double Z:{Base+12.,92.,166.}){
            Shape(Round,F::Steel,P(X,2.7,Z),{3.2,3.2,1.8},FRotationMatrix::MakeFromZ(D).Rotator());
        }
        Pipe(F::Oak,P(X,-1.,179.),P(X,11.,200.),5.);
        B(F::Oak,X,0,199.,10.,29.,6.);
    }
    B(F::DarkWood,0,-2.,131.,156.,10.,109.);
    B(F::Jade,0,3.5,131.,151.,2.3,103.);
    for(int S:{-1,1}){
        B(F::Oak,73.2*S,5.3,131.,3.7,4.,100.);
        B(F::Oak,0,5.3,131.+49.6*S,148.,4.,3.5);
    }
    FerryPrint(TEXT("/Game/Motel/Nature/ReserveTrailhead.ReserveTrailhead"),P(0,5.5,131.),D,143.,143./1.5,false,.88f);
    B(F::DarkWood,0,0.,201.,168.,27.,5.);
    Box(F::Petrol,P(0.,0.,205.),{31.8,170.,3.6},FRotator(-7.,Yaw.Yaw,0.));
    B(F::Steel,0,15.,202.8,170.,2.,4.);
}
