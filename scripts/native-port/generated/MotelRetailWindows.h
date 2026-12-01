#pragma once

namespace MotelRetail
{
    // Merchandise in each of the eight atlas windows has a corresponding tenant family.
    inline constexpr const TCHAR* Tenants[][3]={
        {TEXT("DOG-EAR BOOKS"),TEXT("PAPER TRAIL"),TEXT("AFTERWORD")},
        {TEXT("LUNE STUDIO"),TEXT("GARMENT NO. 9"),TEXT("THREADLINE")},
        {TEXT("SIDE B RECORDS"),TEXT("STEREO CITY"),TEXT("GROOVE THEORY")},
        {TEXT("TRACK CLUB"),TEXT("PACER SPORT"),TEXT("FOOTWORK")},
        {TEXT("FERN HOUSE"),TEXT("TERRA FLORA"),TEXT("ROOT & VESSEL")},
        {TEXT("BRIOCHE CLUB"),TEXT("SUGAR PALM"),TEXT("DAILY CRUMB")},
        {TEXT("SMALL PLANET"),TEXT("PINWHEEL TOYS"),TEXT("POCKET PARADE")},
        {TEXT("OPAL & CO."),TEXT("AURELIA"),TEXT("GOLD HOUR")}};

struct FWindows
{
    TArray<FVector> Displays,Normals;
    TArray<FVector2D> DisplayUV;
    TArray<int32> Indices;
    void Display(int Image,FVector Q,FVector Face,double Width,double Height)
    {
        const FVector Right=FVector::CrossProduct(FVector::UpVector,-Face)*Width*.5,Up=FVector::UpVector*Height*.5;
        const int K=Displays.Num();
        Displays.Append({Q-Right+Up,Q+Right+Up,Q+Right-Up,Q-Right-Up});
        Normals.Append({Face,Face,Face,Face});Indices.Append({K,K+2,K+1,K,K+3,K+2});
        const double U=(Image%4)*.25,V=(Image/4)*.5;
        DisplayUV.Append({{U+.002,V+.003},{U+.248,V+.003},{U+.248,V+.497},{U+.002,V+.497}});
    }
    void Install(AMotelRoom* Owner,int Room,FVector Center,const TCHAR* TexturePath=TEXT("/Game/Motel/Mall/DisplayWindows.DisplayWindows"),float Fill=1.8f)
    {
        if(Displays.IsEmpty())return;
        auto* Texture=LoadObject<UTexture2D>(nullptr,TexturePath);
        auto* SurfacePrint=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Motel/Ferry/M_TerminalPrint.M_TerminalPrint"));
        if(!Texture || !SurfacePrint)return;
        auto* Windows=NewObject<UProceduralMeshComponent>(Owner);Windows->SetupAttachment(Owner->GetRootComponent());
        if(Room!=INDEX_NONE){
            Windows->ComponentTags.Add(TEXT("MallTenantGlass"));
            Windows->ComponentTags.Add(FName(*FString::FromInt(Room)));
        }
        Windows->SetRelativeLocation(Center);Windows->SetMobility(EComponentMobility::Static);
        Windows->SetCollisionEnabled(ECollisionEnabled::NoCollision);Windows->SetCastShadow(false);Windows->SetCanEverAffectNavigation(false);
        Windows->CreateMeshSection_LinearColor(0,Displays,Indices,Normals,DisplayUV,{},{},false);
        auto* Mat=UMaterialInstanceDynamic::Create(SurfacePrint,Owner);Mat->SetTextureParameterValue(TEXT("Artwork"),Texture);Mat->SetScalarParameterValue(TEXT("Fill"),Fill);
        Windows->SetMaterial(0,Mat);Owner->AddInstanceComponent(Windows);Windows->RegisterComponent();
    }
};
}
