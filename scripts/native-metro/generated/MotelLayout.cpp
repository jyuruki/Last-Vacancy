#include "MotelLayout.h"
#include "MotelDestination.h"

namespace
{
    const FIntPoint Steps[4]={{-1,0},{1,0},{0,-1},{0,1}};
    const FVector2D Sizes[]={{770,540},{1285,1035},{1325,1050},{505,367},{995,715},{1710,1365},{1690,1340},{461,344},{903,610},{617,422},{432,337},{503,405}};
    int SideBetween(FIntPoint A,FIntPoint B){for(int i=0;i<4;++i)if(A+Steps[i]==B)return i;return INDEX_NONE;}
    int FindSlot(const TArray<FMotelLayout::FRoom>& Rooms,FIntPoint P){return Rooms.IndexOfByPredicate([&](const auto& R){return R.Slot==P;});}
    float AxisHalf(const FMotelLayout::FRoom& R,int S){return S<2?R.Half.X:R.Half.Y;}
    float AlongHalf(const FMotelLayout::FRoom& R,int S){return S<2?R.Half.Y:R.Half.X;}
}
FVector FMotelLayout::Normal(int S){return FVector(Steps[S].X,Steps[S].Y,0);}
FVector FMotelLayout::Tangent(int S){return S<2?FVector::RightVector:FVector::ForwardVector;}
FVector FMotelLayout::WallPoint(int R,int S,float Offset) const
{return Rooms[R].Center+Normal(S)*AxisHalf(Rooms[R],S)+Tangent(S)*Offset;}
int FMotelLayout::PassageOn(int R,int S) const
{return Passages.IndexOfByPredicate([&](const auto& E){return (E.A==R && E.SideA==S)||(E.B==R && (E.SideA^1)==S);});}

double FMotelLayout::FPassage::Length() const
{
    double Sum=0;for(int i=1;i<Path.Num();++i)Sum+=FVector::Dist2D(Path[i-1],Path[i]);return Sum;
}
FVector FMotelLayout::FPassage::Section(double Distance,float* OutHalfWidth) const
{
    for(int i=1;i<Path.Num();++i)
    {
        const double End=DepthOf(Path[i]);
        if(Distance>End && i+1<Path.Num())continue;
        const double Begin=DepthOf(Path[i-1]);
        const double T=FMath::Clamp((Distance-Begin)/FMath::Max(1.,End-Begin),0.,1.);
        if(OutHalfWidth)*OutHalfWidth=FMath::Lerp(Widths[i-1],Widths[i],static_cast<float>(T));
        return FMath::Lerp(Path[i-1],Path[i],T);
    }
    if(OutHalfWidth)*OutHalfWidth=HalfWidth;return MouthA;
}
const TCHAR* FMotelLayout::FPassage::Name() const
{
    static const TCHAR* Names[]={TEXT("swing doors"),TEXT("receiving shutter"),TEXT("covered walk"),TEXT("delivery yard")};
    return Names[Style];
}

void FMotelLayout::FitAdjoiningParcels(int32 Count,int32 Anchor)
{
    // A column shares its two street lines; a row shares its two cross streets.
    // Aligning faces this way keeps optional loop doors as short as tree edges.
    constexpr double Sill=76.;
    const FVector Fixed=Rooms[Anchor].Center;
    for(int Axis=0;Axis<2;++Axis)
    {
        TMap<int,double> Half,Center;
        int Low=0,High=0;
        const auto Lot=[&](int I){return Axis==0?Rooms[I].Slot.X:Rooms[I].Slot.Y;};
        for(int I=0;I<Count;++I)
        {
            const int K=Lot(I);
            Low=FMath::Min(Low,K);High=FMath::Max(High,K);
            double& Width=Half.FindOrAdd(K);
            Width=FMath::Max(Width,Rooms[I].Half[Axis]);
        }
        // The original office has fixed west and south exits, even when a larger
        // building shares its row or column. Pin those two lot lines to the office.
        Center.Add(0,Fixed[Axis]+Half[0]-Rooms[Anchor].Half[Axis]);
        for(int K=1;K<=High;++K)Center.Add(K,Center[K-1]+Half[K-1]+Sill+Half[K]);
        for(int K=-1;K>=Low;--K)Center.Add(K,Center[K+1]-Half[K+1]-Sill-Half[K]);
        for(int I=0;I<Count;++I)if(I!=Anchor)
        {
            Rooms[I].Center[Axis]=Center[Lot(I)];
            Rooms[I].Half[Axis]=Half[Lot(I)];
        }
    }
}

