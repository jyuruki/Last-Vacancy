#include "MotelRoom.h"




namespace
{
FIntPoint DressingBucket(FVector P)
{
    return {int32(FMath::FloorToInt(P.X/512.)),int32(FMath::FloorToInt(P.Y/512.))};
}
}
void AMotelRoom::TrackDressing(FVector Position,FVector Size,FRotator Rotation)
{
    const FBox Bounds=FBox(-Size*.5,Size*.5).TransformBy(FTransform(Rotation,Position));
    const auto Lo=DressingBucket(Bounds.Min),Hi=DressingBucket(Bounds.Max);
    for(int X=Lo.X;X<=Hi.X;++X)for(int Y=Lo.Y;Y<=Hi.Y;++Y)
        DressingBounds.FindOrAdd({X,Y}).Add(Bounds);
}
bool AMotelRoom::ClearDressing(const FBox& Bounds) const
{
    const auto Lo=DressingBucket(Bounds.Min),Hi=DressingBucket(Bounds.Max);
    for(int X=Lo.X;X<=Hi.X;++X)for(int Y=Lo.Y;Y<=Hi.Y;++Y)
        if(const auto* Parts=DressingBounds.Find({X,Y}))
            for(const FBox& Part:*Parts)if(Part.Intersect(Bounds))return false;
    return true;
}

// This uses the same wall plane and aperture widths as SectionWalls. Units here
// are world centimetres, including when the surrounding set dressing is scaled.
bool AMotelRoom::ReserveWall(int Room,FName Id,int PreferredSide,double PreferredAlong,double Half,double Low,double High,double ClearDepth,FWallMount& Result)
{
    if(const auto* Existing=WallMounts.FindByPredicate([&](const FWallMount& M){return M.Id==Id && M.Room==Room;}))
    {Result=*Existing;return true;}
    const auto& R=Layout.Rooms[Room];
    for(int Turn=0;Turn<4;++Turn)
    {
        const int Side=(PreferredSide+Turn)%4;
        if(R.MallZone!=INDEX_NONE){
            const int Adjacent=Layout.AdjacentShoppingArea(Room,Side);
            if(Adjacent!=INDEX_NONE && Layout.Rooms[Adjacent].Center.Z<=R.Center.Z+100.)continue;
        }
        const FVector N=FMotelLayout::Normal(Side),T=FMotelLayout::Tangent(Side);
        const double Span=(Side<2?R.Half.Y:R.Half.X)-Half-32.;
        if(Span<=0.)continue;
        const double Preferred=FMath::Clamp(PreferredAlong,-Span,Span);
        TArray<double> Positions={Preferred,-Span,Span};
        for(double Offset=-Span;Offset<Span;Offset+=17.) Positions.Add(Offset);
        Positions.Sort([&](double A,double B){return FMath::Abs(A-Preferred)<FMath::Abs(B-Preferred);});
        for(double Along:Positions)
        {
            const auto Near=[&](double Mid,double Radius){return FMath::Abs(Along-Mid)<Half+Radius+17.;};
            const int Passage=Layout.PassageOn(Room,Side);
            if(Passage!=INDEX_NONE)
            {
                const auto& P=Layout.Passages[Passage];
                const auto Mouth=P.A==Room?P.MouthA:P.MouthB;
                if(Near(FVector::DotProduct(Mouth-R.Center,T),P.HalfWidth)) continue;
            }
            if(R.BaySide==Side && Near(R.BayOffset,R.BayHalf))continue;
            if(Layout.Entrances.ContainsByPredicate([&](const auto& E){return E.Room==Room && E.Side==Side && Near(E.Offset,73.);}))continue;
            if(WallMounts.ContainsByPredicate([&](const auto& M){return M.Room==Room && M.Side==Side && Near(M.Along,M.Half) && Low<M.High+6. && High>M.Low-6.;}))continue;
            const FVector WallFace=Layout.WallPoint(Room,Side,Along)-N*20.;
            if(ClearDepth>0.)
            {
                if(FMotelLayout::IsDistrict(R.Module)){
                    // A panel could be perfectly backed and clear while hidden inside a cutaway
                    // service building. Only reserve frontage visible from the playable floor.
                    const auto* P=GetInteriorPlan(Room);if(!P)continue;
                    const FVector Walk=WallFace-N*(ClearDepth+37.);
                    FBox2D Approach(ForceInit);
                    for(double Sign:{-1.,1.}){
                        Approach+=FVector2D(WallFace+T*(Sign*Half));
                        Approach+=FVector2D(Walk+T*(Sign*42.));}
                    const FVector2D StandXY(Walk);
                    if(!P->FreeDestinationSite(Approach,7.) || !P->FreeDestinationSite(FBox2D(StandXY-FVector2D(36.),StandXY+FVector2D(36.)),2.))continue;
                    TArray<FVector> WalkPath;
                    if(!P->Route(P->Origin+FVector(0,0,88.),Walk+FVector(0,0,88.),WalkPath))continue;
                    FHitResult ViewBlock;
                    if(GetWorld()->LineTraceSingleByChannel(ViewBlock,Walk+FVector(0,0,148.),WallFace-N*14.+FVector(0,0,116.),ECC_Visibility))continue;
                }
                const double Start=13.,Depth=(ClearDepth-Start)*.5;
                const FVector Mid=WallFace-N*(Depth+Start)+FVector(0,0,(Low+High)*.5);
                const FVector Size=Side<2?FVector(Depth,Half,(High-Low)*.48):FVector(Half,Depth,(High-Low)*.48);
                // Wall displays need an unobstructed viewing and interaction space in front.
                // Include rendered-only cabinetry and trim that the pawn sweeps pass through.
                if(Id.ToString().StartsWith(TEXT("Wall")) && !ClearDressing(FBox(Mid-Size,Mid+Size)))continue;
                if(GetWorld()->OverlapBlockingTestByChannel(Mid,FQuat::Identity,ECC_Pawn,FCollisionShape::MakeBox(Size)))continue;
                const FVector Stand=WallFace-N*(ClearDepth+37.)+FVector(0,0,94);
                if(GetWorld()->OverlapBlockingTestByChannel(Stand,FQuat::Identity,ECC_Pawn,FCollisionShape::MakeCapsule(35,85)))continue;
            }
            Result={Room,Side,Id,WallFace,-N,Along,Half,Low,High};
            WallMounts.Add(Result);return true;
        }
    }
    return false;
}

