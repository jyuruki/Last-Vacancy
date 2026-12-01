#include "MotelRoom.h"
#include "MotelRetailWindows.h"

namespace
{
    // Clip the actual shop footprint to the strip occupied by the glass, sign,
    // awning and their trims. Projecting an entire diagonal lot onto the wall
    // would erase perfectly usable frontage beside its street-facing corner.
    bool HiddenBay(const FMotelInterior::FBuildingMass& Mass,FVector Center,FVector N,FVector T,
        double Edge,TPair<double,double>& Covered)
    {
        double Lo=MAX_dbl,Hi=-MAX_dbl;
        auto Include=[&](double Along){Lo=FMath::Min(Lo,Along);Hi=FMath::Max(Hi,Along);};
        for(int I=0;I<Mass.Footprint.Num();++I)
        {
            const FVector A=FVector(Mass.Footprint[I],0.)-Center;
            const FVector B=FVector(Mass.Footprint[(I+1)%Mass.Footprint.Num()],0.)-Center;
            const double DA=A.Dot(N)-Edge,DB=B.Dot(N)-Edge;
            if(DA>=-105. && DA<=27.)Include(A.Dot(T));
            for(double Boundary:{-105.,27.})
                if((DA<Boundary && DB>=Boundary)||(DB<Boundary && DA>=Boundary))
                    Include(FMath::Lerp(A.Dot(T),B.Dot(T),(Boundary-DA)/(DB-DA)));
        }
        if(Lo>Hi)return false;
        Covered={Lo-16.,Hi+16.};
        return true;
    }
}

