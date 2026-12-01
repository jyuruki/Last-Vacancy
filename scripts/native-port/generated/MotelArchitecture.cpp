#include "MotelRoom.h"
#include "MotelDestination.h"


void AMotelRoom::SectionWalls(int Room,bool Lobby)
{
    using F=EFinish;const auto& R=Layout.Rooms[Room];
    const bool Outdoors=R.Module==FMotelLayout::Court||R.Module==FMotelLayout::Pool;
    const bool Ferry=R.Module>=FMotelLayout::DepartureHall;
    F Upper=Outdoors?F::Petrol:R.Module==FMotelLayout::IceHouse?F::BlueGlass:R.Module==FMotelLayout::Generator?F::Dust:F::Plaster;
    F Lower=R.Module==FMotelLayout::Workshop?F::Rust:R.Module==FMotelLayout::Guest?F::Maroon:F::Teal;
    const auto* Design=FMotelLayout::IsDistrict(R.Module)?&MotelDestination::DesignForModule(R.Module,R.District):nullptr;
    const F WingBand[]={F::Walnut,F::Jade,F::Maroon,F::Petrol,F::Rust,F::Tobacco};
    if(Design){Upper=MotelDestination::Outside(Design->Building)?F::Dust:R.Module==FMotelLayout::FerryWing?F::Cream:F::Plaster;Lower=WingBand[R.District%6];}
    if(Ferry)
    {
        switch(R.Module)
        {
            case FMotelLayout::DepartureHall:Upper=F::Cream;Lower=F::Maroon;break;
            case FMotelLayout::Baggage:Upper=F::Dust;Lower=F::Petrol;break;
            case FMotelLayout::ShorePower:Upper=F::BlueGlass;Lower=F::Steel;break;
            case FMotelLayout::MailShed:Upper=F::Walnut;Lower=F::DarkWood;break;
            case FMotelLayout::Customs:Upper=F::Jade;Lower=F::Walnut;break;
            case FMotelLayout::Boarding:Upper=F::Petrol;Lower=F::Steel;break;
        }
    }
    // Pick the same section of blank wall before any client builds suite doors.
    // The authoritative station will reuse this named reservation when it spawns.
    FWallMount Purchase{};
    const bool CourtRack=R.Module==FMotelLayout::Court &&
        ReserveWall(Room,TEXT("WallMarksman"),3,-420.*R.Half.X/770.,88.,65.,158.,0.,Purchase);
    struct FCut{float Mid,Half,Top;int Kind;int Target;};
    for(int S=0;S<4;++S)
    {
        if(R.Module==FMotelLayout::Boarding && S==1)continue;
        const bool X=S<2;const FVector N=FMotelLayout::Normal(S),T=FMotelLayout::Tangent(S);
        const double Edge=X?R.Half.X:R.Half.Y,Span=X?R.Half.Y:R.Half.X;
        const auto CoversPurchase=[&](double Lo,double Hi)
        {
            return CourtRack && Purchase.Side==S && Lo<Purchase.Along+Purchase.Half+6. && Hi>Purchase.Along-Purchase.Half-6.;
        };
        // The same pad is present in the plan on every peer. Leave this patch
        // of wall available for a machine; signs and windows use the other bays.
        const auto CrossesBay=[&](double Along,double Width)
        {
            if(!Design)return false;
            for(const auto* Pad:{&Interiors[Room].StationPad,&Interiors[Room].GunPad,&Interiors[Room].ExpeditionPad})if(Pad->IsSet()){
                const auto& Bay=Pad->GetValue();const FVector Back=FRotator(0,Bay.Yaw,0).RotateVector(FVector::RightVector);
                if(FVector::DotProduct(Back,N)>.99 && FMath::Abs(Along-FVector::DotProduct(Bay.Center-R.Center,T))<103.+Width*.5)return true;
            }
            return false;
        };
        auto Beam=[&](F K,double Depth,double Along,double Z,double Thick,double Length,double H,bool Solid=false)
        {
            if(Length<=.001 || H<=.001)return;
            Box(K,N*Depth+T*Along+FVector(0,0,Z),X?FVector(Thick,Length,H):FVector(Length,Thick,H),FRotator::ZeroRotator,Solid);
        };
        bool Dressed=false;
        auto Entire=[&](double L,double H)
        {
            const double W=H-L,C=(L+H)*.5;if(W<.1)return;
            Beam(Upper,Edge-10,C,R.Height*.5,20,W,R.Height,true);
            Beam(Lower,Edge-21,C,45,4,W,90);Beam(F::DarkWood,Edge-25,C,6,9,W,12);
            if(CoversPurchase(L,H))
            {
                const double Left=FMath::Clamp(Purchase.Along-Purchase.Half-6.,L,H);
                const double Right=FMath::Clamp(Purchase.Along+Purchase.Half+6.,L,H);
                Beam(F::Walnut,Edge-24,(L+Left)*.5,93,8,Left-L,6);
                Beam(F::Walnut,Edge-24,(Right+H)*.5,93,8,H-Right,6);
            }
            else Beam(F::Walnut,Edge-24,C,93,8,W,6);
            if(Design)
            {
                using B=MotelDestination::EBuilding;
                const bool ArtWall=!Dressed && S==(R.District%4) && W>378. && !CrossesBay(C,173.);
                if(ArtWall)
                {
                    const bool Port=R.Module==FMotelLayout::FerryWing;
                    const TCHAR* RoadArt[]={TEXT("/Game/Motel/Signs/Western.Western"),TEXT("/Game/Motel/Signs/BlueRibbon.BlueRibbon"),
                        TEXT("/Game/Motel/Signs/Owl.Owl"),TEXT("/Game/Motel/Signs/Service.Service")};
                    const TCHAR* PortArt[]={TEXT("Orison"),TEXT("PilotChart"),TEXT("MailRoutes"),TEXT("ShoreCircuit")};
                    const double High=FMath::Clamp(R.Height*.57,188.,288.);
                    FerryPrint((Port?PortArt:RoadArt)[R.District%4],N*(Edge-27.)+T*C+FVector(0,0,High),-N,173.,95.);
                    Dressed=true;
                    return;
                }
                if(Design->Building==B::Shed || Design->Building==B::Vault || Design->Building==B::Loft)
                {
                    for(double Along=L+66.;Along<H-35.;Along+=149.)Beam(Design->Building==B::Loft?F::Oak:F::Steel,Edge-24,Along,(R.Height+178.)*.5,8,7,R.Height-178.);
                    Beam(Lower,Edge-26,C,R.Height-15.,12,W,15.);
                }
                else if(MotelDestination::Outside(Design->Building))
                {
                    Beam(F::Oak,Edge-16,C,R.Height+4.,29,W,8.);
                    for(double Along=L+78.;Along<H-63.;Along+=192.){
                        if(CrossesBay(Along,98.))continue;
                        Beam(F::Walnut,Edge-25,Along,187,8,97,64);Beam(F::BlueGlass,Edge-30,Along,188,4,86,54);
                        Beam(F::Cream,Edge-33,Along,188,3,3,52);Beam(F::Oak,Edge-33,Along,174,3,85,3);}
                }
                else if(W>175.)
                {
                    for(double Along=L+125.;Along<H-104.;Along+=390.){
                        if(CrossesBay(Along,Design->Building==B::Hall?186.:65.))continue;
                        if(Design->Building==B::Hall){
                            const double High=FMath::Min(284.,R.Height-76.);
                            Beam(Lower,Edge-24,Along,High,8,186,93);Beam(F::BlueGlass,Edge-30,Along,High,4,173,78);
                            for(int Bar:{-1,1})Beam(F::Brass,Edge-33,Along+Bar*28,High,3,3.2,77);
                            Beam(F::Steel,Edge-33,Along,High+19,3,172,3);}
                        else{Beam(F::Walnut,Edge-24,Along,172,5,65,43);Beam(F::Dust,Edge-28,Along,172,3,56,35);
                            Beam(Lower,Edge-30,Along,168,2,41,8);}}
                    Beam(F::Brass,Edge-23,C,R.Height-38.,5,W,3.);
                }
                return;
            }
            if(Ferry)
            {
                const bool Timber=R.Module==FMotelLayout::MailShed,Industrial=R.Module==FMotelLayout::ShorePower || R.Module==FMotelLayout::Baggage;
                if(Timber)
                {
                    for(double Z=122.;Z<R.Height-10.;Z+=22.)Beam(F::DarkWood,Edge-20.9,C,Z,2.4,W,2.1);
                    for(double Y=L+55.;Y<H-20.;Y+=221.)Beam(F::Tobacco,Edge-22.,Y,R.Height*.53,7,8,R.Height*.9);
                }
                else if(Industrial)
                {
                    for(double Y=L+48.;Y<H-12.;Y+=105.)
                        Beam(F::Steel,Edge-21.5,Y,(R.Height+180.)*.5,4,3,R.Height-180.);
                    for(double Z:{R.Height-98.,R.Height-86.,R.Height-73.})Beam(R.Module==FMotelLayout::ShorePower?F::Rust:F::Steel,Edge-29,C,Z,13,W,7);
                    for(double Y=L+30.;Y<H-12.;Y+=95.)Beam(F::Coal,Edge-32.,Y,R.Height-84.,5,7,38);
                }
                else if(R.Module==FMotelLayout::Customs)
                {
                    for(double Y=L+15;Y<H-7.;Y+=72.)Beam(F::DarkWood,Edge-24,Y,47,6,4,76.);
                    Beam(F::DarkWood,Edge-29.,C,197.,15,W,9.);
                    for(double Y=L+48.;Y<H-28.;Y+=196.)Beam(F::Petrol,Edge-22.,Y,(R.Height+204.)*.5,6,8,R.Height-204.);
                }
                else if(R.Module==FMotelLayout::DepartureHall)
                {
                    for(double Z:{R.Height-161.,R.Height-151.,R.Height-127.})Beam(F::Petrol,Edge-26.,C,Z,10,W,Z==R.Height-127.?12.:3.);
                    for(double Y=L+42.;Y<H-18.;Y+=182.)Beam(F::Brass,Edge-25.,Y,43.,7,3.4,67.);
                }
                return;
            }
            if(Lobby)for(double Y=L+20;Y<H-5;Y+=40)Beam(F::Petrol,Edge-24,Y,48,2,1.3,78);
            if(R.Module==FMotelLayout::Court)
            {
                // Stacked exterior motel walkways ring the motor court. Stop the
                // facades at each real passage and breach instead of covering it.
                Beam(F::Walnut,Edge-45,C,249,74,W,10);
                Beam(F::Dust,Edge-79,C,251,7,W,13);
                Beam(F::Steel,Edge-74,C,303,4,W,4);
                Beam(F::Brass,Edge-74,C,340,6,W,5);
                int Suite=0;
                for(double Y=L+113;Y<H-70;Y+=241,++Suite)
                {
                    for(double Z:{0.,250.})
                    {
                        if(Z==0. && CoversPurchase(Y-83.,Y+78.))continue;
                        Beam(F::DarkWood,Edge-26,Y-43,84+Z,9,73,168);
                        Beam(F::Petrol,Edge-33,Y-43,83+Z,5,64,157);
                        Beam(F::Brass,Edge-37,Y-63,79+Z,5,5,5);
                        Beam(F::Jade,Edge-38,Y-43,143+Z,2,23,9);
                        Beam(F::Walnut,Edge-24,Y+37,124+Z,10,69,58);
                        Beam(F::BlueGlass,Edge-30,Y+37,124+Z,4,60,49);
                        Beam(F::Tobacco,Edge-33,Y+20,124+Z,3,17,46);
                        Beam(F::Cream,Edge-33,Y+59,124+Z,3,11,46);
                        Beam(F::Steel,Edge-36,Y+39,122+Z,2,2,48);
                        Beam(F::Cream,Edge-40,Y-72,171+Z,6,11,15);
                    }
                    for(int Rail:{-71,-32,8,49})Beam(F::Steel,Edge-74,Y+Rail,295,3,4,89);
                    if(Suite%2==0 && !CoversPurchase(Y-83.,Y+78.))
                    {
                        Beam(F::Bulb,Edge-43,Y-72,171,3,7,10);
                        Lamp(N*(Edge-73)+T*(Y-72)+FVector(0,0,171),FColor(249,178,107),19,246);
                    }
                }
            }
            else if(Outdoors)
            {
                for(double Y=L+50;Y<H-44;Y+=164)
                {
                    Beam(F::Walnut,Edge-22,Y,194,7,82,66);Beam(F::BlueGlass,Edge-27,Y,194,4,74,59);
                    Beam(F::Steel,Edge-31,Y,194,4,2,58);
                    Beam(F::Steel,Edge-31,Y,188,4,74,2);
                }
            }
        };
        TArray<FCut,TInlineAllocator<4>> Cuts;
        const int E=Layout.PassageOn(Room,S);
        if(E!=INDEX_NONE)
        {
            const auto& P=Layout.Passages[E];const FVector Mouth=P.A==Room?P.MouthA:P.MouthB;
            const float Offset=FVector::DotProduct(Mouth-R.Center,T);
            Cuts.Add({Offset,P.HalfWidth,249,0,P.A==Room?P.B:P.A});
        }
        if(R.BaySide==S)Cuts.Add({R.BayOffset,R.BayHalf,FMath::Min(283.f,R.Height-12.f),1,0});
        for(const auto& H:Layout.Entrances)if(H.Room==Room && H.Side==S)Cuts.Add({H.Offset,73,H.Window?209.f:222.f,2,0});
        Cuts.Sort([](const auto& A,const auto& B){return A.Mid<B.Mid;});
        double Cursor=-Span;
        for(const auto& C:Cuts)
        {
            Entire(Cursor,C.Mid-C.Half);
            Beam(Upper,Edge-10,C.Mid,(R.Height+C.Top)*.5,20,2*C.Half,R.Height-C.Top,true);
            Beam(C.Kind==2?F::Coal:F::Walnut,Edge-22,C.Mid,C.Top,9,2*C.Half+8,7);
            for(int Sign:{-1,1})Beam(C.Kind==2?F::Coal:F::Walnut,Edge-20,C.Mid+Sign*(C.Half+2),C.Top*.5,12,5,C.Top);
            Cursor=C.Mid+C.Half;
        }
        Entire(Cursor,Span);Beam(F::Walnut,Edge-15,0,R.Height-8.,8,Span*2,13);
        if(R.Module==FMotelLayout::Court && S==0)
        {
            Beam(F::Coal,Edge-92,0,417,14,343,82);
            Beam(F::Maroon,Edge-102,0,417,7,331,71);
            for(int Mark:{-1,1})Beam(F::Neon,Edge-108,0,417+Mark*31,3,312,2);
            const FVector Sign=N*(Edge-110)+FVector(0,0,429);
            Lettering(TEXT("S U N D O W N"),Sign,0,31,FColor(255,219,173));
            Lettering(TEXT("M O T O R   I N N"),Sign-FVector(0,0,30),0,12,FColor(196,226,199));
            Lamp(N*(Edge-166)+FVector(0,0,402),FColor(254,154,94),54,455);
        }
    }
}

