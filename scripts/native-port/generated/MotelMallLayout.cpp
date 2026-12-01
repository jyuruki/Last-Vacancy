#include "MotelLayout.h"
#include "MotelDestination.h"

namespace
{
    struct FShoppingBlock
    {
        FIntPoint Lot;
        int Level;
    };

    void AddShopEntrances(FMotelLayout& Layout,int Index,FRandomStream& Random)
    {
        const auto& Room=Layout.Rooms[Index];
        const int FirstSide=Random.RandRange(0,3);
        for(int K=0;K<3;++K)
        {
            const int Side=(FirstSide+K)%4;
            const FVector T=FMotelLayout::Tangent(Side),N=FMotelLayout::Normal(Side);
            const double Span=Side<2?Room.Half.Y:Room.Half.X;
            double Sign=Random.RandRange(0,1)?1.:-1.;
            const int Edge=Layout.PassageOn(Index,Side);
            if(Edge!=INDEX_NONE)
            {
                const auto& Path=Layout.Passages[Edge];
                const FVector Mouth=Path.A==Index?Path.MouthA:Path.MouthB;
                Sign=FVector::DotProduct(Mouth-Room.Center,T)>0.?-1.:1.;
            }
            FMotelLayout::FEntrance E;
            E.Room=Index;E.Side=Side;E.Depth=218.;E.Window=K==1;
            E.Offset=Sign*(Span-Random.FRandRange(134.f,190.f));E.Hand=Sign>0?-1:1;
            E.Threshold=Layout.WallPoint(Index,Side,E.Offset)+FVector(0,0,90);
            E.Exit=E.Threshold-N*146.;
            E.Hidden=E.Threshold+N*(E.Depth*.38)+T*(E.Hand*177.);
            Layout.Entrances.Add(E);
        }
    }
}

