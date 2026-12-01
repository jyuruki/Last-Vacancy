#include "MotelRoom.h"
#include "MotelDestination.h"
void AMotelRoom::Shape(UStaticMesh*mesh,EFinish finish,FVector position,FVector size,FRotator rotation,bool solid){if(!mesh)return;position=position*ArtScale+BuildingAt;size*=ArtScale;if(size.Z>7.&&FMath::Max(size.X,size.Y)<720.)TrackDressing(position,size,rotation);bool glow=finish>=EFinish::Moon&&finish<=EFinish::Exit;NativeShapes.Add({mesh->Kind,int(finish),position,size,rotation,solid&&!glow,NativeRoom});}
void AMotelRoom::Box(EFinish f,FVector p,FVector s,FRotator r,bool solid){Shape(Cube,f,p,s,r,solid);}
void AMotelRoom::Pipe(EFinish f,FVector a,FVector b,float d){auto delta=b-a;Shape(Round,f,(a+b)*.5,{d,d,delta.Size()},FRotationMatrix::MakeFromZ(delta.GetSafeNormal()).Rotator());}
void AMotelRoom::Lettering(const TCHAR*s,FVector p,float yaw,float h,FColor c,float){NativeTexts.Add({s,p*ArtScale+BuildingAt,yaw,h,c,NativeRoom,{0,yaw,0}});}
UPointLightComponent*AMotelRoom::Lamp(FVector p,FColor c,float intensity,float reach,bool shadow){NativeLights.Add({p*ArtScale+BuildingAt,c,intensity,reach,shadow,NativeRoom});return new UPointLightComponent;}
// Non-Motel catalog references are unreachable in this capture target.





void AMotelRoom::AddStation(EMotelStation kind,FName id,FName item,FString label,int price,int edge,FVector p,float yaw){auto*s=new AMotelStation;s->Def={kind,id,item,label,price,edge};s->Position=p;s->Rotation={0,yaw,0};
 if(kind==EMotelStation::Door&&FMotelLayout::IsMallSeed(LayoutSeed)&&Layout.Passages.IsValidIndex(edge))Layout.Passages[edge].Section(Layout.Passages[edge].GateDepth,&s->Def.ApertureHalfWidth);
 if(item==TEXT("TrailGate")){auto across=s->Rotation.RotateVector(FVector::RightVector);for(int i=0;i<3;++i)s->Def.TrailFootHeights[i]=TrailSurface(p+across*(191.*(i-1))).Z-p.Z;}
 s->Room=Layout.At(p+FVector(0,0,88));Stations.Add(s);}
bool AMotelRoom::GetLandmarkView(int i,FVector&floor,FVector&target)const{if(auto*p=LandmarkViews.Find(i)){floor=p->Key;target=p->Value;return true;}return false;}

void AMotelStation::CaptureArt(){
 if(Def.Kind==EMotelStation::None||Def.Kind==EMotelStation::Expedition||Def.Kind==EMotelStation::VenueDevice)return;
 auto shapes=MoveTemp(NativeShapes);auto texts=MoveTemp(NativeTexts);auto lights=MoveTemp(NativeLights);auto meshes=MoveTemp(NativeMeshes);auto external=MoveTemp(NativeExternalMeshes);
 auto captures=MoveTemp(NativeComponentCaptures);auto textCaptures=MoveTemp(NativeTextComponentCaptures);auto lightCaptures=MoveTemp(NativeLightComponentCaptures);
 NativeShapes.Reset();NativeTexts.Reset();NativeLights.Reset();NativeMeshes.Reset();NativeExternalMeshes.Reset();NativeComponentCaptures.Reset();NativeTextComponentCaptures.Reset();NativeLightComponentCaptures.Reset();NativeRoom=Room;
 DrawStation();NativeFinalizeComponents();ArtShapes=MoveTemp(NativeShapes);ArtTexts=MoveTemp(NativeTexts);ArtLights=MoveTemp(NativeLights);ArtMeshes=MoveTemp(NativeMeshes);
 NativeShapes=MoveTemp(shapes);NativeTexts=MoveTemp(texts);NativeLights=MoveTemp(lights);NativeMeshes=MoveTemp(meshes);NativeExternalMeshes=MoveTemp(external);NativeComponentCaptures=MoveTemp(captures);NativeTextComponentCaptures=MoveTemp(textCaptures);NativeLightComponentCaptures=MoveTemp(lightCaptures);
}