FMotelLayout FMotelLayout::Generate(int32 Seed,bool AdjoiningCore)
{
    if(IsAtlas(Seed))return BuildAtlas(Seed);
    if(IsNatureSeed(Seed))return BuildNature(Seed);
    if(IsMallSeed(Seed))return BuildMall(Seed);
    if(HasRandomOpening(Seed) && IsFerrySeed(Seed))
    {
        FMotelLayout Best;
        for(int Attempt=0;Attempt<12;++Attempt)
        {
            const uint32 Core=IsStandardSite(Seed)?0xb2001247u:uint32(Seed);
            auto Site=GeneratedWaterfront(int32(Core+uint32(Attempt)*65537u),IsAdjoiningSeed(Seed));
            if(Site.ExpandDistricts(Seed)){Site.ChooseOpening(Seed);return Site;}
            if(Site.Rooms.Num()>Best.Rooms.Num())Best=MoveTemp(Site);
        }
        Best.ChooseOpening(Seed);return Best;
    }
    if(IsFerrySeed(Seed))
    {
        auto Site=FerryTerminal();Site.ExpandDistricts(Seed);return Site;
    }
    if(Seed && IsExpandedSeed(Seed))
    {
        // A tightly packed small site can have too few usable exterior facades.
        // Try another repeatable core so the destinations attach through
        // independent starting buildings, with direct exits and shortcuts.
        for(int Attempt=0;Attempt<32;++Attempt)
        {
            const uint32 CoreSeed=IsStandardSite(Seed)?0x1247u:uint32(Seed);
            const int Core=FMath::Max(1,int((CoreSeed+uint32(Attempt)*65537u)&0xffffffu));
            auto Site=Generate(Core,IsAdjoiningSeed(Seed));if(Site.ExpandDistricts(Seed)){Site.ChooseOpening(Seed);return Site;}
        }
        auto Site=Generate(41,IsAdjoiningSeed(Seed));Site.ExpandDistricts(Seed);Site.ChooseOpening(Seed);return Site;
    }
    FMotelLayout L;
    FRandomStream Random(Seed?Seed:19610917);
    TArray<FIntPoint> Pairs;
    const auto Add=[&](FIntPoint Pos,uint8 Type,int Parent)
    {
        const int New=L.Rooms.AddDefaulted();
        L.Rooms[New].Slot=Pos;L.Rooms[New].Module=Type;
        if(Parent!=INDEX_NONE)Pairs.Add({Parent,New});
    };
    Add({0,0},Office,INDEX_NONE);
    if(!Seed)
    {
        Add({-1,0},Laundry,0);Add({0,-1},Guest,0);Add({-2,0},Diner,1);Add({-1,-1},Court,1);
        Add({1,-1},IceHouse,2);Add({-2,1},Generator,3);Add({-2,-1},Workshop,4);
        Add({0,-2},Arcade,2);Add({-1,-2},Pool,8);Add({-3,0},Linen,3);Add({-3,-1},Store,7);
        Pairs.Append({FIntPoint(4,9),FIntPoint(10,11)});
    }
    else
    {
        const int Count=Random.RandRange(8,12);
        TArray<uint8> Contents={Laundry,Generator,Guest,Court,Workshop,Diner,IceHouse};
        TArray<uint8> Extras={Pool,Arcade,Linen,Store};
        for(int i=Extras.Num()-1;i>0;--i)Swap(Extras[i],Extras[Random.RandRange(0,i)]);
        for(int i=0;Contents.Num()<Count-1;++i)Contents.Add(Extras[i]);
        for(int i=Contents.Num()-1;i>0;--i)Swap(Contents[i],Contents[Random.RandRange(0,i)]);
        // Grow a connected building into free parcels. Some runs sprawl down the road;
        // others wrap around courts and produce optional shortcuts wherever two wings meet.
        const bool Sprawling=Random.FRand()<.38f;
        const auto Degree=[&](int Room)
        {int N=0;for(FIntPoint Edge:Pairs)if(Edge.X==Room||Edge.Y==Room)++N;return N;};
        for(uint8 Type:Contents)
        {
            TArray<FIntPoint> Frontier;
            for(int r=0;r<L.Rooms.Num();++r)for(int s=0;s<4;++s)
            {
                if((r==0 && s!=0 && s!=2) || Degree(r)>=3)continue;
                const FIntPoint P=L.Rooms[r].Slot+Steps[s];
                if(FindSlot(L.Rooms,P)!=INDEX_NONE || FMath::Abs(P.X)>5 || FMath::Abs(P.Y)>5)continue;
                int Contacts=0;for(FIntPoint D:Steps)Contacts+=FindSlot(L.Rooms,P+D)!=INDEX_NONE;
                const int Weight=1+(Sprawling?(r==L.Rooms.Num()-1?5:0):2*Contacts);
                for(int w=0;w<Weight;++w)Frontier.Add({r,s});
            }
            const FIntPoint Choice=Frontier[Random.RandRange(0,Frontier.Num()-1)];
            Add(L.Rooms[Choice.X].Slot+Steps[Choice.Y],Type,Choice.X);
        }
        TArray<FIntPoint> Shortcuts;
        for(int a=0;a<L.Rooms.Num();++a)for(int b=a+1;b<L.Rooms.Num();++b)
        {
            const int S=SideBetween(L.Rooms[a].Slot,L.Rooms[b].Slot);
            if(S==INDEX_NONE || (a==0 && S!=0 && S!=2) || Pairs.Contains(FIntPoint(a,b)) || Degree(a)>=3 || Degree(b)>=3)continue;
            Shortcuts.Add({a,b});
            if(Random.FRand()<=.63f)Pairs.Add({a,b});
        }
        // If two unused frontages already meet, offer at least one optional return route.
        if(Pairs.Num()==L.Rooms.Num()-1 && !Shortcuts.IsEmpty())
            Pairs.Add(Shortcuts[Random.RandRange(0,Shortcuts.Num()-1)]);
    }
    constexpr int Origin=6;
    double PX[13]={},PY[13]={},Column[13]={},Row[13]={};
    // Reserve independent parcels first. A door near a shared wall can then grow
    // that one face to the property line without pushing any other room aside.
    for(auto& R:L.Rooms)
    {
        if(R.Module!=Office)
        {
            R.Half=Sizes[R.Module];
            R.Half.X=FMath::GridSnap(R.Half.X*Random.FRandRange(.90f,1.12f),5.);
            R.Half.Y=FMath::GridSnap(R.Half.Y*Random.FRandRange(.90f,1.12f),5.);
            const bool Tall=R.Module==Diner||R.Module==Workshop||R.Module==Laundry||R.Module==Generator;
            R.Height=Tall?Random.RandRange(566,642):R.Module==Court||R.Module==Pool?520:Random.RandRange(310,455);
        }
        Column[Origin+R.Slot.X]=FMath::Max(Column[Origin+R.Slot.X],R.Half.X);
        Row[Origin+R.Slot.Y]=FMath::Max(Row[Origin+R.Slot.Y],R.Half.Y);
    }
    if(AdjoiningCore)
    {
        const auto Original=L.Rooms;
        L.FitAdjoiningParcels(L.Rooms.Num(),0);
        for(int I=1;I<L.Rooms.Num();++I)
        {
            // A suite with doors on its east/west walls only can keep its
            // authored depth. Only stretch a facade when it actually meets a room.
            bool NeedsSpan[2]={false,false};
            for(const auto& Pair:Pairs)
            {
                if(Pair.X!=I && Pair.Y!=I)continue;
                const int Other=Pair.X==I?Pair.Y:Pair.X;
                const bool AcrossX=L.Rooms[Other].Slot.X!=L.Rooms[I].Slot.X;
                NeedsSpan[AcrossX?0:1]=true;
                if(Other==0)NeedsSpan[AcrossX?1:0]=true;
            }
            for(int Axis=0;Axis<2;++Axis)if(!NeedsSpan[Axis])L.Rooms[I].Half[Axis]=Original[I].Half[Axis];
        }
    }
    for(int i=1;!AdjoiningCore && i<=6;++i)for(int Sign:{-1,1})
    {
        const int At=Origin+i*Sign,Prev=At-Sign;
        PX[At]=PX[Prev]+Sign*(Column[At]+Column[Prev]+Random.RandRange(740,1110));
        PY[At]=PY[Prev]+Sign*(Row[At]+Row[Prev]+Random.RandRange(735,1060));
    }
    TArray<FBox2D> Bounds;
    for(auto& R:L.Rooms)
    {
        if(!AdjoiningCore)R.Center={PX[Origin+R.Slot.X],PY[Origin+R.Slot.Y],0};
        const FVector2D C(R.Center.X,R.Center.Y);
        Bounds.Add(FBox2D(C-R.Half,C+R.Half));
    }
    int Seam=INDEX_NONE;
    for(int k=Pairs.Num()-1;k>=0;--k)if(Pairs[k].X!=0 && Pairs[k].Y!=0){Seam=k;break;}
    for(int k=0;k<Pairs.Num();++k)
    {
        const auto& Pair=Pairs[k];const auto& A=L.Rooms[Pair.X];const auto& B=L.Rooms[Pair.Y];
        FPassage E;E.A=Pair.X;E.B=Pair.Y;E.SideA=SideBetween(A.Slot,B.Slot);
        if(k==0 || k==Seam)E.Style=Threshold;
        else if(k==1)E.Style=ServiceShutter;
        else if(k==2)E.Style=DeliveryYard;
        else if(k==3)E.Style=Breezeway;
        else
        {
            const int Roll=Random.RandRange(0,8);
            const bool Service=A.Module==Workshop||B.Module==Workshop||A.Module==Generator||B.Module==Generator||A.Module==Store||B.Module==Store;
            E.Style=Roll<3?Threshold:Roll<5?(Service?ServiceShutter:Breezeway):Roll<7?Breezeway:DeliveryYard;
        }
        E.Outside=E.Style>=Breezeway;
        E.HalfWidth=E.Style==Threshold?Random.RandRange(104,121):E.Style==ServiceShutter?Random.RandRange(133,156):Random.RandRange(133,185);
        if(AdjoiningCore)
        {
            E.Style=k%3?Threshold:ServiceShutter;E.Outside=false;E.HalfWidth=112.;
            L.Passages.Add(E);continue;
        }
        const bool X=E.SideA<2;const int Axis=X?0:1;
        const double Sign=E.SideA%2?1.:-1.;
        const double MarginA=X?Column[Origin+A.Slot.X]:Row[Origin+A.Slot.Y];
        const double MarginB=X?Column[Origin+B.Slot.X]:Row[Origin+B.Slot.Y];
        const double CenterDistance=FMath::Abs(B.Center[Axis]-A.Center[Axis]);
        const double Barrier=A.Center[Axis]+Sign*(MarginA+(CenterDistance-MarginA-MarginB)*.5);
        const double Gap=E.Style==Threshold?Random.RandRange(75,148):E.Style==ServiceShutter?Random.RandRange(252,515):E.Style==Breezeway?Random.RandRange(572,1025):Random.RandRange(860,1610);
        auto Grow=[&](int Index,double Direction)
        {
            if(L.Rooms[Index].Module==Office)return;
            double& Face=Direction>0?Bounds[Index].Max[Axis]:Bounds[Index].Min[Axis];
            const double Desired=Barrier-Direction*Gap*.5;
            Face+=Direction*FMath::Max(0.,Direction*(Desired-Face));
        };
        Grow(E.A,Sign);Grow(E.B,-Sign);L.Passages.Add(E);
    }
    for(int r=1;!AdjoiningCore && r<L.Rooms.Num();++r)
    {
        auto& Room=L.Rooms[r];const auto C=Bounds[r].GetCenter();Room.Center={C.X,C.Y,0};
        const FVector2D Extent=Bounds[r].GetExtent();
        const bool Major=Room.Module==Workshop||Room.Module==Diner||Room.Module==Laundry||Room.Module==Generator;
        // Compact guest suites, ice rooms and stores slide within their parcels.
        // Keep old fixtures at motel scale even when a neighbouring workshop is very large.
        if(Major)Room.Half=Extent;
        else Room.Half={FMath::Min(Extent.X,Room.Half.X*1.23),FMath::Min(Extent.Y,Room.Half.Y*1.23)};
    }
    for(auto& E:L.Passages)
    {
        const auto& A=L.Rooms[E.A];const auto& B=L.Rooms[E.B];
        const FVector T=Tangent(E.SideA),N=Normal(E.SideA);
        const double AT=FVector::DotProduct(A.Center,T),BT=FVector::DotProduct(B.Center,T);
        E.MouthA=L.WallPoint(E.A,E.SideA);E.MouthB=L.WallPoint(E.B,E.SideA^1);
        const double D=E.Depth();
        if(E.Style==Threshold && D>210)
        {
            // An office built back from its lot edge opens onto a covered guest walk.
            E.Style=Breezeway;E.Outside=true;
        }
        const bool OfficePocket=A.Module==Office && E.SideA==0;
        if(D<335 || FMath::Abs(BT-AT)>D*.53 || (OfficePocket && D<1000))
        {
            const auto Priority=[](uint8 Type){return Type==Office?4:Type==Pool||Type==Guest?3:
                Type==Diner||Type==Workshop||Type==Laundry||Type==Generator?0:1;};
            const int First=Priority(A.Module),Second=Priority(B.Module);
            const double Shared=First==Second?(AT+BT)*.5:(First>Second?AT:BT);
            const double LimitA=AlongHalf(A,E.SideA)-E.HalfWidth-114,LimitB=AlongHalf(B,E.SideA)-E.HalfWidth-114;
            const double Lo=FMath::Max(AT-LimitA,BT-LimitB),Hi=FMath::Min(AT+LimitA,BT+LimitB);
            // Staggered compact suites can have no overlapping frontage. Each terminal
            // then stays on its own wall, and the approach turns between the two faces.
            const double Use=Lo<=Hi?FMath::Clamp(Shared,Lo,Hi):(Lo+Hi)*.5;
            const double Blend=(D<335 || OfficePocket)?1.:FMath::Clamp(1.-D*.45/FMath::Max(1.,FMath::Abs(BT-AT)),0.,1.);
            E.MouthA+=T*FMath::Clamp((Use-AT)*Blend,-LimitA,LimitA);
            E.MouthB+=T*FMath::Clamp((Use-BT)*Blend,-LimitB,LimitB);
        }
        E.GateDepth=static_cast<float>(FMath::Min(32.,D*.16));
        // Leave both facade openings square. Between them the walkway only shifts
        // when one building actually sits farther along the frontage than the other.
        const double Landing=FMath::Min(68.,D*.21);
        // When two short facades barely overlap, the width measured along the
        // wall overstates the usable width perpendicular to a diagonal walk.
        const double Run=D-2.*Landing;
        const double MA=FVector::DotProduct(E.MouthA,T),MB=FVector::DotProduct(E.MouthB,T);
        const double Offset=FMath::Abs(MB-MA);
        if(Offset>Run*.72 && (E.HalfWidth-47.)*Run/FMath::Sqrt(Run*Run+Offset*Offset)<55.)
        {
            const double Dir=MB>MA?1.:-1.;
            const double LimitA=AlongHalf(A,E.SideA)-E.HalfWidth-65.,LimitB=AlongHalf(B,E.SideA)-E.HalfWidth-65.;
            const double RoomA=A.Module==Office?0.:FMath::Max(0.,LimitA-(MA-AT)*Dir);
            const double RoomB=FMath::Max(0.,LimitB+(MB-BT)*Dir);
            const double Need=Offset-Run*.72;
            const double MoveA=FMath::Min(RoomA,FMath::Max(Need*.5,Need-RoomB));
            E.MouthA+=T*(Dir*MoveA);
            E.MouthB-=T*(Dir*FMath::Min(RoomB,Need-MoveA));
        }
        E.Path={E.MouthA,E.MouthA+N*Landing,E.MouthB-N*Landing,E.MouthB};
        E.Widths.Init(E.HalfWidth,E.Path.Num());
        const double CornerWidth=47.+55.*FVector::Dist2D(E.Path[1],E.Path[2])/Run;
        E.Widths[1]=E.Widths[2]=FMath::Max(E.HalfWidth,float(CornerWidth));

    }
    for(int r=0;r<L.Rooms.Num();++r)
    {
        FRoom& R=L.Rooms[r];
        if(r && (R.Module==Guest || R.Module==Diner || R.Module==Workshop || Random.FRand()<.57f))
        {
            TArray<int> Free;
            int FreeFaces=0;
            for(int s=0;s<4;++s)if(L.PassageOn(r,s)==INDEX_NONE){++FreeFaces;if(FindSlot(L.Rooms,R.Slot+Steps[s])==INDEX_NONE)Free.Add(s);}
            if(Free.Num() && FreeFaces>=2)
            {
                R.BaySide=Free[Random.RandRange(0,Free.Num()-1)];
                R.BayHalf=FMath::Min(float(AlongHalf(R,R.BaySide)*.50),float(Random.RandRange(168,280)));
                R.BayOffset=Random.RandRange(-1,1)*(AlongHalf(R,R.BaySide)-R.BayHalf)*.48f;
                R.BayDepth=Random.RandRange(175,321);
            }
        }
        const auto Entrance=[&](int S,float Offset,bool Window)
        {
            FEntrance H;H.Room=r;H.Side=S;H.Offset=Offset;H.Window=Window;H.Hand=r==0?-1:(Offset>0?-1:1);
            const int Neighbor=FindSlot(L.Rooms,R.Slot+Steps[S]);
            if(Neighbor!=INDEX_NONE)
            {
                const FRoom& Other=L.Rooms[Neighbor];
                const double Gap=FMath::Abs(FVector::DotProduct(Other.Center-R.Center,Normal(S)))-AxisHalf(R,S)-AxisHalf(Other,S);
                H.Depth=FMath::Min(300.f,float(Gap*.45));
            }
            H.Threshold=L.WallPoint(r,S,Offset)+FVector(0,0,90);
            // The generator's service aisle runs behind the stair flights. Exit into
            // the aisle centre, so a new arrival can turn along either side of it.
            const double ArrivalDepth=R.Module==Generator?92.:160.;
            H.Exit=H.Threshold-Normal(S)*ArrivalDepth;
            H.Hidden=H.Threshold+Normal(S)*(H.Depth*.38)+Tangent(S)*H.Hand*177.;
            L.Entrances.Add(H);
        };
        if(r==0)
        {
            // A staggered west walk can use the office's usual service-door
            // frontage. In that case the unseen vestibule opens on the free
            // north wall, clear of the key counter, rifle mount and revive unit.
            bool WestFree=true;
            const int Walk=L.PassageOn(0,0);
            if(Walk!=INDEX_NONE)
            {
                const auto& P=L.Passages[Walk];
                const double Back=FMath::Min(300.,P.Depth()*.45)+18.;
                for(double At:{0.,FMath::Min(Back,P.DepthOf(P.Path[1])),Back})
                {
                    float Width=0;const FVector Center=P.Section(At,&Width);
                    if(Center.Y-Width-20.<-225.){WestFree=false;break;}
                }
            }
            Entrance(1,-359,true);
            if(WestFree)Entrance(0,-315,false);else Entrance(3,-481,false);
            Entrance(1,364,true);
            continue;
        }
        // Side elevations keep the arrival route out of the furnishing bays.
        int Best=INDEX_NONE;float Score=-999;
        for(int s=0;s<4;++s)
        {
            if(s==R.BaySide)continue;
            const int E=L.PassageOn(r,s);
            const float Available=AlongHalf(R,s);
            if(E!=INDEX_NONE && Available<L.Passages[E].HalfWidth+167)continue;
            const int Neighbour=FindSlot(L.Rooms,R.Slot+Steps[s]);
            const float V=(s<2?13.f:0.f)+(E==INDEX_NONE?80.f:0.f)+
                (Neighbour==INDEX_NONE?64.f:0.f)+Random.FRandRange(0,5);
            if(V>Score){Best=s;Score=V;}
        }
        if(Best==INDEX_NONE)Best=0;
        const int Edge=L.PassageOn(r,Best);
        float Offset=0;
        if(Edge!=INDEX_NONE)
        {
            const auto& E=L.Passages[Edge];const auto Mouth=E.A==r?E.MouthA:E.MouthB;
            const double DoorOffset=FVector::DotProduct(Mouth-R.Center,Tangent(Best));
            Offset=DoorOffset+(DoorOffset>0?-1:1)*(E.HalfWidth+122);
        }
        Entrance(Best,Offset,(r%3)!=0);
        if(R.Module==Generator)
        {
            // The generator hall can be defended with a single paid door open.
            // Give it attacks from separate elevations, even when the lot is landlocked.
            TSet<int> UsedFaces={Best};
            for(int Extra=0;Extra<2;++Extra)
            {
                int Chosen=INDEX_NONE;double Pick=0.,Top=-DBL_MAX;
                for(int Side=0;Side<4;++Side)
                {
                    const int Link=L.PassageOn(r,Side);
                    const FVector T=Tangent(Side);
                    const double Along=AlongHalf(R,Side);
                    const int Neighbor=FindSlot(L.Rooms,R.Slot+Steps[Side]);
                    if(Neighbor!=INDEX_NONE)
                    {
                        const auto& Other=L.Rooms[Neighbor];
                        const double Gap=FMath::Abs(FVector::DotProduct(Other.Center-R.Center,Normal(Side)))-AxisHalf(R,Side)-AxisHalf(Other,Side);
                        if(Gap<315.)continue;
                    }
                    for(double Fraction:{0.,-.48,.48,-.72,.72})
                    {
                        const double Position=FMath::Clamp(Along*Fraction,-Along+280.,Along-280.);
                        if(R.BaySide==Side && FMath::Abs(Position-R.BayOffset)<R.BayHalf+295.)continue;
                        if(Link!=INDEX_NONE)
                        {
                            const auto& P=L.Passages[Link];
                            const FVector M=P.A==r?P.MouthA:P.MouthB;
                            if(FMath::Abs(Position-FVector::DotProduct(M-R.Center,T))<P.HalfWidth+405.)continue;
                        }
                        const FVector Threshold=L.WallPoint(r,Side,Position);
                        double Separation=DBL_MAX;
                        for(const auto& H:L.Entrances)if(H.Room==r)
                            Separation=FMath::Min(Separation,FVector::Dist2D(Threshold,H.Threshold));
                        if(Separation<570.)continue;
                        const double ScoreIn=(UsedFaces.Contains(Side)?0.:6000.)+(Neighbor==INDEX_NONE?280.:0.)
                            +FMath::Min(Separation,3200.)-.32*FMath::Abs(Position);
                        if(ScoreIn>Top){Top=ScoreIn;Chosen=Side;Pick=Position;}
                    }
                }
                if(Chosen==INDEX_NONE)break;
                Entrance(Chosen,Pick,Extra==0);UsedFaces.Add(Chosen);
            }
        }
    }
    if(!Seed)L.ExpandDistricts(Seed);
    return L;
}

