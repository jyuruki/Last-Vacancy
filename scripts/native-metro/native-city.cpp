// Capture adapter for MotelCityRender.cpp at PC v0.39.0 d46861c.
// Source geometry and placement routines below retain their original formulas.
#include "MotelRoom.h"
#include "MotelLibrary.h"
#include "MotelCityDepartment.h"
#include "MotelCityLoft.h"
#include "MotelCityLoftPlan.h"
#include "MotelDepartmentPlan.h"
#include "MotelShopFootprint.h"
#include "native-city.h"
#include <iostream>
#include <cstdlib>

bool FCityMesh::Display(const TCHAR* Category,int32 Seed,FVector Base,FVector Front,FVector Limits,float Scale,const TCHAR* Filter)
{
    if(!Dress || CollisionOnly)return false;
    FTransform Pose;
    auto* Mesh=MotelLibrary::Fit(Category,Seed,Base,Front.Rotation().Yaw,Limits,Scale,Filter,Pose);
    if(!Mesh)return false;
    Displays.Add({Mesh,Pose});
    return true;
}

void FCityMesh::Quad(FVector A,FVector B,FVector C,FVector D,FColor Tint)
{
    if(CollisionOnly)return;
    FVector N=(B-A).Cross(C-A).GetSafeNormal();
    if(N.IsNearlyZero())N=(C-A).Cross(D-A).GetSafeNormal();
    const FVector Abs=N.GetAbs();
    const int U=Abs.X>Abs.Y && Abs.X>Abs.Z?1:0,V=Abs.Z>=FMath::Max(Abs.X,Abs.Y)?1:2;
    const int I=Vertices.Num();const FLinearColor Color(Tint);
    for(FVector P:{A,B,C,D}){
        Vertices.Add(P-Origin);Normals.Add(N);Colors.Add(Color);
        UV.Add({FMath::Fmod(Origin[U],135.)/135.+(P[U]-Origin[U])/135.,
                FMath::Fmod(Origin[V],135.)/135.+(P[V]-Origin[V])/135.});
    }
    Indices.Append({I,I+2,I+1,I,I+3,I+2});
}
void FCityMesh::Box(FVector P,FVector Size,FColor Tint,bool Solid,float Yaw)
{
    if(Solid)Solids.Add({P,Size,Yaw});
    if(CollisionOnly)return;
    const FRotator Rot(0,Yaw,0);
    const FVector X=Rot.Vector()*(Size.X*.5),Y=FVector::UpVector.Cross(Rot.Vector())*(Size.Y*.5),Z(0,0,Size.Z*.5);
    auto Face=[&](FVector N,FVector U,FVector V){
        const FVector Q=P+N;Quad(Q-U-V,Q+U-V,Q+U+V,Q-U+V,Tint);
        const FVector R=P-N;Quad(R-U-V,R-U+V,R+U+V,R+U-V,Tint);
    };
    Face(X,Y,Z);Face(Y,Z,X);Face(Z,X,Y);
}
void FCityMesh::Neon(FVector P,FVector Size,FColor Tint,float Yaw)
{
    if(CollisionOnly)return;
    const FRotator Rot(0,Yaw,0);
    const FVector X=Rot.Vector()*(Size.X*.5),Y=FVector::UpVector.Cross(Rot.Vector())*(Size.Y*.5),Z(0,0,Size.Z*.5);
    const int I=GlowVertices.Num();P-=Origin;
    GlowVertices.Append({P-X-Y-Z,P+X-Y-Z,P+X+Y-Z,P-X+Y-Z,P-X-Y+Z,P+X-Y+Z,P+X+Y+Z,P-X+Y+Z});
    for(int K=0;K<8;++K)GlowColors.Add(FLinearColor(Tint));
    for(int J:{0,1,2,0,2,3,4,6,5,4,7,6,0,5,1,0,4,5,1,6,2,1,5,6,2,7,3,2,6,7,3,4,0,3,7,4})GlowIndices.Add(I+J);
}
void FCityMesh::Sign(FVector P,FVector N,double W,double H,FString Text,FColor Tint)
{
    if(Detail)Labels.Add({P,N,W,H,MoveTemp(Text),Tint,false});
}
void FCityMesh::Print(FVector P,FVector N,double W,double H,FString Path)
{
    if(Detail)Labels.Add({P,N,W,H,MoveTemp(Path),FColor::White,true});
}

