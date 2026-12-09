#include "MotelStationMarket.h"
#include "MotelAtlas.h"
#include "MotelRailService.h"
#include "MotelRoom.h"

namespace MotelMarket
{
const TCHAR* PublicName(const FMotelLayout::FRoom& R)
{
    switch(R.RailDistrict){
    case 0:return R.District==8?TEXT("Clock Court"):R.District==17?TEXT("Lantern Arcade"):R.District==13?TEXT("Festival Hall"):TEXT("Silver Bell Square");
    case 2:return TEXT("Stone Garden");
    case 3:return TEXT("Printmakers Walk");
    case 4:return TEXT("Terminal Lobby");
    default:return Title(R.District);
    }
}

void PlanDistrict(const FMotelLayout::FRoom& R,FMotelInterior& P,TArray<FVector>& Anchors)
{
    PlanRetail(R,P,Anchors);
    const double X=R.Half.X,Y=R.Half.Y;
    const double Hand=(R.DistrictSeed&1)?1.:-1.;
    auto Place=[&](EMarketFixture Model,double DX,double DY,double Width,double Depth){
        P.Fixtures.Add({R.Center+FVector(DX,DY,0),FVector2D(Width,Depth)*.5,uint8(Model)});
    };
    // Landmarks occupy pockets on the public cross-street. All four mouths and the
    // rings around the tenancies stay connected even on the narrow gallery lots.
    if(R.RailDistrict==0){
        const auto Meeting=R.District==8?ClockTower:R.District==17 || R.District==13?Lanterns:Bell;
        Place(Meeting,Hand*X*.36,0,176,144);
        Place(NetworkBoard,-Hand*X*.42,80,FMath::Min(490.,X*.42),28);
    }else if(R.RailDistrict==2){
        Place(RockGarden,Hand*X*.42,0,FMath::Min(314.,X*.28),142.);
    }else if(R.RailDistrict==3){
        Place(Display,0,Hand*Y*.45,132.,36.);
    }else if(R.RailDistrict==4){
        Place(TicketMachines,X*.40,-58.,184.,62.);
        Place(Lockers,-X*.48,68.,188.,58.);
    }
    P.ViewFloor=R.Center+FVector(Hand*100.,-Y*.72,0);
    P.ViewTarget=R.Center+FVector(-X*.18,0,151.);
}
}