void AMotelRoom::ArcadeBank(int Room)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[Room];
    TGuardValue<FVector> Offset(BuildingAt,FVector::ZeroVector),Scale(ArtScale,FVector::OneVector);
    const TCHAR* Names[]={TEXT("ORBIT RUN"),TEXT("NIGHT RIDER"),TEXT("STAR PATROL"),TEXT("TIDE RUNNER")};
    for(int i=0;i<4;++i)
    {
        FWallMount M;
        if(!ReserveWall(Room,FName(*FString::Printf(TEXT("Cabinet%d"),i)),3,-R.Half.X*.70+i*96.,42,1,177,106,M))continue;
        const FRotator Spin=M.Front.Rotation();
        const FVector Across=FVector::CrossProduct(FVector::UpVector,M.Front);
        const auto Pos=[&](double X,double Y,double Z){return M.Surface+M.Front*X+Across*Y+FVector(0,0,Z);};
        const auto Part=[&](F K,double X,double Y,double Z,double D,double W,double H,bool Solid=false)
        {Box(K,Pos(X,Y,Z),{D,W,H},Spin,Solid);};
        const F Tint=i%2?F::Maroon:F::Petrol;
        Part(F::Coal,42,0,6,84,77,12,true);
        Part(Tint,42,0,54,83,80,88,true);
        Part(F::Coal,33,0,132,66,78,66,true);
        Part(Tint,38,0,166,76,82,22);
        Part(F::Coal,69,0,134,6,73,54);
        Part(F::BlueGlass,73,0,135,3,62,40);
        Part(i%2?F::Neon:F::Moon,75,0,143,1,30,1.4);
        for(int k=0;k<4;++k)Part(F::Brass,75,(k-1.5)*11,128+(k%2)*4,1,4,3);
        Part(F::Steel,85,0,97,31,80,7);
        Pipe(F::Steel,Pos(88,-21,100),Pos(88,-21,111),3);
        Shape(Ball,F::Rust,Pos(88,-21,112),{7,7,7});
        for(int j=0;j<3;++j)Shape(Round,j==0?F::Rust:F::Brass,Pos(88,7+j*9,101),{6,6,2});
        Part(F::Brass,76,0,167,2,74,16);
        Part(F::Coal,77.5,0,167,2,71,13);
        Lettering(Names[i],Pos(79,0,167),Spin.Yaw,7.5,FColor(197,244,216));
        Lamp(Pos(115,0,148),FColor(111,192,194),8,135);
    }
}

