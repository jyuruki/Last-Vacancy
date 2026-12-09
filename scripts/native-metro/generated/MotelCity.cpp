#include "MotelCity.h"
#include "MotelCityPlan.h"
#include "MotelRailService.h"

namespace
{
FBox2D Span(FVector2D A,FVector2D B){FBox2D Box(ForceInit);Box+=A;Box+=B;return Box;}
void Divide(TArray<double>& V,FRandomStream& Dice)
{
    V.Sort();
    TArray<double> Edges;
    for(int I=1;I<V.Num();++I){
        const double Gap=V[I]-V[I-1];
        const int Count=FMath::Max(1,FMath::RoundToInt(Gap/Dice.RandRange(5850,7200)));
        for(int J=0;J<Count;++J)Edges.Add(V[I-1]+Gap*J/Count+(J?Dice.RandRange(-360,360):0));
    }
    Edges.Add(V.Last());V=MoveTemp(Edges);
}
FBox2D Overpass(const FCityViaduct& V)
{
    return Span(FVector2D(V.Axis*(V.Start-6140)+V.Across*(V.Track-510)),
                FVector2D(V.Axis*(V.End+6140)+V.Across*(V.Track+510)));
}
}

int FMotelCity::BlockAt(FVector2D P) const
{
    const int* Id=Grid.Find({Algo::UpperBound(X,P.X)-1,Algo::UpperBound(Y,P.Y)-1});
    return Id?*Id:INDEX_NONE;
}
bool FMotelCity::OnRail(FVector P) const
{
    for(const auto& V:Bridges)if(P.Z>V.Floor-80 && P.Z<V.Floor+380 &&
        FMath::Abs(P.Dot(V.Across)-V.Track)<225 && P.Dot(V.Axis)>=V.Start-6100 && P.Dot(V.Axis)<=V.End+6100)return true;
    return false;
}

void FMotelCity::Plan(const FMotelLayout& Layout,int Seed)
{
    *this=FMotelCity();
    FRandomStream Dice(Seed^0x72a6bd03);
    TMap<int,FVector2D> Hubs;
    TArray<int> Lines[5];
    TArray<FBox2D> Footprint,Reserved;
    for(int I=0;I<Layout.Rooms.Num();++I){
        const auto& R=Layout.Rooms[I];
        if(R.MetroTheme<0)continue;
        if(!R.Slot.Y){if(R.RailLine>=0 && R.RailLine<5)Lines[R.RailLine].Add(I);continue;}
        if(!Hubs.Contains(R.MallZone)){
            Hubs.Add(R.MallZone,FVector2D(R.Center));X.AddUnique(R.Center.X);Y.AddUnique(R.Center.Y);
        }
        if(ExitGallery(Layout,I))Exits.Add({I,R.Center-FVector(R.Half.X,0,0)});
    }
    if(Exits.IsEmpty())return;
    for(const auto& E:Exits){
        const FVector2D Hub=Hubs.FindChecked(Layout.Rooms[E.Room].MallZone),Door(E.Landing());
        Footprint.Add(Span(Hub,Door).ExpandBy(Dice.RandRange(9600,13800)));
        Reserved.Add(E.Hole().ExpandBy(590.));
    }
    // The same rails determine which streets connect and where the viaduct needs clearance.
    for(int Line=0;Line<5;++Line){
        auto& Stops=Lines[Line];
        Stops.Sort([&](int A,int B){return Layout.Rooms[A].RailOrdinal<Layout.Rooms[B].RailOrdinal;});
        for(int J=1;J<Stops.Num();++J){
            const auto& A=Layout.Rooms[Stops[J-1]];const auto& B=Layout.Rooms[Stops[J]];
            Footprint.Add(Span(Hubs[A.MallZone],Hubs[B.MallZone]).ExpandBy(Dice.RandRange(6700,10800)));
            FRandomStream Chance(HashCombineFast(uint32(Seed),uint32(61*Line+J)));
            if((Line || J!=1) && Chance.FRand()>=.39f)continue;
            const FVector U=MotelRail::Along(A),V=MotelRail::Across(A);
            FCityViaduct Rail{Line,J,U,V,U.Dot(A.Center)+MotelRail::AlongHalf(A)+8100.,
                U.Dot(B.Center)-MotelRail::AlongHalf(B)-8100.,V.Dot(A.Center)+MotelRail::ScheduledTrack(A),U.X>.5?2350.:2950.};
            if(Rail.End<=Rail.Start)continue;
            Bridges.Add(Rail);Reserved.Add(Overpass(Rail));
            Footprint.Add(Overpass(Rail).ExpandBy(5500.));
            // Tie off-axis spans back to the station street, including deeply offset platforms.
            Footprint.Add(Span(Hubs[A.MallZone],FVector2D(U*Rail.Start+V*Rail.Track)).ExpandBy(5400.));
            Footprint.Add(Span(Hubs[B.MallZone],FVector2D(U*Rail.End+V*Rail.Track)).ExpandBy(5400.));
        }
    }
    FBox2D Total(ForceInit);for(const auto& D:Footprint)Total+=D;
    X.Add(Total.Min.X-7400);X.Add(Total.Max.X+7400);Y.Add(Total.Min.Y-7400);Y.Add(Total.Max.Y+7400);
    Divide(X,Dice);Divide(Y,Dice);
    for(int I=1;I<X.Num();++I)for(int J=1;J<Y.Num();++J){
        const FBox2D Bounds({X[I-1],Y[J-1]},{X[I],Y[J]});
        const FVector2D C=Bounds.GetCenter();
        if(!Footprint.ContainsByPredicate([&](const FBox2D& D){return D.IsInside(C);}))continue;
        Grid.Add({I-1,J-1},Blocks.Num());
        auto& B=Blocks.AddDefaulted_GetRef();B.Bounds=Bounds;
        // Consecutive states of FRandomStream produce the same sequence one
        // draw apart. Mix the block key before starting its own stream so
        // neighbouring shopping streets cannot replay each other's draws.
        uint32 Key=Dice.GetUnsignedInt()^uint32(Seed)^uint32(Blocks.Num());
        Key=(Key^(Key>>16))*0x7feb352du;
        Key=(Key^(Key>>15))*0x846ca68bu;
        B.Seed=int32(Key^(Key>>16));
        double Best=1e30;
        for(int K=0;K<Exits.Num();++K){
            const auto& E=Exits[K];const double D=(C-FVector2D(E.Landing())).SizeSquared();
            if(D<Best){Best=D;B.Station=K;}
            if(Reserved[K].Intersect(Bounds)){
                B.Exits.Add(K);B.Obstacles.Add(E.Hole().ExpandBy(76.));
            }
        }
        B.Theme=Layout.Rooms[Exits[B.Station].Room].MetroTheme%6;
    }
    for(const auto& V:Bridges){
        for(double S=V.Start-5600;S<V.End+5800;S+=1830){
            for(double Shift:{0.,370.,-370.,670.,-670.}){
                const FVector2D P(V.Axis*(S+Shift)+V.Across*V.Track);
                const int I=BlockAt(P);if(I<0 || !Blocks[I].Bounds.ExpandBy(-148.).IsInside(P))continue;
                if(Exits.ContainsByPredicate([&](const auto& E){return E.Hole().ExpandBy(880.).IsInside(P);}))continue;
                Blocks[I].Piers.Add(P);break;
            }
        }
    }
    PlanCityStreets(*this,Seed,Reserved);
}

