#pragma once
#include "MotelLayout.h"

// Wayfinding colors and service codes shared by the concourses, rolling stock and indicators.
namespace MotelRail
{
    constexpr double BoardingOffset=249.;
    constexpr double GateHalfWidth=91.;
    enum EPlatform { Side, Island, Bay };
    inline FVector Along(const FMotelLayout::FRoom& R){return R.RailAxis==1?FVector::RightVector:FVector::ForwardVector;}
    inline FVector Across(const FMotelLayout::FRoom& R){return R.RailAxis==1?-FVector::ForwardVector:FVector::RightVector;}
    inline double AlongHalf(const FMotelLayout::FRoom& R){return R.RailAxis==1?R.Half.Y:R.Half.X;}
    inline double AcrossHalf(const FMotelLayout::FRoom& R){return R.RailAxis==1?R.Half.X:R.Half.Y;}
    inline double AlongCoordinate(const FMotelLayout::FRoom& R,FVector P){return Along(R).Dot(P);}
    inline FVector Point(const FMotelLayout::FRoom& R,double U,double V,double Z=0.){
        return R.Center+Along(R)*U+Across(R)*V+FVector(0,0,Z);
    }
    // The opposite track runs between the island and its transfer gallery.
    inline double OppositeTrack(const FMotelLayout::FRoom& R){return AcrossHalf(R)*.10;}
    constexpr double TrenchHalf=383.,BridgeHeight=362.;
    inline double BridgeAlong(const FMotelLayout::FRoom& R){return (R.DistrictSeed&1?.25:-.25)*AlongHalf(R);}
    inline bool OppositeFace(const FMotelLayout::FRoom& R,int Direction){return R.RailAxis>=0 && R.RailForm==Island && Direction>0;}
    inline double BoardingEdge(const FMotelLayout::FRoom& R,int Direction){
        return OppositeFace(R,Direction)?OppositeTrack(R)-TrenchHalf:-AcrossHalf(R);
    }
    constexpr double ShuttleHalfWidth=146.,PlatformGap=9.,ShuttleDoorHalf=120.;
    // The centreline is shared by the station opening, tunnel and viaduct.
    // Two independent 2.92 m wide trains fit inside the 7.66 m opening.
    constexpr double LocalOffset=172.;
    constexpr double CarPitch=1412.;
    constexpr double TransferStairHalf=88.;
    constexpr int MetroCars=8;
    constexpr double ExpressPitch=1512.;
    constexpr double ExpressHalf=MetroCars*ExpressPitch*.5;
    constexpr double ExpressBore=2.*ExpressHalf+380.;
    // Earlier networks have short platforms and replay their original two-car service.
    inline int CarCount(const FMotelLayout::FRoom& R){return R.MetroTheme>=0?MetroCars:2;}
    constexpr double CarCenter(int Car,int Cars){return (Car-(Cars-1)*.5)*CarPitch;}
    constexpr double ShuttleDoor(int I,int Cars=2){return CarCenter(I/2,Cars)+(I%2?298.:-298.);}
    inline double ScheduledTrack(const FMotelLayout::FRoom& R){
        if(R.RailAxis>=0)return R.RailForm==Island?OppositeTrack(R):-AcrossHalf(R)-ShuttleHalfWidth-PlatformGap;
        return -AcrossHalf(R)-635.;
    }
    // Face is the direction from the centre of the car towards the concourse.
    inline double ShuttleEdge(const FMotelLayout::FRoom& R,int Face){
        const double Offset=R.MetroTheme>=0 && R.RailForm==Island?LocalOffset:0.;
        return ScheduledTrack(R)+Face*(Offset+ShuttleHalfWidth+PlatformGap);
    }
    inline int PlatformNumber(const FMotelLayout::FRoom& R,bool Opposite){return 1+2*int(R.RailLine)+int(Opposite);}
    inline int StopNumber(const FMotelLayout::FRoom& R){return (R.RailOrdinal>=0?R.RailOrdinal:R.MallZone)+1;}
    inline const FMotelLayout::FRoom* Terminus(const FMotelLayout& Layout,const FMotelLayout::FRoom& Origin,int Direction)
    {
        const FMotelLayout::FRoom* End=nullptr;
        for(const auto& Stop:Layout.Rooms){
            if(Stop.RailLine!=Origin.RailLine || Stop.Slot.Y!=0 || AlongCoordinate(Origin,Stop.Center-Origin.Center)*Direction<=1.)continue;
            if(!End || AlongCoordinate(Origin,Stop.Center-End->Center)*Direction>0.)End=&Stop;
        }
        return End;
    }
    inline const TCHAR* Name(int Line)
    {
        static const TCHAR* Names[]={TEXT("Nami"),TEXT("Akane"),TEXT("Kiku"),TEXT("Sora"),TEXT("Hikari")};
        return Names[FMath::Max(0,Line)%UE_ARRAY_COUNT(Names)];
    }
    inline TCHAR Code(int Line){return Name(Line)[0];}
    inline FName DepartureJingle(int Line)
    {
        static const FName Recordings[]={
            TEXT("RailNami"), TEXT("RailAkane"), TEXT("RailKiku"), TEXT("RailSora"), TEXT("RailChime")
        };
        return Recordings[FMath::Max(0,Line)%UE_ARRAY_COUNT(Recordings)];
    }
    inline FColor Color(int Line)
    {
        static const FColor Colors[]={{30,154,141},{208,73,45},{142,81,155},{55,129,184},{209,145,45}};
        return Colors[FMath::Max(0,Line)%UE_ARRAY_COUNT(Colors)];
    }
}

