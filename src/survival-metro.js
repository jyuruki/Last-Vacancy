import { RAIL, carCenter } from './metro-rail.js';
import { scenerySeed } from './world-data.js';

// The first eight trades predate v39. Additional departments belong to the
// v39 layout version so an earlier seed still opens the same shops.
export const trades39 = [
  ['Barber','Barber studio'],['Karaoke','Karaoke lounge'],['Bakery','Breakfast room'],['Bento','Lunch counter'],
  ['Udon','Noodle bar'],['Sushi','Sushi counter'],['Gelato','Dessert parlour'],['Tea','Tea room'],
  ['Florist','Flower studio'],['Kimono','Tailor'],['Gacha','Game gallery'],['Claw','Prize arcade'],
  ['Produce','Fruit market'],['Mart','Convenience store'],['Laundry','Linen service'],['Fish','Seafood market'],
  ['Souvenir','Gift gallery'],['Sake','Bottle shop']
];
const shopStock={
  Ramen:['Food','RamenCondimentCaddy','MisoRamenSet'],Udon:['Food','UdonBoiler','UdonCounterBowl'],
  Sushi:['Food','SeaBreamIceBox','SushiSamplerBoard'],Bento:['Food','CoveredRiceCooker','StationBento|OnigiriPair'],
  Gelato:['Food','MilkSoftServe|MatchaParfait'],Produce:['Food','YuzuProduceBox'],Sake:['Food','SodaCrate'],
  Mart:['Market','OpenDrinkCooler','KonbiniHotCase'],Kimono:['Market','TailorKimonoStand','YukataGetaPair'],
  Souvenir:['Market','FestivalMaskRack','DarumaDoll|ShopLuckyCat'],Laundry:['Market','BathHouseLinenBaskets'],
  Gacha:['Market','CapsuleToyDispenser'],Claw:['Market','CranePrizeCabinet'],Fish:['Market','FreshFishCounter'],
  Records:['Market','VinylListeningBin'],Manga:['Market','MangaSpinner'],Florist:['Market','FloristBucketDisplay'],
  Bakery:['Market','BakeryBreadBins'],Tea:['TeaRoom',''],Kissa:['TeaRoom',''],Books:['Stationery',''],
  Guitars:['AudioShop',''],Gallery:['ArtStudio',''],Antiques:['Accessories','']
};
function shop(s,store,data,g) {
  const baseRoom=data.rooms[store.floors[0]],sign=baseRoom.center[1]>data.rooms[s.plazaRoom].center[1]?1:-1;
  const yaw=sign>0?-90:90, types=Object.keys(shopStock),seed=scenerySeed(data.nativeSeed,baseRoom.id);
  for(const [i,id] of store.floors.entries()) {
    const r=data.rooms[id],[x,y,z]=r.center,trade=store.trade==='Department store'?types[(seed+i)%types.length]:store.trade;
    const [group,stock,smalls]=shopStock[trade]||['Market','ShopLuckyCat'];
    // Replace the four colored placeholder blocks on this counter while
    // retaining the island's native navigation and collision geometry.
    g.place(r,group,stock,[x,y,z+96],[156,130,140],yaw,seed+i);
    if(smalls)g.place(r,group,smalls,[x+89,y,z+96],[63,51,63],yaw,seed+i+1);
    if(i)continue;
    const front=y-sign*(r.half[1]+10),left=x-r.half[0]*.64,right=x+r.half[0]*.67;
    g.place(r,'Street','OutdoorCondenser',[right,front,z+154],[36,95,65],yaw,seed);
    if(trade==='Barber')g.place(r,'Market','BarberSpiralPole',[left,front-sign*20,z+95],[31,31,131],yaw,seed);
    else if(trade==='Karaoke')g.place(r,'Market','NeonKaraokeBlade',[left,front-sign*26,z+138],[24,81,164],yaw,seed);
    else if(['Tea','Kissa','Ramen','Bento','Udon','Sushi'].includes(trade)){
      g.place(r,'Market','TeaHouseCurtains',[x,front,z+200],[10,238,46],yaw,seed);
      for(const dx of [-151,151])g.place(r,trade==='Ramen'?'Food':'Market',trade==='Ramen'?'HangingRamenLantern':'LanternSideBracket',[x+dx,front-sign*32,z+185],[60,55,66],yaw,seed);
    }else g.place(r,'Market','StripedShopAwning',[left,front-sign*32,z+200],[110,260,70],yaw,seed);
    g.place(r,'Market',trade==='Bakery'?'BakeryBreadBins':'UmbrellaReturnStand',[left,front-sign*65,z],[70,119,143],yaw,seed);
  }
}
function platform(data,s,p,g) {
  const alongX=p.axis==='x',yaw=alongX?0:90;
  const xyz=(u,v,h)=>[100*(p.x+(alongX?u:-v)),100*(p.z+(alongX?v:u)),100*(p.y+h)];
  for(const face of [-1,1]) {
    const r=data.rooms[face>0?p.roomId:p.returnRoomId],key=scenerySeed(p.districtSeed,r.id);
    // The retained train doors are at +/-2.98 m in each 8-car formation.
    for(let car=0;car<RAIL.cars;car++)for(const end of [-1,1]){
      const u=carCenter(car)+end*RAIL.doorCenter;
      // One strip per door retains a legible warning row at phone scale.
      g.place(r,'Transit','PlatformTactileTile',xyz(u,face*3.69,.001),[31,31,4],yaw,key);
    }
    g.place(r,'Transit','RailwaySignalMast',xyz(face*(p.halfAlong-2.4),face*3.08,-.92),[68,47,325],yaw+(face>0?180:0),key);
    const back=face>0?11.94:14.75,front=yaw+(face>0?-90:90);
    g.place(r,'Transit','StationNetworkBoard',xyz(9,face*back,0),[48,210,220],front,key);
    g.place(r,'Transit','PlatformHelpPoint',xyz(10.4,face*back,0),[32,38,199],front,key);
    g.place(r,'Transit','PlatformWaitingSeats',xyz(-9,face*back,0),[80,290,117],front,key);
    // Hang a source housing by the live, double-sided timetable, keeping
    // example lettering away from the countdown displayed on its faces.
    const flip=key%2,base=xyz(face*4.8,face*6,3.34);
    g.place(r,'Transit',flip?'DepartureFlipBoard':'PlatformBladeSign',base,[14,250,91],front,key);
  }
}
function roads(data,g) {
  const streets=data.rooms.filter(r=>r.metroKind==='street'&&r.name.endsWith('Station road'));
  const equipment=[
    ['Street','FivePlaceCycleRack'],['Street','CoveredRefusePoint|CeramicRoofWall'],['Transit','BusStopTimetable'],
    ['Street','StripedCurbBarrier|FoldingRoadDetour'],['Street','UtilityTransformerPole'],['Street','CurbMirror'],
    ['Street','CornerPostBox|NeighborhoodNoticeCase|TaxiRankTotem'],['SmallWheels',''],['Transit','ShelteredBusBench']
  ];
  for(const r of streets){
    const alongX=r.half[0]>r.half[1],span=Math.max(...r.half),yaw=alongX?0:90,local=(u,v,h=0)=>[r.center[0]+(alongX?u:-v),r.center[1]+(alongX?v:u),r.center[2]+h];
    const segments=Math.max(1,Math.floor(span/2400));
    for(let j=0;j<segments;j++)for(const side of [-1,1]){
      const key=scenerySeed(data.nativeSeed,r.id*557+j*13+side),u=span*((j+.5)*2/segments-1),outer=715*side;
      const [group,match]=equipment[key%equipment.length];
      g.place(r,group,match,local(u,outer),match==='UtilityTransformerPole'?[80,216,782]:[94,204,248],yaw-side*90,key);
      g.place(r,'Street','NarrowDrainGrate',local(u+195,495*side,.8),[81,41,5],yaw,key);
      g.place(r,'Street','PlumCrestManhole',local(u-230,310*side,.75),[69,69,5],yaw,key);
    }
    for(const end of [-1,1]){
      const u=end*(span-270),v=end*724,key=scenerySeed(r.id,end);
      g.place(r,'Street','PedestrianSignal',local(u,v),[54,48,321],yaw,key);
      g.box(r,23,local(u,v-end*87,390),[10,185,9],yaw);
      g.place(r,'Street','SuspendedIntersectionLight',local(u,v-end*160,315),[49,128,82],yaw,key);
    }
  }
}
export function dressMetro(data,g){
  for(const s of data.metroPlan.stations) {
    const hall=data.rooms[s.hallRoom],key=scenerySeed(data.nativeSeed,s.id),plaza=data.rooms[s.plazaRoom];
    const exit=data.rooms[s.exit.roomId],[x,y,z]=exit.center;
    for(const side of [-1,1])g.place(exit,'Transit',s.district>=4?'RuralPassReader':'CommuterFareGate',[x,y+side*180,z],[161,40,121],0,key);
    g.place(hall,'Transit','ConcourseClock',[hall.center[0]-381,hall.center[1],Math.min(hall.height-106,248)],[24,72,103],-90,key);
    for(const side of [-1,1])for(let j=-1;j<=1;j++)
      g.place(hall,'Transit','PlatformGuideTile',[hall.center[0]+side*hall.half[0]*.46+j*30,hall.center[1],hall.center[2]+.5],[30,30,4],90,key);
    for(const p of s.platforms)platform(data,s,p,g);
    for(const store of s.shops)shop(s,store,data,g);
    for(const side of [-1,1]) {
      const [px,py,pz]=plaza.center;
      g.place(plaza,'Street',side<0?'LanternLaneArch':'FestivalLanternString',[px,py+side*plaza.half[1]*.62,pz+(side>0?280:0)],[39,545,side>0?84:418],90,key);
      if(side>0)for(const dx of [-195,195])g.box(plaza,3,[px+dx,py+side*plaza.half[1]*.62,pz+175],[10,10,350]);
      g.place(plaza,key%3?'Yatai':'Market',key%3?'':'NightRamenYatai|FestivalTakoyakiStand',[px+side*plaza.half[0]*.48,py+side*plaza.half[1]*.37,pz],[209,386,302],side*90,key+side);
    }
  }
  roads(data,g);
}
