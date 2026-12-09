#pragma once

#include "MotelLayout.h"

// All plan geometry is in world centimetres. Paths report the foot of a walking character.
struct FMotelInterior
{
    struct FWall { FVector A,B; float Height=305; uint8 Style=0; };
    struct FCell { FVector Center; FBox2D Bounds; FString Role; };
    struct FOpening { FVector Center; int32 A,B; float Width; bool Framed=false; };
    enum EStairForm : uint8 { SupperStair, PressLanding, LoadingRamp, SwitchgearStair, StaffStair };
    struct FStair
    {
        FVector Foot,Top,Landing=FVector::ZeroVector;
        TArray<FVector> Path;
        float Width=168,FootWidth=168;
        EStairForm Form=SupperStair;
        bool Turn=false;
        FVector EntryDir() const {return (Path[1]-Foot).GetSafeNormal2D();}
        FVector ExitDir() const {return (Top-Path[Path.Num()-2]).GetSafeNormal2D();}
        FVector Approach() const {return Foot-EntryDir()*80.;}
        FVector UpperAccess() const {return Top+ExitDir()*76.;}
        float Breadth(FVector At) const
        {return FMath::Lerp(FootWidth,Width,float(FMath::Clamp(FVector::Dist2D(At,Foot)/180.,0.,1.)));}
        bool Locate(FVector Capsule,double& Along,FVector& Surface) const;
        void Between(double From,double To,TArray<FVector>& Marks) const;
    };
    struct FFixture { FVector Center; FVector2D Half; uint8 Model=0; float Yaw=0; bool AgainstWall=false; };
    struct FBuildingMass {
        TArray<FVector2D> Footprint; // counterclockwise, in world space
        bool Island=false;
        bool Blocks(FVector2D From,FVector2D To,double Margin) const;
        bool Touches(const FBox2D& Bounds,double Margin) const;
        FVector2D OutsideCorner(int Index,double Gap) const;
    };
    TArray<FBuildingMass> Masses;
    TArray<FVector> Circuit;
    TOptional<FFixture> StationPad,GunPad,ExpeditionPad;
    bool FreeDestinationSite(const FBox2D& Bounds,double Clearance=0.) const;
    void PlanBuildingMasses(const FMotelLayout::FRoom& R,const TArray<FBox2D>& Frontages);
    struct FPlatform {FVector Min,Max;};
    struct FGuard {FVector A,B,Inward;};
    int32 Columns=0,Rows=0;
    uint8 Type=0;
    FVector Origin=FVector::ZeroVector;
    FVector Axis=FVector::ForwardVector, Out=FVector::RightVector;
    FVector DeckMin=FVector::ZeroVector,DeckMax=FVector::ZeroVector;
    FVector LookoutMin=FVector::ZeroVector,LookoutMax=FVector::ZeroVector;
    FVector UpperStation=FVector::ZeroVector,LowerStation=FVector::ZeroVector;
    float UpperYaw=0,LowerYaw=0;
    TArray<FWall> Walls;
    TArray<FCell> Cells;
    TArray<FOpening> Openings;
    TArray<FStair> Stairs;
    TArray<FFixture> Fixtures;
    struct FShop {
        enum class ETrade : uint8 { Records, Books, Botanicals, Surf };
        ETrade Trade;
        FVector Center,Along,Front;
        double W,D;
        int BackWall=INDEX_NONE;
        int Address=0;
        FVector At(double X,double Y,double Z=0.) const { return Center+Along*X+Front*Y+FVector(0,0,Z); }
        double FrontDoor() const {return -W*.39;}
        int ShutterSide() const {return (Address+int(Trade))%2?1:-1;}
        FVector ShutterCenter() const {return At(ShutterSide()*W,0.);}
        struct FSolid { FVector2D Center,Size; enum EKind { FrontCase, SideCase, BackWall, Stock, Table } Kind; };
        TArray<FSolid> Solids() const;
    };
    TOptional<FShop> Shop;
    TArray<FPlatform> Platforms;
    TArray<FGuard> GuardEdges;
    FVector ViewFloor=FVector::ZeroVector,ViewTarget=FVector::ZeroVector;
    bool IsDistinct() const {return Type!=FMotelLayout::Workshop;}
    bool UpperRoute(FVector A,FVector B,TArray<FVector>& Marks) const;
    void BuildPlatformEdges(const FMotelLayout::FRoom& Room);
    static bool Supports(uint8 Module);
    static FMotelInterior Generate(const FMotelLayout& Layout,int32 Room,int32 Seed);
    static FMotelInterior Atlas(const FMotelLayout& Layout,int Room);
    static FMotelInterior Inbetween(const FMotelLayout& Layout,int Room);
    static FMotelInterior Vertigo(const FMotelLayout& Layout,int Room);
    static FMotelInterior StationConcourse(const FMotelLayout& Layout,int Room);
    static FMotelInterior NetworkPlatform(const FMotelLayout& Layout,int Room);
    static FMotelInterior Nature(const FMotelLayout& Layout,int Room);
    void IncludeNatureRocks(const TArray<FBox2D>& Rocks);
    static FMotelInterior District(const FMotelLayout& Layout,int Room);
    bool PlanThroughDeck(const FMotelLayout::FRoom& R,TArray<FBox2D>& Reserved,TArray<FVector>& Anchors,EStairForm Form);
    void PlanDestinationHeight(const FMotelLayout::FRoom& Room,TArray<FBox2D>& Reserved,TArray<FVector>& Anchors);
    static FMotelInterior TerminalConcourse(const FMotelLayout& Layout,int32 Room);
    bool Route(FVector From,FVector To,TArray<FVector>& OutPath,bool AllowRaisedShortcut=true) const;
    bool SetShopShutterClosed(bool Closed);
    void Vantage(FVector& Floor,FVector& Look) const;
    uint32 Fingerprint() const;
public:
    bool AlpineRoutes=false;
    bool IslandBridge=false;
    bool IslandUnderpass=false;
    int32 SnowRouteSeed=0;
    int32 WildTerrainSeed=0;
    static FMotelInterior MountainTraverse(const FMotelLayout& Layout,int32 Room);
    static FMotelInterior BuildDestinationPlan(const FMotelLayout& Layout,int Room,uint32 Variation);
    void PlanConcourseFurniture(const FMotelLayout& Layout,int Room,const TArray<FBox2D>& Reserved,TArray<FVector>& Anchors);
    void PlanMallShop(const FMotelLayout& Layout,int Room,TArray<FBox2D>& Reserved,TArray<FVector>& Anchors);
    static FMotelInterior GenerateVariant(const FMotelLayout& Layout,int32 Room,int32 Seed,uint32 Variant);
    static FMotelInterior GenerateDistinct(const FMotelLayout& Layout,int32 Room,int32 Seed,uint32 Variant);
    TArray<FBox2D> Obstacles;
    TArray<FVector> Nodes;
    TArray<int32> Next;
    TArray<float> Distances;
    bool bShutterClosed=false;
    TArray<int32> OtherShutterNext;
    TArray<float> OtherShutterDistances;
    FVector2D Lower,Upper;
    bool Clear(FVector A,FVector B) const;
    void BakeRoutes(const TArray<FVector>& Anchors);
    void BuildVisibilityTable();
};