namespace {
void PlaceBuilding(FCityMesh& M,const FMotelCityLot& Lot)
{
    if(Lot.Floors){DrawCityDepartment(M,Lot);return;}
    const int V=M.Vertices.Num(),G=M.GlowVertices.Num(),S=M.Solids.Num(),L=M.Labels.Num();
    const int FirstDisplay=M.Displays.Num();
    auto Local=Lot;Local.Front=FVector::ForwardVector;
    if(Lot.Loft)DrawCityLoft(M,Local);
    else if(Lot.Shape)DrawCourtyardShop(M,Local);
    else if(M.Skyline)DrawDistantBuilding(M,Local);
    else DrawCityBuilding(M,Local);
    const FRotator Rotation=Lot.Front.Rotation();
    if(FMath::Abs(Rotation.Yaw)<.00001)return;
    const FQuat Q=Rotation.Quaternion();const FVector Pivot=Lot.Center-M.Origin;
    for(int I=FirstDisplay;I<M.Displays.Num();++I){
        auto& T=M.Displays[I].Pose;
        T.Position=Lot.Center+Q.RotateVector(T.Position-Lot.Center);
        T.Rotation=NativeComposeRotation(Rotation,T.Rotation);
    }
    for(int I=V;I<M.Vertices.Num();++I){
        M.Vertices[I]=Pivot+Q.RotateVector(M.Vertices[I]-Pivot);
        M.Normals[I]=Q.RotateVector(M.Normals[I]);
    }
    for(int I=G;I<M.GlowVertices.Num();++I)M.GlowVertices[I]=Pivot+Q.RotateVector(M.GlowVertices[I]-Pivot);
    for(int I=S;I<M.Solids.Num();++I){
        auto& Box=M.Solids[I];Box.Center=Lot.Center+Q.RotateVector(Box.Center-Lot.Center);Box.Yaw+=Rotation.Yaw;
    }
    for(int I=L;I<M.Labels.Num();++I){
        auto& Tag=M.Labels[I];Tag.Center=Lot.Center+Q.RotateVector(Tag.Center-Lot.Center);Tag.Front=Q.RotateVector(Tag.Front);
    }
}
}