void AMotelRoom::BuildMallWalls(int Room)
{
    if(FMotelLayout::IsOpenMallSeed(LayoutSeed)){BuildArcadeEnvelope(Room);return;}
    using F=EFinish;
    const auto& R=Layout.Rooms[Room];
    const auto& Plan=Interiors[Room];
    FRandomStream Random(uint32(R.DistrictSeed)^0x57a634ebu);
    MotelRetail::FWindows Windows;
    const int OpenSide=Random.RandRange(0,3),OtherOpen=(OpenSide+(Random.RandRange(0,1)?2:1))%4;
    int Tenant=Random.RandRange(0,7);
    // Low parapets give an actual view down into the other shopping streets.
    // Pawn-only guards keep even an elevated jump inside the playable floor plan.
    for(int Side=0;Side<4;++Side)
    {
        if(FMotelLayout::IsContinuousMallSeed(LayoutSeed) && BuildLegacyMallJoint(Room,Side))continue;
        const FVector N=FMotelLayout::Normal(Side),T=FMotelLayout::Tangent(Side);
        const double Edge=Side<2?R.Half.X:R.Half.Y,Span=Side<2?R.Half.Y:R.Half.X;
        const auto At=[&](double Along,double Depth,double Z){return N*(Edge+Depth)+T*Along+FVector(0,0,Z);};
        const auto Beam=[&](F Finish,double Along,double Depth,double Z,double Length,double Thick,double Height,bool Solid=false)
        {Box(Finish,At(Along,Depth,Z),Side<2?FVector(Thick,Length,Height):FVector(Length,Thick,Height),FRotator::ZeroRotator,Solid);};
        const int Link=Layout.PassageOn(Room,Side);
        const bool Incline=Link!=INDEX_NONE &&
            FMath::Abs(Layout.Passages[Link].MouthA.Z-Layout.Passages[Link].MouthB.Z)>50.;
        const bool SharedCourt=FMotelLayout::IsContinuousMallSeed(LayoutSeed) && Link!=INDEX_NONE && !Incline;
        const bool Terrace=Side==OpenSide || Side==OtherOpen;
        TArray<TPair<double,double>> Hidden;
        Hidden.Emplace(-Span,-Span+78.);
        Hidden.Emplace(Span-78.,Span);
        for(const auto& Mass:Plan.Masses)
        {
            TPair<double,double> Cover;
            if(HiddenBay(Mass,R.Center,N,T,Edge,Cover))Hidden.Add(Cover);
        }
        Hidden.Sort([](const auto& A,const auto& B){return A.Key<B.Key;});
        TArray<TPair<double,double>> Pads;
        for(const auto* Pad:{&Plan.StationPad,&Plan.GunPad,&Plan.ExpeditionPad})if(Pad->IsSet())
        {
            const auto& P=Pad->GetValue();
            if(FVector::DotProduct(FRotator(0,P.Yaw,0).RotateVector(FVector::RightVector),N)<.99)continue;
            const double Along=FVector::DotProduct(P.Center-R.Center,T);
            Pads.Emplace(Along-144.,Along+144.);
        }
        Pads.Sort([](const auto& A,const auto& B){return A.Key<B.Key;});
        const auto Boundary=[&](double Lo,double Hi)
        {
            const double W=Hi-Lo,C=(Lo+Hi)*.5;
            auto* Stop=NewObject<UBoxComponent>(this);Stop->SetupAttachment(RootComponent);
            Stop->SetMobility(EComponentMobility::Static);Stop->SetRelativeLocation(At(C,0,540)+R.Center);
            Stop->SetBoxExtent(Side<2?FVector(8,W*.5,540):FVector(W*.5,8,540));
            Stop->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);Stop->SetCollisionResponseToAllChannels(ECR_Ignore);
            Stop->SetCollisionResponseToChannel(ECC_Pawn,ECR_Block);Stop->SetCanEverAffectNavigation(false);
            Stop->SetGenerateOverlapEvents(false);AddInstanceComponent(Stop);Stop->RegisterComponent();
        };
        const auto Shopfront=[&](double Lo,double Hi)
        {
            if(Hi-Lo<.8)return;
            const double W=Hi-Lo,C=(Lo+Hi)*.5;
            if(Terrace)
            {
                if(SharedCourt)
                {
                    // Seat walls and planted islands define the edge of the public
                    // opening where the two courts meet at one paving level.
                    Beam(F::TileAlt,C,-19,24,W,38,48,true);
                    Beam(F::Cream,C,-19,50,W,40,5);
                    if(W>65.)
                    {
                        Beam(F::Walnut,C,-23,54,W-14.,24,2.);
                        const int Crowns=FMath::Max(1,FMath::RoundToInt(W/70.));
                        const double Pitch=(W-18.)/Crowns;
                        for(int I=0;I<Crowns;++I)
                        {
                            const FVector P=At(Lo+9.+Pitch*(I+.5),-22,67.+(I%3)*2.);
                            Shape(Ball,I%3?F::Jade:F::Petrol,P,{Pitch*1.01,32.,39.},T.Rotation());
                        }
                    }
                    return;
                }
                Beam(F::Plaster,C,-5,27,W,26,54,true);
                Beam(F::Cream,C,-5,55,W,31,6);
                Beam(F::Steel,C,-4,82,W,4,3);
                Beam(F::Brass,C,-4,108,W,6,5);
                const int Posts=FMath::Max(1,FMath::CeilToInt(W/118.));
                for(int I=0;I<=Posts;++I)Beam(F::Steel,FMath::Lerp(Lo+2.,Hi-2.,double(I)/Posts),-4,82,4,5,53);
                return;
            }
            const F Bands[]={F::Jade,F::Maroon,F::Petrol,F::Rust,F::Teal,F::Leather};
            const F Band=Bands[Random.RandRange(0,5)];
            const double H=Random.RandRange(354,475);
            Beam(F::Cream,C,-8,H*.5,W,22,H,true);
            Beam(F::DarkWood,C,-9,H+2,W,29,12);
            Beam(Band,C,-21,258,W,7,54);
            Beam(F::Tile,C,-22,16,W,6,32);
            if(W<173.)return;
            const int Bays=FMath::Max(1,FMath::RoundToInt(W/416.));
            const double BayWidth=W/Bays;
            for(int I=0;I<Bays;++I)
            {
                const int A=Tenant++%8;
                const double M=Lo+BayWidth*(I+.5),Pane=BayWidth-32.;
                const double Head=222.,Sill=35.,Z=(Head+Sill)*.5;
                Beam(F::Coal,M,-23,Z,Pane+7,6,Head-Sill+8);
                Windows.Display(A,At(M,-26.5,Z),-N,Pane,Head-Sill);
                for(double Y:{M-Pane*.5,M+Pane*.5,M+Pane*.17})Beam(F::Steel,Y,-28,Z,4,6,Head-Sill+5);
                Beam(F::Steel,M,-28,190,Pane,5,3);
                const int Style=Random.RandRange(0,2);
                if(Style==0)
                {
                    // Shallow striped fabric canopy, pitched down over the display.
                    const int Stripes=FMath::Max(3,FMath::RoundToInt(Pane/36.));
                    for(int J=0;J<Stripes;++J)
                    {
                        const double Y=M-Pane*.5+(J+.5)*Pane/Stripes;
                        const FVector Across=T*(Pane/Stripes);
                        const FVector Slope=N*56.+FVector(0,0,16.);
                        Box(J%2?Band:F::Cream,At(Y,-45,218),{Slope.Size(),Across.Size()+.05,5.},FRotationMatrix::MakeFromXZ(Slope,FVector::UpVector).Rotator());
                        Beam(J%2?Band:F::Cream,Y,-73,206,Pane/Stripes,3,9);
                    }
                }
                else if(Style==1)
                {
                    Beam(F::Steel,M,-41,230,Pane+9,42,8);
                    for(double Y:{M-Pane*.37,M+Pane*.37})Pipe(F::Brass,At(Y,-24,248),At(Y,-61,229),3.);
                }
                else
                {
                    for(double Y:{M-Pane*.46,M+Pane*.46})Beam(F::Brass,Y,-33,130,4,10,209);
                }
                const FString Sign=MotelRetail::Tenants[A][Random.RandRange(0,2)];
                Lettering(*Sign,At(M,-27,260),(-N).Rotation().Yaw,FMath::Min(26.,Pane/(Sign.Len()*.84)),FColor(252,230,187),.36);
                if(I==0 && W>360.)Lamp(At(M,-110,225),FColor(250,206,160),35,390);
            }
        };
        const auto Frontage=[&](double Start,double End)
        {
            double Cursor=Start;
            for(const auto& Cover:Hidden)
            {
                const double A=FMath::Max(Cursor,Cover.Key),B=FMath::Min(End,Cover.Value);
                if(B<=A)continue;
                Shopfront(Cursor,A);
                // The tenant behind the intersection has a finished party wall.
                // Its projecting neighbor owns the visible corner.
                if(Terrace)Beam(F::Plaster,(A+B)*.5,-8,25,B-A,22,50,true);
                else Beam(F::Cream,(A+B)*.5,-8,174,B-A,22,348,true);
                Cursor=B;
            }
            Shopfront(Cursor,End);
        };
        const auto Wall=[&](double Start,double End)
        {
            if(End<=Start)return;
            Boundary(Start,End);
            double Cursor=Start;
            for(const auto& Pad:Pads)
            {
                const double Lo=FMath::Max(Cursor,Pad.Key),Hi=FMath::Min(End,Pad.Value);
                if(Hi<=Lo)continue;
                Frontage(Cursor,Lo);
                const double C=(Lo+Hi)*.5,W=Hi-Lo;
                Beam(Terrace?F::Plaster:F::Cream,C,-6,168,W,28,336,true);
                Beam(F::Steel,C,-5,338,W,36,8);
                Cursor=Hi;
            }
            Frontage(Cursor,End);
        };
        struct FCut{double C,W;bool Inlet;};
        TArray<FCut> Cuts;
        if(Link!=INDEX_NONE){
            const auto& P=Layout.Passages[Link];
            Cuts.Add({FVector::DotProduct((P.A==Room?P.MouthA:P.MouthB)-R.Center,T),P.HalfWidth,false});}
        for(const auto& E:Layout.Entrances)if(E.Room==Room && E.Side==Side)Cuts.Add({E.Offset,73.,true});
        Cuts.Sort([](const FCut&A,const FCut&B){return A.C<B.C;});
        double Cursor=-Span;
        for(const FCut& Cut:Cuts)
        {
            Wall(Cursor,Cut.C-Cut.W);Cursor=Cut.C+Cut.W;
            if(Cut.Inlet)
            {
                Beam(F::Petrol,Cut.C,0,236,152,29,34,true);
                for(int S:{-1,1})Beam(F::Steel,Cut.C+S*75,-2,118,5,18,235);
                Lettering(TEXT("STAFF ACCESS"),At(Cut.C,-16,235),(-N).Rotation().Yaw,12,FColor(231,225,198));
            }
        }
        Wall(Cursor,Span);
        if(Incline && R.Center.Z>50.)
        {
            // Only the walls beside the escalator continue down to the street.
            // A continuous support, tenant image or coping here cuts across
            // the rising treads just before their top landing.
            const auto& P=Layout.Passages[Link];
            const double Along=FVector::DotProduct((P.A==Room?P.MouthA:P.MouthB)-R.Center,T);
            const double Height=R.Center.Z+244.;
            for(const TPair<double,double>& Run:{TPair<double,double>(-Span,Along-P.HalfWidth-9.),
                TPair<double,double>(Along+P.HalfWidth+9.,Span)})
            {
                const double W=Run.Value-Run.Key;
                if(W>1.)Beam(F::Plaster,(Run.Key+Run.Value)*.5,-12,-Height*.5,W,25,Height);
            }
        }
        else if(R.Center.Z>50)
        {
            // Occupied shop podiums sit well behind the colonnade line. These lower
            // stories face outward across the mall, under the walkable roof terrace.
            Beam(F::Dust,0,-12,-15,Span*2,33,28);
            const int Piers=FMath::Max(1,FMath::RoundToInt(Span/550.));
            const double PierHeight=R.Center.Z+247.;
            for(int I=0;I<=Piers;++I)Beam(F::Plaster,FMath::Lerp(-Span+54.,Span-54.,double(I)/Piers),-78,-PierHeight*.5,45,58,PierHeight);
            const int Levels=FMath::Max(1,FMath::RoundToInt(R.Center.Z/400.));
            const double Height=R.Center.Z/Levels,Width=Span*2-390.;
            const int Bays=FMath::Max(2,FMath::RoundToInt(Width/460.));
            const double Unit=Width/Bays;
            Beam(F::Plaster,0,-119,-R.Center.Z-124.,2*Span-115.,168,248);
            for(int Level=0;Level<Levels;++Level)
            {
                const double Floor=-R.Center.Z+Height*Level;
                Beam(F::TileAlt,0,-95,Floor-9.,2.*Span-92,204,15);
                Beam(F::Plaster,0,-235,Floor+Height*.5,Width+8,68,Height);
                Beam(F::Petrol,0,-196,Floor+Height*.75,Width,9,Height*.18);
                const bool Parking=Level==0 && (Side+R.District)%5==0;
                for(int I=0;I<Bays;++I)
                {
                    const double M=-Width*.5+Unit*(I+.5);
                    const int A=Tenant++%8;
                    const double Pane=Unit-31.,PaneH=Height*.58,Z=Floor+Height*.36;
                    Beam(F::Coal,M,-197,Z,Pane+8,13,PaneH+7);
                    if(Parking)
                    {
                        for(double Bar:{-.32,.03,.37})Beam(F::Steel,M,-185,Z+Bar*PaneH,Pane,8,11);
                    }
                    else
                    {
                        Windows.Display(A,At(M,-189.5,Z),N,Pane,PaneH);
                        Beam(F::Brass,M+Pane*.24,-187,Z,4,7,PaneH);
                        if(I%2==0)Lettering(MotelRetail::Tenants[A][(I+Level)%3],At(M,-189.,Floor+Height*.75),N.Rotation().Yaw,FMath::Min(25.,Pane/10.),FColor(245,215,166));
                    }
                    Beam(F::Cream,M-Unit*.47,-179,Floor+Height*.48,17,43,Height*.96);
                }
                Beam(F::Steel,0,-151,Floor+Height*.865,Width+27,131,10);
                for(int I=0;I<Piers;++I)Beam(F::Bulb,(double(I)+.5)*2*Span/Piers-Span,-94,Floor+Height*.856,37,8,3);
            }
        }
        else Beam(F::Plaster,0,-25,-127,Span*2,46,248);
    }
    Windows.Install(this,Room,R.Center);
}

