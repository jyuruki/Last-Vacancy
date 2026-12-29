import {place} from './geography.js';

export const pages=[
 ['home','At home',['home'],
  ['Find the doors','Leave the bedroom through the green arch. The red front door opens onto High Street. The dark door at the back takes you to a room with two more worlds.'],
  ['Settle in','Change at the mirror or look through your bedside report. Face a chair to sit. Move or use Stand to get up. Three cartons are waiting on the garage shelves.']],
 ['move','Getting around',[],
  ['Two thumbs',o=>'Drag on the '+(o.southpaw?'right':'left')+' to walk. '+(o.sprint?'Stretch farther to run.':'Tap Run to sprint.')+' Drag on the '+(o.southpaw?'left':'right')+' to look. Face a handle or object and tap the gold button.'],
  ['Map & camera','Choose a place on the map and tap Track, or double-tap a point for brass arrows. Camera cycles through first person, chase and orbit.'],
  ['Make it comfortable','Open Controls & sound to swap hands, move buttons or change the look speed. Choose Graphics to try a lower frame limit or Low power.']],
 ['friends','With friends',['home'],
  ['Meet up','Start a room at the hall radio or in Party. Share the code with up to three friends on the same server. Keep the host’s game open. Tap the people icon on the map to find someone in town, then tap Track.'],
  ['At their place','Guests bring their own character, cash and kit. You can propose changes to the house. The owner reviews the plan and pays for it at the computer.'],
  ['Lend a hand','Pass a pie to the next cook, take a seat on the launch or net a friend’s catch. Cooks share the work and each contributor earns full pay. The angler keeps the fish.']],
 ['parcel','Garage & parcels',['home','hearth'],
  ['From the counter','Open your bag to choose a paid parcel. Use the garage shelves for stored furniture. You have room for 12 parcels and 48 pieces in storage.'],
  ['Place a piece','Pick a carton and walk to a free spot. Aim or drag the outline, turn it and unpack. Face a clear wall for a print. Try a low table under the fern.'],
  ['Leave a path','The box needs room to pass. Open a door when the handle is in reach. Keep stairs, door swings and the way out clear when placing items.']],
 ['build','Building',['home','hearth'],
  ['Sketch a room','Choose Plan rooms on the house computer. Pinch to zoom, drag to pan, then draw a wall from end to end. Move its handles or tap Adjust to shift a doorway.'],
  ['See it first','Choose Place, tap a room and use Finish for paint, floorboards and lighting. Try Walk to test the stairs and doorways. Return with Plan, compare with Before, then review the price and tap Build.']],
 ['shop','Shopping',['west','hearth'],
  ['Choose in person','Try a jacket at West End Outfitters or inspect a real package at Hearth & Hem. Compare the new piece with Before. Switch between Day, Evening and My home lighting.'],
  ['Pay at the counter','Bag the item. To undo, open the bag and choose Return last item. Leaving the shop returns unpaid stock. Check the parcel or storage destination before paying.'],
  ['Try the range','West End lends gear for practice. In Plate Sprint the first hit starts 30 seconds. Hit 12 different plates for $25 on your first success each town day.']],
 ['craft','Salvage & craft',['foundry','lamp','second'],
  ['A Beacon lamp','Bring back four copper scrap and two quartz from Last Vacancy. At the Foundry press, pull the lever down and release for two bars.'],
  ['Fit both lenses','At Lamplight, drag both lenses to the Beacon or hold Fit twice. Both shop counters also offer quick crafting. Collect the lamp in your garage. Place it, then face it to switch it on.'],
  ['Second Tide','Open amber cases in different Last Vacancy locations for restoration plans. Inspect the piece, check the parts and rebuild it at Second Tide.']],
 ['pizza','Pier Pizza',['pizza'],
  ['One ticket at a time','Flip the outside sign for walk-ins. Take an order and find the letter on your ticket. Open the drawer, place a dough ball and drag out toward the ring in several directions.'],
  ['Half and half','Tap a pot and sweep across the pie. Sauce and mozzarella go on both halves. Check the left and right toppings on the ticket. Erase only removes the selected topping.'],
  ['Out of the oven','Carry the pie to Load beside board C. Collect it from Ready after 24 seconds. Fold both tabs and pull the lid all the way down. Match the box number at Pickup.']],
 ['drone','Drone deliveries',['pizza'],
  ['Pack for flight','Switch on the online terminal at Pier Pizza. Cook the order, box it and load it onto the numbered pad. Choose the pad on the Flight board.'],
  ['Land the handoff','Fly with the stick and drag to aim. Climb over roofs. Face customer lines up your view. Brake, come down to shoulder height and approach slowly.'],
  ['Back to the kitchen','Lift the goggles to leave the drone hovering while you work. Reconnect at the Flight board. Recall brings the box back with the drone.']],
 ['court','Cedar Court',['court'],
  ['Aim first','Take the ball from the rack inside the gate. Face the rim, hold Shoot and drag that thumb to adjust aim. Release in the green band. Try stopping before you gather.'],
  ['Read the bounce','On your own, tap Return during a shot for a pass after the bounce. Open Scorecard to replay your recent shots. Gold marks the first contact or the crossing at rim height.'],
  ['Play close','Hold Shield near a defender. Tap Fake quickly to keep dribbling. A longer fake sets a pivot foot. Run in for Layup or use Dunk from about 1 to 1.7 m.']],
 ['drive','Driving',['auto','pizza'],
  ['Take the wheel','Look for a loaner by Pier Pizza. Approach a car on the left to drive or on the right to ride. Mount a Finch from either side. Use Camera for the cockpit.'],
  ['Ease into a turn','Steer with the stick. Push it forward for light throttle or hold Gas. Pull back to brake. Stop, tap Rev and use Gas to reverse.'],
  ['Keep a favourite','Buy a key at Cedar Motors. Visit the garage rack at home to bring your vehicle back.']],
 ['race','Road races',['auto'],
  ['Start when ready','Stop in a vehicle and tap Race. Pick a route to set a time. To race together one driver opens the grid, the others join from their cars, then the organiser starts it.'],
  ['Find your line','Pass through each gate in order. Recover takes you back a gate. Tap Race again to withdraw. Toggle Best race ghost under Controls & sound, then Game.']],
 ['fish','Saltglass fishing',['dock','fish'],
  ['Wait for the bite','Use a rod at Saltglass Wharf. Face the water, hold Cast and release. Twitch the lure or let it settle. Wait through the nibbles and tap Lift on the bite.'],
  ['Follow the line','Angle the rod away from a run. Let line slip under heavy tension, then reel when the fish tires. Close the gap before the line goes slack.'],
  ['Bring it in','Tap Scoop when the fish is close and guide the net under it. A friend can help. Release, sell or keep the catch. Check Journal for habitats and best sizes.']],
 ['boat','The launch',['dock'],
  ['Board Puffin','Choose a seat or take the helm. Use Ahead to pick up speed and steer clear of the pier. Back slows the boat. Use Seats to move once aboard.'],
  ['Fish offshore','Stop and drop Anchor. Let the boat settle and tap Fish. Aim away from the other rods. Wind in before moving. Weigh the anchor to set off or use Return for the pier.']],
 ['tank','Aquariums',['hearth','dock'],
  ['Bring a fish home','Choose Keep after landing a catch. Buy a glass aquarium and place it with room around the cabinet. Open Kept on your tank and pick a fish that fits.'],
  ['Make space','Design shows the length limit and number of fish for each cabinet. Try different scenery, layouts and the reef light. In Swimming you can move a fish out. Visitors can watch individual fish.']],
 ['arcade','Pixel Tide',['arcade'],
  ['Find a cabinet','Walk into Pixel Tide Arcade in Old Town. Face one of the 16 cabinets to see its controls. Play for free, or watch a friend from the room or at their cabinet.'],
  ['Take home a prize','Finish a public round before stepping away. Spend tickets at the counter and collect prizes on your garage shelves. A repaired home cabinet keeps practice records. Tickets come from public play.']],
 ['foyer','Beyond the door',['home'],
  ['Enter from home','Walk through the dark door at the back of the house. In the Foyer, the red motel door is on the left and the blue cathedral door is on the right. The paneled door leads home.'],
  ['Look through first','Face the front of a door to open it. Look around, step back or walk through. You can walk behind either door without crossing.']],
 ['field','Last Vacancy',['west','tide','foundry'],
  ['At the motel','Try your gear on the range. Pick a route on the board, pack a loadout and cross the back door. Choose a field power and make doses at Tideline in town.'],
  ['Inside','Open the kit bag and tap Trace power. Follow the hint and look for gold stripes at doors. Restore power, then tap Locate for free perks this trip. Leave room to retreat, help downed friends and open amber cases for salvage.'],
  ['After a run','Open Journal, then Last Vacancy under Career. Save a route seed, collect contract pay or use Mastery to preview finishes. Borrowed guns also count.']],
 ['metro','Terminal Zero',[],
  ['Find a platform','Open the map and tap Lines. Pick a station and pin it. You can also trace power, a perk or a clue from the kit bag. Gold arrows lead to your platform, including stairs under the tracks.'],
  ['Ride the train','Wait beside a matching door until it opens, then walk in. Mind the countdown. Walk between the eight cars through the end doors. Watch for your change or stop and walk out before the doors close.'],
  ['See the city','Take the A1 stairs up from the concourse. Map your own route through the shops and side streets. To get back, follow the station signs or trace a different stop.']],
 ['bell','Bellgrave',['home'],
  ['Through the blue door','Cross from the Foyer to the cathedral. Check the Book in safety for your gear and routes. The knight’s equipment and progression stay in Bellgrave.'],
  ['Watch the windup','Lock onto a foe. Guard with the sword and time a parry just before contact, then strike back. Evade sideways to clear a heavy blow. Use Flask when you have room.'],
  ['Change weapons','Use Swap to choose your weapon. Catch incoming magic with the staff, brace with the axe or hold Draw with the bow. Drag the attacking thumb to adjust your aim.']],
 ['keys','Desktop keys',[],
  ['Around town','WASD moves. Drag to look or press O for mouse capture. E interacts. C changes view. M opens the map. Shift sprints. Space jumps. Esc opens the menu.'],
  ['Activity buttons','Use the keys marked on each button. F is primary, R secondary, Q alternate, V extra and X tool. Touch buttons also work with a mouse.']]
];