namespace {
void CaptureSurface(FCityMesh& Layer,const std::string& Material,const std::string& Tag,const std::string& Texture={})
{
    if(!Layer.Vertices.IsEmpty()){
        NativeMesh Out;Out.Vertices=MoveTemp(Layer.Vertices);Out.Indices=MoveTemp(Layer.Indices);
        Out.UV=MoveTemp(Layer.UV);Out.Colors=MoveTemp(Layer.Colors);
        for(auto& V:Out.Vertices)V+=Layer.Origin;
        Out.Material=Material;Out.Texture=Texture;Out.Tag=Tag;Out.Room=NativeRoom;
        NativeMeshes.Add(MoveTemp(Out));
    }
    if(!Layer.GlowVertices.IsEmpty()){
        NativeMesh Out;Out.Vertices=MoveTemp(Layer.GlowVertices);Out.Indices=MoveTemp(Layer.GlowIndices);
        Out.Colors=MoveTemp(Layer.GlowColors);
        for(auto& V:Out.Vertices)V+=Layer.Origin;
        Out.Material="/Game/Motel/Atlas/M_CityNeon.M_CityNeon";Out.Tag=Tag+"/Neon";Out.Room=NativeRoom;
        NativeMeshes.Add(MoveTemp(Out));
    }
    // Source FDisplay poses are already in world coordinates, including the
    // common storefront rotation applied by PlaceBuilding.
    for(const auto& D:Layer.Displays)if(D.Mesh)
        NativeExternalMeshes.Add({D.Mesh->Path,D.Pose,D.Mesh->GetBoundingBox(),NativeRoom});
}

void CaptureLabels(const FCityMesh& Layer,const FMotelCityBlock& Block,int Index)
{
    TMap<std::string,FCityMesh> Prints;
    for(const auto& L:Layer.Labels){
        if(!L.Image){
            const auto Rot=L.Front.Rotation();
            NativeTexts.Add({L.Text,L.Center,Rot.Yaw,L.Height,L.Color,NativeRoom,Rot,"city",L.Width});
            continue;
        }
        const bool Poster=L.Text.StartsWith(TEXT("Poster"));
        const bool Ad=L.Text.StartsWith(TEXT("Ad")) && L.Text.size()>2 &&
            L.Text.find_first_not_of("0123456789",2)==std::string::npos;
        const int Id=Ad?std::atoi(L.Text.c_str()+2):0;
        const std::string Path=Ad?std::string("/Game/Motel/Atlas/T_DistrictAds")+std::to_string(Id/12):
            Poster?std::string("/Game/Motel/Atlas/T_CityPosters"):std::string(L.Text);
        auto& Sheet=Prints.FindOrAdd(Path);Sheet.Origin=Layer.Origin;
        const int Tile=Ad?Id%12:Poster?std::atoi(L.Text.c_str()+6):0;
        const double U=(Ad||Poster)?.25:1.,V=(Ad||Poster)?1./3.:1.;
        const FVector2D Min((Tile%4)*U+.005,(Tile/4)*V+.005),Max=Min+FVector2D(U-.01,V-.01);
        const FVector P=L.Center+L.Front*.65,H(0,0,L.Height*.5),W=FVector::UpVector.Cross(-L.Front)*(L.Width*.5);
        Sheet.Quad(P-W+H,P+W+H,P+W-H,P-W-H,FColor::White);
        Sheet.UV.Last(3)=Min;Sheet.UV.Last(2)={Max.X,Min.Y};Sheet.UV.Last(1)=Max;Sheet.UV.Last()={Min.X,Max.Y};
    }
    for(auto& Pair:Prints){
        const std::string Tag="PC39/City/"+std::to_string(Index)+"/Print"+(Block.District==ECityDistrict::Neon?"/Neon":"");
        CaptureSurface(Pair.second,"/Game/Motel/Ferry/M_TerminalPrint.M_TerminalPrint",Tag,Pair.first);
    }
}

void CaptureShopLights(const FMotelCityBlock& B)
{
    for(const auto& Lot:B.Lots)if(Lot.Shop){
        const FColor Bounce[]={{255,194,127},{255,213,167},{220,237,255},{255,235,200},
                               {255,223,196},{206,193,255},{255,201,141},{220,249,248}};
        const FColor Tint=Bounce[Lot.Finish];
        TArray<FVector> Fixtures;
        if(Lot.Floors)Fixtures=CityDepartmentLights(Lot);
        else if(Lot.Loft)Fixtures=CityLoftLights(Lot);
        else {
            auto HallLights=[&](const FMotelCityLot& H){
                for(int K:{-1,0,1})for(int S:{-1,1})
                    Fixtures.Add(H.Center+H.Front*((H.Depth-150.)*.305*K-31.)+
                        FVector::UpVector.Cross(H.Front)*((H.Width*.5-55.)*.48*S)+FVector(0,0,242.));
            };
            if(Lot.Shape){
                const FShopFootprint Plan(Lot);HallLights(Plan.Hall);
                const int Count=FMath::CeilToInt((Plan.Right-Plan.Left)/510.);
                for(int K=0;K<Count;++K)Fixtures.Add(Plan.At(
                    FMath::Lerp(Plan.Left,Plan.Right,(K+.5)/Count),(Plan.Back+Plan.Join)*.5,224));
            }else HallLights(Lot);
        }
        const int Inside=Fixtures.Num();
        if(B.District==ECityDistrict::Neon)
            Fixtures.Add(Lot.Center+Lot.Front*(Lot.Depth*.5+94.)+FVector(0,0,244.));
        for(int I=0;I<Fixtures.Num();++I){
            const bool Outside=I>=Inside;
            const FColor Spill[]={{255,41,115},{32,215,255},{255,109,42},{148,73,255}};
            const auto Color=Outside?Spill[(uint32(Lot.Seed)>>9)%4]:Lot.Floors?FColor(255,236,201):Tint;
            const double Intensity=Outside?205.:Lot.Floors?107.:Lot.Finish==5?57.:75.;
            const double Reach=Outside?540.:Lot.Floors?805.:FMath::Clamp(Lot.Width*.48,435.,690.);
            NativeLights.Add({Fixtures[I],Color,Intensity,Reach,false,NativeRoom});
        }
    }
}
}

