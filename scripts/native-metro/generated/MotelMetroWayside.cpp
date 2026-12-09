#include "MotelRoom.h"
#include "MotelRailService.h"

namespace
{
// A run is a single static scenery mesh. Its coordinates are relative to the departure
// portal so long lines keep the same precision as the station geometry.
struct FTrackScenery
{
    TArray<FVector> Vertices,Normals;
    TArray<int32> Indices;
    TArray<FLinearColor> Colors;

    void Quad(FVector A,FVector B,FVector C,FVector D,FColor Ink,float Shade=1.f)
    {
        const int I=Vertices.Num();
        const auto N=(B-A).Cross(C-A).GetSafeNormal();
        const auto Color=FLinearColor(Ink)*Shade;
        Vertices.Append({A,B,C,D});Indices.Append({I,I+1,I+2,I,I+2,I+3});
        for(int Corner=0;Corner<4;++Corner){Normals.Add(N);Colors.Add(Color);}
    }
    void Block(FVector P,FVector Size,FColor Ink)
    {
        const auto H=Size*.5;
        const FVector X(H.X,0,0),Y(0,H.Y,0),Z(0,0,H.Z);
        Quad(P-X-Y+Z,P+X-Y+Z,P+X+Y+Z,P-X+Y+Z,Ink);
        Quad(P-X-Y-Z,P+X-Y-Z,P+X-Y+Z,P-X-Y+Z,Ink,.80f);
        Quad(P-X+Y-Z,P-X+Y+Z,P+X+Y+Z,P+X+Y-Z,Ink,.59f);
        Quad(P-X-Y-Z,P-X-Y+Z,P-X+Y+Z,P-X+Y-Z,Ink,.72f);
        Quad(P+X-Y-Z,P+X+Y-Z,P+X+Y+Z,P+X-Y+Z,Ink,.89f);
        Quad(P-X-Y-Z,P-X+Y-Z,P+X+Y-Z,P+X-Y-Z,Ink,.44f);
    }
};

void Tunnel(FTrackScenery& Mesh,double Start,double End,int Style,double Crown)
{
    const FColor Concrete=Style%2?FColor(80,85,88):FColor(101,91,80),Iron(70,78,79);
    // A haunched bore with continuous service walkways and stepped cable troughs.
    const FVector2D Arch[]={{-386,-110},{-386,177},{-339,272},{-228,341},{0,372},
        {228,341},{339,272},{386,177},{386,-110}};
    const auto Profile=[&](double X,int K,double Inset){
        const auto P=Arch[K];return FVector(X,P.X*(1.-Inset/386.),P.Y-Inset*.42);
    };
    for(int K=0;K<UE_ARRAY_COUNT(Arch)-1;++K)
        Mesh.Quad(Profile(Start,K,0),Profile(End,K,0),Profile(End,K+1,0),Profile(Start,K+1,0),
            Concrete,K==0 || K==7?.48f:.34f);
    // The station has a rectangular structural opening. At each portal the
    // masonry spandrel fills the two crescents above the curved tunnel crown.
    for(double X:{Start,End})for(int K=1;K<UE_ARRAY_COUNT(Arch)-2;++K){
        const auto Left=Profile(X,K,0),Right=Profile(X,K+1,0);
        Mesh.Quad(Left,Right,{X,Right.Y,Crown},{X,Left.Y,Crown},Concrete,.67f);
    }
    const double Span=End-Start,Mid=(End+Start)*.5;
    Mesh.Quad({Start,-386,-110},{End,-386,-110},{End,386,-110},{Start,386,-110},Concrete,.36f);
    for(int Side:{-1,1}){
        Mesh.Block({Mid,Side*359.,-22},{Span,36,24},{101,102,95});
        for(int Row=0;Row<3;++Row)Mesh.Block({Mid,Side*361.,56.+Row*13.},{Span,7,5},Iron);
    }
    const int Bays=FMath::Max(1,FMath::RoundToInt(Span/770.));
    for(int J=0;J<Bays;++J){
        const double X=Start+(J+.5)*Span/Bays;
        for(int K=0;K<UE_ARRAY_COUNT(Arch)-1;++K)
            Mesh.Quad(Profile(X-9,K,7),Profile(X+9,K,7),Profile(X+9,K+1,7),Profile(X-9,K+1,7),Iron,.44f);
        const int Side=(J&1)?1:-1;
        Mesh.Block({X,Side*351.,186},{115,13,15},{168,170,153});
        Mesh.Block({X,Side*341.,186},{100,5,8},{238,224,182});
        if(J%5==2){
            Mesh.Block({X+85.,Side*370.,84},{48,16,76},{80,105,95});
            Mesh.Block({X+85.,Side*360.,101},{24,3,5},{229,169,81});
        }
        if(J%9==4){
            const double Y=-Side*378.;
            Mesh.Block({X,Y,85.},{118,11,196},{92,104,98});
            Mesh.Block({X,Y+Side*7.,83.},{101,6,185},{60,82,81});
            Mesh.Block({X,Y+Side*9.,137.},{52,5,26},{131,152,134});
            Mesh.Block({X+37.,Y+Side*13.,76.},{12,7,5},{192,191,167});
            Mesh.Block({X,Y+Side*6.,201.},{79,10,18},{141,208,157});
        }
    }
}

// Keep the running surface and every tunnel rib at the same chainage on
// both levels. A whole eight-car consist fits inside either acoustic gallery.
constexpr double GalleryHalf=5900.;
static_assert(GalleryHalf>MotelRail::CarPitch*MotelRail::MetroCars*.5+140.);

void Track(FTrackScenery& M,double A,double B)
{
    const double Length=B-A,Mid=(A+B)*.5;
    M.Block({Mid,0,-100.},{Length+.5,744,24},{78,78,72});
    for(int Side:{-1,1}){
        const double Y=Side*MotelRail::LocalOffset;
        for(int S:{-1,1}){
            M.Block({Mid,Y+73.*S,-54.},{Length+.5,8,35},{109,116,118});
            M.Block({Mid,Y+73.*S,-37.},{Length+.5,12,4},{180,180,172});
        }
        for(double X=A+44.;X<B;X+=87.)
            M.Block({X,Y,-78.},{21.,230.,18.},{110,99,86});
    }
}

void CoveredSpan(FTrackScenery& M,double A,double B,int Service,double Crown=407.)
{
    Track(M,A,B);
    Tunnel(M,A,B,Service,Crown);
}

void AcousticGallery(FTrackScenery& M,double A,double B,int Service,int ClosedSide)
{
    CoveredSpan(M,A,B,Service,377.);
    const FColor Accent=MotelRail::Color(Service),Bone(205,205,193),Shadow(45,60,67);
    const double Mid=(A+B)*.5,Length=B-A;
    const double Cap=ClosedSide<0?A:B;
    const double Mouth=ClosedSide<0?B:A;
    M.Block({Mid,0,377.},{Length,866,10},Bone);
    M.Block({Cap,0,131.},{17,863,479},Shadow);
    M.Block({Mouth,0,355.},{28,877,50},Bone);
    M.Block({Mouth,0,325.},{29,880,10},Accent);
    // A ribbed enclosure reads as a rail building from the streets below.
    // The end wall is a recessed ventilation grille framed in the service color.
    for(int K=-3;K<=3;++K){
        M.Block({Cap+ClosedSide*11.,K*115.,128.},{15,10,484},Bone);
        for(int L=0;L<11;++L)
            M.Block({Cap+ClosedSide*12.,K*115.,-63.+L*39.},{12,100,6},{94,111,112});
    }
    M.Block({Cap+ClosedSide*19.,0,252.},{9,847,22},Accent);
    for(int S:{-1,1}){
        M.Block({Mid,S*406.,126.},{Length,31,502},Shadow);
        M.Block({Mid,S*422.,313.},{Length,5,116},Bone);
        M.Block({Mid,S*424.,236.},{Length,9,25},Accent);
        M.Block({Mid,S*422.,6.},{Length,7,225},{153,167,169});
        M.Block({Mouth,S*410.,112.},{33,68,468},Bone);
        constexpr int Bays=22;
        const double Pitch=Length/Bays;
        for(int J=0;J<Bays;++J){
            const double X=A+Pitch*(J+.5);
            M.Block({X,S*429.,131.},{13,22,497},Bone);
            for(int K=-1;K<=1;++K)
                M.Block({X+Pitch*.24,S*433.,159.+K*21.},{Pitch*.44,8,4},{121,142,145});
            M.Block({X,S*429.,-37.},{Pitch*.96,5,9},Shadow);
        }
    }
}

void Viaduct(FTrackScenery& M,double Start,double End,int Service)
{
    const double A=Start-GalleryHalf,B=End+GalleryHalf;
    const double Left=Start+GalleryHalf,Right=End-GalleryHalf;
    const double Length=B-A,Mid=(A+B)*.5;
    const FColor Concrete(164,160,153),Steel(79,99,104),Accent=MotelRail::Color(Service);
    M.Block({Mid,0,-146.},{Length,863,70},Concrete);
    M.Block({Mid,0,-195.},{Length,631,30},Steel);
    for(int S:{-1,1}){
        M.Block({Mid,S*424.,-119.},{Length,23,100},Concrete);
        M.Block({Mid,S*437.,-107.},{Length,4,12},Accent);
        M.Block({Mid,S*431.,-167.},{Length,14,8},Steel);
    }
    AcousticGallery(M,A,Left,Service,-1);
    AcousticGallery(M,Right,B,Service,1);
    Track(M,Left,Right);
    // Slim parapets keep the lower streets visible from the side windows.
    const double Run=Right-Left;
    for(int S:{-1,1}){
        M.Block({Mid,S*412.,-39.},{Run,40,136},Concrete);
        M.Block({Mid,S*412.,34.},{Run,46,10},Steel);
        M.Block({Mid,S*364.,-48.},{Run,56,125},{150,150,141});
        M.Block({Mid,S*342.,13.},{Run,6,5},{237,192,83});
    }
    // Catenary, hangers and alternating insulators give the train a near
    // layer of motion in front of the actual street and shop geometry.
    for(int S:{-1,1}){
        M.Block({Mid,S*MotelRail::LocalOffset,300.},{Run,2,2},Steel);
        M.Block({Mid,S*MotelRail::LocalOffset,351.},{Run,3,3},Steel);
    }
    const int Bays=FMath::Max(1,FMath::RoundToInt(Run/2100.));
    for(int J=0;J<Bays;++J){
        const double X=Left+(J+.5)*Run/Bays;
        for(int S:{-1,1}){
            M.Block({X,S*403.,181.},{15,14,380},Steel);
            M.Block({X,S*403.,56.},{25,22,72},Concrete);
            M.Block({X,S*403.,85.},{27,24,12},Accent);
            M.Block({X,S*355.,326.},{16,116,18},Steel);
            M.Block({X,S*280.,333.},{12,19,40},{222,213,179});
        }
        M.Block({X,0,362.},{18,835,17},Steel);
        for(int S:{-1,1}){
            M.Block({X,S*MotelRail::LocalOffset,329.},{6,6,61},Steel);
            M.Block({X,S*MotelRail::LocalOffset,315.},{6,93,5},Steel);
        }
        M.Block({X,0,-199.},{68,805,20},Concrete);
    }
}
}

