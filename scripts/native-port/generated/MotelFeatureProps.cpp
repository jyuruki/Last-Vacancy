#include "MotelRoom.h"




void AMotelRoom::BuildFeatureProp(uint8 Type,const FMotelInterior::FFixture& V)
{
    using F=EFinish;
    const FRotator Rot(0,V.Yaw,0);const FVector A=Rot.Vector(),N(-A.Y,A.X,0);
    const double L=FMath::Abs(A.X)>.5?V.Half.X:V.Half.Y,W=FMath::Abs(A.X)>.5?V.Half.Y:V.Half.X;
    const auto At=[&](double x,double y,double z){return V.Center+A*x+N*y+FVector(0,0,z);};
    const auto B=[&](F C,double x,double y,double z,double l,double w,double h,bool Solid=false){Box(C,At(x,y,z),{l,w,h},Rot,Solid);};
    if(Type==FMotelLayout::Workshop)
    {
        B(F::Coal,0,0,6,2*L,2*W,12,true);
        for(int s:{-1,1})
        {
            B(F::Rust,0,s*(W-9),82,22,17,153,true);
            B(F::Steel,0,s*(W-9),138,26,20,13);
            for(int end:{-1,1})Pipe(F::Brass,At(0,s*(W-9),77),At(end*L*.46,s*W*.54,77),9);
        }
        auto* Mesh=LoadObject<UStaticMesh>(nullptr,TEXT("/Game/Motel/Service/ServiceSedan.ServiceSedan"));
        if(Mesh)
        {
            auto* Vehicle=NewObject<UStaticMeshComponent>(this);
            Vehicle->SetupAttachment(RootComponent);Vehicle->SetMobility(EComponentMobility::Static);Vehicle->SetStaticMesh(Mesh);
            const FBox Bnd=Mesh->GetBoundingBox();const FVector D=Bnd.GetSize(),OldCenter=Bnd.GetCenter();
            const bool LongX=D.X>=D.Y;
            const FRotator R(0,V.Yaw+(LongX?0:90),0);
            const FVector Scale((LongX?L:W)*1.88/FMath::Max(1.,D.X),(LongX?W:L)*1.88/FMath::Max(1.,D.Y),138./FMath::Max(1.,D.Z));
            const FVector Pivot(OldCenter.X,OldCenter.Y,Bnd.Min.Z);
            Vehicle->SetRelativeTransform(FTransform(R,At(0,0,77)-R.RotateVector(Pivot*Scale),Scale));
            Vehicle->SetCollisionEnabled(ECollisionEnabled::NoCollision);Vehicle->SetCanEverAffectNavigation(false);
            AddInstanceComponent(Vehicle);Vehicle->RegisterComponent();
            // The same footprint the circulation planner used also supports hits on the vehicle.
            auto* Hull=NewObject<UBoxComponent>(this);
            Hull->SetupAttachment(RootComponent);Hull->SetMobility(EComponentMobility::Static);
            Hull->InitBoxExtent({L*.81,W*.725,28});
            Hull->SetRelativeLocationAndRotation(At(0,0,125),Rot);
            Hull->SetCollisionProfileName(TEXT("BlockAll"));Hull->SetGenerateOverlapEvents(false);
            AddInstanceComponent(Hull);Hull->RegisterComponent();
        }
        for(int s:{-1,1})
        {
            B(F::Steel,s*L*.78,0,284,9,35,7);
            B(F::Bulb,s*L*.78,0,280,7,30,3);
            Pipe(F::Coal,At(s*L*.78,0,289),At(s*L*.78,0,495),2.5);
        }
        Lamp(At(L*.36,-W*.71,245),FColor(235,185,126),124,575);
        Lamp(At(-L*.63,W*.42,195),FColor(151,196,208),72,465);
        return;
    }
    // Wood case, translucent amber arch and paired chrome strips define the diner jukebox.
    const double H=149.;
    B(F::DarkWood,0,0,9,L*2,W*2,18,true);
    B(F::Walnut,0,0,62,L*1.95,W*1.90,108,true);
    B(F::Petrol,0,-W*.91,66,L*1.65,6,89);
    B(F::Coal,0,-W*.95,69,L*1.35,5,61);
    B(F::BlueGlass,0,-W*.94,119,L*1.38,6,43);
    const FRotator RecordFace=FRotationMatrix::MakeFromZ(-N).Rotator();
    Shape(Round,F::Brass,At(-L*.14,-W-1.,121),{30,30,2},RecordFace);
    Shape(Round,F::Coal,At(-L*.14,-W-2.3,121),{28,28,1.2},RecordFace);
    Shape(Round,F::Rust,At(-L*.14,-W-3.1,121),{10,10,1},RecordFace);
    Shape(Round,F::Brass,At(-L*.14,-W-3.8,121),{2.2,2.2,.7},RecordFace);
    Pipe(F::Steel,At(L*.48,-W-3.5,128.),At(L*.23,-W-3.5,115.),2.2);
    for(int side:{-1,1})
        for(int h=0;h<4;++h)B(F::Brass,side*L*.82,-W*.95,40+h*11,L*.10,4,4.2);
    for(int n=-4;n<=4;++n)
    {
        const double x=L*n*.13;
        Pipe(F::Brass,At(x,-W-.8,37),At(x,-W-.8,81),1.6);
        Pipe(F::Steel,At(-L*.65,-W-1.1,60+n*4.),At(L*.65,-W-1.1,60+n*4.),1.05);
    }
    for(int i=0;i<10;++i)
    {
        const double x=(i%5-2)*L*.245,z=87.+(i/5)*6;
        B(F::Cream,x,-W-1.3,z,L*.208,2,4);B(F::Maroon,x,-W-2.4,z,L*.138,.6,.9);
    }
    for(int j=0;j<3;++j)
    {
        const double r=L*(.95-.073*j),y=-W+2*j,base=H-41.;
        const F Finish=j==0?F::Brass:j==1?F::Bulb:F::Steel;
        for(int side:{-1,1})Pipe(Finish,At(side*r,y,24.),At(side*r,y,base),j==1?5:3.8);
        FVector Prev=At(r,y,base);
        for(int u=1;u<=16;++u)
        {
            const float angle=PI*u/16.;const FVector Q=At(r*FMath::Cos(angle),y,base+(40.-2*j)*FMath::Sin(angle));
            Pipe(Finish,Prev,Q,j==1?5:3.8);Prev=Q;
        }
    }
    for(int s:{-1,1}){B(F::Leather,s*L*.73,0,100,L*.15,W*1.73,57);B(F::Brass,s*L*.74,-W,31,L*.3,5,9);}
    Shape(Round,F::Coal,At(0,-W*.48,108),{L*.93,L*.93,3},Rot);
    Shape(Round,F::Rust,At(0,-W*.48,110.1),{L*.21,L*.21,1},Rot);
    Pipe(F::Brass,At(L*.46,-W*.57,108),At(L*.21,-W*.67,111),3);
    B(F::Maroon,0,-W-.6,28,L*1.13,3,11);
    Lettering(TEXT("S T A R L I T E"),At(0,-W-3,28),(-N).Rotation().Yaw,6.7,FColor(251,217,140));
    Lamp(At(0,-W-27,118),FColor(250,141,72),42,272);
}

