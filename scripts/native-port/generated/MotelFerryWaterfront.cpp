#include "MotelRoom.h"

void AMotelRoom::BuildFerryWaterfront(int32 Room)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[Room];
    const auto B=[&](F C,FVector P,FVector Size,bool Solid=false){Box(C,P,Size,FRotator::ZeroRotator,Solid);};
    const double Quay=R.Half.X-12.;
    // The operating berth cuts through the actual quay glazing. Keep the glazing
    // above the boarding gate and on both flanks of the gangway.
    const auto& Gangway=Layout.Passages[Layout.Connection(Room,Layout.Rooms.IndexOfByPredicate(
        [](const auto& Cell){return Cell.Module==FMotelLayout::PassengerDeck;}))];
    const double Offset=Gangway.MouthA.Y-R.Center.Y, W=Gangway.HalfWidth;
    const auto Window=[&](double Lo,double Hi,double Bottom,double Top)
    {
        const double Mid=(Lo+Hi)*.5, Height=Top-Bottom;
        auto* Glass=NewObject<UBoxComponent>(this);Glass->SetupAttachment(RootComponent);
        Glass->SetMobility(EComponentMobility::Static);
        Glass->SetRelativeLocation(BuildingAt+FVector(Quay,Mid,(Bottom+Top)*.5));Glass->SetBoxExtent({4,(Hi-Lo)*.5,Height*.5});
        Glass->SetCollisionProfileName(TEXT("BlockAll"));Glass->SetCollisionResponseToChannel(ECC_Visibility,ECR_Ignore);
        Glass->SetCanEverAffectNavigation(false);AddInstanceComponent(Glass);Glass->RegisterComponent();
        for(double Y=Lo+5.;Y<Hi;Y+=222.)B(F::Steel,{Quay-2,Y,(Bottom+Top)*.5},{14,8,Height});
        B(F::Steel,{Quay,Mid,463},{9,Hi-Lo,5});
    };
    for(int Side:{-1,1})
    {
        const double Lo=Side<0?-R.Half.Y:Offset+W,Hi=Side<0?Offset-W:R.Half.Y;
        B(F::Petrol,{Quay,(Lo+Hi)*.5,55},{24,Hi-Lo,110},true);
        B(F::Brass,{Quay-3,(Lo+Hi)*.5,111},{28,Hi-Lo,6});
        Window(Lo,Hi,110.,572.);
    }
    Window(Offset-W,Offset+W,249.,572.);
    B(F::Steel,{Quay,0,624},{25,2*R.Half.Y,105},true);
    B(F::Petrol,{Quay,Offset,264},{25,2*W,30},true);
    Lettering(TEXT("M.V. KESTREL"),{Quay-14,Offset,265},180,18,FColor(255,227,157));
    constexpr double ShipX=2500.;
    const auto At=[](double Beam,double Along,double Z){return FVector(ShipX+Beam,Along,Z);};
    const double Frames[]={-2810.,-2510.,-2300.,-780.,575.,1185.,2150.,2335.,2500.,2680.};
    const double Width[]={2.,450.,784.,847.,847.,847.,843.,773.,674.,410.};
    const double Sheer[]={71.,37.,5.,0.,0.,0.,0.,2.,4.,12.};
    auto* Hull=NewObject<UProceduralMeshComponent>(this);Hull->SetupAttachment(RootComponent);
    Hull->SetMobility(EComponentMobility::Static);Hull->SetRelativeLocation(BuildingAt);Hull->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Hull->SetCanEverAffectNavigation(false);Hull->SetCastShadow(true);
    const auto Strake=[&](int Section,double Low,double High,double LowerBeam,double UpperBeam,FColor Paint,bool Cap)
    {
        TArray<FVector> Vert,Normals;TArray<int> Idx;TArray<FVector2D> UV;
        const auto Quad=[&](FVector A,FVector B0,FVector C,FVector D,FVector Out)
        {
            FVector N=FVector::CrossProduct(B0-A,C-A).GetSafeNormal();
            if(FVector::DotProduct(N,Out)<0){Swap(B0,D);N*=-1.;}
            const int First=Vert.Num();Vert.Append({A,B0,C,D});Idx.Append({First,First+2,First+1,First,First+3,First+2});
            for(FVector V:{A,B0,C,D}){Normals.Add(N);UV.Add({V.Y*.009,V.Z*.009});}
        };
        for(int i=1;i<UE_ARRAY_COUNT(Frames);++i)
        {
            for(int S:{-1,1})Quad(At(S*Width[i-1]*LowerBeam,Frames[i-1],Low+Sheer[i-1]),
                At(S*Width[i]*LowerBeam,Frames[i],Low+Sheer[i]),At(S*Width[i]*UpperBeam,Frames[i],High+Sheer[i]),
                At(S*Width[i-1]*UpperBeam,Frames[i-1],High+Sheer[i-1]),FVector(S,0,0));
            if(Cap)
            {
                // Keep the engine casing and its descending stairwell open through the weather deck.
                const double Middle=(Frames[i-1]+Frames[i])*.5;
                const double Opening=Middle<575. || Middle>2335.?0.:Middle<1185.?126.:570.;
                for(int S:{-1,1})
                    Quad(At(S*Opening,Frames[i-1],High+Sheer[i-1]),At(S*Width[i-1],Frames[i-1],High+Sheer[i-1]),
                        At(S*Width[i],Frames[i],High+Sheer[i]),At(S*Opening,Frames[i],High+Sheer[i]),FVector::UpVector);
            }
        }
        Hull->CreateMeshSection_LinearColor(Section,Vert,Idx,Normals,UV,{}, {},false);
        auto* Material=UMaterialInstanceDynamic::Create(Surface,this);
        Material->SetVectorParameterValue(TEXT("Color"),FLinearColor::FromSRGBColor(Paint));
        Material->SetScalarParameterValue(TEXT("WeatherFamily"),2.);Material->SetScalarParameterValue(TEXT("Roughness"),.77);
        Hull->SetMaterial(Section,Material);
    };
    Strake(0,-457.,-260.,.71,.90,FColor(131,55,40),false);
    Strake(1,-260.,-58.,.90,1.,FColor(36,72,81),false);
    Strake(2,-58.,-46.,1.,1.,FColor(181,176,151),true);
    AddInstanceComponent(Hull);Hull->RegisterComponent();

    // The visible bridge, saloon and machinery casing are the playable rooms.
    // A lower deckhouse carries the raised wheelhouse; its windows face the berth.
    B(F::Cream,At(0,-1760,105.),{1030,1088,314});
    B(F::Petrol,At(0,-1760,120.),{1036,1094,33});
    B(F::Steel,At(0,-1760,259.),{1053,1110,16});
    for(int Side:{-1,1})for(int n=-3;n<=3;++n)
    {
        const double Y=-1760.+n*135.;
        B(F::Steel,At(Side*518.,Y,162.),{9,93,68});
        B(F::BlueGlass,At(Side*524.,Y,162.),{4,82,58});
        B(F::Brass,At(Side*527.,Y,162.),{3,3,57});
    }
    for(int Side:{-1,1})
    {
        for(int k=-5;k<=5;++k)
        {
            const double Y=k*400.;if(Side<0 && k==1)continue;
            for(int n=0;n<4;++n)
            {
                const double V=Y-150.+n*100.;Pipe(F::Cream,At(Side*825.,V,-47.),At(Side*825.,V,51.),5.);
                for(double Z:{9.,51.})Pipe(F::Cream,At(Side*825.,V-50.,Z),At(Side*825.,V+50.,Z),4.);
            }
        }
    }
    for(int Side:{-1,1})Shape(Round,F::Steel,At(220.*Side,-2505.,-24.),{47,47,45});
    // Exhaust stack with cream line-company band. Its base meets the engine casing.
    Shape(Round,F::Steel,At(90,1625,203),{197,246,43});
    Shape(Round,F::Rust,At(90,1625,342),{165,207,267});
    Shape(Round,F::Cream,At(90,1625,397),{169,211,41});
    Shape(Round,F::Coal,At(90,1625,475),{173,216,26});
    Pipe(F::Cream,At(0,-1720,583),At(0,-1720,918),11);
    Pipe(F::Cream,At(-135,-1720,830),At(135,-1720,830),7);
    for(int Side:{-1,1})Pipe(F::Steel,At(0,-1720,868),At(Side*371.,-1890,579),3.2);
    Shape(Ball,F::Exit,At(0,-1720,922),{13,13,17});
    for(double Y:{-781.,854.})
    {
        const double X=-455;
        for(int End:{-1,1})
        {
            B(F::Steel,At(X+69,Y+End*103.,-21.),{22,20,57});
            Pipe(F::Steel,At(X+69,Y+End*103.,3),At(X+69,Y+End*103.,194),11);
            Pipe(F::Steel,At(X+69,Y+End*103.,194),At(X,Y+End*103.,218),9);
            Pipe(F::Coal,At(X,Y+End*103.,218),At(X,Y+End*103.,104),4);
        }
        Shape(Ball,F::Cream,At(X,Y,88),{102,308,69});
        Shape(Ball,F::Rust,At(X,Y,102),{103,303,43});
    }
    Lettering(TEXT("K E S T R E L"),At(-825.5,-578.,-113.),180,42,FColor(240,224,182),1.);
    B(F::BlueGlass,{4600,0,-339},{6800,11200,10});
    for(int i=0;i<54;++i)
    {
        const double X=1430+(i*173)%2630,Y=-3700+(i*631)%7490;
        Box(i%4?F::Petrol:F::Jade,{X,Y,-332.6},{3.+i%5,38.+i%7*12.,1.},FRotator(0,8.+i%15,0));
    }
    for(int Y:{-850,-255,780})
    {
        Shape(Round,F::DarkWood,{1440.,double(Y),-164},{43,43,397});
        Shape(Round,F::Steel,{1440.,double(Y),28},{48,48,12});
        Pipe(F::Tobacco,{1440.,double(Y),24},At(-835.,Y+112.,-43.),7.);
    }
    for(int i=0;i<4;++i)
    {
        const double X=3430.+i*350.,Y=-2890.+i*1680.;
        B(F::Petrol,{X,Y,36.},{420,630,320});B(F::Steel,{X,Y,210.},{441,647,28});
        for(int j=-2;j<=2;++j)B(F::BlueGlass,{X-216.,Y+j*98.,123.},{5,60,45});
        Pipe(F::Steel,{X,Y,225.},{X,Y,775.},14);Pipe(F::Steel,{X,Y,747.},{X-286.,Y+310.,872.},12.);
        Pipe(F::Coal,{X-286.,Y+310.,872.},{X-286.,Y+310.,501.},3.);Shape(Ball,F::Neon,{X,Y,785.},{14,14,14});
    }
    // The sky now surrounds the full property, including the outer quays.
    Shape(Ball,F::Moon,{4540.,-1770.,1230.},{150,150,150});
    for(double Y:{-1010.,-220.,610.,1190.})Lamp({1575.,Y,279.},FColor(187,218,230),360,1080);
    Lamp({1846.,-513.,605.},FColor(250,191,126),226,787);Lamp({2280.,644.,540.},FColor(111,182,204),260,920);
}
