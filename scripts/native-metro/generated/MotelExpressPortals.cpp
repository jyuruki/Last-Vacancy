#include "MotelRoom.h"
#include "MotelRailService.h"

void AMotelRoom::BuildMetroExpressPortals(int Index)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[Index];
    const auto Along=MotelRail::Along(R),Across=MotelRail::Across(R),Up=FVector::UpVector;
    const auto Yaw=Along.Rotation();
    const double U=MotelRail::AlongHalf(R),V=MotelRail::AcrossHalf(R);
    const double Freight=-V-985.,Outside=-V-1180.,Crown=355.,Width=185.,Bore=MotelRail::ExpressBore;
    const bool Island=R.RailForm==MotelRail::Island;
    for(int End:{-1,1}){
        const auto Mouth=Along*(End*U);
        auto Part=[&](F Finish,double Ahead,double Y,double Z,double Length,double Depth,double Height){
            Box(Finish,Mouth+Along*(End*Ahead)+Across*Y+Up*Z,{Length,Depth,Height},Yaw);
        };
        // The bypass is independent of the boarding track. Seal the web of wall
        // between the two portals and mask the arriving express well into the bore.
        auto Fascia=[&](double Left,double Right,double Bottom,double Top){
            if(Right-Left>1.)Part(F::Tile,0.,(Left+Right)*.5,(Bottom+Top)*.5,28.,Right-Left,Top-Bottom);
        };
        Fascia(Outside,Freight-Width,-112.,R.Height);
        Fascia(Freight-Width,Freight+Width,Crown,R.Height);
        const double NextHole=Island?-V:MotelRail::ScheduledTrack(R)-386.;
        Fascia(Freight+Width,NextHole,-112.,R.Height);
        if(!Island)Fascia(NextHole,-V,Crown,R.Height);
        else{
            const double Local=MotelRail::ScheduledTrack(R);
            Fascia(Local-MotelRail::TrenchHalf,Local+MotelRail::TrenchHalf,Crown,R.Height);
        }
        Part(F::Coal,Bore*.5,Freight,-107.,Bore,2.*Width+20.,26.);
        Part(F::Coal,Bore*.5,Freight,Crown+12.,Bore,2.*Width+20.,24.);
        for(int Side:{-1,1}){
            Part(F::Coal,Bore*.5,Freight+Side*(Width+8.),118.,Bore,16.,465.);
            Part(F::Steel,Bore*.5,Freight+Side*73.,-48.,Bore,8.,31.);
            for(double D:{34.,310.,710.,1270.,2070.})
                Part(F::Steel,D,Freight+Side*(Width-4.),124.,17.,9.,425.);
        }
        Part(F::Coal,Bore,Freight,121.,25.,2.*Width+20.,480.);
        for(double D=42.;D<Bore;D+=132.)Part(F::DarkWood,D,Freight,-78.,14.,200.,12.);
    }
}

