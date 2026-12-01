#include "MotelDestination.h"

namespace MotelDestination
{
    using B=EBuilding;
    using R=ERoute;
    using P=EProp;

    static const FDesign Roadside[]={
        {TEXT("Desert rose courtyard"),B::Court,R::Plaza,1460,1210,285,P::Fountain,P::Hedge,P::Bench},
        {TEXT("Starlight drive-in"),B::Yard,R::Stage,1950,1240,267,P::FilmScreen,P::Sedan,P::TicketKiosk},
        {TEXT("Marquee box office"),B::Veranda,R::Chicane,625,740,354,P::TicketKiosk,P::FilmScreen,P::Newspaper},
        {TEXT("Moonrise trailer court"),B::Yard,R::Crescent,1460,1220,296,P::Trailer,P::Parasol,P::GasPump},
        {TEXT("Orchard cabana club"),B::Veranda,R::Courtside,1130,1040,322,P::Parasol,P::Palm,P::Booth},
        {TEXT("Neon motor showroom"),B::Hall,R::Diagonal,1320,920,510,P::Sedan,P::GasPump,P::Mirror},
        {TEXT("Grease monkey service bay"),B::Shed,R::Bays,1250,910,555,P::Lift,P::Tyres,P::Engine},
        {TEXT("Desert ballroom"),B::Hall,R::Horseshoe,1410,1120,620,P::Bandstand,P::BanquetTable,P::Flowers},
        {TEXT("Blue room jazz club"),B::Parlor,R::Stage,1050,795,412,P::Piano,P::Bar,P::Speaker},
        {TEXT("Silver dollar pool hall"),B::Loft,R::Pairs,1140,740,425,P::Billiards,P::Jukebox,P::Booth},
        {TEXT("Midnight soda fountain"),B::Parlor,R::Promenade,880,690,335,P::Bar,P::IceCream,P::Booth},
        {TEXT("Valentine wedding chapel"),B::Vault,R::Promenade,1160,750,565,P::Flowers,P::Piano,P::Bench},
        {TEXT("Housekeeping dispatch"),B::Parlor,R::Bays,690,655,314,P::CageCart,P::Wardrobe,P::Radio},
        {TEXT("Wash and fold works"),B::Shed,R::Chicane,1260,810,440,P::Ironer,P::Washer,P::CageCart},
        {TEXT("Harvey's coin laundry"),B::Hall,R::Pairs,895,715,362,P::Washer,P::Bench,P::Newspaper},
        {TEXT("Bridal fitting salon"),B::Parlor,R::Crescent,755,660,339,P::Mirror,P::Wardrobe,P::Flowers},
        {TEXT("Greenhouse court"),B::Veranda,R::Horseshoe,1260,990,385,P::Hedge,P::Flowers,P::Fountain},
        {TEXT("Old camp circle"),B::Court,R::Crossroad,1320,1120,278,P::Campfire,P::Canoe,P::Bench},
        {TEXT("Sundown playhouse"),B::Vault,R::Stage,1100,950,582,P::FilmScreen,P::Speaker,P::Projector},
        {TEXT("Desert observatory"),B::Court,R::Diagonal,1040,865,275,P::Telescope,P::Bench,P::Radio},
        {TEXT("Night owl bakery"),B::Loft,R::Bays,860,740,395,P::Bakery,P::Produce,P::BanquetTable},
        {TEXT("Farmstand yard"),B::Yard,R::Crossroad,1110,920,286,P::Produce,P::Trailer,P::Cart},
        {TEXT("Polar ice cream stand"),B::Veranda,R::Courtside,815,755,343,P::IceCream,P::Parasol,P::Booth},
        {TEXT("Mesa bus depot"),B::Hall,R::Promenade,1310,865,485,P::TicketKiosk,P::TravelCases,P::Bench},
        {TEXT("Telephone courtyard"),B::Court,R::Gallery,805,685,276,P::PhoneBooth,P::Hedge,P::Bench},
        {TEXT("Road atlas newsstand"),B::Parlor,R::Diagonal,595,680,322,P::Newspaper,P::Postboxes,P::Dispatch},
        {TEXT("Rural post office"),B::Hall,R::Chicane,840,740,370,P::Postboxes,P::Cart,P::Archive},
        {TEXT("Copper lanes bowling"),B::Shed,R::Promenade,1550,895,453,P::Bowling,P::Booth,P::Jukebox},
        {TEXT("Penny midway"),B::Veranda,R::Pairs,1100,815,368,P::ShootingStars,P::TicketKiosk,P::IceCream},
        {TEXT("Kestrel camera shop"),B::Parlor,R::Gallery,645,620,337,P::Projector,P::Mirror,P::Archive},
        {TEXT("Motor lodge carpentry"),B::Shed,R::Diagonal,1280,780,488,P::Sawmill,P::Pallet,P::Cart},
        {TEXT("Coachworks paint shed"),B::Vault,R::Bays,1250,895,495,P::PaintBooth,P::Sedan,P::Barrel},
        {TEXT("Roadside pottery"),B::Loft,R::Horseshoe,855,730,402,P::Kiln,P::Produce,P::Bench},
        {TEXT("Motor league printworks"),B::Hall,R::Chicane,1050,765,405,P::PrintingPress,P::Newspaper,P::Archive},
        {TEXT("Desert alterations"),B::Parlor,R::Pairs,745,645,343,P::Sewing,P::Mirror,P::Wardrobe},
        {TEXT("Mesa ham radio club"),B::Loft,R::Crossroad,860,770,462,P::Radio,P::Telescope,P::Dispatch},
        {TEXT("Road patrol switchboard"),B::Parlor,R::Diagonal,805,665,331,P::Dispatch,P::Radio,P::Postboxes},
        {TEXT("Records reading room"),B::Vault,R::Gallery,950,710,463,P::Archive,P::Dispatch,P::Newspaper},
        {TEXT("Sundown waterworks"),B::Yard,R::Plaza,1480,1020,298,P::WaterTower,P::Boiler,P::Barrel},
        {TEXT("Sunset band shell"),B::Court,R::Stage,1620,1210,299,P::Bandstand,P::Speaker,P::Hedge},
        {TEXT("Bus luggage auction"),B::Shed,R::Crescent,1090,875,424,P::TravelCases,P::Cart,P::PrintingPress},
        {TEXT("Poolside palm terrace"),B::Court,R::Courtside,1410,1150,278,P::Palm,P::Parasol,P::Fountain},
        {TEXT("Sunset lunch pavilion"),B::Veranda,R::Crossroad,1070,940,354,P::BanquetTable,P::Bakery,P::Hedge},
        {TEXT("Traveller's fireside"),B::Parlor,R::Horseshoe,760,665,358,P::Campfire,P::Booth,P::Wardrobe},
        {TEXT("Sunbleached pump island"),B::Yard,R::Promenade,1320,940,275,P::GasPump,P::Tyres,P::TicketKiosk},
        {TEXT("Freight boilerhouse"),B::Vault,R::Bays,1110,760,509,P::Boiler,P::CableDrum,P::Engine},
        {TEXT("Vacation canoe hire"),B::Veranda,R::Gallery,990,790,352,P::Canoe,P::TravelCases,P::Liferaft},
        {TEXT("Dust bowl rehearsal"),B::Loft,R::Stage,1020,780,441,P::Speaker,P::Jukebox,P::Piano},
#include "MotelRoadsideExpansion.inl"
    };
    static const FDesign Harbor[]={
        {TEXT("Blackwater buoy court"),B::Yard,R::Plaza,1570,1030,291,P::Buoy,P::Crane,P::RopeReel},
        {TEXT("Salvage boatyard"),B::Yard,R::Diagonal,1580,1170,301,P::Tender,P::Propeller,P::Barrel},
        {TEXT("Harbor crane basin"),B::Court,R::Courtside,1740,1140,284,P::Crane,P::Pallet,P::Capstan},
        {TEXT("Capstan square"),B::Court,R::Crossroad,1290,1080,278,P::Capstan,P::RopeReel,P::Buoy},
        {TEXT("North shore fish market"),B::Veranda,R::Bays,1210,940,365,P::FishStall,P::LobsterPots,P::Cart},
        {TEXT("Lobster exchange"),B::Shed,R::Chicane,995,740,421,P::LobsterPots,P::FishStall,P::Barrel},
        {TEXT("Ropemaker's walk"),B::Shed,R::Promenade,1630,685,433,P::RopeReel,P::SailFrame,P::CableDrum},
        {TEXT("Lifeboat drill yard"),B::Yard,R::Pairs,1530,1030,289,P::Liferaft,P::Tender,P::Buoy},
        {TEXT("Propeller foundry"),B::Vault,R::Gallery,1280,905,572,P::Propeller,P::Kiln,P::Crane},
        {TEXT("Graving dock hall"),B::Hall,R::Promenade,1790,1100,625,P::Drydock,P::Winch,P::Propeller},
        {TEXT("Pilot chart room"),B::Parlor,R::Crescent,740,650,338,P::Chart,P::Compass,P::Archive},
        {TEXT("Lantern tender yard"),B::Court,R::Stage,1340,985,284,P::Beacon,P::Buoy,P::CableDrum},
        {TEXT("Diver's locker"),B::Parlor,R::Diagonal,720,635,342,P::DiverSuit,P::Wardrobe,P::TorpedoTank},
        {TEXT("Compressed air works"),B::Shed,R::Pairs,1230,820,489,P::TorpedoTank,P::Boiler,P::Engine},
        {TEXT("Bonded freight house"),B::Hall,R::Chicane,1470,960,491,P::Pallet,P::PrintingPress,P::Cart},
        {TEXT("Rum cask vault"),B::Vault,R::Bays,1175,790,452,P::Barrel,P::Pallet,P::CageCart},
        {TEXT("Steerage waiting hall"),B::Hall,R::Gallery,1260,820,420,P::Bench,P::TicketKiosk,P::TravelCases},
        {TEXT("Engine rebuilding shop"),B::Shed,R::Horseshoe,1450,900,550,P::Engine,P::Lift,P::Boiler},
        {TEXT("Steering gear shed"),B::Loft,R::Crossroad,1040,880,471,P::Rudder,P::Winch,P::CableDrum},
        {TEXT("Canvas loft"),B::Loft,R::Diagonal,1310,955,569,P::SailFrame,P::Sewing,P::RopeReel},
        {TEXT("Packet bell garden"),B::Court,R::Crescent,1020,860,285,P::FerryBell,P::Flowers,P::Bench},
        {TEXT("Harbor fire reservoir"),B::Yard,R::Courtside,1550,1075,298,P::WaterTower,P::Liferaft,P::Engine},
        {TEXT("Dock handcart depot"),B::Veranda,R::Chicane,1070,766,352,P::Cart,P::Pallet,P::TravelCases},
        {TEXT("Compass adjuster's shop"),B::Parlor,R::Plaza,760,690,352,P::Compass,P::Chart,P::Telescope},
        {TEXT("Captain's palm lounge"),B::Hall,R::Horseshoe,1190,880,517,P::Palm,P::Piano,P::Booth},
        {TEXT("Wherry race pavilion"),B::Veranda,R::Gallery,1390,940,386,P::RowBoat,P::FerryBell,P::Bench},
        {TEXT("Cable landing station"),B::Loft,R::Pairs,1075,790,471,P::CableDrum,P::Radio,P::Dispatch},
        {TEXT("Mooring winch house"),B::Shed,R::Bays,1120,735,458,P::Winch,P::Capstan,P::RopeReel},
        {TEXT("East pier ticket court"),B::Veranda,R::Crossroad,1040,940,352,P::TicketKiosk,P::Newspaper,P::Bench},
        {TEXT("Night packet post office"),B::Hall,R::Diagonal,1060,770,404,P::Postboxes,P::TravelCases,P::Dispatch},
        {TEXT("Quayside chandlery"),B::Parlor,R::Gallery,780,635,346,P::Radio,P::Buoy,P::Archive},
        {TEXT("First class dining salon"),B::Hall,R::Stage,1260,940,535,P::Piano,P::BanquetTable,P::Bar},
        {TEXT("Longshoremen's canteen"),B::Shed,R::Promenade,1150,785,408,P::Bar,P::Booth,P::FishStall},
        {TEXT("Slop chest outfitter"),B::Parlor,R::Pairs,755,645,355,P::Wardrobe,P::DiverSuit,P::Mirror},
        {TEXT("Ferry signal school"),B::Vault,R::Stage,1000,795,489,P::Dispatch,P::Beacon,P::Bench},
        {TEXT("Port quarantine wash"),B::Loft,R::Chicane,995,765,439,P::Washer,P::CageCart,P::Ironer},
        {TEXT("Freight tally office"),B::Parlor,R::Crescent,710,620,344,P::PrintingPress,P::Archive,P::Chart},
        {TEXT("Dockside barrage hold"),B::Vault,R::Pairs,1340,850,520,P::Boiler,P::TorpedoTank,P::Barrel},
        {TEXT("Marine instrument store"),B::Parlor,R::Bays,780,677,353,P::Telescope,P::Compass,P::Chart},
        {TEXT("Port provisioning hall"),B::Veranda,R::Plaza,1170,985,383,P::Produce,P::FishStall,P::Pallet},
        {TEXT("Lantern glass workshop"),B::Loft,R::Horseshoe,950,740,479,P::Kiln,P::Beacon,P::Mirror},
        {TEXT("Boatwright slip"),B::Shed,R::Diagonal,1420,950,532,P::Sawmill,P::RowBoat,P::Rudder},
        {TEXT("River rescue pen"),B::Yard,R::Horseshoe,1420,1170,277,P::Tender,P::Liferaft,P::Radio},
        {TEXT("Wreck auction yard"),B::Court,R::Chicane,1580,1080,286,P::Propeller,P::TravelCases,P::Pallet},
        {TEXT("Ballast pump pavilion"),B::Veranda,R::Crossroad,1160,906,391,P::Engine,P::Winch,P::TorpedoTank},
        {TEXT("Spray room laundry"),B::Hall,R::Promenade,944,713,381,P::Ironer,P::Sewing,P::CageCart},
        {TEXT("Passenger recital room"),B::Vault,R::Stage,1090,805,501,P::Bandstand,P::Piano,P::Speaker},
        {TEXT("Harbor master's terrace"),B::Court,R::Gallery,1120,975,288,P::Chart,P::FerryBell,P::Telescope},
#include "MotelHarborExpansion.inl"
    };
    static_assert(UE_ARRAY_COUNT(Roadside)==CatalogSize && UE_ARRAY_COUNT(Harbor)==CatalogSize);
    const FDesign& Design(bool Port,int Index)
    {
        check(Index>=0 && Index<CatalogSize);
        return (Port?Harbor:Roadside)[Index];
    }

