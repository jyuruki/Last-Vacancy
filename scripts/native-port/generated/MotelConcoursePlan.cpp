#include "MotelInterior.h"
#include "MotelConcourseDesign.h"
#include "MotelDestination.h"

void FMotelInterior::PlanConcourseFurniture(const FMotelLayout& Layout,int Index,
    const TArray<FBox2D>& Reserved,TArray<FVector>& Anchors)
{
    using K=EMallFurnishing;
    const auto& R=Layout.Rooms[Index];
    const FVector D=R.MallAlong,T=R.MallAcross;
    const double U=FVector2D(D.GetAbs()).Dot(R.Half),V=FVector2D(T.GetAbs()).Dot(R.Half);
    const auto Site=[&](double Along,double Across){return R.Center+D*Along+T*Across;};
    const FBox2D Inner=FBox2D(Lower,Upper).ExpandBy(-80.);
    const auto Footprint=[&](FVector Center,FVector Facing,double Length,double Depth)
    {
        const FVector Side(-Facing.Y,Facing.X,0);
        const FVector2D Half(Facing.GetAbs()*Length*.5+Side.GetAbs()*Depth*.5);
        const FVector2D XY(Center);
        return FBox2D(XY-Half,XY+Half);
    };
    const auto Fits=[&](const FBox2D& Area)
    {
        if(!Inner.IsInsideOrOn(Area.Min) || !Inner.IsInsideOrOn(Area.Max) ||
            Area.ExpandBy(73.).IsInsideOrOn(FVector2D(R.Center)))return false;
        for(const auto& Entry:Reserved)if(Entry.Intersect(Area.ExpandBy(15.)))return false;
        for(const auto& Body:Obstacles)if(Body.Intersect(Area.ExpandBy(88.)))return false;
        return true;
    };
    const auto Place=[&](auto Model,FVector Center,FVector Facing,double Length,double Depth)
    {
        const auto Area=Footprint(Center,Facing,Length,Depth);
        if(!Fits(Area))return false;
        Obstacles.Add(Area);
        Fixtures.Add({Center,Area.GetExtent(),uint8(Model),float(Facing.Rotation().Yaw)});
        return true;
    };
    const auto YawFacing=[&](FVector Normal){
        // The fronts of these products face local -Y.
        return FVector(-Normal.Y,Normal.X,0);
    };
    const FVector TowardAisle=YawFacing(T);
    // A rare booking claims an actual event pitch at the shop side of the walk.
    // Its neighbors, access and public seating still belong to the larger mall.
    if(MotelDestination::Rare(R.District)){
        const auto Feature=MotelDestination::MallDesign(R.District).Hero;
        const auto Half=MotelDestination::Footprint(Feature)*1.30;
        for(double Across:{.39,-.39,.58,-.58})
            if(Place(Feature,Site(-.25*U,Across*V),TowardAisle,2.*Half.X,2.*Half.Y))break;
    }
    if(R.MallZone==0 && R.MallRole==0)
    {
        // The long axis stays open past the water garden. Along either flank,
        // the seats face the sculpture, and the horde can circle the entire pool.
        for(double Across:{.32,-.32,.46,-.46}) {
            const FVector Pool=Site(0,Across*V);
            if(!Place(K::SunFountain,Pool,D,476.,284.))continue;
            for(int Hand:{-1,1})
            {
                Place(K::FountainBench,Pool+D*(Hand*396.),YawFacing(-D*Hand),193.,49.);
                const FVector Seats=Pool+T*(Hand*289.);
                for(int Pair:{-1,1})Place(K::FountainBench,Seats+D*(Pair*178.),YawFacing(-T*Hand),193.,49.);
                // Pairs of built-in planter seats terminate the sightline through the water.
                for(double Offset:{164.,-164.,0.})
                    if(Place(K::PalmBench,Pool+D*(Hand*618.)+T*Offset,T,298.,98.))break;
            }
            break;
        }
    }
    else if(R.MallZone==0)
    {
        // The palms form an avenue with a consistent setback and cadence.
        for(int Hand:{-1,1})Place(K::PalmBench,Site(.15*U,Hand*V*.55),D,298.,98.);
    }
    else if(R.MallZone==1)
    {
        if(R.MallRole==0)Place(K::ArrivalClock,Site(.12*U,-.34*V),D,93.,93.);
        for(int Hand:{-1,1})Place(K::PalmBench,Site(-.39*U,Hand*.53*V),D,298.,98.);
    }
    else if(R.MallZone==2)
    {
        if(R.MallRole==0){
            for(double Across:{-.44,.44,-.27,.27})
                if(Place(K::TicketOffice,Site(.22*U,Across*V),D,294.,159.))break;
        }else Place(K::PalmBench,Site(-.34*U,-.46*V),D,298.,98.);
    }
    else if(R.MallZone==3)
    {
        // Two stalls share their service side and leave a single browsing aisle.
        const double Offset=-V*.50;
        Place(K::ProduceStall,Site(-U*.36,Offset),TowardAisle,305.,162.);
        Place(K::FlowerStall,Site(U*.36,Offset),TowardAisle,305.,162.);
    }
    else if(R.MallZone==4 || R.MallZone==5)
    {
        // The canopy spans separate footprints for its tables and planter ends.
        // Visitors can walk between the tables as well as all around the patio.
        bool Placed=false;
        for(int Tables:{3,2}){
            const double End=(Tables-1)*132.+211.;
            for(double Across:{-.45,.45,-.58,.58,-.33,.33})for(double Along:{0.,-.24,.24,-.39,.39}){
                if(Placed)break;
                const FVector Hub=Site(U*Along,V*Across);
                TArray<FVector> Seats;
                for(int I=0;I<Tables;++I)Seats.Add(Hub+D*((2*I-Tables+1)*132.));
                bool Free=true;
                for(const FVector& Seat:Seats)Free &= Fits(Footprint(Seat,D,166.,153.));
                for(int S:{-1,1})Free &= Fits(Footprint(Hub+D*S*End,D,58.,264.));
                if(!Free)continue;
                for(const auto& Seat:Seats)Place(K::TerraceTable,Seat,D,166.,153.);
                for(int S:{-1,1})Place(K::PatioPlanter,Hub+D*S*End,D,58.,264.);
                Fixtures.Add({Hub,Footprint(Hub,D,2.*End,264.).GetExtent(),uint8(K::DiningShade),float(D.Rotation().Yaw)});
                Placed=true;
            }
            if(Placed)break;
        }
        if(Placed) {
            for(double Along:{-.57,.57,-.34,.34})
                if(Place(K::PalmBench,Site(U*Along,V*.61),D,298.,98.))break;
        }
    }
    else if(R.MallZone==6)
    {
        // Alternating planted borders face the same upper garden walk. A second
        // row of trees overlooks the street with reading seats in their shade.
        for(int S:{-1,1}){
            const double Along=S*.47*U;
            for(double Vary:{.47,.38,.31})
                if(Place(S<0 && !(R.MallRole%2)?K::ShadePergola:K::GardenBorder,
                    Site(Along,V*Vary),D,S<0 && !(R.MallRole%2)?488.:628.,183.))break;
            for(double Vary:{-.48,-.33,-.58})
                if(Place(K::PalmBench,Site(Along,V*Vary),D,298.,98.))break;
            Place(K::FountainBench,Site(Along,-.12*V),YawFacing(-T),193.,49.);
        }
    }
    ViewTarget=Fixtures.Num()?Fixtures[0].Center+FVector(0,0,108.):R.Center+D*U+FVector(0,0,97.);
    ViewFloor=R.Center;
    for(double Along:{-.79,.79,-.57,.57})for(double Across:{-.58,.58,0.})
    {
        const FVector Spot=Site(U*Along,V*Across);
        if(!Clear(Spot,Spot))continue;
        if(Circuit.IsEmpty())ViewFloor=Spot;
        Circuit.Add(Spot);Anchors.Add(Spot);
    }
    if(R.MallZone==0){
        const auto* Heart=Layout.Rooms.FindByPredicate([](const auto& Lot){return Lot.MallZone==0 && Lot.MallRole==0;});
        if(Heart){
            // Enter looking diagonally along the same street to the sculpture,
            // with the far shopfronts and the high terrace behind it.
            if(R.MallRole==0 && Clear(Site(-.86*U,-.32*V),Site(-.86*U,-.32*V))){
                ViewFloor=Site(-.86*U,-.32*V);
                ViewTarget=Fixtures.IsEmpty()?R.Center+D*U:Fixtures[0].Center+FVector(0,0,125.);
            }else if(R.MallRole!=0){
                const FVector Direction=(Heart->Center-R.Center).GetSafeNormal2D();
                const FVector Outlook=R.Center-Direction*FMath::Min(U,V)*.63;
                if(Clear(Outlook,Outlook))ViewFloor=Outlook;
                ViewTarget=Heart->Center+T*V*.32+FVector(0,0,117.);
            }
        }
    }
}
