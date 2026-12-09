#include "MotelCityPlan.h"

namespace CityPlanning
{
using D=ECityDistrict;
const FIntPoint Step[]={{-1,0},{1,0},{0,-1},{0,1}};
bool Metro(D T){return T==D::Urban || T==D::Neon;}
FVector2D Perp(FVector2D V){return {-V.Y,V.X};}

struct FParcel
{
    FVector2D C,U,V;
    double W,H;
    double Radius(FVector2D N) const {return W*FMath::Abs(U.Dot(N))+H*FMath::Abs(V.Dot(N));}
    bool Overlap(const FParcel& Other,double Gap) const {
        for(auto N:{U,V,Other.U,Other.V})
            if(FMath::Abs((C-Other.C).Dot(N))>Radius(N)+Other.Radius(N)+Gap)return false;
        return true;
    }
    bool Cuts(const TArray<FVector2D>& Path,double Clearance) const {
        for(int J=1;J<Path.Num();++J){
            const auto A=Path[J-1]-C,B=Path[J]-C,N=Perp(B-A).GetSafeNormal();
            bool Apart=false;
            for(auto Axis:{U,V,N}){
                const double R=Radius(Axis)+Clearance,X=A.Dot(Axis),Y=B.Dot(Axis);
                if(FMath::Min(X,Y)>R || FMath::Max(X,Y)<-R){Apart=true;break;}
            }
            if(!Apart)return true;
        }
        return false;
    }
};
FParcel Parcel(const FMotelCityLot& L){
    const FVector2D N(L.Front);
    return {FVector2D(L.Center),Perp(N),N,L.Width*.5,L.Depth*.5};
}
struct FLeases
{
    TSet<FString> Names;
    TMap<int,int> Frequency;
    TMap<int,int> Designs;
    void FitOut(FMotelCityLot& L){
        // Keep the street seed independent of the fit-out. Give consecutive
        // tenants in the same trade first choice of unused circulation plans.
        FRandomStream R(L.Seed^0x7354dc1);
        const int LocalFront[]={3,5,1,4,6,2};
        const int LocalFinish[]={2,5,0,3,6,4};
        const int Theme=int(L.District),Base=L.Kind*1024;
        int Best=MAX_int32;
        for(int I=0;I<64;++I){
            const int P=(I+int(uint32(L.Seed)%8))%8;
            const int A=R.RandHelper(3)?R.RandHelper(8):LocalFront[Theme];
            const int F=R.RandHelper(3)?R.RandHelper(8):LocalFinish[Theme];
            const int Score=24*Designs.FindRef(Base+P)+4*Designs.FindRef(Base+8+A)+
                3*Designs.FindRef(Base+16+F)+32*Designs.FindRef(Base+24+P*8+A)+
                100*Designs.FindRef(Base+100+P*64+A*8+F);
            if(Score<Best){L.FloorPlan=P;L.ShopFront=A;L.Finish=F;Best=Score;}
        }
        ++Designs.FindOrAdd(Base+L.FloorPlan);
        ++Designs.FindOrAdd(Base+8+L.ShopFront);
        ++Designs.FindOrAdd(Base+16+L.Finish);
        ++Designs.FindOrAdd(Base+24+L.FloorPlan*8+L.ShopFront);
        ++Designs.FindOrAdd(Base+100+L.FloorPlan*64+L.ShopFront*8+L.Finish);
    }
    void Rent(FMotelCityBlock& B,FMotelCityLot L,FRandomStream& Draw){
        L.Theme=B.Theme;L.District=B.District;
        int Best=MAX_int32;FMotelCityLot Pick;
        for(int K=0;K<(L.Shop?18:1);++K){
            L.Seed=int(Draw.GetUnsignedInt());L.ChooseStyle();
            int Cost=Names.Contains(L.Name)?10000:0;
            for(const auto& Other:B.Lots)if(Other.Shop && Other.Kind==L.Kind)Cost+=600;
            Cost+=Frequency.FindRef(L.Kind);
            if(Cost<Best){Best=Cost;Pick=L;}
            if(!Cost || (K>=3 && Cost<45))break;
        }
        if(Pick.Shop){
            FitOut(Pick);
            // Keep architecture deterministic without consuming the street or lease stream.
            FRandomStream Shell(Pick.Seed^0x5ab19377);
            Pick.Loft=Pick.Width>=1080. && Pick.Depth>=1320. && Shell.FRand()<.38f;
            if(!Pick.Loft && Pick.Depth>=1420. && Shell.FRand()<.93f){
                Pick.Shape=Shell.RandHelper(2)?1:4;
                if(Pick.Width>=1070. && Shell.FRand()<.39f)Pick.Shape=2;
                if(Pick.Width>=1230. && Shell.FRand()<.46f)Pick.Shape=3;
            }
            // A busy centre can exhaust the first shortlist. Keep the trade
            // and its artwork, but give this branch a distinct trading name.
            if(Names.Contains(Pick.Name)){
                const TCHAR* Prefix[]={TEXT("East"),TEXT("West"),TEXT("North"),TEXT("South"),TEXT("Little"),TEXT("New")};
                const FString Base=Pick.Name;
                for(int J=0;Names.Contains(Pick.Name);++J){
                    Pick.Name=J<6?FString(Prefix[(uint32(Pick.Seed)+J)%6])+TEXT(" ")+Base:
                        Base+FString::Printf(TEXT(" %02d"),J-4);
                }
            }
            Names.Add(Pick.Name);++Frequency.FindOrAdd(Pick.Kind);
        }
        B.Lots.Add(MoveTemp(Pick));
    }
};

// Select through streets as a spanning tree with extra loops. The two sides
// of each crossing share the exact same point, even across district changes.
struct FLinks {int Near[4]={-1,-1,-1,-1};bool Open[4]={};FVector2D Gate[4];};
TArray<FLinks> Connect(FMotelCity& City,FRandomStream& Draw){
    TArray<FLinks> Links;Links.SetNum(City.Blocks.Num());
    TArray<int> Root;
    struct FEdge {int A,B,S,Order;};
    TArray<FEdge> Edges;
    for(int I=0;I<Links.Num();++I){
        Root.Add(I);auto& B=City.Blocks[I];const auto C=B.Bounds.GetCenter();
        FIntPoint K(Algo::UpperBound(City.X,C.X)-1,Algo::UpperBound(City.Y,C.Y)-1);
        for(int X=-1;X<=1;++X)for(int Y=-1;Y<=1;++Y)if(X || Y)
            if(auto* N=City.Grid.Find(K+FIntPoint(X,Y)))B.Neighbors.Add(*N);
        for(int S=0;S<4;++S){
            auto* N=City.Grid.Find(K+Step[S]);
            if(!N){B.Boundary|=1<<S;continue;}
            Links[I].Near[S]=*N;
            if(!(S&1))continue;
            FVector2D P=C;P[S/2]=B.Bounds.Max[S/2];
            P[1-S/2]+=Draw.FRandRange(-.24f,.24f)*B.Bounds.GetSize()[1-S/2];
            Links[I].Gate[S]=Links[*N].Gate[S^1]=P;
            const double Width=Draw.RandHelper(4)?Draw.RandRange(175,264):355.;
            B.Road[S]=City.Blocks[*N].Road[S^1]=Width;
            Edges.Add({I,*N,S,Draw.RandRange(0,1000000)});
        }
    }
    Edges.Sort([](auto A,auto B){return A.Order<B.Order;});
    auto Find=[&](int I){while(Root[I]!=I){Root[I]=Root[Root[I]];I=Root[I];}return I;};
    for(const auto& E:Edges){
        int A=Find(E.A),B=Find(E.B);
        if(A==B && Draw.FRand()>.22f)continue;
        Root[A]=B;Links[E.A].Open[E.S]=Links[E.B].Open[E.S^1]=true;
    }
    return Links;
}
void Curve(TArray<FVector2D>& P,FVector2D A,FVector2D V,FVector2D B,FVector2D W){
    if(!P.Num())P.Add(A);
    const double Length=(B-A).Size()*.60;
    for(int J=1;J<=10;++J){
        const double T=J*.1,S=1.-T;
        P.Add(A*(S*S*S)+(A+V*Length)*(3*S*S*T)+(B-W*Length)*(3*S*T*T)+B*(T*T*T));
    }
}
void Streets(FMotelCityBlock& B,const FLinks& L,FRandomStream& Draw){
    TArray<int> Gates;
    for(int S=0;S<4;++S)if(L.Open[S])Gates.Add(S);
    if(!Gates.Num())return;
    auto In=[](int S){return -FVector2D(Step[S].X,Step[S].Y);};
    const int First=Gates[Draw.RandHelper(Gates.Num())];Gates.Remove(First);
    const FVector2D A=L.Gate[First];
    const int Last=Gates.Contains(First^1)?First^1:Gates.Num()?Gates[0]:-1;
    Gates.Remove(Last);
    const FVector2D End=Last>=0?L.Gate[Last]:B.Bounds.GetCenter()+In(First)*B.Bounds.GetExtent()[First/2]*.61;
    const FVector2D Axis=(End-A).GetSafeNormal(),Side=Perp(Axis);
    const double Bend=FMath::Min(B.Bounds.GetSize().X,B.Bounds.GetSize().Y)*Draw.FRandRange(.09f,.19f)*(Draw.RandHelper(2)?1.:-1.);
    const FVector2D Middle=B.Bounds.GetCenter()+Side*Bend;
    const FVector2D Heading=(Axis+Side*Draw.FRandRange(-.79f,.79f)).GetSafeNormal();
    Curve(B.Lane,A,In(First),Middle,Heading);
    Curve(B.Lane,Middle,Heading,End,Last<0?Axis:-In(Last));
    B.LaneWidth=B.Rural()?Draw.RandRange(145,218):B.District==D::Urban?Draw.RandRange(265,435):Draw.RandRange(124,221);
    for(int S:Gates){
        const int Junction=Draw.RandRange(7,13);
        auto& Branch=B.Branches.AddDefaulted_GetRef();
        Curve(Branch,L.Gate[S],In(S),B.Lane[Junction],(B.Lane[Junction]-L.Gate[S]).GetSafeNormal());
    }
}
void Frontages(FMotelCityBlock& B,FLeases& Leases,FRandomStream& Draw){
    const bool Busy=Metro(B.District) || B.District==D::OldTown;
    auto Place=[&](const TArray<FVector2D>& Path,int K,int Side,bool Small){
        const int A=FMath::Max(0,K-2),Z=FMath::Min(Path.Num()-1,K+2);
        const FVector2D N=Perp((Path[Z]-Path[A]).GetSafeNormal())*Side;
        FMotelCityLot L;
        L.Width=Draw.RandRange(802,Small?1150:Busy?1810:1960);
        L.Depth=Draw.RandRange(Small?1020:1400,Small?1570:B.Rural()?1940:2370);
        const double Margin=B.Rural()?Draw.RandRange(235,643):Busy?Draw.RandRange(92,157):Draw.RandRange(176,304);
        L.Front=FVector(-N,0);L.Center=FVector(Path[K]+N*(B.LaneWidth+Margin+L.Depth*.5),1500.);
        const auto P=Parcel(L);
        const FVector2D E(P.Radius({1,0}),P.Radius({0,1}));
        const auto Limit=B.Bounds.ExpandBy(B.Rural()?-355.:-133.);
        if(!Limit.IsInside(P.C-E) || !Limit.IsInside(P.C+E))return;
        if(P.Cuts(B.Lane,B.LaneWidth+30.))return;
        for(const auto& Branch:B.Branches)if(P.Cuts(Branch,B.LaneWidth+32.))return;
        for(const auto& Other:B.Lots)if(P.Overlap(Parcel(Other),B.Rural()?350.:93.))return;
        L.Shop=Draw.FRand()<(Busy?.91f:B.Rural()?.19f:.27f);
        Leases.Rent(B,L,Draw);
    };
    for(int Pass=0;Pass<5;++Pass){
        auto Row=[&](const auto& Path){
            for(int Side:{1,-1})for(int K=1+Draw.RandHelper(3);K<Path.Num()-1;K+=Pass?1:3)
                Place(Path,K,Side,Pass>=2);
        };
        Row(B.Lane);for(const auto& Branch:B.Branches)Row(Branch);
    }
}

// Fit a second building line into deep city blocks. Follow a nearby facade
// so that the intervening space becomes a walkable back alley. Leave the
// backs of through-shops open and keep a continuous path around each lot.
void BackStreets(FMotelCityBlock& B,FLeases& Leases,FRandomStream& Draw){
    if(B.Rural() || !B.Lots.Num())return;
    const int Row=B.Lots.Num(),Limit=Metro(B.District)?7:B.District==D::OldTown?4:2;
    const auto Bounds=B.Bounds.ExpandBy(-152.);
    for(int J=0;J<180 && B.Lots.Num()<Row+Limit;++J){
        const auto& Anchor=B.Lots[Draw.RandHelper(Row)];
        FMotelCityLot L;L.Front=-Anchor.Front;
        L.Width=Draw.RandRange(806,1440);L.Depth=Draw.RandRange(1100,1850);
        const FVector Side=FVector::UpVector.Cross(L.Front);
        L.Center=Anchor.Center+L.Front*((Anchor.Depth+L.Depth)*.5+Draw.RandRange(253,407))
            +Side*(Draw.RandRange(-14,14)*91.);
        const auto P=Parcel(L);const FVector2D E(P.Radius({1,0}),P.Radius({0,1}));
        if(!Bounds.IsInside(P.C-E) || !Bounds.IsInside(P.C+E) || P.Cuts(B.Lane,B.LaneWidth+80.))continue;
        if(B.Branches.ContainsByPredicate([&](const auto& Path){return P.Cuts(Path,B.LaneWidth+80.);}))continue;
        if(B.Lots.ContainsByPredicate([&](const auto& Other){return P.Overlap(Parcel(Other),183.);}))continue;
        L.Shop=Metro(B.District) && Draw.FRand()<.54f;
        Leases.Rent(B,L,Draw);
    }
}

void Regular(FMotelCityBlock& B,const FMotelCity& City,const TArray<FBox2D>& Reserved,FLeases& Leases,FRandomStream& Draw){
    const bool Hub=B.Exits.Num()>0;
    const int Axis=Hub?1:Draw.RandHelper(2),Along=1-Axis;
    const double Low=B.Bounds.Min[Along]+B.Road[2*Along]+305.,High=B.Bounds.Max[Along]-B.Road[2*Along+1]-305.;
    const double Mid=B.Bounds.GetCenter()[Axis]+Draw.RandRange(-210,210);
    const int Count=FMath::Max(2,FMath::RoundToInt((High-Low)/Draw.RandRange(1030,1680)));
    for(int Side:{-1,1}){
        const int Edge=2*Axis+(Side>0);
        const double Line=(Side<0?B.Bounds.Min:B.Bounds.Max)[Axis];
        const bool Square=Hub && FMath::Abs(Line-City.Exits[B.Station].Wall.Y)<1.;
        const double Street=Line-Side*(Square?1000.:B.Road[Edge]+Draw.RandRange(285,420));
        double Left=Low;
        for(int J=0;J<Count;++J){
            const double Mean=(High-Left)/(Count-J);
            const double Span=J+1==Count?High-Left:
                FMath::Max(844.,Mean+Draw.FRandRange(-.84f,.84f)*(Mean-844.));
            const double Center=Left+Span*.5;
            Left+=Span;
            FMotelCityLot L;L.Width=Span-38.;
            L.Depth=FMath::Min(FMath::Abs(Mid-Street)-235.,double(Draw.RandRange(1440,2570)));
            if(L.Width<800 || L.Depth<1020 || (B.Rural() && !Square && Draw.FRand()<.56f))continue;
            L.Center={0,0,1500};L.Front=FVector::ZeroVector;L.Front[Axis]=Side;
            L.Center[Along]=Center;
            L.Center[Axis]=Street-Side*(L.Depth*.5+Draw.RandRange(0,64));
            FVector2D Half;Half[Along]=L.Width*.5;Half[Axis]=L.Depth*.5;
            const FVector2D P(L.Center);const FBox2D Box(P-Half,P+Half);
            if(Reserved.ContainsByPredicate([&](const auto& R){return R.Intersect(Box);}))continue;
            L.Shop=B.Road[Edge]>0 && (Square || Draw.FRand()<(Metro(B.District)?.85f:B.Rural()?.18f:.45f));
            Leases.Rent(B,L,Draw);
        }
    }
}

void Department(FMotelCityBlock& B,const FMotelCityExit& Exit,int Serial,FRandomStream& Draw){
    FMotelCityLot L;L.District=B.District;L.Shop=true;L.Floors=Draw.RandRange(3,5);L.Kind=-2;
    L.Center=FVector(B.Bounds.GetCenter(),1500.);
    const FVector To=Exit.Landing()-L.Center;
    double Score=-1e30;
    for(int S=0;S<4;++S)if(B.Road[S]>0){
        const FVector Dir(Step[S].X,Step[S].Y,0);const double Dot=Dir.Dot(To);
        if(Dot>Score){L.Front=Dir;Score=Dot;}
    }
    const int Axis=FMath::Abs(L.Front.X)>.5?0:1;
    L.Width=FMath::Clamp(B.Bounds.GetSize()[1-Axis]-2130.,2350.,3700.);
    L.Depth=FMath::Clamp(B.Bounds.GetSize()[Axis]-2190.,2400.,3900.);
    L.Seed=int(Draw.GetUnsignedInt());
    const TCHAR* Brands[]={TEXT("Mega Tanuki"),TEXT("Pika Plaza"),TEXT("Doki Mart"),TEXT("Neko Max"),TEXT("Baku Box"),TEXT("Maru Land"),TEXT("Kuma King"),TEXT("Mochi Mega")};
    L.Name=Brands[Serial%8];if(Serial>=8)L.Name+=FString::Printf(TEXT(" %d"),1+Serial/8);
    B.Lots.Add(L);
}
}

