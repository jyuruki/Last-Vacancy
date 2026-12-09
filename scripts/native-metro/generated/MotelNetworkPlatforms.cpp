#include "MotelRoom.h"
#include "MotelInterior.h"
#include "MotelRailService.h"
#include "MotelPlatformUnderpass.h"
#include "MotelAtlas.h"

namespace
{
    FBox2D Project(FVector A,FVector B){FBox2D Box(ForceInit);Box+=FVector2D(A);Box+=FVector2D(B);return Box;}
    enum { Column, Bench, TerminalDesk, WaitingSeats };
}

FMotelInterior FMotelInterior::NetworkPlatform(const FMotelLayout& L,int Index)
{
    using namespace MotelRail;
    const auto& R=L.Rooms[Index];FMotelInterior P;P.Type=R.Module;P.Origin=R.Center;
    const double U=AlongHalf(R),V=AcrossHalf(R),Track=OppositeTrack(R),Near=Track-TrenchHalf,Far=Track+TrenchHalf;
    P.Lower=FVector2D(R.Center)-R.Half;P.Upper=FVector2D(R.Center)+R.Half;
    P.Axis=Along(R);P.Out=Across(R);
    P.IslandBridge=R.RailForm==Island && R.MetroTheme<0;
    P.IslandUnderpass=R.RailForm==Island && R.MetroTheme>=0;
    const auto At=[&](double X,double Y,double Z=0.){return Point(R,X,Y,Z);};
    const double Middle=R.RailForm==Island?(Near-V)*.5:0.;
    P.ViewFloor=At(-U*.65,Middle);P.ViewTarget=At(U*.38,Middle,137);
    TArray<FVector> Anchors={P.ViewFloor,At(0,Middle),At(0,-V+125.)};
    auto Fixture=[&](double X,double Y,double W,double D,int Style){
        auto Foot=At(X,Y);const auto Box=Project(At(X-W*.5,Y-D*.5),At(X+W*.5,Y+D*.5));
        P.Fixtures.Add({Foot,Box.GetSize()*.5,uint8(Style)});P.Obstacles.Add(Box);
    };
    if(P.IslandUnderpass){
        using namespace MotelUnderpass;
        P.Obstacles.Add(Project(At(-U,ShuttleEdge(R,-1)),At(U,ShuttleEdge(R,1))));
        for(int Side:{-1,1}){
            const double Y=WellCenter(R,Side);
            auto& S=P.Stairs.AddDefaulted_GetRef();
            S.Foot=At(Bottom,Y,-Depth);S.Top=At(Top,Y);S.Form=LoadingRamp;
            S.Width=S.FootWidth=WellHalf*2.-12.;
            S.Path={S.Foot,FMath::Lerp(S.Foot,S.Top,.5),S.Top};
            P.Obstacles.Add(Project(At(Top,Y-WellHalf-6.),At(Bottom,Y+WellHalf+6.)));
            Anchors.Add(S.UpperAccess());
        }
        const double Gallery=WellCenter(R,1);
        P.ViewFloor=At(Top-227.,Gallery+68.);P.ViewTarget=At(Bottom,Gallery,-Depth+148.);
    }else if(P.IslandBridge){
        const double Bridge=BridgeAlong(R);
        const double Width=137.,Inside=Near-133.,Outside=Far+139.;
        P.Obstacles.Add(Project(At(-U,ShuttleEdge(R,-1)),At(U,ShuttleEdge(R,1))));
        const auto Deck=Project(At(Bridge-150.,Inside-Width*.5),At(Bridge+150.,Outside+Width*.5));
        P.DeckMin=FVector(Deck.Min,R.Center.Z+BridgeHeight);P.DeckMax=FVector(Deck.Max,R.Center.Z+BridgeHeight);
        P.LookoutMin=P.DeckMin;P.LookoutMax=P.DeckMax;
        P.Platforms.Add({P.DeckMin,P.DeckMax});
        for(int Side=0;Side<2;++Side){
            const double Y=Side?Outside:Inside,Sign=Side?-1.:1.;
            auto& Stair=P.Stairs.AddDefaulted_GetRef();
            Stair.Top=At(Bridge-Sign*150.,Y,BridgeHeight);Stair.Foot=At(Bridge-Sign*844.,Y);
            Stair.Width=Stair.FootWidth=Width;Stair.Form=LoadingRamp;
            Stair.Path={Stair.Foot,FMath::Lerp(Stair.Foot,Stair.Top,.50),Stair.Top};
            const auto Slab=Project(Stair.Foot-P.Out*(Width*.5),Stair.Top+P.Out*(Width*.5));
            P.Obstacles.Add(Slab);Anchors.Add(Stair.Approach());
            Anchors.Add(At(0.,Side?V-72.:-V+100.));
        }
        P.ViewFloor=At(Bridge,Track,BridgeHeight);P.ViewTarget=At(U*.91,Track,64.);
    }else{
        for(int S:{-1,1}){
            Fixture(S*U*.52,V*.25,66,70,Column);
            Fixture(S*U*.52+125,V*.25,149,51,Bench);
            Anchors.Add(At(S*U*.68,-V*.35));
        }
        if(R.RailBuffer){
            const double X=R.RailBuffer*U*.68;
            Fixture(X,-V*.26,170,297,TerminalDesk);
            for(int S:{-1,1})Fixture(-R.RailBuffer*U*.17,S*V*.41,188,52,Bench);
            Anchors.Add(At(X,-V*.69));Anchors.Add(At(X,V*.03));
            P.ViewFloor=At(-R.RailBuffer*U*.51,-V*.59);P.ViewTarget=At(R.RailBuffer*U*.60,-V*.41,168);
        }
    }
    if(R.MetroTheme>=0){
        // Seating islands sit between pairs of coaches, leaving clear paths across
        // each entrance and two continuous walking lanes past the transfer wells.
        for(int Face:{-1,1}){
            if(Face<0 && !P.IslandUnderpass)continue;
            const double Y=ShuttleEdge(R,Face)+Face*(P.IslandUnderpass?528.:684.);
            for(int Pair=0;Pair<CarCount(R)/2;++Pair){
                const double X=CarCenter(2*Pair,CarCount(R))+CarPitch*.5;
                Fixture(X,Y,292.,74.,WaitingSeats);
            }
        }
    }
    for(const auto& E:L.Passages){
        const bool A=E.A==Index;if(!A && E.B!=Index)continue;
        Anchors.Add((A?E.MouthA:E.MouthB)-FMotelLayout::Normal(A?E.SideA:E.SideA^1)*124.);
    }
    for(const auto& E:L.Entrances)if(E.Room==Index)Anchors.Add(E.Exit);
    P.Cells.Add({At(0,Middle),FBox2D(P.Lower,P.Upper),MotelAtlas::Address(R)});
    P.BakeRoutes(Anchors);return P;
}