void AMotelRoom::BuildNativeCity(int DetailBlock,bool Detail)
{
    // Match the original engine lifecycle: structural collision and distant
    // skyline are permanent, while full artwork is requested one block at a
    // time. A detail command recomputes source geometry for that exact block;
    // it never changes or duplicates the base collision world.
    if(DetailBlock>=0){
        if(!City.Blocks.IsValidIndex(DetailBlock)){
            std::cerr<<"Invalid native city block "<<DetailBlock<<'\n';std::exit(3);
        }
        NativeRoom=-(DetailBlock+2);
        const auto& B=City.Blocks[DetailBlock];
        FCityMesh Art;Art.Origin=FVector(B.Bounds.GetCenter(),1500.);Art.Detail=Detail;Art.Dress=Detail;
        DrawCityStreet(Art,City,Layout,DetailBlock);
        for(const auto& Lot:B.Lots)PlaceBuilding(Art,Lot);
        if(Detail)CaptureLabels(Art,B,DetailBlock);
        CaptureSurface(Art,"/Game/Motel/Atlas/M_CityStreet.M_CityStreet","PC39/City/"+std::to_string(DetailBlock));
        NativeRoom=-1;return;
    }
    for(int I=0;I<City.Blocks.Num();++I){
        NativeRoom=-(I+2);
        auto& B=City.Blocks[I];const FVector Origin(B.Bounds.GetCenter(),1500.);
        FCityMesh Collision;Collision.CollisionOnly=true;Collision.Origin=Origin;
        DrawCityStreet(Collision,City,Layout,I);
        for(const auto& Lot:B.Lots)PlaceBuilding(Collision,Lot);
        for(const auto& S:Collision.Solids){
            // The PC hides ordinary blocking cube instances. Keep cube query
            // semantics so invisible floors and treads support ground traces;
            // mesh kind 3 is reserved for pawn-only guard curtains.
            NativeShapes.Add({0,0,S.Center,S.Size,FRotator(0,S.Yaw,0),true,NativeRoom,false,"city"});
            if(S.Center.Z+S.Size.Z*.5<=1534. || S.Center.Z-S.Size.Z*.5>=1680.)continue;
            if(FMath::Abs(FMath::Sin(FMath::DegreesToRadians(2.*S.Yaw)))>.001f){B.AngledObstacles.Add(S);continue;}
            const FVector A=FRotator(0,S.Yaw,0).Vector(),D=FVector::UpVector.Cross(A);
            const FVector2D C(S.Center),Half((A.GetAbs()*S.Size.X+D.GetAbs()*S.Size.Y)*.5);
            B.Obstacles.Add({C-Half,C+Half});
        }
        // Shader light metadata remains resident independently of art tiers.
        CaptureShopLights(B);
        FCityMesh Far;Far.Origin=Origin;Far.Skyline=true;
        DrawCityStreet(Far,City,Layout,I);
        for(const auto& Lot:B.Lots)PlaceBuilding(Far,Lot);
        CaptureSurface(Far,"/Game/Motel/Atlas/M_CityStreet.M_CityStreet","PC39/City/"+std::to_string(I)+"/Distant");
    }
    NativeRoom=-1;
    FCityMesh Horizon;Horizon.Dress=true;DrawCityBackdrop(Horizon,City);
    CaptureSurface(Horizon,"/Game/Motel/Atlas/M_CityStreet.M_CityStreet","PC39/City/Backdrop");
}

