#include "MotelRoom.h"
#include "MotelDestination.h"
#include "MotelAtlas.h"
#include "MotelNature.h"
#include "native-buffer-codec.h"
#include "native-city.h"
#include <iostream>
#include <iomanip>
#include <cstdlib>
// Unsupported venue entry points fail explicitly until their source modules are linked.
static void vec(FVector v){std::cout<<'['<<v.X<<','<<v.Y<<','<<v.Z<<']';}
static void vec2(FVector2D v){std::cout<<'['<<v.X<<','<<v.Y<<']';}
static void color(FColor v){std::cout<<'['<<v.R<<','<<v.G<<','<<v.B<<']';}
static void quote(const std::string&s){std::cout<<'"';for(unsigned char c:s){switch(c){case '"':std::cout<<"\\\"";break;case '\\':std::cout<<"\\\\";break;case '\n':std::cout<<"\\n";break;case '\r':std::cout<<"\\r";break;case '\t':std::cout<<"\\t";break;default:if(c<32){char b[7];std::snprintf(b,7,"\\u%04x",c);std::cout<<b;}else std::cout<<c;}}std::cout<<'"';}
template<class T,class F>static void arr(const T&v,F fn){std::cout<<'[';bool first=true;for(const auto&x:v){if(!first)std::cout<<',';first=false;fn(x);}std::cout<<']';}
static void vectors(const TArray<FVector>&v){arr(v,[](auto x){vec(x);});}

