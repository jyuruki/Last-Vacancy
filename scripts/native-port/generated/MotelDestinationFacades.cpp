#include "MotelRoom.h"
#include "MotelDestination.h"

void AMotelRoom::BuildDestinationFacades(int Index)
{
    using F=EFinish;using namespace MotelDestination;
    const auto& R=Layout.Rooms[Index];const auto& P=Interiors[Index];
    const bool Port=R.Module==FMotelLayout::FerryWing;
    const auto& DesignSpec=Design(Port,R.District);
    const bool Outdoor=Outside(DesignSpec.Building);
    const bool Observatory=!Port && DesignSpec.Hero==EProp::Telescope;
    const bool Works=DesignSpec.Building==EBuilding::Loft || DesignSpec.Building==EBuilding::Shed || Port;
    enum class EFront { Standard, Marquee, Trellis, Workshop, Market, Instruments, Mooring };
    const auto Front=[&](){
        using H=EProp;switch(DesignSpec.Hero){
            case H::Organ:case H::Bandstand:case H::FilmScreen:case H::Piano:case H::Jukebox:case H::Bowling:return EFront::Marquee;
            case H::Flowers:case H::Palm:case H::Hedge:case H::Fountain:case H::Campfire:return EFront::Trellis;
            case H::Press:case H::Loom:case H::Gantry:case H::Turbine:case H::Dynamo:case H::Lift:case H::Sawmill:return EFront::Workshop;
            case H::Safe:case H::FishStall:case H::TicketKiosk:case H::Postboxes:case H::Produce:case H::TravelCases:case H::IceCream:return EFront::Market;
            case H::Orrery:case H::Microscope:case H::Capsule:case H::Dish:case H::Compass:case H::Radio:return EFront::Instruments;
            case H::RowBoat:case H::Tender:case H::Buoy:case H::Capstan:case H::Liferaft:case H::Winch:case H::FerryBell:return EFront::Mooring;
            default:return EFront::Standard;
        }
    }();
    const FVector Z=FVector::UpVector;const FVector2D RC(R.Center);
    int Part=0;
    for(const auto& M:P.Masses)
    {
        FBox2D Bounds(ForceInit);for(const auto V:M.Footprint)Bounds+=V;
        const double H=Outdoor?(M.Island && Observatory?335.:R.Height+45.+(Part%3)*47.):R.Height;
        const F Wall=Observatory?F::Cream:Front==EFront::Marquee?F::Maroon:Front==EFront::Trellis?F::Jade:
            Front==EFront::Workshop?(Port?F::Petrol:F::Dust):Front==EFront::Mooring?F::Petrol:
            Front==EFront::Market?(Port?F::Rust:F::Tobacco):Front==EFront::Instruments?F::Steel:
            Works?F::Steel:(Part%2?F::Dust:F::Plaster);
        const F Trim=Observatory?F::Brass:Works?F::Petrol:F::Walnut;
        for(int I=0;I<M.Footprint.Num();++I)
        {
            const FVector A(M.Footprint[I],0),B(M.Footprint[(I+1)%M.Footprint.Num()],0);
            const FVector D=(B-A).GetSafeNormal2D(),Face(D.Y,-D.X,0),Mid=(A+B)*.5;
            const auto Local=FVector2D(Mid)-RC;
            if(FMath::Abs(Local.X)>R.Half.X-2. || FMath::Abs(Local.Y)>R.Half.Y-2.)continue;
            const FRotator Yaw=D.Rotation();const double Length=FVector::Dist2D(A,B);
            const auto Strip=[&](F Finish,double From,double To,double L,double Depth,double H0,double H1,bool Solid=false)
            {
                Box(Finish,Mid+D*L+Face*((From+To)*.5)+Z*((H0+H1)*.5),{Depth,To-From,H1-H0},Yaw,Solid);
            };
            // The route solver follows the polygon boundary. Keep the physical face thin
            // so the square end of an acute sawtooth cannot intrude into its neighbor lane.
            Strip(Wall,-2.,0.,0.,Length+.4,0.,H,true);
            Strip(Trim,-8.,1.,0.,Length+1.,2.,30.);
            Strip(Works?F::Rust:F::Tobacco,-3.,3.,0.,Length+1.,H-20.,H-10.);
            Strip(Trim,-15.,4.,0.,Length+2.,H-9.,H);
            const int Bays=FMath::Max(1,FMath::FloorToInt(Length/(Works?163.:175.)));
            for(int K=0;K<Bays;++K)
            {
                const double Bay=Length/Bays,U=Bay*(K+.5)-Length*.5;
                if(Bay<68.)continue;
                if(Observatory && M.Island){
                    Strip(F::Petrol,-1.,2.,U,Bay*.68,86.,178.);
                    Strip(F::Brass,2.1,3.1,U,Bay*.68,170.,174.);
                    for(int J=-1;J<=1;++J)Strip(F::Brass,2.1,3.1,U+J*Bay*.18,2.2,163.-7.*(J==0),170.);
                    if(K==Bays/2 && (I==0 || I==M.Footprint.Num()/2))
                        BuildStarChart(Mid+D*U+Face*3.2+Z*128.,D,Face,Bay*.63,I==0);
                }else if(Front==EFront::Marquee){
                    Strip(F::DarkWood,-2.,2.,U,Bay*.78,81.,211.);
                    Strip(F::Walnut,2.1,4.,U,Bay*.65,89.,202.);
                    for(int X:{-1,1})Strip(F::Brass,4.1,6.,U+X*Bay*.27,3,100.,193.);
                    Strip(F::Maroon,-1.,16.,U,Bay*.95,211.,228.);
                    for(int V=-1;V<=1;++V)Shape(Ball,F::Bulb,Mid+D*(U+V*Bay*.28)+Face*16.+Z*219.,{5.,5.,5.});
                }else if(Front==EFront::Trellis){
                    Strip(F::Petrol,-1.,2.,U,Bay*.77,51.,190.);
                    const int Rungs=5;
                    for(int V=0;V<Rungs;++V){
                        Strip(F::Oak,2.1,4.2,U-Bay*.33+V*Bay*.165,3.,55.,185.);
                        Strip(F::Tobacco,4.3,6.0,U,Bay*.71,62.+V*28.,66.+V*28.);
                    }
                    Strip(F::Walnut,1.,10.,U,Bay*.82,43.,53.);
                }else if(Front==EFront::Instruments || Front==EFront::Mooring){
                    const auto Facing=FRotationMatrix::MakeFromZ(Face).Rotator();
                    const double Dia=FMath::Min(80.,Bay*.52);
                    Shape(Round,Front==EFront::Mooring?F::Brass:F::Steel,Mid+D*U+Face*4.+Z*154.,{Dia,Dia,5},Facing);
                    Shape(Round,F::BlueGlass,Mid+D*U+Face*7.1+Z*154.,{Dia*.79,Dia*.79,2},Facing);
                    for(int Bolt=0;Bolt<6;++Bolt){
                        const double T=PI*Bolt/3.;const auto Site=Mid+D*(U+Dia*.45*FMath::Cos(T))+Face*8.+Z*(154.+Dia*.45*FMath::Sin(T));
                        Shape(Round,F::Brass,Site,{3.2,3.2,2.},Facing);
                    }
                    for(int Y:{-1,1})Strip(Trim,-1.,3.,U+Y*Bay*.43,4.,45.,H-35.);
                }else if(Front==EFront::Market){
                    Strip(F::Coal,-2.,2.,U,Bay*.76,88.,195.);
                    Strip(F::Oak,2.,10.,U,Bay*.81,86.,94.);
                    for(int Stripe=0;Stripe<5;++Stripe)Strip(Stripe%2?F::Cream:Trim,-.5,18.,U+Bay*.165*(Stripe-2),Bay*.163,197.,213.);
                    Strip(F::Steel,2.1,4.,U,Bay*.76,139.,143.);
                }else if(Front==EFront::Workshop || Works){
                    Strip(F::Coal,-1.,2.,U,Bay*.70,137.,208.);
                    for(int J=0;J<4;++J)Strip(Trim,2.,4.,U,Bay*.72,143.+J*17.,149.+J*17.);
                    Strip(F::Steel,-1.,4.,U-Bay*.43,8.,31.,H-15.);
                }else{
                    Strip(F::Walnut,-1.,2.,U,Bay*.78,113.,207.);
                    Strip(F::BlueGlass,2.,3.,U,Bay*.72,120.,201.);
                    Strip(F::Cream,3.,4.,U,4.,118.,202.);
                    Strip(F::Cream,3.,5.,U,Bay*.80,111.,118.);
                }
            }
        }
        if(Outdoor && M.Island){
            const FVector2D Span=Bounds.GetSize();
            // A metal observation dome over the instrument house reads above the deck at either end.
            if(Observatory){
                const FVector C(Bounds.GetCenter(),H-4.);
                Shape(Round,F::Petrol,C,{Span.X*.98,Span.Y*.98,12.});
                Shape(Ball,F::Steel,C-Z*4.,{Span.X*.94,Span.Y*.94,Span.Y*.63});
                const double Rise=Span.Y*.315;
                for(int I=0;I<12;++I){
                    const double A=PI*I/12.,B=PI*(I+1)/12.;
                    Pipe(F::Brass,C+FVector(Span.X*.475*FMath::Cos(A),0,Rise*FMath::Sin(A)),
                        C+FVector(Span.X*.475*FMath::Cos(B),0,Rise*FMath::Sin(B)),5.);}
            }else{
                Shape(Round,Trim,FVector(Bounds.GetCenter(),H-5.),{Span.X*.89,Span.Y*.89,12.});
            }
        }
        ++Part;
    }
}