namespace {
void JString(const std::string& Text){std::cout<<'"';for(unsigned char C:Text){switch(C){case '"':std::cout<<"\\\"";break;case '\\':std::cout<<"\\\\";break;case '\n':std::cout<<"\\n";break;case '\r':std::cout<<"\\r";break;case '\t':std::cout<<"\\t";break;default:if(C<32){char S[7];std::snprintf(S,7,"\\u%04x",C);std::cout<<S;}else std::cout<<C;}}std::cout<<'"';}
void JVec(FVector P){std::cout<<'['<<P.X<<','<<P.Y<<','<<P.Z<<']';}
void JVec(FVector2D P){std::cout<<'['<<P.X<<','<<P.Y<<']';}
template<class T,class F>void JArray(const T& Values,F Write){std::cout<<'[';bool Comma=false;for(const auto& V:Values){if(Comma)std::cout<<',';Comma=true;Write(V);}std::cout<<']';}
void JBox(const FBox2D& B){std::cout<<'[';JVec(B.Min);std::cout<<',';JVec(B.Max);std::cout<<']';}
void JSolid(const FCityMesh::FSolid& S){std::cout<<"{\"center\":";JVec(S.Center);std::cout<<",\"size\":";JVec(S.Size);std::cout<<",\"yaw\":"<<S.Yaw<<'}';}
void JVectors(const TArray<FVector>& P){JArray(P,[](auto V){JVec(V);});}

TArray<FVector> LotOutline(const FMotelCityLot& L)
{
    if(L.Loft)return CityLoftOutline(L);
    const DepartmentPlan::FPlan P(L);
    return {P.P(-P.W,-P.D,0),P.P(P.W,-P.D,0),P.P(P.W,P.D,0),P.P(-P.W,P.D,0)};
}

void JNavigation(const FMotelCityLot& Lot)
{
    const int Levels=Lot.Loft?2:Lot.Floors;
    std::cout<<"{\"floorHeight\":340,\"outline\":";const auto Outline=LotOutline(Lot);JVectors(Outline);
    std::cout<<",\"doors\":";
    TArray<FVector> Doors;
    if(Lot.Loft)Doors=CityLoftDoors(Lot);
    else {const DepartmentPlan::FPlan P(Lot);Doors={P.P(0,P.D,0),P.P(0,-P.D,0)};}
    JVectors(Doors);
    std::cout<<",\"stairs\":[";bool Comma=false;
    auto Stair=[&](FVector Foot,FVector Low,FVector High,FVector Top,double Width){if(Comma)std::cout<<',';Comma=true;
        Foot-=FVector(0,0,89);Top-=FVector(0,0,89);
        std::cout<<"{\"foot\":";JVec(Foot);std::cout<<",\"top\":";JVec(Top);std::cout<<",\"width\":"<<Width<<",\"path\":";
        JVectors(TArray<FVector>{Foot,Low,High,Top});std::cout<<'}';};
    if(Lot.Loft){
        const CityLoft::FPlan P(Lot);
        Stair(P.End(false),P.P(P.Axis(),-P.Up*CityLoft::Half,0),P.P(P.Axis(),P.Up*CityLoft::Half,CityLoft::Rise),P.End(true),CityLoft::Lane);
    }else {
        const DepartmentPlan::FPlan P(Lot);
        for(int K=0;K<Levels-1;++K)for(int Side:{-1,1})
            Stair(P.End(Side,K,false),P.P(P.Lane(Side,K),P.Entry(Side,K)*DepartmentPlan::Half,K*DepartmentPlan::Rise),
                P.P(P.Lane(Side,K),-P.Entry(Side,K)*DepartmentPlan::Half,(K+1)*DepartmentPlan::Rise),P.End(Side,K,true),218.);
    }
    std::cout<<"],\"floors\":[";
    for(int Level=1;Level<Levels;++Level){
        if(Level>1)std::cout<<',';
        const double Floor=Lot.Center.Z+340.*Level;
        std::cout<<"{\"level\":"<<Level<<",\"height\":"<<Floor<<",\"label\":";
        JString(Lot.Loft?CityLoftLabel(Lot,Level):CityDepartmentLabel(Lot,Level));
        std::cout<<",\"outline\":";auto Raised=Outline;for(auto& V:Raised)V.Z=Floor;JVectors(Raised);
        TArray<FBox2D> Boxes;TArray<FCityMesh::FSolid> Angled;
        if(Lot.Loft){
            // Source upper route mask includes the exact rotated walls and
            // furniture plus the unwalkable opening over the stair flight.
            CityLoftUpperWalls(Lot,Angled);
        }else{
            const DepartmentPlan::FPlan Plan(Lot);
            for(const auto& R:Plan.Fixtures(Level))
                Boxes.Add(Plan.Rect(R.A-R.HX,R.T-R.HY,R.A+R.HX,R.T+R.HY));
            CityDepartmentShafts(Lot,Boxes);
        }
        std::cout<<",\"obstacles\":";JArray(Boxes,[](const auto& B){JBox(B);});
        std::cout<<",\"angledObstacles\":";JArray(Angled,[](const auto& S){JSolid(S);});std::cout<<'}';
    }
    std::cout<<"]}";
}
}