void FMotelLayout::ChooseOpening(int32 Seed)
{
    if(!HasRandomOpening(Seed))return;
    if(IsAdjoiningSeed(Seed))
    {
        // Some hatches share a party wall with a newly added wing. Each hatch
        // owns its half of the wall cavity, including the lateral spawn pocket.
        for(auto& H:Entrances)
        {
            const FVector N=Normal(H.Side),T=Tangent(H.Side);
            for(int I=0;I<Rooms.Num();++I)
            {
                if(I==H.Room)continue;
                const auto& Other=Rooms[I];
                if(FMath::Abs(Other.Center.Z-Rooms[H.Room].Center.Z)>250.)continue;
                const FVector Delta=Other.Center-H.Threshold;
                const double Along=FVector::DotProduct(Delta,T)-H.Hand*71.;
                if(FMath::Abs(Along)>AlongHalf(Other,H.Side)+166.)continue;
                const double Gap=FVector::DotProduct(Delta,N)-AxisHalf(Other,H.Side);
                if(Gap>=0. && Gap<H.Depth*2.+12.)H.Depth=FMath::Min(H.Depth,float(FMath::Max(12.,Gap*.5-4.)));
            }
            H.Hidden=H.Threshold+N*(H.Depth*.38)+T*(H.Hand*177.);
        }
    }
    TArray<int> Candidates;
    for(int I=0;I<Rooms.Num();++I)
    {
        const auto& R=Rooms[I];
        if(IsShip(R.Module) || MotelDestination::Rare(R.District))continue;
        int Doors=0;
        for(const auto& E:Entrances)Doors+=E.Room==I;
        if(Doors>=3)Candidates.Add(I);
    }
    FRandomStream Random(uint32(Seed)*747796405u+2891336453u);
    if(!Candidates.IsEmpty())StartingRoom=Candidates[Random.RandRange(0,Candidates.Num()-1)];
}

