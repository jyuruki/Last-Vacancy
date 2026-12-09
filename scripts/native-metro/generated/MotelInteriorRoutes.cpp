#include "MotelRoom.h"
#include "MotelCityDepartment.h"
#include "MotelCityLoft.h"
#include "MotelStation.h"
#include "MotelNature.h"
#include "MotelPlatformUnderpass.h"

namespace
{
bool Intersects2D(const FVector2D& A,const FVector2D& B,const FBox2D& Box)
{
    const FVector2D D=B-A;
    double Start=0,End=1;
    for(int k=0;k<2;++k)
    {
        const double a=A[k],d=D[k],lo=Box.Min[k],hi=Box.Max[k];
        if(FMath::Abs(d)<.001){if(a<lo||a>hi)return false;continue;}
        const double t=(lo-a)/d,u=(hi-a)/d;
        Start=FMath::Max(Start,FMath::Min(t,u));End=FMath::Min(End,FMath::Max(t,u));
        if(Start>End)return false;
    }
    return true;
}
}
bool FMotelInterior::FStair::Locate(FVector Capsule,double& Along,FVector& Surface) const
{
    const double Feet=Capsule.Z-87.;
    double Best=DBL_MAX;
    for(int i=1;i<Path.Num();++i)
    {
        const FVector A=Path[i-1],B=Path[i],D=(B-A).GetSafeNormal2D();
        const double Span=FVector::Dist2D(A,B),Distance=FVector::DotProduct(Capsule-A,D);
        if(Distance<(i==1?-85.:-3.) || Distance>Span+3.)continue;
        const double t=FMath::Clamp(Distance/Span,0.,1.);
        const FVector P=FMath::Lerp(A,B,t),N(-D.Y,D.X,0);
        const double Offset=FMath::Abs(FVector::DotProduct(Capsule-P,N));
        if(Offset>Breadth(P)*.5-(Distance<0?29.:7.) || FMath::Abs(Feet-P.Z)>47.)continue;
        const double Score=Offset+FMath::Abs(Feet-P.Z)*.7;
        if(Score<Best){Best=Score;Along=i-1+t;Surface=P;}
    }
    return Best<DBL_MAX;
}
void FMotelInterior::FStair::Between(double From,double To,TArray<FVector>& Marks) const
{
    const auto Tread=[&](FVector P)
    {
        for(int j=1;Form!=LoadingRamp && j<Path.Num();++j)
        {
            const double Rise=Path[j].Z-Path[j-1].Z;
            if(Rise>1. && FVector::DistSquared2D(P,Path[j-1])<1.)
            {P.Z+=Rise/FMath::Max(1,FMath::CeilToInt(Rise/(Form==SupperStair?12.8:14.5)));break;}
        }
        return P;
    };
    if(From<To)for(int i=0;i<Path.Num();++i){if(i>From+.004 && i<To-.004)Marks.Add(Tread(Path[i]));}
    if(From>To)for(int i=Path.Num()-1;i>=0;--i){if(i<From-.004 && i>To+.004)Marks.Add(Tread(Path[i]));}
    To=FMath::Clamp(To,0.,double(Path.Num()-1));
    const int j=FMath::Min(FMath::FloorToInt(To),Path.Num()-2);
    Marks.Add(Tread(FMath::Lerp(Path[j],Path[j+1],To-j)));
}
bool FMotelInterior::Clear(FVector A,FVector B) const
{
    for(const auto& Mass:Masses)if(Mass.Blocks(FVector2D(A),FVector2D(B),43.))return false;
    for(const FBox2D& Ob:Obstacles)if(Intersects2D(FVector2D(A),FVector2D(B),Ob.ExpandBy(42.)))return false;
    if(AlpineRoutes && FMath::Max(A.Y,B.Y)>7345. && FMath::Min(A.Y,B.Y)<10622.)
    {
        const int Steps=FMath::Max(1,FMath::CeilToInt(FVector::Dist2D(A,B)/38.));
        for(int I=0;I<=Steps;++I)
            if(!Timberline::RidgeFooting(FMath::Lerp(A,B,double(I)/Steps)))return false;
    }
    return true;
}
void FMotelInterior::BakeRoutes(const TArray<FVector>& Anchors)
{
    const auto Add=[&](FVector Point)
    {
        Point.Z=Origin.Z;
        if(Point.X<Lower.X+62. || Point.X>Upper.X-62. || Point.Y<Lower.Y+62. || Point.Y>Upper.Y-62.)return;
        if(!Clear(Point,Point))return;
        if(!Nodes.ContainsByPredicate([&](FVector P){return FVector::DistSquared2D(P,Point)<36*36;}))Nodes.Add(Point);
    };
    for(FVector G:Anchors)Add(G);
    for(const auto& O:Openings)
    {
        const FVector D=(Cells[O.B].Center-Cells[O.A].Center).GetSafeNormal2D();
        Add(O.Center+D*67.);Add(O.Center-D*67.);
    }
    for(const auto& S:Stairs)
    {
        const FVector D=S.EntryDir(),Side=FVector(-D.Y,D.X,0)*(S.FootWidth*.5+64.);
        Add(S.Approach()+Side);Add(S.Approach()-Side);
        Add(S.Top+S.ExitDir()*65.+Out*(S.Width*.5+64.));Add(S.Top+S.ExitDir()*65.-Out*(S.Width*.5+64.));
    }
    // Furniture and partitions contribute the tangent points of a local visibility graph.
    // Deduplicating the nearby corners keeps the network small in densely dressed rooms.
    for(const auto& Ob:Obstacles)
    {
        const FBox2D B=Ob.ExpandBy(59.);
        Add(FVector(B.Min,0));Add(FVector(B.Max,0));
        Add({B.Max.X,B.Min.Y,0});Add({B.Min.X,B.Max.Y,0});
    }
    for(const auto& Mass:Masses)for(int I=0;I<Mass.Footprint.Num();++I)
        Add(FVector(Mass.OutsideCorner(I,66.),0.));
    BuildVisibilityTable();
}

