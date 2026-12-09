#include "MotelRoom.h"
#include "MotelRailService.h"
namespace {constexpr double ShuttleDwell=10.,TurnSeconds=20.,StationDwell=6.8;
double TravelSeconds(double Distance){return 3.4+FMath::Abs(Distance)/2170.;}}
void AMotelRoom::BuildNativeRailServices(){RailServices.Reset();
    int LastLine=0;
    for(const auto& R:Layout.Rooms)LastLine=FMath::Max(LastLine,int(R.RailLine));
    RailServices.SetNum(LastLine+1);
    for(int Room=0;Room<Layout.Rooms.Num();++Room){
        const auto& R=Layout.Rooms[Room];if(R.Slot.Y!=0)continue;
        auto& Line=RailServices[FMath::Max(0,int(R.RailLine))];
        Line.Line=R.RailLine;
        Line.Axis=MotelRail::Along(R);Line.Across=MotelRail::Across(R);
        const double X=Line.Axis.Dot(R.Center);
        Line.TrackStart=FMath::Min(Line.TrackStart,X-MotelRail::AlongHalf(R));
        Line.TrackEnd=FMath::Max(Line.TrackEnd,X+MotelRail::AlongHalf(R));
        Line.TrackY=Line.Across.Dot(R.Center)+MotelRail::ScheduledTrack(R);Line.FloorZ=R.Center.Z;
        if(!Line.Zones.Contains(R.MallZone)){
            const int Stop=Algo::LowerBound(Line.Stops,X);
            Line.Stops.Insert(X,Stop);Line.Zones.Insert(R.MallZone,Stop);Line.StopRooms.Insert(Room,Stop);
        }
    }
    for(auto& Line:RailServices){
      if(Line.Stops.IsEmpty())continue;
      const auto& FirstStop=Layout.Rooms[Line.StopRooms[0]];
      Line.TwinTrack=FirstStop.MetroTheme>=0 && FirstStop.RailForm==MotelRail::Island && Line.Stops.Num()>1;
      // Portal tunnels receive the entire train at its own track elevation.
      for(int S:{-1,1}){
        const double X=S<0?Line.TrackStart:Line.TrackEnd,Y=Line.TrackY-(Line.TwinTrack?0.:9.),Z=Line.FloorZ;
        auto Tunnel=[&](EFinish F,double U,double V,double H,FVector Size){
            Box(F,Line.Axis*U+Line.Across*V+FVector(0,0,H),Size,Line.Axis.Rotation());
        };
        const double Length=Line.TwinTrack?18000.:8320.,Mid=X+S*Length*.5;
        Tunnel(EFinish::Coal,Mid,Y,Z-100.,{Length+8.,1282.,40.});
        Tunnel(EFinish::Coal,Mid,Y,Z+398.,{Length+8.,1282.,70.});
        for(int J:{-1,1})Tunnel(EFinish::Coal,Mid,Y+J*627.,Z+158.,{Length+8.,35.,535.});
        Tunnel(EFinish::Coal,X+S*(Length-30.),Y,Z+158.,{44.,1279.,535.});
        if(Line.TwinTrack)for(int Side:{-1,1}){
            const double Track=Y+Side*MotelRail::LocalOffset;
            for(int Rail:{-1,1})Tunnel(EFinish::Steel,Mid,Track+Rail*73.,Z-53.,{Length,10.,36.});
            for(int Bay=0;Bay<18;++Bay){
                const double U=X+S*(Bay+.5)*1000.;
                Tunnel(EFinish::Steel,U,Y+Side*609.,Z+95.,{970.,8.,23.});
                Tunnel(EFinish::Bulb,U,Y+Side*600.,Z+197.,{120.,12.,9.});
            }
        }
        for(int Arch=0;Arch<(Line.TwinTrack?40:7);++Arch){
            const double U=X+S*(95.+Arch*441.);
            Tunnel(EFinish::Steel,U,Y,Z+347.,{37.,1268.,47.});
            for(int K:{-1,1})Tunnel(EFinish::Steel,U,Y+K*601.,Z+131.,{37.,37.,409.});
        }
      }
      Line.TrackStart-=4990.;Line.TrackEnd+=4990.;
      Line.Direction=Line.Line>=0 && (Line.Line&1)?-1:1;
      Line.TrainCount=Line.Line<0?FMath::Clamp(FMath::DivideAndRoundUp(Line.Stops.Num(),2),1,7):
          FMath::Clamp(FMath::FloorToInt((Line.TrackEnd-Line.TrackStart)/19000.),1,4);
      Line.ClockOffset=double(uint32(LayoutSeed)%19)+FMath::Max(0,Line.Line)*12.7;
      if(Layout.Rooms[Line.StopRooms[0]].RailAxis>=0){
          // Metro locals call twice at each terminus. The entire consist clears
          // the platform before crossing over and returning on the other track.
          Line.TrainCount=1;
          for(int I=0;I<Line.Stops.Num();++I)Line.Calls.Add(I);
          for(int I=Line.Stops.Num()-(Line.TwinTrack?1:2);I>=(Line.TwinTrack?0:1);--I)Line.Calls.Add(I);
          for(int J=0;J<Line.Calls.Num();++J){
              Line.Arrivals.Add(Line.Cycle);
              const int Here=Line.Calls[J],Next=Line.Calls[(J+1)%Line.Calls.Num()];
              Line.Cycle+=ShuttleDwell+(Line.TwinTrack && Here==Next?TurnSeconds:TravelSeconds(Line.Stops[Next]-Line.Stops[Here]));
          }
          // Spread an integer fleet around the full loop, so service never
          // bunches at the clock boundary and the timetable cannot drift.
          if(Line.TwinTrack)Line.TrainCount=FMath::Max(2,FMath::RoundToInt(Line.Cycle/60.));
          if(FMotelLayout::IsMetro(LayoutSeed)){
              const FVector Home=Layout.Rooms[Layout.StartingRoom].Center;
              int Nearest=0;
              for(int I=1;I<Line.Stops.Num();++I)
                  if(FMath::Abs(Line.Stops[I]-Line.Axis.Dot(Home))<FMath::Abs(Line.Stops[Nearest]-Line.Axis.Dot(Home)))Nearest=I;
              // Start a service near the entrance while the player descends to the platforms.
              Line.ClockOffset=FMath::Fmod(Line.Cycle+Line.Arrivals[Nearest]-24.-Line.Line*2.,Line.Cycle);
          }
          continue;
      }
      Line.Arrivals.SetNum(Line.Stops.Num());
      double X=Line.Direction>0?Line.TrackStart:Line.TrackEnd;
      for(int J=0;J<Line.Stops.Num();++J){
          const int I=Line.Direction>0?J:Line.Stops.Num()-1-J;
          Line.Cycle+=TravelSeconds(Line.Stops[I]-X);Line.Arrivals[I]=Line.Cycle;
          Line.Cycle+=StationDwell;X=Line.Stops[I];
      }
      Line.Cycle+=TravelSeconds((Line.Direction>0?Line.TrackEnd:Line.TrackStart)-X);
    }
}