bool AMotelRoom::GetFeatureView(int32 Index,FVector& Floor,FVector& Target) const
{
    const auto* Plan=GetInteriorPlan(Index);
    if(!Plan)return false;
    const auto* F=Plan->Fixtures.FindByPredicate([](const auto& Item){return Item.Model==20 || Item.Model==21;});
    if(!F)return false;
    const bool Car=F->Model==20;
    Target=F->Center+FVector(0,0,Car?134.:82.);
    const FVector Back=FRotator(0,F->Yaw+90,0).Vector();
    // Frame from the accessible side of the equipment, against real level collision.
    const auto& Room=Layout.Rooms[Index];
    for(float Delta:{-23.f,24.f,0.f,-55.f,58.f,103.f,-117.f,180.f})
    for(double Radius:{Car?478.:237.,Car?370.:184.})
    {
        const FVector From=F->Center-Back.RotateAngleAxis(Delta,FVector::UpVector)*Radius;
        if(FMath::Abs(From.X-Room.Center.X)>Room.Half.X-70 || FMath::Abs(From.Y-Room.Center.Y)>Room.Half.Y-70)continue;
        const FVector Eye=From+FVector(0,0,153);
        FHitResult Hit;
        if(GetWorld()->OverlapBlockingTestByChannel(From+FVector(0,0,95),FQuat::Identity,ECC_Pawn,FCollisionShape::MakeCapsule(34,86)))continue;
        if(GetWorld()->LineTraceSingleByChannel(Hit,Eye,Target,ECC_Visibility) && FVector::Dist2D(Hit.ImpactPoint,Target)>(Car?138.:65.))continue;
        Floor=From;return true;
    }
    return false;
}
