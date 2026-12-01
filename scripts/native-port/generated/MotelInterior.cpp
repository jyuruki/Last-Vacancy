#include "MotelInterior.h"

namespace
{
FBox2D Rectangle(FVector A,FVector B)
{
    return FBox2D(FVector2D(FMath::Min(A.X,B.X),FMath::Min(A.Y,B.Y)),FVector2D(FMath::Max(A.X,B.X),FMath::Max(A.Y,B.Y)));
}
FBox2D Around(FVector P,FVector2D Half){return FBox2D(FVector2D(P)-Half,FVector2D(P)+Half);}
struct FDoorEdge {int A,B;bool Along;bool Open=false;};
const TCHAR* Roles(uint8 Type,int Role)
{
    static const TCHAR* Names[][12]={
        {TEXT("GRILL LINE"),TEXT("PIE COUNTER"),TEXT("BACK BOOTHS"),TEXT("DISH PIT"),TEXT("COFFEE BAR"),TEXT("COLD STORE"),TEXT("WAIT STATION"),TEXT("PANTRY"),TEXT("BANQUET ROOM"),TEXT("BAKERY"),TEXT("COUNTER SERVICE"),TEXT("TAKEOUT")},
        {TEXT("HYDRAULIC BAY"),TEXT("TIRE SHOP"),TEXT("MOTOR BENCH"),TEXT("PARTS CAGE"),TEXT("WELDING BAY"),TEXT("SERVICE DESK"),TEXT("GEAR SHOP"),TEXT("LUBE ROOM"),TEXT("BODY SHOP"),TEXT("INSPECTION"),TEXT("RECEIVING"),TEXT("TOOL CRIB")},
        {TEXT("WASH FLOOR"),TEXT("FOLDING ROOM"),TEXT("PRESSING"),TEXT("DRY CLEANING"),TEXT("LINEN SORT"),TEXT("STEAM ROOM"),TEXT("DISPATCH"),TEXT("REPAIR"),TEXT("SOAP ROOM"),TEXT("STORES"),TEXT("DISPATCH"),TEXT("SERVICE")},
        {TEXT("TURBINE HALL"),TEXT("RELAY ROOM"),TEXT("PUMP FLOOR"),TEXT("COOLING ROOM"),TEXT("MOTOR BANK"),TEXT("SWITCHGEAR"),TEXT("METER ROOM"),TEXT("COIL SHOP"),TEXT("COMPRESSOR"),TEXT("DISTRIBUTION"),TEXT("SERVICE"),TEXT("STORES")}};
    const int Series=Type==FMotelLayout::Diner?0:Type==FMotelLayout::Workshop?1:Type==FMotelLayout::Laundry?2:3;
    return Names[Series][Role%12];
}
double DistanceToLine(FVector P,FVector A,FVector B){return FVector::Dist2D(P,FMath::ClosestPointOnSegment(P,A,B));}
}
bool FMotelInterior::Supports(uint8 M)
{return M==FMotelLayout::Diner || M==FMotelLayout::Workshop || M==FMotelLayout::Laundry || M==FMotelLayout::Generator;}

