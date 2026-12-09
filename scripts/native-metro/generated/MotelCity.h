#pragma once
#include "CoreMinimal.h"
#include "NativeRender.h"

struct FMotelLayout;
using UPrimitiveComponent=USceneComponent;
class UStaticMesh;
enum class ECityDistrict : uint8 { Urban, Neon, OldTown, Residential, Forest, Sakura };

struct FMotelCityExit
{
    int Room=INDEX_NONE;
    FVector Wall;
    FVector Door() const {return Wall+FVector(220,0,0);}
    FVector Landing() const {return Wall+FVector(-4080,0,1500);}
    FBox2D Hole() const {return {FVector2D(Wall)+FVector2D(-3830,-272),FVector2D(Wall)+FVector2D(-1180,272)};}
};

struct FMotelCityLot
{
    FVector Center,Front;
    double Width=0.,Depth=0.;
    int Seed=0,Theme=0,Kind=0;
    FString Name;
    bool Shop=false,Loft=false;
    uint8 Shape=0;
    ECityDistrict District=ECityDistrict::Residential;
    int Floors=0;
    uint8 FloorPlan=0,ShopFront=0,Finish=0;
    void ChooseStyle();
};

struct FCityMesh
{
    struct FLabel {FVector Center,Front;double Width,Height;FString Text;FColor Color;bool Image;};
    struct FSolid {FVector Center,Size;float Yaw;};
    FVector Origin=FVector::ZeroVector;
    // Only live render passes request imported art. Layout, collision and
    // map previews stay asset-free and keep their existing footprints.
    struct FDisplay {UStaticMesh* Mesh;FTransform Pose;};
    TArray<FDisplay> Displays;
    bool Dress=false;
    bool Display(const TCHAR* Category,int32 Seed,FVector Base,FVector Front,FVector Limits,float Scale=1.f,const TCHAR* Filter=nullptr);
    bool Detail=false;
    bool CollisionOnly=false;
    bool Skyline=false;
    TArray<FVector2D> UV;
    TArray<FVector> Vertices,Normals;
    TArray<int32> Indices;
    TArray<FLinearColor> Colors;
    TArray<FLabel> Labels;
    TArray<FSolid> Solids;
    TArray<FVector> GlowVertices;
    TArray<int32> GlowIndices;
    TArray<FLinearColor> GlowColors;
    void Neon(FVector Center,FVector Size,FColor Color,float Yaw=0.f);
    void Box(FVector Center,FVector Size,FColor Color,bool Solid=false,float Yaw=0.f);
    void Quad(FVector A,FVector B,FVector C,FVector D,FColor Color);
    void Sign(FVector Center,FVector Front,double Width,double Height,FString Text,FColor Color);
    void Print(FVector Center,FVector Front,double Width,double Height,FString TexturePath);
};
void DrawCityLoftFixture(FCityMesh&,const FMotelCityLot&,double,double,double,double,double,int,int,int);
const TCHAR* CityTradeName(int Kind);
bool CityDiningTrade(int Kind);
void DrawCityBuilding(FCityMesh& M,const FMotelCityLot& Lot);
void DrawDistantBuilding(FCityMesh& M,const FMotelCityLot& Lot);

struct FMotelCityBlock
{
    FBox2D Bounds;
    TArray<FBox2D> Obstacles;
    TArray<int> Neighbors;
    TArray<FMotelCityLot> Lots;
    TArray<int> Exits;
    TArray<FVector2D> Piers;
    double Road[4]={};
    int Seed=0,Theme=0,Station=0;
    uint8 Boundary=0;
    bool Park=false,Plaza=false;
    ECityDistrict District=ECityDistrict::Residential;
    bool Grove=false;
    TArray<FVector2D> Lane;
    TArray<TArray<FVector2D>> Branches;
    double LaneWidth=220.;
    bool Rural() const {return District==ECityDistrict::Forest || District==ECityDistrict::Sakura;}
    TArray<FCityMesh::FSolid> AngledObstacles;
    int Tier=0;
    TWeakObjectPtr<UPrimitiveComponent> Distant;
    TArray<TWeakObjectPtr<USceneComponent>> Close;
};

struct FCityViaduct
{
    int Service=0,Leg=0;
    FVector Axis,Across;
    double Start=0.,End=0.,Track=0.,Floor=2350.;
};

struct FMotelCity
{
    TArray<FMotelCityExit> Exits;
    TArray<FMotelCityBlock> Blocks;
    TArray<FCityViaduct> Bridges;
    TMap<FIntPoint,int> Grid;
    TArray<double> X,Y;
    TArray<ECityDistrict> Districts;
    double NextUpdate=0.;
    TWeakObjectPtr<class UPointLightComponent> Bounce;
    static bool ExitGallery(const FMotelLayout& Layout,int Room);
    int BlockAt(FVector2D Point) const;
    bool OnRail(FVector P) const;
    void Plan(const FMotelLayout& Layout,int Seed);
};
void DrawCityStreet(FCityMesh& M,const FMotelCity& City,const FMotelLayout& Layout,int Index);
void DrawCityGarden(FCityMesh& M,const FMotelCityBlock& Block);
const TCHAR* CityGardenName(const FMotelCityBlock& Block,FVector* Approach=nullptr);
void CityTree(FCityMesh& M,FVector Ground,int Seed,bool Blossom);
void DrawCityFurniture(FCityMesh& M,const FMotelCity& City,int Index);
void DrawCityEdges(FCityMesh& M,const FMotelCity& City,int Index);
void DrawCityBackdrop(FCityMesh& M,const FMotelCity& City);

