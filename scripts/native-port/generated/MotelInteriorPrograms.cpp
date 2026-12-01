#include "MotelInterior.h"

namespace
{
FBox2D BoundsOf(FVector A,FVector B)
{return {FVector2D(FMath::Min(A.X,B.X),FMath::Min(A.Y,B.Y)),FVector2D(FMath::Max(A.X,B.X),FMath::Max(A.Y,B.Y))};}
}
FMotelInterior FMotelInterior::GenerateDistinct(const FMotelLayout& L,int Room,int Seed,uint32 Variant)
{
    FMotelInterior P;const auto& R=L.Rooms[Room];P.Type=R.Module;P.Origin=R.Center;
    FRandomStream Random(HashCombineFast(uint32(Seed?Seed:19561123),uint32(R.Module*193+Variant*1433+19)));
    P.Axis=Random.RandRange(0,1)?FVector::ForwardVector:FVector::RightVector;
    P.Out=FVector::CrossProduct(FVector::UpVector,P.Axis);
    if(Random.RandRange(0,1))P.Axis*=-1.;
    if(Random.RandRange(0,1))P.Out*=-1.;
    const double A=FMath::Abs(P.Axis.X)>.5?R.Half.X:R.Half.Y,B=FMath::Abs(P.Out.X)>.5?R.Half.X:R.Half.Y;
    const auto At=[&](double u,double v,double h=0.){return R.Center+P.Axis*u+P.Out*v+FVector(0,0,h);};
    const auto Box=[&](double a,double b,double c,double d){return BoundsOf(At(a,b),At(c,d));};
    P.Lower=FVector2D(R.Center)-R.Half;P.Upper=FVector2D(R.Center)+R.Half;
    const bool Diner=P.Type==FMotelLayout::Diner,Laundry=P.Type==FMotelLayout::Laundry;
    const double H=Laundry?Random.RandRange(235,255):Random.RandRange(263,296);
    TArray<FVector> Anchors={R.Center};TArray<FBox2D> Mouths;
    const auto Aperture=[&](FVector Wall,FVector Normal,double Width,FVector Outside)
    {
        const FVector Side(-Normal.Y,Normal.X,0);Wall.Z=0;Outside.Z=0;
        Mouths.Add(BoundsOf(Wall-Side*(Width+30.),Wall+Side*(Width+30.)-Normal*140.));
        Anchors.Add(Wall-Normal*92.);Anchors.Add(Outside);
    };
    for(const auto& E:L.Entrances)if(E.Room==Room)
        Aperture(E.Threshold,FMotelLayout::Normal(E.Side),75.,E.Exit);
    for(const auto& V:L.Passages)if(V.A==Room || V.B==Room)
    {
        const bool First=V.A==Room;
        const FVector W=First?V.MouthA:V.MouthB,N=FMotelLayout::Normal(First?V.SideA:(V.SideA^1));
        Aperture(W,N,V.HalfWidth,W-N*115.);
    }
    if(R.BaySide!=INDEX_NONE)
    {
        const FVector W=L.WallPoint(Room,R.BaySide,R.BayOffset),N=FMotelLayout::Normal(R.BaySide);
        Aperture(W,N,R.BayHalf,W-N*97.);
    }
    const auto Zone=[&](double a,double b,double c,double d,const TCHAR* Role)
    {const auto F=Box(a,b,c,d);P.Cells.Add({FVector(F.GetCenter(),0.),F,Role});};
    const auto Platform=[&](double a,double b,double c,double d)
    {const auto F=Box(a,b,c,d);P.Platforms.Add({FVector(F.Min,H),FVector(F.Max,H)});};
    const auto Flight=[&](FVector Top,FVector D,double Run,bool Turn)
    {
        FStair S;S.Top=Top;S.Width=S.FootWidth=Laundry?170.:166.;S.Form=Laundry?PressLanding:SwitchgearStair;
        S.Foot=S.Top-D*Run;S.Foot.Z=0;S.Turn=Turn;
        if(Turn)
        {
            const double Half=S.Width*.5;S.Landing=Top-D*(Run*.53+Half);S.Landing.Z=H*.43;
            S.Foot=S.Landing-P.Out*(Half+161.);S.Foot.Z=0;
            S.Path={S.Foot,S.Landing-P.Out*Half,S.Landing,S.Landing+D*Half,S.Top};
        }
        else
        {
            S.Landing=FMath::Lerp(S.Foot,Top,.44);S.Path={S.Foot,S.Landing-D*51.,S.Landing+D*51.,Top};
        }
        P.Stairs.Add(S);
        for(int j=1;j<S.Path.Num();++j)
        {
            const FVector M=S.Path[j-1],N=S.Path[j],T=(N-M).GetSafeNormal2D(),Across(-T.Y,T.X,0);
            P.Obstacles.Add(BoundsOf(M-Across*(S.Width*.5+3.),N+Across*(S.Width*.5+3.)));
        }
        if(Turn)P.Obstacles.Add(FBox2D(FVector2D(S.Landing)-FVector2D(S.Width*.5+3.),FVector2D(S.Landing)+FVector2D(S.Width*.5+3.)));
        Anchors.Add(S.Approach());
    };
    struct FPartition{FVector A,B;uint8 Style;};
    TArray<FPartition> Partitions;
    const auto Wall=[&](double a,double b,double c,double d,int Style=0)
    {Partitions.Add({At(a,b),At(c,d),uint8(Style)});};
    struct FPropSlot{FVector Center,Direction;double HalfX,HalfY;uint8 Model;};
    TArray<FPropSlot> Slots;
    const auto Prop=[&](double u,double v,int Model,double Len,double Wide,bool Across=false)
    {Slots.Add({At(u,v),Across?P.Out:P.Axis,Len,Wide,uint8(Model)});};
    if(Diner)
    {
        // A central kitchen with three public faces, two staff doors and a booth passage along the front.
        const double Left=-A*Random.FRandRange(.38,.56),Right=A*Random.FRandRange(.12,.31);
        const double Front=-B*Random.FRandRange(.19,.33),Back=B*Random.FRandRange(.27,.46);
        const double Hatch=Random.FRandRange(.33,.67);
        Wall(Left,Front,Right,Front,3);Wall(Right,Front,Right,Back-191.);
        Wall(Left,Back,Left+(Right-Left)*Hatch-98.,Back);Wall(Left+(Right-Left)*Hatch+98.,Back,Right,Back);
        Wall(Left,Front,Left,Front+.39*(Back-Front));Wall(Left,Front+.39*(Back-Front)+195.,Left,Back);
        const double AlcoveX=Left-155.;
        Wall(AlcoveX-.22*A,Front-B*.18,AlcoveX,Front-B*.18);
        Wall(Right+200.,Back+.12*B,A*.78,Back+.12*B);
        Zone(-A+40,-B+40,Left,Back,TEXT("Window booths"));Zone(Left,-B+40,Right,Front,TEXT("Counter seats"));
        Zone(Left,Front,Right,Back,TEXT("Kitchen"));Zone(Right,Front,A-40,Back,TEXT("Dining floor"));
        Zone(Left,Back,A-40,B-40,TEXT("Service pantry"));Zone(Right,-B+40,A-40,Front,TEXT("Late tables"));
        P.ViewFloor=At((Right+A)*.5,Front-B*.20);P.ViewTarget=At((Left+Right)*.5,Front,123);
        Prop(Right+(A-Right)*.50,Front-165.,21,51.,40.);
        for(int i=0;i<5;++i)
        {
            const double u=FMath::Lerp(-A+280.,A-270.,(i+.35)/5.);
            Prop(u,-B+135,0,100,47);Prop(u,B-138,4,96,46);
        }
        for(int i=0;i<4;++i)
        {
            const double u=FMath::Lerp(Left+105.,Right-112.,i/3.);
            Prop(u,Front+98.,i%2?1:3,75,42);Prop(u,Back-98.,i%2?5:6,75,42);
        }
        Prop(A-150.,(Front+Back)*.5,4,128,43,true);Prop(-A+140.,(Front+Back)*.5,0,123,47,true);
    }
    else if(Laundry)
    {
        // One compact loft above dispatch, entered from the side of the steamer line.
        const double Left=A*Random.FRandRange(.09,.27),Right=A-Random.FRandRange(152,209);
        const double Front=B-Random.FRandRange(538.,612.),Rear=B-19.;
        Platform(Left,Front,Right,Rear);
        Flight(At(Left,B-354,H),P.Axis,359.,true);
        P.UpperStation=At((Left+Right)*.5,B-63.,H);P.UpperYaw=(-P.Out).Rotation().Yaw;
        const double Spine=-A*Random.FRandRange(.17,.32),Cross=-B*Random.FRandRange(.08,.22);
        Wall(Spine,-B*.78,Spine,Cross-105.);Wall(Spine,Cross+105.,Spine,B*.54);
        Wall(Spine,Cross-B*.23,-A*.76,Cross-B*.23);
        Wall(A*.24,-B*.53,A*.79,-B*.53);
        Wall(A*.24,-B*.53,A*.24,-B*.26);
        Zone(-A+40,-B+40,Spine,Cross,TEXT("Linen receiving"));Zone(-A+40,Cross,Spine,B-40,TEXT("Steam and dye"));
        Zone(Spine,-B+40,A-40,Cross,TEXT("Pressing"));Zone(Spine,Cross,A-40,B*.44,TEXT("Wash floor"));
        Zone(Left,Front,Right,Rear,TEXT("Dispatch below"));Zone(-A+80,B*.56,Left-60,B-40,TEXT("Stock sorting"));
        P.ViewFloor=At(-A*.63,Cross+49.);P.ViewTarget=P.Stairs[0].Landing+FVector(0,0,65.);
        for(int i=0;i<4;++i)
        {
            const double u=FMath::Lerp(-A*.55,A*.72,(i+.4)/4.);
            Prop(u,-B+148.,0,95.,48.);Prop(u,Cross+148.,i%2?3:0,81.,43.);
            Prop(u,-B*.51+99.,i%2?5:2,71.,50.);
        }
        Prop(-A+159.,B*.28,0,107.,45.,true);Prop(Left+118.,Front+115.,5,86.,44.,true);
    }
    else
    {
        // Two opposed landings connect through a dogleg bridge that crosses the turbine floor.
        const double West=-A+Random.FRandRange(145.,200.),East=A-20.;
        const double Vw=B*Random.FRandRange(.28,.46),Ve=-B*Random.FRandRange(.24,.42),K=A*Random.FRandRange(-.20,.22);
        const double Half=Random.FRandRange(89,111.);
        Platform(West,Vw-195.,West+426.,Vw+196.);
        Platform(West+255.,Vw-Half,K+Half,Vw+Half);
        Platform(K-Half,Ve-Half,K+Half,Vw+Half);
        Platform(K-Half,Ve-Half,East-254.,Ve+Half);
        Platform(East-465.,Ve-212.,East,Ve+206.);
        Flight(At(West+179.,Vw-195.,H),P.Out,389.,false);
        Flight(At(East-210.,Ve+206.,H),-P.Out,404.,false);
        P.UpperStation=At(East-42.,Ve-42.,H);P.UpperYaw=(-P.Axis).Rotation().Yaw;
        const double AU=A*Random.FRandRange(.27,.47),BV=B*Random.FRandRange(.22,.38);
        Wall(-AU,-B*.76,-AU,-BV);Wall(-AU,-BV,A*.13,-BV);
        Wall(A*.31,B*.38,A*.31,B*.76);Wall(A*.31,B*.38,A*.72,B*.38);
        Zone(-A+35,-B+35,-AU,BV,TEXT("Pump row"));Zone(-AU,-B+35,A*.22,-BV,TEXT("Battery room"));
        Zone(-AU,-BV,A*.32,BV,TEXT("Turbine floor"));Zone(A*.32,-B+35,A-35,B*.2,TEXT("Relay bank"));
        Zone(A*.32,B*.2,A-35,B-35,TEXT("Control equipment"));Zone(-A+35,BV,A*.32,B-35,TEXT("Intake"));
        P.ViewFloor=At(West+240.,Vw+80.,H);P.ViewTarget=At(K,Ve+30.,H-25.);
        for(int i=0;i<3;++i)
        {
            const double u=FMath::Lerp(-A*.48,A*.46,(i+.25)/3.);
            Prop(u,-B*.085,i%2?2:0,96,45,true);Prop(u,B*.15,4,89,43,true);
            Prop(u,B-140.,1,99.,45.);
        }
        Prop(-A+165.,-B*.48,3,92,44,true);Prop(A*.62,-B+137.,5,114,42);
    }
    P.Columns=P.Cells.Num();P.Rows=1;
    if(P.Platforms.Num())
    {
        P.DeckMin=P.Platforms[0].Min;P.DeckMax=P.Platforms[0].Max;
        P.LookoutMin=P.Platforms.Last().Min;P.LookoutMax=P.Platforms.Last().Max;
        P.BuildPlatformEdges(R);
    }
    for(const FPartition& W:Partitions)
    {
        const FVector D=(W.B-W.A).GetSafeNormal2D();const double Len=FVector::Dist2D(W.A,W.B);
        if(Len<65.)continue;
        TArray<FVector2D> Skip;
        const auto Block=[&](FBox2D F)
        {
            if(!BoundsOf(W.A,W.B).ExpandBy(1.).Intersect(F))return;
            const FVector Lo(F.Min,0),Hi(F.Max,0);const double S=FVector::DotProduct(Lo-W.A,D),T=FVector::DotProduct(Hi-W.A,D);
            Skip.Add({FMath::Min(S,T),FMath::Max(S,T)});
        };
        for(const auto& F:P.Platforms)Block(FBox2D(FVector2D(F.Min),FVector2D(F.Max)).ExpandBy(23.));
        for(const auto& F:P.Obstacles)Block(F.ExpandBy(65.));
        for(FVector Spot:Anchors)Block(FBox2D(FVector2D(Spot)-FVector2D(89),FVector2D(Spot)+FVector2D(89)));
        Skip.Sort([](auto A0,auto B0){return A0.X<B0.X;});
        const auto Piece=[&](double Start,double End)
        {
            if(End-Start<74.)return;
            const FVector M=W.A+D*Start,N=W.A+D*End;
            P.Walls.Add({M,N,float(R.Height),W.Style});P.Obstacles.Add(BoundsOf(M,N).ExpandBy(11.));
        };
        double Cursor=0.;for(auto G:Skip){Piece(Cursor,FMath::Clamp(G.X,0.,Len));Cursor=FMath::Max(Cursor,FMath::Clamp(G.Y,0.,Len));}Piece(Cursor,Len);
    }
    const auto Walkable=[&](FVector Spot)
    {return P.Clear(Spot,Spot) && FBox2D(P.Lower+FVector2D(75),P.Upper-FVector2D(75)).IsInsideOrOn(FVector2D(Spot));};
    for(auto& Zone0:P.Cells)
    {
        FVector Best=Zone0.Center;double Cost=DBL_MAX;
        for(int x=-4;x<=4;++x)for(int y=-4;y<=4;++y)
        {
            const FVector C=Zone0.Center+P.Axis*(69.*x)+P.Out*(69.*y);const double Dist=FVector::DistSquared2D(C,Zone0.Center);
            if(Dist<Cost && Walkable(C)){Cost=Dist;Best=C;}
        }
        Zone0.Center=Best;Anchors.Add(Best);
    }
    double Best=-DBL_MAX;
    for(int s=0;s<4;++s)
    {
        const FVector N=FMotelLayout::Normal(s),T=FMotelLayout::Tangent(s),Base=L.WallPoint(Room,s);
        const bool Cabinet=P.Type==FMotelLayout::Generator;
        const double Limit=(s<2?R.Half.Y:R.Half.X)-152.;
        for(double u=-Limit;u<=Limit;u+=62.)
        {
            const FVector Spot=Base+T*u-N*(Cabinet?63.:24.5);
            const auto Mount=BoundsOf(Spot-T*98.+N*9.,Spot+T*98.-N*222.);
            if(P.Obstacles.ContainsByPredicate([&](const FBox2D& O){return O.Intersect(Mount);}) ||
               Mouths.ContainsByPredicate([&](const FBox2D& O){return O.Intersect(Mount);}))continue;
            const double Score=Diner?FVector::DotProduct(Spot-P.Origin,P.Out)-FMath::Abs(u)*.49:
                FVector::Dist2D(Spot,P.UpperStation)-FMath::Abs(u)*.54;
            if(Score>Best){P.LowerStation=Spot;P.LowerYaw=(-N).Rotation().Yaw;Best=Score;}
        }
    }
    if(Diner){P.UpperStation=P.LowerStation;P.UpperYaw=P.LowerYaw;}
    const FVector Face=FRotator(0,P.LowerYaw,0).Vector(),Across(-Face.Y,Face.X,0);
    const double Deep=P.Type==FMotelLayout::Generator?42.:4.,Wide=P.Type==FMotelLayout::Generator?53.:80.;
    P.Obstacles.Add(BoundsOf(P.LowerStation-Across*Wide-Face*Deep,P.LowerStation+Across*Wide+Face*Deep));
    Anchors.Add(P.LowerStation+Face*166.);Anchors.Add(P.LowerStation+Face*206.);
    for(const auto& S:Slots)
    {
        const FVector D=S.Direction,T(-D.Y,D.X,0);
        for(FVector Nudge:{FVector::ZeroVector,D*66.,-D*66.,T*63.,-T*63.,D*114.+T*45.,-D*114.-T*45.})
        {
            const FVector At0=S.Center+Nudge;
            const auto Foot=BoundsOf(At0-D*S.HalfX-T*S.HalfY,At0+D*S.HalfX+T*S.HalfY);
            if(!FBox2D(P.Lower+FVector2D(44.),P.Upper-FVector2D(44.)).IsInside(Foot) ||
               P.Obstacles.ContainsByPredicate([&](const FBox2D& O){return O.Intersect(Foot.ExpandBy(25.));}) ||
               Mouths.ContainsByPredicate([&](const FBox2D& O){return O.Intersect(Foot.ExpandBy(75.));}) ||
               Anchors.ContainsByPredicate([&](FVector C){return Foot.ExpandBy(96.).IsInsideOrOn(FVector2D(C));}))continue;
            P.Fixtures.Add({At0,Foot.GetExtent(),S.Model,float(D.Rotation().Yaw)});P.Obstacles.Add(Foot);break;
        }
    }
    P.BakeRoutes(Anchors);
    return P;
}
