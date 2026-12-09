// Portable asset/index adapter for the pinned v39 MotelLibrary.cpp.
// Selection, reservoir weights, orientation, and ground anchor follow source.
// Engine asset loading is replaced with exact original GLB bounding boxes;
// the browser resolves the captured path to the same original model bytes.
#include "MotelLibrary.h"
#include "MotelRoom.h"
#include <cctype>

struct NativeLibraryRecord {
    const char *Category,*Name,*Label;
    FVector Size;
    bool Rigged;
    FVector Minimum,Maximum;
};
#include "native-library-data.h"

namespace {
// FCrc::StrCrc32 processes each TCHAR as a 32-bit character, including its
// zero high bytes. Library category identifiers are ASCII in the source.
uint32 LibraryCategoryCrc(const char* text) {
    uint32 crc=0xffffffffu;
    for(;*text;++text) {
        uint32 code=static_cast<unsigned char>(*text);
        for(int byte=0;byte<4;++byte) {
            crc^=code&255u;code>>=8;
            for(int bit=0;bit<8;++bit)crc=(crc>>1)^(0xedb88320u & (0u-(crc&1u)));
        }
    }
    return ~crc;
}
bool Contains(const FString& text,const FString& term) {
    auto lower=[](FString s){for(auto& c:s)c=char(std::tolower(static_cast<unsigned char>(c)));return s;};
    return lower(text).find(lower(term))!=std::string::npos;
}
}

namespace MotelLibrary
{
struct FIndex {
    TArray<FModel> Items;
    TArray<FString> Groups;
    TMap<FString,TArray<int>> ByGroup;
    TMap<FString,int> ByPath;
    TArray<UStaticMesh> Meshes;
    FIndex() {
        for(const auto& row:NativeLibraryData) {
            FModel item;item.Category=row.Category;item.Name=row.Name;item.Label=row.Label;
            item.Size=row.Size;item.Rigged=row.Rigged;
            const FString stem=FString(row.Rigged?"SK_":"SM_")+row.Name;
            item.Path=FString("/Game/Library/")+row.Category+"/"+stem+"."+stem;
            auto* members=ByGroup.Find(item.Category);
            if(!members){ByGroup.Add(item.Category,{});members=ByGroup.Find(item.Category);Groups.Add(item.Category);}
            members->Add(Items.Num());ByPath.Add(item.Path,Items.Num());Items.Add(item);
            UStaticMesh mesh;mesh.Path=item.Path;mesh.Bounds={row.Minimum,row.Maximum};mesh.HasBounds=true;
            Meshes.Add(mesh);
        }
        Groups.Sort();
    }
};
static FIndex& Index(){static FIndex index;return index;}
const TArray<FModel>& Models(){return Index().Items;}
const TArray<FString>& Categories(){return Index().Groups;}
const TArray<int>& Members(const FString& Category){static const TArray<int> Empty;auto* group=Index().ByGroup.Find(Category);return group?*group:Empty;}
UStaticMesh* FModel::Load() const {
    if(Rigged)return nullptr;
    const auto* index=Index().ByPath.Find(Path);
    return index?&Index().Meshes[*index]:nullptr;
}

UStaticMesh* Fit(const TCHAR* Category,int32 Seed,FVector Base,float Yaw,FVector MaxSize,
                 float MaxScale,const TCHAR* Filter,FTransform& Out)
{
    if(MaxSize.GetMin()<=0 || MaxScale<=0)return nullptr;
    TArray<FString> Terms;
    if(Filter && *Filter){
        std::string filters(Filter);size_t begin=0;
        for(size_t end=0;end<=filters.size();++end)if(end==filters.size()||filters[end]=='|'){
            if(end>begin)Terms.Add(filters.substr(begin,end-begin));begin=end+1;
        }
    }
    const FModel* Pick=nullptr;
    double Score=0;
    FRandomStream Dice(HashCombineFast(uint32(Seed),LibraryCategoryCrc(Category)));
    for(int Id:Members(Category)){
        const auto& M=Models()[Id];
        if(M.Rigged || M.Size.GetMin()<=0)continue;
        if(!Terms.IsEmpty() && !Terms.ContainsByPredicate([&](const FString& S){return Contains(M.Name,S) || Contains(M.Label,S);}))continue;
        const double Scale=FMath::Min(double(MaxScale),(MaxSize/M.Size).GetMin());
        const FVector Fill=M.Size*Scale/MaxSize;
        const double Weight=FMath::Max(.002,Fill.X*Fill.Y*FMath::Sqrt(Fill.Z))*FMath::Min(1.,Scale);
        Score+=Weight;
        if(!Pick || Dice.FRand()*Score<Weight)Pick=&M;
    }
    if(!Pick)return nullptr;
    auto* Mesh=Pick->Load();
    if(!Mesh)return nullptr;
    const FBox Bounds=Mesh->GetBoundingBox();
    const FVector S=Bounds.GetSize();
    const double Scale=FMath::Min(double(MaxScale),(MaxSize/FVector(S.Y,S.X,S.Z)).GetMin());
    FVector Anchor=Bounds.GetCenter();Anchor.Z=Bounds.Min.Z;
    if(Pick->Category==TEXT("Trees") || Pick->Category==TEXT("RidgeTrees") || Pick->Category==TEXT("ValleyTrees"))Anchor=FVector::ZeroVector;
    const FQuat Turn=FRotator(0,Yaw-90,0).Quaternion();
    Out=FTransform(Turn,Base-Turn.RotateVector(Anchor*Scale),FVector(Scale));
    return Mesh;
}
bool Place(AMotelRoom& Room,const TCHAR* Category,int32 Seed,FVector Base,float Yaw,FVector MaxSize,
           float MaxScale,const TCHAR* Filter,FVector* OutSize)
{
    FTransform World;
    auto* Mesh=Fit(Category,Seed,Base,Yaw,MaxSize,MaxScale,Filter,World);
    if(!Mesh)return false;
    if(OutSize){
        const FVector S=Mesh->GetBoundingBox().GetSize()*World.Scale;
        *OutSize=FVector(S.Y,S.X,S.Z);
    }
    Room.AddLibraryMesh(Mesh,World);
    return true;
}
}