void AMotelRoom::BuildMetroWayside()
{
    if(GetNetMode()==NM_DedicatedServer)return;
    auto* Mat=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Motel/Atlas/M_MetroWayside.M_MetroWayside"));
    if(!ensure(Mat))return;
    int Legs=0,Outdoor=0;double Length=0;
    for(auto& Line:RailServices){
        for(int J=1;J<Line.Stops.Num();++J){
            const auto& From=Layout.Rooms[Line.StopRooms[J-1]];
            const auto& To=Layout.Rooms[Line.StopRooms[J]];
            const double Begin=Line.Stops[J-1]+MotelRail::AlongHalf(From);
            const double Span=Line.Stops[J]-MotelRail::AlongHalf(To)-Begin;
            if(Span<1.)continue;
            auto Install=[&](const FTrackScenery& Mesh,double Floor,bool Elevated){
                auto* Run=NewObject<UProceduralMeshComponent>(this);Run->SetupAttachment(RootComponent);
                Run->SetMobility(EComponentMobility::Static);Run->SetCollisionEnabled(ECollisionEnabled::NoCollision);
                Run->SetCanEverAffectNavigation(false);Run->SetCastShadow(Elevated);
                if(Elevated)Run->SetLightingChannels(true,false,true);
                Run->SetRelativeLocationAndRotation(Line.Axis*Begin+Line.Across*Line.TrackY+FVector(0,0,Floor),Line.Axis.Rotation());
                Run->CreateMeshSection_LinearColor(0,Mesh.Vertices,Mesh.Indices,Mesh.Normals,{},Mesh.Colors,{},false);
                Run->SetMaterial(0,Mat);AddInstanceComponent(Run);Run->RegisterComponent();
            };
            FTrackScenery Below;
            const auto* Bridge=City.Bridges.FindByPredicate([&](const auto& B){return B.Service==Line.Line && B.Leg==J;});
            if(Bridge){
                const double Start=Bridge->Start-Begin,End=Bridge->End-Begin;
                const double Cuts[]={-4.,Start-GalleryHalf,Start+GalleryHalf,End-GalleryHalf,End+GalleryHalf,Span+4.};
                for(int K=1;K<UE_ARRAY_COUNT(Cuts);++K)
                    if(Cuts[K]>Cuts[K-1]+1.)CoveredSpan(Below,Cuts[K-1],Cuts[K],Line.Line);
                FTrackScenery Above;
                Viaduct(Above,Start,End,Line.Line);
                Install(Above,Bridge->Floor,true);
#if !UE_BUILD_SHIPPING
                Line.DaylightSpans.Add(J,FVector2D(Bridge->Start+GalleryHalf,Bridge->End-GalleryHalf));
#endif
                ++Outdoor;
            }else CoveredSpan(Below,-4.,Span+4.,Line.Line);
            Install(Below,Line.FloorZ,false);
            ++Legs;Length+=Line.Stops[J]-Line.Stops[J-1];
        }
    }
    UE_LOG(LogTemp,Display,TEXT("METRO_WAYSIDE legs=%d outside=%d line_km=%.2f"),Legs,Outdoor,Length/100000.);
}

