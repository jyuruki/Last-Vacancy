#pragma once
#include "MotelInterior.h"
#include "NativeRender.h"
#include "MotelStation.h"
#include "MotelZiplines.h"
#include "MotelCity.h"
class AMotelRoom{
public:

 FMotelCity City;
 int GetNetMode() const {return 0;}
 enum class EAnchor:uint8{Base,Wall,Ceiling};
 bool Indoor(const TCHAR*,const TCHAR*,FVector,double,FVector,double=0.,float=1.08f,EAnchor=EAnchor::Base);
 bool VerifyPlatformUnderpass(int)const;
 void AddLibraryMesh(UStaticMesh*,const FTransform&);
 void BuildNativeCity(int DetailBlock=INDEX_NONE,bool Detail=true);void BuildNativeRailServices();
 void BuildStationConcourse(int);void BuildNetworkPlatform(int);void BuildMetroExpressPortals(int);void BuildPlatformUnderpass(int);void BuildStationMarket(int);void BuildRailRetail(int);void BuildPublicDistrict(int);void BuildStationSigns(int);void BuildPlatformIdentity(int);void BuildStationCranes(int);void BuildRailDirectory(int,FVector,double);void BuildMetroWayside();void BuildCityExits();void BuildMetroDirections(int);void BuildRailPassage(const FMotelLayout::FPassage&);void BuildRailDistrict(int);void BuildMetroArchitecture(int);void BuildRailFlight(FVector,FVector,FVector,double);void FinishTransferPassage(const FMotelLayout::FPassage&);void BuildTransferCourt(double,double);
 struct FRailService {TArray<double> Stops,Arrivals;TArray<int> Zones,StopRooms,Calls;TMap<int,FVector2D> DaylightSpans;FVector Axis=FVector::ForwardVector,Across=FVector::RightVector;double TrackStart=MAX_dbl,TrackEnd=-MAX_dbl,TrackY=0,FloorZ=0,Cycle=0,ClockOffset=0;int Line=INDEX_NONE,TrainCount=1,Direction=1;bool TwinTrack=false;};
 TArray<FRailService> RailServices;
 struct FEscalatorRun {TWeakObjectPtr<USceneComponent> Treads;FVector Entry,Travel,Across;float StepLength=0,HalfWidth=0;};TArray<FEscalatorRun> Escalators;void AnimateEscalators(float);
 enum class EFinish:uint8{Coal,DarkWood,Walnut,Oak,Brass,Tile,TileAlt,Plaster,Cream,White,Teal,Jade,Petrol,Tobacco,Rust,Leather,Maroon,Dust,BlueGlass,Moon,Neon,Bulb,Exit,Steel};
 FMotelLayout Layout;TArray<FMotelInterior>Interiors;int32 LayoutSeed=0,RenderedSeed=0;FVector BuildingAt=FVector::ZeroVector,ArtScale=FVector::OneVector;USceneComponent*RootComponent=nullptr;UStaticMesh CubeObject,RoundObject,BallObject;UStaticMesh*Cube=&CubeObject,*Round=&RoundObject,*Ball=&BallObject;UMaterialInterface SurfaceObject;UMaterialInterface*Surface=&SurfaceObject;UPointLightComponent*SignLight=nullptr;TArray<UPointLightComponent*>GridLights;TOptional<double>CourtDeckX;
 struct FWallMount{int Room,Side;FName Id;FVector Surface,Front;double Along,Half,Low,High;};TMap<int,TPair<FVector,FVector>>LandmarkViews;TArray<FWallMount>WallMounts;TMap<FIntPoint,TArray<FBox>>DressingBounds;
 AMotelRoom(){CubeObject.Kind=0;RoundObject.Kind=1;BallObject.Kind=2;}
 NativeWorld*GetWorld()const{static NativeWorld w;return&w;}template<class T>void AddInstanceComponent(T*){}const FMotelInterior*GetInteriorPlan(int r)const{return Interiors.IsValidIndex(r)&&!Interiors[r].Cells.IsEmpty()?&Interiors[r]:nullptr;}
 void Shape(UStaticMesh*,EFinish,FVector,FVector,FRotator=FRotator::ZeroRotator,bool=false);void Box(EFinish,FVector,FVector,FRotator=FRotator::ZeroRotator,bool=false);void Pipe(EFinish,FVector,FVector,float);void Lettering(const TCHAR*,FVector,float,float,FColor,float=0);UPointLightComponent*Lamp(FVector,FColor,float,float,bool=false);
 bool GetFeatureView(int32,FVector&,FVector&)const;
 const FMotelLayout&GetFloorPlan()const{return Layout;}bool HasAuthority()const{return true;}void SetShopShutterClosed(int,bool){}
 FMotelPassageMask OpenEdges;TArray<AMotelStation*>Stations;TWeakObjectPtr<AMotelStation>QuestReceiver,RingingPhone;FName PreviousSite,BoxSite;int ValidBoxSites=0;struct FFacilityPad{int Room;FVector Back,Front;FName Zone,Site;};TArray<FFacilityPad>FacilityPads;TArray<FVector>RequestedFacilityLocations,FacilityLocations;TMap<FName,FName>LastFacilityRooms,CurrentFacilityRooms;
 void AddStation(EMotelStation,FName,FName,FString,int,int,FVector,float);void SpawnStations();void CollectFacilityPads();void PlaceRunFacilities();void PlaceExpeditions();void PlaceVenueDevices();void PlaceAtlasEquipment();void PlaceNatureTrailheads();uint8 QuestFamily()const;int QuestTune()const;FTransform OpeningTransform(int=0)const;void GetRoomView(int,FVector&,FVector&)const;bool GetLandmarkView(int,FVector&,FVector&)const;bool LegacyRoomRoute(int,FVector,FVector,TArray<FVector>&)const;bool FlatRoomRoute(int,FVector,FVector,TArray<FVector>&,const FBox2D* =nullptr)const;bool PoolRoute(int,FVector,FVector,TArray<FVector>&)const;
 struct FLandmarkMovement{TWeakObjectPtr<USceneComponent>Pivot;uint8 Module;float Phase;};TArray<FLandmarkMovement>LandmarkMovements;void BuildLandmarks();
 void BuildFerryArea(int32);void BuildFerryWaterfront(int32);void BuildShipArea(int32);
 void BuildAtlasRoom(int);void BuildAtlasPassage(const FMotelLayout::FPassage&);void BuildAtlasExterior();void BuildDaylight(bool){}void BuildDestinationSky();
 void Shell();void FloorAndCeiling();void RearWall();void Reception();void Lounge();void EntryAndLighting();void SectionWalls(int,bool);void Module(int);void BuildInterior(int);void ExtraRoom(int);void BuildRaisedWalk(int);void BuildDistrict(int);void BuildDestinationFacades(int);void BuildDestinationHeight(int);void BuildGuardCollision(FVector,FVector,const TArray<FMotelInterior::FGuard>&);void BuildDestinationProp(const FMotelInterior::FFixture&,float,bool);void InteriorObjects(const FMotelInterior&);void BuildFeatureProp(uint8,const FMotelInterior::FFixture&);void BuildBay(int);void FurnishBay(int);void BuildEntrance(const FMotelLayout::FEntrance&);void BuildPassage(const FMotelLayout::FPassage&);void BuildStarChart(FVector,FVector,FVector,double,bool);void ArcadeBank(int);
 void FerryPrint(const TCHAR*,FVector,FVector,double,double,bool=true);void FerryPrint(const TCHAR*,FVector,FVector,double,double,bool,float);
 void TrackDressing(FVector,FVector,FRotator);bool ClearDressing(const FBox&)const;bool ReserveWall(int,FName,int,double,double,double,double,double,FWallMount&);bool CanFurnish(int,FVector2D,FVector2D)const;
 USceneComponent*GetRootComponent(){return RootComponent;}
 TWeakObjectPtr<UMaterialInterface>Luminous;UTexture2D*WhiteTexture=nullptr;struct FMallTraffic{TWeakObjectPtr<USceneComponent>Car;FVector Start,End;float Speed,Offset;};TArray<FMallTraffic>MallTraffic;double Elapsed=0;void AnimateMallTraffic();
 void BuildMallWing(int);void BuildPublicMallFurnishings(int);void BuildMallWalls(int);void BuildMallPaving(int32);bool BuildLegacyMallJoint(int32,int32);void BuildArcadeEnvelope(int32);void BuildMallExterior();void BuildMallInfill(const FBox2D&,double,TArray<FBox2D>&);void BuildMallShop(const FMotelInterior::FShop&);
 TArray<TWeakObjectPtr<UProceduralMeshComponent>>TrailTerrain;TArray<FVector4>WildCanopy;
 TArray<FMotelZipline>Ziplines;void BuildZiplines();const TArray<FVector4>&GetWildCanopy()const{return WildCanopy;}
 struct FTrailClosure{int A,B;TWeakObjectPtr<UProceduralMeshComponent>Markers;};TArray<FTrailClosure>TrailClosures;
 void BuildWildCountry();void BuildNatureBoundaries();void BuildReserveSign(int);FVector TrailSurface(FVector)const;
};
