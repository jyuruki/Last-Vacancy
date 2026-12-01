#pragma once
#include "NativeRender.h"
enum class EMotelStation:uint8{None,Door,Power,Wall,Box,Perk,Pack,Expedition,VenueDevice};
struct FMotelStationDefinition{EMotelStation Kind=EMotelStation::None;FName Id,Item;FString Label;int Price=0,Edge=-1;FVector TrailFootHeights;float ApertureHalfWidth=0;};
struct AMotelStation{
 AMotelStation(){CubeObject.Kind=0;CylinderObject.Kind=1;Moving->SetupAttachment(RootComponent);Moving->CaptureGroup="moving";Prize->SetupAttachment(RootComponent);Prize->CaptureGroup="prize";}
 UStaticMesh CubeObject,CylinderObject;UStaticMesh*Cube=&CubeObject,*Cylinder=&CylinderObject;
 UMaterialInterface MaterialObject;TWeakObjectPtr<UMaterialInterface>Paint=&MaterialObject,Grain=&MaterialObject;
 USceneComponent*RootComponent=new USceneComponent,*Moving=new USceneComponent,*Prize=new USceneComponent;
 UStaticMeshComponent*Gate=nullptr,*PrizeModel=nullptr;UPointLightComponent*StationGlow=nullptr;UTextRenderComponent*Display=nullptr;TArray<UStaticMeshComponent*>ConcourseBelts;bool Built=false;
 TArray<NativeShape>ArtShapes;TArray<NativeText>ArtTexts;TArray<NativeLight>ArtLights;TArray<NativeMesh>ArtMeshes;
 void CaptureArt();void DrawStation();void DrawMallBarrier();void DrawConcourseClosure();void DrawExpedition(){}void DrawVenueDevice(){}void BuildReward(){}void SetRewardShape(int,bool=false){}
 template<class T>void AddInstanceComponent(T*){}
 UStaticMeshComponent*Part(USceneComponent*,UStaticMesh*,FVector,FVector,FColor,FRotator=FRotator::ZeroRotator,bool=false);
 UTextRenderComponent*Write(FString,FVector,float,FColor);
 FMotelStationDefinition Def;FVector Position;FRotator Rotation;int Room=-1;
 static FVector PackCabinetSize(){return{115.,176.,149.};}FName GetStationId()const{return Def.Id;}EMotelStation GetKind()const{return Def.Kind;}int GetEdgeIndex()const{return Def.Edge;}int GetPrice()const{return Def.Price;}FVector GetActorLocation()const{return Position;}FVector GetActorForwardVector()const{return Rotation.Vector();}FRotator GetActorRotation()const{return Rotation;}FTransform GetActorTransform()const{return{Rotation,Position};}
 FVector GetUseLocation()const{if(Def.Kind==EMotelStation::VenueDevice&&Def.Item==TEXT("ShopShutter"))return GetActorTransform().TransformPosition({18,107,111});return Position+FVector::UpVector*(Def.Kind==EMotelStation::Box?77:112);}
 FVector GetApproachLocation()const{double d=Def.Kind==EMotelStation::Door?125.:(Def.Kind==EMotelStation::Box||Def.Kind==EMotelStation::Pack)?205.:166.;return Position+GetActorForwardVector()*d+FVector(0,0,100);}
};
