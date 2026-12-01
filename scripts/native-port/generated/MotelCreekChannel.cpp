#include "MotelCreekChannel.h"

namespace Timberline
{
    FCreekChannel::FCreekChannel(const FMotelLayout::FRoom& Site,TFunctionRef<double(FVector)> DryGround)
        : Origin(Site.Center),Axis(Forward(Site)),Across(-Axis.Y,Axis.X,0.)
    {
        if(FMotelLayout::IsWildNatureSeed(Site.SnowSeed)){
            FRandomStream S(uint32(Site.DistrictSeed)^0x51f23ab1u);
            Phase=S.FRandRange(-PI,PI);Bend=S.FRandRange(68.,192.);
            Wavelength=S.FRandRange(310.,580.);Width=S.FRandRange(127.,171.);
            Offset=S.FRandRange(-255.,255.);
        }
        for(int I=0;I<=Segments;++I){
            const double Along=Length*(double(I)/Segments-.5);
            Levels[I]=(DryGround(Position(Along-60.))+2.*DryGround(Position(Along))+DryGround(Position(Along+60.)))*.25-12.;
        }
    }

    double FCreekChannel::Meander(double Along) const
    {
        return Offset+Bend*FMath::Sin(Along/Wavelength+Phase)+43.*FMath::Sin(Along/165.-Phase);
    }

    double FCreekChannel::ChannelWidth(double Along) const
    {
        return Width+17.*FMath::Cos(Along/171.+Phase);
    }

    FVector FCreekChannel::Position(double Along,double Cross) const
    {
        return Origin+Axis*Along+Across*(Meander(Along)+Cross);
    }

    double FCreekChannel::Surface(double Along) const
    {
        const double Sample=FMath::Clamp((Along/Length+.5)*Segments,0.,double(Segments));
        const int I=FMath::Min(FMath::FloorToInt(Sample),Segments-1);
        return FMath::Lerp(Levels[I],Levels[I+1],Sample-I);
    }

    double FCreekChannel::Bed(FVector P,double DryHeight) const
    {
        const FVector Local=P-Origin;
        const double Along=Local.Dot(Axis);
        if(FMath::Abs(Along)>=Length*.5)return DryHeight;
        const double Cross=FMath::Abs(Local.Dot(Across)-Meander(Along));
        if(Cross>=320.)return DryHeight;
        const double LocalWidth=ChannelWidth(Along);
        const double CrossSection=FMath::Lerp(-44.,24.,FMath::SmoothStep(LocalWidth-65.,LocalWidth+44.,Cross));
        const double End=1.-FMath::SmoothStep(790.,Length*.5,FMath::Abs(Along));
        const double Shoulder=1.-FMath::SmoothStep(LocalWidth+45.,320.,Cross);
        return FMath::Lerp(DryHeight,Surface(Along)+CrossSection,End*Shoulder);
    }

    float FCreekChannel::BankTint(FVector P) const
    {
        const FVector Local=P-Origin;
        const double Along=Local.Dot(Axis);
        if(FMath::Abs(Along)>=Length*.5)return 0.f;
        const double OffsetFromEdge=FMath::Abs(Local.Dot(Across)-Meander(Along))-ChannelWidth(Along);
        return float((1.-FMath::SmoothStep(0.,94.,OffsetFromEdge))*(1.-FMath::SmoothStep(815.,Length*.5,FMath::Abs(Along))));
    }

    void FCreekChannel::BuildWater(FMesh& Stream,FMesh& Pebbles,FRandomStream& Draw,TFunctionRef<double(FVector)> Terrain) const
    {
        FVector Previous[2],PreviousCenter=FVector::ZeroVector;
        FLinearColor PreviousShore=Tint(102,113,91),PreviousPool=Tint(68,113,107);
        bool PreviousWet=false;
        for(int I=0;I<=120;++I){
            const double Along=Length*(double(I)/120.-.5);
            const double Level=Surface(Along);
            FVector Center=Position(Along);Center.Z=Level;
            const bool Wet=Terrain(Center)<Level;
            FVector Edge[2]={Center,Center};
            for(int Side=0;Wet && Side<2;++Side){
                const FVector Direction=Across*(Side?1.:-1.);
                // Intersect the rendered ground triangles, including at the spring
                // and mouth where the surface narrows to a point.
                double Out=12.;
                while(Out<360. && Terrain(Center+Direction*Out)<Level)Out+=12.;
                if(Out>=360. && Terrain(Center+Direction*Out)<Level)continue;
                double In=Out-12.;
                for(int J=0;J<7;++J){
                    const double Mid=(In+Out)*.5;
                    if(Terrain(Center+Direction*Mid)<Level)In=Mid;else Out=Mid;
                }
                Edge[Side]=Center+Direction*Out;
                if(I%7==Side*3 && Out>42.){
                    FVector Foot=Edge[Side]-Direction*Draw.FRandRange(-14.,17.);
                    Foot.Z=Terrain(Foot)-5.;
                    Pebbles.Boulder(Draw,Foot,{Draw.FRandRange(12.,24.),Draw.FRandRange(9.,19.),Draw.FRandRange(9.,17.)},Tint(115,123,110));
                }
            }
            auto ShallowColor=FMath::Lerp(Tint(91,110,96),Tint(120,134,115),float(.5+.45*Noise(Center.X/93.,Center.Y/75.)));
            const float Depth=float(FMath::Clamp((Level-Terrain(Center))/40.,0.,1.));
            auto Pool=FMath::Lerp(ShallowColor,Tint(56,121,125),Depth);
            ShallowColor.A=0.f;Pool.A=Depth;
            if(Wet && I%4==1){
                const FVector Gravel=FMath::Lerp(Edge[(I/4)%2],Center,Draw.FRandRange(.18,.72));
                for(int K=0;K<5;++K){
                    FVector Stone=Gravel+FVector(Draw.FRandRange(-30.,30.),Draw.FRandRange(-35.,35.),0.);
                    Stone.Z=Terrain(Stone)-2.;
                    const double Size=Draw.FRandRange(2.8,8.2);
                    Pebbles.Boulder(Draw,Stone,{Size,Size*1.35,Size*.65},Tint(109,105,94));
                }
            }
            if(I && (Wet || PreviousWet)){
                if(PreviousWet){
                    Stream.Tri(Previous[0],Center,PreviousCenter,PreviousShore,Pool,PreviousPool,FVector::UpVector);
                    Stream.Tri(Previous[1],PreviousCenter,Center,PreviousShore,PreviousPool,Pool,FVector::UpVector);
                }
                if(Wet){
                    Stream.Tri(Previous[0],Edge[0],Center,PreviousShore,ShallowColor,Pool,FVector::UpVector);
                    Stream.Tri(Previous[1],Center,Edge[1],PreviousShore,Pool,ShallowColor,FVector::UpVector);
                }
            }
            Previous[0]=Edge[0];Previous[1]=Edge[1];PreviousCenter=Center;
            PreviousShore=ShallowColor;PreviousPool=Pool;PreviousWet=Wet;
        }
    }
}