void AMotelRoom::BuildBay(int i)
{
    using F=EFinish;const auto& R=Layout.Rooms[i];const int S=R.BaySide;
    const bool X=S<2;const FVector N=FMotelLayout::Normal(S),T=FMotelLayout::Tangent(S),Origin=Layout.WallPoint(i,S,R.BayOffset);
    auto B=[&](F K,double d,double t,double z,double len,double width,double h,bool solid=false)
    {Box(K,Origin+N*d+T*t+FVector(0,0,z),X?FVector(len,width,h):FVector(width,len,h),FRotator::ZeroRotator,solid);};
    const double L=R.BayDepth,W=R.BayHalf,H=FMath::Min(278.,R.Height-20.);
    B(F::Tile,L*.5,0,-8,L+6,2*W+20,16,true);B(F::DarkWood,L*.5,0,H+5,L+8,2*W+24,10,true);
    for(int Side:{-1,1})
    {
        B(F::Plaster,L*.5,Side*(W+5),H*.5,L+10,10,H,true);
        B(F::Teal,L*.5,Side*(W-2),39,L,4,78);
    }
    B(F::Plaster,L,0,H*.5,14,2*W+21,H,true);B(F::Walnut,L-10,0,88,8,2*W,6);
    B(F::Petrol,L-12,0,169,6,2*W-54,100);
    for(int Side:{-1,1})B(F::BlueGlass,L-16,Side*W*.42,170,4,W*.76,85);
    FurnishBay(i);
}

