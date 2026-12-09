#include "MotelRoom.h"
#include "MotelAtlas.h"
#include "MotelRailService.h"

bool FMotelCity::ExitGallery(const FMotelLayout& Layout,int Room)
{
    if(!Layout.Rooms.IsValidIndex(Room))return false;
    const auto& R=Layout.Rooms[Room];
    if(R.MetroTheme<0 || R.Slot.Y!=1)return false;
    // The first gallery is the interchange. Its westward row has no rail
    // transfers on its outer end, even when a branch curls around behind it.
    const auto* Hub=Layout.Rooms.FindByPredicate([&](const auto& H){
        return H.MallZone==R.MallZone && H.Slot.Y==1;
    });
    if(!Hub || R.Center.Y!=Hub->Center.Y)return false;
    return !Layout.Rooms.ContainsByPredicate([&](const auto& H){
        return H.MallZone==R.MallZone && H.Slot.Y==1 && H.Center.Y==R.Center.Y && H.Center.X<R.Center.X;
    });
}

void AMotelRoom::BuildCityExits()
{
    using F=EFinish;
    const FVector X=FVector::ForwardVector,Y=FVector::RightVector,Z=FVector::UpVector;
    const FColor Paper(247,243,217),Amber(255,201,68);
    const F Bands[]={F::Teal,F::Rust,F::Maroon,F::BlueGlass,F::Brass};
    const F Frames[]={F::Petrol,F::Rust,F::DarkWood,F::Maroon,F::Steel,F::BlueGlass};
    TGuardValue<FVector> UnitScale(ArtScale,FVector::OneVector);
    for(const auto& Exit:City.Exits){
        TGuardValue<FVector> Local(BuildingAt,Exit.Wall);
        const auto& R=Layout.Rooms[Exit.Room];
        const int Theme=R.MetroTheme%6;
        const F Frame=Frames[Theme],Band=Bands[R.RailLine];
        const FString Station=MotelAtlas::StationName(R).ToUpper();
        const auto Mural=FString::Printf(TEXT("/Game/Motel/Atlas/T_MetroMural%d"),Theme);
        TArray<const FMotelLayout::FRoom*> Services;
        for(const auto& Stop:Layout.Rooms)if(!Stop.Slot.Y && Stop.MallZone==R.MallZone)Services.Add(&Stop);

        // Local origin is the gallery threshold. Use the pavement cut itself
        // for the top step, shaft walls and parapets, so there is no lip or gap.
        const FBox2D Opening=Exit.Hole();
        const double Grade=Exit.Landing().Z-Exit.Wall.Z;
        const double Lip=Opening.Min.X-Exit.Wall.X,Back=Opening.Max.X-Exit.Wall.X;
        const double Depth=Back-Lip,Mid=(Back+Lip)*.5;
        const FVector Base(-300,0,0),Top(Lip,0,Grade),Rise=Top-Base;
        const FRotator Slope=Rise.Rotation();
        auto OnStair=[&](double At){return Base+Rise*((At-Base.X)/Rise.X);};
        auto Span=[&](F Finish,FVector A,FVector B,double Width,double Height){
            const auto D=B-A;
            Box(Finish,(A+B)*.5,{D.Size()+1.,Width,Height},D.Rotation());
        };
        Box(F::TileAlt,{-150.,0,-15.},{300.,490.,30.},{},true);
        // Always open. Leave a broad, straight route between the tap points.
        for(int S:{-1,1})
            Indoor(TEXT("Transit"),Theme%3==2?TEXT("RuralPassReader"):TEXT("CommuterFareGate"),
                {-145.,S*180.,0},0.,{161.,40.,121.},1.,1.f);
        // The capsule follows one plane. Individual risers and anti-slip noses
        // are decorative, avoiding bumps and hundreds of collision bodies.
        Box(F::Dust,(Base+Top)*.5-Z*(16.*Rise.Size()/Rise.Size2D()),
            {Rise.Size()+3.,490.,32.},Slope,true);
        Box(F::TileAlt,Top+FVector(4.,0,-13.),{10.,490.,26.},{},true);
        constexpr int Treads=96;
        const auto Step=Rise/Treads;
        for(int I=0;I<Treads;++I){
            const auto C=Base+Step*(I+.5);
            Box(F::TileAlt,C-Z*(Step.Z*.5),{-Step.X+.15,490.,2.*Step.Z});
            Box(I%16==0?F::Brass:F::Cream,C+FVector(-Step.X*.5-3.,0,Step.Z*.5+.5),{4.,470.,.9});
        }
        // Enclose the underground section right up to the open light well.
        const auto Head=OnStair(Back);
        Box(F::Plaster,{-150,0,362},{302,494,24},{},true);
        const auto Soffit=Z*363.;
        const auto Beam=Head-Base;
        Box(F::Plaster,(Head+Base)*.5+Soffit,{Beam.Size()+14.,492.,24.},Slope,true);
        const double Cap=Head.Z+350.;
        Box(F::Cream,{Back+10.,0,(Cap+Grade)*.5},{24.,546.,Grade-Cap},{},true);
        Box(F::TileAlt,{Back+10.,0,Grade+53.},{32.,552.,108.},{},true);
        Box(Frame,{Back+10.,0,Grade+109.},{37.,560.,8.});
        FerryPrint(*Mural,{Back-5.,0,Cap+248.},-X,440.,148.,true,1.13f);
        Box(Frame,{Back-5.,0,Cap+118.},{10.,456.,58.});
        Lettering(*Station,{Back-12.,0,Cap+118.},180.,31.,Paper);
        for(int S:{-1,1}){
            const FVector Side=Y*double(S);
            Box(F::Cream,{Lip*.5,258.5*S,Grade*.5-10.},{-Lip,27.,Grade+20.},{},true);
            Box(F::TileAlt,{Mid,258.5*S,Grade+53.},{Depth,27.,108.},{},true);
            Box(Frame,{Mid,258.5*S,Grade+109.},{Depth+2.,35.,8.});
            Box(Band,{Mid,274.*S,Grade+82.},{Depth,5.,12.});
            const auto Stripe=Side*243.+Z*65.;
            Span(Band,Base+Stripe,Top+Stripe,5.,23.);
            Span(Band,Stripe,Base+Stripe,5.,23.);
            const auto Rail=Side*225.+Z*89.;
            Pipe(F::Steel,Rail,Base+Rail,5.);
            Pipe(F::Steel,Base+Rail,Top+Rail,5.);
            for(int K=0;K<=12;++K){
                const auto Tie=Base+Rise*(K/12.)+Rail;
                Pipe(F::Steel,Tie,Tie+Side*21.-Z*12.,4.);
            }
            Pipe(F::Steel,Rail,Rail+Side*21.,5.);
            for(int K=0;K<4;++K){
                const auto C=Base+Rise*((K+.5)/4.)+Side*240.+Z*52.;
                Box(F::Coal,C,{46.,8.,15.},Slope);
                Box(F::Bulb,C-Side*5.,{36.,2.,4.},Slope);
            }
        }
        for(double T:{.13,.30,.50,.71,.91}){
            const auto C=Base+Rise*T;
            if(C.X>Back)Box(F::Bulb,C+Z*345.,{12.,324.,5.},Slope);
            Lamp(C+Z*245.,{248,236,211},205.f,1060.f);
        }
        // High-contrast yellow exit marker matches the arrows on the concourse.
        Box(F::Coal,{15,0,307},{24,515,86});
        Box(F::Brass,{28,-197,307},{4,90,68});
        Lettering(TEXT("A1"),{32,-197,307},0.,40.,FColor::Black);
        Lettering(TEXT("STREET EXIT"),{29,5,307},0.,36.,Amber);
        const FVector Tip(32,200,327);
        Pipe(F::Brass,Tip-Z*42.,Tip,7.);
        for(int S:{-1,1})Pipe(F::Brass,Tip,Tip-Z*16.+Y*(16.*S),7.);
        for(int Rib=-1;Rib<=1;++Rib)Box(F::Brass,{-125.,Rib*6.,1.2},{250,3.2,1.4});
        for(double At:{-268.,Lip-42.}){
            const auto C=FVector(At,0,At<Back?Grade+1.65:0.);
            Box(F::Brass,C+Z*.85,{40.,442.,1.6});
            for(int K=-10;K<=10;++K)Box(F::Tile,C+Y*(K*20.)+Z*1.6,{40.,1.,.3});
        }

        // A covered mouth and open light well. The local roof silhouette and
        // materials echo each station's architecture below the street.
        const double Awning=Theme%2?1120.:1340.,Center=Lip-100.+Awning*.5;
        const double Eaves=Grade+348.;
        const F Lining=(Theme==0 || Theme==2 || Theme==5)?F::Oak:F::Cream;
        const double Fold=Theme==0?78.:Theme==1?-36.:Theme==2?113.:Theme==3?52.:0.;
        for(int S:{-1,1}){
            const FVector Side=Y*double(S);
            for(int Bay=0;Bay<=3;++Bay){
                const double At=Lip+14.+(Awning-144.)*Bay/3.;
                const auto Foot=FVector(At,258.*S,Grade);
                const double Height=348.+Fold*(1.-258./335.);
                Box(Frame,Foot+Z*(Height*.5),{24.,25.,Height},{},true);
                Box(F::Steel,Foot+Z*130.,{28.,29.,34.});
                Box(F::Brass,Foot+Z*148.,{29.,30.,4.});
            }
            const auto Ridge=FVector(Center,0,Eaves+Fold);
            const auto Edge=FVector(Center,335.*S,Eaves);
            const auto Tilt=FRotationMatrix::MakeFromXY(X,(Edge-Ridge)*S).Rotator();
            const auto Roof=(Ridge+Edge)*.5;
            const double SpanWidth=(Edge-Ridge).Size()+3.;
            Box(Frame,Roof,{Awning,SpanWidth,22.},Tilt,true);
            Box(Lining,Roof-Z*13.,{Awning-16.,SpanWidth-10.,5.},Tilt);
            for(int Rib=0;Rib<14;++Rib){
                const double Along=Awning*((Rib+.5)/14.-.5);
                Box(Lining,Roof+X*Along-Z*19.,{7.,SpanWidth-12.,12.},Tilt);
            }
            Box(Frame,Edge-Z*14.,{Awning,17.,48.});
            Box(F::Brass,Edge-Z*31.+Side*9.,{Awning,3.,4.});
            const double BeamTop=Eaves+Fold*(1.-258./335.);
            Box(F::Coal,{Center,258.*S,BeamTop-33.},{Awning-45.,32.,66.});
            Box(F::Bulb,{Center,258.*S,BeamTop-68.},{Awning-99.,10.,4.});
            // Double-sided wayfinding reads from either approach along the street.
            const auto Panel=FVector(Center,277.*S,Eaves-81.);
            Box(Frame,Panel,{492.,16.,70.});
            Lettering(*(Station+TEXT("   /   METRO")),Panel+Side*10.,S*90.f,30.,Paper);
            Box(Band,Panel-Z*34.,{492.,18.,6.});
            for(int Hook:{-1,1})Pipe(F::Steel,Panel+X*(Hook*204.),Panel+X*(Hook*204.)+Z*(80.+Fold*.17),5.);
        }
        // Station name and actual line/stop codes over the stairs. The reverse
        // face is visible as the player comes up from underground.
        const FVector Header(Lip-58.,0,Eaves-80.);
        Box(F::Coal,Header,{28.,506.,95.});
        Box(Band,Header-Z*45.,{30.,507.,9.});
        for(int S:{-1,1})Pipe(F::Steel,Header+Y*(S*192.),Header+Y*(S*192.)+Z*(80.+Fold*.427),7.);
        Lettering(*Station,Header-X*16.+Z*19.,180.,37.,Paper);
        for(int K=0;K<Services.Num();++K){
            const auto& Stop=*Services[K];
            const double Offset=(K-(Services.Num()-1)*.5)*232.;
            const FVector Mark=Header-X*16.+Y*Offset-Z*17.;
            const auto Code=FString::Printf(TEXT("%c%02d"),MotelRail::Code(Stop.RailLine),MotelRail::StopNumber(Stop));
            Box(Bands[Stop.RailLine],Mark+Y*69.,{3.,63.,32.});
            Lettering(*Code,Mark+Y*69.-X*3.,180.,24.,Paper);
            const auto Name=FString(MotelRail::Name(Stop.RailLine)).ToUpper()+TEXT(" LINE");
            Lettering(*Name,Mark-Y*26.,180.,20.,Paper);
        }
        Lettering(TEXT("A1    /    STREET LEVEL"),Header+X*16.,0.,33.,Amber);
        Lamp(Header-X*163.-Z*45.,{255,232,187},59.f,530.f);
        // The street sun is isolated from the underground instanced meshes.
        // Soft sky fill picks out the pavilion roof and both station nameboards.
        for(int S:{-1,1})Lamp({Center,615.*S,Grade+650.},{224,238,255},490.f,1350.f);
        Lamp({Back-350.,0,Grade+580.},{242,239,220},340.f,1250.f);
    }
}