void AMotelRoom::BuildNetworkPlatform(int Index)
{
    using namespace MotelRail;using F=EFinish;
    const auto& R=Layout.Rooms[Index];const auto& P=Interiors[Index];
    const double U=AlongHalf(R),V=AcrossHalf(R),H=R.Height,Track=OppositeTrack(R),Near=Track-TrenchHalf,Far=Track+TrenchHalf;
    const bool IsIsland=R.RailForm==Island,IsBay=R.RailBuffer!=0;
    const auto A=Along(R),B=Across(R),Up=FVector::UpVector;const FRotator Yaw=A.Rotation();
    const F LineMaterials[]={F::Teal,F::Rust,F::Maroon,F::BlueGlass,F::Brass};
    const F Accent=LineMaterials[R.RailLine%5];
    const FColor White(247,236,209),Amber(255,196,96),Ink(33,50,50);
    auto At=[&](double X,double Y,double Z=0.){return A*X+B*Y+Up*Z;};
    auto Part=[&](F Material,double X,double Y,double Z,double W,double D,double Height,bool Solid=false){
        Box(Material,At(X,Y,Z),{W,D,Height},Yaw,Solid);
    };
    auto Tube=[&](F Material,FVector Start,FVector End,double Width){Pipe(Material,Start,End,Width);};
    auto Barrier=[&](FVector Center,FVector Size,FRotator Rot){
        auto* Stop=NewObject<UBoxComponent>(this);Stop->SetupAttachment(RootComponent);
        Stop->SetRelativeLocationAndRotation(BuildingAt+Center,Rot);Stop->SetBoxExtent(Size*.5);Stop->SetCollisionProfileName(TEXT("BlockAll"));
        Stop->SetCanEverAffectNavigation(false);Stop->SetGenerateOverlapEvents(false);AddInstanceComponent(Stop);Stop->RegisterComponent();
    };
    auto Tile=[&](double Start,double End,double Low,double High){
        const double Mid=(Start+End)*.5,Span=End-Start;
        Part(F::TileAlt,Mid,(Low+High)*.5,-20.,Span,High-Low,40.,true);
        for(double Y=FMath::GridSnap(Low,120.);Y<High;Y+=120.)if(Y>Low+1.)
            Part(F::Dust,Mid,Y,.5,Span,1.6,.7);
        for(double X=FMath::GridSnap(Start,120.);X<End;X+=120.)if(X>Start+1.)
            Part(F::Dust,X,(Low+High)*.5,.4,1.6,High-Low,.7);
    };
    const bool Underpass=IsIsland && R.MetroTheme>=0;
    if(Underpass){
        using namespace MotelUnderpass;
        for(int S:{-1,1}){
            const double Lip=ShuttleEdge(R,S),Low=S<0?-V:Lip,High=S<0?Lip:V,Well=WellCenter(R,S);
            Tile(-U-4.,Top,Low,High);Tile(Bottom,U+4.,Low,High);
            Tile(Top,Bottom,Low,Well-WellHalf);Tile(Top,Bottom,Well+WellHalf,High);
        }
    }else if(IsIsland){Tile(-U-4.,U+4.,-V,ShuttleEdge(R,-1));Tile(-U-4.,U+4.,ShuttleEdge(R,1),V);}
    else Tile(-U-4.,U+4.,-V,V);
    const double Outer=-V-1180.;
    Part(F::Coal,0,(Outer-V)*.5,-105.,2*U+9.,-V-Outer,25.);
    Part(F::Tile,0,Outer,H*.5,2*U+9.,23.,H+225.);
    Part(Accent,0,Outer+14,150.,2*U+9.,8.,36.);
    Part(F::Coal,0,(Outer+V)*.5,H+20.,2*U+9.,V-Outer,40.,true);
    const int EndBay=R.MetroTheme>=0?FMath::RoundToInt(U/1000.):2;
    const double BayPitch=2.*U/(2*EndBay+1);
    for(int J=-EndBay;J<=EndBay;++J){
        const double X=J*BayPitch;
        const double Head=H*.68;
        Part(F::Steel,X,Outer+31.,Head,174.,44.,13.);
        Part(F::Moon,X,Outer+52.,Head-6.,150.,11.,5.);
        Lamp(At(X,Outer+209.,Head-26.),{244,236,216},210,1480);
        const double W=BayPitch*.43;
        const auto WallPt=[&](double DX,double Z){return At(X+DX,Outer+21.,Z);};
        const auto RibPt=[&](double DX,double Y,double Z){return At(X+DX,Outer+Y,Z);};
        switch(R.RailLine){
        case 0: // Nami's tidal relief continues from bay to bay above the station lettering.
            for(int Row=0;Row<3;++Row){
                auto Prev=WallPt(-BayPitch*.5,Head+34.+Row*20.);
                for(int K=1;K<=8;++K){
                    const double T=double(K)/8.;
                    const auto Next=WallPt((T-.5)*BayPitch,Head+34.+Row*20.+47.*FMath::Sin(2.*PI*T));
                    Tube(Row==1?F::TileAlt:Accent,Prev,Next,Row==1?8.:13.);Prev=Next;
                }
            }
            break;
        case 1: // Akane's fan-shaped timber brackets span the track towards the roof.
            for(int K=-2;K<=2;++K)Tube(F::Oak,RibPt(0,28.,Head-37.),RibPt(K*W*.46,345.,H-25.),22.);
            Part(Accent,X,Outer+28.,Head-39.,103.,35.,27.);
            break;
        case 2: // Interlocking diamond tiles and brass joints mark Kiku's gallery.
            for(int K=-1;K<=1;++K){
                const double C=K*W*.69,Z=Head+58.;
                for(int S:{-1,1}){
                    Tube(Accent,WallPt(C,Z-64.),WallPt(C+S*W*.29,Z),16.);
                    Tube(F::Brass,WallPt(C+S*W*.29,Z),WallPt(C,Z+64.),9.);
                }
            }
            break;
        case 3:
            for(int K:{-1,1}){
                const auto Shoulder=RibPt(K*W*.56,167.,H-96.);
                Tube(F::Steel,RibPt(K*W*.56,27.,Head-30.),Shoulder,23.);
                Tube(Accent,Shoulder,RibPt(K*W*.56,609.,H-18.),27.);
            }
            break;
        default:
            for(int K=-3;K<=3;++K)Part(K%2?F::Brass:F::Oak,X+K*W*.22,Outer+24.,Head+45.,14.,25.,164.-FMath::Abs(K)*23.);
            break;
        }
    }
    auto Rail=[&](double Y,double Low,double High){
        if(High<=Low)return;
        const double Mid=(Low+High)*.5,Len=High-Low;
        for(double X=Low+40;X<High;X+=87.)Part(F::DarkWood,X,Y,-77.,22,215,18);
        for(int S:{-1,1}){
            Part(F::Steel,Mid,Y+S*73.,-54.,Len,7,35);
            Part(F::White,Mid,Y+S*73.,-37.,Len,12,4);
        }
    };
    auto GuardRail=[&](double Low,double High,double Y,double Sign){
        if(High-Low<4.)return;
        const double X=(Low+High)*.5;
        Barrier(At(X,Y,133.),{High-Low,14.,270.},Yaw);
        Part(F::Petrol,X,Y,26.,High-Low,13,52);
        Part(F::Steel,X,Y,103.,High-Low,9,8);
        for(double Post=Low+14.;Post<High;Post+=167.)Part(F::Steel,Post,Y,63.,7,9,82);
        Part(F::Brass,X,Y+Sign*36.,1.2,High-Low,31,1.5);
        for(double Stud=Low+25;Stud<High;Stud+=70.)Part(F::Tobacco,Stud,Y+Sign*36.,2.,4,27,1.);
    };
    auto PlatformEdge=[&](double Y,int In,const TArray<double>& Holes){
        // Recess the warning studs into the paving at each usable door.
        for(double Door:Holes)for(int J=-1;J<=1;++J)
            Indoor(TEXT("Transit"),TEXT("PlatformTactileTile"),At(Door+J*30.,Y+In*36.,-1.),Yaw.Yaw,{30.,30.,4.},0.,1.f);
        double Prev=-U;
        for(double X:Holes){GuardRail(Prev,X-ShuttleDoorHalf,Y,In);Prev=X+ShuttleDoorHalf;}
        GuardRail(Prev,U,Y,In);
        Part(F::Steel,0,Y,-43.,2*U+8.,21,85.);
    };
    TArray<double> LocalGaps;
    for(int I=0;I<2*CarCount(R);++I)LocalGaps.Add(ShuttleDoor(I,CarCount(R)));
    // Set signal masts against the far service wall outside both tracks.
    for(int S:{-1,1})
        Indoor(TEXT("Transit"),TEXT("RailwaySignalMast"),At(S*(U-238.),Outer+103.,-92.),(A*-S).Rotation().Yaw,{68.,47.,325.});
    PlatformEdge(-V,+1,IsIsland?TArray<double>():LocalGaps);
    if(Underpass){
        // The fenced outer bypass is reserved for the signal-operated express.
        // Keep its labels distinct from the numbered, timed boarding faces.
        for(int S:{-1,1}){
            const double X=S*U*.44,Y=-V-125.;
            Part(F::Coal,X,Y,279.,418.,14.,64.);
            Part(F::Brass,X,Y,249.,418.,15.,5.);
            for(int Hook:{-1,1})Part(F::Steel,X+Hook*166.,Y,(H+311.)*.5,5.,5.,H-311.);
            Lettering(TEXT("THROUGH EXPRESS"),At(X,Y+8.,290.),B.Rotation().Yaw,23.,White);
            Lettering(TEXT("SIGNAL ONLY   /   NO BOARDING"),At(X,Y+8.,264.),B.Rotation().Yaw,13.,Amber);
        }
    }
    const double End=R.RailBuffer*(U-125.);
    if(!IsIsland)Rail(ScheduledTrack(R),IsBay&&R.RailBuffer<0?End:-U-5.,IsBay&&R.RailBuffer>0?End:U+5.);
    Rail(-V-985.,-U-5.,U+5.);
    if(IsIsland){
        PlatformEdge(ShuttleEdge(R,-1),-1,LocalGaps);PlatformEdge(ShuttleEdge(R,1),1,LocalGaps);
        Part(F::Coal,0,Track,-106.,2*U+8.,TrenchHalf*2,22);
        if(Underpass)for(int S:{-1,1})Rail(Track+S*LocalOffset,-U-5.,U+5.);
        else Rail(ScheduledTrack(R),-U-5.,U+5.);
    }
    if(IsBay){
        const int D=R.RailBuffer;const double Y=ScheduledTrack(R);
        for(int S:{-1,1}){
            const auto Foot=At(End-D*118,Y+S*75.,-55),Top=At(End,Y+S*75.,83.);
            Tube(F::Rust,Foot,Top,19);Tube(F::Steel,At(End+D*52,Y+S*75.,-55),Top,20);
            Part(F::Coal,End-D*8,Y+S*78,91,38,56,54);
            Part(F::Bulb,End-D*31,Y+S*78,104,6,14,12);
        }
        Part(F::Rust,End,Y,88,36,276,45);
        for(int K=-2;K<=2;++K)Part(F::Cream,End-D*19.,Y+K*42.,88,3.,22.,38.);
        Part(F::Tile,End+D*79,Y,-15,133,356,30,true);
        const auto Face=-A*D;const auto Board=At(End+D*90,Y,216);
        Box(F::Petrol,Board,{28,335,148},Yaw);
        Box(Accent,Board+Face*16.+Up*50.,{4,328,34},Yaw);
        Lettering(*FString::Printf(TEXT("BAY %02d"),PlatformNumber(R,false)),Board+Face*19.+Up*50.,Face.Rotation().Yaw,23.,White);
        Lettering(TEXT("END OF LINE"),Board+Face*17.-Up*8.,Face.Rotation().Yaw,31.,Amber);
        Box(F::Steel,Board+Face*26.+Up*78.,{68,344,13},Yaw);
        Box(F::Bulb,Board+Face*53.+Up*70.,{9,293,5},Yaw);
        Lamp(Board+Face*195.+Up*46.,{255,209,158},145,900);
        for(double Y0:{Y-92.,Y+92.})Part(F::Steel,End+D*90,Y0,86.,10,11,165);
    }
    // Letter and light the far wall in the train's direction, including north-south alignments.
    const auto Token=FString::Printf(TEXT("%c%02d"),Code(R.RailLine),StopNumber(R));
    const double NameWidth=FMath::Max(675.,MotelAtlas::StationName(R).Len()*44.+137.);
    Part(F::Steel,0,Outer+23.,221.,NameWidth,16.,142.);
    Part(F::Petrol,0,Outer+33.,221.,NameWidth-10.,5.,132.);
    Part(Accent,0,Outer+37.,155.,NameWidth-9.,5.,12.);
    const auto Sign=At(0,Outer+42.,244.);
    Lettering(*MotelAtlas::StationName(R).ToUpper(),Sign,B.Rotation().Yaw,53,White);
    Lettering(*FString::Printf(TEXT("%s LINE    /    %s"),*FString(Name(R.RailLine)).ToUpper(),*Token),Sign-Up*64.,B.Rotation().Yaw,18,Amber);
    for(int J=-EndBay;J<=EndBay;++J){
        if(!J || R.MetroTheme<0)continue;
        const double X=J*BayPitch;
        if(FMath::Abs(FMath::Abs(X)-U*.62)<610.)continue; // reserve the two mural bays
        if(J%2){
            static const TCHAR* Posters[]={TEXT("/Game/Motel/Atlas/T_KasumiRail"),TEXT("/Game/Motel/Atlas/T_UjiTea"),
                TEXT("/Game/Motel/Atlas/T_Ekiben"),TEXT("/Game/Motel/Atlas/T_AoiBooks")};
            const int Pick=(R.MallZone+(J+EndBay)/2)%UE_ARRAY_COUNT(Posters);
            FerryPrint(Posters[Pick],At(X,Outer+29.,223),B,275,182,false,1.15f);
        }else{
            const auto Panel=At(X,Outer+32.,217.);
            Box(F::Petrol,Panel,{NameWidth,12.,104.},Yaw);
            Part(Accent,X,Outer+40.,173.,NameWidth,5.,13.);
            Lettering(*MotelAtlas::StationName(R).ToUpper(),Panel+B*8.+Up*16.,B.Rotation().Yaw,42.,White);
            Lettering(*Token,Panel+B*8.-Up*20.,B.Rotation().Yaw,18.,Amber);
        }
    }
    if(R.MetroTheme<0)FerryPrint(TEXT("/Game/Motel/Atlas/T_KasumiRail"),At(U*.62,Outer+29.,223),B,275,182,false,1.15f);
    // Close the remaining three room edges around their actual passage and emergence mouths.
    for(int SideId=0;SideId<4;++SideId){
        const auto N=FMotelLayout::Normal(SideId),T=FMotelLayout::Tangent(SideId);
        if(N.Dot(B)<-.9)continue;
        const bool EndWall=FMath::Abs(N.Dot(A))>.9;
        const double Depth=SideId<2?R.Half.X:R.Half.Y,Width=SideId<2?R.Half.Y:R.Half.X;
        TArray<FVector2D> Cuts;
        for(const auto& E:Layout.Passages){
            const bool Here=E.A==Index&&E.SideA==SideId,There=E.B==Index&&(E.SideA^1)==SideId;
            if(!Here && !There)continue;
            const double V0=((Here?E.MouthA:E.MouthB)-R.Center).Dot(T);
            Cuts.Add({V0-E.HalfWidth,V0+E.HalfWidth});
            const auto& Neighbor=Layout.Rooms[Here?E.B:E.A];
            const double Head=E.Depth()<12.?Neighbor.Center.Z+Neighbor.Height-R.Center.Z:352.;
            if(Head<H)Box(F::Tile,N*Depth+T*V0+Up*((H+Head)*.5),{20.,2.*E.HalfWidth,H-Head},N.Rotation(),true);
        }
        // Each frame has its own head height. Carry the wall to the ceiling above it.
        for(const auto& Hatch:Layout.Entrances)if(Hatch.Room==Index && Hatch.Side==SideId){
            Cuts.Add({Hatch.Offset-74.,Hatch.Offset+74.});
            const double Head=Hatch.Window?204.:222.;
            const auto Rim=N*Depth+T*Hatch.Offset;
            Box(F::Tile,Rim+Up*((H+Head)*.5),{20.,148.,H-Head},N.Rotation(),true);
            Box(F::Steel,Rim-N*12.+Up*(Head+2.),{8.,157.,8.},N.Rotation());
        }
        if(IsIsland && EndWall){const double C=Track*T.Dot(B);Cuts.Add({C-TrenchHalf,C+TrenchHalf});}
        auto Wall=[&](double Lo,double Hi){
            if(Hi-Lo<4.)return;
            const auto C=N*Depth+T*((Lo+Hi)*.5);const auto Face=N.Rotation();
            Box(F::Tile,C+Up*(H*.5),{20,Hi-Lo,H},Face,true);
            Box(Accent,C-N*13.+Up*163.,{8,Hi-Lo,25},Face);
            Box(F::Petrol,C-N*10.+Up*26.,{7,Hi-Lo,51},Face);
        };
        Cuts.Sort([](const auto& X,const auto& Y){return X.X<Y.X;});
        double Cursor=-Width;
        for(const auto& Cut:Cuts){Wall(Cursor,FMath::Min(Width,Cut.X));Cursor=FMath::Max(Cursor,Cut.Y);}
        Wall(Cursor,Width);
    }
    if(Underpass){
        BuildPlatformUnderpass(Index);
    }else if(IsIsland){
        const double Bridge=BridgeAlong(R);
        const double Low=Near-201.5,High=Far+207.5;
        Part(F::TileAlt,Bridge,(Low+High)*.5,BridgeHeight-10.,300,High-Low,20,true);
        for(const auto& Flight:P.Stairs){
            const auto F0=Flight.Foot-R.Center,F1=Flight.Top-R.Center,D=F1-F0;
            const auto Mid=(F0+F1)*.5;
            Box(F::Coal,Mid-Up*12.,{D.Size()+4.,Flight.Width+4.,21.},D.Rotation(),true);
            for(int K=0;K<24;++K){
                const auto Step=FMath::Lerp(F0,F1,(K+.5)/24.);
                Box(F::TileAlt,Step,{D.Size2D()/24.+1.,Flight.Width,5.},Yaw);
                Box(F::Brass,Step+D.GetSafeNormal2D()*(D.Size2D()/48.-2.),{4,Flight.Width,4.},Yaw);
            }
            for(int S:{-1,1}){
                const auto Offset=B*(Flight.Width*.5*S);
                Tube(F::Brass,F0+Offset+Up*98.,F1+Offset+Up*98.,5);
                for(int K=0;K<=5;++K){const auto Pt=FMath::Lerp(F0,F1,K/5.)+Offset;
                    Tube(F::Steel,Pt-Up*2,Pt+Up*97.,6);}
            }
        }
        for(int S:{-1,1}){
            const double LowY=S<0?Near-59.:Low,HighY=S>0?Far+64.:High;
            const auto Foot0=At(Bridge+S*146.,LowY,BridgeHeight),Foot1=At(Bridge+S*146.,HighY,BridgeHeight);
            Barrier((Foot0+Foot1)*.5+Up*49.,{8.,HighY-LowY,96.},Yaw);
            Tube(F::Brass,Foot0+Up*100.,Foot1+Up*100.,7);
            for(int K=0;K<=6;++K){const auto T=FMath::Lerp(Foot0,Foot1,K/6.);Tube(F::Steel,T,T+Up*97.,6);}
        }
        const auto Suspended=At(Bridge,Track,BridgeHeight-38);
        Box(F::Petrol,Suspended,{288,406,47},Yaw);
        for(int S:{-1,1})Lettering(TEXT("ISLAND   /   TRANSFER"),Suspended+A*(147.*S),(A*S).Rotation().Yaw,16,White);
    }
    for(const auto& Fix:P.Fixtures){
        const auto AtFixture=Fix.Center-R.Center;
        if(Fix.Model==WaitingSeats){
            const auto Back=IsIsland && AtFixture.Dot(B)<Track?-B:B;
            const uint32 BaySeed=HashCombineFast(R.DistrictSeed,GetTypeHash(AtFixture));
            if(BaySeed%5==0){
                if(Indoor(TEXT("Transit"),TEXT("StationNetworkBoard"),AtFixture-A*32.,
                          (-Back).Rotation().Yaw,{48.,210.,220.},1.,1.f)){
                    Indoor(TEXT("Transit"),TEXT("PlatformHelpPoint"),AtFixture+A*112.,
                           (-Back).Rotation().Yaw,{32.,38.,199.},1.,1.f);
                    continue;
                }
            }
            if((R.DistrictSeed&1) && Indoor(TEXT("Transit"),TEXT("PlatformWaitingSeats"),AtFixture,
                (-Back).Rotation().Yaw,{79.,292.,115.},.53,1.3f))continue;
            Box(F::Steel,AtFixture+Up*40.,{292.,49.,12.},Yaw,true);
            Box(F::Steel,AtFixture+Back*29.+Up*76.,{292.,7.,65.},Yaw,true);
            for(int Leg:{-1,1})Box(F::Steel,AtFixture+A*(Leg*107.)+Up*18.,{10.,54.,36.},Yaw);
            for(int Seat=-2;Seat<=2;++Seat){
                const auto Center=AtFixture+A*(Seat*58.);
                Box(Seat==-2?F::Brass:Accent,Center+Up*48.,{55.,55.,8.},Yaw);
                Box(Seat==-2?F::Brass:Accent,Center+Back*22.+Up*79.,{55.,8.,53.},Yaw);
                if(Seat!=2)Pipe(F::Steel,Center+A*29.+Back*25.+Up*70.,Center+A*29.-Back*25.+Up*70.,4.);
            }
        }else if(Fix.Model==Column){
            Box(F::Tile,AtFixture+Up*(H*.4),{65,68,H*.8},Yaw,true);
            Box(Accent,AtFixture+Up*152.,{69,72,31},Yaw);
            for(int S:{-1,1})Tube(F::Steel,AtFixture+Up*(H*.67),AtFixture+B*(S*V*.65)+Up*(H-19),23.);
        }else if(Fix.Model==TerminalDesk){
            const auto Face=-A*R.RailBuffer;
            Box(F::Petrol,AtFixture+Up*55.,{170,297,110},Yaw,true);
            Box(F::Brass,AtFixture+Up*112.,{176,303,9},Yaw);
            Box(F::DarkWood,AtFixture-Face*69.+Up*166.,{24,292,101},Yaw);
            for(int S:{-1,1}){
                const auto Post=AtFixture+Face*72.+B*(S*139.);
                Tube(F::Brass,Post+Up*113,Post+Up*247,7);
            }
            Box(F::Walnut,AtFixture+Up*251.,{193,324,24},Yaw);
            Box(Accent,AtFixture+Face*98.+Up*247.,{8,324,45},Yaw);
            Lettering(TEXT("LOST PROPERTY"),AtFixture+Face*105.+Up*247.,Face.Rotation().Yaw,20,White);
            Box(F::Cream,AtFixture+Face*23.+B*81.+Up*132.,{37,42,34},Yaw);
            Box(F::Tobacco,AtFixture-Face*10.-B*65.+Up*136.,{54,68,42},Yaw);
        }else{
            Box(F::Oak,AtFixture+Up*46.,{149,51,12},Yaw,true);
            Box(F::Walnut,AtFixture+B*23.+Up*69.,{149,8,40},Yaw);
            for(int S:{-1,1})Box(F::Steel,AtFixture+A*(S*53.)+Up*23.,{12,36,45},Yaw);
        }
    }
    if(IsBay){
        const auto Face=-A*R.RailBuffer;
        const auto Board=At(R.RailBuffer*U*.72,V*.51,FMath::Min(H-119.,378.));
        Box(F::Coal,Board,{25,521,175},Yaw);
        Box(Accent,Board+Face*16.+Up*61.,{5,519,32},Yaw);
        Lettering(TEXT("TERMINAL    /    DEPARTURES"),Board+Face*22.+Up*61.,Face.Rotation().Yaw,20,White);
        const auto* Outbound=Terminus(Layout,R,-R.RailBuffer);
        const FString Nameplate=Outbound?MotelAtlas::StationName(*Outbound).ToUpper():TEXT("LOCAL");
        Lettering(*FString::Printf(TEXT("%02d      LOCAL      %s"),PlatformNumber(R,false),*Nameplate),
            Board+Face*16.+Up*17.,Face.Rotation().Yaw,18,Amber);
        Lettering(TEXT("          ALL STATIONS"),Board+Face*16.-Up*23.,Face.Rotation().Yaw,12,White);
        for(int S:{-1,1}){
            const auto Brace=Board+B*S*216.;Tube(F::Steel,Brace+Up*86.,Brace+Up*(H-Board.Z),6.);
        }
    }
    // The island has a high lantern vault. The bay uses a transverse terminal truss.
    for(double X=-U+185.;X<U;X+=IsBay?334.:466.){
        const double Y=IsIsland?Track:0.;
        if(IsIsland){
            Tube(F::Steel,At(X,-V,H-155.),At(X,Y,H-15.),20);
            Tube(F::Steel,At(X,Y,H-15.),At(X,V,H-131.),20);
        }else{
            Part(F::Steel,X,0,H-29.,22,2*V,43.);
            if(IsBay)for(int S:{-1,1})Tube(F::Brass,At(X,S*V*.76,H-128.),At(X,S*V*.48,H-25.),8);
        }
    }
    const double SignY=IsIsland?(Near-V)*.5:V*.20;
    const auto Flag=At(-U*.60,SignY,IsIsland?282:340);
    // The imported signs include example lettering. Overlay both faces with
    // the actual service here, retaining the housing and hanging hardware.
    const bool Flip=(R.DistrictSeed&1)!=0;
    const double HalfH=Flip?48.:24.,HalfW=Flip?127.5:81.;
    const double Hanger=Flip?92.:56.;
    Indoor(TEXT("Transit"),Flip?TEXT("DepartureFlipBoard"):TEXT("PlatformBladeSign"),
        Flag-Up*HalfH,Yaw.Yaw,{12.,258.,142.},0.,1.f);
    for(int S:{-1,1}){const FVector Face=A*S;
        const auto Caption=FString::Printf(TEXT("%d   %s"),PlatformNumber(R,Underpass),IsBay?TEXT("TERMINATING"):IsIsland?TEXT("ISLAND"):TEXT("PLATFORM"));
        Box(F::Petrol,Flag+Face*6.,{2.,2.*HalfW+1.,2.*HalfH+1.},Yaw);
        Box(Accent,Flag+Face*7.-Up*(HalfH-2.),{1.,2.*HalfW,4.},Yaw);
        Lettering(*Caption,Flag+Face*8.+Up*(HalfH*.39),Face.Rotation().Yaw,Flip?21:14,White);
        Lettering(*FString::Printf(TEXT("B%d   %s"),1+R.RailLevel,*FString(Name(R.RailLine)).ToUpper()),Flag+Face*8.-Up*(HalfH*.38),Face.Rotation().Yaw,Flip?16:12,Amber);
        Tube(F::Steel,Flag+B*(S*Hanger)+Up*(Flip?91.:69.),Flag+B*(S*Hanger)+Up*(H-Flag.Z),4);
    }
    for(int S:{-1,1}){
        const double Y=IsIsland?(S<0?Near-93.:Far+110.):S*V*.56;
        Part(F::Steel,0,Y,H-54.,2*U,31,31);
        Part(F::Bulb,0,Y,H-72.,2*U-31.,17,4);
        const int Lights=R.MetroTheme>=0?FMath::CeilToInt(2.*U/1850.):3;
        for(int J=0;J<Lights;++J){
            const double X=-U+(J+.5)*2.*U/Lights;
            Lamp(At(X,Y,H*.63),IsBay?FColor(243,215,166):FColor(233,234,217),780.f,1800.f);
        }
    }
}

