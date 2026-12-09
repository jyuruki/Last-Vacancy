#include "MotelStationConcourse.h"
#include "MotelRailService.h"
#include "MotelCity.h"

namespace
{
struct FMetroLine
{
    int Axis=0, CrossStreet=0, Color=0, Level=1, Form=MotelRail::Island;
    TArray<int> Stops;
};
struct FMetroStation
{
    FIntPoint Grid;
    TArray<int> Lines;
    TArray<FIntPoint> Galleries;
    TArray<int> Halls;
    int Theme=0;
    FVector2D HallHalf=FVector2D::ZeroVector;
};

void Join(FMotelLayout& Map,int A,int B,int Side,double Lane,float HalfWidth)
{
    auto& E=Map.Passages.AddDefaulted_GetRef();
    E.A=A;E.B=B;E.SideA=Side;E.Outside=true;E.HalfWidth=HalfWidth;
    const int Across=Side<2?1:0;
    E.MouthA=Map.WallPoint(A,Side,Lane-Map.Rooms[A].Center[Across]);
    E.MouthB=Map.WallPoint(B,Side^1,Lane-Map.Rooms[B].Center[Across]);
    const auto N=FMotelLayout::Normal(Side);
    if(FMath::Abs(E.MouthA.Z-E.MouthB.Z)>100.)
        E.Path={E.MouthA,E.MouthA+N*145.,E.MouthB-N*145.,E.MouthB};
    else E.Path={E.MouthA,E.MouthB};
    E.Widths.Init(HalfWidth,E.Path.Num());E.GateDepth=E.Depth()*.5;
}

void AddMetroEntrances(FMotelLayout& Map)
{
    for(int Room=0;Room<Map.Rooms.Num();++Room){
        const auto& R=Map.Rooms[Room];const bool Platform=R.Slot.Y==0;
        const int Rear=R.RailAxis==1?0:3;
        int Count=0;
        for(int J=0;J<4 && Count<2;++J){
            const int Side=Platform?(Rear+J)%4:(uint32(R.DistrictSeed)+J)%4;
            if(Platform && Side==(Rear^1))continue;
            const auto N=FMotelLayout::Normal(Side),T=FMotelLayout::Tangent(Side);
            const double Half=R.Half[Side<2?1:0];
            for(double Fraction:{-.72,.72,-.42,.42,0.}){
                if(Side==0 && FMath::Abs(Half*Fraction)<430. && FMotelCity::ExitGallery(Map,Room))continue;
                const auto Foot=Map.WallPoint(Room,Side,Half*Fraction);
                // Keep service hatches in the two end walls on actual platform decking.
                const double V=(Foot-R.Center).Dot(MotelRail::Across(R));
                if(Platform && Side!=Rear && (V<-MotelRail::AcrossHalf(R)+170. ||
                   (R.RailForm==MotelRail::Island && FMath::Abs(V-MotelRail::ScheduledTrack(R))<MotelRail::TrenchHalf+105.)))continue;
                const bool Mouth=Map.Passages.ContainsByPredicate([&](const auto& E){
                    if(E.A==Room && E.SideA==Side)return FMath::Abs((Foot-E.MouthA).Dot(T))<E.HalfWidth+144.;
                    if(E.B==Room && (E.SideA^1)==Side)return FMath::Abs((Foot-E.MouthB).Dot(T))<E.HalfWidth+144.;
                    return false;
                });
                if(Mouth)continue;
                auto& H=Map.Entrances.AddDefaulted_GetRef();H.Room=Room;H.Side=Side;H.Offset=Half*Fraction;
                H.Hand=Fraction>=0?1:-1;H.Window=Count>0;H.Depth=113.;
                H.Threshold=Foot+FVector(0,0,90);H.Exit=H.Threshold-N*156.;
                H.Hidden=H.Threshold+N*60.+T*(H.Hand*74.);++Count;break;
            }
        }
    }
}
}