    FVector2D Footprint(EProp Prop)
    {
        switch(Prop)
        {
        case P::CoffeeCart:case P::FruitCart:case P::GardenBarrow:case P::PopcornCart:return {89,49};
        case P::RecordCrates:case P::BookStall:case P::ClothingRail:case P::SneakerDisplay:return {105,53};
        case P::FragranceCounter:case P::GelatoCase:case P::Foosball:return {86,51};
        case P::FoodVan:return {171,83};
        case P::Aquarium:return {136,60};
        case P::ClockPavilion:return {66,66};
        case P::RideRocket:return {97,53};
        case P::CycleRack:return {135,58};
        case P::PrizeMachine:return {62,58};
        case P::ShadeSail:case P::Bonsai:case P::NeonSculpture:return {98,87};
        case P::Carousel:return {141,141};
        case P::BandShell:return {163,104};
        case P::Bandstand: case P::Drydock: case P::FilmScreen: return {256,175};
        case P::Trailer: case P::Tender: case P::PaintBooth: case P::SailFrame: return {201,102};
        case P::Bowling: return {250,85};
        case P::Sedan: case P::Lift: case P::RowBoat: case P::Canoe: return {178,78};
        case P::WaterTower: case P::Fountain: case P::Crane: return {135,126};
        case P::Sawmill: case P::Bar: case P::Ironer: case P::Billiards: case P::Engine: case P::BanquetTable: return {135,67};
        case P::GasPump: case P::TicketKiosk: case P::PhoneBooth: case P::DiverSuit: case P::Beacon: return {54,51};
        case P::FerryBell: case P::Postboxes: case P::Bench: case P::Flowers: return {112,49};
        case P::Palm: case P::Compass: case P::Parasol: case P::Telescope: return {95,92};
        default:return {98,68};
        }
    }
}
