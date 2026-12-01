#include "MotelInterior.h"
#include "MotelDestination.h"

namespace
{
    // Relative to the actual shell. The first article is the visual landmark;
    // later pieces determine where the chase splits, rejoins or changes direction.
    struct FPlace {float X,Y;uint8 Role;int8 Turn;};
    constexpr FPlace Programs[][6]={
        {{-.42f,-.38f,0,0},{.49f,-.42f,1,0},{.49f,.42f,1,2},{-.49f,.42f,2,0},{.04f,-.63f,2,0},{.04f,.63f,2,2}},
        {{-.35f,.30f,0,0},{.37f,-.33f,1,2},{.39f,.38f,0,2},{-.38f,-.39f,1,0},{-.65f,.02f,2,1},{.65f,.02f,2,3}},
        {{.48f,.08f,0,1},{.28f,-.51f,1,0},{-.33f,-.52f,2,0},{.27f,.52f,1,2},{-.35f,.51f,2,2},{-.62f,.03f,2,1}},
        {{-.54f,-.18f,0,1},{-.51f,.46f,1,1},{.47f,-.40f,2,3},{.48f,.07f,2,3},{.48f,.49f,1,3},{.03f,-.63f,2,0}},
        {{-.32f,-.46f,0,0},{.03f,.45f,1,2},{.41f,-.34f,1,1},{-.62f,.38f,2,1},{.62f,.34f,2,3},{.02f,-.65f,2,0}},
        {{-.38f,.40f,0,2},{.42f,.42f,1,1},{-.42f,-.43f,1,3},{.43f,-.40f,2,0},{.66f,.20f,2,1},{-.65f,-.15f,2,3}},
        {{.10f,-.53f,0,0},{-.48f,-.44f,1,1},{.52f,-.42f,1,3},{-.54f,.37f,2,1},{.54f,.37f,2,3},{0.f,.64f,2,2}},
        {{-.52f,.33f,0,1},{.07f,.52f,1,2},{.50f,.32f,2,3},{-.52f,-.37f,1,1},{.12f,-.54f,2,0},{.54f,-.34f,1,3}},
        {{.40f,.17f,0,1},{.29f,-.51f,2,0},{-.21f,-.60f,1,0},{-.51f,-.23f,1,1},{-.54f,.38f,2,1},{-.10f,.60f,2,2}},
        {{0.f,.35f,0,2},{-.61f,.03f,1,1},{.61f,.03f,1,3},{-.45f,-.56f,2,0},{.45f,-.56f,2,0},{.13f,.69f,2,2}},
        {{.50f,.04f,0,1},{.48f,-.53f,1,0},{.48f,.55f,1,2},{-.06f,.49f,2,2},{-.47f,.46f,2,2},{-.50f,-.46f,2,0}},
        {{-.39f,-.36f,0,0},{.38f,.31f,1,2},{-.58f,.38f,2,1},{.55f,-.40f,2,3},{.05f,.62f,1,2},{.11f,-.61f,2,0}}
    };
}
FMotelInterior FMotelInterior::District(const FMotelLayout& L,int Index)
{
    if(L.Rooms[Index].MallZone!=INDEX_NONE)return BuildDestinationPlan(L,Index,0);
    // A mirrored footprint can leave a clear but isolated pocket between wall
    // furniture and the shell. Keep the wing and its doors, changing its local
    // placement only when an actor cannot complete its actual circuit.
    FMotelInterior Best;int Fewest=MAX_int32;
    for(uint32 Variation=0;Variation<12;++Variation){
        auto Candidate=BuildDestinationPlan(L,Index,Variation);
        int Misses=0;TArray<FVector> Trace;const FVector Lift(0,0,88.);
        const auto Check=[&](FVector From,FVector To){
            if(!Candidate.Route(From+Lift,To+Lift,Trace,false))++Misses;
        };
        for(int I=0;I<Candidate.Circuit.Num();++I)
            Check(Candidate.Circuit[I],Candidate.Circuit[(I+1)%Candidate.Circuit.Num()]);
        for(const auto& Stair:Candidate.Stairs)Check(Candidate.Origin,Stair.Approach());
        if(!Misses)return Candidate;
        if(Misses<Fewest){Best=MoveTemp(Candidate);Fewest=Misses;}
    }
    return Best;
}
FMotelInterior FMotelInterior::BuildDestinationPlan(const FMotelLayout& L,int Index,uint32 Variation)
{
    using namespace MotelDestination;
    auto R=L.Rooms[Index];
    if(Variation)R.DistrictSeed=HashCombineFast(uint32(R.DistrictSeed),Variation*0x9e3779b9u);
    const auto& DesignSpec=DesignForModule(R.Module,R.District);
    FMotelInterior P;P.Type=R.Module;P.Origin=R.Center;P.Columns=P.Rows=1;
    P.Lower=FVector2D(R.Center)-R.Half;P.Upper=FVector2D(R.Center)+R.Half;
    P.Cells.Add({R.Center,FBox2D(P.Lower,P.Upper),DesignSpec.Name});
    TArray<FVector> Anchors={R.Center};
    TArray<FBox2D> Reserved;
    const auto Frontage=[&](FVector Mouth,int Side,double Width)
    {
        const FVector N=FMotelLayout::Normal(Side),T=FMotelLayout::Tangent(Side);
        const FVector Pad=Mouth-N*133.;
        const FVector Extent=N.GetAbs()*168.+T.GetAbs()*(Width+55.);
        Reserved.Add(FBox2D(FVector2D(Pad-Extent),FVector2D(Pad+Extent)));
        Anchors.Add(Mouth-N*145.);
    };
    for(const auto& Gate:L.Passages)
    {
        if(Gate.A==Index)Frontage(Gate.MouthA,Gate.SideA,Gate.HalfWidth);
        else if(Gate.B==Index)Frontage(Gate.MouthB,Gate.SideA^1,Gate.HalfWidth);
        if(Gate.A!=Index || R.Module!=FMotelLayout::MallWing || Gate.MouthA.Z>=Gate.MouthB.Z)continue;
        const FVector N=FMotelLayout::Normal(Gate.SideA),T=FMotelLayout::Tangent(Gate.SideA);
        const FVector Wall=L.WallPoint(Index,Gate.SideA);
        if(FVector::DotProduct(Wall-Gate.MouthA,N)<300.)continue;
        // The incline occupies this shop's ground floor. Ground routes can go
        // around the machine and approach its comb plate from the open landing.
        const FVector Start=Gate.MouthA+N*36.,End=Gate.MouthB;
        const FVector Shoulder=T*(Gate.HalfWidth+8.);
        FBox2D Machine(ForceInit);
        Machine+=FVector2D(Start-Shoulder);Machine+=FVector2D(Start+Shoulder);
        Machine+=FVector2D(End-Shoulder);Machine+=FVector2D(End+Shoulder);
        Reserved.Add(Machine.ExpandBy(65.));P.Obstacles.Add(Machine);
    }
    for(const auto& E:L.Entrances)if(E.Room==Index)Frontage(E.Threshold,E.Side,85.);
    const bool Mall=R.Module==FMotelLayout::MallWing;
    const auto BackedWall=[&](int Side){
        if(R.MallZone==INDEX_NONE)return true;
        const int Adjacent=L.AdjacentShoppingArea(Index,Side);
        return Adjacent==INDEX_NONE || L.Rooms[Adjacent].Center.Z>R.Center.Z+100.;
    };
    if(!Mall)P.PlanBuildingMasses(R,Reserved);
    // Keep a properly backed machine bay and a physical 205 cm interaction apron.
    const float WallYaws[]={90.f,-90.f,180.f,0.f};
    for(int K=0;K<4 && !P.StationPad.IsSet();++K)
    {
        const int Side=(K+R.District)%4;const FVector N=FMotelLayout::Normal(Side),T=FMotelLayout::Tangent(Side);
        if(!BackedWall(Side))continue;
        const double Span=Side<2?R.Half.Y:R.Half.X;
        const FVector2D Half(T.GetAbs()*100.+N.GetAbs()*54.);
        for(double Fraction:{.34,-.34,.58,-.58,.78,-.78,0.,.15,-.15})
        {
            const FVector Center=L.WallPoint(Index,Side,Fraction*Span)-N*74.;
            const FVector2D A(Center),B(Center-N*205.);
            const FBox2D Body(A-Half,A+Half);FBox2D Apron(ForceInit);Apron+=A;Apron+=B;Apron=Apron.ExpandBy(52.);
            if(!P.FreeDestinationSite(Body,35.) || !P.FreeDestinationSite(Apron,25.) ||
                Reserved.ContainsByPredicate([&](const FBox2D& V){return V.Intersect(Body.ExpandBy(20.)) || V.Intersect(Apron);}))continue;
            P.StationPad=FFixture{Center,Half,255,WallYaws[Side],true};
            P.Obstacles.Add(Body);
            if(Mall)Reserved.Add(Body.ExpandBy(44.));
            Reserved.Add(Apron);Anchors.Add(FVector(B,R.Center.Z));break;
        }
    }
    for(int K=0;K<4 && !P.GunPad.IsSet();++K){
        const int Side=(R.District+2+K)%4;const FVector N=FMotelLayout::Normal(Side),T=FMotelLayout::Tangent(Side);
        if(!BackedWall(Side))continue;
        const double Span=Side<2?R.Half.Y:R.Half.X;
        for(int I=0;I<35;++I){
            const double Fraction=(I%2?1.:-1.)*((I+1)/2)*.05;
            const FVector Face=L.WallPoint(Index,Side,Fraction*Span)-N*20.;
            const FVector2D A(Face),B(Face-N*212.);FBox2D Lane(ForceInit);
            for(int J:{-1,1}){Lane+=A+FVector2D(T)*(J*88.);Lane+=B+FVector2D(T)*(J*42.)-FVector2D(N)*40.;}
            if(!P.FreeDestinationSite(Lane,12.) || Reserved.ContainsByPredicate([&](const auto& V){return V.Intersect(Lane);}))continue;
            P.GunPad=FFixture{Face,FVector2D(T.GetAbs()*86.+N.GetAbs()*3.),254,WallYaws[Side],true};
            Reserved.Add(Lane);Anchors.Add(FVector(B,R.Center.Z));break;
        }
    }
    // Reserve a narrow finished wall and its approach before placing a deck or furniture.
    for(int K=0;K<4 && !P.ExpeditionPad.IsSet();++K){
        const int Side=(R.District+1+K)%4;
        if(!BackedWall(Side))continue;
        const FVector N=FMotelLayout::Normal(Side),T=FMotelLayout::Tangent(Side);
        const double Span=Side<2?R.Half.Y:R.Half.X;
        for(int I=0;I<33;++I){
            const double Along=(I%2?1.:-1.)*((I+1)/2)*.051*Span;
            const FVector Face=L.WallPoint(Index,Side,Along)-N*22.;
            FBox2D Lane(ForceInit);
            Lane+=FVector2D(Face+T*64.+N*2.);Lane+=FVector2D(Face-T*64.-N*201.);
            if(!P.FreeDestinationSite(Lane,16.) || Reserved.ContainsByPredicate([&](const FBox2D& B){return B.Intersect(Lane);}))continue;
            P.ExpeditionPad=FFixture{Face,FVector2D(T.GetAbs()*64.+N.GetAbs()*8.),253,WallYaws[Side],true};
            Reserved.Add(Lane);Anchors.Add(Face-N*155.);break;
        }
    }
    if(R.MallZone!=INDEX_NONE){
        P.PlanMallShop(L,Index,Reserved,Anchors);
        P.PlanConcourseFurniture(L,Index,Reserved,Anchors);
        P.BakeRoutes(Anchors);
        return P;
    }
    if(Mall)P.PlanBuildingMasses(R,Reserved);
    P.PlanDestinationHeight(R,Reserved,Anchors);
    const double XSign=(uint32(R.DistrictSeed)&1)?1.:-1.,YSign=(uint32(R.DistrictSeed)&2)?1.:-1.;
    const EProp Models[]={DesignSpec.Hero,DesignSpec.Companion,DesignSpec.Detail};
    const auto BuiltIn=[](EProp Model){
        switch(Model){
        case EProp::Wardrobe: case EProp::Washer: case EProp::Postboxes: case EProp::Mirror:
        case EProp::Archive: case EProp::Dispatch: case EProp::Radio: case EProp::Jukebox:
        case EProp::Newspaper: case EProp::Boiler: case EProp::ShootingStars: case EProp::Sewing:return true;
        default:return false;}
    };
    const auto WallUnit=[&](EProp Model,int StartSide,double Aim,double Scale)
    {
        for(int K=0;K<4;++K)
        {
            const int Side=(StartSide+K)%4;const auto N=FMotelLayout::Normal(Side),T=FMotelLayout::Tangent(Side);
            const FVector2D Size=Footprint(Model)*Scale;
            const FVector2D Half(T.GetAbs()*Size.X+N.GetAbs()*Size.Y);
            const double Span=Side<2?R.Half.Y:R.Half.X;
            const float Yaws[]={90.f,-90.f,180.f,0.f};
            for(double F:{Aim,-Aim,.53,-.53,.27,-.27,0.,.74,-.74})
            {
                const double Along=FMath::Clamp(F*Span,-Span+Size.X+195.,Span-Size.X-195.);
                const FVector Center=L.WallPoint(Index,Side,Along)-N*(20.+Size.Y);
                const FBox2D Box(FVector2D(Center)-Half,FVector2D(Center)+Half);
                if(!P.FreeDestinationSite(Box,48.) || Reserved.ContainsByPredicate([&](const auto& B){return B.Intersect(Box);}) ||
                    P.Obstacles.ContainsByPredicate([&](const auto& B){return B.ExpandBy(143.).Intersect(Box);}))continue;
                P.Fixtures.Add({Center,Half,uint8(Model),Yaws[Side],true});P.Obstacles.Add(Box);return true;
            }
        }
        return false;
    };
    const FBox2D CenterLane(FVector2D(R.Center)-FVector2D(65.),FVector2D(R.Center)+FVector2D(65.));
    const int Program=uint8(DesignSpec.Route);
    for(int PlaceIndex=0;PlaceIndex<UE_ARRAY_COUNT(Programs[Program]);++PlaceIndex)
    {
        const FPlace& Place=Programs[Program][PlaceIndex];
        const EProp Model=Models[Place.Role];
        const int Quarter=Place.Turn;
        const double Scale=Place.Role==0?1.:.88;
        if(BuiltIn(Model) && WallUnit(Model,(Quarter+R.District)%4,Place.X*XSign,Scale))continue;
        FVector2D Half=Footprint(Model)*Scale;if(Quarter%2)Swap(Half.X,Half.Y);
        bool Placed=false;
        for(FVector2D Nudge:{FVector2D(0,0),{.10,.07},{-.12,.08},{.08,-.14},{-.10,-.12},{.16,.13},{-.16,.15},{0.,-.21},{.51,.0},{-.48,0.},{0.,.47},{0.,-.52},{-.73,.56},{.63,-.56},{-.77,-.55},{.68,.61}})
        {
            FVector2D Co=FVector2D(R.Center)+(FVector2D(Place.X*XSign,Place.Y*YSign)+Nudge)*R.Half;
            Co.X=FMath::Clamp(Co.X,P.Lower.X+Half.X+142.,P.Upper.X-Half.X-142.);
            Co.Y=FMath::Clamp(Co.Y,P.Lower.Y+Half.Y+142.,P.Upper.Y-Half.Y-142.);
            const FBox2D Foot(Co-Half,Co+Half);
            if(!P.FreeDestinationSite(Foot,50.) || CenterLane.Intersect(Foot) || Reserved.ContainsByPredicate([&](const auto& B){return B.Intersect(Foot);})
                || P.Obstacles.ContainsByPredicate([&](const auto& B){return B.ExpandBy(120.).Intersect(Foot);}))continue;
            P.Fixtures.Add({FVector(Co,R.Center.Z),Half,uint8(Model),float(Quarter*90)});
            P.Obstacles.Add(Foot);Placed=true;break;
        }
        if(!Placed && P.Fixtures.IsEmpty())
        {
            // The central quarter is deliberately clear of perimeter gates.
            const FVector2D HalfSize=Half*.78;
            for(double U:{-.25,.25,-.52,.52,-.70,.70,0.})for(double V:{-.27,.27,.51,-.51,-.68,.68}){
                if(Placed)break;
                const FVector2D Co=FVector2D(R.Center)+R.Half*FVector2D(U,V);
                const FBox2D B(Co-HalfSize,Co+HalfSize);
                if(!P.FreeDestinationSite(B,44.) || !FBox2D(P.Lower,P.Upper).ExpandBy(-66.).IsInsideOrOn(B.Min) ||
                    !FBox2D(P.Lower,P.Upper).ExpandBy(-66.).IsInsideOrOn(B.Max) || CenterLane.Intersect(B) ||
                    Reserved.ContainsByPredicate([&](const auto& Gate){return Gate.Intersect(B);}))continue;
                P.Fixtures.Add({FVector(Co,R.Center.Z),HalfSize,uint8(Model),float(Quarter*90)});P.Obstacles.Add(B);Placed=true;
            }
        }

        if(!Placed && PlaceIndex==0){
            // A large landmark may need the reciprocal orientation in a tightly cut
            // corner. Search the real remaining floor before placing its companions.
            for(double Factor:{.86,.73,.62,.51})for(int Rot=0;Rot<2 && !Placed;++Rot){
                FVector2D Size=Half*Factor;if(Rot)Swap(Size.X,Size.Y);
                const auto Inside=FBox2D(P.Lower,P.Upper).ExpandBy(-75.);
                for(double U=Inside.Min.X+Size.X;U<Inside.Max.X-Size.X && !Placed;U+=63.)
                    for(double V=Inside.Min.Y+Size.Y;V<Inside.Max.Y-Size.Y && !Placed;V+=63.){
                        const FVector2D At(U,V);const FBox2D Box(At-Size,At+Size);
                        if(!P.FreeDestinationSite(Box,93.) || CenterLane.Intersect(Box) ||
                            Reserved.ContainsByPredicate([&](const auto& Other){return Other.Intersect(Box.ExpandBy(8.));}))continue;
                        P.Fixtures.Add({FVector(At,R.Center.Z),Size,uint8(Model),float((Quarter+Rot)*90)});P.Obstacles.Add(Box);Placed=true;
                    }
            }
        }
    }
    // A working building also has furniture at the walls. Leave deliberate
    // circulation space between the wall groups, freestanding islands and doors.
    const EProp Extra=Mall?EProp::Bench:MotelDestination::Outside(DesignSpec.Building)?(R.Module==FMotelLayout::FerryWing?EProp::LobsterPots:EProp::Hedge):
        DesignSpec.Building==EBuilding::Hall || DesignSpec.Building==EBuilding::Parlor?EProp::Bench:
        R.Module==FMotelLayout::FerryWing?EProp::CableDrum:EProp::CageCart;
    for(int Side=0;Side<4;++Side){
        const EProp Model=Side==0?DesignSpec.Companion:Side==2?DesignSpec.Detail:Extra;
        const bool CanBack=BuiltIn(Model) || Model==EProp::Bench || Model==EProp::Hedge || Model==EProp::CageCart ||
            Model==EProp::LobsterPots || Model==EProp::TravelCases || Model==EProp::CableDrum || Model==EProp::Tyres || Model==EProp::Pallet;
        WallUnit(CanBack?Model:Extra,Side,(Side%2?.48:-.48),.90);
    }
    // In a cut-back storefront a full-size freestanding fixture may no longer
    // fit its usual bay. Look for a small exhibit with clear paths all around it.
    const EProp Exhibit=BuiltIn(DesignSpec.Detail)?(R.Module==FMotelLayout::FerryWing?EProp::TravelCases:EProp::Flowers):DesignSpec.Detail;
    if(P.Fixtures.Num()<4){
        const FVector2D Half=Footprint(Exhibit)*.66;
        for(double U:{-.63,.64,-.40,.44,-.20,.19,.02})for(double V:{-.62,.62,-.36,.39,-.16,.17}){
            if(P.Fixtures.Num()>=4)break;
            const FVector2D Center=FVector2D(R.Center)+FVector2D(U,V)*R.Half;const FBox2D B(Center-Half,Center+Half);
            if(!P.FreeDestinationSite(B,107.) || CenterLane.Intersect(B) ||
                Reserved.ContainsByPredicate([&](const auto& X){return X.Intersect(B.ExpandBy(12.));}))continue;
            P.Fixtures.Add({FVector(Center,R.Center.Z),Half,uint8(Exhibit),0.f});P.Obstacles.Add(B);
        }
    }
    // Sample the usable outline, including recessed walls and service cores.
    const FVector Focus=P.Fixtures.IsEmpty()?R.Center:P.Fixtures[0].Center;
    P.ViewTarget=Focus+FVector(0,0,115);
    P.ViewFloor=R.Center;double Best=0;
    for(int I=0;I<12;++I){
        const double Angle=I*PI/6.;const FVector2D Dir(FMath::Cos(Angle),FMath::Sin(Angle));
        const FVector2D Border=R.Half*Dir/FMath::Max(FMath::Abs(Dir.X),FMath::Abs(Dir.Y));
        for(double K:{.89,.80,.72,.64,.56,.48}){
            const FVector Point=R.Center+FVector(Border*K,0);
            if(!P.Clear(Point,Point))continue;
            P.Circuit.Add(Point);Anchors.Add(Point);
            if(!P.Fixtures.IsEmpty() && P.Clear(Point,P.Fixtures[0].Center+(Point-P.Fixtures[0].Center).GetSafeNormal2D()*(P.Fixtures[0].Half.Size()+60.))){
                const double D=FVector::DistSquared2D(Point,P.ViewTarget);if(D>Best){Best=D;P.ViewFloor=Point;}}
            break;
        }
    }
    P.BakeRoutes(Anchors);return P;
}
