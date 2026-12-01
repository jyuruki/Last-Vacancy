#include "MotelLayout.h"
#include "MotelDestination.h"

namespace
{
    constexpr double PavingJoint=54.;
    constexpr double Storey=405.;
    const FIntPoint Neighbors[]={{-1,0},{1,0},{0,-1},{0,1}};

    void AddServiceDoors(FMotelLayout& Layout,int RoomIndex,FRandomStream& Random)
    {
        const auto& Room=Layout.Rooms[RoomIndex];
        TArray<int> Faces;
        for(int Side=0;Side<4;++Side)
        {
            const auto OtherLot=Room.Slot+Neighbors[Side];
            if(!Layout.Rooms.ContainsByPredicate([&](const auto& R){return R.Slot==OtherLot;}))
                Faces.Add(Side);
        }
        // The perimeter and garden courts give each shop a real back-of-house face.
        // Three service doors can occupy a single long elevation on a narrow site.
        if(Faces.IsEmpty())return;
        for(int I=Faces.Num()-1;I>0;--I)Faces.Swap(I,Random.RandRange(0,I));
        for(int K=0;K<3;++K)
        {
            const int Side=Faces[K%Faces.Num()];
            const double Span=Side<2?Room.Half.Y:Room.Half.X;
            const int Count=1+(2-(K%Faces.Num()))/Faces.Num();
            const int Ordinal=K/Faces.Num();
            const double Along=Count>1?FMath::Lerp(-.65,.65,double(Ordinal)/(Count-1)):Random.FRandRange(-.54f,.54f);
            auto& E=Layout.Entrances.AddDefaulted_GetRef();
            E.Room=RoomIndex;E.Side=Side;E.Depth=218.;E.Window=K==1;
            E.Offset=Span*Along;E.Hand=Along>0?-1:1;
            const FVector N=FMotelLayout::Normal(Side),T=FMotelLayout::Tangent(Side);
            E.Threshold=Layout.WallPoint(RoomIndex,Side,E.Offset)+FVector(0,0,90);
            E.Exit=E.Threshold-N*146.;
            E.Hidden=E.Threshold+N*(E.Depth*.38)+T*(E.Hand*177.);
        }
    }
}

