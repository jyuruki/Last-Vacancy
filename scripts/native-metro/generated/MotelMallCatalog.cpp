#include "MotelDestination.h"
#include "MotelLayout.h"

namespace MotelDestination
{
namespace
{
using B=EBuilding;
using R=ERoute;
using P=EProp;
using S=ESection;
using A=EBypass;

// Dimensions are half-extents in centimetres. Each tenant has its own ground cut,
// second path, stair program and three-piece merchandise or public-space ensemble.
constexpr FDesign Galleria[]={
    {TEXT("Citrus Exchange"),B::Court,R::Promenade,1250,840,360,P::FruitCart,P::Produce,P::ShadeSail,S::SplitNave,A::FlankingAisles},
    {TEXT("Sunday Flower Market"),B::Veranda,R::Crescent,1030,900,496,P::GardenBarrow,P::Flowers,P::Parasol,S::Cloister,A::CrescentApron},
    {TEXT("The Spice Arcade"),B::Yard,R::Bays,1310,750,479,P::Produce,P::FruitCart,P::CoffeeCart,S::Sawtooth,A::Crosscut},
    {TEXT("Bakers' Steps"),B::Veranda,R::Stage,1060,930,462,P::Bakery,P::CoffeeCart,P::Bench,S::Terraces,A::OuterWalk},
    {TEXT("Lantern Night Market"),B::Court,R::Horseshoe,1380,850,445,P::ShadeSail,P::Produce,P::IceCream,S::Horseshoe,A::OffsetGate},
    {TEXT("Harvest Weigh House"),B::Court,R::Diagonal,1170,810,428,P::FoodVan,P::FruitCart,P::Pallet,S::Switchyard,A::NarrowSpur},
    {TEXT("Tea Garden Bazaar"),B::Veranda,R::Pairs,1050,980,411,P::Bonsai,P::CoffeeCart,P::Parasol,S::TwinCourts,A::IslandTurn},
    {TEXT("Orchard Conservatory"),B::Yard,R::Gallery,1320,850,394,P::GardenBarrow,P::FruitCart,P::Palm,S::Belvedere,A::OuterWalk},
    {TEXT("Picnic Basket Alley"),B::Court,R::Chicane,1190,750,377,P::BanquetTable,P::Flowers,P::FruitCart,S::Hairpin,A::Crosscut},
    {TEXT("Caffe Corso"),B::Veranda,R::Gallery,1100,760,360,P::CoffeeCart,P::Bench,P::Parasol,S::SplitNave,A::OuterWalk},
    {TEXT("Brick Oven Terrace"),B::Yard,R::Bays,1125,985,496,P::Kiln,P::Bakery,P::BanquetTable,S::Terraces,A::FlankingAisles},
    {TEXT("Lemon Ice Piazza"),B::Veranda,R::Plaza,1200,1080,479,P::GelatoCase,P::ShadeSail,P::FruitCart,S::Basin,A::CrescentApron},
    {TEXT("Drive-In Diner"),B::Court,R::Promenade,1460,850,462,P::FoodVan,P::Booth,P::FilmScreen,S::Causeway,A::OffsetGate},
    {TEXT("Boardwalk Grill"),B::Court,R::Chicane,1300,730,445,P::Bar,P::FoodVan,P::Parasol,S::Horseshoe,A::Crosscut},
    {TEXT("Rooftop Noodle Counter"),B::Veranda,R::Crescent,1150,875,428,P::FoodVan,P::BanquetTable,P::ShadeSail,S::Belvedere,A::FlankingAisles},
    {TEXT("Midnight Espresso Steps"),B::Yard,R::Horseshoe,1090,800,411,P::CoffeeCart,P::Bakery,P::Jukebox,S::Terraces,A::NarrowSpur},
    {TEXT("Pie Social"),B::Court,R::Courtside,1240,950,394,P::Bakery,P::Booth,P::Flowers,S::TwinCourts,A::OuterWalk},
    {TEXT("Pepper Lane Cantina"),B::Court,R::Diagonal,1360,790,377,P::FoodVan,P::FruitCart,P::Bench,S::Sawtooth,A::IslandTurn},
    {TEXT("Velvet Ribbon Atelier"),B::Yard,R::Gallery,980,790,360,P::ClothingRail,P::Sewing,P::Mirror,S::Cloister,A::FlankingAisles},
    {TEXT("Sole Exchange"),B::Veranda,R::Crossroad,1180,870,496,P::SneakerDisplay,P::Bench,P::CycleRack,S::Switchyard,A::Crosscut},
    {TEXT("The Hat Arcade"),B::Court,R::Bays,1240,810,479,P::ClothingRail,P::Mirror,P::Flowers,S::SplitNave,A::OffsetGate},
    {TEXT("Crystal Fragrance Court"),B::Court,R::Crescent,1140,980,462,P::FragranceCounter,P::Fountain,P::Mirror,S::Basin,A::IslandTurn},
    {TEXT("Vintage Tailors' Row"),B::Veranda,R::Promenade,1330,760,445,P::Sewing,P::ClothingRail,P::Wardrobe,S::Sawtooth,A::NarrowSpur},
    {TEXT("Luggage Gallery"),B::Yard,R::Diagonal,1290,810,428,P::TravelCases,P::Bench,P::ClockPavilion,S::Causeway,A::OuterWalk},
    {TEXT("Runway Crossing"),B::Court,R::Stage,1260,920,411,P::ClothingRail,P::Speaker,P::Mirror,S::Crossing,A::CrescentApron},
    {TEXT("Streetwear Steps"),B::Court,R::Gallery,1190,885,394,P::SneakerDisplay,P::RecordCrates,P::ClothingRail,S::Terraces,A::OffsetGate},
    {TEXT("Silk Scarf Veranda"),B::Veranda,R::Gallery,1170,860,377,P::Loom,P::ClothingRail,P::Parasol,S::Horseshoe,A::FlankingAisles},
    {TEXT("The Listening Yard"),B::Veranda,R::Pairs,1030,970,360,P::RecordCrates,P::Jukebox,P::Speaker,S::Cloister,A::Crosscut},
    {TEXT("Bandstand Walk"),B::Court,R::Stage,1440,910,496,P::BandShell,P::Speaker,P::Bench,S::Horseshoe,A::OuterWalk},
    {TEXT("Piano Conservatory"),B::Court,R::Gallery,1190,1050,479,P::Piano,P::Flowers,P::Bench,S::TwinCourts,A::CrescentApron},
    {TEXT("Buskers' Corner"),B::Veranda,R::Crossroad,1040,800,462,P::Bandstand,P::RecordCrates,P::CoffeeCart,S::Hairpin,A::OffsetGate},
    {TEXT("Vinyl After Dark"),B::Yard,R::Diagonal,1280,785,445,P::RecordCrates,P::Speaker,P::Jukebox,S::SplitNave,A::IslandTurn},
    {TEXT("The Rehearsal Terrace"),B::Court,R::Stage,1130,990,428,P::BandShell,P::Piano,P::Speaker,S::Terraces,A::NarrowSpur},
    {TEXT("Dance Pavilion"),B::Court,R::Courtside,1180,950,411,P::NeonSculpture,P::Jukebox,P::Booth,S::Crossing,A::FlankingAisles},
    {TEXT("Needle Drop Lane"),B::Veranda,R::Bays,1410,730,394,P::Jukebox,P::RecordCrates,P::Newspaper,S::Sawtooth,A::OuterWalk},
    {TEXT("Brass Ensemble Court"),B::Yard,R::Crescent,1250,995,377,P::Organ,P::BandShell,P::Bench,S::Belvedere,A::Crosscut},
    {TEXT("Marquee Matinee"),B::Court,R::Stage,1410,1010,360,P::FilmScreen,P::PopcornCart,P::TicketKiosk,S::Horseshoe,A::IslandTurn},
    {TEXT("Reel Courtyard"),B::Court,R::Plaza,1350,1050,496,P::Projector,P::FilmScreen,P::Bench,S::Basin,A::OuterWalk},
    {TEXT("Double Feature"),B::Veranda,R::Pairs,1480,970,479,P::FilmScreen,P::TicketKiosk,P::PopcornCart,S::TwinCourts,A::FlankingAisles},
    {TEXT("Backlot Food Row"),B::Yard,R::Chicane,1310,770,462,P::PopcornCart,P::FoodVan,P::Parasol,S::Switchyard,A::OffsetGate},
    {TEXT("Premiere Staircase"),B::Court,R::Promenade,1200,900,445,P::TicketKiosk,P::NeonSculpture,P::Bench,S::Terraces,A::Crosscut},
    {TEXT("Studio Costume House"),B::Court,R::Gallery,1040,820,428,P::Wardrobe,P::ClothingRail,P::Mirror,S::SplitNave,A::NarrowSpur},
    {TEXT("Open-Air Revue"),B::Veranda,R::Stage,1470,990,411,P::BandShell,P::PopcornCart,P::Speaker,S::Belvedere,A::OuterWalk},
    {TEXT("Soundstage Annex"),B::Yard,R::Diagonal,1320,950,394,P::Speaker,P::Projector,P::FilmScreen,S::Crossing,A::Crosscut},
    {TEXT("Celluloid Passage"),B::Veranda,R::Bays,1390,745,377,P::Projector,P::RecordCrates,P::TicketKiosk,S::Causeway,A::OffsetGate},
    {TEXT("Orbit Playland"),B::Court,R::Crescent,1180,1020,360,P::RideRocket,P::PrizeMachine,P::Bench,S::Basin,A::OffsetGate},
    {TEXT("The Carousel Walk"),B::Veranda,R::Horseshoe,1280,1090,496,P::Carousel,P::PopcornCart,P::TicketKiosk,S::Cloister,A::OuterWalk},
    {TEXT("Clockwork Toy Row"),B::Yard,R::Chicane,1275,815,479,P::RideRocket,P::ClockPavilion,P::PrizeMachine,S::Sawtooth,A::Crosscut},
    {TEXT("Pinball Pier"),B::Court,R::Bays,1350,760,462,P::PrizeMachine,P::Jukebox,P::NeonSculpture,S::Causeway,A::NarrowSpur},
    {TEXT("Pocket Stadium"),B::Court,R::Courtside,1380,1010,445,P::Foosball,P::Bench,P::Speaker,S::TwinCourts,A::IslandTurn},
    {TEXT("Starcade"),B::Veranda,R::Diagonal,1215,880,428,P::ShootingStars,P::PrizeMachine,P::RideRocket,S::SplitNave,A::FlankingAisles},
    {TEXT("Prize Redemption Steps"),B::Yard,R::Crossroad,1140,925,411,P::PrizeMachine,P::PopcornCart,P::SneakerDisplay,S::Terraces,A::OffsetGate},
    {TEXT("Bowling Social"),B::Veranda,R::Promenade,1420,870,394,P::Bowling,P::Foosball,P::Bar,S::Hairpin,A::NarrowSpur},
    {TEXT("Kite Festival Green"),B::Court,R::Plaza,1360,1050,377,P::ShadeSail,P::RideRocket,P::GardenBarrow,S::Belvedere,A::CrescentApron},
    {TEXT("Two Spokes Cycleworks"),B::Veranda,R::Pairs,1210,790,360,P::CycleRack,P::Bench,P::Tyres,S::SplitNave,A::Crosscut},
    {TEXT("Kayak Crossing"),B::Yard,R::Crossroad,1380,975,496,P::Canoe,P::CycleRack,P::ShadeSail,S::Crossing,A::OuterWalk},
    {TEXT("The Running Club"),B::Court,R::Promenade,1350,890,479,P::SneakerDisplay,P::CycleRack,P::Bench,S::Cloister,A::OffsetGate},
    {TEXT("Outfitters' Overlook"),B::Court,R::Gallery,1380,920,462,P::Canoe,P::Campfire,P::TravelCases,S::Belvedere,A::NarrowSpur},
    {TEXT("Rally Auto Show"),B::Veranda,R::Diagonal,1450,900,445,P::Sedan,P::Tyres,P::TicketKiosk,S::Switchyard,A::IslandTurn},
    {TEXT("Racket Court Cafe"),B::Yard,R::Courtside,1300,1000,428,P::Foosball,P::Parasol,P::CoffeeCart,S::TwinCourts,A::FlankingAisles},
    {TEXT("Roller Rink Terrace"),B::Veranda,R::Crescent,1390,950,411,P::SneakerDisplay,P::Jukebox,P::Speaker,S::Terraces,A::OuterWalk},
    {TEXT("Surfboards and Sails"),B::Court,R::Horseshoe,1410,850,394,P::SailFrame,P::Canoe,P::Palm,S::Causeway,A::Crosscut},
    {TEXT("Expedition Basecamp"),B::Court,R::Pairs,1200,990,377,P::Campfire,P::Canoe,P::ShadeSail,S::Horseshoe,A::IslandTurn},
    {TEXT("Between the Pages"),B::Yard,R::Bays,1160,820,360,P::BookStall,P::CoffeeCart,P::Bench,S::SplitNave,A::NarrowSpur},
    {TEXT("Reading Garden"),B::Court,R::Gallery,1220,960,496,P::BookStall,P::Bonsai,P::Bench,S::Cloister,A::OuterWalk},
    {TEXT("Ink and Paper"),B::Court,R::Diagonal,1240,790,479,P::PrintingPress,P::BookStall,P::Newspaper,S::Sawtooth,A::FlankingAisles},
    {TEXT("Clayworks Court"),B::Veranda,R::Courtside,1110,970,462,P::Kiln,P::KilnRack,P::GardenBarrow,S::Basin,A::Crosscut},
    {TEXT("Sculptors' Landing"),B::Yard,R::Plaza,1370,965,445,P::NeonSculpture,P::Gantry,P::Bench,S::Belvedere,A::OffsetGate},
    {TEXT("Weavers' Hall"),B::Veranda,R::Bays,1290,830,428,P::Loom,P::Sewing,P::ClothingRail,S::Hairpin,A::FlankingAisles},
    {TEXT("Glassmakers' Walk"),B::Court,R::Promenade,1370,785,411,P::Kiln,P::NeonSculpture,P::FragranceCounter,S::Causeway,A::CrescentApron},
    {TEXT("Writers' Steps"),B::Court,R::Diagonal,1030,910,394,P::BookStall,P::Newspaper,P::CoffeeCart,S::Terraces,A::IslandTurn},
    {TEXT("Print Fair"),B::Veranda,R::Crossroad,1290,975,377,P::PrintingPress,P::BookStall,P::ShadeSail,S::Crossing,A::NarrowSpur},
    {TEXT("Lotus Water Court"),B::Court,R::Crescent,1350,1090,360,P::Aquarium,P::Fountain,P::Bonsai,S::Basin,A::OuterWalk},
    {TEXT("Botanical Exchange"),B::Court,R::Pairs,1240,980,496,P::GardenBarrow,P::Bonsai,P::Flowers,S::TwinCourts,A::Crosscut},
    {TEXT("Specimen Palm Walk"),B::Veranda,R::Promenade,1320,840,479,P::Palm,P::GardenBarrow,P::Bench,S::SplitNave,A::OuterWalk},
    {TEXT("Fountain-of-Fans Terrace"),B::Yard,R::Plaza,1320,1020,462,P::Fountain,P::ShadeSail,P::Bench,S::Terraces,A::CrescentApron},
    {TEXT("Topiary Passage"),B::Veranda,R::Bays,1300,790,445,P::Hedge,P::Bonsai,P::GardenBarrow,S::Sawtooth,A::IslandTurn},
    {TEXT("The Orchid House"),B::Court,R::Gallery,1040,920,428,P::Flowers,P::GardenBarrow,P::FragranceCounter,S::Cloister,A::NarrowSpur},
    {TEXT("Rain Garden Outlook"),B::Court,R::Horseshoe,1320,1000,411,P::Aquarium,P::Palm,P::Bench,S::Belvedere,A::IslandTurn},
    {TEXT("Sun Dial Lawn"),B::Veranda,R::Courtside,1430,1070,394,P::ClockPavilion,P::Bonsai,P::Palm,S::Crossing,A::OffsetGate},
    {TEXT("Birdsong Grove"),B::Yard,R::Crescent,1190,1040,377,P::Bonsai,P::ShadeSail,P::Fountain,S::Horseshoe,A::Crosscut},
    {TEXT("Frequency Electronics"),B::Court,R::Bays,1215,820,360,P::Radio,P::NeonSculpture,P::Speaker,S::Switchyard,A::FlankingAisles},
    {TEXT("Laser Tag Rotunda"),B::Veranda,R::Chicane,1180,990,496,P::NeonSculpture,P::ShootingStars,P::PrizeMachine,S::Basin,A::Crosscut},
    {TEXT("The Model Railway"),B::Yard,R::Gallery,1300,870,479,P::RideRocket,P::ClockPavilion,P::TicketKiosk,S::Hairpin,A::OuterWalk},
    {TEXT("Lamp and Lantern"),B::Veranda,R::Pairs,1100,875,462,P::NeonSculpture,P::ShadeSail,P::FragranceCounter,S::Cloister,A::IslandTurn},
    {TEXT("Home Audio Gallery"),B::Court,R::Diagonal,1210,805,445,P::Speaker,P::RecordCrates,P::Radio,S::Sawtooth,A::OffsetGate},
    {TEXT("Arcade Repair Exchange"),B::Court,R::Crossroad,1180,885,428,P::PrizeMachine,P::Radio,P::Dispatch,S::SplitNave,A::NarrowSpur},
    {TEXT("Science Discovery Deck"),B::Veranda,R::Courtside,1320,975,411,P::Orrery,P::Aquarium,P::Microscope,S::Belvedere,A::FlankingAisles},
    {TEXT("Sports Watch Lane"),B::Yard,R::Promenade,1320,795,394,P::ClockPavilion,P::SneakerDisplay,P::Mirror,S::Causeway,A::Crosscut},
    {TEXT("Signals Pavilion"),B::Court,R::Plaza,1320,1035,377,P::Dish,P::Radio,P::NeonSculpture,S::Crossing,A::OuterWalk},
    {TEXT("Sky Lounge"),B::Veranda,R::Gallery,1285,925,360,P::Parasol,P::Bar,P::Palm,S::Belvedere,A::CrescentApron},
    {TEXT("Seabreeze Dining Deck"),B::Yard,R::Bays,1280,950,496,P::FoodVan,P::BanquetTable,P::ShadeSail,S::Terraces,A::NarrowSpur},
    {TEXT("Champagne Garden"),B::Veranda,R::Crescent,1100,960,479,P::FragranceCounter,P::Flowers,P::Parasol,S::Cloister,A::OuterWalk},
    {TEXT("Solstice Sky Cinema"),B::Court,R::Stage,1490,940,462,P::FilmScreen,P::Projector,P::ShadeSail,S::Horseshoe,A::Crosscut},
    {TEXT("Sunset Car Exhibit"),B::Court,R::Pairs,1420,955,445,P::Sedan,P::CycleRack,P::Bench,S::TwinCourts,A::NarrowSpur},
    {TEXT("The Aviary Canopy"),B::Veranda,R::Gallery,1230,870,428,P::ShadeSail,P::Bonsai,P::Palm,S::Causeway,A::IslandTurn},
    {TEXT("The Lookout Cafe"),B::Yard,R::Promenade,1180,885,411,P::CoffeeCart,P::Telescope,P::Bench,S::Belvedere,A::OffsetGate},
    {TEXT("Long Table Terrace"),B::Court,R::Diagonal,1300,975,394,P::BanquetTable,P::Parasol,P::Bakery,S::Terraces,A::OuterWalk},
    {TEXT("Moonlight Concert Deck"),B::Court,R::Stage,1430,1030,377,P::BandShell,P::Piano,P::NeonSculpture,S::Crossing,A::FlankingAisles},
    {TEXT("Parcel Arcade"),B::Yard,R::Bays,1220,770,360,P::Postboxes,P::Cart,P::TravelCases,S::SplitNave,A::Crosscut},
    {TEXT("Flower Delivery Court"),B::Veranda,R::Crossroad,1200,910,496,P::GardenBarrow,P::Cart,P::Flowers,S::Switchyard,A::NarrowSpur},
    {TEXT("Market Loading Quay"),B::Court,R::Chicane,1430,795,479,P::FoodVan,P::Pallet,P::FruitCart,S::Causeway,A::FlankingAisles},
    {TEXT("Clocktower Crossing"),B::Court,R::Promenade,1350,970,462,P::ClockPavilion,P::Newspaper,P::Bench,S::Crossing,A::CrescentApron},
    {TEXT("Valet Arrival Grove"),B::Veranda,R::Crescent,1410,930,445,P::Sedan,P::TicketKiosk,P::Palm,S::Horseshoe,A::OffsetGate},
    {TEXT("Tram Stop Social"),B::Yard,R::Plaza,1395,795,428,P::Bench,P::ClockPavilion,P::FoodVan,S::Hairpin,A::OuterWalk},
    {TEXT("Transit Bike Exchange"),B::Court,R::Diagonal,1320,805,411,P::CycleRack,P::CoffeeCart,P::Newspaper,S::Sawtooth,A::Crosscut},
    {TEXT("Lost Property Arcade"),B::Court,R::Chicane,1130,845,394,P::TravelCases,P::Postboxes,P::ClockPavilion,S::Cloister,A::NarrowSpur},
    {TEXT("Courier Steps"),B::Veranda,R::Pairs,1140,950,377,P::CycleRack,P::Cart,P::CoffeeCart,S::Terraces,A::IslandTurn},
    {TEXT("Midnight Jubilee"),B::Veranda,R::Plaza,1500,1120,360,P::Carousel,P::ClockPavilion,P::PopcornCart,S::Cloister,A::CrescentApron},
    {TEXT("The Kelp Conservatory"),B::Court,R::Horseshoe,1490,1090,496,P::Aquarium,P::Bonsai,P::Fountain,S::Basin,A::OuterWalk},
    {TEXT("Prism Parade"),B::Court,R::Diagonal,1520,1010,479,P::NeonSculpture,P::Mirror,P::BandShell,S::Switchyard,A::Crosscut},
    {TEXT("Solstice Amphitheatre"),B::Veranda,R::Stage,1550,1140,462,P::BandShell,P::Organ,P::ShadeSail,S::Terraces,A::FlankingAisles},
    {TEXT("The Astronomer's Clock"),B::Yard,R::Crescent,1490,1090,445,P::ClockPavilion,P::Orrery,P::Telescope,S::Belvedere,A::IslandTurn},
};
static_assert(UE_ARRAY_COUNT(Galleria)==CatalogSize);
}

const FDesign& MallDesign(int Index)
{
    check(Index>=0 && Index<CatalogSize);
    return Galleria[Index];
}

const FDesign& DesignForModule(uint8 Module,int Index)
{
    return Module==FMotelLayout::MallWing?MallDesign(Index):Design(Module==FMotelLayout::FerryWing,Index);
}

void DrawMallCatalog(int32 Seed,TArray<int>& Destinations,FRandomStream& Geometry)
{
    // Independent tenant draw; rare discovery probabilities match the other maps.
    DrawCatalog(false,Seed,Destinations,Geometry);
    Destinations.SetNum(PerVisit);
}
}
