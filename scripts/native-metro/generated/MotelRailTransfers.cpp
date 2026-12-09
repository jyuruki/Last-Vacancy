#include "MotelRoom.h"
#include "MotelRailService.h"

void AMotelRoom::BuildRailPassage(const FMotelLayout::FPassage& E)
{
    if(E.Depth()<12.)return;
    using F=EFinish;
    const bool Transfer=FMath::Abs(E.MouthA.Z-E.MouthB.Z)>100.;
    const auto& Origin=Layout.Rooms[E.A];const auto& DestRoom=Layout.Rooms[E.B];
    const bool TsuruCourt=Origin.RailAxis==INDEX_NONE && Origin.Slot.Y==1 && DestRoom.Slot.Y==1 &&
        FMath::Min(Origin.Slot.X,DestRoom.Slot.X)==0 && FMath::Max(Origin.Slot.X,DestRoom.Slot.X)==1;
    if(TsuruCourt && !Transfer && Origin.RailLevel==0)BuildTransferCourt(E.MouthA.X,E.MouthB.X);
    const bool Network=Origin.RailAxis>=0;
    if(Network)FinishTransferPassage(E);
    const bool Court=TsuruCourt;
    const FVector Up=FVector::UpVector,N=FMotelLayout::Normal(E.SideA),T=FMotelLayout::Tangent(E.SideA);
    const float W=E.HalfWidth;
    const double Roof=Network?352.:Transfer?517.:393.;
    for(int I=1;I<E.Path.Num();++I){
        const auto A=E.Path[I-1],B=E.Path[I],D=B-A,Mid=(A+B)*.5;
        const double Flat=D.Size2D();if(Flat<1.)continue;
        const bool Incline=FMath::Abs(D.Z)>1.;
        // A continuous solid under the visible treads avoids capsule bumps at the risers.
        Box(Incline?F::Coal:F::TileAlt,Mid-Up*(12.*D.Size()/Flat),{D.Size()+3.,2*W+4.,24},D.Rotation(),true);
        if(!Court && !Network)Box(F::Plaster,Mid+Up*Roof,{D.Size()+4.,2*W+85.,20.},D.Rotation(),true);
        for(int S:{-1,1}){
            const auto Rim=T*(W+11.)*S;
            if(Court){
                // Suspension cables and glazed guards enclose the balcony edge without masking other floors.
                const auto Edge=Mid+Rim;
                Box(F::Petrol,Edge-Up*16.,{D.Size()+2.,15,41},D.Rotation());
                const auto Below=Up*13.;
                Pipe(F::Brass,A+Rim+Up*114.,B+Rim+Up*114.,6);
                Pipe(F::Steel,A+Rim+Up*53.,B+Rim+Up*53.,3);
                const int Posts=FMath::Max(1,FMath::CeilToInt(Flat/122.));
                for(int P=0;P<Posts;++P){
                    const auto Foot=A+D*((P+.5)/Posts)+Rim;
                    Pipe(F::Steel,Foot-Below,Foot+Up*115.,6.);
                }
                auto* Guard=NewObject<UBoxComponent>(this);Guard->SetupAttachment(RootComponent);
                Guard->SetRelativeLocationAndRotation(Edge+Up*89.,D.Rotation());
                Guard->SetBoxExtent({D.Size()*.50,5.,105.});Guard->SetCollisionProfileName(TEXT("BlockAll"));
                Guard->SetGenerateOverlapEvents(false);Guard->SetCanEverAffectNavigation(false);
                AddInstanceComponent(Guard);Guard->RegisterComponent();
                continue;
            }
            if(Network)continue;
            Box(F::Tile,Mid+Rim+Up*(Roof*.47),{D.Size()+3.,22.,Roof*1.10},D.Rotation(),true);
            Box(F::Petrol,Mid+Rim-T*(12.*S)+Up*32.,{D.Size()+2.,6,64},D.Rotation());
            Box(F::Teal,Mid+Rim-T*(13.*S)+Up*157.,{D.Size()+2.,5,30},D.Rotation());
            if(!Transfer)continue;
            Pipe(F::Steel,A+Rim-T*(18.*S)+Up*78.,B+Rim-T*(18.*S)+Up*78.,5.);
            Pipe(F::Steel,A+Rim-T*(18.*S)+Up*(Roof-60.),B+Rim-T*(18.*S)+Up*(Roof-60.),7.);
        }
        if(!Incline){
            if(Court){
                const int Frames=FMath::Max(1,FMath::CeilToInt(Flat/310.));
                for(int K=0;K<Frames;++K){
                    const auto C=A+D*((K+.5)/Frames);
                    Box(F::Steel,C-Up*26.,{20.,2*W+28.,35.},N.Rotation());
                    if(Flat>300. && K%2==0)Box(F::Moon,C-Up*44.,{10.,W*.90,4.},N.Rotation());
                }
                continue;
            }
            if(Network)continue;
            for(int S:{-1,1}){
                Box(F::Coal,Mid+T*(W*.57*S)+Up*(Roof-6),{Flat*.83,16,8},N.Rotation());
                Box(F::Bulb,Mid+T*(W*.57*S)+Up*(Roof-12),{Flat*.78,8,4},N.Rotation());
            }
            if(!Transfer){
                const int Bays=FMath::Max(1,FMath::CeilToInt(Flat/460.));
                for(int K=0;K<Bays;++K){
                    const auto At=A+D*((K+.5)/Bays);
                    Box(F::Steel,At+Up*(Roof-16.),{17,2*W+1.,22},N.Rotation());
                    if(K%2==0)Lamp(At+Up*(Roof-72.),{242,219,178},125.f,850.f);
                }
            }
            continue;
        }
        const FVector Low=A.Z<B.Z?A:B,High=A.Z<B.Z?B:A,Rise=High-Low;
        const auto Aim=Rise.GetSafeNormal2D();
        BuildRailFlight(Low,High,T,W);
        // High ribs, uplights and inlaid wall bands form a full-height lantern over the three flights.
        const int Ribs=FMath::Max(3,FMath::CeilToInt(Flat/328.));
        for(int K=0;!Network && !Court && K<Ribs;++K){
            const auto At=Low+Rise*((K+.5)/Ribs);
            for(int S:{-1,1}){
                const auto Base=At+T*(W-10.)*S+Up*(Roof-143.);
                const auto Elbow=At+T*(W*.65)*S+Up*(Roof-31.);
                Pipe(F::Steel,Base,Elbow,13.);
                Pipe(F::Steel,Elbow,At+Up*(Roof-18.),13.);
                Box(F::Cream,Base-Up*43.,{11,10,91},Aim.Rotation());
            }
            Box(F::Coal,At+Up*(Roof-50.),{22,138,12},Aim.Rotation());
            Box(F::Bulb,At+Up*(Roof-59.),{11,131,4},Aim.Rotation());
            if(K%2==0)Lamp(At+Up*(Roof-103.),{231,219,187},173.f,1050.f);
        }
    }
    if(!Transfer)return;
    for(int End=0;End<2;++End){
        const auto& Dest=Layout.Rooms[End?E.A:E.B];
        const auto Head=End?-N:N;
        const auto Panel=(End?E.MouthB:E.MouthA)+Head*61.+Up*297.;
        Box(F::Coal,Panel,{16.,2*W-28.,80.},Head.Rotation());
        const auto Face=Panel-Head*9.;
        const float Yaw=(-Head).Rotation().Yaw;
        FString Text=FString::Printf(TEXT("%c   %s LINE     /     B%d"),MotelRail::Code(Dest.RailLine),
            *FString(MotelRail::Name(Dest.RailLine)).ToUpper(),Dest.RailLevel+1);
        FString Detail=End?TEXT("UP   /   TRANSFER"):TEXT("DOWN   /   TRANSFER");
        if(Dest.MetroTheme>=0){
            if(!Dest.Slot.Y){
                const int First=MotelRail::PlatformNumber(Dest,false);
                Detail=Dest.RailForm==MotelRail::Island?FString::Printf(TEXT("DOWN   /   PLATFORMS %d & %d"),First,First+1):
                    FString::Printf(TEXT("DOWN   /   PLATFORM %d"),First);
            }else{
                Text=FString::Printf(TEXT("CONCOURSE    /    B%d    /    EXIT A1"),Dest.RailLevel+1);
                const auto* Change=Layout.Rooms.FindByPredicate([&](const auto& R){
                    return !R.Slot.Y && R.MallZone==Dest.MallZone && R.RailLine!=DestRoom.RailLine;
                });
                Detail=Change?FString::Printf(TEXT("UP   /   CHANGE FOR %s"),*FString(MotelRail::Name(Change->RailLine)).ToUpper()):
                    FString(TEXT("UP   /   SHOPS & TICKET HALL"));
            }
        }
        Lettering(*Text,Face+Up*12.,Yaw,22.,MotelRail::Color(Dest.RailLine));
        Lettering(*Detail,Face-Up*19.,Yaw,12.,{244,229,194});
        for(int S:{-1,1}){
            const auto Hook=Panel+T*(W*.74*S)+Up*40.;
            if(Court)Pipe(F::Steel,Hook,Hook-Head*88.+Up*19.,7.);
            else Pipe(F::Steel,Hook,Hook+Up*(Network?20.:170.),5);
        }
    }
}

