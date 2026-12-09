#include "MotelRoom.h"
void AMotelRoom::BuildDestinationSky()
{
    // Enclose the bounds of the actual visit. A fixed backdrop across the old
    // terminal boundary would slice through newly attached outdoor areas.
    const bool Port=FMotelLayout::IsFerrySeed(LayoutSeed);
    const bool TowerSky=FMotelLayout::SizedVenue(LayoutSeed)==5;
    const bool Metro=FMotelLayout::IsMetro(LayoutSeed);
    const bool Mall=FMotelLayout::IsMallSeed(LayoutSeed);
    const bool Mountain=FMotelLayout::IsNatureSeed(LayoutSeed);
    const bool Alpine=FMotelLayout::IsSummitSeed(LayoutSeed) || FMotelLayout::IsWildNatureSeed(LayoutSeed);
    const TCHAR* Path=TEXT("/Game/Motel/Skies/SundownNight.SundownNight");
    if(Mountain)Path=TEXT("/Game/Motel/Nature/TimberlineSky.TimberlineSky");
    else if(Mall || Metro)Path=TEXT("/Game/Motel/Mall/PalmCourtNoon.PalmCourtNoon");
    else if(Port || TowerSky)Path=TEXT("/Game/Motel/Skies/BlackwaterNight.BlackwaterNight");
    auto* Skyline=LoadObject<UTexture2D>(nullptr,Path);
    auto* Horizon=LoadObject<UMaterialInterface>(nullptr,Alpine?TEXT("/Game/Motel/Nature/M_AlpineDaySky.M_AlpineDaySky"):Mountain?TEXT("/Game/Motel/Nature/M_SummitSky.M_SummitSky"):TEXT("/Game/Motel/Skies/M_NightHorizon.M_NightHorizon"));
    if(!Skyline || !Horizon)return;
    FBox2D Bounds(ForceInit);
    for(const auto& R:Layout.Rooms){Bounds+=FVector2D(R.Center)+R.Half;Bounds+=FVector2D(R.Center)-R.Half;}
    if(Metro)for(const auto& Block:City.Blocks)Bounds+=Block.Bounds;
    const double Radius=Alpine?140000.:TowerSky && !Metro?72000.:Bounds.GetSize().Size()*1.9+11000.;
    const FVector Origin(Bounds.GetCenter(),0);
    TArray<FVector> V,N;TArray<FVector2D> UV;TArray<int32> Indices;
    constexpr int Segments=72,Rows=10;
    for(int Row=0;Row<=Rows;++Row)
    {
        const double Pitch=FMath::DegreesToRadians((Alpine || TowerSky)?-90.+180.*Row/Rows:-24.+114.*Row/Rows);
        for(int I=0;I<=Segments;++I){
            const double Angle=2.*PI*I/Segments;
            const FVector Dir(FMath::Cos(Angle)*FMath::Cos(Pitch),FMath::Sin(Angle)*FMath::Cos(Pitch),FMath::Sin(Pitch));
            V.Add(Origin+Dir*Radius);N.Add(-Dir);
            // Let the distant ridge show over the rooflines of the open courts.
            UV.Add({double(I)/Segments,1.-double(Row)/Rows});}
    }
    for(int J=0;J<Rows;++J)for(int I=0;I<Segments;++I){
        const int A=J*(Segments+1)+I,B=A+1,C=A+Segments+1,D=C+1;
        Indices.Append({A,B,C,B,D,C});}
    auto* Sky=NewObject<UProceduralMeshComponent>(this);Sky->SetupAttachment(RootComponent);
    Sky->SetMobility(EComponentMobility::Static);Sky->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Sky->SetGenerateOverlapEvents(false);Sky->SetCanEverAffectNavigation(false);Sky->SetCastShadow(false);Sky->SetReceivesDecals(false);
    Sky->CreateMeshSection_LinearColor(0,V,Indices,N,UV,{},{},false);
    auto* Material=UMaterialInstanceDynamic::Create(Horizon,this);Material->SetTextureParameterValue(TEXT("Panorama"),Skyline);
    Material->SetScalarParameterValue(TEXT("Luminance"),Alpine?1.9f:TowerSky?3.6f:(Mall || Mountain || Metro)?2.5f:Port?4.4f:5.2f);Sky->SetMaterial(0,Material);
    AddInstanceComponent(Sky);Sky->RegisterComponent();
}