FMotelInterior FMotelInterior::Generate(const FMotelLayout& Layout,int32 Room,int32 Seed)
{
    if(!Layout.Rooms.IsValidIndex(Room)||!Supports(Layout.Rooms[Room].Module))return {};
    FMotelInterior Plan;
    for(uint32 Variant=0;Variant<12;++Variant)
    {
        Plan=Layout.Rooms[Room].Module==FMotelLayout::Workshop?GenerateVariant(Layout,Room,Seed,Variant):GenerateDistinct(Layout,Room,Seed,Variant);
        const bool Big=Plan.Type==FMotelLayout::Diner || Plan.Type==FMotelLayout::Workshop;
        if(Big && !Plan.Fixtures.ContainsByPredicate([](const FFixture& F){return F.Model>=20;}))continue;
        TArray<FVector> Hops;const FVector Eye(0,0,87);
        const auto Reach=[&](FVector P){return Plan.Route(Plan.Origin+Eye,P+Eye,Hops);};
        bool Connected=true;
        for(const auto& Cell:Plan.Cells)Connected &= Reach(Cell.Center);
        for(const auto& Entry:Layout.Entrances)if(Entry.Room==Room && ((!Plan.Clear(Entry.Exit,Entry.Exit) && Plan.IsDistinct()) || !Reach(FVector(Entry.Exit.X,Entry.Exit.Y,0))))Connected=false;
        for(const auto& Link:Layout.Passages)if(Link.A==Room||Link.B==Room)
        {
            const bool First=Link.A==Room;
            Connected &= Reach((First?Link.MouthA:Link.MouthB)-FMotelLayout::Normal(First?Link.SideA:(Link.SideA^1))*91.);
        }
        if(Connected && Reach(Plan.UpperStation+FRotator(0,Plan.UpperYaw,0).Vector()*185.))return Plan;
    }
    return Plan;
}
FMotelInterior FMotelInterior::GenerateVariant(const FMotelLayout& Layout,int32 Room,int32 Seed,uint32 Variant)
{
    FMotelInterior P;
    const auto& R=Layout.Rooms[Room];
    if(!Supports(R.Module))return P;
    P.Type=R.Module;P.Origin=R.Center;
    const uint32 BaseSeed=HashCombineFast(uint32(Seed?Seed:19610917),uint32(R.Module*841+33));
    FRandomStream Rand(Variant?HashCombineFast(BaseSeed,Variant*1861u):BaseSeed);
    bool Rotate=Rand.FRand()<.45f;
    P.Axis=Rotate?FVector::RightVector:FVector::ForwardVector;
    P.Out=Rotate?FVector::ForwardVector:FVector::RightVector;
    if(Rand.FRand()<.5f)P.Axis*=-1.;
    if(Rand.FRand()<.5f)P.Out*=-1.;
    const auto Point=[&](double U,double V,double Z=0.){return R.Center+P.Axis*U+P.Out*V+FVector(0,0,Z);};
    const double A=Rotate?R.Half.Y:R.Half.X,B=Rotate?R.Half.X:R.Half.Y;
    const double H=Rand.RandRange(228,252);
    const bool Big=R.Module==FMotelLayout::Diner || R.Module==FMotelLayout::Workshop;
    P.Columns=Big&&A>=1350&&Rand.RandRange(0,3)>0?4:3;
    P.Rows=Big || B>1150 ?3:2;
    P.Lower=FVector2D(R.Center)-R.Half;P.Upper=FVector2D(R.Center)+R.Half;
    const double EndCore=B-470, DeckHalf=A*Rand.FRandRange(.37,.46), Outer=B-19, Inner=B-404;
    const double Run=FMath::Min(410.,A-DeckHalf-193.);
    struct FWallGap {FVector Center;double Half;int Side;};
    TArray<FWallGap> Gaps;
    for(const auto& Link:Layout.Passages)if(Link.A==Room||Link.B==Room)
        Gaps.Add({Link.A==Room?Link.MouthA:Link.MouthB,Link.HalfWidth,Link.A==Room?Link.SideA:(Link.SideA^1)});
    for(const auto& E:Layout.Entrances)if(E.Room==Room)Gaps.Add({E.Threshold,75.,E.Side});
    if(R.BaySide>=0)Gaps.Add({Layout.WallPoint(Room,R.BaySide,R.BayOffset),R.BayHalf,R.BaySide});
    const FBox2D Deck=Rectangle(Point(-DeckHalf,Inner),Point(DeckHalf,Outer));
    P.DeckMin=FVector(Deck.Min,H);P.DeckMax=FVector(Deck.Max,H);
    for(int Side:{-1,1})
    {
        // Against masonry unless a delivery opening needs a full-width aisle behind the flight.
        const bool ThroughAisle=Gaps.ContainsByPredicate([&](const FWallGap& G)
        {
            if(FVector::DotProduct(FMotelLayout::Normal(G.Side),P.Out)<.9)return false;
            const double At=Side*FVector::DotProduct(G.Center-R.Center,P.Axis);
            return At+G.Half>DeckHalf-95. && At-G.Half<DeckHalf+Run+105.;
        });
        FMotelInterior::FStair S;
        S.Form=R.Module==FMotelLayout::Diner?SupperStair:R.Module==FMotelLayout::Laundry?PressLanding:
            R.Module==FMotelLayout::Workshop?LoadingRamp:SwitchgearStair;
        if(Side>0 && R.Module!=FMotelLayout::Laundry)
            S.Form=R.Module==FMotelLayout::Workshop?SwitchgearStair:StaffStair;
        S.Width=S.Form==LoadingRamp?(ThroughAisle?194.:238.):S.Form==SupperStair?184.:S.Form==PressLanding?168.:158.;
        S.FootWidth=S.Form==SupperStair?(ThroughAisle?207.:280.):S.Width;
        const double Lane=B-20.-S.FootWidth*.5-(ThroughAisle?143.:0.);
        S.Foot=Point(Side*(DeckHalf+Run),Lane);
        S.Top=Point(Side*DeckHalf,Lane,H);
        const FVector UpFlight=-Side*P.Axis;
        S.Turn=S.Form==PressLanding && !ThroughAisle && (Side<0 || !P.Stairs[0].Turn);
        if(S.Turn)
        {
            const double Half=S.Width*.5;
            S.Landing=S.Top-UpFlight*(.58*Run+Half);S.Landing.Z=H*.40;
            S.Foot=S.Landing-P.Out*(Half+145.);S.Foot.Z=0;
            S.Path={S.Foot,S.Landing-P.Out*Half,S.Landing,S.Landing+UpFlight*Half,S.Top};
        }
        else if(S.Form==SwitchgearStair || S.Form==PressLanding)
        {
            const double Mid=S.Form==SwitchgearStair?.42:.57;
            const double Half=FMath::Min(58.,Run*.14);
            S.Landing=FMath::Lerp(S.Foot,S.Top,Mid);
            S.Path={S.Foot,S.Landing-UpFlight*Half,S.Landing+UpFlight*Half,S.Top};
        }
        else if(S.Form==SupperStair)S.Path={S.Foot,FMath::Lerp(S.Foot,S.Top,FMath::Min(180./Run,.51)),S.Top};
        else S.Path={S.Foot,S.Top};
        P.Stairs.Add(S);
    }
    const double StationU=Rand.FRandRange(-.25,.25)*DeckHalf;
    const double Standoff=P.Type==FMotelLayout::Diner?24.5:P.Type==FMotelLayout::Workshop?73.:62.;
    P.UpperStation=Point(StationU,B-Standoff,H);P.UpperYaw=(-P.Out).Rotation().Yaw;
    TArray<double> U,V;U.Add(-A+22);V.Add(-B+22);
    for(int i=1;i<P.Columns;++i)
    {
        double X=-A+2*A*i/P.Columns+Rand.FRandRange(-.12,.12)*(2*A/P.Columns);
        if(FMath::Abs(X)<147)X=X<0?-147.:147.;
        U.Add(X);
    }
    U.Add(A-22);
    for(int i=1;i<P.Rows;++i)
    {
        double Y=-B+(EndCore+B)*i/P.Rows+Rand.FRandRange(-.12,.12)*(EndCore+B)/P.Rows;
        if(FMath::Abs(Y)<143)Y=Y<0?-143.:143.;
        V.Add(Y);
    }
    V.Add(EndCore);
    TArray<int> RolesOrder;for(int i=0;i<12;++i)RolesOrder.Add(i);
    for(int i=11;i>0;--i)Swap(RolesOrder[i],RolesOrder[Rand.RandRange(0,i)]);
    TArray<FDoorEdge> Edges;
    const int CoreCount=P.Columns*P.Rows;
    for(int y=0;y<P.Rows+1;++y)for(int x=0;x<P.Columns;++x)
    {
        const int i=y*P.Columns+x;
        const double Y0=y==P.Rows?EndCore:V[y],Y1=y==P.Rows?B-22.:V[y+1];
        const FBox2D Bounds=Rectangle(Point(U[x],Y0),Point(U[x+1],Y1));
        const double CY=y==P.Rows?EndCore+51:(Y0+Y1)*.5;
        P.Cells.Add({Point((U[x]+U[x+1])*.5,CY),Bounds,
            y==P.Rows?FString(TEXT("SERVICE ARCADE")):FString(Roles(P.Type,RolesOrder[i%12]))});
        if(x+1<P.Columns && y<P.Rows)Edges.Add({i,i+1,true});
        if(y+1<P.Rows)Edges.Add({i,i+P.Columns,false});
    }
    TArray<int> Zones;for(int i=0;i<CoreCount;++i)Zones.Add(i);
    const bool ReverseX=Rand.FRand()<.5,ReverseY=Rand.FRand()<.5;
    const auto CellId=[&](int X,int Y)
    {return (ReverseX?P.Columns-1-X:X)+(ReverseY?P.Rows-1-Y:Y)*P.Columns;};
    const auto Merge=[&](TArray<int> Group,const TCHAR* Name)
    {
        for(int Id:Group){Zones[Id]=Group[0];P.Cells[Id].Role=Name;}
    };
    const int MainZone=CellId(0,0);
    if(P.Type==FMotelLayout::Diner)
    {
        // Banquet space wraps the end of the short-order kitchen.
        Merge({MainZone,CellId(1,0),CellId(0,1)},TEXT("BANQUET FLOOR"));
        Merge({CellId(1,1),CellId(2,1)},TEXT("OPEN KITCHEN"));
        if(P.Columns>3)Merge({CellId(3,0),CellId(3,1)},TEXT("ROADSIDE COUNTER"));
    }
    else if(P.Type==FMotelLayout::Workshop)
    {
        // A long three-bay lift hall joins a lateral engine-removal area.
        Merge({MainZone,CellId(1,0),CellId(2,0),CellId(1,1)},TEXT("LIFT HALL"));
        Merge({CellId(2,1),CellId(2,2)},TEXT("BODY SHOP"));
    }
    else
        Merge({MainZone,CellId(1,0),CellId(0,1)},P.Type==FMotelLayout::Laundry?TEXT("WASH FLOOR"):TEXT("TURBINE HALL"));
    const int LookCol=P.Columns/2;
    const double LookU=FMath::Clamp((U[LookCol]+U[LookCol+1])*.5,-DeckHalf+128,DeckHalf-128);
    const double LookWidth=P.Type==FMotelLayout::Workshop?117.:152.;
    const double LookDepth=Big?Rand.RandRange(225,329):Rand.RandRange(168,242);
    const FBox2D Look=Rectangle(Point(LookU-LookWidth,Inner-LookDepth),Point(LookU+LookWidth,Inner+10));
    P.LookoutMin=FVector(Look.Min,H);P.LookoutMax=FVector(Look.Max,H);
    // Carve a different spanning tree through the workrooms; extra cross-links make circuits.
    // The rear service arcade has separate doors, and a walkable second floor above it.
    for(int i=Edges.Num()-1;i>0;--i)Swap(Edges[i],Edges[Rand.RandRange(0,i)]);
    TArray<int> Set=Zones;
    for(auto& E:Edges)
    {
        if(Set[E.A]!=Set[E.B])
        {
            const int Old=Set[E.B],New=Set[E.A];for(int& Value:Set)if(Value==Old)Value=New;
            E.Open=true;
        }
        else E.Open=Rand.FRand()<.28f;
    }
    for(int x=0;x<P.Columns;++x)Edges.Add({CoreCount-P.Columns+x,CoreCount+x,false,x==0||x==LookCol||x==P.Columns-1||Rand.FRand()<.32f});
    TArray<FVector> Anchors;
    Anchors.Add(P.Origin);
    for(const auto& E:Layout.Entrances)if(E.Room==Room){FVector G=E.Exit;G.Z=0;Anchors.Add(G);}
    for(const auto& E:Layout.Passages)if(E.A==Room||E.B==Room)
    {
        const bool First=E.A==Room;const FVector N=FMotelLayout::Normal(First?E.SideA:(E.SideA^1));
        Anchors.Add((First?E.MouthA:E.MouthB)-N*111.);
        Anchors.Add((First?E.MouthA:E.MouthB)-N*62.);
    }
    if(R.BaySide!=INDEX_NONE)Anchors.Add(Layout.WallPoint(Room,R.BaySide,R.BayOffset)-FMotelLayout::Normal(R.BaySide)*105.);
    const auto AddWall=[&](FVector Start,FVector End,float Height,uint8 Style=0)
    {
        if(FVector::DistSquared2D(Start,End)<65*65)return;
        P.Walls.Add({Start,End,Height,Style});P.Obstacles.Add(Rectangle(Start,End).ExpandBy(10.));
    };
    for(const auto& E:Edges)
    {
        if(E.B<CoreCount && Zones[E.A]==Zones[E.B])continue;
        const int x=E.A%P.Columns,y=E.A/P.Columns;
        const double Lo=E.Along?V[y]:U[x],Hi=E.Along?V[y+1]:U[x+1];
        const auto WallPoint=[&](double S){return E.Along?Point(U[x+1],S):Point(S,V[y+1]);};
        TArray<FVector2D> Cuts;
        const bool OverlookDoor=E.B==CoreCount+LookCol;
        const double Width=OverlookDoor?2*LookWidth+14:Rand.FRandRange(154,218);
        const double Sign=((x+y+(E.Along?1:0)+(ReverseY?1:0))%2)?1.:-1.;
        const double D=OverlookDoor?LookU:FMath::Clamp((Lo+Hi)*.5+Sign*Rand.FRandRange(.17,.31)*(Hi-Lo),Lo+Width*.5+37.,Hi-Width*.5-37.);
        if(E.Open)Cuts.Add({D-Width*.5,D+Width*.5});
        for(const auto& G:Anchors)
        {
            const FVector S=WallPoint(Lo),T=WallPoint(Hi);
            if(DistanceToLine(G,S,T)>132.)continue;
            const double Along=FVector::DotProduct(G-S,(T-S).GetSafeNormal())+Lo;
            Cuts.Add({Along-110.,Along+110.});
        }
        Cuts.Sort([](FVector2D L,FVector2D Rhs){return L.X<Rhs.X;});
        // The service arcade has a masonry dado with a full-height ventilating grille.
        // The doorway under the overlook stays open for both floors.
        const bool Arcade=E.B>=CoreCount;
        const float Height=R.Height;
        Rand.RandRange(283,358); // Retain the established seed stream for furnishings.
        const int FirstWall=P.Walls.Num();
        double Cursor=Lo;
        for(auto Gap:Cuts){const double Stop=FMath::Clamp(Gap.X,Lo,Hi);if(Stop>Cursor)AddWall(WallPoint(Cursor),WallPoint(Stop),Height,Arcade?2:0);Cursor=FMath::Max(Cursor,FMath::Clamp(Gap.Y,Lo,Hi));}
        if(Cursor<Hi)AddWall(WallPoint(Cursor),WallPoint(Hi),Height,Arcade?2:0);
        if(E.Open)
        {
            double Left=Lo,Right=Hi;bool HasLeft=false,HasRight=false;
            const FVector Dir=(WallPoint(Hi)-WallPoint(Lo)).GetSafeNormal2D();
            for(int w=FirstWall;w<P.Walls.Num();++w)
            {
                const double EA=Lo+FVector::DotProduct(P.Walls[w].A-WallPoint(Lo),Dir);
                const double EB=Lo+FVector::DotProduct(P.Walls[w].B-WallPoint(Lo),Dir);
                if(EB<D && EB>Left){Left=EB;HasLeft=true;}
                if(EA>D && EA<Right){Right=EA;HasRight=true;}
            }
            // A cut enlarged by another opening may have lost a jamb. Leave it an open return.
            const bool Framed=HasLeft && HasRight && !Arcade && Right-Left<292.;
            P.Openings.Add({WallPoint(Framed?(Left+Right)*.5:D),E.A,E.B,float(Framed?Right-Left:Width),Framed});
        }
    }
    for(const auto& S:P.Stairs)
    {
        for(int j=1;j<S.Path.Num();++j)
        {
            const FVector L=S.Path[j-1],T=S.Path[j],D=(T-L).GetSafeNormal2D();
            const double Half=FMath::Max(S.Breadth(L),S.Breadth(T))*.5;
            const FVector Cross(-D.Y*Half,D.X*Half,0);
            P.Obstacles.Add(Rectangle(L-Cross,T+Cross));
        }
        if(S.Turn)P.Obstacles.Add(Around(S.Landing,FVector2D(S.Width*.5)));
        Anchors.Add(S.Approach());
    }
    TArray<TPair<FVector,FVector>> Aisles;
    const auto Reserve=[&](FVector A0,FVector B0){Aisles.Emplace(A0,B0);Anchors.Add(A0);Anchors.Add(B0);};
    for(const auto& O:P.Openings)
    {
        const FVector Dir=(P.Cells[O.B].Center-P.Cells[O.A].Center).GetSafeNormal2D();
        const FVector Staging=FMath::Abs(Dir.X)>FMath::Abs(Dir.Y)?FVector(FMath::Sign(Dir.X),0,0):FVector(0,FMath::Sign(Dir.Y),0);
        Reserve(P.Cells[O.A].Center,O.Center-Staging*82.);Reserve(O.Center-Staging*82.,O.Center+Staging*82.);
        Reserve(O.Center+Staging*82.,P.Cells[O.B].Center);
    }
    for(const auto& E:Edges)if(E.B<CoreCount && Zones[E.A]==Zones[E.B])
    {
        const FVector Left=P.Cells[E.A].Center,Right=P.Cells[E.B].Center;
        const FVector D=(Right-Left).GetSafeNormal2D(),Perp(-D.Y,D.X,0);
        const FVector Turn=(Left+Right)*.5+Perp*Rand.FRandRange(125.,182.)*(E.A%2?1.:-1.);
        Reserve(Left,Turn);Reserve(Turn,Right);
    }
    const auto BlocksAisle=[&](const FBox2D& Bounds)
    {
        const auto Expanded=Bounds.ExpandBy(51.);
        return Aisles.ContainsByPredicate([&](const TPair<FVector,FVector>& Line)
        {
            return FMath::LineBoxIntersection(FBox(FVector(Expanded.Min,-1.),FVector(Expanded.Max,1.)),Line.Key,Line.Value,Line.Value-Line.Key);
        });
    };
    P.LowerStation=P.Origin;P.LowerYaw=P.Out.Rotation().Yaw;
    if(P.Type!=FMotelLayout::Diner)
    {
        const bool Cabinet=P.Type==FMotelLayout::Generator;
        const double Depth=Cabinet?42.:4.,Width=Cabinet?50.:79.;
        double Best=-DBL_MAX;
        for(int s=0;s<4;++s)
        {
            const FVector N=FMotelLayout::Normal(s),T=FMotelLayout::Tangent(s),Base=Layout.WallPoint(Room,s);
            if(FVector::DotProduct(N,P.Out)>.9)continue;
            const double Limit=(s<2?R.Half.Y:R.Half.X)-131.;
            for(double u=-Limit;u<=Limit;u+=51.)
            {
                const FVector At=Base+T*u-N*(20.5+Depth);
                if(Gaps.ContainsByPredicate([&](const FWallGap& G)
                {return G.Side==s && FMath::Abs(FVector::DotProduct(At-G.Center,T))<G.Half+Width+33.;}))continue;
                const FBox2D Approach=Rectangle(At-T*100.,At+T*100.-N*(Cabinet?226.:188.));
                if(P.Obstacles.ContainsByPredicate([&](const FBox2D& O){return O.Intersect(Approach);}))continue;
                const double Score=FVector::Dist2D(At,P.UpperStation)-FMath::Abs(u)*.52;
                if(Score<=Best)continue;
                Best=Score;P.LowerStation=At;P.LowerYaw=(-N).Rotation().Yaw;
            }
        }
        const FVector Face=FRotator(0,P.LowerYaw,0).Vector(),Across(-Face.Y,Face.X,0);
        P.Obstacles.Add(Rectangle(P.LowerStation-Face*Depth-Across*Width,P.LowerStation+Face*Depth+Across*Width));
    }
    Anchors.Add(P.LowerStation+FRotator(0,P.LowerYaw,0).Vector()*166.);
    Anchors.Add(P.LowerStation+FRotator(0,P.LowerYaw,0).Vector()*206.);
    for(const auto& Cell:P.Cells)Anchors.Add(Cell.Center);
    for(const auto& Door:P.Openings)Anchors.Add(Door.Center);
    // Landmarks occupy former seams between merged workrooms. Their collision,
    // and the dogleg screens beside them, are part of route generation.
    TArray<FVector> Shared;
    for(const auto& E:Edges)if(E.B<CoreCount && Zones[E.A]==MainZone && Zones[E.B]==MainZone)
        Shared.Add((P.Cells[E.A].Center+P.Cells[E.B].Center)*.5);
    const auto Free=[&](const FBox2D& Foot,double Margin)
    {
        return !BlocksAisle(Foot) && !P.Obstacles.ContainsByPredicate([&](const FBox2D& O){return O.Intersect(Foot.ExpandBy(Margin));}) &&
            !Anchors.ContainsByPredicate([&](FVector A){return Foot.ExpandBy(73.).IsInsideOrOn(FVector2D(A));}) &&
            !Foot.ExpandBy(103.).IsInsideOrOn(FVector2D(P.LowerStation));
    };
    if(Big)
    {
        bool Placed=false;
        const auto TryFeature=[&](FVector At,FVector D,double L,double W)
        {
            const auto Bounds=Around(At,FMath::Abs(D.X)>.5?FVector2D(L,W):FVector2D(W,L));
            if(!Free(Bounds,72.) || !FBox2D(P.Lower+FVector2D(105.),P.Upper-FVector2D(105.)).IsInside(Bounds))return false;
            P.Fixtures.Add({At,Bounds.GetExtent(),uint8(P.Type==FMotelLayout::Workshop?20:21),float(D.Rotation().Yaw)});P.Obstacles.Add(Bounds);
            return true;
        };
        for(int Attempt=0;Attempt<180 && !Placed;++Attempt)
        {
            const FVector Center=Attempt<82 && Shared.Num()?Shared[Attempt%Shared.Num()]:P.Cells[Rand.RandRange(0,CoreCount-1)].Center;
            const FVector At=Center+P.Axis*Rand.FRandRange(-191,191)+P.Out*Rand.FRandRange(-129,129);
            const bool Along=Attempt%3!=1;
            const FVector D=Along?P.Axis:P.Out;
            const bool Motor=P.Type==FMotelLayout::Workshop;
            const double L=Motor?Rand.FRandRange(180,203):Rand.FRandRange(47,55),W=Motor?Rand.FRandRange(81,91):39.;
            Placed=TryFeature(At,D,L,W);
        }
        for(int i=0;i<CoreCount && !Placed;++i)
        {
            const FBox2D& Bounds=P.Cells[i].Bounds;
            const bool Motor=P.Type==FMotelLayout::Workshop;
            for(double x=Bounds.Min.X+95;x<Bounds.Max.X-90&&!Placed;x+=47)
                for(double y=Bounds.Min.Y+95;y<Bounds.Max.Y-90&&!Placed;y+=47)
                    for(FVector D:{P.Axis,P.Out})if(TryFeature({x,y,0},D,Motor?180.:48.,Motor?78.:39.)){Placed=true;break;}
        }
    }
    for(int i=0;i<CoreCount;++i)
    {
        const auto& Cell=P.Cells[i];const double SX=Rotate?Cell.Bounds.GetExtent().Y:Cell.Bounds.GetExtent().X;
        const double SY=Rotate?Cell.Bounds.GetExtent().X:Cell.Bounds.GetExtent().Y;
        for(int f=0;f<(Big && i%3==0?3:2);++f)
        {
            for(int Try=0;Try<12;++Try)
            {
                const int Corner=Rand.RandRange(0,3);
                const double OffsetU=(Corner&1?1.:-1.)*(SX-106),OffsetV=(Corner&2?1.:-1.)*(SY-91);
                const FVector At=Cell.Center+P.Axis*OffsetU+P.Out*OffsetV;
                const double Long=FMath::Clamp(SX*.36,69.,126.);
                const FVector2D Half=Rotate?FVector2D(42.,Long):FVector2D(Long,42.);
                const FBox2D Foot=Around(At,Half);
                if(BlocksAisle(Foot))continue;
                if(P.Obstacles.ContainsByPredicate([&](const FBox2D& O){return O.Intersect(Foot.ExpandBy(24.));}))continue;
                if(Anchors.ContainsByPredicate([&](const FVector& G){return Foot.ExpandBy(111.).IsInside(FVector2D(G));}))continue;
                if(FVector::Dist2D(At,P.LowerStation)<230.)continue;
                const int Model=(RolesOrder[i%12]+f*3)%7;
                P.Fixtures.Add({At,Half,uint8(Model),float(P.Axis.Rotation().Yaw)+(Corner&2?180.f:0.f)});
                P.Obstacles.Add(Foot);break;
            }
        }
    }
    P.BakeRoutes(Anchors);
    P.Platforms={{P.DeckMin,P.DeckMax},{P.LookoutMin,P.LookoutMax}};
    P.BuildPlatformEdges(R);
    return P;
}

uint32 FMotelInterior::Fingerprint() const
{
    uint32 H=Type+131*Columns;
    for(const auto& W:Walls){H=HashCombineFast(H,GetTypeHash(FIntPoint(FMath::RoundToInt(W.A.X-Origin.X),FMath::RoundToInt(W.A.Y-Origin.Y))));H=HashCombineFast(H,GetTypeHash(FIntPoint(FMath::RoundToInt(W.B.X-Origin.X),FMath::RoundToInt(W.B.Y-Origin.Y))));}
    for(const auto& C:Cells)H=HashCombineFast(H,GetTypeHash(C.Role));
    return H;
}
void FMotelInterior::Vantage(FVector& Floor,FVector& Look) const
{
    if(IsDistinct()){Floor=ViewFloor;Look=ViewTarget;return;}
    Floor=(LookoutMin+LookoutMax)*.5+Out*26.;
    Look=Origin-Axis*95.+FVector(0,0,122);
}