static bool packedMeshes=true,compressBuffers=true;
static void binary64(const void*data,size_t length){
 static const char table[]="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 const auto*bytes=static_cast<const unsigned char*>(data);std::string out;out.reserve((length+2)/3*4);
 for(size_t i=0;i<length;i+=3){uint32 q=uint32(bytes[i])<<16;if(i+1<length)q|=uint32(bytes[i+1])<<8;if(i+2<length)q|=bytes[i+2];out.push_back(table[(q>>18)&63]);out.push_back(table[(q>>12)&63]);out.push_back(i+1<length?table[(q>>6)&63]:'=');out.push_back(i+2<length?table[q&63]:'=');}
 quote(out);
}
template<class T>static void binary64(const TArray<T>&v,bool shuffle=false){
 const size_t length=v.size()*sizeof(T);
 if(!compressBuffers){binary64(v.data(),length);return;}
 const auto*original=reinterpret_cast<const uint8*>(v.data());const uint8*input=original;TArray<uint8>lanes;
 if(shuffle&&length){lanes.SetNum(int(length));const size_t count=length/4;for(size_t lane=0;lane<4;++lane)for(size_t i=0;i<count;++i)lanes[lane*count+i]=original[i*4+lane];input=lanes.data();}
 const auto compressed=NativeLZ4Block(input,length);
 std::cout<<"{\"codec\":\"lz4\",\"byteLength\":"<<length;if(shuffle)std::cout<<",\"shuffle\":4";std::cout<<",\"data\":";binary64(compressed.data(),compressed.size());std::cout<<'}';
}
static void writeShapes(const TArray<NativeShape>&shapes){arr(shapes,[](const auto&s){std::cout<<'['<<s.Mesh<<','<<s.Finish<<','<<s.Position.X<<','<<s.Position.Y<<','<<s.Position.Z<<','<<s.Size.X<<','<<s.Size.Y<<','<<s.Size.Z<<','<<s.Rotation.Pitch<<','<<s.Rotation.Yaw<<','<<s.Rotation.Roll<<','<<(s.Solid?"true":"false")<<','<<s.Room<<','<<(s.Visible?"true":"false")<<',';quote(s.Group);std::cout<<']';});}
static void writeTexts(const TArray<NativeText>&texts){arr(texts,[](const auto&t){std::cout<<"{\"text\":";quote(t.Text);std::cout<<",\"position\":";vec(t.Position);std::cout<<",\"yaw\":"<<t.Yaw<<",\"rotation\":["<<t.Rotation.Pitch<<','<<t.Rotation.Yaw<<','<<t.Rotation.Roll<<"],\"group\":";quote(t.Group);std::cout<<",\"height\":"<<t.Height<<",\"maxWidth\":"<<t.MaxWidth<<",\"color\":";color(t.Color);std::cout<<",\"room\":"<<t.Room<<'}';});}
static void writeLights(const TArray<NativeLight>&lights){arr(lights,[](const auto&l){std::cout<<"{\"position\":";vec(l.Position);std::cout<<",\"color\":";color(l.Color);std::cout<<",\"intensity\":"<<l.Intensity<<",\"reach\":"<<l.Reach<<",\"shadow\":"<<(l.Shadow?"true":"false")<<",\"room\":"<<l.Room<<'}';});}
static void writeExternalMeshes(){arr(NativeExternalMeshes,[](const auto&m){std::cout<<"{\"path\":";quote(m.Path);std::cout<<",\"position\":";vec(m.Transform.Position);std::cout<<",\"scale\":";vec(m.Transform.Scale);std::cout<<",\"rotation\":["<<m.Transform.Rotation.Pitch<<','<<m.Transform.Rotation.Yaw<<','<<m.Transform.Rotation.Roll<<"],\"nativeBounds\":[";vec(m.Bounds.Min);std::cout<<',';vec(m.Bounds.Max);std::cout<<"],\"room\":"<<m.Room<<'}';});}
static void writeMeshes(const TArray<NativeMesh>&meshes){arr(meshes,[](const auto&m){
 std::cout<<'{';
 if(packedMeshes){
  std::cout<<"\"vertexCount\":"<<m.Vertices.Num()<<",\"indexCount\":"<<m.Indices.Num()<<",\"buffers\":{\"positions\":";
  TArray<float> values;values.Reserve(m.Vertices.Num()*4);for(auto v:m.Vertices){values.Add(float(v.X));values.Add(float(v.Y));values.Add(float(v.Z));}binary64(values);
  std::cout<<",\"indices\":";binary64(m.Indices,true);
  std::cout<<",\"uv\":";values.Reset();for(auto v:m.UV){values.Add(float(v.X));values.Add(float(v.Y));}binary64(values);
  std::cout<<",\"colors\":";values.Reset();for(auto c:m.Colors){values.Add(c.R);values.Add(c.G);values.Add(c.B);values.Add(c.A);}binary64(values);std::cout<<'}';
 }else{std::cout<<"\"vertices\":";vectors(m.Vertices);std::cout<<",\"indices\":";arr(m.Indices,[](auto i){std::cout<<i;});std::cout<<",\"uv\":";arr(m.UV,[](auto v){vec2(v);});std::cout<<",\"colors\":";arr(m.Colors,[](auto c){std::cout<<'['<<c.R<<','<<c.G<<','<<c.B<<','<<c.A<<']';});}
 std::cout<<",\"color\":";color(m.Color);std::cout<<",\"visible\":"<<(m.Visible?"true":"false")<<",\"material\":";quote(m.Material);std::cout<<",\"tag\":";quote(m.Tag);std::cout<<",\"texture\":";quote(m.Texture);std::cout<<",\"solid\":"<<(m.Solid?"true":"false")<<",\"room\":"<<m.Room<<'}';
 });}

static void capture(AMotelRoom& room,int seed,int cityBlock,int cityTier){
 if(!FMotelLayout::IsMetro(seed)){std::cerr<<"Expected a generation-39 metro seed (0x3a/0x3b).";std::exit(2);}
 room.LayoutSeed=room.RenderedSeed=seed;room.Layout=FMotelLayout::BuildAtlas(seed);NativeOwner=&room;
 auto& L=room.Layout;room.City.Plan(L,seed);
 if(cityBlock>=0){
   if(cityBlock>=room.City.Blocks.Num()){std::cerr<<"City block index is out of range.";std::exit(2);}
   room.BuildNativeCity(cityBlock,cityTier==2);NativeFinalizeComponents();return;
 }
 room.Interiors.SetNum(L.Rooms.Num());
 for(int i=0;i<L.Rooms.Num();++i){
   NativeRoom=i;room.BuildingAt=L.Rooms[i].Center;room.ArtScale=FVector::OneVector;
   room.Interiors[i]=FMotelInterior::StationConcourse(L,i);
   room.BuildStationConcourse(i);room.BuildMetroDirections(i);
 }
 NativeRoom=-1;room.BuildingAt=FVector::ZeroVector;room.ArtScale=FVector::OneVector;
 for(const auto&p:L.Passages)room.BuildRailPassage(p);
 for(const auto&e:L.Entrances){NativeRoom=e.Room;room.BuildEntrance(e);}
 NativeRoom=-1;room.BuildNativeRailServices();room.BuildDestinationSky();room.BuildMetroWayside();room.BuildCityExits();
 // Native city meshes are captured separately from station rooms.
 room.BuildNativeCity();
 NativeFinalizeComponents();room.SpawnStations();for(auto*station:room.Stations)station->CaptureArt();
}