void AMotelRoom::AddLibraryMesh(UStaticMesh* Mesh,const FTransform& World)
{
    if(Mesh)NativeExternalMeshes.Add({Mesh->Path,World,Mesh->GetBoundingBox(),NativeRoom});
}

// Source Indoor helper, with engine field-access adapters only.
bool AMotelRoom::Indoor(const TCHAR* Category,const TCHAR* Filter,FVector Base,double Yaw,FVector Envelope,
                        double BlockFraction,float MaxScale,EAnchor Anchor)
{
    // Module art is drawn on a resizable floor plan. Scale the available
    // footprint in the facing frame, keeping each authored mesh proportional.
    const FRotator Facing(0,Yaw,0);
    FVector WorldBase=BuildingAt+Base*ArtScale;
    const FVector Forward=Facing.Vector(),Right(-Forward.Y,Forward.X,0);
    Envelope*=FVector(1./(Forward/ArtScale).Size(),1./(Right/ArtScale).Size(),ArtScale.Z);
    const uint32 Key=HashCombineFast(uint32(LayoutSeed),GetTypeHash(FIntVector(
        FMath::RoundToInt(WorldBase.X),FMath::RoundToInt(WorldBase.Y),FMath::RoundToInt(WorldBase.Z))));
    FTransform Transform;
    auto* Mesh=MotelLibrary::Fit(Category,int32(Key),WorldBase,Yaw,Envelope,MaxScale,Filter,Transform);
    if(!Mesh)return false;
    const FVector Bounds=Mesh->GetBoundingBox().GetSize()*Transform.Scale;
    FVector Size(Bounds.Y,Bounds.X,Bounds.Z);
    if(Anchor!=EAnchor::Base)
    {
        const FVector Offset=Anchor==EAnchor::Wall?Forward*(Size.X*.5-.6):FVector(0,0,.6-Size.Z);
        WorldBase+=Offset;
        Transform.Position+=Offset;
    }
    AddLibraryMesh(Mesh,Transform);
    TrackDressing(WorldBase+FVector(0,0,Size.Z*.5),Size,Facing);
    if(BlockFraction>0.)
    {
        // Cushions, beds and tables only support feet at the seat, mattress
        // or table top. Leave their high trim and ornaments out of the hull.
        Size.Z=BlockFraction>1.?FMath::Min(Size.Z,BlockFraction*Transform.Scale.Z):Size.Z*BlockFraction;
        const auto Hull=[&](FVector Origin,FVector Dimensions,int Part)
        {
            const FName Id(*FString::Printf(TEXT("Furnishing_%08x_%d_%d_%d_%d"),Key,
                FMath::RoundToInt(WorldBase.X),FMath::RoundToInt(WorldBase.Y),FMath::RoundToInt(WorldBase.Z),Part));
            auto* Body=NewObject<UBoxComponent>(this,Id);
            Body->SetupAttachment(RootComponent);
            Body->SetMobility(EComponentMobility::Static);
            Body->SetNetAddressable();
            Body->SetRelativeLocationAndRotation(Origin+FVector(0,0,Dimensions.Z*.5),Facing);
            Body->InitBoxExtent(Dimensions*FVector(.48,.48,.5));
            Body->SetCollisionProfileName(TEXT("BlockAll"));
            Body->SetGenerateOverlapEvents(false);
            Body->SetCanEverAffectNavigation(false);
            AddInstanceComponent(Body);
            Body->RegisterComponent();
        };
        Hull(WorldBase,Size,0);
        const FString ModelName=Mesh->Path;
        if(ModelName.Contains(TEXT("Settee")) || ModelName.Contains(TEXT("Booth")) ||
           ModelName.Contains(TEXT("WaitingBench")) || FCString::Strcmp(Category,TEXT("Beds"))==0)
            Hull(WorldBase-Forward*Size.X*.43,{Size.X*.1,Size.Y,FMath::Min(Bounds.Z,Size.Z+66.)},1);
    }
    return true;
}
