#include "MotelRoom.h"
#include "MotelRailService.h"

void AMotelRoom::BuildTransferCourt(double West,double East)
{
    using F=EFinish;
    const FVector Up=FVector::UpVector;
    double Bottom=0.;for(const auto& R:Layout.Rooms)Bottom=FMath::Min(Bottom,R.Center.Z);
    const double Length=East-West,North=3350.,South=1590.,Width=North-South;
    const double X=(East+West)*.5,Y=(North+South)*.5,Trench=Bottom-246.,Crown=816.;
    // One concrete station box encloses every balcony. The ends open directly into the galleries.
    Box(F::TileAlt,{X,Y,Trench-22.},{Length+16.,Width,44},{},true);
    for(int S:{-1,1}){
        const double WallY=S>0?North:South;
        Box(F::Tile,{X,WallY,(Trench+Crown)*.5},{Length+12.,24,Crown-Trench+58.},{},true);
        Box(F::Petrol,{X,WallY-14.*S,Trench+43.},{Length,8,86});
        const int Modules=FMath::Max(3,FMath::RoundToInt(Length/390.));
        for(int K=0;K<=Modules;++K){
            const double BayX=FMath::Lerp(West+17.,East-17.,double(K)/Modules);
            Box(F::Cream,{BayX,WallY-S*19.,(Trench+Crown-113.)*.5},{40,19,Crown-113.-Trench});
            Box(F::Steel,{BayX,WallY-S*33.,(Bottom+Trench)*.5},{45,28,Bottom-Trench});
        }
    }
    // Tile beam ends close the dead spaces above the shop ceilings. The occupied balcony mouths stay open.
    for(const auto& R:Layout.Rooms)if(R.Slot.Y==1 && (R.Slot.X==0 || R.Slot.X==1)){
        const double EdgeX=R.Slot.X==0?West:East;
        const double Dir=R.Slot.X==0?1.:-1.;
        double Next=920.;
        if(R.RailLevel>0)for(const auto& Other:Layout.Rooms)if(Other.RailLevel==R.RailLevel-1){Next=Other.Center.Z;break;}
        const double Top=R.Center.Z+R.Height,Height=Next-Top;
        if(Height>0.)Box(F::TileAlt,{EdgeX-Dir*3.,Y,Top+Height*.5},{30.,Width,Height+2.},{},true);
        Box(F::Petrol,{EdgeX+Dir*11.,Y,R.Center.Z-19.},{35.,Width+10,30});
        if(R.Slot.X!=0)continue;
        for(double WallY:{North,South}){
            const double In=WallY==North?-1.:1.;
            Box(F::Steel,{X,WallY+In*17.,R.Center.Z+12.},{Length+2.,13,20});
            for(int K=-1;K<=1;++K)Box(F::Brass,{X,WallY+In*25.,R.Center.Z+8.+K*14.},{Length,5,3});
        }
        // Each floor has a two-storey-scale band and a readable exit identifier across the void.
        const auto Code=FString::Printf(TEXT("B%d"),R.RailLevel+1);
        const auto Line=FString(MotelRail::Name(R.RailLine)).ToUpper()+TEXT("   LINE");
        const auto Sign=FVector(West+Length*.21,South+24.,R.Center.Z+282.);
        Box(F::Petrol,Sign,{384,13,155});
        Lettering(*Code,Sign+FVector(-77.,8.,0),90.,93.,{241,225,190});
        Lettering(*Line,Sign+FVector(63.,9.,13.),90.,19.,MotelRail::Color(R.RailLine));
        Lamp({X,South+120.,R.Center.Z+308.},{211,230,219},230,1850);
        if(R.RailLevel%2==0){
            const FVector Art(X,North-34.,R.Center.Z+266.);
            FerryPrint(TEXT("/Game/Motel/Atlas/T_KasumiRail"),Art,{0,-1,0},724.,449.,true,1.0f);
            Lamp(Art+FVector(0,-220.,145.),{255,225,184},185,1010);
        }
    }
    for(double Edge:{West,East})Box(F::Tile,{Edge,Y,(Bottom+Trench)*.5},{24,Width,Bottom-Trench+1.},{},true);
    // The crown follows the steel barrel ribs on the uppermost floor only. Narrow opal lights form its spine.
    auto ArchHeight=[&](double T){return 555.+(Crown-555.)*FMath::Sin(T*PI);};
    for(int K=0;K<12;++K){
        const double A=double(K)/12.,B=double(K+1)/12.;
        const FVector P(X,FMath::Lerp(South,North,A),ArchHeight(A));
        const FVector Q(X,FMath::Lerp(South,North,B),ArchHeight(B));const FVector D=Q-P;
        const auto Rot=FRotationMatrix::MakeFromXY(FVector::ForwardVector,D).Rotator();
        Box(F::Plaster,(P+Q)*.5+Up*14.,{Length+26.,D.Size()+4.,28.},Rot,true);
        if(K==5 || K==6)Box(F::Moon,(P+Q)*.5-Up*4.,{Length-58.,D.Size()*.78,5.},Rot);
        for(int Bay=0;Bay<6;++Bay){
            const auto Shift=FVector(FMath::Lerp(West+18.,East-18.,Bay/5.)-X,0,-13.);
            Box(F::Steel,(P+Q)*.5+Shift,{27.,D.Size()+5.,31.},Rot);
            if(K==1 || K==10)Box(F::Bulb,(P+Q)*.5+Shift-Up*18.,{39.,D.Size()*.60,4.},Rot);
        }
    }
    Lamp({X,Y,621.},{228,235,230},371.f,1920.f);
    // A double-sided concourse clock hangs above the scissor flights. Its hands share an axle.
    const FVector Dial(X,Y,472.);
    for(int S:{-1,1}){
        Pipe(F::Coal,Dial+FVector(0,59.*S,99.),{X,Y+59.*S,Crown-12.},6.);
        Pipe(F::Brass,Dial+FVector(0,56.*S,94.),Dial+FVector(0,56.*S,126.),10.);
    }
    Shape(Round,F::Coal,Dial,{233,233,26},FRotator(90,0,0));
    for(int S:{-1,1}){
        const auto Face=Dial+FVector(S*14.,0,0);
        Shape(Round,F::Brass,Face,{227,227,6},FRotator(90,0,0));
        Shape(Round,F::Cream,Face+FVector(4.*S,0,0),{212,212,5},FRotator(90,0,0));
        for(int Mark=0;Mark<60;++Mark){
            const double Angle=Mark*PI/30.;const auto R=FVector(0,S*FMath::Sin(Angle),FMath::Cos(Angle));
            Pipe(F::Coal,Face+FVector(8.*S,0,0)+R*(Mark%5?91.:79.),Face+FVector(8.*S,0,0)+R*97.,Mark%5?2.1:6.);
        }
        const auto Hub=Face+FVector(11.*S,0,0);
        Pipe(F::Coal,Hub,Hub+FVector(0,-S*42.,37.),8.);
        Pipe(F::Coal,Hub,Hub+FVector(0,S*67.,54.),6.);
        Shape(Ball,F::Rust,Hub,{11,14,14});
    }
}