void MotelTerminal::BuildMetro(FMotelLayout& Map,int Target,FRandomStream& Draw)
{
    // A transfer belongs to both lines. Pedestrians travel between stations
    // through the city above, never along the rails.
    const int Count=Target>=60?5:Target>=35?4:Target>=21?3:2;
    TArray<int> Colors;for(int I=0;I<Count;++I)Colors.Add(I);
    for(int I=Count-1;I>0;--I)Colors.Swap(I,Draw.RandRange(0,I));
    const int FirstAxis=Draw.RandRange(0,1),DeepAxis=Draw.RandRange(0,1);
    TArray<int> Crossings[2];
    TArray<FMetroLine> Lines;
    for(int I=0;I<Count;++I){
        auto& Line=Lines.AddDefaulted_GetRef();Line.Axis=(FirstAxis+I)%2;Line.Color=Colors[I];
        auto& Rows=Crossings[Line.Axis];
        Line.CrossStreet=Rows.IsEmpty()?0:Rows.Last()+1;Rows.Add(Line.CrossStreet);
        Line.Level=Line.Axis==DeepAxis?2:1;
        // Preserve the layout stream used by saved seeds. Every active line now
        // needs both boarding faces and an underpass to its return platform.
        if(I>2)Draw.RandHelper(2);
        Line.Form=MotelRail::Island;
    }
    TArray<FMetroStation> Stations;
    TMap<FIntPoint,int> Sites;
    auto AddStop=[&](int LineId,int Mile){
        auto& Line=Lines[LineId];
        const FIntPoint Key=Line.Axis?FIntPoint(Line.CrossStreet,Mile):FIntPoint(Mile,Line.CrossStreet);
        int Station=Sites.FindRef(Key);
        if(!Sites.Contains(Key)){
            Station=Stations.Num();Sites.Add(Key,Station);
            auto& S=Stations.AddDefaulted_GetRef();S.Grid=Key;S.Galleries.Add(FIntPoint::ZeroValue);
        }
        Stations[Station].Lines.Add(LineId);Line.Stops.Add(Mile);
    };
    int PlatformCount=0;
    for(int I=0;I<Count;++I){
        const auto& Cross=Crossings[1-Lines[I].Axis];
        for(int Mile=Cross[0]-1;Mile<=Cross.Last()+1;++Mile){AddStop(I,Mile);++PlatformCount;}
    }
    // Extensions and local terminals vary independently, including the directions with the longest service.
    const int StationBudget=FMath::RoundToInt(Target*Draw.FRandRange(.68f,.82f));
    while(Stations.Num()+PlatformCount+2<=StationBudget){
        const int Pick=Draw.RandHelper(Count);
        auto& Miles=Lines[Pick].Stops;Miles.Sort();
        const int Mile=Draw.RandHelper(2)?Miles.Last()+1:Miles[0]-1;
        AddStop(Pick,Mile);++PlatformCount;
    }
    // Distances between stops vary in metres, while parallel lines meet at the
    // same city coordinates on both sides of each interchange.
    TArray<double> Coordinates[2];FIntPoint Min=Stations[0].Grid,Max=Min;
    for(const auto& S:Stations){Min.X=FMath::Min(Min.X,S.Grid.X);Min.Y=FMath::Min(Min.Y,S.Grid.Y);
        Max.X=FMath::Max(Max.X,S.Grid.X);Max.Y=FMath::Max(Max.Y,S.Grid.Y);}
    for(int Axis=0;Axis<2;++Axis){
        auto& Coordinate=Coordinates[Axis];Coordinate.Add(0.);
        for(int I=Min[Axis];I<Max[Axis];++I){const double Next=Coordinate.Last()+Draw.RandRange(46500,79500);Coordinate.Add(Next);}
        const double Origin=Coordinate[-Min[Axis]];
        for(double& X:Coordinate)X-=Origin;
    }
    TArray<int> Themes={0,1,2,3,4,5};
    for(int I=Themes.Num()-1;I>0;--I)Themes.Swap(I,Draw.RandRange(0,I));
    for(int I=0;I<Stations.Num();++I){
        auto& S=Stations[I];S.Theme=Themes[I%Themes.Num()];
        // Keep a long shopping street, a broad civic court and a smaller local
        // arcade distinct even before the architecture and tenancies go in.
        constexpr double Width[]={2860,2430,2200,3100,2560,2540};
        constexpr double Depth[]={1910,2470,2290,1760,1940,2620};
        const double Scale=S.Lines.Num()>1?1.14:1.;
        S.HallHalf=FVector2D(FMath::Min(3340.,Width[S.Theme]*Scale+Draw.RandRange(-165,165)),
                             FMath::Min(3340.,Depth[S.Theme]*Scale+Draw.RandRange(-165,165)));
        if(S.Lines[0]&1)Swap(S.HallHalf.X,S.HallHalf.Y);
    }
    // Public streets grow into the quadrant away from both descending platform
    // banks. This leaves the landing of one service free when the other is added.
    for(int Spare=Target-PlatformCount-Stations.Num();Spare>0;--Spare){
        auto& S=Stations[Draw.RandHelper(Stations.Num())];
        TArray<FIntPoint> SitesToTry;
        for(const auto& G:S.Galleries)for(const auto& N:{FIntPoint(-1,0),FIntPoint(1,0),FIntPoint(0,1),FIntPoint(0,-1)}){
            const auto New=G+N;
            if(New.X<=0 && New.Y>=0 && !S.Galleries.Contains(New))SitesToTry.AddUnique(New);
        }
        const auto Pick=SitesToTry[Draw.RandHelper(SitesToTry.Num())];S.Galleries.Add(Pick);
    }
    for(auto& Line:Lines)Line.Stops.Sort();
    constexpr int Trades[]={6,3,10,11,12,5,15};
    for(int Id=0;Id<Stations.Num();++Id){
        auto& S=Stations[Id];
        const FVector Hub(Coordinates[0][S.Grid.X-Min.X],Coordinates[1][S.Grid.Y-Min.Y],0.);
        const auto& Main=Lines[S.Lines[0]];
        for(int J=0;J<S.Galleries.Num();++J){
            const auto Footprint=S.Galleries[J];
            const int Index=Map.Rooms.Num();S.Halls.Add(Index);
            auto& R=Map.Rooms.AddDefaulted_GetRef();
            R.Module=FMotelLayout::RailStation;R.Slot={Index,1};R.MallZone=Id;R.MallRole=Index;R.MetroTheme=S.Theme;
            // Narrow annexes share a flush wall with the main hall. Keep a
            // common span along each row/column, including cyclic galleries.
            constexpr double Annex=1470.;
            R.Half=S.HallHalf;
            R.Center=Hub;
            for(int Axis=0;Axis<2;++Axis)if(Footprint[Axis]){
                const double Sign=Footprint[Axis]<0?-1.:1.;
                R.Center[Axis]+=Footprint[Axis]*(2.*Annex+8.)+Sign*(S.HallHalf[Axis]-Annex);
                R.Half[Axis]=Annex;
            }
            R.RailLevel=0;R.RailAxis=Main.Axis;R.RailLine=Main.Color;
            R.RailOrdinal=Main.Stops.IndexOfByKey(S.Grid[Main.Axis]);
            R.RailDistrict=J==0 && S.Lines.Num()>1?0:J==0?1:Draw.RandRange(1,4);
            constexpr int Meetings[]={2,8,17,13};
            R.District=R.RailDistrict==0?Meetings[Id%4]:Trades[(Id+J)%UE_ARRAY_COUNT(Trades)];
            R.Height=R.RailDistrict==0?668+Draw.RandRange(0,140):Draw.RandRange(464,594);
            R.MetroMain=J==0;
            if(R.MetroMain)R.Height=FMath::Min(1010,R.Height+265);
            R.DistrictSeed=Draw.RandHelper(MAX_int32);
        }
        for(int J=0;J<S.Galleries.Num();++J)for(int Side:{1,3}){
            const auto N=Side==1?FIntPoint(1,0):FIntPoint(0,1);
            const int Other=S.Galleries.IndexOfByKey(S.Galleries[J]+N);
            if(Other==INDEX_NONE)continue;
            const auto& R=Map.Rooms[S.Halls[J]];const int Across=Side<2?1:0;
            Join(Map,S.Halls[J],S.Halls[Other],Side,R.Center[Across],R.Half[Across]-106.);
        }
        for(int LineId:S.Lines){
            const auto& Line=Lines[LineId];const int Index=Map.Rooms.Num();
            auto& R=Map.Rooms.AddDefaulted_GetRef();
            R.Module=FMotelLayout::RailStation;R.Slot={S.Grid[Line.Axis],0};R.MallZone=Id;R.MallRole=Index;R.MetroTheme=S.Theme;
            R.RailAxis=Line.Axis;R.RailLine=Line.Color;R.RailLevel=Line.Level;R.RailForm=Line.Form;
            R.RailOrdinal=Line.Stops.IndexOfByKey(S.Grid[Line.Axis]);
            R.District=Line.Form==MotelRail::Island?0:16;R.DistrictSeed=Draw.RandHelper(MAX_int32);
            R.Height=Draw.RandRange(570,703);
            // Leave space beyond both cabs. Keep one length draw so saved seeds retain their stations.
            R.Half[Line.Axis]=MotelRail::CarCount(R)*MotelRail::CarPitch*.5+Draw.RandRange(490,870);
            R.Half[1-Line.Axis]=1400.;
            const double Depth=Line.Level*1030.;
            // Shared track alignment. Even the widest hall leaves room for
            // both level landings and a walkable descent to the nearest deck.
            R.Center=Hub-MotelRail::Across(R)*(4950.+Depth*2.23)-FVector(0,0,Depth);
            const int Side=Line.Axis?1:2;
            Join(Map,S.Halls[0],Index,Side,Hub[Line.Axis],Draw.RandRange(270,325));
        }
    }
    AddMetroEntrances(Map);
    const auto& Arrival=Stations[Draw.RandHelper(Stations.Num())];
    Map.StartingRoom=Arrival.Halls[Draw.RandHelper(Arrival.Halls.Num())];
}

