#include "MotelRoom.h"
#include "MotelRailService.h"

void AMotelRoom::FinishTransferPassage(const FMotelLayout::FPassage& E)
{
    using F=EFinish;
    const auto& Stop=Layout.Rooms[E.B];
    const F LineFinish[]={F::Teal,F::Rust,F::Maroon,F::BlueGlass,F::Brass};
    const auto Line=LineFinish[FMath::Clamp(int(Stop.RailLine),0,4)];
    const FVector Up=FVector::UpVector,N=FMotelLayout::Normal(E.SideA),T=FMotelLayout::Tangent(E.SideA);
    const double W=E.HalfWidth,Height=352.;
    for(int K=1;K<E.Path.Num();++K){
        const auto A=E.Path[K-1],B=E.Path[K],D=B-A,Mid=(A+B)*.5;
        if(D.Size2D()<1.)continue;
        const auto Tilt=D.Rotation();
        Box(F::Steel,Mid+Up*(Height+11.),{D.Size()+10.,2*W+28.,22.},Tilt,true);
        // Upright tile bays overlap under the sloping trim. End faces meet the
        // level landings exactly; the side of the opposite flight cannot open into a pit.
        const int Bays=FMath::Max(1,FMath::CeilToInt(D.Size2D()/244.));
        const double BayLength=D.Size2D()/Bays,BayRise=FMath::Abs(D.Z)/Bays;
        for(int J=0;J<Bays;++J){
            const auto Joint=A+D*(double(J)/Bays),Tile=Joint+D*(.5/Bays);
            for(int Side:{-1,1}){
                const auto Rim=T*(W+9.)*Side;
                Box(F::Tile,Tile+Rim+Up*(Height*.5),{BayLength+1.,18.,Height+BayRise+38.},N.Rotation(),true);
                Box(F::Dust,Joint+Rim-T*(Side*9.4)+Up*(Height*.52),{1.5,1.3,Height*.9},N.Rotation());
            }
            if(J%2==0 || Bays==1){
                Box(F::Steel,Tile+Up*(Height-5.),{78.,W*.80,9.},Tilt);
                Box(F::Bulb,Tile+Up*(Height-11.),{66.,W*.76,3.},Tilt);
                Lamp(Tile+Up*(Height-86.),{244,237,217},105.f,820.f);
            }
        }
        for(int Side:{-1,1}){
            const auto Wall=T*(W-2.)*Side;
            Box(F::Petrol,Mid+Wall+Up*39.,{D.Size()+3.,5.,78.},Tilt);
            Box(Line,Mid+Wall+Up*126.,{D.Size()+3.,5.,13.},Tilt);
            Pipe(F::Steel,A+Wall-T*(Side*9.)+Up*83.,B+Wall-T*(Side*9.)+Up*83.,5.);
            Box(F::Bulb,Mid+Wall+Up*34.,{D.Size()+2.,3.,3.},Tilt);
        }
        if(D.Size2D()>825.){
            for(int J=0;J<FMath::Max(1,FMath::FloorToInt(D.Size2D()/990.));++J){
                const double F=(J+.5)/FMath::Max(1,FMath::FloorToInt(D.Size2D()/990.));
                const int Hand=J%2?1:-1;
                const auto Face=T*(-Hand),Panel=A+D*F+T*(W-6.)*Hand+Up*205.;
                const TCHAR* Prints[]={TEXT("/Game/Motel/Atlas/T_KasumiRail"),TEXT("/Game/Motel/Atlas/T_UjiTea"),TEXT("/Game/Motel/Atlas/T_Ekiben")};
                FerryPrint(Prints[(J+Stop.RailLine)%3],Panel,Face,158.,98.,true,.94f);
            }
        }
    }
}