FMotelLayout FMotelLayout::BuildShoppingTerraces(int32 Seed)
{
    using namespace MotelDestination;
    FRandomStream Random(uint32(Seed)^0x54b96723u);
    TArray<int> Designs;
    DrawMallCatalog(Seed,Designs,Random);
    const int Columns=Random.RandRange(4,6);
    const bool Garden=(uint32(Seed)&1u)!=0;
    const int Rows=Garden?3:2;
    TArray<FIntPoint> Lots;
    const int CrossCourt=Random.RandRange(1,Columns-2);
    for(int Y=0;Y<Rows;++Y)for(int X=0;X<Columns;++X)
    {
        if(Garden && Y==1 && X>0 && X<Columns-1 && X!=CrossCourt)continue;
        Lots.Emplace(X,Y);
    }
    if(!Garden)
    {
        // A dogleg at the anchor terminus frames a small event forecourt.
        const int Turn=Random.RandRange(0,1)?1:-1;
        const int Row=Turn>0?1:0;
        Lots.Emplace(Columns,Row);
        Lots.Emplace(Columns,Row+Turn);
        if(Random.RandRange(0,1))Lots.Emplace(Columns+1,Row+Turn);
    }
    else if(Random.RandRange(0,1))
        Lots.Emplace(-1,2*Random.RandRange(0,1));

    TArray<int> Ordinary;
    for(int I=0;I<OrdinaryDesigns;++I)if(!Designs.Contains(I))Ordinary.Add(I);
    while(Designs.Num()<Lots.Num())
    {
        const int K=Random.RandRange(0,Ordinary.Num()-1);
        Designs.Add(Ordinary[K]);Ordinary.RemoveAtSwap(K);
    }
    for(int I=Designs.Num()-1;I>0;--I)Designs.Swap(I,Random.RandRange(0,I));

    const int GroundEnd=Random.RandRange(0,Columns-3);
    const int UpperStart=Random.RandRange(GroundEnd+2,Columns-1);
    const bool Rotate=Random.RandRange(0,1)!=0;
    const int East=Random.RandRange(0,1)?1:-1,North=Random.RandRange(0,1)?1:-1;
    TMap<int,double> Widths,Depths,AxisX,AxisY;
    for(int I=0;I<Lots.Num();++I)
    {
        const auto& D=MallDesign(Designs[I]);
        double& X=Widths.FindOrAdd(Lots[I].X);double& Y=Depths.FindOrAdd(Lots[I].Y);
        X=FMath::Max3(X,1160.,double(Rotate?D.HalfY:D.HalfX));
        Y=FMath::Max3(Y,845.,double(Rotate?D.HalfX:D.HalfY));
    }
    const auto SetAxis=[&](const TMap<int,double>& Spans,TMap<int,double>& Coordinates)
    {
        TArray<int> Keys;Spans.GenerateKeyArray(Keys);Keys.Sort();
        double Edge=0.;
        for(int Key:Keys){const double Radius=Spans[Key];Coordinates.Add(Key,Edge+Radius);Edge+=2.*Radius+PavingJoint;}
        for(auto& Pos:Coordinates)Pos.second-=(Edge-PavingJoint)*.5;
    };
    SetAxis(Widths,AxisX);SetAxis(Depths,AxisY);
    FMotelLayout L;
    for(int I=0;I<Lots.Num();++I)
    {
        const auto Lot=Lots[I];
        const double X=East*AxisX[Lot.X],Y=North*AxisY[Lot.Y];
        const int Level=Lot.X<=GroundEnd?0:Lot.X>=UpperStart?2:1;
        auto& R=L.Rooms.AddDefaulted_GetRef();
        R.Module=MallWing;R.District=Designs[I];R.DistrictSeed=Random.RandHelper(MAX_int32);
        R.Height=MallDesign(R.District).Height;
        R.Half=Rotate?FVector2D(Depths[Lot.Y],Widths[Lot.X]):FVector2D(Widths[Lot.X],Depths[Lot.Y]);
        R.Center=FVector(Rotate?Y:X,Rotate?X:Y,Level*Storey);
        R.Slot=Rotate?FIntPoint(North*Lot.Y,East*Lot.X):FIntPoint(East*Lot.X,North*Lot.Y);
    }
    const int BackToBack=Random.RandRange(1,Columns-2);
    for(int I=0;I<Lots.Num();++I)for(int J=I+1;J<Lots.Num();++J)
    {
        const FIntPoint Delta=Lots[J]-Lots[I];
        if(FMath::Abs(Delta.X)+FMath::Abs(Delta.Y)!=1)continue;
        if(!Garden && Delta.X==0 && Lots[I].X==BackToBack)continue;
        auto& P=L.Passages.AddDefaulted_GetRef();
        P.A=I;P.B=J;P.Outside=true;P.Style=Random.RandRange(0,3);
        if(L.Rooms[P.A].Center.Z>L.Rooms[P.B].Center.Z)Swap(P.A,P.B);
        const auto& A=L.Rooms[P.A];const auto& B=L.Rooms[P.B];
        const FIntPoint D=B.Slot-A.Slot;
        P.SideA=D.X?(D.X<0?0:1):(D.Y<0?2:3);
        const FVector N=Normal(P.SideA);
        const bool Escalator=B.Center.Z>A.Center.Z;
        const double Span=P.SideA<2?A.Half.Y:A.Half.X;
        const double Offset=Escalator?Span*Random.FRandRange(.20f,.36f)*(Random.RandRange(0,1)?1.:-1.)
            :Span*Random.FRandRange(-.14f,.14f);
        P.HalfWidth=Escalator?Random.RandRange(155,175):Random.RandRange(320,420);
        P.MouthA=L.WallPoint(P.A,P.SideA,Offset);P.MouthB=L.WallPoint(P.B,P.SideA^1,Offset);
        if(Escalator)
        {
            // Recess the entire machine into the lower retail floor. Its upstairs
            // comb plate ends at the next wing, across the same joint as a flat plaza.
            P.MouthA-=N*844.;
            P.Path={P.MouthA,P.MouthA+N*76.,P.MouthB-N*52.,P.MouthB};
            P.GateDepth=32.;
        }
        else
        {
            P.Path={P.MouthA,P.MouthB};
            P.GateDepth=PavingJoint*.5;
        }
        P.Widths.Init(P.HalfWidth,P.Path.Num());
    }
    for(int I=0;I<L.Rooms.Num();++I)AddServiceDoors(L,I,Random);
    L.ChooseOpening(Seed);
    return L;
}
