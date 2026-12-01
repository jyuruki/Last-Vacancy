#include "MotelRoom.h"
void AMotelRoom::BuildLandmarks()
{
    auto* Enamel=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Motel/Signs/M_Enamel.M_Enamel"));
    if(!Enamel)return;
    for(int32 Index=0;Index<Layout.Rooms.Num();++Index)
    {
        NativeRoom=Index;
        const auto* Plan=GetInteriorPlan(Index);
        if(!Plan || FMotelLayout::IsDistrict(Plan->Type))continue;
        const auto Type=Layout.Rooms[Index].Module;
        const auto& Wing=Layout.Rooms[Index];
        // Night light high on the outside wall silhouettes the balcony above the lower rooms.
        const double Outer=FMath::Abs(Plan->Out.X)>.5?Wing.Half.X:Wing.Half.Y;
        const double Along=FMath::Abs(Plan->Axis.X)>.5?Wing.Half.X:Wing.Half.Y;
        const FRotator Horizontal=Plan->Axis.Rotation();
        const FVector Z=FVector::UpVector;
        for(int side:{-1,1})
        {
            const FVector Wall=Wing.Center+Plan->Out*(Outer-24.5)+Plan->Axis*(side*Along*.41)+Z*(Wing.Height-109.);
            const int Panes=Type==FMotelLayout::Diner?3:5;
            const double PaneWidth=Type==FMotelLayout::Diner?68.:53.;
            const auto WindowBar=[&](EFinish F,FVector At,double X,double Y,double H){Box(F,At,{X,Y,H},Horizontal);};
            WindowBar(EFinish::Steel,Wall,(Panes+0.14)*PaneWidth,9,117);
            for(int k=0;k<Panes;++k)
            {
                const FVector CenterPane=Wall+Plan->Axis*((k-(Panes-1)*.5)*PaneWidth)-Plan->Out*6.;
                WindowBar(k%2?EFinish::Petrol:EFinish::BlueGlass,CenterPane,PaneWidth-6,2,104);
                WindowBar(EFinish::Jade,CenterPane+Z*31.-Plan->Out*1.8,PaneWidth-7,1.5,30);
                WindowBar(EFinish::Steel,CenterPane-Plan->Out*3.+Z*8.,PaneWidth-3,2,3);
                if((k+side)%3==0)WindowBar(EFinish::Walnut,CenterPane-Z*30.-Plan->Out*5.,PaneWidth+6,4,11);
            }
            WindowBar(EFinish::Steel,Wall-Z*58.-Plan->Out*3.,Panes*PaneWidth+20,24,8);
            Lamp(Wall-Plan->Out*128.-Z*22.,FColor(137,191,208),221.f,730.f);
            const int StairIndex=side<0?0:1;
            if(Plan->Stairs.IsValidIndex(StairIndex))
            {
                const auto& S=Plan->Stairs[StairIndex];
                Lamp(S.UpperAccess()+Z*129.,FColor(252,204,138),129.f,610.f);
                Lamp(S.Foot+Z*168.-Plan->Out*40.,FColor(203,180,137),83.f,440.f);
            }
        }
        const TCHAR* Print=Type==FMotelLayout::Diner?TEXT("Owl"):Type==FMotelLayout::Workshop?TEXT("Service"):Type==FMotelLayout::Laundry?TEXT("BlueRibbon"):TEXT("Western");
        const FString Path=FString::Printf(TEXT("/Game/Motel/Signs/%s.%s"),Print,Print);
        auto* Art=LoadObject<UTexture2D>(nullptr,*Path);
        if(!Art)continue;
        double Best=-DBL_MAX,WallSize=0.;
        FVector Center,Front,View;
        for(const auto& W:Plan->Walls)
        {
            const FVector WallAxis=(W.B-W.A).GetSafeNormal2D();
            const double Span=FVector::Dist2D(W.A,W.B);
            if(W.Style==3 || Span<182. || W.Height<195.)continue;
            const FVector Mid=(W.A+W.B)*.5;
            FVector Normal(-WallAxis.Y,WallAxis.X,0);
            for(const auto& Cell:Plan->Cells)
            {
                const FVector Diff=Cell.Center-Mid;
                const double Distance=Diff.Size2D();
                if(Distance<165. || Distance>1150.)continue;
                const double Angle=FVector::DotProduct(Diff.GetSafeNormal2D(),Normal);
                if(FMath::Abs(Angle)<.52)continue;
                const FVector Face=Angle>0.?Normal:-Normal;
                const FVector Panel(Mid.X,Mid.Y,FMath::Min(double(W.Height)-78.,183.));
                const FVector Candidate=Panel+Face*15.;
                FHitResult Hit;
                if(GetWorld()->LineTraceSingleByChannel(Hit,Cell.Center+FVector(0,0,152),Candidate+Face*20.,ECC_Visibility))continue;
                const double Score=FMath::Min(Span,430.)+.15*FMath::Min(Distance,560.)+85.*FMath::Abs(Angle);
                if(Score>Best){Best=Score;Center=Candidate;Front=Face;WallSize=Span;View=Cell.Center;}
            }
        }
        if(Best==-DBL_MAX)continue;
        const FVector Across=FVector::CrossProduct(FVector::UpVector,-Front);
        const FVector Up=FVector::UpVector;
        const double Size=FMath::Min(150.,WallSize*.63),Half=Size*.5;
        // Only the painted pictograms appear on the enamel plates.
        const double VMin=Type==FMotelLayout::Diner?.022:Type==FMotelLayout::Laundry?.315:.295;
        const double VMax=Type==FMotelLayout::Diner?.42:Type==FMotelLayout::Laundry?.725:.75;
        const double HalfHeight=Half*(VMax-VMin)/.88;
        const FRotator Facing=Front.Rotation();
        const auto Plate=[&](EFinish Surface,FVector P,double D,double W,double H)
        {Box(Surface,P,FVector(D,W,H),Facing);};
        Plate(EFinish::Steel,Center-Front*3.,6,Size+12,2*HalfHeight+12);
        Plate(EFinish::Brass,Center-Front*.4,2,Size+5,2*HalfHeight+5);
        const FVector Q=Center+Front*1.2;
        auto* Face=NewObject<UProceduralMeshComponent>(this);
        Face->SetupAttachment(RootComponent);Face->SetMobility(EComponentMobility::Static);
        Face->SetCollisionEnabled(ECollisionEnabled::NoCollision);Face->SetCastShadow(false);
        TArray<FVector> V={Q-Across*Half+Up*HalfHeight,Q+Across*Half+Up*HalfHeight,Q+Across*Half-Up*HalfHeight,Q-Across*Half-Up*HalfHeight};
        TArray<FVector> Normals={Front,Front,Front,Front};
        TArray<FVector2D> UV={{.06,VMin},{.94,VMin},{.94,VMax},{.06,VMax}};
        Face->CreateMeshSection_LinearColor(0,V,{0,1,2,0,2,3},Normals,UV,TArray<FLinearColor>(),TArray<FProcMeshTangent>(),false);
        auto* Ink=UMaterialInstanceDynamic::Create(Enamel,this);
        Ink->SetTextureParameterValue(TEXT("Artwork"),Art);
        Face->SetMaterial(0,Ink);AddInstanceComponent(Face);Face->RegisterComponent();
        LandmarkViews.Add(Index,TPair<FVector,FVector>(View,Center));
        Lamp(Center+Front*118.+Up*45.,FColor(243,202,158),62.f,395.f);
        if(WallSize<290.)continue;

        const FVector Hub=Center+Across*(Half+54.)+Front*9.-Up*14.;
        Plate(EFinish::Steel,Hub-Front*10.,14.,39.,38.);
        auto* Axis=NewObject<USceneComponent>(this);
        Axis->SetupAttachment(RootComponent);Axis->SetRelativeLocation(Hub);Axis->SetRelativeRotation(Facing);
        Axis->SetMobility(EComponentMobility::Movable);AddInstanceComponent(Axis);Axis->RegisterComponent();
        auto* Rotor=NewObject<USceneComponent>(this);
        Rotor->SetupAttachment(Axis);Rotor->SetMobility(EComponentMobility::Movable);AddInstanceComponent(Rotor);Rotor->RegisterComponent();
        const auto MovingPart=[&](USceneComponent* Parent,UStaticMesh* Mesh,FColor Color,FVector P,FVector S,FRotator R=FRotator::ZeroRotator)
        {
            auto* Piece=NewObject<UStaticMeshComponent>(this);
            Piece->SetupAttachment(Parent);Piece->SetMobility(EComponentMobility::Movable);Piece->SetStaticMesh(Mesh);
            Piece->SetRelativeTransform(FTransform(R,P,S/100.));Piece->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            Piece->SetCastShadow(false);
            auto* Paint=UMaterialInstanceDynamic::Create(Surface,this);
            Paint->SetVectorParameterValue(TEXT("Color"),FLinearColor::FromSRGBColor(Color));Paint->SetScalarParameterValue(TEXT("WeatherFamily"),0);
            Piece->SetMaterial(0,Paint);AddInstanceComponent(Piece);Piece->RegisterComponent();
        };
        const FColor Iron(42,52,49),Brass(183,138,82),Cream(214,196,152),Red(148,44,31);
        if(Type==FMotelLayout::Diner)
        {
            MovingPart(Axis,Round,Brass,{0,0,0},{73,73,7},{90,0,0});
            MovingPart(Axis,Round,Cream,{4,0,0},{67,67,3},{90,0,0});
            for(int n=0;n<12;++n)
            {
                const double A=n*PI/6.;
                MovingPart(Axis,Cube,Iron,{7,27*FMath::Sin(A),27*FMath::Cos(A)},{1.5,2.2,6},{0,0,float(-n*30)});
            }
            MovingPart(Axis,Cube,Iron,{8,-4,5},{2,3,19},{0,0,-39});
            MovingPart(Axis,Cube,Iron,{9,10,4},{2,3,26},{0,0,66});
            MovingPart(Rotor,Cube,Red,{11,0,10},{2,1.6,35});MovingPart(Rotor,Ball,Brass,{13,0,0},{5,5,5});
        }
        else if(Type==FMotelLayout::Workshop)
        {
            Plate(EFinish::Steel,Hub-Up*10.-Front*5.,6,61,97);
            MovingPart(Axis,Round,Brass,{8,0,11},{51,51,9},{90,0,0});
            MovingPart(Axis,Round,Cream,{13,0,11},{44,44,3},{90,0,0});
            MovingPart(Rotor,Cube,Red,{17,0,11},{2,3,23});
            for(int n=-1;n<2;++n)MovingPart(Axis,Cube,Iron,{8,n*15.,-34},{9,8,13});
        }
        else
        {
            Plate(EFinish::Coal,Hub-Front*5.,8,87,87);
            for(int n=0;n<5;++n)
            {
                const float A=n*72.f;
                MovingPart(Rotor,Cube,n%2?Brass:Iron,{2,19*FMath::Sin(FMath::DegreesToRadians(A)),19*FMath::Cos(FMath::DegreesToRadians(A))},{5,14,35},{0,0,A});
            }
            MovingPart(Axis,Round,Brass,{9,0,0},{13,13,5},{90,0,0});
            for(int n=-3;n<=3;++n)MovingPart(Axis,Cube,Iron,{13,n*10.,0},{2,2,74});
        }
        LandmarkMovements.Add({Rotor,Type,49.f*(Index+1)});
    }
}

