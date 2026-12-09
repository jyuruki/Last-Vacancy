#include "MotelPlatformUnderpass.h"
#include "MotelRoom.h"
#include "MotelAtlas.h"

void AMotelRoom::BuildPlatformUnderpass(int Index)
{
    using namespace MotelUnderpass;
    using F=EFinish;
    const auto& R=Layout.Rooms[Index];
    const auto A=MotelRail::Along(R),B=MotelRail::Across(R),Up=FVector::UpVector;
    const auto Yaw=A.Rotation();
    const F Finishes[]={F::Teal,F::Rust,F::Maroon,F::BlueGlass,F::Brass};
    const auto Stripe=Finishes[R.RailLine%5];
    const auto At=[&](double X,double Y,double Z){return A*X+B*Y+Up*Z;};
    const auto Part=[&](F Mat,double X,double Y,double Z,double W,double D,double H,bool Solid=false){
        Box(Mat,At(X,Y,Z),{W,D,H},Yaw,Solid);
    };
    constexpr double Ceiling=-151.;
    const double Height=Depth+Ceiling,Length=GalleryEnd-Bottom;
    const double Left=WellCenter(R,-1),Right=WellCenter(R,1);
    const double Low=Left-WellHalf,High=Right+WellHalf;
    const double Mid=(Low+High)*.5;
    const FColor Ivory(243,235,208),Gold(250,195,101);
    Part(F::TileAlt,GalleryAxis,Mid,-Depth-10.,Length+8.,High-Low+10.,20.,true);
    Part(F::Plaster,GalleryAxis,Mid,Ceiling+8.,Length+15.,High-Low+16.,16.,true);
    Part(F::Tile,GalleryEnd+9.,Mid,Ceiling-Height*.5,18.,High-Low+20.,Height,true);
    // The front wall is open at both flights. Its centre backs onto the rail bed.
    Part(F::Tile,Bottom-9.,Mid,Ceiling-Height*.5,18.,Right-Left-2.*WellHalf,Height,true);
    Part(Stripe,Bottom+2.,Mid,-Depth+128.,4.,Right-Left-2.*WellHalf,21.);
    Part(Stripe,GalleryEnd-2.,Mid,-Depth+128.,4.,High-Low,21.);
    const double WellLength=Bottom-Top,WellMid=(Top+Bottom)*.5;
    for(int S:{-1,1}){
        const double Y=WellCenter(R,S);
        const auto Foot=At(Bottom,Y,-Depth),Lip=At(Top,Y,0.);
        const auto Rise=Lip-Foot;
        Box(F::Coal,(Lip+Foot)*.5-Up*(12.*Rise.Size()/Rise.Size2D()),{Rise.Size()+3.,2*WellHalf,24.},Rise.Rotation(),true);
        BuildRailFlight(Foot,Lip,B,WellHalf);
        for(int Hand:{-1,1}){
            const double Side=Y+Hand*WellHalf;
            Part(F::Tile,WellMid,Side,-Depth*.5,WellLength+2.,12.,Depth,true);
            Part(Stripe,WellMid,Side,29.,WellLength+5.,13.,58.,true);
            Part(F::Steel,WellMid,Side,80.,WellLength+5.,14.,40.,true);
            for(double X=Top+14.;X<Bottom;X+=121.)
                Part(F::Steel,X,Side,59.,6.,8.,52.);
            Part(F::Steel,WellMid,Side,102.,WellLength+5.,15.,6.);
        }
        Part(Stripe,Bottom,Y,29.,12.,WellHalf*2.+8.,58.,true);
        Part(F::Steel,Bottom,Y,80.,12.,WellHalf*2.+8.,40.,true);
        Part(F::Steel,Bottom,Y,102.,15.,WellHalf*2.+12.,6.);
        // Return the platform edge down to the gallery soffit above the passage mouth.
        Part(F::Tile,Bottom+7.,Y,Ceiling*.5,14.,WellHalf*2.,-Ceiling,true);
        Part(F::Petrol,Bottom-2.,Y,Ceiling+8.,5.,WellHalf*2.,16.);
        const double End=Y+S*WellHalf;
        Part(F::Tile,GalleryAxis,End+S*8.,Ceiling-Height*.5,Length+8.,16.,Height,true);
        const int Own=MotelRail::PlatformNumber(R,S<0),Other=MotelRail::PlatformNumber(R,S>0);
        const auto Sign=At(Top-38.,Y,272.);
        Box(F::Petrol,Sign,{13.,365.,77.},Yaw);
        Box(Stripe,Sign-Up*36.,{16.,367.,7.},Yaw);
        const auto Paint=[&](FString Upper,FString Lower,FVector Face){
            const auto Center=Sign+Face*8.;
            Lettering(*Upper,Center+Up*12.,Face.Rotation().Yaw,21.,Ivory);
            Lettering(*Lower,Center-Up*17.,Face.Rotation().Yaw,13.,Gold);
        };
        const auto* AcrossTerminus=MotelRail::Terminus(Layout,R,-S);
        const auto* ThisTerminus=MotelRail::Terminus(Layout,R,S);
        const auto Destination=[](const auto* End){return TEXT("FOR ")+MotelAtlas::StationName(*End).ToUpper();};
        Paint(FString::Printf(TEXT("DOWN   /   PLATFORM  %d"),Other),
              AcrossTerminus?Destination(AcrossTerminus):FString(TEXT("TERMINAL   /   TURNBACK")),-A);
        Paint(FString::Printf(TEXT("PLATFORM  %d"),Own),ThisTerminus?Destination(ThisTerminus):FString(TEXT("TERMINAL   /   TURNBACK")),A);
        for(int Hand:{-1,1}){
            const auto Offset=B*(Hand*145.);
            Pipe(F::Steel,Sign+Offset+Up*39.,At(Top-38.,Y,R.Height)+Offset,5.);
        }
        const auto Arrow=At(GalleryEnd-12.,Y,-Depth+192.);
        Box(F::Petrol,Arrow,{10.,374.,73.},Yaw);
        const FString AcrossLabel=FString::Printf(TEXT("PLATFORM  %d"),Other);
        const FString Turn=S>0?TEXT("<    ")+AcrossLabel:AcrossLabel+TEXT("    >");
        Lettering(*Turn,Arrow-A*7.+Up*11.,(-A).Rotation().Yaw,21.,Ivory);
        Lettering(S<0?TEXT("CONCOURSE    /    EXIT"):TEXT("ISLAND PLATFORM"),Arrow-A*7.-Up*17.,(-A).Rotation().Yaw,13.,Gold);
        const auto Landing=At(Top-96.,Y,1.);
        for(int Hand:{-1,1})for(int J=-2;J<=2;++J)
            Box(F::Brass,Landing+B*(Hand*112.+J*16.),{36.,5.,1.5},Yaw);
        Lamp(At(WellMid,Y,-20.),{232,235,215},160,710);
    }
    const double Gap=Right-Left;
    const auto Plaque=At(Bottom+6.,Mid,-Depth+190.);
    Box(F::Petrol,Plaque,{12.,FMath::Min(535.,Gap-2.*WellHalf-32.),87.},Yaw);
    Lettering(*MotelAtlas::StationName(R).ToUpper(),Plaque+A*8.+Up*13.,A.Rotation().Yaw,24.,Ivory);
    Lettering(TEXT("PLATFORM TRANSFER"),Plaque+A*8.-Up*20.,A.Rotation().Yaw,13.,Gold);
    for(int K=-2;K<=2;++K){
        const double Y=Mid+K*(High-Low)*.19;
        Part(F::Steel,GalleryAxis,Y,Ceiling-5.,Length*.55,28.,10.);
        Part(F::Moon,GalleryAxis,Y,Ceiling-12.,Length*.52,17.,4.);
        if(K%2==0)Lamp(At(GalleryAxis,Y,Ceiling-45.),{239,234,214},125,760);
    }
}

