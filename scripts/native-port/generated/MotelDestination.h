#pragma once

#include "CoreMinimal.h"

namespace MotelDestination
{
    enum class EBuilding : uint8 { Court, Yard, Veranda, Loft, Shed, Vault, Hall, Parlor };
    enum class ERoute : uint8 { Promenade, Pairs, Horseshoe, Gallery, Chicane, Crossroad, Courtside, Bays, Crescent, Plaza, Stage, Diagonal };
    enum class EProp : uint8 {
        Fountain, Bandstand, FilmScreen, TicketKiosk, Trailer, TravelCases, GasPump, Sedan, Lift, Tyres,
        Billiards, Jukebox, Booth, Bar, Piano, Speaker, BanquetTable, Flowers, Hedge, Parasol,
        Campfire, Canoe, Wardrobe, Mirror, CageCart, Washer, Ironer, Boiler, Produce, Bakery,
        IceCream, PhoneBooth, Newspaper, Postboxes, Bowling, ShootingStars, Telescope, Projector,
        Sawmill, PaintBooth, Kiln, PrintingPress, Sewing, Radio, Dispatch, Archive,
        Winch, Buoy, Tender, Crane, Capstan, FishStall, LobsterPots, RopeReel, Liferaft, Propeller,
        Drydock, Chart, Beacon, DiverSuit, TorpedoTank, Pallet, Barrel, Bench, Engine, Rudder,
        SailFrame, FerryBell, WaterTower, Cart, Compass, Palm, RowBoat, CableDrum,
        Press, Turbine, Dish, Capsule, Safe, Orrery, KilnRack, Dynamo, Loom, Microscope, Organ, Gantry,
        CoffeeCart, RecordCrates, BookStall, ClothingRail, SneakerDisplay, CycleRack,
        FruitCart, FoodVan, GelatoCase, PopcornCart, RideRocket, PrizeMachine,
        Aquarium, FragranceCounter, NeonSculpture, GardenBarrow, ClockPavilion, Carousel,
        BandShell, ShadeSail, Foosball, Bonsai
    };
    enum class ESection : uint8 { Original, SplitNave, Terraces, Hairpin, Switchyard, Crossing, TwinCourts, Cloister, Causeway, Belvedere, Sawtooth, Basin, Horseshoe };
    enum class EBypass : uint8 { Plain, FlankingAisles, CrescentApron, Crosscut, NarrowSpur, IslandTurn, OffsetGate, OuterWalk };
    struct FDesign {
        const TCHAR* Name;
        EBuilding Building;
        ERoute Route;
        int HalfX, HalfY, Height;
        EProp Hero, Companion, Detail;
        ESection Section=ESection::Original;
        EBypass Bypass=EBypass::Plain;
    };
    constexpr int OrdinaryDesigns=108;
    constexpr int CatalogSize=OrdinaryDesigns+5;
    void DrawCatalog(bool Port,int32 Seed,TArray<int>& Destinations,FRandomStream& Geometry);
    inline bool Rare(int Index){return Index>=OrdinaryDesigns;}
    constexpr int PerVisit=7;
    const FDesign& Design(bool Port,int Index);
    const FDesign& MallDesign(int Index);
    const FDesign& DesignForModule(uint8 Module,int Index);
    void DrawMallCatalog(int32 Seed,TArray<int>& Destinations,FRandomStream& Geometry);
    FVector2D Footprint(EProp Prop);
    inline bool Outside(EBuilding Building){return Building==EBuilding::Court || Building==EBuilding::Yard || Building==EBuilding::Veranda;}
}