const TCHAR* CityDistrictName(ECityDistrict T){
    const TCHAR* Labels[]={TEXT("High-rise centre"),TEXT("Neon quarter"),TEXT("Old town"),TEXT("Residential"),TEXT("Mountain village"),TEXT("Blossom valley")};
    return Labels[int(T)];
}
void PlanCityStreets(FMotelCity& City,int Seed,const TArray<FBox2D>& Reserved)
{
    using namespace CityPlanning;
    FRandomStream Draw(Seed^0x63100a4);
    const auto Links=Connect(City,Draw);
    // A station anchors a wider landscape. Shuffle the anchors independently
    // of the train themes so a familiar concourse can open on a different town.
    const int Climate=Draw.RandHelper(4);
    City.Districts={D::Urban,D::Neon,D::Sakura,D::Forest,D::OldTown,D::Residential};
    while(City.Districts.Num()<City.Exits.Num()){
        const D Extra[]={D::Urban,D::Neon,D::Forest,D::Sakura,D::OldTown,D::Residential};
        City.Districts.Add(Extra[Draw.RandHelper(6)]);
    }
    City.Districts.SetNum(City.Exits.Num());
    for(int I=City.Districts.Num()-1;I>0;--I)City.Districts.Swap(I,Draw.RandRange(0,I));
    TArray<bool> Clear;
    for(auto& B:City.Blocks){
        const auto P=B.Bounds.GetCenter();const FVector2D Hub(City.Exits[B.Station].Landing());
        const double Distance=(P-Hub).Size()+1750.*FMath::Sin(P.X/4900.+P.Y/7900.);
        B.District=City.Districts[B.Station];
        if(Metro(B.District) && Distance>(Climate==0?24000.:13700.))B.District=Distance>21800.?D::Residential:D::OldTown;
        if(B.District==D::OldTown && Distance>15900.)B.District=D::Residential;
        if(B.District==D::Residential && Distance>(Climate==2?12800.:24300.))B.District=D::Forest;
        if(B.District==D::Forest && Distance>19500. && Climate==3)B.District=D::Sakura;
        const int Themes[]={0,5,1,2,3,3};B.Theme=Themes[int(B.District)];
        Clear.Add(!B.Exits.Num() && !Reserved.ContainsByPredicate([&](const auto& R){return R.Intersect(B.Bounds);}));
    }
    int Stores=Draw.RandHelper(8),Departments=0;
    for(int S=0;S<City.Exits.Num();++S)if(Metro(City.Districts[S])){
        int Best=-1;double Score=1e30;
        for(int I=0;I<City.Blocks.Num();++I){
            const auto& B=City.Blocks[I];if(!Clear[I] || B.Station!=S || B.Lots.Num())continue;
            const double Cost=(B.Bounds.GetCenter()-FVector2D(City.Exits[S].Landing())).Size()+(B.Boundary?3500.:0.);
            if(Cost<Score){Score=Cost;Best=I;}
        }
        if(Best>=0){
            auto& B=City.Blocks[Best];B.District=City.Districts[S];B.Theme=B.District==D::Urban?0:5;
            Department(B,City.Exits[S],Stores++,Draw);++Departments;
        }
    }
    FLeases Leases;int Shops=0,Buildings=0,Parks=0,Groves=0,Lanes=0;
    TSet<int> Forests;
    for(int I=0;I<City.Blocks.Num();++I){
        auto& B=City.Blocks[I];FRandomStream Local(B.Seed);
        if(B.Lots.Num())continue;
        B.Park=!B.Rural() && Clear[I] && Local.FRand()<.067f;
        if(B.Park){++Parks;continue;}
        const bool Winding=Clear[I] && (B.Rural() || Local.FRand()<(Climate==1?.61f:.91f));
        if(Winding)Streets(B,Links[I],Local);
        if(B.Lane.Num()){
            ++Lanes;
            B.Grove=B.Rural() && (!Forests.Contains(B.Station) || Local.FRand()<(Climate==2?.81f:.56f));
            if(B.Grove){++Groves;Forests.Add(B.Station);}
            else {Frontages(B,Leases,Local);BackStreets(B,Leases,Local);}
        }else Regular(B,City,Reserved,Leases,Local);
        B.Plaza=B.Lots.IsEmpty() && !B.Grove;
        for(const auto& L:B.Lots){++Buildings;if(L.Shop)++Shops;}
    }
    UE_LOG(LogTemp,Display,TEXT("City seed %d: %d stations, %d blocks, %d winding streets, %d buildings, %d shops (%d distinct names, %d trades), %d department stores, %d groves, %d parks"),
        Seed,City.Exits.Num(),City.Blocks.Num(),Lanes,Buildings+Departments,Shops,Leases.Names.Num(),Leases.Frequency.Num(),Departments,Groves,Parks);
}

