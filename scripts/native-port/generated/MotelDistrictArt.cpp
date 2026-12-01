#include "MotelRoom.h"
#include "MotelDestination.h"

void AMotelRoom::BuildDistrict(int32 Index)
{
    using namespace MotelDestination;
    using F=EFinish;using B=EBuilding;
    const auto& R=Layout.Rooms[Index];const auto& P=Interiors[Index];
    if(R.Module==FMotelLayout::MallWing){BuildMallWing(Index);return;}
    const bool Port=R.Module==FMotelLayout::FerryWing;
    const auto& D=Design(Port,R.District);const auto Build=D.Building;
    const double X=R.Half.X,Y=R.Half.Y,H=R.Height;
    const F Metal=Port?F::Petrol:F::Teal,Accent=Port?F::Brass:F::Maroon;
    const F Floor=Build==B::Court?F::TileAlt:Build==B::Yard?F::Dust:Build==B::Veranda?F::Oak:
        Build==B::Loft?F::Walnut:Build==B::Shed?F::Dust:Build==B::Vault?F::Steel:Build==B::Hall?F::Tile:F::DarkWood;
    BuildingAt=R.Center;
    const auto Beam=[&](F Material,FVector A,FVector B,double W,double Depth)
    {
        const auto Line=B-A;Box(Material,(A+B)*.5,{Line.Size(),W,Depth},FRotationMatrix::MakeFromX(Line).Rotator());
    };
    Box(Floor,{0,0,-9},{2*X,2*Y,18},FRotator::ZeroRotator,true);
    const bool Open=Outside(Build);
    if(!Open)
    {
        Box(Build==B::Shed || Build==B::Vault?F::Steel:F::DarkWood,{0,0,H+7},{2*X,2*Y,14},FRotator::ZeroRotator,true);
        const int Bays=FMath::Max(2,FMath::RoundToInt(X/235.));
        for(int I=0;I<Bays;++I)
        {
            const double U=X*(2.*(I+.5)/Bays-1.);
            if(Build==B::Shed || Build==B::Vault || Build==B::Loft)
            {
                const double Drop=Build==B::Loft?52.:86.;
                Beam(Build==B::Loft?F::Oak:F::Steel,{U,-Y,H-8},{U,Y,H-8},13,10);
                Beam(Build==B::Loft?F::Walnut:Metal,{U,-Y+19,H-Drop},{U,Y-19,H-Drop},12,10);
                for(int K=0;K<6;++K){
                    const double V=Y*(K/3.-1.);
                    Beam(Build==B::Loft?F::Walnut:F::Steel,{U,V,K%2?H-Drop:H-10.},{U,V+Y/3.,K%2?H-10.:H-Drop},7,7);}
            }
            if(Build==B::Hall || Build==B::Parlor)
            {
                Box(Build==B::Hall?F::Cream:F::Oak,{U,0,H-6},{26,2*Y,12});
                for(int K:{-1,1})Box(F::Brass,{U+K*17.,0,H-3},{3,2*Y,6});
            }
        }
    }
    else if(Build==B::Veranda)
    {
        // A single cantilevered arcade has an uninterrupted, sheltered route
        // around the open working court. Its brackets finish at the wall.
        const double Depth=FMath::Min(315.,Y*.42);
        Box(Port?F::Steel:F::Walnut,{0,Y-Depth*.5,H-5},{2*X,Depth,13});
        for(double U=-X+105.;U<X-50.;U+=218.)
            Beam(Port?F::Steel:F::Oak,{U,Y-19,H-71},{U,Y-Depth+6,H-13},9,10);
        Box(Metal,{0,Y-Depth,H-11},{2*X,10,26});
    }
    // Lighting is staged overhead so the walking lanes and spawn openings
    // remain unobstructed regardless of which facades meet adjacent wings.
    const int NX=FMath::Max(2,FMath::CeilToInt(X/480.)),NY=FMath::Max(2,FMath::CeilToInt(Y/580.));
    const double Reach=FMath::Sqrt(FMath::Square(X/NX)+FMath::Square(Y/NY)+FMath::Square(H*.64))+470.;
    FColor Warm=Port?FColor(232,184,126):FColor(255,203,151);
    FColor Cold=Port?FColor(161,222,232):FColor(189,213,210);
    using Prop=EProp;
    if(D.Hero==Prop::FilmScreen || D.Hero==Prop::Telescope || D.Hero==Prop::FerryBell || D.Hero==Prop::Campfire){
        Cold=FColor(120,167,204);Warm=FColor(239,162,100);}
    else if(D.Hero==Prop::Piano || D.Hero==Prop::Jukebox || D.Hero==Prop::Bandstand || D.Hero==Prop::Speaker){
        Cold=FColor(167,148,182);Warm=FColor(249,177,126);}
    else if(D.Hero==Prop::Fountain || D.Hero==Prop::Palm || D.Hero==Prop::IceCream || D.Hero==Prop::Hedge){
        Cold=FColor(131,201,193);Warm=FColor(244,211,156);}
    else if(D.Hero==Prop::DiverSuit || D.Hero==Prop::Engine || D.Hero==Prop::TorpedoTank || D.Hero==Prop::Winch || D.Hero==Prop::Drydock){
        Cold=FColor(142,185,201);Warm=FColor(235,158,95);}
    if(Rare(R.District)){
        const FColor RareWarm[]={FColor(255,202,118),FColor(152,223,231),FColor(237,125,94),FColor(246,174,114),FColor(211,150,234)};
        const FColor RareCold[]={FColor(151,173,178),FColor(113,181,200),FColor(141,138,185),FColor(133,201,164),FColor(120,158,233)};
        const int Theme=R.District-OrdinaryDesigns;Warm=RareWarm[Theme];Cold=RareCold[Theme];
    }
    if(Open)
    {
        // Festival strings and port floodlights run from wall to wall on visible
        // mast footings, retaining open sky over the center of the destination.
        for(int Row=0;Row<NX;++Row)
        {
            const double U=X*(2.*(Row+.5)/NX-1.);
            const double Top=H+92.;
            for(int Side:{-1,1})
            {
                Box(Metal,{U,Side*(Y-12.),(Top+H)*.5},{11,12,Top-H});
                Box(F::Steel,{U,Side*(Y-12.),H+2.},{24,22,4});
            }
            const FVector Left(U,-Y+12,Top),Middle(U,0,Top-57.),Right(U,Y-12,Top);
            Pipe(F::Coal,Left,Middle,2.1);Pipe(F::Coal,Middle,Right,2.1);
            for(int J=0;J<NY*3;++J)
            {
                const double t=(J+.5)/(NY*3.);
                const FVector At=t<.5?FMath::Lerp(Left,Middle,t*2.):FMath::Lerp(Middle,Right,t*2.-1.);
                Pipe(F::Coal,At,At-FVector(0,0,8),2.);
                Shape(Ball,Port?F::Bulb:(J%4==1?F::Neon:F::Bulb),At-FVector(0,0,11),{7.,7.,10.});
            }
        }
    }
    const FVector Hero=P.Fixtures.IsEmpty()?R.Center:P.Fixtures[0].Center;
    const int KeyX=FMath::Clamp(FMath::FloorToInt((Hero.X-R.Center.X+X)*NX/(X*2.)),0,NX-1);
    const int KeyY=FMath::Clamp(FMath::FloorToInt((Hero.Y-R.Center.Y+Y)*NY/(Y*2.)),0,NY-1);
    for(int I=0;I<NX;++I)for(int J=0;J<NY;++J)
    {
        const double U=X*(2.*(I+.5)/NX-1.),V=Y*(2.*(J+.5)/NY-1.);
        const FVector At(U,V,Open?H+25.:H-31.);
        if(!Open)
        {
            Pipe(F::Coal,At+FVector(0,0,31),At,3.);
            if(Build==B::Parlor || Build==B::Hall)
            {
                Shape(Round,F::Brass,At,{45,45,8});
                Shape(Ball,F::Bulb,At-FVector(0,0,8),{35,35,15});
            }
            else
            {
                Box(F::Steel,At,{105,21,12});Box(F::Bulb,At-FVector(0,0,7),{94,14,3});
            }
        }
        const bool Key=I==KeyX && J==KeyY;
        const bool Fill=Open?((I+J+R.District)%3!=0):((I+J+R.District)%3==1);
        Lamp(At-FVector(0,0,19),Fill?Cold:Warm,float((Key?225.:148.)+Reach*.18),float(Reach),Key)->SetMaxDrawDistance(4200.);
    }
    if(Build==B::Court || Build==B::Hall || Build==B::Parlor)
    {
        const F Line=Build==B::Court?F::Walnut:Build==B::Parlor?F::Brass:Accent;
        for(int Side:{-1,1})
        {
            Box(Line,{0,Side*(Y-93.),.6},{2*X-178.,4,1.2});
            Box(Line,{Side*(X-91.),0,.6},{4,2*Y-182.,1.2});
        }
    }
    if(Build==B::Hall || Build==B::Parlor)
    {
        // A woven runner gives the public rooms a sightline between the gates.
        // Formal dining and performance rooms have an inlaid parquet apron.
        const bool Formal=D.Route==ERoute::Stage || D.Route==ERoute::Horseshoe;
        const double RX=X*(Formal?.59:.78),RY=Y*(Formal?.57:.23);
        const F Field=Formal?F::Oak:(Port?F::Petrol:F::Maroon);
        Box(Field,{0,0,.8},{RX*2.,RY*2.,1.6});
        for(int S:{-1,1}){
            Box(F::Tobacco,{0,S*(RY-13.),1.9},{2*RX-20.,3.7,.6});
            Box(F::Tobacco,{S*(RX-12.),0,1.9},{3.7,2*RY-28.,.6});}
        if(Formal)
        {
            const int Cells=FMath::Max(2,FMath::FloorToInt(RX/82.));const double Step=(RX-26.)/Cells;
            for(int I=-Cells;I<Cells;++I)for(int J=-1;J<=1;++J){
                const double Angle=(I&1)?28.:-28.;
                Box(F::Walnut,{(I+.5)*Step,J*RY*.42,1.98},{Step*.62,3.2,.6},FRotator(0,Angle,0));}
        }
        else for(int I=-2;I<=2;++I){
            for(int S:{-1,1})Box(Port?F::Teal:F::Tobacco,{I*RX*.32,S*(RY-32),1.9},{44,3,.6},FRotator(0,S*22.,0));}
    }
    if(Build==B::Court)
    {
        // The court's broad paved walks join the central square; the seams
        // stop before the border inlay and do not introduce physical steps.
        const int NXTile=FMath::CeilToInt((X-110.)/120.),NYTile=FMath::CeilToInt((Y-110.)/120.);
        for(int I=-NXTile;I<NXTile;++I)for(int J=-NYTile;J<NYTile;++J){
            if((I+J)&1)continue;
            const double SX=(X-110.)/NXTile,SY=(Y-110.)/NYTile;
            Box(F::Dust,{(I+.5)*SX,(J+.5)*SY,.62},{SX-3.,SY-3.,1.24});}
    }
    if(Build==B::Yard || Build==B::Shed)
    {
        for(int Side:{-1,1})for(int I=-2;I<=2;++I)
            Box(F::Cream,{I*X*.34,Side*Y*.61,.65},{X*.15,4.,1.3});
    }
    if(Rare(R.District) && !P.Fixtures.IsEmpty()){
        const int Discovery=R.District-OrdinaryDesigns;
        const auto& Focus=P.Fixtures[0];
        const FVector Center=Focus.Center-R.Center;
        const double Radius=Focus.Half.Size()+90.;
        const int Marks=Discovery==0?8:Discovery==1?6:Discovery==2?12:Discovery==3?4:24;
        // Inlaid rings mark the operating boundary of a rare room's focal exhibit.
        // Each arc is drawn at floor level; gaps at passageways remain walkable.
        for(int N=0;N<Marks;++N){
            const double Angle=2.*PI*N/Marks;
            const FVector Radial(FMath::Cos(Angle),FMath::Sin(Angle),0.);
            const auto OnRing=[&](double Offset,double Arc){
                return Center+FVector(FMath::Cos(Angle+Arc),FMath::Sin(Angle+Arc),0.)*(Radius+Offset)+FVector(0,0,3.1);
            };
            const FVector2D Sample(R.Center+OnRing(0,0));
            if(!P.FreeDestinationSite(FBox2D(Sample-FVector2D(8),Sample+FVector2D(8)),3.))continue;
            const F Line=Discovery==1?F::White:Discovery==2?F::Rust:Discovery==4?F::BlueGlass:F::Brass;
            Beam(Line,OnRing(0,-1.75/Marks),OnRing(0,1.75/Marks),3.6,.9);
            if(N%2==0)Beam(Line,OnRing(1,0),OnRing(24,0),4.,.9);
            if(Discovery==4 || Discovery==2){
                Beam(F::Brass,OnRing(18,.022),OnRing(39,.022),2.7,.9);
                Shape(Round,Discovery==4?F::Moon:F::Maroon,Center+Radial*(Radius+47.)+FVector(0,0,3.3),{8,8,1.2});
            }
        }
    }
    BuildingAt=FVector::ZeroVector;
    BuildDestinationFacades(Index);
    BuildDestinationHeight(Index);
    for(const auto& Fixture:P.Fixtures)BuildDestinationProp(Fixture,R.Height,Port);
}
