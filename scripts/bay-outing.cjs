// Town destinations reached through the real map and movement controls.
function outing(h){
 const {page,wait,delay,tap,use,walk,look,face,passage}=h;
 const press=async (name,gap=191)=>{
   await page.getByRole('button',{name}).first().tap({timeout:3600});await delay(gap);
 };
 const track=async(name,tab)=>{
   await tap('map');if(tab)await press(tab);await press(new RegExp('^'+name));
   await press(new RegExp('^Track '+name));
   const route=await page.evaluate(()=>bay.guidance?.points.map(({x,z})=>[x,z]));
   console.log(name,'via',route);if(!route?.length)throw Error('No route to '+name);
   await press('Close map');return route;
 };
 const follow=async route=>{
   for(const [x,z] of route){await face(x,z);await walk(x,z,.215);}
   await wait(()=>!bay.guidance);
 };
 const door=async id=>{
   const open=await page.evaluate(id=>bay.world.doors.find(o=>o.id===id).open,id);
   if(!open)await use(id);
   await passage(id);
 };
 const leaveHome=async(name,tab)=>{
   await look(Math.PI/2);await walk(.03,-1.62);await look(Math.PI);await walk(0,4.39);
   const route=await track(name,tab);await door('front');await follow(route);
 };
 return {press,track,follow,door,leaveHome};
}
module.exports={outing};