void AMotelRoom::BuildRailFlight(FVector Low,FVector High,FVector T,double W)
{
    using F=EFinish;
    const FVector Up=FVector::UpVector,Rise=High-Low,D=Rise,Mid=(Low+High)*.5;
    const FVector Aim=Rise.GetSafeNormal2D();
    const int Steps=FMath::Max(3,FMath::CeilToInt(Rise.Z/16.));
    const FVector Pitch=Rise/Steps;
    const double StairHalf=MotelRail::TransferStairHalf,LaneWidth=W-StairHalf-16.;
    for(int K=0;K<Steps;++K){
        const auto Toe=Low+Pitch*(K+.54)+Up*(Pitch.Z*.20);
        Box(F::TileAlt,Toe-Up*6.,{Pitch.Size2D()+.7,2.*StairHalf,12},Aim.Rotation());
        Box(F::Cream,Toe-Aim*(Pitch.Size2D()*.45)+Up*.75,{4.,2.*StairHalf-8.,1.7},Aim.Rotation());
    }
    for(int S:{-1,1}){
        const float Lane=(W+StairHalf)*.5f*S;
        const auto Entry=(S>0?Low:High)+T*Lane,Travel=S>0?Rise:-Rise;
        // Both moving trains of treads have a flat comb plate to hide the return around the sprocket.
        for(const FVector& Landing:{Low,High}){
            const int Dir=Landing.Z==Low.Z?-1:1;
            Box(F::Steel,Landing+T*Lane+Aim*(Dir*41.)+Up*2.5,{83,LaneWidth+7.,5},Aim.Rotation());
            for(int J=-4;J<=4;++J)Box(F::Brass,Landing+T*(Lane+J*LaneWidth*.097)+Aim*(Dir*7.)+Up*5.,
                                                {12,3,2.5},Aim.Rotation());
        }
        // The stationary polished skirt and rubber handrail frame each moving bank.
        for(double Offset:{StairHalf+4.,double(W)-5.}){
            const auto Rail=T*(Offset*S);
            Box(F::Steel,Mid+Rail+Up*34.,{D.Size()+3.,9,70},D.Rotation(),true);
            Box(F::BlueGlass,Mid+Rail+Up*66.,{D.Size()+3.,6,55},D.Rotation());
            Pipe(F::Coal,Low+Rail+Up*94.,High+Rail+Up*94.,11);
            // The narrow opal strip under the moving handrail stays readable across the court.
            Pipe(F::Moon,Low+Rail+Up*82.,High+Rail+Up*82.,2.8);
            for(const FVector& Landing:{Low,High}){
                const int Dir=Landing.Z==Low.Z?-1:1;const FVector End=Landing+Rail+Aim*(Dir*49.);
                Pipe(F::Coal,Landing+Rail+Up*94.,End+Up*94.,11);
                Pipe(F::Steel,End+Up*88.,End+Up*18.,6);
                Shape(Ball,F::Coal,End+Up*92.,{13,13,13});
            }
        }
        auto* Pivot=NewObject<USceneComponent>(this);Pivot->SetupAttachment(RootComponent);
        Pivot->SetMobility(EComponentMobility::Movable);Pivot->SetRelativeLocation(BuildingAt+Entry);
        AddInstanceComponent(Pivot);Pivot->RegisterComponent();
        auto Batch=[&](FColor Paint){
            auto* Bins=NewObject<UInstancedStaticMeshComponent>(this);Bins->SetupAttachment(Pivot);
            Bins->SetMobility(EComponentMobility::Movable);Bins->SetStaticMesh(Cube);
            Bins->SetCollisionEnabled(ECollisionEnabled::NoCollision);Bins->SetCanEverAffectNavigation(false);
            Bins->SetCastShadow(false);
            if(auto* Mat=UMaterialInstanceDynamic::Create(Surface,this)){
                Mat->SetVectorParameterValue(TEXT("Color"),FLinearColor(Paint));Mat->SetScalarParameterValue(TEXT("Roughness"),.52);
                Bins->SetMaterial(0,Mat);
            }
            AddInstanceComponent(Bins);Bins->RegisterComponent();return Bins;
        };
        auto* Treads=Batch({92,107,112});auto* Nosings=Batch({240,182,55});
        const auto Step=Travel/Steps;const auto Rot=Aim.Rotation();
        for(int K=0;K<Steps;++K){
            const auto Center=Step*(K+.25)+Up*(Pitch.Z*.17);
            Treads->AddInstance(FTransform(Rot,Center-Up*5.5,FVector(Pitch.Size2D()+.1,LaneWidth,12.)/100.));
            Nosings->AddInstance(FTransform(Rot,Center-Aim*(Pitch.Size2D()*.44)+Up*1.4,FVector(3.,LaneWidth-4.,2.)/100.));
        }
        Escalators.Add({Pivot,BuildingAt+Entry,Travel,T,float(Step.Size()),float(LaneWidth*.5)});
    }
}

