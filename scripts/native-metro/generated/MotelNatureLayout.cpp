#include "MotelNature.h"
#include "MotelInterior.h"

namespace Timberline
{
    // The entire catchment shares a rock bed, so neighboring trails meet at their true elevation.
    double Bed(double X,double Y)
    {
        return 75.+.044*X+.026*Y+46.*FMath::Sin(X/1510.+Y/2760.)+25.*FMath::Cos(Y/1100.-X/2050.);
    }
    FVector Forward(const FMotelLayout::FRoom& R){
        if(IsSummit(R)){
            const FVector D=(SummitPoint(R.SnowSeed,.052)-SummitPoint(R.SnowSeed,.04)).GetSafeNormal2D();
            return FVector(-D.Y,D.X,0.);
        }
        return IsRidge(R)?FVector::YAxisVector:FMotelLayout::Normal((uint32(R.DistrictSeed)>>9)%4);
    }
    FVector Kiosk(const FMotelLayout::FRoom& R)
    {
        const FVector D=Forward(R),T=FVector::CrossProduct(FVector::UpVector,D);
        if(IsSummit(R))return AlpineGround(R.SnowSeed,SummitPoint(R.SnowSeed,.045)-D*410.);
        if(IsRidge(R))return MountainGround({670.,6820.,0.});
        return GroundAt(R,R.Center-D*760.+T*590.);
    }
    const TCHAR* Name(int I)
    {
        static const TCHAR* Places[]={TEXT("Cascade Falls"),TEXT("Cathedral Grove"),TEXT("Lupine Meadow"),TEXT("Eagle Crag"),
            TEXT("Aspen Hollow"),TEXT("Otter Creek"),TEXT("Lookout Spur"),TEXT("Fern Canyon"),TEXT("Deer Camp"),
            TEXT("Glacier Garden"),TEXT("Ranger Station"),TEXT("Marmot Moraine")};
        return Places[I%Landforms];
    }
    double TrailDistance(const FMotelLayout::FRoom& R,FVector P)
    {
        if(FMotelLayout::IsWildNatureSeed(R.SnowSeed)){
            const FVector V=P-R.Center;
            const double Size=R.Half.X,Angle=(R.DistrictSeed%169)*.087;
            const double X=V.X+Size*.115*FMath::Sin(V.Y/Size*PI)*FMath::Sin(Angle+V.Y/Size*2.);
            const double Y=V.Y+Size*.11*FMath::Sin(V.X/Size*PI)*FMath::Cos(Angle+V.X/Size*2.);
            const double Loop=FMath::Abs(FMath::Sqrt(X*X*.82+Y*Y)-Size*(.49+.05*FMath::Sin(Angle)));
            return FMath::Min3(Loop,FMath::Abs(X),FMath::Abs(Y));
        }
        if(IsSummit(R))return SnowTrailDistance(R.SnowSeed,P);
        if(IsRidge(R))return RidgeTrailDistance(P);
        const FVector V=P-R.Center;
        const double Phase=(R.District/12)*.68;
        const double X=V.X+117.*FMath::Sin(V.Y/428.+Phase),Y=V.Y+100.*FMath::Sin(V.X/380.-Phase);
        const double Loop=FMath::Abs(FMath::Sqrt(X*X+Y*Y)-510.);
        return FMath::Min3(Loop,FMath::Abs(X),FMath::Abs(Y));
    }
}

FMotelLayout FMotelLayout::BuildNature(int32 Seed){if(IsWildNatureSeed(Seed))return Timberline::MakeWildLayout(Seed);fprintf(stderr,"Legacy nature seeds are not supported by this web native generator\n");std::exit(2);}