void AMotelRoom::BuildEntrance(const FMotelLayout::FEntrance& E)
{
    using F=EFinish;const int S=E.Side;const bool X=S<2;
    const FVector Base=E.Threshold-FVector(0,0,90),N=FMotelLayout::Normal(S),T=FMotelLayout::Tangent(S);
    const auto At=[&](double D,double Y,double Z){return Base+N*D+T*Y+FVector(0,0,Z);};
    const auto B=[&](F K,double D,double Y,double Z,double Len,double W,double H,bool Solid=false)
    {Box(K,At(D,Y,Z),X?FVector(Len,W,H):FVector(W,Len,H),FRotator::ZeroRotator,Solid);};
    // The spawn is around the short return wall, inside a completely enclosed, unlit vestibule.
    const double Depth=E.Depth;
    const double PocketCenter=E.Hand*71.;
    B(F::Coal,Depth*.5,PocketCenter,-7,Depth+3,322,14,true);B(F::Coal,Depth*.5,PocketCenter,253,Depth+3,322,12,true);
    B(F::Coal,Depth-4,PocketCenter,126,13,322,253,true);
    B(F::Coal,3,E.Hand*151.5,126,6,149,253,true);
    B(F::Coal,Depth*.5,E.Hand*225,126,Depth,12,253,true);
    B(F::Coal,Depth*.5,-E.Hand*83,126,Depth,12,253,true);
    // Face the unused side inward so this chamber cannot occupy a neighboring walk.
    B(F::Coal,Depth*.255,E.Hand*78,126,Depth*.51,10,253,true);
    const bool Mall=FMotelLayout::IsMallSeed(LayoutSeed);
    for(int Side:{-1,1})B(Mall?F::Steel:F::Walnut,-19,Side*75,111,15,10,222);
    if(E.Window)
    {
        B(F::Petrol,0,0,19,22,146,38,true);B(Mall?F::Steel:F::Oak,-14,0,40,36,169,8);
        B(Mall?F::Steel:F::Walnut,-16,-59,130,8,13,157);B(Mall?F::Steel:F::Walnut,-14,55,167,9,17,72);
        B(Mall?F::Teal:F::Oak,-11,0,198,9,151,11);
        B(F::Steel,-23,-58,83,2,3,3);B(F::Steel,-23,55,180,2,3,3);
    }
    else
    {
        B(Mall?F::Petrol:F::DarkWood,-6,57,106,18,21,209);B(F::Brass,-18,56,101,7,4,11);
        B(F::Dust,-10,0,2,35,143,4);
    }
    // Keep players out, while sight and shot traces pass through the mouth.
    auto* Stop=NewObject<UBoxComponent>(this);Stop->SetupAttachment(RootComponent);
    Stop->SetMobility(EComponentMobility::Static);
    Stop->SetRelativeLocation(At(-3,0,123));Stop->SetBoxExtent(X?FVector(3,76,123):FVector(76,3,123));
    Stop->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);Stop->SetCollisionObjectType(ECC_WorldStatic);
    Stop->SetCollisionResponseToAllChannels(ECR_Ignore);Stop->SetCollisionResponseToChannel(ECC_Pawn,ECR_Block);
    Stop->SetGenerateOverlapEvents(false);Stop->SetCanEverAffectNavigation(false);
    AddInstanceComponent(Stop);Stop->RegisterComponent();
    Lamp(At(-128,-54,195),E.Window?FColor(112,170,200):FColor(225,137,88),E.Window?26.f:21.f,317);
}