const areaTopics={home:'home',court:'court',pizza:'pizza',auto:'drive',arcade:'arcade',dock:'fish',fish:'fish',west:'shop',hearth:'shop',lamp:'craft',foundry:'craft',second:'craft',tide:'field'};
export function atPlace(p,key){
 const poi=place[key];
 return Math.abs(p.x-poi.x)<=poi.w/2+.26&&Math.abs(p.z-poi.z)<=poi.d/2+.26||
   Math.hypot(p.x-poi.enter.x,p.z-poi.enter.z)<1.9;
}
export function guideContext(g){
 const a=g.activity,id=a?.id,world=g.world.id,focus=String(g.focus?.id||'');
 if(id==='knight'||world==='bell'||world.startsWith('route:'))return 'bell';
 if(world==='foyer')return 'foyer';
 if(world==='survival'&&a?.plan?.venue==='TerminalZero')return 'metro';
 if(world==='motel'||world==='survival'||world==='practice')return 'field';
 if(id==='cedar')return 'court';
 if(id==='range')return 'shop';
 if(id==='pixel')return 'arcade';
 if(id==='ride')return a.race?.racer(a.c)?'race':'drive';
 if(id==='angler')return a.onBoat&&!a.s?'boat':'fish';
 if(id==='netting')return 'fish';
 if(a?.pier)return /^pilot/.test(id)?'drone':'pizza';
 if(id==='architect')return 'build';
 if(id==='place')return 'parcel';
 if(focus==='impossible')return 'foyer';
 if(focus==='keyRack')return 'drive';
 if(focus==='radio')return 'friends';
 if(focus==='desk')return 'build';
 if(focus.startsWith('parcel:')||focus.startsWith('store'))return 'parcel';
 if(g.focus?.edit?.kind==='tank')return 'tank';
 if(focus.startsWith('item:'))return 'parcel';
 for(const [key,topic] of Object.entries(areaTopics))if(atPlace(g.p,key))return topic;
 if(Math.abs(g.p.z)<6&&g.p.x>7&&g.p.x<13)return 'parcel';
 return 'move';
}