void AMotelRoom::BuildPublicDistrict(int I)
{
    using namespace MotelMarket;
    using F=EFinish;
    const auto& R=Layout.Rooms[I];const auto Up=FVector::UpVector;
    const auto Ink=FColor(241,232,201);
    const double Ceiling=R.Height;
    FRandomStream Dye(R.DistrictSeed);
    BuildRailRetail(I);
    if(R.RailDistrict==4){
        const double Z=FMath::Min(Ceiling-106.,248.);
        const FVector Base(-381.,0.,Z);
        Indoor(TEXT("Transit"),TEXT("ConcourseClock"),Base,-90.,{24.,72.,103.},0.,1.f);
        Pipe(F::Steel,Base+Up*100.,Base+Up*(Ceiling-Z),4.);
    }
    // The tactile path crosses leases and follows the same clear aisles used by pedestrians.
    // At a junction its dotted tile leads into the next street or the real escalator landing.
    const FVector Junction=R.Center;
    auto GuideStrip=[&](FVector Mouth,FVector Approach){
        TArray<FVector> Path;
        if(!Interiors[I].Route(Junction+Up*87.,Approach+Up*87.,Path))return;
        Path.Add(Mouth);
        FVector From=Junction;
        for(const auto& To:Path){
            const auto Leg=To-From;
            const auto Course=Leg.GetSafeNormal2D(),Shoulder=Up.Cross(Course);
            if(Leg.Size2D()>3.){
                const auto Mid=(From+To)*.5-R.Center;
                if(Leg.Size2D()>145.)
                    for(int J=-1;J<=1;++J)
                        Indoor(TEXT("Transit"),TEXT("PlatformGuideTile"),FVector(Mid.X,Mid.Y,-1.)+Course*(J*30.),
                            Course.Rotation().Yaw+90.,{30.,30.,4.},0.,1.f);
                for(int Rib=-1;Rib<=1;++Rib)Box(F::Brass,FVector(Mid.X,Mid.Y,1.2)+Shoulder*(Rib*6.),{Leg.Size2D()+.8,3.2,1.4},Course.Rotation());
            }
            From=To;
        }
    };
    if(FMotelCity::ExitGallery(Layout,I)){
        const FMotelCityExit Exit{I,Layout.WallPoint(I,0,0)};
        GuideStrip(Exit.Wall,Exit.Door());
    }
    for(const auto& E:Layout.Passages){
        if(E.A!=I && E.B!=I)continue;
        const bool Ahead=E.A==I;
        const auto Mouth=Ahead?E.MouthA:E.MouthB;
        const auto Out=FMotelLayout::Normal(Ahead?E.SideA:E.SideA^1);
        const auto& Dest=Layout.Rooms[Ahead?E.B:E.A];
        GuideStrip(Mouth,Mouth-Out*96.);
        if(R.MetroTheme<0 && (Dest.Slot.Y==0 || (R.RailDistrict==0 && Dest.RailDistrict!=0))){
            const auto Anchor=Mouth-R.Center-Out*(Dest.Slot.Y?205.:180.);
            const auto Side=Up.Cross(Out);
            const auto Sign=Anchor+Up*302.;
            const FString Words=Dest.Slot.Y?FString(MotelMarket::PublicName(Dest)).ToUpper():FString::Printf(TEXT("PLATFORMS   /   %s"),*FString(MotelRail::Name(Dest.RailLine)).ToUpper());
            Box(F::Petrol,Sign,{14,320,52},Out.Rotation());
            Box(F::Brass,Sign-Up*25.,{16,320,4},Out.Rotation());
            Lettering(*Words,Sign-Out*9.,(-Out).Rotation().Yaw,18.,Ink);
            for(int Hand:{-1,1})Pipe(F::Steel,Sign+Side*(Hand*122.)+Up*26.,Anchor+Side*(Hand*122.)+Up*(Ceiling+4.),4.);
        }
    }
    for(int X=-2;X<=2;++X)for(int Y=-2;Y<=2;++Y)
        Shape(Round,F::Brass,{X*6.,Y*6.,2.15},{3.6,3.6,1.75});
    if(R.RailDistrict==0){
        // Radiating bronze inlay makes a rendezvous point visible even across the concourse.
        for(int K=0;K<20;++K){
            const auto Ray=FVector::ForwardVector.RotateAngleAxis(K*18.,Up);
            Box(F::Brass,Ray*266.+Up*1.15,{177.,4.,1.2},Ray.Rotation());
        }
    }else if(R.RailDistrict==4){
        const double Z=FMath::Min(Ceiling-74.,340.);
        Box(F::Coal,{0,0,Z},{425,25,113});
        for(int S:{-1,1}){
            Pipe(F::Steel,{S*173.,0,Z+56.},{S*173.,0,Ceiling},5.);
            const TCHAR* Names[]={TEXT("DEPARTURES"),TEXT("TRAIN INFORMATION")};
            Lettering(Names[S>0],{0,S*14.,Z+27.},S*90.,21.,{236,190,99});
            const auto Line=FString::Printf(TEXT("%s LINE    /    B%d"),*FString(MotelRail::Name(R.RailLine)).ToUpper(),R.RailLevel+1);
            Lettering(*Line,{0,S*14.,Z-18.},S*90.,19.,Ink);
        }
    }
    for(const auto& Item:Interiors[I].Fixtures){
        const auto C=Item.Center-R.Center;
        const double W=Item.Half.X*2.,D=Item.Half.Y*2.;
        const auto Model=EMarketFixture(Item.Model);
        if(Model==Bell){
            Box(F::Plaster,C+Up*12.,{W,D,24.},{},true);
            Box(F::Brass,C+Up*22.,{W+2.,D+2.,4.});
            for(int S:{-1,1})Box(F::Steel,C+FVector(S*W*.45,0,126.),{15.,D*.47,228.},{},true);
            Box(F::Oak,C+Up*243.,{W+5.,D*.50,20.});
            Pipe(F::Coal,C+Up*232.,C+Up*195.,9.);
            Shape(Ball,F::Steel,C+Up*145.,{114,114,126.});
            Shape(Round,F::Steel,C+Up*122.,{120,120,63.});
            for(int N=0;N<4;++N)Shape(Round,F::Steel,C+Up*(93.-N*3.8),{121.+N*4.,121.+N*4.,6.});
            Shape(Ball,F::Brass,C+Up*77.,{22,22,27});
            Box(F::Petrol,C+FVector(0,-D*.5-1.,17.),{W*.80,4,23});
            Lettering(TEXT("SILVER BELL"),C+FVector(0,-D*.5-4.,17.),-90,13,Ink);
            // A suspended timber canopy and brass lighting ring mark the meeting point across the hall.
            for(int K=0;K<16;++K){
                const auto Ray=FVector::ForwardVector.RotateAngleAxis(22.5*K,Up);
                const auto Next=Ray.RotateAngleAxis(22.5,Up);
                const auto P=C+Ray*192.+Up*368.,Q=C+Next*192.+Up*368.;
                Pipe(F::Brass,P,Q,11.);
                Pipe(F::Bulb,P-Up*7.,Q-Up*7.,4.);
                Pipe(F::Oak,P,C+Ray*40.+Up*403.,12.);
                if(K%4==0)Pipe(F::Steel,P,C+Ray*190.+Up*(Ceiling+8.),4.);
            }
            for(int S:{-1,1})Lamp(C+FVector(42.,S*190.,254.),{255,231,185},80.,840.);
        }else if(Model==ClockTower){
            Box(F::Tile,C+Up*11.,{W,D,22.},{},true);
            Shape(Round,F::Oak,C+Up*178.,{46,46,326.});
            Box(F::Petrol,C+Up*378.,{137,137,137});
            for(int K=0;K<4;++K){
                const auto Face=FVector::ForwardVector.RotateAngleAxis(K*90.,Up),Right=Up.Cross(Face);
                const auto Dial=C+Face*70.+Up*378.;
                Shape(Round,F::Cream,Dial,{119,119,5},FRotationMatrix::MakeFromZ(Face).Rotator());
                for(int Mark=0;Mark<12;++Mark){
                    const auto Rad=Up.RotateAngleAxis(Mark*30.,Face);
                    Pipe(F::Coal,Dial+Face*4.+Rad*45.,Dial+Face*4.+Rad*53.,3.);
                }
                Pipe(F::Coal,Dial+Face*6.,Dial+Face*6.-Right*25.-Up*13.,5.5);
                Pipe(F::Coal,Dial+Face*8.,Dial+Face*8.+Right*39.-Up*4.,3.);
            }
            Box(F::Brass,C+Up*452.,{154,154,10});
            Lamp(C+FVector(80,-188,418),{253,239,193},76.,860.);
        }else if(Model==Lanterns){
            Box(F::Oak,C+Up*15.,{W,D,30.},{},true);
            const int Count=R.District==13?17:11;
            for(int K=0;K<Count;++K){
                const auto Ray=FVector::ForwardVector.RotateAngleAxis(K*137.5,Up);
                const auto Drop=C+Ray*(55.+(K%4)*32.)+Up*(292.+(K%5)*41.);
                Pipe(F::Coal,Drop+Up*41.,FVector(Drop.X,Drop.Y,Ceiling+8),3.);
                Shape(Ball,(R.District==13?K%3:K%4)==0?F::Neon:F::Bulb,Drop,{51,51,73});
                for(int S:{-1,1})Shape(Round,F::Walnut,Drop+Up*(S*33.),{29,29,7});
            }
            Lamp(C+FVector(0,-50,313),{255,182,108},96.,1050.);
        }else if(Model==RockGarden){
            Box(F::Oak,C+Up*13.,{W,D,26.},{},true);
            Box(F::Cream,C+Up*27.,{W-12.,D-12.,6.});
            for(int J=0;J<17;++J){
                const double Y=(J-8)*D*.052;
                Box(F::Tile,C+FVector(0,Y,30.6),{W-20.,1.7,1.4});
            }
            for(int N=0;N<3;++N){
                const double Size=Dye.FRandRange(32,58),X=(N-1)*W*.25,Y=Dye.FRandRange(-.17f,.17f)*D;
                const FVector Base=C+FVector(X,Y,34.);
                Shape(Ball,F::Jade,Base,{Size*1.48,Size*1.13,20.});
                Shape(Ball,N==0?F::TileAlt:F::Dust,Base+Up*(Size*.29),{Size,Size*.72,Size*(N==1?1.26:.83)},FRotator(8+9*N,26.*N,12.));
            }
            for(int J:{-1,1})Box(F::Walnut,C+FVector(0,J*(D*.5-10),37),{W-4,18,9});
        }else if(Model==Display){
            Box(F::Steel,C+Up*12.,{W,D,24},{},true);
            Box(F::Walnut,C+Up*132.,{W-8,13,220},{},true);
            const TCHAR* Print[]={TEXT("/Game/Motel/Atlas/T_KasumiRail"),TEXT("/Game/Motel/Atlas/T_UjiTea"),TEXT("/Game/Motel/Atlas/T_Ekiben"),TEXT("/Game/Motel/Atlas/T_AoiBooks")};
            for(int S:{-1,1}){
                FerryPrint(Print[Dye.RandHelper(4)],C+FVector(0,S*9.,145),FVector(0,S,0),W-19,93,true,.84f);
                Lettering(TEXT("PRINTMAKERS WALK"),C+FVector(0,S*8.,63.),S*90.,8.,Ink);
            }
            Box(F::Brass,C+Up*244.,{W,22,4});
        }else if(Model==Lockers){
            if(Indoor(TEXT("Transit"),TEXT("StationCoinLockers"),C,-90.,{D+4.,W,185.},1.))continue;
            Box(F::Petrol,C+Up*81.,{W,D,162},{},true);
            for(int Row=0;Row<3;++Row)for(int K=0;K<5;++K){
                const auto Face=C+FVector((K-2)*W*.19,-D*.5-1.,31.+Row*49.);
                Box(F::Steel,Face,{W*.177,3,45});
                Box(F::Coal,Face+FVector(W*.052,-3.,1.),{7,3,15});
                Box(F::Cream,Face+FVector(-W*.043,-3.,9.),{W*.035,2.,4});
            }
            Box(F::Walnut,C+Up*166.,{W+4.,D+3.,7.});
        }
    }
}