FMotelLayout FMotelLayout::BuildMall(int32 Seed)
{
    if(IsOpenMallSeed(Seed))return BuildOpenMall(Seed);
    if(IsContinuousMallSeed(Seed))return BuildShoppingTerraces(Seed);
    using namespace MotelDestination;
    FRandomStream Random(uint32(Seed)^0xb3ca609du);
    TArray<int> Designs;
    DrawMallCatalog(Seed,Designs,Random);
    TArray<FShoppingBlock> Blocks;
    TArray<FIntPoint> Links;
    const bool PiazzaSite=(uint32(Seed)&1u)!=0;
    const int End=PiazzaSite?4:Random.RandRange(3,4);
    const int Storey=Random.RandRange(385,425);
    const bool Rotate=Random.RandRange(0,1)!=0;
    const int East=Random.RandRange(0,1)?1:-1,North=Random.RandRange(0,1)?1:-1;
    auto Add=[&](int X,int Y,int Level){return Blocks.Add({FIntPoint(X,Y),Level});};
    auto Link=[&](int A,int B){Links.Add(FIntPoint(A,B));};
    if(PiazzaSite)
    {
        // A four-way piazza opens into a forecourt, an anchor pavilion and two
        // raised arcades. Its rooftop frontage straddles the ground-floor arrival.
        const int West=Random.RandRange(0,1),EastLot=Random.RandRange(3,4);
        const int RearY=Random.RandRange(2,3);
        const int Piazza=Add(2,1,0),Forecourt=Add(2,-1,0),Pavilion=Add(2,RearY,0);
        Link(Forecourt,Piazza);Link(Piazza,Pavilion);
        int Balcony[2];
        // Retain one rear and one forecourt circuit. The additional arms vary
        // which side streets double back and which end at a tenant's frontage.
        const int RearArc=Random.RandRange(0,2),FrontArc=Random.RandRange(0,2);
        for(int Side=0;Side<2;++Side)
        {
            const int X=Side?EastLot:West;
            const int Steps=Add(X,1,1);Link(Piazza,Steps);
            Balcony[Side]=Add(X,0,2);Link(Steps,Balcony[Side]);
            if(Side==RearArc || RearArc==2 || Random.RandRange(0,1))
            {
                const int Garden=Add(X,RearY,Random.RandRange(0,1));
                Link(Steps,Garden);Link(Garden,Pavilion);
            }
            if(Side==FrontArc || FrontArc==2 || Random.RandRange(0,1))
            {
                const int Landing=Add(X,-1,1);
                Link(Forecourt,Landing);Link(Landing,Balcony[Side]);
            }
            else if(X==1 || X==3)Link(Balcony[Side],Add(Side?4:0,0,2));
        }
        Link(Balcony[0],Balcony[1]);
        if(RearY==2)Link(Pavilion,Add(2,3,Random.RandRange(0,1)));
    }
    else
    {
        const int Underpass=Random.RandRange(1,End-1);
        int Street[5],Terrace[5];
        // Two outdoor high streets flank an open pedestrian square. An upper public
        // walk crosses the square above a lower through-route, giving a horde two
        // physically separate ways around the block.
        const int Trim=Random.RandRange(0,2);
        for(int Row=0;Row<2;++Row)
        {
            int Last=INDEX_NONE;
            for(int X=0;X<=End;++X)
            {
                int& Block=(Row?Terrace:Street)[X];
                if(Row && ((Trim==1 && X==0) || (Trim==2 && X==End))){Block=INDEX_NONE;continue;}
                const int Level=(X==0 || X==End)?1:0;
                Block=Add(X,Row*2,Level);
                if(Last!=INDEX_NONE)Link(Last,Block);
                Last=Block;
            }
        }
        TArray<int> Gallery;
        int LastGallery=INDEX_NONE;
        for(int X=0;X<=End;++X)
        {
            if(X==Underpass || (X!=0 && X!=End && Random.RandRange(0,2)==0))continue;
            const int Deck=Add(X,1,2);
            if(LastGallery!=INDEX_NONE)Link(LastGallery,Deck);
            LastGallery=Deck;Gallery.Add(X);
            if(X==0 || X==End)
            {
                Link(Street[X],Deck);
                if(Terrace[X]!=INDEX_NONE)Link(Terrace[X],Deck);
            }
        }
        Link(Street[Underpass],Terrace[Underpass]);
        for(int X=1;X<End;++X)
            if(X!=Underpass && !Gallery.Contains(X) && Random.RandRange(0,1))Link(Street[X],Terrace[X]);
        // A cinema anchor, a market, or a service court can pull either street out
        // of line. Two anchors on adjacent lots can also reconnect behind the shops.
        for(int Row=0;Row<2;++Row)
        {
            const int X=Random.RandRange(1,End-1);
            const int Y=Row?3:-1,Parent=(Row?Terrace:Street)[X];
            if(Row && Random.RandRange(0,3)==0)continue;
            const int Anchor=Add(X,Y,Random.RandRange(0,1));Link(Parent,Anchor);
            const int Other=X+(Random.RandRange(0,1)?1:-1);
            const int Neighbor=(Row?Terrace:Street)[Other];
            if(Neighbor!=INDEX_NONE && Random.RandRange(0,2)==0)
            {
                const int Return=Add(Other,Y,Blocks[Anchor].Level);
                Link(Anchor,Return);Link(Return,Neighbor);
            }
        }
    }

    // Draw without replacement across the whole estate, including anchor shops.
    TArray<int> Ordinary;
    for(int I=0;I<OrdinaryDesigns;++I)if(!Designs.Contains(I))Ordinary.Add(I);
    while(Designs.Num()<Blocks.Num())
    {
        const int Pick=Random.RandRange(0,Ordinary.Num()-1);
        Designs.Add(Ordinary[Pick]);Ordinary.RemoveAtSwap(Pick);
    }
    for(int I=Designs.Num()-1;I>0;--I)Designs.Swap(I,Random.RandRange(0,I));
    if(PiazzaSite)
    {
        TArray<int> Plazas;
        for(int I=0;I<OrdinaryDesigns;++I)
        {
            const auto& D=MallDesign(I);
            if(D.HalfX>=1200 && D.HalfY>=900 &&
                (D.Hero==EProp::Fountain || D.Hero==EProp::Carousel || D.Hero==EProp::ClockPavilion || D.Hero==EProp::BandShell))
                Plazas.Add(I);
        }
        if(!Plazas.IsEmpty())
        {
            const int Choice=Plazas[Random.RandRange(0,Plazas.Num()-1)];
            int Index=Designs.Find(Choice);
            if(Index==INDEX_NONE)
            {
                Index=Designs.IndexOfByPredicate([](int ID){return !Rare(ID);});
                Designs[Index]=Choice;
            }
            Designs.Swap(0,Index);
        }
    }
    FMotelLayout L;
    double HalfX[5]{},HalfY[5]{},AxisX[5]{},AxisY[5]{};
    for(int I=0;I<Blocks.Num();++I)
    {
        const auto& B=Blocks[I];const auto& Design=MallDesign(Designs[I]);
        FRoom R;R.Module=MallWing;R.District=Designs[I];R.DistrictSeed=Random.RandHelper(MAX_int32);
        R.Half={double(Design.HalfX),double(Design.HalfY)};R.Height=Design.Height;
        R.Slot=Rotate?FIntPoint(B.Lot.Y*North,B.Lot.X*East):FIntPoint(B.Lot.X*East,B.Lot.Y*North);
        HalfX[B.Lot.X]=FMath::Max(HalfX[B.Lot.X],Rotate?R.Half.Y:R.Half.X);
        HalfY[B.Lot.Y+1]=FMath::Max(HalfY[B.Lot.Y+1],Rotate?R.Half.X:R.Half.Y);
        L.Rooms.Add(R);
    }
    for(int X=1;X<=End;++X)AxisX[X]=AxisX[X-1]+HalfX[X-1]+HalfX[X]+Random.RandRange(1320,1600);
    for(int Y=1;Y<5;++Y)AxisY[Y]=AxisY[Y-1]+HalfY[Y-1]+HalfY[Y]+Random.RandRange(1310,1590);
    for(int I=0;I<Blocks.Num();++I)
    {
        const auto& B=Blocks[I];
        const double X=East*(AxisX[B.Lot.X]-AxisX[End]*.5+Random.RandRange(-73,73));
        const double Y=North*(AxisY[B.Lot.Y+1]-AxisY[2]+Random.RandRange(-73,73));
        L.Rooms[I].Center=FVector(Rotate?Y:X,Rotate?X:Y,B.Level*Storey);
    }
    for(FIntPoint Pair:Links)
    {
        if(Random.RandRange(0,1))Swap(Pair.X,Pair.Y);
        auto& E=L.Passages.AddDefaulted_GetRef();
        E.A=Pair.X;E.B=Pair.Y;E.Outside=true;
        const auto& A=L.Rooms[E.A];const auto& B=L.Rooms[E.B];const FIntPoint D=B.Slot-A.Slot;
        E.SideA=D.X?(D.X<0?0:1):(D.Y<0?2:3);
        E.Style=Random.RandRange(0,3);E.HalfWidth=135.f;E.GateDepth=62.f;
        const FVector N=Normal(E.SideA);
        E.MouthA=L.WallPoint(E.A,E.SideA,Random.RandRange(-84,84));
        E.MouthB=L.WallPoint(E.B,E.SideA^1,Random.RandRange(-84,84));
        const double Landing=142.;
        const float WalkWidth=Random.FRandRange(172.f,228.f);
        E.Path={E.MouthA,E.MouthA+N*Landing,E.MouthB-N*Landing,E.MouthB};
        E.Widths={E.HalfWidth,E.HalfWidth,E.HalfWidth,E.HalfWidth};
        // Splay after the gate's flat landing. Keep the level thresholds and
        // widen both promenade shoulders along the central span.
        const FVector First=E.Path[1],Last=E.Path[2];
        E.Path.Insert(FMath::Lerp(First,Last,.18),2);E.Widths.Insert(WalkWidth,2);
        E.Path.Insert(FMath::Lerp(First,Last,.82),3);E.Widths.Insert(WalkWidth,3);
    }
    for(int I=0;I<L.Rooms.Num();++I)AddShopEntrances(L,I,Random);
    L.ChooseOpening(Seed);
    return L;
}