const TCHAR* FMotelLayout::Name(uint8 Module)
{
    static const TCHAR* Names[]={TEXT("Front Office"),TEXT("Laundry"),TEXT("Generator Room"),TEXT("Room 12"),TEXT("Motor Court"),TEXT("Service Garage"),TEXT("Night Owl Diner"),TEXT("Ice House"),TEXT("Pool Terrace"),TEXT("Penny Arcade"),TEXT("Linen Stores"),TEXT("Freight Depot")};
    static const TCHAR* Terminal[]={TEXT("Departure Hall"),TEXT("Baggage Reclaim"),TEXT("Shore Power"),
        TEXT("Boarding Concourse"),TEXT("Mail Shed"),TEXT("Customs Inspection"), TEXT("Passenger Saloon"), TEXT("Engine Room"), TEXT("Wheelhouse")};
    if(Module>=DepartureHall && Module<=Wheelhouse)return Terminal[Module-DepartureHall];
    if(Module==MotelWing)return TEXT("Motel Annex");
    if(Module==FerryWing)return TEXT("Harbor Quarter");
    if(Module==NatureWing)return TEXT("Timberline Trail");
    if(Module==MallWing)return TEXT("Galleria");
    return Names[FMath::Clamp<int32>(Module,0,11)];
}
int FMotelLayout::InPassage(FVector P) const
{
    const bool Mall=!Rooms.IsEmpty() && Rooms[0].Module==MallWing;
    for(int i=0;i<Passages.Num();++i)
    {
        const auto& E=Passages[i];
        const double Along=E.DepthOf(P);
        if(Along<0 || Along>E.Depth())continue;
        float Width=0;const FVector Center=E.Section(Along,&Width);
        // A promenade can pass directly beneath a public skybridge.
        if((Mall || (!Rooms.IsEmpty() && Rooms[0].Module>=ImpossibleHotel)) && (P.Z<Center.Z-45. || P.Z>Center.Z+315.))continue;
        if(FMath::Abs(FVector::DotProduct(P-Center,Tangent(E.SideA)))<=Width+12)return i;
    }
    return INDEX_NONE;
}
int FMotelLayout::At(FVector P) const
{
    const int E=InPassage(P);
    if(E!=INDEX_NONE){const auto& V=Passages[E];return V.DepthOf(P)<V.GateDepth?V.A:V.B;}
    double Nearest=DBL_MAX;int Out=0;
    for(int i=0;i<Rooms.Num();++i)
    {
        const auto& R=Rooms[i];const FVector D=P-R.Center;
        const double X=FMath::Max(0.,FMath::Abs(D.X)-R.Half.X),Y=FMath::Max(0.,FMath::Abs(D.Y)-R.Half.Y);
        const double Level=(R.Module==TowerFloor || R.RailLevel!=INDEX_NONE)?FMath::Max3(0.,-D.Z-25.,D.Z-R.Height-50.):0.;
        const double Dist=X*X+Y*Y+Level*Level;if(Dist<Nearest){Out=i;Nearest=Dist;}
    }return Out;
}
bool FMotelLayout::BetweenMetroStations(FVector Point,int Room,int Passage) const
{
    if(!Rooms.IsValidIndex(Room) || Rooms[Room].MetroTheme<0 || Passage!=INDEX_NONE)return false;
    const auto& R=Rooms[Room];
    const FVector2D Delta=FVector2D(Point-R.Center).GetAbs();
    // A standing passenger can briefly lose their movement base while jumping.
    // Nearest-room lookup alone would misidentify kilometres of track as platform.
    return Delta.X>R.Half.X+200. || Delta.Y>R.Half.Y+200.;
}
int FMotelLayout::Connection(int A,int B) const
{return Passages.IndexOfByPredicate([&](const auto& E){return (E.A==A&&E.B==B)||(E.A==B&&E.B==A);});}
int FMotelLayout::NextRoom(int From,int To,const FMotelPassageMask& Allowed) const
{
    if(From==To)return To;
    if(!Rooms.IsValidIndex(From) || !Rooms.IsValidIndex(To))return INDEX_NONE;
    TArray<int,TInlineAllocator<32>> Queue,First;
    Queue.SetNumUninitialized(Rooms.Num());First.Init(INDEX_NONE,Rooms.Num());
    int Head=0,Tail=1;Queue[0]=From;First[From]=From;
    while(Head<Tail){int R=Queue[Head++];for(int e=0;e<Passages.Num();++e)
    {
        if(!Allowed.Has(e))continue;const auto& P=Passages[e];int Other=P.A==R?P.B:P.B==R?P.A:INDEX_NONE;
        if(Other==INDEX_NONE||First[Other]!=INDEX_NONE)continue;
        First[Other]=R==From?Other:First[R];if(Other==To)return First[Other];Queue[Tail++]=Other;
    }}return INDEX_NONE;
}
FString FMotelLayout::Signature() const
{
    uint32 H=2166136261u;const auto Mix=[&](int V){H=(H^uint32(V))*16777619u;};
    for(const auto& R:Rooms){Mix(R.Module);if(IsDistrict(R.Module) || R.Module>=NatureWing){Mix(R.District);Mix(R.DistrictSeed);}Mix(int(R.Center.X));Mix(int(R.Center.Y));Mix(int(R.Half.X));Mix(int(R.Half.Y));Mix(R.BaySide);Mix(int(R.BayDepth));Mix(R.Height);}
    for(const auto& E:Passages){Mix(E.A*16+E.B);Mix(int(E.HalfWidth));Mix(E.Style);for(FVector P:E.Path){Mix(int(P.X));Mix(int(P.Y));}}
    for(const auto& E:Entrances){Mix(E.Room*4+E.Side);Mix(int(E.Offset));Mix(int(E.Depth));}
    return FString::Printf(TEXT("%02d-%02d-%08x"),Rooms.Num(),Passages.Num(),H);
}
FString FMotelLayout::Summary() const
{
    FBox2D Bounds(ForceInit);double Area=0,Min=DBL_MAX,Max=0;int Bays=0;
    for(const auto& R:Rooms)
    {
        const FVector2D P(R.Center.X,R.Center.Y);Bounds+=P-R.Half;Bounds+=P+R.Half;Area+=4*R.Half.X*R.Half.Y;
        if(R.BaySide!=INDEX_NONE)
        {
            ++Bays;Area+=2*R.BayHalf*R.BayDepth;
            const FVector N=Normal(R.BaySide),T=Tangent(R.BaySide);
            const FVector Back=R.Center+N*(AxisHalf(R,R.BaySide)+R.BayDepth)+T*R.BayOffset;
            const FVector Left=Back-T*R.BayHalf,Right=Back+T*R.BayHalf;
            Bounds+=FVector2D(Left.X,Left.Y);Bounds+=FVector2D(Right.X,Right.Y);
        }
    }
    for(const auto& E:Passages){Area+=E.Length()*2*E.HalfWidth;Min=FMath::Min(Min,E.Length());Max=FMath::Max(Max,E.Length());}
    return FString::Printf(TEXT("rooms=%d playable=%d passages=%d alcoves=%d area=%.0fm2 bounds=%.1fx%.1fm passage_length=%.1f..%.1fm entries=%d signature=%s"),Rooms.Num(),PlayableRoomCount(),Passages.Num(),Bays,Area/10000.,Bounds.GetSize().X/100.,Bounds.GetSize().Y/100.,Min/100.,Max/100.,Entrances.Num(),*Signature());
}