int main(int argc,char**argv){
 if(argc<2)return 2;int32 seed=int32(std::strtoll(argv[1],nullptr,10));uint32 facilitySeed=argc>2?uint32(std::strtoull(argv[2],nullptr,10)):uint32(seed)^0xa41f83d5u;NativeEntropySeed=facilitySeed;
 int cityBlock=INDEX_NONE,cityTier=2;
 for(int i=3;i<argc;++i){const std::string arg=argv[i];if(arg=="--unpacked")packedMeshes=false;else if(arg=="--raw-buffers")compressBuffers=false;else if(arg.starts_with("--city-block=")){cityBlock=std::stoi(arg.substr(13));if(cityBlock<0)return 2;}else if(arg.starts_with("--city-tier=")){cityTier=std::stoi(arg.substr(12));if(cityTier!=1&&cityTier!=2)return 2;}else{std::cerr<<"Unknown capture option: "<<arg;return 2;}}
 AMotelRoom room;capture(room,seed,cityBlock,cityTier);auto&L=room.Layout;
 if(cityBlock>=0){
   std::cout<<std::setprecision(10)<<"{\"format\":\"last-vacancy-native-city-v1\",\"nativeVersion\":\"0.39.0\",\"seed\":"<<seed<<",\"facilitySeed\":"<<facilitySeed<<",\"blockId\":"<<cityBlock<<",\"tier\":"<<cityTier<<",\"palette\":";arr(NativePalette,[](auto c){color(c);});
   std::cout<<",\"shapes\":";writeShapes(NativeShapes);std::cout<<",\"externalMeshes\":";writeExternalMeshes();std::cout<<",\"texts\":";writeTexts(NativeTexts);std::cout<<",\"lights\":";writeLights(NativeLights);std::cout<<",\"colorsSpace\":\"linear\",\"meshes\":";writeMeshes(NativeMeshes);std::cout<<"}\n";return 0;
 }
 auto spawn=room.OpeningTransform();
 std::cout<<std::setprecision(10)<<"{\"format\":\"last-vacancy-native-geometry-v1\",\"nativeVersion\":\"0.39.0\",\"seed\":"<<seed<<",\"facilitySeed\":"<<facilitySeed<<",\"signature\":";quote(L.Signature());std::cout<<",\"startingRoom\":"<<L.StartingRoom<<",\"spawn\":{\"capsuleCenter\":";vec(spawn.Position);std::cout<<",\"feet\":";vec(spawn.Position-FVector(0,0,93));std::cout<<",\"yaw\":"<<spawn.Rotation.Yaw<<"},\"rooms\":[";
 for(int i=0;i<L.Rooms.Num();++i){if(i)std::cout<<',';auto&r=L.Rooms[i];std::cout<<"{\"id\":"<<i<<",\"module\":"<<int(r.Module)<<",\"name\":";quote(MotelAtlas::IsRoom(r)?MotelAtlas::Address(r):FString(r.Module==FMotelLayout::NatureWing?Timberline::Name(Timberline::Form(r)):r.District>=0?MotelDestination::DesignForModule(r.Module,r.District).Name:FMotelLayout::Name(r.Module)));std::cout<<",\"stationName\":";quote(MotelAtlas::StationName(r));std::cout<<",\"slot\":["<<r.Slot.X<<','<<r.Slot.Y<<"],\"stationId\":"<<int(r.MallZone)<<",\"railLine\":"<<int(r.RailLine)<<",\"railAxis\":"<<int(r.RailAxis)<<",\"railLevel\":"<<int(r.RailLevel)<<",\"railOrdinal\":"<<int(r.RailOrdinal)<<",\"railForm\":"<<int(r.RailForm)<<",\"railName\":"<<r.RailName<<",\"railDistrict\":"<<int(r.RailDistrict)<<",\"metroTheme\":"<<int(r.MetroTheme)<<",\"metroMain\":"<<(r.MetroMain?"true":"false")<<",\"bVenueArchitecture\":true,\"district\":"<<r.District<<",\"zone\":"<<int(r.MallZone)<<",\"role\":"<<int(r.MallRole)<<",\"districtSeed\":"<<r.DistrictSeed<<",\"center\":";vec(r.Center);std::cout<<",\"half\":["<<r.Half.X<<','<<r.Half.Y<<"],\"height\":"<<r.Height<<",\"bay\":["<<r.BaySide<<','<<r.BayOffset<<','<<r.BayHalf<<','<<r.BayDepth<<"]}";}
 std::cout<<"],\"passages\":[";for(int i=0;i<L.Passages.Num();++i){if(i)std::cout<<',';auto&p=L.Passages[i];std::cout<<"{\"a\":"<<p.A<<",\"b\":"<<p.B<<",\"side\":"<<p.SideA<<",\"width\":"<<p.HalfWidth<<",\"style\":"<<int(p.Style)<<",\"gateDepth\":"<<p.GateDepth<<",\"path\":";vectors(p.Path);std::cout<<",\"widths\":";arr(p.Widths,[](auto x){std::cout<<x;});std::cout<<'}';}
 std::cout<<"],\"entrances\":[";for(int i=0;i<L.Entrances.Num();++i){if(i)std::cout<<',';auto&e=L.Entrances[i];std::cout<<"{\"room\":"<<e.Room<<",\"side\":"<<e.Side<<",\"offset\":"<<e.Offset<<",\"depth\":"<<e.Depth<<",\"hand\":"<<e.Hand<<",\"window\":"<<(e.Window?"true":"false")<<",\"threshold\":";vec(e.Threshold);std::cout<<",\"exit\":";vec(e.Exit);std::cout<<",\"hidden\":";vec(e.Hidden);std::cout<<'}';}
 std::cout<<"],\"palette\":";arr(NativePalette,[](auto c){color(c);});std::cout<<",\"shapes\":";
 writeShapes(NativeShapes);
 std::cout<<",\"externalMeshes\":";writeExternalMeshes();
 std::cout<<",\"texts\":";writeTexts(NativeTexts);
 std::cout<<",\"lights\":";writeLights(NativeLights);
 std::cout<<",\"colorsSpace\":\"linear\",\"meshes\":";writeMeshes(NativeMeshes);
 std::cout<<",\"interiors\":[";for(int i=0;i<room.Interiors.Num();++i){if(i)std::cout<<',';auto&p=room.Interiors[i];std::cout<<"{\"room\":"<<i<<",\"type\":"<<int(p.Type)<<",\"islandUnderpass\":"<<(p.IslandUnderpass?"true":"false")<<",\"origin\":";vec(p.Origin);std::cout<<",\"wildTerrainSeed\":"<<p.WildTerrainSeed<<",\"axis\":";vec(p.Axis);std::cout<<",\"out\":";vec(p.Out);std::cout<<",\"lowerStation\":";vec(p.LowerStation);std::cout<<",\"upperStation\":";vec(p.UpperStation);std::cout<<",\"lowerYaw\":"<<p.LowerYaw<<",\"upperYaw\":"<<p.UpperYaw<<",\"bounds\":[";vec2(p.Lower);std::cout<<',';vec2(p.Upper);std::cout<<"],\"walls\":";arr(p.Walls,[](const auto&w){std::cout<<'[';vec(w.A);std::cout<<',';vec(w.B);std::cout<<','<<w.Height<<','<<int(w.Style)<<']';});std::cout<<",\"platforms\":";arr(p.Platforms,[](const auto&d){std::cout<<'[';vec(d.Min);std::cout<<',';vec(d.Max);std::cout<<']';});std::cout<<",\"stairs\":";arr(p.Stairs,[](const auto&s){std::cout<<"{\"foot\":";vec(s.Foot);std::cout<<",\"top\":";vec(s.Top);std::cout<<",\"path\":";vectors(s.Path);std::cout<<",\"width\":"<<s.Width<<",\"footWidth\":"<<s.FootWidth<<",\"form\":"<<int(s.Form)<<'}';});std::cout<<",\"masses\":";arr(p.Masses,[](const auto&m){arr(m.Footprint,[](auto v){vec2(v);});});std::cout<<",\"obstacles\":";arr(p.Obstacles,[](const auto&b){std::cout<<'[';vec2(b.Min);std::cout<<',';vec2(b.Max);std::cout<<']';});std::cout<<",\"nodes\":";vectors(p.Nodes);std::cout<<",\"next\":";arr(p.Next,[](auto n){std::cout<<n;});std::cout<<",\"distances\":";arr(p.Distances,[](auto n){std::cout<<n;});std::cout<<'}';}
 std::cout<<"],\"stations\":";arr(room.Stations,[seed](const auto*s){std::cout<<"{\"kind\":"<<int(s->Def.Kind)<<",\"id\":";quote(s->Def.Id);std::cout<<",\"item\":";quote(s->Def.Item);std::cout<<",\"label\":";quote(s->Def.Label);std::cout<<",\"stock\":"<<(HashCombineFast(uint32(seed),GetTypeHash(FIntPoint(FMath::RoundToInt(s->Position.X),FMath::RoundToInt(s->Position.Y))))&0x7fffffffu)<<",\"price\":"<<s->Def.Price<<",\"edge\":"<<s->Def.Edge<<",\"position\":";vec(s->Position);std::cout<<",\"forward\":";vec(s->GetActorForwardVector());std::cout<<",\"approach\":";vec(s->GetApproachLocation());std::cout<<",\"use\":";vec(s->GetUseLocation());std::cout<<",\"yaw\":"<<s->Rotation.Yaw<<",\"room\":"<<s->Room<<",\"apertureHalfWidth\":"<<s->Def.ApertureHalfWidth<<",\"trailFootHeights\":";vec(s->Def.TrailFootHeights);
 if(!s->ArtShapes.IsEmpty()){
  std::cout<<",\"art\":{\"shapes\":";writeShapes(s->ArtShapes);std::cout<<",\"texts\":";writeTexts(s->ArtTexts);std::cout<<",\"lights\":";writeLights(s->ArtLights);std::cout<<",\"meshes\":";writeMeshes(s->ArtMeshes);
  std::cout<<",\"moving\":{\"position\":";vec(s->Moving->Transform.Position);auto r=s->Moving->Transform.Rotation;std::cout<<",\"rotation\":["<<r.Pitch<<','<<r.Yaw<<','<<r.Roll<<"]},\"weaponMount\":";vec(s->Prize->Transform.Position);std::cout<<'}';
 }std::cout<<'}';});std::cout<<",\"openEdges\":[";bool comma=false;for(int i=0;i<L.Passages.Num();++i)if(room.OpenEdges.Has(i)){if(comma)std::cout<<',';comma=true;std::cout<<i;}std::cout<<"],\"roomOpen\":[";for(int i=0;i<L.Rooms.Num();++i){if(i)std::cout<<',';std::cout<<(L.NextRoom(L.StartingRoom,i,room.OpenEdges)!=INDEX_NONE?"true":"false");}std::cout<<"],\"trailClosures\":";arr(room.TrailClosures,[](auto c){std::cout<<"{\"a\":"<<c.A<<",\"b\":"<<c.B<<",\"meshes\":";arr(c.Markers->CapturedIndices,[](int i){std::cout<<i;});std::cout<<'}';});std::cout<<",\"ziplines\":";arr(room.Ziplines,[](const auto&line){std::cout<<"{\"names\":[";quote(line.Names[0]);std::cout<<',';quote(line.Names[1]);std::cout<<"],\"feet\":[";vec(line.Feet[0]);std::cout<<',';vec(line.Feet[1]);std::cout<<"],\"areas\":["<<line.Areas[0]<<','<<line.Areas[1]<<"],\"length\":"<<line.Length<<",\"cable\":";vectors(line.Cable);std::cout<<'}';});std::cout<<",\"city\":";WriteNativeCity(room.City);std::cout<<",\"facilityPads\":"<<room.FacilityPads.Num()<<"}\n";
}
