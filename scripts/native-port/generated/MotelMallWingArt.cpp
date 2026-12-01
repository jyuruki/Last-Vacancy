#include "MotelRoom.h"
#include "MotelDestination.h"

void AMotelRoom::BuildMallWing(int Index)
{
    if(FMotelLayout::IsOpenMallSeed(LayoutSeed))
    {
        BuildMallPaving(Index);
        BuildingAt=FVector::ZeroVector;
        BuildPublicMallFurnishings(Index);
        if(Interiors[Index].Shop.IsSet())BuildMallShop(Interiors[Index].Shop.GetValue());
        return;
    }
    using namespace MotelDestination;
    using F=EFinish;
    const auto& Room=Layout.Rooms[Index];
    const auto& Plan=Interiors[Index];
    const auto& Design=MallDesign(Room.District);
    const FVector Z=FVector::UpVector;
    const double X=Room.Half.X,Y=Room.Half.Y;
    const F Trims[]={F::Jade,F::Tobacco,F::Maroon,F::Petrol,F::Maroon,F::Teal,F::Petrol,F::Walnut,F::Jade,F::Steel,F::Brass,F::Rust};
    const int Trade=Room.District/9;
    const F Trim=Trims[Trade%UE_ARRAY_COUNT(Trims)];
    const bool Garden=Trade==8 || Design.Hero==EProp::Bonsai;
    const bool Service=Trade==11 && Design.Hero!=EProp::ClockPavilion;
    const F Floor=Garden?F::Dust:Service?F::Steel:Trade==10?F::Oak:F::Tile;
    BuildingAt=Room.Center;
    Box(Floor,{0,0,-12},{2*X,2*Y,24},FRotator::ZeroRotator,true);
    // Bands cut across the entire plaza. Their direction changes with the public
    // approaches; corner blocks and display islands naturally interrupt the pattern.
    const bool AlongX=Design.Route==ERoute::Promenade || Design.Route==ERoute::Gallery || X>Y*1.55;
    const FVector D=AlongX?FVector::ForwardVector:FVector::RightVector;
    const FVector Across(-D.Y,D.X,0.);
    const double Run=AlongX?X:Y,Span=AlongX?Y:X;
    const auto Paving=[&](F Material,double U,double V,double H,double Length,double Width){
        Box(Material,D*U+Across*V+Z*H,{Length,Width,.48},D.Rotation());
    };
    for(int I=-3;I<=3;++I) {
        const double AcrossAt=I*Span*.247;
        Paving(F::Dust,0,AcrossAt,.31,Run*2.-5.,2.7);
        if(I==-2 || I==2){
            Paving(Service?F::Cream:Trim,0,AcrossAt+9.,.55,Run*2.-8.,9.);
            Paving(F::Brass,0,AcrossAt+17.,.56,Run*2.-8.,2.);
        }
        for(double U=-Run+73.+((I+4)%2)*61.;U<Run-2.;U+=143.)
            Paving(F::TileAlt,U,AcrossAt+.123*Span,.31,1.7,.242*Span);
    }
    const FColor Warm[]={FColor(255,202,145),FColor(254,191,135),FColor(236,201,164),FColor(227,176,156)};
    // Local lights illuminate upper floors independently from the exterior sky.
    for(int Hand:{-1,1}){
        const FVector A=D*(Hand*Run*.52)+Across*(Hand*.29*Span)+Z*285.;
        Lamp(A,Warm[(Trade+Hand+1)%4],115.,float(FMath::Max(X,Y)*.98),false)->SetMaxDrawDistance(5700.);
    }
    BuildingAt=FVector::ZeroVector;

    // The navigation polygons are the actual volumes occupied by shops and
    // planted islands. Cap their individual outlines so the upper walks look
    // down onto shop roofs and planted beds, including diagonal corner lots.
    TArray<FVector> Vertices,Normals;
    TArray<int32> Triangles;
    TArray<FVector2D> UV;
    int Lot=0;
    for(const auto& Mass:Plan.Masses){
        if(Mass.Footprint.Num()<3)continue;
        const bool Plant=Mass.Island && (Garden || (Room.District+Lot)%5==0);
        bool Kiosk=Mass.Island && !Plant;
        const double H=Plant?139.:Kiosk?205.+(Lot%3)*17.:Room.Height*.84+((Room.District+2*Lot)%3)*35.;
        FVector2D Center(0,0);
        for(const FVector2D P:Mass.Footprint)Center+=P;
        Center/=Mass.Footprint.Num();
        const F Wall=Plant?F::Plaster:Kiosk?Trim:(Service?F::Dust:F::Cream);
        const int First=Vertices.Num();
        for(const FVector2D P:Mass.Footprint){
            Vertices.Add(FVector(P,Room.Center.Z+H+1.));Normals.Add(Z);UV.Add((P-Center)/144.);
        }
        for(int I=1;I+1<Mass.Footprint.Num();++I)Triangles.Append({First,First+I+1,First+I});
        for(int I=0;I<Mass.Footprint.Num();++I){
            const FVector A(Mass.Footprint[I],Room.Center.Z),B(Mass.Footprint[(I+1)%Mass.Footprint.Num()],Room.Center.Z);
            const FVector Tangent=(B-A).GetSafeNormal2D(),Front(Tangent.Y,-Tangent.X,0.),Mid=(A+B)*.5;
            const double Width=FVector::Dist2D(A,B);
            if(Width<8.)continue;
            const auto Fascia=[&](F Material,double Along,double Out,double Height,double Length,double Depth,double Tall,bool Solid=false){
                Box(Material,Mid+Tangent*Along+Front*Out+Z*Height,{Length,Depth,Tall},Tangent.Rotation(),Solid);
            };
            // Render the back of the lot too: a neighboring upper terrace can look
            // over a perimeter railing and see this side of the roof.
            Fascia(Wall,0,-2.,H*.5,Width,4.,H,true);
            Fascia(Plant?F::Oak:F::Steel,0,-1.,H-3.,Width+1.,6.,7.);
            if(FMath::Abs(Mid.X-Room.Center.X)>X-2. || FMath::Abs(Mid.Y-Room.Center.Y)>Y-2.)continue;
            if(Plant){
                Fascia(F::Jade,0,1.,H-15.,Width,3.,12.);
                Fascia(F::Oak,0,1.,38.,Width,3.,8.);
                continue;
            }
            const int Windows=FMath::Max(1,FMath::FloorToInt(Width/161.));
            const double Bay=Width/Windows,Top=Kiosk?154.:185.,Sill=Kiosk?87.:28.;
            if(Width<64.)continue;
            Fascia(Trim,0,1.,Top+28.,Width,4.,37.);
            Fascia(F::Brass,0,3.5,Top+10.,Width,1.5,3.);
            for(int K=0;K<Windows;++K){
                const double U=(K+.5)*Bay-Width*.5;
                Fascia(Service?F::Coal:F::BlueGlass,U,1.,(Top+Sill)*.5,Bay-8.,2.,Top-Sill);
                Fascia(Trim,U,4.,Sill-1.,Bay-4.,5.,5.);
                if(Service){
                    for(int Line=0;Line<5;++Line)Fascia(F::Steel,U,2.6,Sill+15.+Line*26.,Bay-10.,1.3,2.8);
                }else{
                    Fascia(F::Steel,U+Bay*.23,2.6,(Sill+Top)*.5,2.5,1.7,Top-Sill);
                    Fascia(F::Petrol,U,2.55,Top-17.,Bay-9.,1.6,3.);
                    if(!Kiosk && (K+Lot)%3==1){
                        Fascia(F::Dust,U-Bay*.15,3.5,Sill+55.,Bay*.32,1.,49.);
                        for(int Row=0;Row<3;++Row)Fascia(Trim,U-Bay*.15,4.3,Sill+44.+Row*7.,Bay*(.19-.025*Row),.5,2.);
                    }
                }
                if(Design.Building==EBuilding::Veranda || Kiosk){
                    // Cantilevers leave the room's circulation model untouched.
                    const F Canvas=(K+I)%3==1?F::Cream:Trim;
                    Fascia(Canvas,U,11.,Top+8.,Bay-.8,22.,5.);
                    Fascia(Canvas,U,21.5,Top+3.,Bay-.8,2.,8.);
                }
            }
            if(Width>=245. && (I+Lot)%3==0){
                const auto Ink=FColor(255,225,166);
                const TCHAR* Labels[]={TEXT("PROVISIONS"),TEXT("CAFE"),TEXT("ATELIER"),TEXT("RECORDS"),TEXT("CINEMA"),TEXT("PLAYLAND"),
                    TEXT("OUTFITTERS"),TEXT("STUDIO"),TEXT("CONSERVATORY"),TEXT("ELECTRICS"),TEXT("SKY TERRACE"),TEXT("TRANSIT")};
                Lettering(Labels[Trade%12],Mid+Front*4.1+Z*(Top+28.),Front.Rotation().Yaw,14.5f,Ink,1.3f);
            }
        }
        if(Plant){
            const FVector Base(Center,Room.Center.Z+H+1.);
            // Layered evergreen foliage stays inside each convex planting bed.
            for(int I=0;I<Mass.Footprint.Num();I+=2){
                const FVector2D V=FMath::Lerp(Center,Mass.Footprint[I],.44);
                Shape(Ball,I%4?F::Jade:F::Petrol,FVector(V,Base.Z+14.),{71,62,42},FRotator(0,47.*I,0));}
            Shape(Ball,F::Jade,Base+Z*22.,{97,84,49});
        }else if(!Mass.Island && (Lot+Room.District)%3==0){
            FBox2D Bounds(ForceInit);
            for(const auto& V:Mass.Footprint)Bounds+=V;
            if(Bounds.GetSize().GetMin()>198.){
                const FVector At(Center,Room.Center.Z+H);Box(F::Steel,At+Z*21.,{79,56,42});
                Shape(Round,F::Coal,At+Z*43.,{39,39,4});
            }
        }
        ++Lot;
    }
    if(!Triangles.IsEmpty()){
        auto* Roof=NewObject<UProceduralMeshComponent>(this);Roof->SetupAttachment(RootComponent);
        Roof->SetMobility(EComponentMobility::Static);Roof->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Roof->SetCanEverAffectNavigation(false);Roof->CreateMeshSection_LinearColor(0,Vertices,Triangles,Normals,UV,{},{},false);
        auto* Material=UMaterialInstanceDynamic::Create(Surface,this);
        if(Material){Material->SetVectorParameterValue(TEXT("Color"),FLinearColor(FColor(110,124,115)));
            Material->SetScalarParameterValue(TEXT("WeatherFamily"),2.f);Roof->SetMaterial(0,Material);}
        AddInstanceComponent(Roof);Roof->RegisterComponent();
    }
    BuildDestinationHeight(Index);
    for(const auto& Fixture:Plan.Fixtures)BuildDestinationProp(Fixture,Room.Height,false);
}
