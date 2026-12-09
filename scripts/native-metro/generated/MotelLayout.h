#pragma once
#include "CoreMinimal.h"
#include "MotelPassageMask.h"

struct FMotelLayout
{
    // Generation 24 reserves a venue pair in the high byte and two bits for the map size.
    static bool IsMetro(int32 Seed){const uint32 Tag=uint32(Seed)>>24;return Tag==0x3a || Tag==0x3b;}
    static bool IsRailNetwork(int32 Seed){const uint32 Tag=uint32(Seed)>>24;return Tag>=0x38 && Tag<=0x3b;}
    static bool IsInterchange(int32 Seed){const uint32 Tag=uint32(Seed)>>24;return Tag>=0x36 && Tag<=0x3b;}
    static bool HasVenueArchitecture(int32 Seed){const uint32 Tag=uint32(Seed)>>24;return Tag>=0x30 && Tag<=0x3b;}
    static int SizedVenue(int32 Seed){
        const uint32 Tag=uint32(Seed)>>24;
        if(IsInterchange(Seed))return 6;
        if(HasVenueArchitecture(Seed))return 4+int((Tag-0x30)/2);
        return Tag>=0x20 && Tag<=0x2d?int((Tag-0x20)/2):INDEX_NONE;
    }
    static int SizeOf(int32 Seed){return SizedVenue(Seed)>=0?int((uint32(Seed)>>22)&3u):1;}
    static bool IsAtlas(int32 Seed){return SizedVenue(Seed)>=4;}
    static int TargetSpaces(int32 Seed){
        constexpr int Low[]={8,18,35,60},Span[]={5,8,16,41};
        const int Size=SizeOf(Seed);
        const int Count=Low[Size]+(IsStandardSite(Seed)?Span[Size]/2:int(GetTypeHash(uint32(Seed)*2654435761u)%Span[Size]));
        // Two three-stop lines share one transfer hall, even on the smallest railway.
        return IsMetro(Seed)?FMath::Max(11,Count):Count;
    }
    static FMotelLayout BuildAtlas(int32 Seed);
    static constexpr int32 FerrySeed=-2147483647;
    // Version the seed space so a saved voyage always replays its original site.
    static int32 NewRunSeed(bool Ferry){return int32((Ferry?0xb2000000u:0x7c000000u)|uint32(FMath::RandRange(1,0x00fffffe)));}
    static bool IsStandardSite(int32 Seed){const uint32 Tag=uint32(Seed)>>24;return (SizedVenue(Seed)>=0 && !(Tag&1u)) || Tag==0x7b || Tag==0xb3 || Tag==0x9f || Tag==0x48 || Tag==0x4a || Tag==0x4c || Tag==0x4e;}
    static bool IsAdjoiningSeed(int32 Seed){const uint32 Tag=uint32(Seed)>>24;return SizedVenue(Seed)==0 || SizedVenue(Seed)==1 || Tag==0x7c || Tag==0xb2 || Tag==0x7b || Tag==0xb3;}
    static int32 NewMallSeed(){return int32(0x9e000000u|uint32(FMath::RandRange(1,0x00fffffe)));}
    static bool IsOpenMallSeed(int32 Seed){const uint32 Tag=uint32(Seed)>>24;return SizedVenue(Seed)==2 || Tag==0x9e || Tag==0x9f;}
    static bool IsContinuousMallSeed(int32 Seed){return (uint32(Seed)>>24)==0x9d || IsOpenMallSeed(Seed);}
    static bool IsMallSeed(int32 Seed){return (uint32(Seed)>>24)==0x9c || IsContinuousMallSeed(Seed);}
    static bool HasRandomOpening(int32 Seed){const uint32 Tag=uint32(Seed)>>24;return IsAtlas(Seed) || IsAdjoiningSeed(Seed) || Tag==0x7d || Tag==0xb1 || IsMallSeed(Seed) || IsNatureSeed(Seed);}
    static bool IsSummitSeed(int32 Seed){const uint32 Tag=uint32(Seed)>>24;return Tag==0x4c || Tag==0x4d;}
    static bool IsWildNatureSeed(int32 Seed){const uint32 Tag=uint32(Seed)>>24;return SizedVenue(Seed)==3 || Tag==0x4e || Tag==0x4f;}
    static bool IsRidgeSeed(int32 Seed){const uint32 Tag=uint32(Seed)>>24;return Tag==0x4a || Tag==0x4b || IsSummitSeed(Seed) || IsWildNatureSeed(Seed);}
    static bool IsNatureSeed(int32 Seed){const uint32 Tag=uint32(Seed)>>24;return Tag==0x48 || Tag==0x49 || IsRidgeSeed(Seed);}
    static bool IsOpenWorld(int32 Seed){return IsNatureSeed(Seed) || SizedVenue(Seed)==6;}
    static int32 NewNatureSeed(bool Procedural=true){return int32((Procedural?0x4f000000u:0x4e000000u)|uint32(FMath::RandRange(1,0x00fffffe)));}
    enum EModule:uint8 { Office,Laundry,Generator,Guest,Court,Workshop,Diner,IceHouse,Pool,Arcade,Linen,Store,
        DepartureHall, Baggage, ShorePower, Boarding, MailShed, Customs, PassengerDeck, EngineRoom, Wheelhouse, MotelWing=64, FerryWing, MallWing, NatureWing, ImpossibleHotel, TowerFloor, RailStation };
    static bool IsShip(uint8 Type){return Type>=PassengerDeck && Type<=Wheelhouse;}
    static bool IsDistrict(uint8 Type){return Type==MotelWing || Type==FerryWing || Type==MallWing;}
    static bool IsFerrySeed(int32 Seed){const uint32 Tag=uint32(Seed)>>24;return SizedVenue(Seed)==1 || Seed==FerrySeed || Tag==0xb1 || Tag==0xb2 || Tag==0xb3 || (Seed<0 && Seed>=-0x3ffffffe);}
    static bool IsExpandedSeed(int32 Seed){return Seed==0 || HasRandomOpening(Seed) || IsFerrySeed(Seed) || (uint32(Seed)>>24)==0x7eu;}
    enum EAccess:uint8 { Threshold,ServiceShutter,Breezeway,DeliveryYard };
    struct FRoom
    {
        FIntPoint Slot{0,0};
        FVector Center=FVector::ZeroVector;
        FVector2D Half{770,540};
        uint8 Module=Office;
        int Height=350;
        int District=-1, DistrictSeed=0;
        bool MountainTerrain=false;
        bool bVenueArchitecture=false;
        int8 RailLine=INDEX_NONE,RailLevel=INDEX_NONE;
        int8 RailAxis=INDEX_NONE,RailForm=0,RailBuffer=0,RailDistrict=INDEX_NONE;
        int8 MetroTheme=INDEX_NONE,RailOrdinal=INDEX_NONE;
        bool MetroMain=false;
        int16 RailName=INDEX_NONE;
        int32 SnowSeed=0;
        int8 MallZone=INDEX_NONE, MallRole=INDEX_NONE;
        FVector MallAlong=FVector::ForwardVector, MallAcross=FVector::RightVector;
        int BaySide=INDEX_NONE;
        float BayOffset=0,BayHalf=0,BayDepth=0;
    };
    struct FPassage
    {
        int A=0,B=0,SideA=0;
        FVector MouthA=FVector::ZeroVector,MouthB=FVector::ZeroVector;
        float HalfWidth=125;
        uint8 Style=Threshold;
        TArray<FVector> Path;
        TArray<float> Widths;
        float GateDepth=22;
        bool Outside=false;
        int16 RailCourtPeer=INDEX_NONE;
        FVector Mid() const {return (MouthA+MouthB)*.5;}
        double Depth() const {return FVector::DotProduct(MouthB-MouthA,FMotelLayout::Normal(SideA));}
        double Length() const;
        double DepthOf(FVector Point) const {return FVector::DotProduct(Point-MouthA,FMotelLayout::Normal(SideA));}
        FVector Section(double Distance,float* OutHalfWidth=nullptr) const;
        FVector GatePoint() const {return Section(GateDepth);}
        const TCHAR* Name() const;
    };
    struct FEntrance
    {
        int Room=0,Side=0;
        float Offset=0,Depth=300;
        int Hand=1;
        bool Window=false;
        FVector Threshold=FVector::ZeroVector;
        FVector Exit=FVector::ZeroVector;
        FVector Hidden=FVector::ZeroVector;
    };
    TArray<FRoom> Rooms;
    TArray<FPassage> Passages;
    TArray<FEntrance> Entrances;
    int StartingRoom=0;
    static FMotelLayout Generate(int32 Seed,bool AdjoiningCore=false);
    void FitAdjoiningParcels(int32 Count,int32 Anchor);
    static FMotelLayout FerryTerminal();
    static FMotelLayout GeneratedWaterfront(int32 Seed,bool Adjoining=false);
    static FMotelLayout BuildNature(int32 Seed);
    int OpenTrailAtStart() const;
    static FMotelLayout BuildMall(int32 Seed);
    static FMotelLayout BuildShoppingTerraces(int32 Seed);
    static FMotelLayout BuildOpenMall(int32 Seed);
    int AdjacentShoppingArea(int Index,int Side) const;
    FMotelPassageMask PublicConcourseEdges() const;
    static bool VerifyMallSeed(int32 Seed);
    static float FerryDoorOffset(uint8 Module,int Side);
    void ChooseOpening(int32 Seed);
    bool ExpandDistricts(int32 Seed);
    int PlayableRoomCount() const;
    static const TCHAR* Name(uint8 Module);
    static FVector Normal(int Side);
    static FVector Tangent(int Side);
    FVector WallPoint(int R,int Side,float Offset=0) const;
    int PassageOn(int R,int Side) const;
    int At(FVector Point) const;
    bool BetweenMetroStations(FVector Point,int Room,int Passage) const;
    int InPassage(FVector Point) const;
    int NextRoom(int From,int To,const FMotelPassageMask& AllowedEdges) const;
    int Connection(int A,int B) const;
    FMotelPassageMask AllOpen() const {FMotelPassageMask Mask;for(int I=0;I<Passages.Num();++I)Mask.Add(I);return Mask;}
    FString Signature() const;
    FString Summary() const;
};

