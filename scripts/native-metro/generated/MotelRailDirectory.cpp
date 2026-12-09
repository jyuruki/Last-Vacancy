#include "MotelRoom.h"
#include "MotelAtlas.h"
#include "MotelRailService.h"

void AMotelRoom::BuildRailDirectory(int I,FVector Base,double Width)
{
    using F=EFinish;
    const auto& Hall=Layout.Rooms[I];
    const bool Network=Hall.RailAxis>=0;
    TArray<const FMotelLayout::FRoom*> Stops;
    TArray<const FMotelLayout::FRoom*> First,Last;
    FBox2D Geography(ForceInit);
    int Left=MAX_int32,Right=MIN_int32;
    for(const auto& R:Layout.Rooms){
        if(Network)Geography+=FVector2D(R.Center);
        if(R.RailLevel<0 || R.Slot.Y!=0)continue;
        Stops.Add(&R);Left=FMath::Min(Left,R.Slot.X);Right=FMath::Max(Right,R.Slot.X);
        const int Row=Network?R.RailLine:R.RailLevel;
        if(Row>=First.Num()){First.SetNumZeroed(Row+1);Last.SetNumZeroed(Row+1);}
        if(!First[Row] || MotelRail::AlongCoordinate(R,R.Center-First[Row]->Center)<0.)First[Row]=&R;
        if(!Last[Row] || MotelRail::AlongCoordinate(R,R.Center-Last[Row]->Center)>0.)Last[Row]=&R;
    }
    if(Stops.IsEmpty())return;
    // Larger systems use the same readable line/terminus label sizes. Only stop spacing changes.
    const double BodyHeight=Network?FMath::Min(243.,Width*.45):FMath::Max(98.,(First.Num()-1)*36.+40.);
    const double Height=BodyHeight+86.,Bottom=49.,Top=Bottom+Height;
    const FVector Up=FVector::UpVector;
    Box(F::Petrol,Base+Up*26.,{Width,26.,52.},{},true);
    Box(F::Steel,Base+Up*(Bottom+Height*.5),{Width,24.,Height},{},true);
    Box(F::Coal,Base+FVector(0,-12.5,Bottom+Height*.5),{Width-8.,2.,Height-7.});
    Box(F::Petrol,Base+FVector(0,-14.,Top-21.),{Width-9.,2.,32.});
    Box(F::Steel,Base+FVector(0,-17.,Top+2.),{Width+2.,20.,6.});
    Box(F::Bulb,Base+FVector(0,-23.,Top-2.),{Width-10.,5.,3.});
    if(Network){
        for(int S:{-1,1}){
            const auto Arm=Base+FVector(S*Width*.30,-22.,Top+6.);
            Pipe(F::Steel,Arm,Arm+FVector(0,-81.,0),6.);
            Box(F::Steel,Arm+FVector(0,-81.,0),{Width*.29,21,9});
            Box(F::Bulb,Arm+FVector(0,-81.,-5.),{Width*.28,17,3});
            Lamp(Arm+FVector(0,-146.,-86.),{243,242,230},48.f,720.f);
        }
    }
    const auto At=[&](FVector2D P,double Depth){return Base+FVector(-P.X,-15.-Depth,P.Y);};
    const auto Label=[&](FString Words,double X,double Z,float Size,FColor Ink){
        Lettering(*Words,At({X,Z},7.),-90.,Size,Ink);
    };
    const FColor Ink(229,235,227),White(248,241,213),Signal(255,115,73);
    Label(TEXT("TERMINAL ZERO   /   RAIL NETWORK"),-Width*.16,Top-21.,17.,White);
    Label(TEXT("PASSENGER GUIDE"),Width*.32,Top-21.,10.,White);
    const double XMin=-Width*.19,XMax=Width*.434,Highest=Top-62.,Lowest=Bottom+49.;
    auto Position=[&](const FMotelLayout::FRoom& R){
        if(Network){
            const FVector2D Span=Geography.GetSize(),Offset=FVector2D(R.Center)-Geography.Min;
            const double U=Offset.X/FMath::Max(1.,Span.X),V=Offset.Y/FMath::Max(1.,Span.Y);
            return FVector2D(FMath::Lerp(XMin,XMax,U),FMath::Lerp(Lowest+9.,Highest-9.,V)+2.*R.RailLevel);
        }
        return FVector2D(FMath::Lerp(XMin,XMax,double(R.Slot.X-Left)/FMath::Max(1,Right-Left)),
            FMath::Lerp(Highest,Lowest,double(R.RailLevel)/FMath::Max(1,First.Num()-1)));
    };
    // One flat print mesh shared by all the marks. Lines, transfer strokes and the location pin
    // have separate ink layers, so close transfer connections don't blot out station dots.
    struct FInkLayer {TArray<FVector> Vertices;TArray<int32> Triangles;TArray<FVector> Normals;};
    enum { LinkInk=5, PaperInk, DarkInk, RedInk, NumInks };
    FInkLayer PrintLayers[NumInks];
    auto Triangle=[&](int Color,FVector2D A,FVector2D B,FVector2D C,double Depth){
        auto& L=PrintLayers[Color];const int K=L.Vertices.Num();
        L.Vertices.Append({At(A,Depth),At(B,Depth),At(C,Depth)});
        L.Triangles.Append({K,K+1,K+2,K,K+2,K+1});L.Normals.Append({-FVector::RightVector,-FVector::RightVector,-FVector::RightVector});
    };
    auto Stroke=[&](int Color,FVector2D A,FVector2D B,double Radius,double Depth){
        const auto V=(B-A).GetSafeNormal();const FVector2D W(-V.Y*Radius,V.X*Radius);
        Triangle(Color,A-W,A+W,B+W,Depth);Triangle(Color,A-W,B+W,B-W,Depth);
    };
    auto Dot=[&](int Color,FVector2D Center,double Radius,double Depth){
        for(int K=0;K<16;++K){
            const double A=K*PI/8.,B=(K+1)*PI/8.;
            Triangle(Color,Center,Center+Radius*FVector2D(FMath::Cos(A),FMath::Sin(A)),
                Center+Radius*FVector2D(FMath::Cos(B),FMath::Sin(B)),Depth);
        }
    };
    TSet<int> TransferZones;
    if(Hall.MetroTheme>=0){
        // A shopping hall belongs to its own station. The transfer mark joins
        // the actual platform dots only at stations served by two lines.
        for(int I0=0;I0<Stops.Num();++I0)for(int J=I0+1;J<Stops.Num();++J){
            const auto& A=*Stops[I0];const auto& B=*Stops[J];
            if(A.MallZone!=B.MallZone || A.RailLine==B.RailLine)continue;
            TransferZones.Add(A.MallZone);
            Stroke(LinkInk,Position(A),Position(B),2.1,1.);
            Stroke(PaperInk,Position(A),Position(B),.73,1.2);
        }
    }else for(const auto& E:Layout.Passages){
        const auto& A=Layout.Rooms[E.A];const auto& B=Layout.Rooms[E.B];
        if(Network && A.Slot.Y && B.Slot.Y){
            Stroke(LinkInk,Position(A),Position(B),.70,.9);continue;
        }
        if(A.RailLevel==B.RailLevel)continue;
        const auto Start=Position(A),End=Position(B);
        Stroke(LinkInk,Start,End,2.1,1.);Stroke(PaperInk,Start,End,.73,1.2);
        TransferZones.Add(A.MallZone);TransferZones.Add(B.MallZone);
    }
    for(int Level=0;Level<First.Num();++Level){
        if(!First[Level] || !Last[Level])continue;
        const auto& Begin=*First[Level];const auto& End=*Last[Level];
        const auto A=Position(Begin),B=Position(End);
        Stroke(Begin.RailLine,A,B,3.2,2.);
        const double LegendX=-Width*.345;
        const double LegendY=Network?FMath::Lerp(Highest,Lowest,double(Level)/FMath::Max(1,First.Num()-1)):A.Y;
        Label(FString::Printf(TEXT("B%d   %s"),Begin.RailLevel+1,*FString(MotelRail::Name(Begin.RailLine)).ToUpper()),LegendX,LegendY+6.,14.,Ink);
        Label(MotelAtlas::StationName(Begin)+TEXT(" / ")+MotelAtlas::StationName(End),LegendX,LegendY-8.,8.8f,Ink);
    }
    for(const auto* Stop:Stops){
        const auto P=Position(*Stop);const bool Transfer=TransferZones.Contains(Stop->MallZone);
        Dot(Transfer?DarkInk:Stop->RailLine,P,Transfer?6.4:4.6,2.4);
        Dot(PaperInk,P,Transfer?4.1:2.5,2.7);
    }
    const auto* HerePlatform=Stops.FindByPredicate([&](const auto* Stop){return Stop->MallZone==Hall.MallZone && Stop->RailLine==Hall.RailLine;});
    const auto Here=Hall.MetroTheme>=0 && HerePlatform?Position(**HerePlatform):Position(Hall);
    Dot(RedInk,Here,8.2,3.1);Dot(PaperInk,Here,5.2,3.5);Dot(RedInk,Here,2.7,3.7);
    const double Footer=Bottom+17.;
    Dot(RedInk,{-Width*.445,Footer},6.6,3.1);Dot(PaperInk,{-Width*.445,Footer},3.8,3.4);
    Label(FString::Printf(TEXT("YOU ARE HERE    %c%02d   %s"),MotelRail::Code(Hall.RailLine),MotelRail::StopNumber(Hall),
            *MotelAtlas::StationName(Hall).ToUpper()),-Width*.20,Footer,13.,Signal);
    const FVector2D Key(Width*.235,Footer);Dot(DarkInk,Key,5.4,3.);Dot(PaperInk,Key,3.2,3.2);
    Label(TEXT("WALKING TRANSFER"),Width*.355,Footer,10.,Ink);
    auto* Print=NewObject<UProceduralMeshComponent>(this);
    Print->SetupAttachment(RootComponent);Print->SetRelativeLocation(BuildingAt);
    Print->SetMobility(EComponentMobility::Static);Print->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Print->SetCanEverAffectNavigation(false);Print->SetCastShadow(false);
    for(int K=0;K<NumInks;++K){
        const auto& L=PrintLayers[K];if(L.Vertices.IsEmpty())continue;
        Print->CreateMeshSection_LinearColor(K,L.Vertices,L.Triangles,L.Normals,{},{},{},false);
        if(auto* M=UMaterialInstanceDynamic::Create(Network?Luminous.Get():Surface,this)){
            const auto Color=K<LinkInk?MotelRail::Color(K):K==LinkInk?FColor(157,172,167):K==PaperInk?FColor(28,34,34):K==RedInk?Signal:Ink;
            M->SetVectorParameterValue(TEXT("Color"),FLinearColor(Color));
            if(Network)M->SetTextureParameterValue(TEXT("Texture"),WhiteTexture);
            Print->SetMaterial(K,M);
        }
    }
    AddInstanceComponent(Print);Print->RegisterComponent();
}

