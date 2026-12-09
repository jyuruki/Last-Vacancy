#include "MotelRoom.h"






void AMotelRoom::FerryPrint(const TCHAR* Artwork,FVector Center,FVector Front,double Width,double Height,bool Framed)
{
    FerryPrint(Artwork,Center,Front,Width,Height,Framed,-1.f);
}

void AMotelRoom::FerryPrint(const TCHAR* Artwork,FVector Center,FVector Front,double Width,double Height,bool Framed,float Fill)
{
    const FString Asset=Artwork[0]=='/'?FString(Artwork):FString::Printf(TEXT("/Game/Motel/Ferry/%s.%s"),Artwork,Artwork);
    auto* Texture=LoadObject<UTexture2D>(nullptr,*Asset);
    auto* Enamel=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Motel/Ferry/M_TerminalPrint.M_TerminalPrint"));
    if(!Texture || !Enamel)return;
    const FVector Up=FVector::UpVector,Across=FVector::CrossProduct(Up,-Front);
    if(Framed)
    {
        Box(EFinish::Steel,Center-Front*2.5,{5,Width+11.,Height+11.},Front.Rotation());
        Box(EFinish::Brass,Center+Front*.3,{1.4,Width+5.,Height+5.},Front.Rotation());
        const FVector Top=Center+Up*(Height*.5+7.);
        Box(EFinish::Steel,Top+Front*11.,{25.,Width*.40,5.},Front.Rotation());
        Box(EFinish::Bulb,Top+Front*18.-Up*2.8,{7.,Width*.35,2.},Front.Rotation());
        Lamp(Center+Front*98.+Up*35.,FColor(240,213,177),65.f,320.f);
    }
    const FVector Q=Center+Front*1.7,L=Across*(Width*.5),H=Up*(Height*.5);
    auto* Face=NewObject<UProceduralMeshComponent>(this);Face->SetupAttachment(RootComponent);
    Face->SetRelativeLocation(BuildingAt);Face->SetMobility(EComponentMobility::Static);Face->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Face->SetCastShadow(false);Face->SetCanEverAffectNavigation(false);
    Face->CreateMeshSection_LinearColor(0,{Q-L+H,Q+L+H,Q+L-H,Q-L-H},{0,2,1,0,3,2},{Front,Front,Front,Front},
        {{0,0},{1,0},{1,1},{0,1}},{},{},false);
    auto* Ink=UMaterialInstanceDynamic::Create(Enamel,this);Ink->SetTextureParameterValue(TEXT("Artwork"),Texture);
    Ink->SetScalarParameterValue(TEXT("Fill"),Fill>=0.f?Fill:(Framed?1.25f:5.f));
    Face->SetMaterial(0,Ink);AddInstanceComponent(Face);Face->RegisterComponent();
}