void WriteNativeCity(const FMotelCity& City)
{
    std::cout<<"{\"streamed\":true,\"x\":";JArray(City.X,[](auto V){std::cout<<V;});
    std::cout<<",\"y\":";JArray(City.Y,[](auto V){std::cout<<V;});
    std::cout<<",\"exits\":";JArray(City.Exits,[](const auto& E){
        std::cout<<"{\"room\":"<<E.Room<<",\"wall\":";JVec(E.Wall);std::cout<<",\"door\":";JVec(E.Door());
        std::cout<<",\"landing\":";JVec(E.Landing());std::cout<<",\"hole\":";JBox(E.Hole());std::cout<<'}';});
    std::cout<<",\"bridges\":";JArray(City.Bridges,[](const auto& B){
        std::cout<<"{\"service\":"<<B.Service<<",\"leg\":"<<B.Leg<<",\"axis\":";JVec(B.Axis);
        std::cout<<",\"across\":";JVec(B.Across);std::cout<<",\"start\":"<<B.Start<<",\"end\":"<<B.End
            <<",\"track\":"<<B.Track<<",\"floor\":"<<B.Floor<<'}';});
    std::cout<<",\"blocks\":[";
    for(int I=0;I<City.Blocks.Num();++I){
        if(I)std::cout<<',';const auto& B=City.Blocks[I];
        std::cout<<"{\"id\":"<<I<<",\"bounds\":";JBox(B.Bounds);
        std::cout<<",\"seed\":"<<B.Seed<<",\"theme\":"<<B.Theme<<",\"station\":"<<B.Station
            <<",\"district\":"<<int(B.District)<<",\"park\":"<<(B.Park?"true":"false")
            <<",\"plaza\":"<<(B.Plaza?"true":"false")<<",\"grove\":"<<(B.Grove?"true":"false")
            <<",\"boundary\":"<<int(B.Boundary)<<",\"laneWidth\":"<<B.LaneWidth;
        std::cout<<",\"neighbors\":";JArray(B.Neighbors,[](auto N){std::cout<<N;});
        std::cout<<",\"exits\":";JArray(B.Exits,[](auto N){std::cout<<N;});
        std::cout<<",\"obstacles\":";JArray(B.Obstacles,[](const auto& O){JBox(O);});
        std::cout<<",\"angledObstacles\":";JArray(B.AngledObstacles,[](const auto& S){JSolid(S);});
        TArray<FBox2D> Shafts;for(const auto& L:B.Lots)if(L.Floors>=2)CityDepartmentShafts(L,Shafts);
        std::cout<<",\"navigationShafts\":";JArray(Shafts,[](const auto& S){JBox(S);});
        std::cout<<",\"lane\":";JArray(B.Lane,[](auto P){JVec(P);});
        std::cout<<",\"branches\":";JArray(B.Branches,[](const auto& A){JArray(A,[](auto P){JVec(P);});});
        std::cout<<",\"piers\":";JArray(B.Piers,[](auto P){JVec(P);});
        std::cout<<",\"road\":";JArray(B.Road,[](auto N){std::cout<<N;});
        std::cout<<",\"lots\":";JArray(B.Lots,[](const auto& L){
            std::cout<<"{\"center\":";JVec(L.Center);std::cout<<",\"front\":";JVec(L.Front);
            std::cout<<",\"width\":"<<L.Width<<",\"depth\":"<<L.Depth<<",\"seed\":"<<L.Seed
                <<",\"theme\":"<<L.Theme<<",\"kind\":"<<L.Kind<<",\"name\":";JString(L.Name);
            std::cout<<",\"shop\":"<<(L.Shop?"true":"false")<<",\"loft\":"<<(L.Loft?"true":"false")
                <<",\"shape\":"<<int(L.Shape)<<",\"district\":"<<int(L.District)<<",\"floors\":"<<L.Floors
                <<",\"floorPlan\":"<<int(L.FloorPlan)<<",\"shopFront\":"<<int(L.ShopFront)<<",\"finish\":"<<int(L.Finish);
            if(L.Loft||L.Floors>1){std::cout<<",\"navigation\":";JNavigation(L);}std::cout<<'}';});
        std::cout<<'}';
    }
    std::cout<<"]}";
}
