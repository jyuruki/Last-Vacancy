#include "MotelRoom.h"
#include "MotelConcourseDesign.h"

void AMotelRoom::BuildMallExterior()
{
    using F=EFinish;
    FBox2D Bounds(ForceInit);
    for(const auto& Room:Layout.Rooms){Bounds+=FVector2D(Room.Center)-Room.Half;Bounds+=FVector2D(Room.Center)+Room.Half;}
    if(!Bounds.bIsValid)return;
    const FVector Center(Bounds.GetCenter(),0);
    const FVector2D Extent=Bounds.GetExtent();
    FRandomStream Dice(uint32(LayoutSeed)^0x209bf679u);
    BuildDaylight(false);

    constexpr double GradeZ=-245.;
    Box(F::Dust,Center+FVector(0,0,GradeZ-22),{Extent.X*2+14500.,Extent.Y*2+14500.,40});
    TArray<FVector> Leaves,LeafNormals;
    TArray<int> LeafTris;
    TArray<FVector2D> UV;
    const auto Leaf=[&](FVector A,FVector B,FVector C)
    {
        const int I=Leaves.Num();Leaves.Append({A,B,C});
        const FVector N=FVector::CrossProduct(B-A,C-A).GetSafeNormal();LeafNormals.Append({N,N,N});
        UV.Append({{0,0},{.5,1},{1,0}});
        LeafTris.Append({I,I+2,I+1,I,I+1,I+2});
    };
    const auto Palm=[&](FVector Foot,double H)
    {
        const FVector Bend(Dice.FRandRange(-.11f,.11f)*H,Dice.FRandRange(-.1f,.1f)*H,0);
        const FVector Mid=Foot+FVector::UpVector*(H*.58)+Bend*.17,Top=Foot+FVector::UpVector*H+Bend;
        Pipe(F::Walnut,Foot,Mid,H*.052);Pipe(F::Oak,Mid,Top,H*.039);
        Shape(Ball,F::Tobacco,Top-FVector::UpVector*12.,{H*.097,H*.097,H*.13});
        const double Phase=Dice.FRandRange(0.f,2.f*PI);
        for(int Frond=0;Frond<10;++Frond)
        {
            const double Angle=Phase+2*PI*Frond/10.,Len=H*Dice.FRandRange(.31f,.48f);
            const FVector D(FMath::Cos(Angle),FMath::Sin(Angle),0),Side(-D.Y,D.X,0);
            const auto Stem=[&](double T){return Top+D*(Len*T)+FVector::UpVector*(Len*(.33*FMath::Sin(T*PI)-.24*T*T));};
            for(int I=0;I<10;++I)
            {
                const double T=I/10.,S=(I+1.)/10.;
                const FVector A=Stem(T),B=Stem(S);
                Leaf(A-Side*1.8,A+Side*1.8,B);
                const double W=Len*.19*(.35+.65*FMath::Sin(PI*S));
                for(int Hand:{-1,1})Leaf(A,B,B+Side*Hand*W+D*(Len*.15)-FVector::UpVector*(W*.77));
            }
        }
    };
    const int GarageSide=Dice.RandRange(0,3);
    const F CarColors[]={F::Maroon,F::White,F::Teal,F::Steel,F::Rust,F::Petrol};
    for(int Side=0;Side<4;++Side)
    {
        const FVector N=FMotelLayout::Normal(Side),T=FMotelLayout::Tangent(Side);
        const double Edge=Side<2?Extent.X:Extent.Y,Span=(Side<2?Extent.Y:Extent.X)+1000.;
        const auto At=[&](double D,double Along,double Z){return Center+N*(Edge+D)+T*Along+FVector(0,0,GradeZ+Z);};
        const auto Beam=[&](F Finish,double D,double Along,double Z,double Thick,double Length,double H)
        {Box(Finish,At(D,Along,Z),Side<2?FVector(Thick,Length,H):FVector(Length,Thick,H));};
        Beam(F::TileAlt,1360,0,0,900,Span*2,6);
        Beam(F::Coal,2290,0,2,900,Span*2+2380,8);
        for(double Y=-Span;Y<Span;Y+=555.)Beam(F::Cream,2290,Y,7,8,222,1.1);
        for(double Y=-Span+245;Y<Span;Y+=1050.)
        {
            Palm(At(1280,Y,4),Dice.FRandRange(555.f,890.f));
            Beam(F::Jade,1273,Y,14,110,151,22);
        }
        for(double Y=-Span+400;Y<Span-200;Y+=1720.)
        {
            Pipe(F::Steel,At(1815,Y,4),At(1815,Y,465),10.);
            Pipe(F::Steel,At(1815,Y,459),At(1935,Y,490),6.);
            Beam(F::Steel,1950,Y,489,54,30,9);
            Beam(F::Bulb,1950,Y,482,40,21,3);
        }
        // A parking lot in front of the anchor tenant. Leave turning aisles and
        // intentionally empty spaces, with the backs and fronts of cars alternating.
        const double Lot=3300;
        Beam(F::Dust,Lot,0,4,910,Span*1.60,8);
        for(double Y=-Span*.77;Y<Span*.77;Y+=252.)
        {
            Beam(F::White,Lot,Y,10,460,5,1.);
            if(Dice.FRandRange(0.f,1.f)<.46f)continue;
            const int Front=Dice.RandRange(0,1)?1:-1;
            const double Spot=Y+123.;
            Beam(CarColors[Dice.RandRange(0,5)],Lot,Spot,53,400,167,62);
            Beam(F::BlueGlass,Lot-Front*18.,Spot,101,218,148,48);
            Beam(F::Steel,Lot-Front*20.,Spot,128,170,145,7);
            for(int Hand:{-1,1}){
                Beam(F::Cream,Lot+Front*201.,Spot+Hand*58,60,4,29,10);
                Beam(F::Rust,Lot-Front*201.,Spot+Hand*58,60,4,31,11);
                for(int Axis:{-1,1})Shape(Round,F::Coal,At(Lot+Axis*115.,Spot+Hand*79.,32),{48,48,17},FRotationMatrix::MakeFromZ(T).Rotator());
            }
        }
        if(Side==GarageSide)
        {
            const double H=Dice.RandRange(3,5)*235.,Width=FMath::Min(Span*1.18,4900.);
            Beam(F::Coal,4530,0,H*.5,860,Width-45,H);
            for(double Z=0;Z<H+30;Z+=235.)
            {
                Beam(F::Plaster,4505,0,Z+28,995,Width+30,56);
                Beam(F::Jade,4006,0,Z+37,10,Width+30,15);
                for(double Y=-Width*.46;Y<Width*.48;Y+=391.)Beam(F::Cream,4020,Y,Z+123,42,38,195);
            }
            Beam(F::Petrol,3998,0,H+117,63,1020,125);
            Lettering(TEXT("P A R K   /   P 2"),At(3964,0,H+117),(-N).Rotation().Yaw,71,FColor(232,237,209));
        }
        else
        {
            double Y=-Span+100;
            while(Y<Span)
            {
                const double W=Dice.FRandRange(720.f,1600.f),H=Dice.FRandRange(410.f,1550.f);
                const double D=Dice.FRandRange(4100.f,4960.f),Visible=D-310.;
                Beam(Dice.RandRange(0,1)?F::Plaster:F::Petrol,D,Y+W*.5,H*.5,620,W,H);
                Beam(F::Dust,D,Y+W*.5,H+13,646,W+28,27);
                Beam(F::Steel,D-120,Y+W*.62,H+55,210,W*.23,76);
                for(double Z=165.;Z<H-25.;Z+=237.)
                {
                    Beam(F::BlueGlass,Visible-2,Y+W*.5,Z,8,W*.88,109);
                    for(double X=Y+W*.09;X<Y+W*.92;X+=166.)Beam(F::Steel,Visible-7,X,Z,4,6,110);
                }
                Y+=W+Dice.FRandRange(60.f,383.f);
            }
        }
        if(Side==GarageSide || Side==(GarageSide^1))
        {
            const double Y=Span*.51;
            for(double Post:{-91.,91.})Beam(F::Petrol,1650,Y+Post,396,27,23,772);
            Beam(F::Cream,1650,Y,794,46,426,162);
            Beam(F::Jade,1624,Y,786,7,410,128);
            Lettering(TEXT("PALM COURT"),At(1619,Y,804),(-N).Rotation().Yaw,36,FColor(252,237,196));
            Lettering(TEXT("G A L L E R I A"),At(1619,Y,753),(-N).Rotation().Yaw,17,FColor(230,217,183));
        }
        // Slowly passing headlamps and tail lights are visible from the plaza
        // as well as the high walks. Each lane wraps beyond the street corners.
        for(int Lane=0;Lane<2;++Lane)
        {
            const int Sign=Lane?1:-1;
            const FVector Start=At(2290+Sign*205.,-Sign*(Span+1780),8),End=At(2290+Sign*205.,Sign*(Span+1780),8);
            auto* Car=NewObject<USceneComponent>(this);Car->SetupAttachment(RootComponent);
            Car->SetMobility(EComponentMobility::Movable);Car->SetRelativeLocationAndRotation(Start,(End-Start).Rotation());
            AddInstanceComponent(Car);Car->RegisterComponent();
            const auto Piece=[&](FVector Pos,FVector Size,FColor Color,bool Glow=false)
            {
                auto* Mesh=NewObject<UStaticMeshComponent>(this);Mesh->SetupAttachment(Car);
                Mesh->SetMobility(EComponentMobility::Movable);Mesh->SetStaticMesh(Cube);
                Mesh->SetRelativeTransform(FTransform(FRotator::ZeroRotator,Pos,Size/100.));
                Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);Mesh->SetCastShadow(false);Mesh->SetCanEverAffectNavigation(false);
                auto* M=UMaterialInstanceDynamic::Create(Glow?Luminous.Get():Surface,this);
                if(M){M->SetVectorParameterValue(TEXT("Color"),FLinearColor(Color)*(Glow?3.9f:1.f));if(Glow)M->SetTextureParameterValue(TEXT("Texture"),WhiteTexture);Mesh->SetMaterial(0,M);}
                AddInstanceComponent(Mesh);Mesh->RegisterComponent();
            };
            const FColor Fleet[]={FColor(144,64,44),FColor(216,203,166),FColor(47,95,101)};
            const auto Paint=Fleet[Dice.RandRange(0,2)];
            Piece({0,0,53},{405,168,58},Paint);Piece({-13,0,101},{219,148,45},FColor(38,58,69));
            Piece({-23,0,125},{172,149,6},Paint);
            for(double S:{-1.,1.})
            {
                Piece({204,S*58,60},{5,29,10},FColor(255,224,165),true);
                Piece({-204,S*58,60},{5,31,11},FColor(246,51,29),true);
                for(double X:{-126.,120.})Piece({X,S*78,29},{47,17,42},FColor(32,34,33));
            }
            MallTraffic.Add({Car,Start,End,Dice.FRandRange(380.f,680.f),Dice.FRand()});
        }
    }
    // Landscaping the negative space between routes keeps the view underneath
    // the upper crossings inhabited too. Keep trees clear of every play route.
    if(FMotelLayout::IsOpenMallSeed(LayoutSeed))
        for(int I=0;I<Interiors.Num();++I)for(const auto& Item:Interiors[I].Fixtures)
            if(Item.Model==uint8(EMallFurnishing::PalmBench))Palm(Item.Center+FVector(0,0,43),478.+(I%3)*31.);
    TArray<FBox2D> Parcels;
    if(FMotelLayout::IsContinuousMallSeed(LayoutSeed))
    {
        // The strip that the shopping galleries wrap around is a landscaped court.
        // Its planted terraces follow the shops uphill and are visible over the balustrades.
        TMap<int,int> Columns,Rows;
        TMap<FIntPoint,int> Grid;
        for(int I=0;I<Layout.Rooms.Num();++I)
        {
            const auto Lot=Layout.Rooms[I].Slot;
            Columns.Add(Lot.X,I);Rows.Add(Lot.Y,I);Grid.Add(Lot,I);
        }
        for(const auto& Col:Columns)for(const auto& Row:Rows)
        {
            const FIntPoint Lot(Col.first,Row.first);
            if(Grid.Contains(Lot))continue;
            double Level=DBL_MAX;
            bool Spanned=false;
            for(FIntPoint Step:{FIntPoint(0,1),FIntPoint(1,0)})
            {
                const int* A=Grid.Find(Lot-Step);const int* B=Grid.Find(Lot+Step);
                if(!A || !B)continue;
                Level=FMath::Min3(Level,Layout.Rooms[*A].Center.Z,Layout.Rooms[*B].Center.Z);
                Spanned=true;
            }
            if(!Spanned)continue;
            const auto& CX=Layout.Rooms[Col.second];const auto& CY=Layout.Rooms[Row.second];
            const FVector Base(CX.Center.X,CY.Center.Y,Level-118.);
            const double X=CX.Half.X-270.,Y=CY.Half.Y-270.;
            const FVector2D Mid(Base),Half(X,Y);
            Parcels.Emplace(Mid-Half,Mid+Half);
            const auto Bed=[&](F Finish,double U,double V,double Z,double SX,double SY,double H){
                Box(Finish,Base+FVector(U,V,Z),{SX,SY,H});};
            Bed(F::Tile,0,0,-10,X*2.,Y*2.,20);
            for(int S:{-1,1})
            {
                Bed(F::Cream,0,S*(Y-18.),12,X*2.,34.,24.);
                Bed(F::Cream,S*(X-18.),0,12,34.,Y*2.,24.);
                for(int T:{-1,1})
                {
                    const FVector Foot=Base+FVector(S*X*.66,T*Y*.59,0);
                    Box(F::Plaster,Foot+FVector(0,0,20),{X*.34,Y*.40,40});
                    Box(F::Jade,Foot+FVector(0,0,42),{X*.34-12,Y*.40-12,6});
                    Palm(Foot+FVector(0,0,45),Dice.RandRange(405,630));
                    Box(F::Oak,Foot+FVector(0,-T*(Y*.20+9),38),{X*.34+13,21,9});
                }
            }
            const double Pool=FMath::Min(X,Y)*.63;
            Shape(Round,F::Cream,Base+FVector(0,0,15),{Pool,Pool,29});
            Shape(Round,F::BlueGlass,Base+FVector(0,0,30),{Pool-20,Pool-20,4});
            Shape(Round,F::Brass,Base+FVector(0,0,54),{32,32,47});
            Shape(Round,F::Plaster,Base+FVector(0,0,82),{Pool*.41,Pool*.41,12});
        }
    }
    BuildMallInfill(Bounds,GradeZ,Parcels);
    TArray<FVector> ServiceCourts;
    for(int I=0;I<115;++I)
    {
        FVector P(Dice.FRandRange(Bounds.Min.X,Bounds.Max.X),Dice.FRandRange(Bounds.Min.Y,Bounds.Max.Y),GradeZ+2);
        if(Parcels.ContainsByPredicate([&](const FBox2D& Parcel){return Parcel.ExpandBy(355.).IsInside(FVector2D(P));}))continue;
        bool Free=true;
        for(const auto& R:Layout.Rooms)if(FMath::Abs(P.X-R.Center.X)<R.Half.X+565 && FMath::Abs(P.Y-R.Center.Y)<R.Half.Y+565){Free=false;break;}
        if(!Free)continue;
        for(const auto& Path:Layout.Passages)for(int J=1;J<Path.Path.Num();++J){
            const FVector A(Path.Path[J-1].X,Path.Path[J-1].Y,P.Z),B(Path.Path[J].X,Path.Path[J].Y,P.Z);
            if(FMath::PointDistToSegment(P,A,B)<630.){Free=false;break;}}
        if(!Free)continue;
        if(ServiceCourts.ContainsByPredicate([&](FVector Other){return FVector::DistSquared2D(P,Other)<FMath::Square(690.);}))continue;
        ServiceCourts.Add(P);
        if(ServiceCourts.Num()%3==1)
        {
            // Closed vendors on the public plaza below the paid concourses.
            // Furniture stays inside the reserved 565 cm clearance envelope.
            const bool Florist=ServiceCourts.Num()%2==0;
            const F Paint=Florist?F::Jade:F::Rust;
            const double Yaw=Dice.RandRange(0,3)*90.;
            const FRotator Rotation(0,Yaw,0);
            const auto At=[&](double X,double Y,double Z){return P+Rotation.RotateVector({X,Y,Z});};
            const auto B=[&](F K,FVector Offset,FVector Dim){Box(K,At(Offset.X,Offset.Y,Offset.Z),Dim,Rotation);};
            B(F::TileAlt,{0,0,4},{717,559,10});
            B(Paint,{-107,0,64},{183,292,110});B(F::Cream,{-106,0,125},{202,313,12});
            for(double X:{-177.,-36.})for(double Y:{-131.,131.})B(F::Brass,{X,Y,178},{6,6,104});
            for(int Stripe=0;Stripe<9;++Stripe)B(Stripe%2?F::Cream:Paint,{-106.,(Stripe-4.)*36.,237},{231,36.2,13});
            B(F::Petrol,{-5,0,211},{7,265,32});
            Lettering(Florist?TEXT("CUT FLOWERS"):TEXT("CITRUS PRESS"),At(-.8,0,212),Yaw,18,FColor(242,221,176));
            for(int K=0;K<5;++K)
            {
                const FVector V=At(-54.,(K-2.)*48,145);
                Shape(Round,Florist?F::Tobacco:F::Rust,V,{23,23,27});
                Shape(Ball,Florist?F::Jade:F::Cream,V+FVector(0,0,20),{30,31,25});
            }
            for(double Y:{-132.,123.})
            {
                Pipe(F::Steel,At(196,Y,8),At(196,Y,72),5);
                Shape(Round,F::Oak,At(196,Y,73),{76,76,5});
                for(int S:{-1,1})
                {
                    B(F::Jade,{196+S*66.,Y,44},{36,37,6});
                    B(F::Jade,{196+S*83.,Y,61},{5,37,38});
                    for(double Leg:{-13.,13.})B(F::Steel,{196+S*66.,Y+Leg,25},{25,4,31});
                }
            }
        }
        else
        {
            Box(F::TileAlt,P+FVector(0,0,16.),{311,281,32});
            Box(F::Jade,P+FVector(0,0,36.),{287,254,12});
            Palm(P+FVector(0,0,41),Dice.FRandRange(505.f,790.f));
            Box(F::Oak,P+FVector(0,178,45),{184,38,9});
            for(double X:{-64.,64.})Box(F::Plaster,P+FVector(X,178,22),{18,35,43});
        }
    }
    if(!Leaves.IsEmpty())
    {
        auto* Crown=NewObject<UProceduralMeshComponent>(this);Crown->SetupAttachment(RootComponent);
        Crown->SetMobility(EComponentMobility::Static);Crown->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Crown->SetCanEverAffectNavigation(false);Crown->CreateMeshSection_LinearColor(0,Leaves,LeafTris,LeafNormals,UV,{},{},false);
        auto* Green=UMaterialInstanceDynamic::Create(Surface,this);
        if(Green){Green->SetVectorParameterValue(TEXT("Color"),FLinearColor(FColor(67,105,72)));Crown->SetMaterial(0,Green);}
        AddInstanceComponent(Crown);Crown->RegisterComponent();
    }
    AnimateMallTraffic();
}


void AMotelRoom::AnimateMallTraffic()
{
    for(const auto& Lane:MallTraffic)if(auto* Car=Lane.Car.Get())
    {
        const double Progress=FMath::Frac(Lane.Offset+Elapsed*Lane.Speed/FVector::Distance(Lane.Start,Lane.End));
        Car->SetRelativeLocation(FMath::Lerp(Lane.Start,Lane.End,Progress));
    }
}