bool FMotelInterior::SetShopShutterClosed(bool Closed)
{
    if(!Shop.IsSet() || bShutterClosed==Closed)return false;
    bShutterClosed=Closed;
    const auto& S=Shop.GetValue();
    const FVector2D Mouth(S.ShutterCenter());
    const FVector2D Extent(S.Front.GetAbs()*105.+S.Along.GetAbs()*8.);
    const FBox2D Grille(Mouth-Extent,Mouth+Extent);
    if(Closed)Obstacles.Add(Grille);
    else Obstacles.RemoveSingle(Grille);
    Swap(Next,OtherShutterNext);
    Swap(Distances,OtherShutterDistances);
    if(Next.IsEmpty())BuildVisibilityTable();
    return true;
}

void FMotelInterior::BuildVisibilityTable()
{
    const int N=Nodes.Num();
    Next.Init(-1,N*N);Distances.Init(MAX_flt,N*N);
    for(int i=0;i<N;++i)
    {
        Distances[i*N+i]=0;Next[i*N+i]=i;
        for(int j=i+1;j<N;++j)if(Clear(Nodes[i],Nodes[j]))
        {
            const float L=FVector::Dist2D(Nodes[i],Nodes[j]);
            Distances[i*N+j]=Distances[j*N+i]=L;Next[i*N+j]=j;Next[j*N+i]=i;
        }
    }
    for(int k=0;k<N;++k)for(int i=0;i<N;++i)
    {
        const float To=Distances[i*N+k];if(To==MAX_flt)continue;
        for(int j=0;j<N;++j)
        {
            const float V=To+Distances[k*N+j];
            if(V+1.f<Distances[i*N+j]){Distances[i*N+j]=V;Next[i*N+j]=Next[i*N+k];}
        }
    }
}
bool FMotelInterior::Route(FVector From,FVector To,TArray<FVector>& Path,bool AllowRaisedShortcut) const
{
    Path.Reset();
    if(SnowRouteSeed)return Timberline::RouteOnSnow(SnowRouteSeed,From,To,Path);
    if(Nodes.IsEmpty())return false;
    const double Height=DeckMin.Z;
    const auto Append=[&](FVector P){if(Path.IsEmpty() || !P.Equals(Path.Last(),2.))Path.Add(P);};
    const auto Ground=[&](FVector A,FVector B)
    {
        A.Z=B.Z=Origin.Z;
        const auto WalkableEdge=[&](FVector P)
        {
            if(Clear(P,P))return P;
            FVector Closest=P;double Dist=DBL_MAX;
            for(const auto& M:Masses)if(M.Blocks(FVector2D(P),FVector2D(P),45.)){
                for(int I=0;I<M.Footprint.Num();++I){
                    const auto A=M.Footprint[I],B=M.Footprint[(I+1)%M.Footprint.Num()];
                    const auto Edge=B-A;const auto D=Edge.GetSafeNormal();
                    const double T=FMath::Clamp((FVector2D(P)-A).Dot(Edge)/Edge.SizeSquared(),0.,1.);
                    const FVector Candidate(A+Edge*T+FVector2D(D.Y,-D.X)*49.,Origin.Z);
                    if(!FBox2D(Lower,Upper).ExpandBy(-45.).IsInsideOrOn(FVector2D(Candidate)))continue;
                    const double S=FVector::DistSquared2D(P,Candidate);
                    if(S<Dist && Clear(Candidate,Candidate)){Dist=S;Closest=Candidate;}}
            }
            for(const auto& Ob:Obstacles)
            {
                const FBox2D Margin=Ob.ExpandBy(47.);
                if(!Margin.IsInsideOrOn(FVector2D(P)))continue;
                for(FVector Candidate:{FVector(Margin.Min.X,P.Y,Origin.Z),FVector(Margin.Max.X,P.Y,Origin.Z),FVector(P.X,Margin.Min.Y,Origin.Z),FVector(P.X,Margin.Max.Y,Origin.Z)})
                {
                    const double D=FVector::DistSquared2D(Candidate,P);
                    if(D<Dist && Clear(Candidate,Candidate)){Dist=D;Closest=Candidate;}
                }
            }
            return Closest;
        };
        const FVector Start=WalkableEdge(A);if(!A.Equals(Start,2.))Append(Start);
        A=Start;B=WalkableEdge(B);
        if(Clear(A,B)){Append(B);return true;}
        const int N=Nodes.Num();
        // Usually an actor can see dozens of points. Test the nearest few visible
        // neighbours for a connected and locally sensible route.
        struct FCandidate{int Id;float Len;};
        const auto Nearby=[&](FVector P)
        {
            TArray<FCandidate,TInlineAllocator<8>> Candidates;
            float Worst=MAX_flt;
            for(int i=0;i<N;++i)
            {
                const float S=FVector::DistSquared2D(P,Nodes[i]);
                if(S>=Worst || !Clear(P,Nodes[i]))continue;
                int k=0;while(k<Candidates.Num()&&Candidates[k].Len<S)++k;
                Candidates.Insert({i,S},k);
                if(Candidates.Num()>5)Candidates.Pop(EAllowShrinking::No);
                if(Candidates.Num()==5)Worst=Candidates.Last().Len;
            }
            return Candidates;
        };
        auto L=Nearby(A),R=Nearby(B);int I=-1,J=-1;float Best=MAX_flt;
        for(const auto& F:L)for(const auto& T:R)
        {
            const float Cost=FMath::Sqrt(F.Len)+Distances[F.Id*N+T.Id]+FMath::Sqrt(T.Len);
            if(Cost<Best){Best=Cost;I=F.Id;J=T.Id;}
        }
        if(I<0)return false;
        TArray<FVector,TInlineAllocator<32>> Hops;Hops.Add(Nodes[I]);
        for(int n=0;I!=J&&n<N;++n){I=Next[I*N+J];if(I<0)return false;Hops.Add(Nodes[I]);}
        Hops.Add(B);
        // Smooth against world-space collision, including a runner's radius.
        int First=0;
        while(First<Hops.Num())
        {
            int Last=Hops.Num()-1;while(Last>First&&!Clear(A,Hops[Last]))--Last;
            A=Hops[Last];Append(A);First=Last+1;
        }
        return true;
    };
    if(IslandUnderpass){
        using namespace MotelUnderpass;
        // Keep platform visibility routing on the tiled decks. Underneath, either well
        // opens onto the same rectangular gallery; cross the tracks only at its level.
        struct FPosition{int Side;bool Below,Flight;double Progress,Lane;};
        const auto Locate=[&](FVector Point){
            const auto& First=Stairs[0];
            const double Split=(Stairs[1].Foot-First.Foot).Dot(Out)*.5;
            const int Side=(Point-First.Foot).Dot(Out)>Split?1:0;
            const auto& Stair=Stairs[Side];
            const double LocalX=(Point-Origin).Dot(Axis),Lateral=(Point-Stair.Foot).Dot(Out);
            const bool Below=Point.Z-Origin.Z<(-Depth+148.) && LocalX>=Bottom-15.;
            double Along=0.;FVector Surface;
            const bool Flight=!Below && FMath::Abs(Lateral)<WellHalf && Stair.Locate(Point,Along,Surface);
            // The fixed stair and each moving stair are divided by real handrails.
            const double Lane=FMath::Abs(Lateral)<MotelRail::TransferStairHalf?0.:
                FMath::Sign(Lateral)*(WellHalf+MotelRail::TransferStairHalf)*.5;
            return FPosition{Side,Below,Flight,Along,Lane};
        };
        const auto Start=Locate(From),End=Locate(To);
        const auto OnDeck=[](const FPosition& P){return !P.Below && !P.Flight;};
        const auto Flight=[&](int Side,double Begin,double Finish,double Lane){
            TArray<FVector> Treads;Stairs[Side].Between(Begin,Finish,Treads);
            for(const auto& Point:Treads)Append(Point+Out*Lane);
        };
        // Actors can meet on the same flight without walking to the other end first.
        if(Start.Flight && End.Flight && Start.Side==End.Side && Start.Lane==End.Lane){
            Flight(Start.Side,Start.Progress,End.Progress,End.Lane);return true;
        }
        if(Start.Side==End.Side && !Start.Below && !End.Below){
            const auto& S=Stairs[Start.Side];const double TopStep=S.Path.Num()-1.;
            const FVector Entry=S.UpperAccess()+Out*Start.Lane,Exit=S.UpperAccess()+Out*End.Lane;
            if(Start.Flight){Flight(Start.Side,Start.Progress,TopStep,Start.Lane);Append(Entry);}
            if(!Ground(Start.Flight?Entry:From,End.Flight?Exit:To))return false;
            if(End.Flight)Flight(End.Side,TopStep,End.Progress,End.Lane);
            return true;
        }
        const auto Gallery=[&](const FPosition& P){return Stairs[P.Side].Foot+Axis*(GalleryAxis-Bottom)+Out*(P.Flight?P.Lane:0.);};
        if(!Start.Below){
            const auto& S=Stairs[Start.Side];
            if(OnDeck(Start) && !Ground(From,S.UpperAccess()))return false;
            if(OnDeck(Start))Append(S.Top);
            Flight(Start.Side,Start.Flight?Start.Progress:S.Path.Num()-1.,0.,Start.Flight?Start.Lane:0.);
            Append(Gallery(Start));
        }
        if(End.Below){Append(FVector(To.X,To.Y,Origin.Z-Depth));return true;}
        Append(Gallery(End));
        const auto& S=Stairs[End.Side];
        const double Lane=End.Flight?End.Lane:0.;
        Append(S.Foot+Out*Lane);Flight(End.Side,0.,End.Flight?End.Progress:S.Path.Num()-1.,Lane);
        if(End.Flight)return true;
        Append(S.UpperAccess());return Ground(S.UpperAccess(),To);
    }
    if(Stairs.IsEmpty()){
        bool Found=Ground(From,To);
        if(Type==FMotelLayout::NatureWing && (!Found || (!Path.IsEmpty() && FVector::Dist2D(Path.Last(),To)>91.))){
            // A capsule can stand with its centre over a boundary triangle or
            // inside the inflated planning box of an irregular rock. Route to
            // a reachable place within striking distance on that same shelf.
            auto Original=MoveTemp(Path);
            const FVector Toward=(From-To).GetSafeNormal2D();
            bool Reached=false;
            for(double Radius:{45.,82.}){
                for(double Angle:{0.,45.,-45.,90.,-90.,135.,-135.,180.}){
                    const auto Foot=To+Toward.RotateAngleAxis(Angle,FVector::UpVector)*Radius;
                    if(!Clear(Foot,Foot) || (AlpineRoutes && FMath::Abs(Timberline::MountainGround(Foot).Z-Timberline::MountainGround(To).Z)>65.))continue;
                    Path.Reset();
                    if(Ground(From,Foot) && !Path.IsEmpty() && FVector::Dist2D(Path.Last(),To)<90.){Reached=true;break;}
                }
                if(Reached)break;
            }
            if(Reached)Found=true;else Path=MoveTemp(Original);
        }
        if(AlpineRoutes)for(auto& Mark:Path)Mark=Timberline::MountainGround(Mark);
        if(WildTerrainSeed)for(auto& Mark:Path)Mark=Timberline::WildGround(WildTerrainSeed,Mark);
        return Found;
    }
    double FromProgress=0.,ToProgress=0.;
    const auto AtFlight=[&](FVector P,double& Progress,bool IsTarget)->int
    {
        FVector Surface;
        for(int i=0;i<Stairs.Num();++i)if(Stairs[i].Locate(P,Progress,Surface))
        {
            if((IsTarget || To.Z<Origin.Z+117.) && Progress<=0. && FVector::DotProduct(P-Stairs[i].Foot,Stairs[i].EntryDir())<0.)continue;
            return i;
        }
        return INDEX_NONE;
    };
    const int F=AtFlight(From,FromProgress,false),T=AtFlight(To,ToProgress,true);
    const auto Inside2D=[](FVector P,FVector A,FVector B){return P.X>=A.X-18 && P.X<=B.X+18 && P.Y>=A.Y-18 && P.Y<=B.Y+18;};
    const auto IsUpper=[&](FVector P){return P.Z-87.>=Height-30. && Platforms.ContainsByPredicate([&](const FPlatform& V){return Inside2D(P,V.Min,V.Max);});};
    const bool FU=F<0 && IsUpper(From),TU=T<0 && IsUpper(To);
    const FVector MainCenter=(DeckMin+DeckMax)*.5, BalconyCenter=(LookoutMin+LookoutMax)*.5;
    const FVector Joint=MainCenter+Axis*FVector::DotProduct(BalconyCenter-MainCenter,Axis)-Out*(FMath::Abs(FVector::DotProduct(DeckMax-DeckMin,Out))*.5-43.);
    const auto InBalcony=[&](FVector P){return !Inside2D(P,DeckMin,DeckMax)&&Inside2D(P,LookoutMin,LookoutMax);};
    const auto UpperWalk=[&](FVector A,FVector B)
    {
        if(IsDistinct())
        {
            TArray<FVector> Stops;
            if(UpperRoute(A,B,Stops))for(FVector Point:Stops)Append(Point);
            return;
        }
        // Either workshop approach can land close to the rear wall. Keep the
        // crossing in front of the solid upgrade cabinet.
        const FVector Face=-Out;
        const FVector MachineHalf=AMotelStation::PackCabinetSize()*.5;
        const double Radius=42.;
        const FBox2D Cabinet({-MachineHalf.Y-Radius,-MachineHalf.X-Radius},{MachineHalf.Y+Radius,MachineHalf.X+Radius});
        const auto Local=[&](FVector P)
        {return FVector2D(FVector::DotProduct(P-UpperStation,Axis),FVector::DotProduct(P-UpperStation,Face));};
        const auto AcrossDeck=[&](FVector Start,FVector End)
        {
            const FVector2D L=Local(Start),R=Local(End);
            if(Intersects2D(L,R,Cabinet))
            {
                // Leave additional clearance for steering's waypoint tolerance.
                const double Lane=Cabinet.Max.Y+42.;
                if(L.Y<Lane)Append(UpperStation+Axis*L.X+Face*Lane);
                if(R.Y<Lane)Append(UpperStation+Axis*R.X+Face*Lane);
            }
            Append({End.X,End.Y,Height});
        };
        if(InBalcony(A)!=InBalcony(B)){AcrossDeck(A,Joint);A=Joint;}
        AcrossDeck(A,B);
    };
    const auto Aligned=[&](FVector P,FVector End,FVector Outside,double Width)
    {
        const FVector Delta=P-End;
        const double Ahead=FVector::DotProduct(Delta,Outside);
        return Ahead>=-4. && Ahead<=117. && FMath::Abs(FVector::DotProduct(Delta,FVector(-Outside.Y,Outside.X,0)))<Width*.5-27.;
    };
    const auto WalkFlight=[&](int i,double A,double B)
    {TArray<FVector> Stops;Stairs[i].Between(A,B,Stops);for(FVector G:Stops)Append(G);};
    if(IslandBridge && Stairs.Num()==2){
        const FVector Split=(Stairs[0].Foot+Stairs[1].Foot)*.5;
        const auto GroundSide=[&](FVector P){return (P-Split).Dot(Out)>0.?1:0;};
        const int Start=F>=0?F:GroundSide(From),Finish=T>=0?T:GroundSide(To);
        if((Start!=Finish || FU || TU) && !(FU && TU)){
            FVector DeckStart=From,DeckEnd=To;
            if(!FU){
                if(F<0 && !Ground(From,Stairs[Start].Approach()))return false;
                WalkFlight(Start,F>=0?FromProgress:0.,Stairs[Start].Path.Num()-1);
                DeckStart=Stairs[Start].UpperAccess();Append(DeckStart);
            }
            if(!TU)DeckEnd=Stairs[Finish].UpperAccess();
            TArray<FVector> Above;if(!UpperRoute(DeckStart,DeckEnd,Above))return false;
            for(const FVector& Point:Above)Append(Point);
            if(TU)return true;
            WalkFlight(Finish,Stairs[Finish].Path.Num()-1,T>=0?ToProgress:0.);
            if(T>=0)return true;
            Append(Stairs[Finish].Approach());return Ground(Stairs[Finish].Approach(),To);
        }
    }
    if(F>=0 && F==T){WalkFlight(F,FromProgress,ToProgress);Append({To.X,To.Y,Path.Last().Z});return true;}
    // A two-ended deck can be a complete pursuit route, even when the target
    // has already come back down. Compare it with the lower lane as a zombie
    // arrives at a stair; once on that flight, follow through to the far exit.
    if(AllowRaisedShortcut && FMotelLayout::IsDistrict(Type) && Stairs.Num()==2 && !FU && !TU && T<0)
    {
        const auto Cost=[](FVector A,const TArray<FVector>& Points){
            double D=0.;for(FVector B:Points){D+=FVector::Dist(A,B);A=B;}return D;};
        for(int I=0;I<2;++I){
            const auto& Entry=Stairs[I];const auto& Exit=Stairs[1-I];
            if((F>=0 && F!=I) || (F<0 && FVector::DistSquared2D(From,Entry.Approach())>300.*300.) ||
                FVector::Dist2D(To,Exit.Approach())+120.>=FVector::Dist2D(To,Entry.Approach()))continue;
            TArray<FVector> DeckPath;
            if(!UpperRoute(Entry.UpperAccess(),Exit.UpperAccess(),DeckPath))continue;
            Path.Reset();if(!Ground(Exit.Approach(),To))continue;
            const TArray<FVector> Finish=Path;Path.Reset();
            if(F<0 && !Ground(From,Entry.Approach()))continue;
            WalkFlight(I,F>=0?FromProgress:-1.,Entry.Path.Num()-1);Append(Entry.UpperAccess());
            for(const auto Point:DeckPath)Append(Point);
            WalkFlight(1-I,Exit.Path.Num(),0.);Append(Exit.Approach());for(const auto Point:Finish)Append(Point);
            if(F>=0)return true;
            TArray<FVector> Over=MoveTemp(Path);Path.Reset();
            if(!Ground(From,To) || Cost(From,Over)+30.<Cost(From,Path)){Path=MoveTemp(Over);return true;}
            return true;
        }
        Path.Reset();
    }
    if(F<0 && T<0 && !FU && !TU)return Ground(From,To);
    if(FU && TU){UpperWalk(From,To);return true;}
    if(F>=0)
    {
        const auto& S=Stairs[F];
        if(TU){if(FromProgress<S.Path.Num()-2)WalkFlight(F,FromProgress,S.Path.Num()-2);Append(S.UpperAccess());UpperWalk(S.UpperAccess(),To);return true;}
        if(FromProgress>1.)WalkFlight(F,FromProgress,1.);
        Append(S.Approach());
        if(T<0)return Ground(S.Approach(),To);
        if(!Ground(S.Approach(),Stairs[T].Approach()))return false;
        WalkFlight(T,-1.,ToProgress);Append({To.X,To.Y,Path.Last().Z});return true;
    }
    if(T>=0)
    {
        const auto& S=Stairs[T];
        if(FU){if(!Aligned(From,S.Top,S.ExitDir(),S.Width))UpperWalk(From,S.UpperAccess());WalkFlight(T,S.Path.Num(),ToProgress);}
        else{if(!Aligned(From,S.Foot,-S.EntryDir(),S.FootWidth) && !Ground(From,S.Approach()))return false;WalkFlight(T,-1.,ToProgress);}
        Append({To.X,To.Y,Path.Last().Z});return true;
    }
    TArray<FVector> BestPath;double Best=DBL_MAX;
    for(int i=0;i<Stairs.Num();++i)
    {
        const auto& S=Stairs[i];Path.Reset();
        if(!Ground(FU?S.Approach():From,FU?To:S.Approach()))continue;
        const TArray<FVector> LowerPath=Path;
        Path.Reset();
        if(FU){if(!Aligned(From,S.Top,S.ExitDir(),S.Width))UpperWalk(From,S.UpperAccess());WalkFlight(i,S.Path.Num(),0.);Append(S.Approach());for(FVector G:LowerPath)Append(G);}
        else{for(FVector G:LowerPath)Append(G);WalkFlight(i,-1.,S.Path.Num()-1);Append(S.UpperAccess());UpperWalk(S.UpperAccess(),To);}
        double Cost=0.;FVector Prev=From;
        for(FVector G:Path){Cost+=FVector::Dist(Prev,G);Prev=G;}
        if(Cost<Best){Best=Cost;BestPath=Path;}
    }
    Path=MoveTemp(BestPath);return Path.Num()>0;
}