FMotelInterior FMotelInterior::Nature(const FMotelLayout& L,int Index)
{
    using namespace Timberline;
    const auto& R=L.Rooms[Index];
    if(IsSummit(R)){
        FMotelInterior Plan;Plan.Type=R.Module;Plan.Origin=R.Center;Plan.SnowRouteSeed=R.SnowSeed;
        Plan.Lower=FVector2D(R.Center)-R.Half;Plan.Upper=FVector2D(R.Center)+R.Half;
        Plan.Cells.Add({R.Center,FBox2D(Plan.Lower,Plan.Upper),TEXT("Glasshorn Massif")});
        Plan.ViewFloor=SummitPoint(R.SnowSeed,.09);Plan.ViewTarget=SummitPoint(R.SnowSeed,.16)+FVector(0,0,170.);
        return Plan;
    }
    if(IsRidge(R))return MountainTraverse(L,Index);
    FMotelInterior Plan;Plan.Type=R.Module;Plan.Origin=R.Center;Plan.Lower=FVector2D(R.Center)-R.Half;Plan.Upper=FVector2D(R.Center)+R.Half;
    if(FMotelLayout::IsWildNatureSeed(R.SnowSeed))Plan.WildTerrainSeed=R.SnowSeed;
    Plan.Cells.Add({R.Center,FBox2D(Plan.Lower,Plan.Upper),Name(Form(R))});
    const FVector D=Forward(R),T=FVector::CrossProduct(FVector::UpVector,D);
    auto Place=[&](int Kind,double X,double Y,double RadiusX,double RadiusY)
    {
        const FVector At=GroundAt(R,R.Center+D*X+T*Y);
        const FVector Span=D.GetAbs()*RadiusX+T.GetAbs()*RadiusY;
        Plan.Fixtures.Add({At,FVector2D(Span),uint8(Kind),float(D.Rotation().Yaw)});
        if(Kind!=Wildflowers)Plan.Obstacles.Emplace(FVector2D(At)-FVector2D(Span),FVector2D(At)+FVector2D(Span));
    };
    static const int First[]={Outcrop,Firs,Wildflowers,Outcrop,Aspens,BridgeLog,Lookout,Firs,Camp,Outcrop,Snag,Cairn};
    static const int Second[]={Firs,Snag,Cairn,Snag,Wildflowers,Cairn,Firs,Outcrop,BridgeLog,Aspens,Camp,Outcrop};
    const int Theme=Form(R),Pattern=R.District/Landforms;
    // Three crossing patterns: a wooded median, a diagonal boulder split, or two offset trail islands.
    const double X=Pattern%3==0?0.:Pattern%3==1?280.:-270.;
    const double Y=Pattern/3==0?240.:Pattern/3==1?-260.:65.;
    auto Island=[&](int Kind,double Along,double Across){
        const double RX=Kind==Lookout?137.:Kind==BridgeLog?157.:Kind==Wildflowers?175.:Kind==Outcrop?142.:101.;
        const double RY=Kind==BridgeLog?53.:Kind==Outcrop?120.:Kind==Lookout?137.:91.;
        Place(Kind,Along,Across,RX,RY);
    };
    Island(First[Theme],X,Y);Island(Second[Theme],330.-X*.32,-410.);
    Island(Theme==AspenGlade?Aspens:Theme==HighMeadow?Wildflowers:Firs,-505.,-362.+55.*(Pattern%3));
    if(Pattern>=4)Island(Theme==TalusGarden?Outcrop:Cairn,590.,350.);
    const FVector Pad=Kiosk(R);
    Plan.Obstacles.Emplace(FVector2D(Pad)-FVector2D(110.,110.),FVector2D(Pad)+FVector2D(110.,110.));
    if(Index==L.StartingRoom){
        const FVector Sign=GroundAt(R,Pad+T*237.);
        const FVector2D Half(D.GetAbs()*16.+T.GetAbs()*85.);
        Plan.Obstacles.Emplace(FVector2D(Sign)-Half,FVector2D(Sign)+Half);
    }
    TArray<FVector> Anchors={R.Center,R.Center+D*675.,R.Center-D*650.,R.Center+T*680.,R.Center-T*685.};
    for(const auto& P:L.Passages){
        if(P.A==Index)Anchors.Add(P.MouthA-FMotelLayout::Normal(P.SideA)*95.);
        if(P.B==Index)Anchors.Add(P.MouthB+FMotelLayout::Normal(P.SideA)*95.);
    }
    for(const auto& E:L.Entrances)if(E.Room==Index)Anchors.Add(E.Exit);
    Plan.BakeRoutes(Anchors);
    Plan.ViewFloor=Ground(R.Center-D*670.-T*365.);
    Plan.ViewTarget={0,0,340.};
    if(R.MountainTerrain){
        // Arrive on a clear stretch of this trail facing its own open route.
        const int Open=Index==L.StartingRoom?L.OpenTrailAtStart():INDEX_NONE;
        const auto* FirstGate=L.Passages.IsValidIndex(Open)?&L.Passages[Open]:nullptr;
        FVector Toward=FirstGate?(FirstGate->Mid()-R.Center).GetSafeNormal2D():D;
        const FVector Across(-Toward.Y,Toward.X,0.);
        FVector Best=R.Center;
        double Longest=-1.;
        for(double Offset:{0.,330.,-330.,600.,-600.}){
            const FVector At=R.Center-Toward*490.+Across*Offset;
            // The choices lie inside the public paths and keep a clear first stride.
            if(!Plan.Clear(At,At+Toward*140.))continue;
            double Reach=140.;
            while(Reach<960. && Plan.Clear(At,At+Toward*(Reach+100.)))Reach+=100.;
            if(Reach>Longest){Longest=Reach;Best=At;}
        }
        Plan.ViewFloor=GroundAt(R,Best);
        Plan.ViewTarget=GroundAt(R,Best+Toward*1050.)+FVector(0,0,145.);
        if(Plan.WildTerrainSeed && Index==L.StartingRoom){
            const auto& W=Wildland(R.SnowSeed);
            if(W.AlpineOnly){
                const auto* Peak=W.Peaks.FindByPredicate([&](const auto& K){return K.Slot==R.Slot;});
                if(Peak){Plan.ViewFloor=Peak->Crown;Plan.ViewTarget=GroundAt(R,Peak->Crown+Toward*3800.)+FVector(0,0,60.);}
            }
        }
    }
    return Plan;
}
