#include "MotelStation.h"
namespace MotelArsenal{int Index(FName){return 0;}}
namespace
{
    constexpr float BoxReveal=1.85f,PackReady=2.50f;
    const FColor Ink(33,38,37),Oak(133,89,55),Chrome(133,147,142),Gold(205,162,80),Bone(222,208,176),
        Mint(82,149,132),Red(149,59,46);

}

UStaticMeshComponent* AMotelStation::Part(USceneComponent* Parent,UStaticMesh* Mesh,FVector P,FVector Size,FColor Color,FRotator R,bool Solid)
{
    auto* Component=NewObject<UStaticMeshComponent>(this);
    Component->SetupAttachment(Parent);
    Component->SetMobility(EComponentMobility::Movable);
    Component->SetStaticMesh(Mesh);
    Component->SetRelativeTransform(FTransform(R,P,Size/100.));
    Component->SetCollisionProfileName(Solid?TEXT("BlockAllDynamic"):TEXT("NoCollision"));
    Component->SetCanEverAffectNavigation(false);
    Component->SetGenerateOverlapEvents(false);
    const bool Timber=Color.R>Color.G+20 && Color.G>Color.B+15 && Color!=Gold && Color.R<175;
    if(auto* M=UMaterialInstanceDynamic::Create(Grain && Color!=Chrome && Color!=Gold?Grain.Get():Paint.Get(),this))
    {
        M->SetVectorParameterValue(TEXT("Color"),FLinearColor(Color));
        M->SetScalarParameterValue(TEXT("Roughness"),Color==Chrome || Color==Gold?.39f:.72f);
        if(Timber) M->SetScalarParameterValue(TEXT("Timber"),1.f);
        Component->SetMaterial(0,M);
    }
    AddInstanceComponent(Component);
    Component->RegisterComponent();
    return Component;
}

UTextRenderComponent* AMotelStation::Write(FString Text,FVector P,float Height,FColor Color)
{
    auto* T=NewObject<UTextRenderComponent>(this);
    T->SetupAttachment(RootComponent); T->SetRelativeLocation(P);
    T->SetHorizontalAlignment(EHTA_Center);T->SetVerticalAlignment(EVRTA_TextCenter);
    T->SetWorldSize(Height);T->SetTextRenderColor(Color);T->SetText(FText::FromString(Text));
    T->SetCollisionEnabled(ECollisionEnabled::NoCollision);T->SetCastShadow(false);
    AddInstanceComponent(T);T->RegisterComponent();return T;
}

