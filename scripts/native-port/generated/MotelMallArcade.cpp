#include "MotelRoom.h"
#include "MotelRetailWindows.h"

namespace
{
    // One cinema street elevation per property. The approach and the in-game
    // verification camera use the same facade and face the marquee head-on.
    FIntPoint CinemaFront(const FMotelLayout& L)
    {
        FIntPoint Best(INDEX_NONE,INDEX_NONE);
        double Score=-DBL_MAX;
        for(int I=0;I<L.Rooms.Num();++I)
        {
            const auto& R=L.Rooms[I];
            if(R.MallZone!=2)continue;
            for(int Side=0;Side<4;++Side)
            {
                if(L.AdjacentShoppingArea(I,Side)!=INDEX_NONE)continue;
                const auto N=FMotelLayout::Normal(Side);
                const double S=N.Dot(R.MallAlong)*50000.+(Side<2?R.Half.Y:R.Half.X);
                if(S>Score){Score=S;Best={I,Side};}
            }
        }
        return Best;
    }
}

void AMotelRoom::BuildArcadeEnvelope(int32 Index)
{
    using F=EFinish;
    const auto& R=Layout.Rooms[Index];
    const auto& Plan=Interiors[Index];
    const FIntPoint Cinema=CinemaFront(Layout);
    BuildingAt=R.Center;
    MotelRetail::FWindows Windows;
    for(int Side=0;Side<4;++Side)
    {
        const FVector N=FMotelLayout::Normal(Side),T=FMotelLayout::Tangent(Side);
        const double Edge=Side<2?R.Half.X:R.Half.Y,Span=Side<2?R.Half.Y:R.Half.X;
        const int Neighbor=Layout.AdjacentShoppingArea(Index,Side);
        const bool External=Neighbor==INDEX_NONE;
        const double Delta=External?0.:Layout.Rooms[Neighbor].Center.Z-R.Center.Z;
        // This is the central architectural contract: two public floor plates at
        // the same height have no architectural object or collision between them.
        if(!External && FMath::Abs(Delta)<1.)continue;
        const bool Screen=Cinema.X==Index && Cinema.Y==Side;
        const auto At=[&](double U,double D,double Z){return N*(Edge+D)+T*U+FVector(0,0,Z);};
        const auto Beam=[&](F K,double U,double D,double Z,double Length,double Depth,double H,bool Solid=false){
            if(Length>.01)Box(K,At(U,D,Z),Side<2?FVector(Depth,Length,H):FVector(Length,Depth,H),FRotator::ZeroRotator,Solid);
        };
        const int Link=Layout.PassageOn(Index,Side);
        const auto SplitAtEscalator=[&](auto&& Build)
        {
            if(Link==INDEX_NONE){Build(-Span,Span);return;}
            const auto& P=Layout.Passages[Link];
            const double Along=((P.A==Index?P.MouthA:P.MouthB)-R.Center).Dot(T);
            Build(-Span,Along-P.HalfWidth-9.);
            Build(Along+P.HalfWidth+9.,Span);
        };
        const auto Rail=[&](double Lo,double Hi)
        {
            const double W=Hi-Lo,M=(Lo+Hi)*.5;
            if(W<=1.)return;
            Beam(F::Cream,M,-5,14,W,22,28,true);
            Beam(F::Brass,M,-6,103.,W,7,5);
            Beam(F::Petrol,M,-6,108.,W,11,7,true);
            Beam(F::Steel,M,-7,11.,W,12,5.);
            const int Panels=FMath::Max(1,FMath::RoundToInt(W/111.));
            for(int I=0;I<Panels;++I)
            {
                const double Left=FMath::Lerp(Lo,Hi,double(I)/Panels),Right=FMath::Lerp(Lo,Hi,double(I+1)/Panels);
                Beam(F::Steel,Left+2,-5,65.,3.5,7,83.);
                for(int J=1;J<=6;++J)
                    Beam(F::Petrol,FMath::Lerp(Left,Right,J/7.),-6,65.,2.3,3.2,77.);
            }
            // The many narrow balusters share one collision primitive. Its top
            // coincides with the visible handrail.
            auto* Guard=NewObject<UBoxComponent>(this);Guard->SetupAttachment(RootComponent);
            Guard->SetRelativeLocation(R.Center+At(M,-6,54.));Guard->SetMobility(EComponentMobility::Static);
            Guard->SetBoxExtent(Side<2?FVector(5,W*.5,54):FVector(W*.5,5,54));
            Guard->SetCollisionResponseToAllChannels(ECR_Ignore);Guard->SetCollisionResponseToChannel(ECC_Pawn,ECR_Block);
            Guard->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);Guard->SetCanEverAffectNavigation(false);
            Guard->SetGenerateOverlapEvents(false);AddInstanceComponent(Guard);Guard->RegisterComponent();
        };
        if(!External && Delta<0.)
        {
            SplitAtEscalator(Rail);
            continue;
        }
        // Group tenant frontage by trade and by location along the whole street.
        // Continuous canopy soffits and parapets are shared even at service bays.
        const EFinish Colors[]={F::Petrol,F::Jade,F::Walnut,F::Maroon,F::Teal,F::Tobacco,F::Rust,F::DarkWood};
        // Each group of nine catalog entries is a real retail trade. Its frontage
        // mix stays related even where another tenant shares the same long arcade.
        constexpr int Trades[][4]={{4,5,5,0},{5,5,4,0},{1,1,7,3},{2,2,0,1},
            {2,5,0,1},{6,6,5,3},{3,3,1,7},{0,0,7,1},{4,4,0,5},{2,6,7,0},
            {5,7,1,0},{0,3,5,4},{2,4,7,0}};
        const int Trade=FMath::Clamp(R.District/9,0,12);
        const int Phase=(uint32(LayoutSeed)>>4)%8;
        const double Datum=R.Center.Dot(T);
        bool HasPad=false;
        TArray<FVector2D> Pads;
        for(const auto* Pad:{&Plan.StationPad,&Plan.GunPad,&Plan.ExpeditionPad})if(Pad->IsSet())
        {
            const auto& P=Pad->GetValue();
            if(FRotator(0,P.Yaw,0).RotateVector(FVector::RightVector).Dot(N)<.99)continue;
            const double U=(P.Center-R.Center).Dot(T);HasPad=true;
            Pads.Emplace(FMath::Max(-Span,U-139.),FMath::Min(Span,U+139.));
        }
        TArray<FVector2D> Services;
        for(const auto& Door:Layout.Entrances)if(Door.Room==Index && Door.Side==Side)
            Services.Emplace(Door.Offset-77.,Door.Offset+77.);
        if(External && R.MallZone==6 && !Screen && !HasPad && Services.IsEmpty())
        {
            Rail(-Span,Span);
            Beam(F::Plaster,0,12.,-R.Center.Z*.5,2*Span,23.,R.Center.Z);
            continue;
        }
        const double Height=External?(Screen?397.:346.):Delta;
        const double Back=External?416.:21.;
        const auto Shell=[&](double Lo,double Hi)
        {
            const double W=Hi-Lo,M=(Lo+Hi)*.5;
            if(W<=1.)return;
            // Full-depth buildings on the perimeter read as occupied shops from
            // upper galleries. Their staff doors retain the existing service pocket.
            if(External)
            {
                const double Base=-R.Center.Z-243.;
                Beam(F::Plaster,M,Back-9.,(Height+Base)*.5,W,18.,Height-Base);
                Beam(F::Steel,M,Back*.5,Height+1.,W,Back,7.);
                Beam(F::Cream,M,Back-8.,Height+10.,W,13.,19.);
                for(double E:{Lo+6.,Hi-6.})Beam(F::Plaster,E,Back*.5,(Height+Base)*.5,12.,Back,Height-Base);
                Beam(F::Plaster,M,2.,Base*.5,W,18.,-Base);
            }
            Beam(F::Cream,M,3.,(Height+241.)*.5,W,16.,Height-241.);
            Beam(F::Cream,M,2.,Height-8.,W,26.,16.);
            Beam(F::Brass,M,-11.,Height-17.,W,2.,2.);
            // Continuous cantilever above the glass and staff bays.
            Beam(F::Petrol,M,-59.,240.,W,127.,9.);
            Beam(F::Cream,M,-57.,234.,W,120.,2.5);
            Beam(F::Brass,M,-120.,242.,W,5.,9.);
            // Deep reveals and return pieces make the canopy plausible without
            // planting a column in the player's horde route.
            const int Brackets=FMath::Max(1,FMath::RoundToInt(W/340.));
            for(int K=0;K<Brackets;++K)
            {
                const double A=Lo+W*(K+.5)/Brackets;
                Pipe(F::Steel,At(A,-3,284.),At(A,-111,246.),3.8);
                Beam(F::Cream,A,-84.,231.,26.,13.,2.);
            }
        };
        if(External)Shell(-Span,Span);else SplitAtEscalator(Shell);

        struct FCut{double Low,High;bool Service;};
        TArray<FCut> Cuts;
        for(auto P:Pads)Cuts.Add({P.X,P.Y,false});
        for(auto P:Services)Cuts.Add({P.X,P.Y,true});
        if(Plan.Shop.IsSet() && Plan.Shop->BackWall==Side)
        {
            const auto& Shop=Plan.Shop.GetValue();
            const double Mid=(Shop.Center-R.Center).Dot(T);
            Cuts.Add({Mid-Shop.W,Mid+Shop.W,false});
        }
        if(Link!=INDEX_NONE)
        {
            const auto& Gate=Layout.Passages[Link];
            const double AtGate=((Gate.A==Index?Gate.MouthA:Gate.MouthB)-R.Center).Dot(T);
            Cuts.Add({AtGate-Gate.HalfWidth-9.,AtGate+Gate.HalfWidth+9.,false});
        }
        Cuts.Sort([](const FCut& A,const FCut& B){return A.Low<B.Low;});
        TArray<FVector2D> Runs;
        double Cursor=-Span;
        for(const auto& C:Cuts)
        {
            const double Low=FMath::Clamp(C.Low,-Span,Span),High=FMath::Clamp(C.High,-Span,Span);
            if(Low>Cursor)Runs.Emplace(Cursor,Low);
            Cursor=FMath::Max(Cursor,High);
        }
        if(Cursor<Span)Runs.Emplace(Cursor,Span);
        for(auto P:Pads)
        {
            if(P.Y<=P.X)continue;
            const double A=(P.X+P.Y)*.5,W=P.Y-P.X;
            Beam(F::TileAlt,A,2.,119.5,W,18.,239.,true);
            Beam(F::Petrol,A,-8.,226.,W,4.,12.);
            for(double V:{P.X+6,P.Y-6})Beam(F::Brass,V,-7.,109.,3.4,2.,193.);
        }
        for(auto P:Services)
        {
            const double C=(P.X+P.Y)*.5;
            Beam(F::Steel,C,0,229.,155.,22.,23.,true);
            Lettering(TEXT("STAFF"),At(C,-13,229.),(-N).Rotation().Yaw,10.,FColor(237,224,191));
        }
        // The porcelain poster cases belong to the cinema's widest uninterrupted
        // lobby bay. The pair flanks its glazed double doors at walking eye height.
        const FVector2D* PosterRun=nullptr;
        if(Screen)for(const auto& V:Runs)if(!PosterRun || V.Y-V.X>PosterRun->Y-PosterRun->X)PosterRun=&V;
        for(const auto& P:Runs)
        {
            const double W=P.Y-P.X,C=(P.X+P.Y)*.5;
            if(W<1.)continue;
            if(Screen)
            {
                // Fluted marble and a continuous brass dado run behind the entrance.
                const bool Lobby=&P==PosterRun && W>=258.;
                const double DoorSpan=Lobby?FMath::Clamp(W*.48,94.,446.):0.;
                const double Portal=DoorSpan*.5;
                for(int S:{-1,1})
                {
                    const double L=(W-DoorSpan)*.5,Mid=C+S*(Portal+L*.5);
                    Beam(F::Cream,Mid,3.,119.,L,16.,238.,true);
                    Beam(F::Maroon,Mid,-8.,30.,L,9.,60.);
                    Beam(F::Brass,Mid,-12.,62.,L,4.,3.);
                    const int Piers=FMath::FloorToInt(L/214.);
                    for(int J=0;J<Piers;++J)
                    {
                        const double U=C+S*(Portal+L-(J+.28)*L/Piers);
                        Beam(F::TileAlt,U,-14,113.,31,17,226.);
                        for(int Bar:{-1,0,1})Beam(F::Brass,U+8.*Bar,-23.,115.,2,2,189.);
                    }
                }
                if(!Lobby)continue;
                // Real depth behind the glazed entry. The door frames, transom and
                // push bars sit in front of a lit physical lobby and ticket counter.
                Beam(F::Walnut,C,145.,125.,DoorSpan+12.,12.,250.);
                Beam(F::Cream,C,62.,231.,DoorSpan+12.,157.,12.);
                Beam(F::Maroon,C,64.,1.4,DoorSpan+10.,163.,3.);
                Beam(F::Brass,C,-14.,2.5,DoorSpan+13.,10.,4.);
                for(int S:{-1,1})
                {
                    Beam(F::Walnut,C+S*(Portal+1.),62.,116.,8.,162.,232.);
                    Beam(F::Brass,C+S*(Portal+7.),-10.,113.,8.,18.,225.);
                }
                Beam(F::Maroon,C,119.,98.,DoorSpan-14.,26.,57.);
                Beam(F::Oak,C,111.,128.,DoorSpan-8.,42.,7.);
                Beam(F::Cream,C,137.,163.,DoorSpan-16.,6.,37.);
                Lettering(TEXT("T O N I G H T"),At(C,132.,165.),(-N).Rotation().Yaw,14.,FColor(86,49,45));
                const int Doors=FMath::Clamp(2*FMath::FloorToInt(DoorSpan/138.),2,6);
                const double DW=DoorSpan/Doors;
                for(int K=0;K<Doors;++K)
                {
                    const double M=C-Portal+DW*(K+.5);
                    Beam(F::Petrol,M-DW*.5+2.,-7.,114.,4.,8.,224.);
                    Beam(F::Brass,M-DW*.5+6.,-12.,117.,2.5,4.,184.);
                    Beam(F::Petrol,M,-8.,200.,DW,9.,5.);
                    Beam(F::Brass,M,-11.,17.,DW-5.,4.,14.);
                    Beam(F::Brass,M,-15.,93.,DW-9.,5.,4.);
                    const double Handle=M+(K%2?-1:1)*DW*.29;
                    Beam(F::Brass,Handle,-19.,99.,3.2,6.,25.);
                }
                // A clear glazed door has physical collision across its empty pane.
                auto* Glazing=NewObject<UBoxComponent>(this);Glazing->SetupAttachment(RootComponent);
                Glazing->SetRelativeLocation(R.Center+At(C,-6.,112.));Glazing->SetMobility(EComponentMobility::Static);
                Glazing->SetBoxExtent(Side<2?FVector(3,Portal,112):FVector(Portal,3,112));
                Glazing->SetCollisionProfileName(TEXT("BlockAll"));Glazing->SetGenerateOverlapEvents(false);
                Glazing->SetCanEverAffectNavigation(false);AddInstanceComponent(Glazing);Glazing->RegisterComponent();
                Beam(F::Petrol,C,-10.,223.,DoorSpan+14.,11.,8.);
                const double FrameWidth=FMath::Min(84.,FMath::Max(43.,(W-DoorSpan)*.32));
                const double Offset=FMath::Min(W*.5-FrameWidth*.5-5.,Portal+FrameWidth*.5+31.);
                const TCHAR* Prints[]={TEXT("/Game/Motel/Mall/LastShowing.LastShowing"),TEXT("/Game/Motel/Mall/SecondFeature.SecondFeature")};
                for(int K=0;K<2;++K)
                {
                    const int S=K?1:-1;
                    const double M=C+S*Offset;
                    Beam(F::Petrol,M,-19.,126,FrameWidth+13.,16.,FrameWidth*1.5+17.);
                    FerryPrint(Prints[K],At(M,-29.,126),-N,FrameWidth,FrameWidth*1.5);
                    const double Sconce=C+S*(Portal-13.);
                    Shape(Ball,F::Bulb,At(Sconce,54.,206.),{23.,23.,21.});
                    Pipe(F::Brass,At(Sconce,54.,216.),At(Sconce,54.,226.),2.8);
                    Lamp(At(Sconce,40.,178.),FColor(255,211,154),87.,340.,false)->SetMaxDrawDistance(4800.);
                    Beam(F::Cream,M,-128.,232.,46.,18.,3.);
                    Lamp(At(M,-106.,166.),FColor(253,213,169),72.,365.,false)->SetMaxDrawDistance(5000.);
                }
                continue;
            }

            Beam(F::Cream,C,5.,118.5,W,17.,237.,true);
            if(W<164.){Beam(F::TileAlt,C,-7.,24.,W,6.,48.);continue;}
            const int Bays=FMath::Max(1,FMath::RoundToInt(W/590.));
            const double Bay=W/Bays;
            for(int K=0;K<Bays;++K)
            {
                const double M=P.X+Bay*(K+.5),DWidth=FMath::Min(88.,Bay*.21);
                const double Pane=Bay-DWidth-23.,WindowAt=M-DWidth*.5;
                const double DoorAt=M+Bay*.5-10.-DWidth*.5;
                const int Address=FMath::FloorToInt((Datum+M)/550.);
                const int Tenant=Trades[Trade][(Phase+FMath::Abs(Address+Side)+(R.District%9))%4];
                const F Color=Colors[Tenant];
                Beam(Color,M,-7.5,255.,Bay-4.,8.,42.);
                Beam(F::Steel,WindowAt,-10.,123.,Pane+7.,10.,190.);
                Windows.Display(Tenant,At(WindowAt,-15.8,123.),-N,Pane,183.);
                Beam(F::Steel,WindowAt+Pane*.25,-19.,123.,4,5,186.);
                Beam(F::Steel,WindowAt,-19.,182.,Pane,5,2.5);
                Beam(F::TileAlt,WindowAt,-17.,26.,Pane+11.,19.,8.);
                Beam(F::Petrol,DoorAt,-10.,101.,DWidth-2.,11.,199.);
                Beam(F::BlueGlass,DoorAt,-17.,111.,DWidth-12.,3.,168.);
                Beam(F::Brass,DoorAt+DWidth*.30,-21.,97.,2.5,6.,26.);
                Beam(F::Brass,DoorAt,-18.,21.,DWidth-10.,2.,9.);
                const TCHAR* Sign=MotelRetail::Tenants[Tenant][FMath::Abs(Address+Phase)%3];
                Lettering(Sign,At(M,-12.5,258),(-N).Rotation().Yaw,FMath::Min(25.,(Bay-13.)/(FCString::Strlen(Sign)*.80)),FColor(247,231,201),.48);
                if(Bay>295. && (K&1)==0)
                    Lamp(At(M,-93.,213.),FColor(247,203,156),32.,365.,false)->SetMaxDrawDistance(4300.);
            }
        }
        if(Screen)
        {
            const double W=FMath::Min(2.*Span-45.,850.);
            const double Center=PosterRun?(PosterRun->X+PosterRun->Y)*.5:0.;
            const double M=FMath::Clamp(Center,-Span+W*.5+7.,Span-W*.5-7.);
            LandmarkViews.Add(Index,{R.Center+At(Center+94.,-FMath::Min(1005.,Edge*1.4),0),R.Center+At(M,0,176.)});
            Beam(F::Maroon,0,-13.,321.,2.*Span,15.,142.);
            for(double Z:{269.,280.,376.})Beam(F::Brass,0,-24.,Z,2.*Span,6.,3.);
            Beam(F::Petrol,M,-98.,289.,W+30.,212.,13.);
            Beam(F::Cream,M,-93.,281.,W+14.,208.,4.);
            for(double H:{-52.,-107.,-161.})Beam(F::Bulb,M,H,277.5,W-79.,3.5,2.);
            Beam(F::Cream,M,-190.,312.,W,18.,63.);
            for(double Z:{282.,341.})Beam(F::Brass,M,-199.,Z,W+10.,9.,6.);
            Lettering(TEXT("P A L M   P I C T U R E   H O U S E"),At(M,-201.,315.),(-N).Rotation().Yaw,FMath::Min(32.,W/28.),FColor(74,37,35));
            for(double U=-W*.5+13.;U<W*.5;U+=37.)
                Beam(F::Bulb,M+U,-202.,286.,3.,3.,3.);
        }
    }
    Windows.Install(this,Index,R.Center);
}
