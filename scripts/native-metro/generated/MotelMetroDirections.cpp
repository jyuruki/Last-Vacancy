#include "MotelAtlas.h"
#include "MotelRailService.h"
#include "MotelRoom.h"

void AMotelRoom::BuildMetroDirections(int Index)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[Index];
    const FVector Up=FVector::UpVector;
    const F ColorBand[]={F::Teal,F::Rust,F::Maroon,F::BlueGlass,F::Brass};
    const FColor Paper(242,240,223);
    const auto Station=MotelAtlas::StationName(R).ToUpper();
    const int Theme=R.MetroTheme%6;
    const auto Art=FString::Printf(TEXT("/Game/Motel/Atlas/T_MetroMural%d"),Theme);
    if(R.Slot.Y==0){
        const auto Along=MotelRail::Along(R),Across=MotelRail::Across(R);
        const int Cars=MotelRail::CarCount(R);
        const bool Island=R.RailForm==MotelRail::Island;
        // A passenger sees the station through the window. From the platform the
        // reverse face identifies the coach and points back to the central stairs.
        for(int Side:{-1,1}){
            if(Side<0 && !Island)continue;
            const FVector Face=Across*Side;
            const double Y=MotelRail::ShuttleEdge(R,Side)+Side*190.;
            for(int Car=0;Car<Cars;++Car){
                const double X=MotelRail::CarCenter(Car,Cars);
                const auto Board=Along*X+Across*Y+Up*264.;
                Box(F::Coal,Board,{234.,10.,68.},Along.Rotation());
                Box(ColorBand[R.RailLine],Board-Up*31.,{234.,12.,7.},Along.Rotation());
                for(int Hook:{-1,1}){
                    const auto Tie=Board+Along*(Hook*91.);
                    Pipe(F::Steel,Tie+Up*34.,Tie+Up*(R.Height-264.),3.);
                }
                Lettering(*Station,Board-Face*6.+Up*3.,(-Face).Rotation().Yaw,21.,Paper);
                const auto Number=FString::Printf(TEXT("CAR  %d"),Car+1);
                Lettering(*Number,Board+Face*6.+Up*15.,Face.Rotation().Yaw,23.,Paper);
                const auto Center=Board+Face*7.-Up*12.;
                const auto TowardStairs=X<0.?Along:-Along;
                Lettering(Side<0?TEXT("UNDERPASS"):TEXT("CONCOURSE"),Center,Face.Rotation().Yaw,13.,{244,196,112});
                const auto Tip=Center+TowardStairs*92.;
                Pipe(F::Brass,Tip-TowardStairs*28.,Tip,3.);
                for(int Wing:{-1,1})Pipe(F::Brass,Tip,Tip-TowardStairs*9.+Up*(Wing*8.),3.);
            }
        }
        // The far wall is continuous trackside masonry, with no public or service openings.
        const auto Wall=Across*(-MotelRail::AcrossHalf(R)-1180.+62.);
        for(int End:{-1,1}){
            const auto Center=Wall+Along*(End*MotelRail::AlongHalf(R)*.62)+Up*181.;
            FerryPrint(*Art,Center,Across,606.,202.,true,1.36f);
            const auto Foot=Center-Up*126.;
            Box(F::Petrol,Foot,{6,612,37},Across.Rotation());
            Lettering(*Station,Foot+Across*4.,Across.Rotation().Yaw,23.,Paper);
        }
        for(const auto& E:Layout.Passages){
            if(E.A!=Index && E.B!=Index)continue;
            const bool A=E.A==Index;
            const auto& Hall=Layout.Rooms[A?E.B:E.A];
            if(!Hall.Slot.Y)continue;
            const auto N=FMotelLayout::Normal(A?E.SideA:(E.SideA^1));
            const auto At=(A?E.MouthA:E.MouthB)-R.Center-N*109.+Up*285.;
            FString Transfer=TEXT("SHOPS  /  TICKET HALL");
            for(const auto& Other:Layout.Rooms){
                if(Other.Slot.Y || Other.MallZone!=R.MallZone || Other.RailLine==R.RailLine)continue;
                Transfer=FString::Printf(TEXT("CHANGE FOR  %s LINE"),*FString(MotelRail::Name(Other.RailLine)).ToUpper());
                break;
            }
            Box(F::Petrol,At,{14,416,76},N.Rotation());
            Lettering(TEXT("UP   /   CONCOURSE & EXIT A1"),At-N*9.+Up*17.,(-N).Rotation().Yaw,19.,Paper);
            Lettering(*Transfer,At-N*9.-Up*15.,(-N).Rotation().Yaw,16.,{244,196,112});
            for(int S:{-1,1}){
                const auto Eye=At+Up*38.+Up.Cross(N)*(S*161.);
                Pipe(F::Steel,Eye,Eye+Up*(R.Height-Eye.Z),3.);
            }
        }
        return;
    }

    // Follow the walking graph to each local platform. Stations across a rail leg
    // never contribute a fictitious pedestrian exit to this hall.
    const auto Reachable=Layout.AllOpen();
    TMap<int,TArray<int>> Exits;
    int StreetPassage=INDEX_NONE;
    for(int Dest=0;Dest<Layout.Rooms.Num();++Dest){
        const auto& Platform=Layout.Rooms[Dest];
        if(Platform.MallZone!=R.MallZone || Index==Dest)continue;
        if(Platform.Slot.Y && !FMotelCity::ExitGallery(Layout,Dest))continue;
        const int Next=Layout.NextRoom(Index,Dest,Reachable);
        const int Passage=Layout.Connection(Index,Next);
        if(Passage<0)continue;
        auto& Services=Exits.FindOrAdd(Passage);
        if(Platform.Slot.Y)StreetPassage=Passage;
        else Services.Add(Dest);
    }
    for(const auto& Exit:Exits){
        const auto& E=Layout.Passages[Exit.first];
        const bool A=E.A==Index;
        const auto Out=FMotelLayout::Normal(A?E.SideA:(E.SideA^1));
        const auto Lateral=Up.Cross(-Out);
        const auto Mouth=(A?E.MouthA:E.MouthB)-R.Center;
        const bool Down=(A?E.MouthB:E.MouthA).Z<(A?E.MouthA:E.MouthB).Z-80.;
        const bool Street=Exit.first==StreetPassage;
        const int Rows=Exit.second.Num()+int(Street);
        const double Pitch=Rows>=3?34.:45.;
        constexpr double Width=482.;
        const double Height=36.+Pitch*Rows;
        const double ZTop=Rows>=3?356.:327.;
        const auto Top=Mouth-Out*133.+Up*ZTop;
        Box(F::Coal,Top-Up*(Height*.5),{13,Width,Height},Out.Rotation());
        for(int S:{-1,1})Pipe(F::Steel,Top+Lateral*(S*199.),Top+Lateral*(S*199.)+Up*(R.Height-ZTop+2.),4.);
        auto At=[&](double X,double Drop){return Top+Lateral*X-Out*8.-Up*Drop;};
        Lettering(*Station,At(0,16),(-Out).Rotation().Yaw,18.,Paper);
        for(int Row=0;Row<Exit.second.Num();++Row){
            const auto& Dest=Layout.Rooms[Exit.second[Row]];
            const int Line=Dest.RailLine;
            const bool Island=Dest.RailForm==MotelRail::Island;
            const auto Numbers=Island?FString::Printf(TEXT("%d / %d"),MotelRail::PlatformNumber(Dest,false),MotelRail::PlatformNumber(Dest,true)):
                FString::FromInt(MotelRail::PlatformNumber(Dest,false));
            const double Drop=32.+Pitch*(Row+.5);
            Box(ColorBand[Line],At(-193.,Drop),{3.,86.,Pitch-5.},Out.Rotation());
            Lettering(*Numbers,At(-193.,Drop)-Out*2.,(-Out).Rotation().Yaw,23.,Paper);
            const auto Words=FString::Printf(TEXT("%s LINE   /   B%d"),*FString(MotelRail::Name(Line)).ToUpper(),Dest.RailLevel+1);
            Lettering(*Words,At(4.,Drop),(-Out).Rotation().Yaw,21.,Paper);
            // Fabricated arrow, independent of the font's Unicode coverage.
            const double Sign=Down?1.:-1.;
            const auto Tail=At(202.,Drop-Sign*13.),Tip=At(202.,Drop+Sign*12.);
            Pipe(F::Cream,Tail,Tip,4.5);
            for(int S:{-1,1})Pipe(F::Cream,Tip,Tip+Lateral*(S*9.)+Up*(Sign*9.),4.5);
        }
        if(Street){
            const double Drop=32.+Pitch*(Rows-.5);
            Box(F::Brass,At(-193.,Drop),{3.,86.,Pitch-5.},Out.Rotation());
            Lettering(TEXT("A1"),At(-193.,Drop)-Out*2.,(-Out).Rotation().Yaw,24.,FColor::Black);
            Lettering(TEXT("EXIT TO STREET"),At(4.,Drop),(-Out).Rotation().Yaw,22.,{255,201,68});
            const auto Tip=At(202.,Drop-12.);
            Pipe(F::Brass,Tip-Up*25.,Tip,4.5);
            for(int S:{-1,1})Pipe(F::Brass,Tip,Tip+Lateral*(S*9.)-Up*9.,4.5);
        }
    }
    if(R.MetroMain)return; // Full-height installations are built with the main hall.
    // Each station has a characteristic ceiling treatment, also visible from the
    // pedestrian cross street when the shops occupy the rest of the plot.
    const auto Along=MotelRail::Along(R),Across=MotelRail::Across(R);
    const double Z=R.RailDistrict==0?476.:354.,Half=MotelRail::AlongHalf(R);
    for(int Bay:{-1,1}){
        const auto Center=Along*(Bay*Half*.48)+Up*Z;
        if(Theme==0){ // Ship frames
            for(int Side:{-1,1})for(int Rib=-1;Rib<=1;++Rib){
                const auto Keel=Center+Along*(Rib*41.)-Up*9.;
                Pipe(F::Oak,Keel,Keel+Across*(Side*214.)-Up*37.,16.);
            }
        }else if(Theme==1){ // Riveted corner trusses
            for(int S:{-1,1}){
                for(int K=-2;K<=2;++K){
                    const auto P=Center+Along*(K*69.)+Across*(S*186.);
                    Pipe(F::Rust,P,P+Along*69.-Up*46.,9.);
                    Pipe(F::Rust,P-Up*46.,P+Along*69.,9.);
                }
                Box(F::Steel,Center+Across*(S*186.)-Up*46.,{370,15,12},Along.Rotation());
            }
        }else if(Theme==2){ // Woven cedar lattice
            for(int K=-3;K<=3;++K){
                Box(F::Oak,Center+Along*(K*43.),{11,319,9},Along.Rotation());
                Box(F::Walnut,Center+Across*(K*43.)-Up*8.,{319,11,9},Along.Rotation());
            }
        }else if(Theme==3){ // Hanging paper lanterns
            for(int K=0;K<5;++K){
                const auto P=Center+Across*((K-2)*75.)-Up*(32.+(K&1)*10.);
                Shape(Ball,K&1?F::Cream:F::Rust,P,{39,39,44});
                Pipe(F::Coal,P+Up*20.,P+Up*57.,3.);Box(F::Brass,P-Up*21.,{22,22,5});
            }
        }else if(Theme==4){ // Repeating split alpine rafters
            for(int K=-1;K<=1;++K)for(int S:{-1,1}){
                const auto P=Center+Along*(K*90.);
                Pipe(F::Oak,P-Up*5.,P+Across*(S*220.)-Up*51.,14.);
            }
        }else{ // Brass orrery under the station roof
            for(int K=0;K<24;++K){
                const auto P=Center+Along*(116.*FMath::Cos(K*PI/12.))+Across*(116.*FMath::Sin(K*PI/12.))-Up*28.;
                const auto Q=Center+Along*(116.*FMath::Cos((K+1)*PI/12.))+Across*(116.*FMath::Sin((K+1)*PI/12.))-Up*28.;
                Pipe(F::Brass,P,Q,7.);
                if(K%5==0)Shape(Ball,F::Oak,P,{19,19,19});
            }
            Shape(Ball,F::Brass,Center-Up*28.,{43,43,43});
        }
    }
}