bool AMotelRoom::VerifyPlatformUnderpass(int Index) const
{
    using namespace MotelUnderpass;
    const auto& R=Layout.Rooms[Index];const auto& Plan=Interiors[Index];
    if(R.MetroTheme<0 || R.RailForm!=MotelRail::Island || Plan.Stairs.Num()!=2)return false;
    const FVector Up=FVector::UpVector;
    const auto Track=MotelRail::Point(R,GalleryAxis,MotelRail::ScheduledTrack(R),-Depth);
    const FCollisionObjectQueryParams Static(ECC_WorldStatic);
    const FCollisionShape Capsule=FCollisionShape::MakeCapsule(31.f,84.f);
    const auto Footing=[&](FVector Point){
        FHitResult Hit;
        return GetWorld()->LineTraceSingleByObjectType(Hit,Point+Up*30.,Point-Up*22.,Static) &&
            FMath::Abs(Hit.ImpactPoint.Z-Point.Z)<15.;
    };
    const auto Clear=[&](FVector From,FVector To){
        FHitResult Hit;
        return !GetWorld()->SweepSingleByObjectType(Hit,From+Up*104.,To+Up*104.,FQuat::Identity,Static,Capsule);
    };
    if(!Footing(Track) || Layout.At(Track+Up*88.)!=Index)return false;
    TArray<FVector> Walk;
    const auto& Left=Plan.Stairs[0];const auto& Right=Plan.Stairs[1];
    for(int Side:{-1,1}){
        const auto& S=Side<0?Left:Right;
        const auto Entry=S.UpperAccess();
        const auto Landing=MotelRail::Point(R,GalleryAxis,WellCenter(R,Side),-Depth);
        if(!Footing(Entry) || !Footing((S.Foot+S.Top)*.5) || !Footing(Landing) ||
           !Clear(S.Top,S.Foot) || !Clear(S.Foot,Landing) || !Clear(Landing,Track))return false;
        const auto& Other=Side<0?Right:Left;
        if(!Plan.Route(Entry+Up*88.,Other.UpperAccess()+Up*88.,Walk) ||
           !Walk.ContainsByPredicate([&](FVector P){return P.Z<Track.Z+9.;}))return false;
    }
    UE_LOG(LogTemp,Display,TEXT("METRO_UNDERPASS station=%d gallery_depth_cm=%.0f stair_flights=2 escalators=4 capsule_clear=1 pursuit_routes=2"),R.MallZone,Depth);
    return true;
}

