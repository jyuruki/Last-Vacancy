#include "MotelLayout.h"
#include "MotelDestination.h"

namespace
{
    struct FRetailParcel
    {
        int X,Y,Zone;
    };

    constexpr double ShoppingStorey=405.;
    int FloorOf(int Zone){return Zone==6?2:Zone>=4?1:0;}
}

int FMotelLayout::AdjacentShoppingArea(int Index,int Side) const
{
    const auto Out=Normal(Side);
    const auto Slot=Rooms[Index].Slot+FIntPoint(int(Out.X),int(Out.Y));
    return Rooms.IndexOfByPredicate([&](const FRoom& R){return R.Slot==Slot;});
}

FMotelPassageMask FMotelLayout::PublicConcourseEdges() const
{
    FMotelPassageMask Mask;
    for(int I=0;I<Passages.Num();++I)
    {
        const auto& P=Passages[I];
        if(Rooms[P.A].MallZone==Rooms[P.B].MallZone)Mask.Add(I);
    }
    return Mask;
}

FMotelLayout FMotelLayout::BuildOpenMall(int32 Seed)
{
    const uint32 SiteSeed=IsStandardSite(Seed)?0x9e001246u:uint32(Seed);
    FRandomStream Rand(SiteSeed^0x4de14249u);
    const bool Sized=SizedVenue(Seed)>=0;
    const int Target=Sized?TargetSpaces(Seed):0;
    const int Columns=Sized?FMath::Max(4,FMath::RoundToInt(Target*.40)):Rand.RandRange(5,7);
    const int Mid=Columns<5?1:Rand.RandRange(2,Columns-3);
    const bool Mirror=Rand.RandRange(0,1)!=0;
    const int MarketSide=Rand.RandRange(0,1)?1:-1;
    const bool ReturnArcade=(SiteSeed&1u)!=0;
    const int ReturnEnd=MarketSide>0?0:Columns-1;
    TArray<FRetailParcel> Parcels;
    // The common mall starts at the public fountain and runs past several blocks of tenants.
    // Segmentation here assigns encounters and discoveries; only six tenancy limits can close.
    Parcels.Add({Mid,0,0});
    for(int X=0;X<Columns;++X)if(X!=Mid && !(ReturnArcade && X==ReturnEnd))
        Parcels.Add({X,0,X==0?1:X==Columns-1?2:0});
    Parcels.Add({Mid,-1,0});
    for(int X=Mid+MarketSide;X>=0 && X<Columns;X+=MarketSide)
        Parcels.Add({X,-1,3});
    // A return arcade turns the end anchor across a public square. A boulevard
    // instead keeps the anchor on axis, with an optional corner entrance off it.
    if(ReturnArcade)
        Parcels.Add({ReturnEnd+MarketSide,-1,ReturnEnd==0?1:2});
    if(ReturnArcade || Rand.RandRange(0,1))Parcels.Add({ReturnEnd,-1,ReturnEnd==0?1:2});

    const int GalleryFirst=Rand.RandRange(0,1);
    const int GalleryLast=Columns-1-Rand.RandRange(0,1);
    const int GallerySplit=Rand.RandRange(GalleryFirst+1,GalleryLast-1);
    for(int X=GalleryFirst;X<=GalleryLast;++X)
        Parcels.Add({X,1,X<GallerySplit?4:5});
    const int RoofStart=Rand.RandRange(GalleryFirst,GalleryLast-1);
    const int RoofEnd=FMath::Min(GalleryLast,RoofStart+Rand.RandRange(1,2));
    for(int X=RoofStart;X<=RoofEnd;++X)Parcels.Add({X,2,6});

    const int FirstBank=FMath::Max(GalleryFirst,ReturnArcade && ReturnEnd==0?1:0);
    const int LastBank=FMath::Min(GalleryLast,ReturnArcade && ReturnEnd==Columns-1?Columns-2:Columns-1);
    const int MiddleBank=(FirstBank+LastBank)/2;
    if(Sized){
        auto Connected=[&](const FRetailParcel& A,const FRetailParcel& B){
            if(FMath::Abs(A.X-B.X)+FMath::Abs(A.Y-B.Y)!=1)return false;
            if(FloorOf(A.Zone)==FloorOf(B.Zone))return true;
            const int Row=FMath::Min(A.Y,B.Y);
            return Row==0?(A.X==FirstBank || A.X==MiddleBank || A.X==LastBank):(A.X==RoofStart || A.X==RoofEnd);
        };
        for(int I=Parcels.Num()-1;I>0;--I)
            for(int J=0;J<I;++J)if(Parcels[J].X==Parcels[I].X && Parcels[J].Y==Parcels[I].Y){Parcels.RemoveAt(I);break;}
        // Preserve the public entrance, roof terrace and the few real escalator landings.
        while(Parcels.Num()>Target){
            bool Trimmed=false;int RoofLots=0;for(const auto& Lot:Parcels)if(Lot.Y==2)++RoofLots;
            for(int I=Parcels.Num()-1;I>0;--I){
                if(Parcels[I].Y==2 && RoofLots<=1)continue;
                TArray<int> Open={0};
                for(int Head=0;Head<Open.Num();++Head)for(int J=1;J<Parcels.Num();++J)
                    if(J!=I && !Open.Contains(J) && Connected(Parcels[Open[Head]],Parcels[J]))Open.Add(J);
                if(Open.Num()==Parcels.Num()-1){Parcels.RemoveAt(I);Trimmed=true;break;}
            }
            if(!Trimmed)break;
        }
        while(Parcels.Num()<Target){
            const int OldCount=Parcels.Num();
            for(int Row:{-1,0,1,2})for(int X=0;X<Columns && Parcels.Num()<Target;++X){
                if(Parcels.ContainsByPredicate([&](const auto& P){return P.X==X && P.Y==Row;}))continue;
                const FRetailParcel Next={X,Row,Row<0?3:Row==0?0:Row==2?6:X<GallerySplit?4:5};
                if(Parcels.ContainsByPredicate([&](const auto& P){return Connected(P,Next);}))Parcels.Add(Next);
            }
            if(Parcels.Num()==OldCount)break;
        }
    }
    TArray<int> Designs,Alternates;
    FRandomStream TenantDraw(uint32(Seed)^0xf071a31bu);
    MotelDestination::DrawMallCatalog(Seed,Designs,IsStandardSite(Seed)?TenantDraw:Rand);
    for(int I=0;I<MotelDestination::OrdinaryDesigns;++I)if(!Designs.Contains(I))Alternates.Add(I);
    while(Designs.Num()<Parcels.Num()){
        const int Choice=Rand.RandRange(0,Alternates.Num()-1);
        Designs.Add(Alternates[Choice]);Alternates.RemoveAtSwap(Choice);
    }
    // New geometry can mirror, turn and vary the length of every run of storefronts.
    const int QuarterTurn=Rand.RandRange(0,3);
    const FVector Along=Normal(QuarterTurn);
    const FVector Across=FVector::CrossProduct(FVector::UpVector,Along)*(Mirror?1.:-1.);
    TArray<double> XHalf,XCenter;
    double Total=0.;
    for(int X=0;X<Columns;++X){
        const double H=Rand.RandRange(960,1320);
        XHalf.Add(H);XCenter.Add(Total+H);Total+=2.*H;
    }
    const double StreetHalf=Rand.RandRange(1090,1305);
    const double MarketHalf=Rand.RandRange(845,1015);
    const double GalleryHalf=Rand.RandRange(950,1105);
    const double GardenHalf=Rand.RandRange(820,1010);
    const double HalfY[]={MarketHalf,StreetHalf,GalleryHalf,GardenHalf};
    const double CenterY[]={-StreetHalf-MarketHalf,0.,StreetHalf+GalleryHalf,StreetHalf+2.*GalleryHalf+GardenHalf};

    FMotelLayout Mall;
    int Roles[7]={};
    for(int I=0;I<Parcels.Num();++I)
    {
        const auto& Lot=Parcels[I];
        auto& R=Mall.Rooms.AddDefaulted_GetRef();
        R.Slot=FIntPoint(int(Along.X)*Lot.X+int(Across.X)*Lot.Y,int(Along.Y)*Lot.X+int(Across.Y)*Lot.Y);
        R.Module=MallWing;R.MallZone=Lot.Zone;R.MallRole=Roles[Lot.Zone]++;
        R.MallAlong=Along;R.MallAcross=Across;
        R.Center=Along*(XCenter[Lot.X]-Total*.5)+Across*CenterY[Lot.Y+1]+FVector(0,0,FloorOf(Lot.Zone)*ShoppingStorey);
        R.Half=FVector2D(Along.GetAbs()*XHalf[Lot.X]+Across.GetAbs()*HalfY[Lot.Y+1]);
        // A rare destination belongs to a purchasable annexe where its secrets can be discovered.
        const int Choice=(Lot.Zone==0)?Designs.IndexOfByPredicate([](int Id){return !MotelDestination::Rare(Id);}):0;
        R.District=Designs[Choice];Designs.RemoveAt(Choice);
        R.DistrictSeed=Rand.RandHelper(MAX_int32);R.Height=MotelDestination::MallDesign(R.District).Height;
    }
    // Place inclined banks at useful cross-streets, leaving uninterrupted flat overlooking galleries between.
    for(int I=0;I<Parcels.Num();++I)for(int Side=0;Side<4;++Side)
    {
        const int J=Mall.AdjacentShoppingArea(I,Side);
        if(J<=I)continue;
        const auto& A=Mall.Rooms[I];const auto& B=Mall.Rooms[J];
        const bool Grade=A.Center.Z!=B.Center.Z;
        if(Grade){
            const int Row=FMath::Min(Parcels[I].Y,Parcels[J].Y),X=Parcels[I].X;
            if(Row==0 && X!=FirstBank && X!=MiddleBank && X!=LastBank)continue;
            if(Row==1 && X!=RoofStart && X!=RoofEnd)continue;
        }
        auto& Edge=Mall.Passages.AddDefaulted_GetRef();
        Edge.A=I;Edge.B=J;Edge.SideA=Side;Edge.Outside=true;Edge.Style=Rand.RandRange(0,3);
        if(A.Center.Z>B.Center.Z){Swap(Edge.A,Edge.B);Edge.SideA^=1;}
        const auto N=Normal(Edge.SideA);
        const double Span=Side<2?A.Half.Y:A.Half.X;
        const double Offset=Grade?Span*Rand.FRandRange(.42f,.58f)*(Rand.RandRange(0,1)?1.:-1.):0.;
        const FVector Seam=Mall.WallPoint(Edge.A,Edge.SideA,Offset);
        if(Grade){
            Edge.HalfWidth=Rand.RandRange(155,179);
            Edge.MouthA=Seam-N*898.;Edge.MouthB=Mall.WallPoint(Edge.B,Edge.SideA^1,Offset);
            Edge.Path={Edge.MouthA,Edge.MouthA+N*76.,Edge.MouthB-N*52.,Edge.MouthB};
            Edge.GateDepth=32.;
        }else{
            // A localization band straddles a single floor joint. No architectural opening or floor strip is built.
            Edge.HalfWidth=Span;Edge.MouthA=Seam-N*12.;Edge.MouthB=Seam+N*12.;
            Edge.Path={Edge.MouthA,Edge.MouthB};Edge.GateDepth=12.;
        }
        Edge.Widths.Init(Edge.HalfWidth,Edge.Path.Num());
    }
    for(int I=0;I<Mall.Rooms.Num();++I){
        TArray<int> Faces;
        for(int Side=0;Side<4;++Side)if(Mall.AdjacentShoppingArea(I,Side)==INDEX_NONE)Faces.Add(Side);
        if(Faces.IsEmpty())continue;
        const auto& R=Mall.Rooms[I];
        const int Face=Faces[Rand.RandRange(0,Faces.Num()-1)];
        const bool PublicApron=R.MallZone==0 && Parcels[I].Y==-1;
        const int Count=PublicApron?3:Rand.RandRange(1,2);
        const double Span=Face<2?R.Half.Y:R.Half.X;
        for(int K=0;K<Count;++K){
            auto& E=Mall.Entrances.AddDefaulted_GetRef();E.Side=Face;E.Room=I;E.Depth=218.;
            E.Offset=Span*(Count==1?Rand.FRandRange(-.42f,.42f):FMath::Lerp(-.59,.59,double(K)/(Count-1)));
            E.Hand=E.Offset>0?-1:1;E.Window=(K+I)%3==1;
            E.Threshold=Mall.WallPoint(I,Face,E.Offset)+FVector(0,0,90);
            E.Exit=E.Threshold-Normal(Face)*146.;
            E.Hidden=E.Threshold+Normal(Face)*(E.Depth*.38)+Tangent(Face)*(E.Hand*177.);
        }
    }
    TArray<int> Public;
    for(int I=0;I<Mall.Rooms.Num();++I)if(Mall.Rooms[I].MallZone==0)Public.Add(I);
    Mall.StartingRoom=Public[(IsStandardSite(Seed)?TenantDraw:Rand).RandRange(0,Public.Num()-1)];
    return Mall;
}
