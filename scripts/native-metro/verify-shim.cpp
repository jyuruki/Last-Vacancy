#include "shim/NativeRender.h"
#include <cassert>
#include <iostream>

int main(){
    NativeShapes.Reset();NativeRoom=7;
    USceneComponent parent;parent.Transform={FRotator(0,90,0),FVector(100,200,300),FVector(2,3,4)};
    parent.CaptureGroup="furnishing";
    UBoxComponent solid;solid.SetupAttachment(&parent);solid.SetRelativeLocation({10,0,5});
    solid.InitBoxExtent({4,5,6});solid.SetCollisionProfileName("BlockAll");solid.RegisterComponent();
    assert(NativeShapes.Num()==1);
    const auto& hull=NativeShapes[0];
    assert(hull.Mesh==0 && !hull.Visible && hull.Solid && hull.Room==7 && hull.Group=="furnishing");
    assert(FVector::Dist(hull.Position,FVector(100,220,320))<1.e-6);
    assert(FVector::Dist(hull.Size,FVector(16,30,48))<1.e-6);
    assert(FMath::Abs(hull.Rotation.Yaw-90.)<1.e-6);
    UBoxComponent guard;guard.InitBoxExtent({3,76,123});guard.SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);
    guard.SetCollisionResponseToAllChannels(ECR_Ignore);guard.SetCollisionResponseToChannel(ECC_Pawn,ECR_Block);guard.RegisterComponent();
    assert(NativeShapes.Num()==2 && NativeShapes[1].Mesh==3 && !NativeShapes[1].Visible);
    UBoxComponent inactive;inactive.SetCollisionEnabled(ECollisionEnabled::NoCollision);inactive.RegisterComponent();
    assert(NativeShapes.Num()==2);
    std::cout<<"Native collision shim: BlockAll hull, pawn guard, visibility and parent transform passed.\n";
}