void AMotelStation::DrawStation()
{
    if(Built || Def.Kind==EMotelStation::None) return;
    Built=true;
    if(Def.Kind==EMotelStation::VenueDevice){DrawVenueDevice();return;}
    if(Def.Kind==EMotelStation::Expedition){DrawExpedition();return;}
    auto Block=[&](FVector P,FVector S,FColor C,bool Solid=false)
        {return Part(RootComponent,Cube,P,S,C,FRotator::ZeroRotator,Solid);};
    auto Mechanism=[&](FVector P,FVector S,FColor C)
        {return Part(Moving,Cube,P,S,C);};
    auto LightFace=[&](FVector Where,FColor Tint,float Intensity,float Reach)
    {
        StationGlow=NewObject<UPointLightComponent>(this);
        StationGlow->SetupAttachment(RootComponent);StationGlow->SetRelativeLocation(Where);
        StationGlow->SetIntensityUnits(ELightUnits::Candelas);
        StationGlow->SetAttenuationRadius(Reach);StationGlow->SetSourceRadius(12);
        StationGlow->SetLightColor(FLinearColor(Tint));StationGlow->SetCastShadows(false);StationGlow->SetIntensity(Intensity);
        AddInstanceComponent(StationGlow);StationGlow->RegisterComponent();
    };
    switch(Def.Kind)
    {
        case EMotelStation::Door:
            {
                if(Def.Item==TEXT("TrailGate")){
                    const FVector Feet=Def.TrailFootHeights;
                    const double Low=Feet.GetMin()-35.,High=Feet.GetMax()+156.;
                    Gate=Part(Moving,Cube,{0,0,(Low+High)*.5},{14,369,High-Low},Oak,FRotator::ZeroRotator,true);
                    Gate->SetVisibility(false);
                    for(int S:{-1,1}){
                        const double Base=S<0?Feet.X:Feet.Z;
                        Block({0,S*191.,Base+48.},{16.,17.,145.},Oak,true);
                        Block({0,S*191.,Base+107.},{17.,18.,9.},Gold);
                        for(double Z:{48.,91.}){
                            const FVector End(0.,S*191.,Base+Z),Mid(0,0,Feet.Y+Z-7.);
                            Part(Moving,Cylinder,(End+Mid)*.5,{4.,4.,(End-Mid).Size()},Chrome,FRotationMatrix::MakeFromZ(End-Mid).Rotator());
                        }
                        Mechanism({S*4.,0,Feet.Y+76.},{5,115,34},Ink);
                        auto* Tag=Write(FString::Printf(TEXT("TRAIL WORK  /  %d"),Def.Price),{S*7.,0,Feet.Y+76.},10,Gold);
                        Tag->AttachToComponent(Moving,FAttachmentTransformRules::KeepWorldTransform);
                        if(S<0)Tag->SetRelativeRotation({0,180,0});
                    }
                    break;
                }
                if(Def.Item==TEXT("CourtService") || Def.Item==TEXT("MarketDelivery") || Def.Item==TEXT("EventQueue")){DrawConcourseClosure();break;}
                if(Def.ApertureHalfWidth>0.f){DrawMallBarrier();break;}
                const bool Swing=Def.Item==TEXT("Swing"),Lattice=Def.Item==TEXT("Lattice"),Chain=Def.Item==TEXT("Chain");
                Gate=Part(Moving,Cube,{0,0,113},{17,204,226},Swing?Oak:Chrome,FRotator::ZeroRotator,true);
                if(Chain||Lattice)
                {
                    Gate->SetVisibility(false);
                    for(int Z:{9,63,158,217})Mechanism({0,0,double(Z)},{12,201,6},Lattice?Oak:Chrome);
                    for(int Y:{-97,-48,0,48,97})Mechanism({0,double(Y),113},{10,5,217},Lattice?Oak:Chrome);
                    for(int Y=-79;Y<=80;Y+=20)
                        for(int Row=0;Row<3;++Row)for(int Side:{-1,1})
                            Part(Moving,Cube,{0.,double(Y),43.+Row*65.},{2,2,Lattice?48.:61.},Lattice?Gold:Chrome,FRotator(0,0,Side*21.f));
                }
                else if(Swing)
                {
                    for(int Side:{-1,1})
                    {
                        Mechanism({Side*9.,0,167},{3,120,66},Ink);
                        Mechanism({Side*11.,0,167},{2,110,56},Mint);
                        for(int Y:{-26,26})Mechanism({Side*12.,double(Y),167},{2,3,55},Oak);
                        Mechanism({Side*12.,-75,95},{7,6,29},Gold);
                        Mechanism({Side*10.,0,20},{3,190,30},Chrome);
                    }
                }
                else for(int n=0;n<13;++n)
                    Mechanism({0,0,11.+n*17},{21,202,3},n%4==0?Oak:Ink);
            }
            for(int s:{-1,1})
            {
                Mechanism({s*11.,0,113},{3,96,29},Ink);
                auto* Price=Write(FString::Printf(TEXT("%d  PTS"),Def.Price),{s*14.,0,113},13,Gold);
                Price->AttachToComponent(Moving,FAttachmentTransformRules::KeepRelativeTransform);
                Price->SetRelativeRotation(FRotator(0,s<0?180:0,0));
            }
            Block({0,0,240},{47,222,28},Ink);
            for(int s:{-1,1}) Block({0,s*105.,116},{26,5,232},Chrome);
            break;
        case EMotelStation::Power:
            Block({0,0,98},{53,91,191},Ink,true);
            Block({28,0,107},{5,82,160},Chrome);
            Block({31,0,133},{4,52,76},Red);
            // A battery-backed service light keeps a relocated breaker legible
            // even when it lands in an unpowered storage room.
            Block({35,0,197},{21,74,6},Ink);Block({38,0,193},{12,60,2},Bone);
            LightFace({72,0,185},FColor(255,209,150),19.f,214.f);
            Write(TEXT("MAIN BREAKER"),{33,0,175},12,Bone);
            Write(TEXT("480 V"),{34,0,66},12,Ink);
            Moving->SetRelativeLocation({38,0,119});
            Part(Moving,Cylinder,{0,0,0},{16,16,45},Gold,FRotator(0,0,90));
            for(int s:{-1,1}) Mechanism({6,s*15.,14},{7,5,34},Ink);
            Mechanism({8,0,31},{10,42,9},Red);
            Display=Write(TEXT("OFFLINE"),{33,0,41},10,Gold);
            break;
        case EMotelStation::Wall:
            Block({0,0,111},{8,155,90},Oak,true);Block({5,0,111},{4,147,83},FColor(67,79,74));
            for(int Side:{-1,1})Block({12.,Side*27.,152},{18,4,4},Chrome);
            Block({22,0,154},{10,67,5},Chrome);
            Block({22,0,151},{7,62,2},Bone);
            LightFace({54,0,145},FColor(255,224,169),32.f,206.f);
            Write(Def.Label,{9,0,140},15,Bone);
            BuildReward();SetRewardShape(MotelArsenal::Index(Def.Item));Prize->SetRelativeLocation({13,0,108});
            Write(FString::Printf(TEXT("%d PTS"),Def.Price),{9,0,79},9,Gold);
            break;
        case EMotelStation::Box:
        {
            const FColor Felt(30,63,61),Copper(113,72,43),DarkOak(82,54,36);
            Block({0,0,40},{90,174,76},DarkOak,true);
            for(int n=0;n<6;++n)
            {
                const double y=-70.+n*28;
                Block({46,y,41},{3,26.7,66},n%2?Oak:DarkOak);
                Block({-46,y,41},{3,26.7,66},n%3?Oak:DarkOak);
            }
            for(int z:{11,69}) Block({0,0,double(z)},{94,178,4},Ink);
            for(int s:{-1,1})
            {
                Block({0,s*78.,44},{97,6,74},Copper);
                Block({0,s*87.,76},{95,4,9},Gold);
                for(int z:{16,42,65}) Part(RootComponent,Cylinder,{50,s*78.,double(z)},{2.8,2.8,2},Gold,FRotator(90,0,0));
            }
            Block({0,0,79.7},{87,166,3},Felt);
            for(int s:{-1,1})
            {
                Block({s*41.,0,81.5},{4,162,4},Copper);
                Block({0,s*82.,81.5},{84,4,4},Copper);
            }
            Block({49,0,42},{4,111,46},Felt);
            Block({52,0,62},{2,108,2},Gold);
            Write(TEXT("MYSTERY BOX"),{52,0,47},14,Bone);
            Display=Write(TEXT("950 PTS"),{52,0,30},9,Gold);
            Moving->SetRelativeLocation({-45,0,82});
            Mechanism({45,0,0},{93,178,9},DarkOak);
            for(int n=0;n<5;++n)
                Mechanism({45,-68.+n*34,5},{83,32.7,2},n%2?Oak:DarkOak);
            Mechanism({45,0,-5},{81,158,3},Felt);
            for(int s:{-1,1})
            {
                Mechanism({45,s*80.,-6},{84,4,4},Gold);
                Mechanism({45,s*78.,6},{91,7,4},Copper);
                Mechanism({45.+s*39,0,-6},{3,157,4},Gold);
                Mechanism({90,s*51.,0},{6,9,12},Chrome);
                Part(Moving,Cylinder,{87,s*51.,8},{3,3,2},Gold);
                Part(RootComponent,Cylinder,{-43,s*57.,82},{9,9,20},Chrome,FRotator(0,0,90));
            }
            auto* Stamp=Write(TEXT("S U N D O W N"),{66,0,-8},11,Gold);
            Stamp->AttachToComponent(Moving,FAttachmentTransformRules::KeepRelativeTransform);
            Stamp->SetRelativeRotation(FRotator(-90,0,0));
            auto* Small=Write(TEXT("UNCLAIMED PROPERTY"),{52,0,-8},6,Bone);
            Small->AttachToComponent(Moving,FAttachmentTransformRules::KeepRelativeTransform);
            Small->SetRelativeRotation(FRotator(-90,0,0));
            LightFace({65,-17,149},FColor(129,222,205),3.f,235.f);
            BuildReward();Prize->SetVisibility(false,true);
            break;
        }
        case EMotelStation::Perk:
        {
            const FColor PaintColor=Def.Item==TEXT("Speed")?FColor(71,145,84):
                Def.Item==TEXT("Jug")?FColor(154,46,42):Def.Item==TEXT("DoubleTap")?FColor(174,113,41):FColor(60,139,157);
            Block({0,0,94},{80,95,184},PaintColor,true);
            Block({1,0,187},{88,101,11},Chrome);
            Block({43,0,147},{5,86,50},Bone);
            Write(Def.Label,{47,0,152},Def.Item==TEXT("Revive")?11:13,Ink);
            Write(TEXT("ICE COLD"),{47,0,132},7,Red);
            Block({44,-13,81},{8,45,48},Ink);
            Block({45,31,95},{8,12,24},Chrome);
            Block({49,31,100},{3,8,3},Ink);
            Block({50,-13,57},{13,51,5},Chrome);
            Moving->SetRelativeLocation({49,-13,64});
            Part(Moving,Cylinder,{0,0,0},{9,9,18},PaintColor);
            Part(Moving,Cylinder,{0,0,12},{4,4,7},Gold);
            Display=Write(TEXT(""),{47,0,32},10,Bone);
            LightFace({98,-18,164},FColor(241,200,144),4.f,176.f);
            break;
        }
        case EMotelStation::Pack:
            Block({0,0,77},PackCabinetSize(),Mint,true);
            Block({0,0,153},{119,181,9},Chrome);
            Block({48,0,184},{19,171,61},Ink);
            Write(TEXT("PACK-A-PUNCH"),{60,0,190},18,Bone);
            Write(TEXT("WEAPON SERVICE"),{60,0,169},8,Gold);
            Block({59,0,104},{5,127,62},Ink);
            for(int s:{-1,1})
            {
                Block({64,s*66.,106},{20,5,70},Gold);
                Part(RootComponent,Cylinder,{35,s*73.,162},{16,16,43},Gold);
            }
            Block({76,0,75},{37,131,7},Chrome);
            for(int side:{-1,1})
            {
                Part(RootComponent,Cylinder,{63,side*74.,132},{18,18,5},Gold,FRotator(90,0,0));
                Part(RootComponent,Cylinder,{66,side*74.,132},{14,14,2},Bone,FRotator(90,0,0));
                Part(RootComponent,Cube,{68,side*74.,133},{1.3,9,1.2},Ink,FRotator(0,0,side*30));
                for(int i=0;i<5;++i) Block({60,side*76.,50.+4*i},{3,12,1.2},Ink);
            }
            Moving->SetRelativeLocation({62,0,112});
            Mechanism({0,0,0},{4,119,52},Mint);
            for(int n=0;n<3;++n) Mechanism({3,0,12.-11*n},{3,108,3},Chrome);
            Display=Write(TEXT(""),{60,0,42},11,Bone);
            LightFace({128,-33,165},FColor(255,191,112),10.f,250.f);
            BuildReward();Prize->SetVisibility(false,true);
            break;
        default: break;
    }
}

