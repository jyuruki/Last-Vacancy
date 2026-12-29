# Briar Bay Mobile

Mobile branch `mobile/living-in-the-bay` from the browser / WebXR repository at `0b22ba0`. Mobile only. The iPhone web app runs in standalone mode on GitHub Pages at the existing project URL. Classic and WebXR entry remain available. The supplied Node server is needed for private rooms.

## Running

Install the pinned packages with Node 22+ and npm ci. npm run dev opens the Vite development server. The original Last Vacancy lobby, collection and WebXR remain available at `?classic`. The default boot path is `src/launch.js → src/bay/main.js`. New saves use the briar-bay.mobile namespace. On localhost only, `?lab=tag` uses a separate disposable household and exposes the test controller.

## Checkpoint 1

- Integrated movement, camera, captured multi-touch, audio effects, first and third person, transactional save banks, a shared street and path graph, home, named shops, sky, Foyer previews and the first town map.
- Desktop Chrome with touch emulation exercised two simultaneous contacts and cancellation, the front door, a garage carton, placing and sitting on the reading chair, reopening the save and crossing to the Foyer and back. The original suite plus the new save checks passed 314/314 on Node 24. The local platform needs LF line endings for source and model byte validation. No native PC files or builds needed.
- Unfinished at this checkpoint. Additional worlds, activity loops, party play and controls for shops are in development. These are intermediate milestones, not a certified release.

## Checkpoint 2

- Implemented the physical mirror and dressing room, clothing purchases, home and armory shopping, parts and tuning, shooting range and a local four-player room with host-owned actions, durable payment receipts and friend visits.
- Real WebSocket tests connected four Chrome profiles, shared a door, delivered a payment twice with one credit, handled a rejoin and returned a guest home on host departure. Also exercised clothes, all twelve plates, a furniture purchase and the walking route to the pizza shop.
- Local multiplayer requires the included host process. Internet play, physical mobile hardware and VR were not tested.

## Checkpoint 3

- The motel office loads the chosen seeded native layout while you walk, displays the actual starting room on the board and opens a live departure door. Select a destination, turn to a hook or supply counter, then move through the door and step clear. Drag Fire to track, Aim to toggle, More for supplies and the knife. The top bag opens the field kit. Map shows surveyed ground. Return home from Menu.
- Added trip supply accounting, native waves and encounters, run-only perks, relic deck, powers, exotic effects, earned cash, clues, salvage, optional hunts, Chaos draft, reports, recovery, multiplayer crossing and co-op revival. Original meshes and sights stream for the active gun. The low-power fallback uses a lighter model.
- Local device emulation on desktop Chrome entered all seven maps on one fixed seed, inspected their one breaker and four perks, and observed a live first-wave opponent in every location. A scripted aim test sent Fire taps through wave one, defeated five enemies with two magazines, reloaded twice and saw a single $26 checkpoint reward. A separate local WebSocket test verified coordinated entry, identical maps, a guest shot, a 2.5 s rescue, a third player joining mid-wave and three separate payouts.
- Scope of the checks is limited. The test used generated player positions, scripted aim and setup for network damage and rewards. No physical phones tested. Deeper waves, all devices, boss third moves, more multiplayer recovery and performance regression work remain for a verification pass.

## Local previews and offline storage

- Double-click Play Briar Bay.cmd to open the current dist build at http://127.0.0.1:4188/ or use npm run preview. Browser saves follow the exact address and port. The dev preview on port 4176 uses its own browser storage. Use Menu → Backup for transfers.
- On a trusted Wi-Fi network, run Play over Wi-Fi.cmd and open one of the printed addresses on phones using the same network. This opens a private network server on port 4190 until closed. Hosting phones and guests must use the same server. No changes to Windows firewall rules or router forwarding. HTTP over a LAN is a connected preview. Installation and offline play need localhost or HTTPS.
- Vite now creates a versioned cache for the game shell and lazy media. Menu → Play offline downloads the remaining files. A temporary Chrome profile cached the full pack, switched offline, reloaded, generated a motel, and entered it with no failed requests. Cached files support partial reads for scenery.

## Checkpoint 4

- Cross the blue door. Focus selects or cycles a visible target, and a deliberate camera drag breaks focus. Hold Guard just before contact and tap Riposte. Swap → Staff, hold Catch, then tap Chain. The axe braces and counters. Drag on Draw and lift to fire the bow. Evade uses movement or backsteps from rest. Read the book when safe for equipment, skills and a journey diagram. The market strongboxes pay two choices per district, with one choice per weapon across the pair.
- Both approaches, captains, optional hunts, permanent bridge and market changes, 21 + 21 + 7 seeded rooms, guardians, seven device rituals, revives, checkpoints, abandonment, fresh runs, all 48 designs and 16 skills work in the new campaign. Host layouts and contributed rewards are stored separately from visitor progression.
- Route tests covered 480 seed layouts, two-way collision paths on a sample of each and normal-damage solo simulation of all three guardians through their phases with a bow build. Desktop Chrome touch emulation crossed the blue door, timed a parry, killed the Warden and Cantor, reloaded a single reward and walked through the unlocked arch. Another test entered three expeditions and completed the market flow with scripted positions and guardian damage. A real two-context loopback test started an expedition while the host remained in town. The guest hit the guardian with an aimed staff attack, left before a scripted kill, got one item on return and kept it exactly once across a second reconnect. These are separate tests, not a verified full real-time playthrough on phones.
- Balance decisions. The 16 skills cost one point each with a free one at the start and one per 95 knight XP. District and room finds roll from permanent IDs. Bow draws peak near one second. There is no exchange rate between knight gear and town funds.

## Checkpoint 5

- Map → Pier Pizza. Turn the sign outside, enter the staff door and face the till. Take a ticket. Board B is first. Pull out the drawer, tap a ball and tap the board. Drag out from the middle, then tap each pot and sweep up and down the correct halves. Toss and tap to catch before adding sauce. Use the camera icon to look away. Lift → Load → Ready → Box. Fold the side tabs and pull the lid toward you. Bring the number to Pickup.
- Use the separate switch on the screen across from the oven for online orders. Bring the box to its pad and tap Goggles. Left thumb flies, right thumb looks. Climb over roofs. Use the pin to face the customer. Brake nearby, descend to 1–4 m and hand over. Tap Goggles again to hover, the house to recall. Tickets also covers recipe discovery and recovery. Start a sharing pie at a free board and serve at a booth or patio.
- The code has 21 named recipes and Chef’s choice, three workstations, a three-pan conveyor, two packing slots, loose items, six slices, three aircraft, shared payments and customer numbers. Counter and online work persist. Pans take 24 seconds with 8 seconds between starts. No unattended queue once the shop empties. New starters get Pepperoni, then Odd Couple.
- Chrome touch emulation with scripted travel positions cooked a complete $16 pie and verified save and reload. Two local profiles made two overlapping orders, reversed a split, exchanged packing duties, rejected an occupied board and a wrong number, and kept $37 on each profile after a disconnect at pickup and two reconnects. A separate flight used an accelerated oven, launched, hovered during a second prep ticket, resumed at unchanged coordinates, traveled to a house, paid $23 and returned empty. A two-profile test with staged cargo verified exclusive piloting, takeover, disconnect, reconnect and recall with cargo. Phone hardware, public hosting and real network conditions remain unverified.

## Checkpoint 6

- Map → Cedar Court. Enter from High Street and pick up the ball on the right. Aim by eye. Hold Shoot, drag to adjust aim and release at the center of the green band. Tap Fake to continue dribbling or gather longer to plant. Run to the hoop for Layup, or use Dunk 1–1.7 m out on a straight approach. The camera button switches perspective. Solo Return calls for a pass after a bounce. Face a teammate to give or pass. The book shows records and touch calibration.
- Both ends share the same court dimensions, swept collisions and scoring logic. Relative hand sweeps handle blocks. Shot windows use touch timestamps with 9 ms extra for mobile. Tests cover 24–120 Hz flight, 46 seeded rebound sequences, the corner arc, power and horizontal aim, all six finishes, fakes, timing, blocks, passes and release on departure.
- Two Chrome touch viewport sizes (844×390, 667×332) opened the gate, walked in, picked up, faked twice, shot, called the ball back and ran at the basket. A 7.2 m three, floater and dunk earned seven points. A cancelled gather kept the pivot without firing. A two-profile local test handed off, passed both ways, jumped to defend, credited a guest three to the host scoreboard and the guest’s own record, and released the ball on disconnect. Automated tests used scripted positions between plays and timed the release from the meter. No claims about physical devices.

## Checkpoint 7

- Walk out of the front door and turn left toward the yellow car. Use the handle on the sidewalk side to drive or the street side to ride along. Try three Finches by Pier Pizza, two Pippins and two Breakers. The stick steers and pulling back brakes, even while Gas is held. Rev then Gas backs up. Slide loosens grip. Drag to orbit or tap Camera for the cockpit. The mirror updates at 8 Hz in cars on medium and higher graphics. Stop to step out. Recovery is also in the menu.
- Stop and tap Race. Choose either time trial or open a grid in a party. Other drivers join from their own vehicles. The organiser taps Start. Take the Narrows on the left or Kite Ridge on the right. Recover at the preceding valid gate for a two-second penalty. Race also offers withdrawal, ghost and rematch. From the harbour the two measured coastal branches total 1,412 and 1,448 m. Sprint averages 789 m and Circuit 1,636 m. Base payouts are $28 and $53. The first three in a group earn another $16, $10 and $6.
- Cedar Motors has three displays, paint, wheels and permanent keys. Use the garage rack to call one active vehicle home and the door button to drive out. A key bought while visiting waits at your own house. Calling a vehicle won't duplicate it or move an occupied car. Existing save layouts with a blocked bay can clear it and use the key rack.
- All 377 automated tests passed. Bounded steering and pedal inputs drove both branches of both courses with all three models. Chrome touch tests mounted each, switched cameras, drove out of the garage, and saved one Orchid Breaker on Wire wheels after recall and reload. A passenger rode with a guest steering and holding throttle, braking, reversing and disconnecting. Both seats cleared. A scripted browser trial verified launch lock, 46 gates, three splits, a $28 payment, ghost data, recovery, withdrawal and reload. Browser circuit runs reached 102 gates and six sectors via both routes including contact with a parked car on the town corner. Four loopback Chrome profiles using test-driver inputs finished the same Sprint in 47.07–58.23 seconds, got $44/$38/$34/$28 once each, and kept four separate ghosts off the wire. Real devices and wide-area multiplayer remain unverified.

## Checkpoint 8

- Map → Saltglass Fish Hall. Approach one of three stands on the main wharf, or try Parcel Pier, the two kelp spots or Fern Bluff. Aim and hold Cast. Release when the rings reach the target. Tap Lift when the float goes under, use the stick against runs and pulse Reel. Ease off when the line sings. Tap Net at close range. A second pair of hands nearby also sees Net fish. Visit the tackle counter to compare four rods or open the journal for water and presentation hints.
- Use the boarding steps near the life ring for Puffin. Weigh anchor and hold Ahead or push the stick. Drop anchor and let the launch settle, then fish from your seat. Stow all rods and tap Helm to move or return. A dropped pilot leaves the boat anchored and the wheel open. An empty boat can be recalled from shore. The boat stays within the playable section of the bay.
- Each landed fish carries its own identity, measurements and markings. Selling, keeping and releasing are a one-time decision stored across reloads. Glass aquariums cost $215 at Hearth & Hem. Choose Kept at a placed aquarium to stock it. Window holds five fish up to 36 cm, Reef eight up to 62 cm, Panorama twelve up to 105 cm. Upgrades charge only the difference over the highest size paid for. You can resize within that range and change lights, planting and scenery freely.
- Simulations covered rod and fish combinations, failed lifts, excessive tension, steering under Bellwater and four simultaneous casting positions. Chrome touch emulation landed and kept one catch, bought a spinner, recovered a pending landing across reload and sold it once. A staged display of all twelve species persisted, refused an incompatible resize and transferred one fish back. Two loopback profiles shared a net, released the catch into the guest's journal, cast simultaneously from the launch and recovered safely when the pilot disconnected. Real device testing is still outstanding.

## Checkpoint 9

- At the house computer choose Plan rooms. Pinch to zoom, drag to pan. Pick Wall, Door or Window and drag out a segment. Pull either end. Adjust slides the opening and lets you nudge, rotate or remove an existing segment. Place keeps the edit in your plan. Walk inside the same design and open a new door. Use Plan to return. Tap a room and Finish for paint, floor and light. Before compares the existing house. Undo and Redo work until you Review and Build.
- Extend offers three sites with half-metre width and depth changes. Additions includes the garden, four rooms and a full upper floor with stairs, a working study and guest suite. The garage door folds overhead. The house updates without replacing the town. A guest can suggest a design or a furniture move. The owner reviews it at the computer and pays or dismisses. Unpaid previews and collision failures cost nothing.
- The room survey uses a 12.5 cm grid plus fixture, swing and item bounds. All 64 upgrade combinations passed route tests. New work checks loft access, open paths from bedside spawn to essentials, street and Impossible Door, and present players. Old items displaced by changed fixtures are reboxed with their IDs and contents. When all 48 places are full, free a shelf and reopen it.
- Automated suite passed 398 tests. Chrome touch emulation built and reloaded a loft, extension and decorated room for $3,960. The lamp blocked a doorway until the opening moved. A second $141 job created a new room with a working door and a window. Other tests climbed and descended, moved a table and fern together, cancelled a box, and drove through the folding garage door. One browser process crashed during a room test. A repeat succeeded. On fixed graphics, 13 editor cycles after boot held at 33 shader programs after warm-up, 42 textures and 232–233 geometries after closing. Two local profiles tested a blocked purchase, one $33 host payment during a guest's fishing cast, disconnection, rejoining and dismissal of another proposal. Physical phone performance and remote multiplayer remain unverified.

## Checkpoint 10

- Map → Pixel Tide Arcade in Old Town. Enter the Regent. Aim at a cabinet, tap Play and pick a setting. For Claw Cove, move with your left thumb and tap Drop. Gold counts double. Hold and release in Bank Shot. Tap once per attempt in Splash Drop and Snap Lock. Use the arrow to pause in solo play or step away. The first four games are on the back wall.
- The game on the cabinet and the close-up spectator view follow the same sequence of moves. The room host replays guest controls and commits one result per round. Take your tickets to the exchange on the left. Look for prizes on your own garage shelves. Repair a cabinet at home to keep private scores with unlimited unticketed practice.
- 405 tests passed. Chrome touch emulation played all four cabinets, moved upstairs, won 28 tickets, redeemed a Cove bear, reloaded and placed it at home. A staged practice cabinet kept the score and ticket balance separate. Three local profiles saw the same 3,500 points, including a late spectator. The player earned the tickets once. Remaining cabinets are being added in groups.

## Checkpoint 11

- Try cabinets 05–08 on the Regent's right wall. In Pier Circuit, steer with the stick, brake before sharp turns, hold Drift around the bend, release for boost and use Item for nitro or a shield. Race two laps against three cars. Both courses and difficulties support personal records.
- Third Bell has four original fighters. Move with the stick. Hold Jab, press Swing for a heavy, Jump to clear a low strike, Guard just before impact to counter. Use a full Special meter for a flurry, rising kick, ranged blast or guard-breaking strike. First to two rounds.
- Little Vacancy has two arenas, six waves, a shop and the Manager. Hold Fire for the nearest visible foe, drag it for manual aim or aim directly on the playfield. Dash and Reload are separate buttons. Avoid falling neon or lure foes under it. Shop cash stays in this game.
- In Lantern Deep, hold Slash, tap Roll to dodge, use Relic at full charge. Clear the key room and walk to the key. The hoard is optional. Return, go north and beat the guardian. Choose one gift after each of the first three floors. All four floors have their own layouts and guardian fights.
- 415 automated tests passed. Simulated wins and replay checks cover both circuits, all four fighters, both motel plans and all three relics. A test found two enemies stuck trying to enter the same gap. Their revised separation lets them pass. That match then finished and 96 further motel runs ended without timing out. Chrome touch emulation tested all four cabinets including the drift release, guard, jump, special, manual aim, shop purchase, roll, relic and gift choice. Scripted inputs took the lantern through combat and gates between those touch checks. Physical phone verification remains outstanding.

## Checkpoint 12

- Take the right stairs at Pixel Tide. Along the upper back wall, Signal Range rewards centre hits. Drag on a red target, lead it, lift to fire and reload six at a time. Blue boats carry friendly crew. Three hits end your round.
- Crossfade has three original charts. Four tap lanes, two wide gold pads below, note holds and two simultaneous drag ribbons. Use Sync to set an offset with eight taps or the slider. D F J K are the taps on a keyboard. C and N are FX. Use A and S for one dial and L and the semicolon key for the other. The transport uses audio time, with timed metronome clicks and visual pulses. No cleared backing track was identified. Optional local AudioBuffers can be supplied by chart name through g.arcadeAudio. All charts are playable with effects or silently.
- Bloom Lab has seven plant tiers. Drag across, tap to rotate, swipe down or use Drop. Reserve once per pair. Three of a kind touching along edges merge. Grow a rose by the end of 32 turns. In Tug Tactics, tap a highlighted location to see your projected move, shove and incoming fire. Confirm or tap again. Wait braces the tug. Hold the beacon over six tides.
- 425 tests passed. Real-time Chrome touch emulation hit two centres and a crew boat, played 74 perfect Crossfade notes including all holds and slides at a 30 fps cap, paused mid-count and reloaded the calibration, 56 tickets and score. Plant and tug tests combined touch controls for the opening moves with automated inputs to finish. Four independent profiles in one loopback party simultaneously played cabinets 05–08 with scripted inputs. The host and players agreed on all four scores. Balances ended at 45, 50, 54 and 77 tickets with no occupied controls. No hardware latency or thermal results yet.

## Checkpoint 13

- All sixteen cabinets now have a game. Go upstairs, turn left and follow the upper gallery around the corner. In Air Mail, steer against wind, adjust height, fly through hoops and release before your parcel is over the target. Sky Stack lets you tap anywhere to drop. Three perfectly centred floors earn a safety net. In Moon Hopper, steer with your left thumb. Pulse Thrust to slow down, level out and land both feet on green.
- Brick Blitz has three walls with classic and turbo speeds. Drag anywhere to move. Tap Launch. Meet the ball near a paddle end to bank around a corner. Catch Split, Wide and Guard. Pulse fires a pair of shots when charged.
- 434 tests passed. Chrome touch emulation delivered a parcel, stacked four perfect floors, landed on Pebble with 71% fuel and returned two volleys in Brick Blitz. Scripted inputs then finished the four games with 52, 50, 56 and 46 tickets. In the local production build, a script positioned a player in front of each of the 16 cabinets and opened, started and left every one using touch. All controls stayed in bounds at 667 × 333 and 360 × 760. Leaving early released all cabinets and awarded no tickets.
- Next pass covers Last Vacancy, Bellgrave, mixed-world co-op and sustained performance. Local checks still use desktop Chrome and disposable saves.

## Checkpoint 14

- At the motel or West End range tap Proving Hall, choose a boss and opening move, then Start drill. Choose Enraged to start at half health. Tap Jump to cross Turntable bars. Move out of the bright lanes. Fire into yellow brackets to interrupt. Green brackets give double weak-point damage for 2.5 seconds. Tap Menu to pause, retry, change bosses or return. Practice uses borrowed consumables and keeps campaign earnings separate.
- All eight bosses have three moves in Briar Bay. New moves include the Cantor's Hush, the Conductor's Interchange and the Night Auditor's keys that target multiple teammates. Enraged casts are faster. Incoming damage checks each person separately, including carrier pools. Co-op guests rebuild warning lines from the host's locked aim points. The original WebXR and classic two-part drills are still separate.
- 440 automated tests passed. Checks include all 24 movements with the original rigs at two speeds, a late guest rendering each warning, cover, jumping, marks, pulls and exposure. A local WebSocket test staged the Cantor. Two players each took 30 damage, both used touch Fire with scripted aim to interrupt Hush and both received a trophy and one core after scripted lethal damage. In the production build a Chrome test on a disposable profile retried Interchange, jumped in Turntable, and won a drill with 15 touch-fired weak hits with scripted aim. The wallet, gear, mastery, trophies and prepared route were preserved. These were tests on a desktop, with no handset, public internet or headset measurements.

## Checkpoint 15

- After ten completed Classic waves in Terminal Zero, use the motel board → Mode → Chaos. Three equal-rarity choices, one same-tier redraw if possible, 16 powers, rank previews, evolution goals, cursed trades, eight automatic fusions and a short recipe book. The opening hand is Rare. Open the top bag → Chaos cards to check a build later. Deep Freeze adds ice to Familiar + Live Wire. The crew waits on each choice and short boss fights cannot be skipped with a single normal blast.
- Last Vacancy now sends a separate frame per guest when in combat, with other players' vitality and revive progress. Nearby avatars fade across the player's exact sight line. A downed crew member needs a clear line and 2.5 s together within 2 m.
- Chrome phone viewports tested a staged Chaos unlock, saved seed, solo redraw, cancelling a retreat, deal waits and two profiles selecting three hands across two staged clears. The icy star appeared and both got $25 with Chaos 2 and Classic 0. Separate three-profile loopback with scripted damage and cash verified the aim fade, rescue timer and late join. Three correct final balances. Node 452/452 and the local production build passed. Active connection recovery and destination interaction checks follow.

## Checkpoint 16

- Each guest and host can step back before the coordinated start. Committed rewards, ammo use and unlocks count each member's completed waves. A lost guest connection offers Rejoin or End trip. A short app suspension restores the guest close to the crew. Quitting after commitment settles once and reserves the current run ID. Rejoining after a full page kill instead recovers the last saved clear and waits for the next trip.
- Trip reports use the same identity-bound receipt for the live result, a recovered checkpoint and a host retry. The host holds undelivered reports in local storage. Only selected equipment and quantities that fit are transmitted at boarding. The local room trusts the host and household, with inventory and interaction bounds. It has no account service.
- 457/457 tests and production build passed. Chrome loopback verified a simulated suspension, forced guest socket loss, rejoining a locked room with the same ammo and cash, a second guest ending early, missing acknowledgements then reload, and a deliberately lost final report. The latter guest reconnected with $33 pending, picked up the authoritative $49 and a core, and had $144 after another reload. Two runs in one room tested uncommitted returns, a staged team defeat, a skippable return, a fresh shared seed and a guest leaving combat before the host.


## Checkpoint 17

- In Last Vacancy tap Map to inspect explored areas. Pinch, drag, touch a symbol, change level, tap Fit or return to Me. Floors use real heights, the mountains share one chart and travelling between stops won't uncover a tunnel. The map pauses solo combat.
- Use the handset on the motel wall to distract the horde after opening a second wing, the ferry wheel to shove enemies and the shutter controls to close and reopen shops. A teammate or enemy entering a moving shutter trips its safety sensor. Mirror links and the brass anchor now follow the host.
- 465 tests and production build passed. Chrome phone viewports with scripted walking positions verified all seven maps' power and perk stations, salvaging a case, timed lure, actual walker diversion, washdown displacement and shutter obstruction. The chart was tested at 708 × 336 and 377 × 751 with staging of visited areas in the lodge, reserve and metro. Four native integration tests cover the devices and two independent instrumented maps. Next up are travel and combat checks across profiles.

## Checkpoint 18

- In Timberline try seed 6789124 for six two-way rescue lines. Tap Ride by a handle, drag to look and check the survey mid-ride. The Inbetween has numbered mirror faces that display their live links. Walk through brass arches. A route in progress retains its exit through a third-wave shuffle.
- In Vertigo look for Sky Court. The added balcony loops have guarded edges, fire stairs, working shutter exits, their own enemy approaches and a single aligned lift shaft. Restore power. Tap Call or Board, then choose a floor. Teammates can tap Join while the doors are open. The car can carry all four. The older classic/VR facades are preserved separately.
- 471/471 tests and production build passed. Node exercised four people boarding and leaving, plus 128 seeded tower layouts in a separate route test with dense stair-lip probes. Local Chrome WebSocket sessions with staged positions and actual touch tested the 143 m line both ways, a guest mirror trip during a scripted bell, a 90° walking fold, a shared Floor 1–5 ride, suspension mid-ride and return. No movement corrections on those trips. One intentional impossible jump corrected once. A walker followed over the cable in a shortened ride. Another walked up the new stairs after an actual joystick climb. Next focus is Terminal Zero transit, combat and Bellgrave.

## Checkpoint 19

- Terminal Zero keeps its original station and city geometry, rolling stock, doors, crossovers, stairs and timetable. Map → Lines now lists live arrivals and transfers. Pin an exit stop for directions and a chime. This diagram does not reveal unexplored floors. Walk on and off using the stick.
- The host accepts legal coach-relative steps and carries guests on the shared timetable. A rejoining rider can return to a friend's carriage. The gangways see everyone. New coach rails, platform signs and current-car displays are instanced. Underground views skip the skyline and other rail levels while retaining the bridge scenery and A1 approaches.
- 478/478 tests and build passed. With invulnerability, a staged starting position and waves held, two Chrome profiles rode Asahibashi to Sakuragawa on seed 6789123 using touch input. They entered opposite ends. The guest traversed all 8 coaches and 7 doors, suspended and rejoined aboard, and exited onto the same platform without any walking corrections. The timetable and trip alert were checked at 667 × 328, 814 × 375 and 377 × 754 with staged stations. In comparable Chrome samples the tunnel view dropped from 741,397 to 64,419 triangles (461 to 23 calls), and the elevated crossing from 878,653 to 489,825 (325 to 196). Actual mobile heat, memory and fps remain unmeasured.

## Checkpoint 20

- Fixed free boss drills after the transit work and replayed them through a win and return. A dedicated regression test now covers a practice room with no travel service.
- Mobile Terminal Zero now packs city paint and sorts architecture by area and scale in the generator worker. The phone draws visible groups and shares painted shop lettering. Shop interiors stream on approach. A train on a bridge needs just facades and the skyline. Collision, the surveyed map and the timetable remain resident. The original rendering path is retained for classic/VR.
- 483/483 tests and build passed. At the same seven staged street and store views on 6789123, Chrome at 822 × 375 CSS pixels and DPR 1.3 went from 308–1,067 draw calls and 0.90–1.56 million triangles to 46–122 calls and 0.19–0.41 million triangles. The Neko Max rear entrance used 185 active textures instead of 1,151 in that run. These are desktop measurements. Signs remain sharp nearby. Distant displays and interiors can pop in. Before the surface optimization, a scripted continuous route made both trains, reached A1 and explored three floors of the store, exiting on the far side. The next check repeats that whole trip.

## Checkpoint 21

- Replayed the entire city route on the optimized geometry. The 292-second scripted journey completed both transfers, the street approach, three shop floors and the second exit without a missed stream.
- Both practice spaces and trips now share the same articulated weapon grip and counters. Reworked magazines, slides, bolt and pump movement, break actions, loader, sight alignment, inspection, knife, bandaging and timed throw. Reload interruption checks the magazine insertion event. Sprinting during a reload, close-range aiming, piercing, burst timing and burn attribution have regression coverage. Co-op sends gestures and visible projectiles separately from private magazine counts, equipment and balances.
- 494/494 tests and build passed. Chrome touch simulation covered move + drag fire, interrupted reload on both sides of insertion, first aid, knife, throw, zoom, rotation and returning home. 24 guns rendered at both detail levels. Over 72 switches, textures and programs stayed at 196 and 45, geometry went from 370 to 371. Two profiles saw each other's gestures, grenade in flight and deployed barrier. Added a sight-line test across 81 pitch and stance combinations after finding knee and sleeve obstructions. A cold first draw sometimes consumed most of a 625 ms walk into the starting room. A second press worked, and a scripted wave paid $26 once across two reloads. Addressing the cold start separately.

## Checkpoint 22

- The office now stages its actual equipment, scenery, resident, sleeves and selected firearm. It prepares the clipped doorway and full room with the correct colour processing and uploads visible images in batches under a pixel cap. Switching maps can safely overlap compilation. Previewing or cancelling doesn't create a trip.
- 496/496 tests and build passed. On 7 fresh Chrome profiles at 915 × 412, one seeded layout per venue, touch crossing from a staged office position went through on every attempt. The largest individual draw while opening the door fell from 234–508 ms to 21–40 ms across those samples. During a 1.12 s forward drag, the largest draw fell from 195–532 ms to 11–87 ms. Includes cold browser shader work. This trades a little longer loading in the office for smoother walking. Doesn't remove every hitch. The city still has a main-thread construction pause. Browser simulation only.
- Repeated the original short-walk solo wave and payment test, private Proving Hall and three-profile revive / late arrival / individual returns on the production build. Ten overlapping plan changes and six further reloads of a fixed room kept the final room's program, texture and geometry counts stable and the correct cast loaded. Next, reduce sustained costs in the larger interiors.

## Checkpoint 23

- Five large interiors now draw their visible wall and prop instances together by surface. Distant tiny fittings use a shorter draw range. Scenery can still swap its placeholder when it arrives. Equipment retains its moving groups, gates keep the same collider timing and permanent signs share paint sheets. Replaced the old baked points prices on both sides of the gates and the powered perk displays. No campaign stock or difficulty changes.
- 502/502 tests and build passed. In 28 staged Chrome views of the seven locations, the busiest Palm Court view fell from 657 calls / 678,903 triangles to 196 / 241,215. One motel view fell from 246 to 40 calls. These are draw counts at a fixed location, not phone frame rates. Checked touch lure, valve push, shutter safety, locked and unblocked doorway, cast recovery, co-op gestures and free drill. With a fixed seed and scripted placement, a longer Chrome station sequence crashed once after five maps. A fresh profiled run reached all seven, opened the gates, chart, power and perks and returned home, with 269 geometries and 120 textures after leaving the city. Investigating memory further. The previous uncompressed wooded Timberline example peaked at 185 MB in array backing stores alone.

## Checkpoint 24

- Restored the venue sky panoramas with the short camera range. The Timberline worker packs paint, normals, decorative branches and the ordered triangle grid. Only visible cells are drawn. Distant displays use simpler trees, continuous snow edges and a lighter backdrop. The player and pursuers keep the full original floors, slopes and trunk collision. Rescue boards sit clear of their posts.
- 508/508 tests and production build passed. Compared collision bounds and all triangle lists on three seeds. Compared the ridge test on and off across 126 desktop Chrome viewpoints. No pixel exceeded a summed RGB difference of five. Four views at snowy Lookout Spur fell from 534–634k submitted triangles to 45–180k. WebGL browser measurements don't predict a particular phone's frame rate.
- Repeated the seven-map facility tour with a second Aspen Hollow stay. All power, perks, gates and returns passed. With forced garbage collection after each step the wooded entry used 102–103 MB in array backing stores versus 158 MB previously, returning to 46 MB after each trip. Terminal Zero used 141 MB on entry, still heavy. Also tested a guest riding to Aspen Hollow and back, and a pursuing walker boarding the line. Next, address entrance repetition, chasing around props, and fair recovery from blocked routes.

## Checkpoint 25

- Entrances rotate across nearby cover and check the entire living crew. Exposed entrances have an amber ring, sparks and an audible warning. Host and guest share the rise and strike. Residents now climb the generator stairs, take short alternate routes and retain damage when relocating out of view. The fallback graph explores the area it needs on demand.
- 518/518 automated tests passed and the production build succeeded. Chrome touch tests passed for two-player warning, dodge and hit, solo wave and payment across refreshes, the free duel drill and three-profile late join and settlement. Scripted access checks remove an enemy once it reaches an attack windup. Run `node scripts/bay-pursuit.mjs --all` or add `--half` for 30 Hz. At 30 Hz all 126 passed. At 60 Hz 125/126 passed. Investigate Terminal Zero seed 6789125, wave 7, all gates open and a moving target in Uji Tea / Midori Mart. Three pursuers stalled.
- Pausing gameplay work for the iPhone release. Resume with that metro route, then limb impact, optional beacon balance and the remaining progression and multiplayer review. The mobile stylesheet and native gesture cancellation protect held controls while leaving text fields editable. Verify on physical iOS hardware.

## Checkpoint 26

- Resumed from local b6f48a8. The preceding Home Screen release remains on GitHub Pages at 3c19adb. Changes from here are local to the mobile project.
- Joined matching metro floor edges on level eight-centimetre links. All 126 pursuit scenarios passed at both 60 and 30 Hz, 2,790 attack approaches per rate. Seed 6789125 reached 26/26 at 60 Hz without relocation. Checked 825 points along the affected five links.
- Arm hits interrupt a swing once per arm and weaken the next strikes. Hit one leg repeatedly to slow an enemy and send it to the ground. Its lowered head and limbs keep their moving hit regions. Beacon targets take critical damage without the ordinary resident's head trauma shortcut. Both crew members now see the same uniform.
- 524 automated tests and production build passed. Tested falling head contacts for two bodies per venue. Chrome with two profiles, scripted aim and guest touch fire verified an arm stagger, limp, crawl, pursuit, reduced hit and guest headshot credit. Captures include drag-crawl and drag-reach. Next up are the optional beacon pursuit and permanent rewards.

## Checkpoint 27

- Red beacon hunters chase around corners and retreat when abandoned. Stored health and limb state survive a return and later waves. They have red rings and a health and reward preview. Their defeat is optional. Guest touch fire, retreat, return and a staged kill paid both eligible players in two browser runs. Also checked the exact 18.5 m boundary.
- Open Field kit → Field signals to read or track the dispatch, pair the radios and locate a test case or seal. Only surveyed locations appear on the chart. Match three plugs by drag or tap. The crew shares connections. Each member can borrow once. Native exchanges are converted and missing panels get low kits in seeded walkable locations, including three Timberline radios. No purchases during play. An interrupted drag resets and adaptive resolution keeps a held plug.
- Chrome touch emulation at 667 × 320 and after rotation covered cancellation, wrong and right sockets, loan, Glass Heart and the three radio types. Two profiles connected leads concurrently, took separate loans and could not duplicate ammunition. With staged movement, power and relay kills, completed the frequency, dead circuit and charged relay sequences and verified the repeat payout guard. The final case choice also depends on venue. A sporadic WebAssembly runtime fault gets one clean retry with the same options. 533 automated tests and production build passed. Next, restore the missing link from an amber find to a Second Tide plan, then tackle career progression.

## Checkpoint 28

- A first amber case now brings back that site's unique plan for the finder and each eligible teammate. See Field kit, the return report and Journal. At Second Tide → Plans preview the object with daylight, evening or home lighting. Make it with the listed parts and $12. Retrieve it from the garage. Lights switch, the Blackwater lens turns, the clock follows the town and the Atrium mobile swings.
- Fixed wall art being rejected at the edge of the inset floor. Face the wall, drag the item vertically or sideways and tap Unpack here. Cancellation restores the previous preview. No charge for a full garage.
- 536 automated tests and the production build passed. In Chrome touch emulation, staged the walk to two real Sundown cases and one wave clearance, opened both, exited, reloaded, remade the sign, reloaded, retrieved, cancelled a drag, raised it, mounted it, reloaded and toggled it twice. Previewed all seven and checked clock hands. Furniture and three-profile trip regressions passed. Captures include amber-wall, amber-make and heirloom-fold. Next, career records and mastery.

## Checkpoint 29

- Journal → Career → Last Vacancy shows each route and mode, discoveries and 16 achievements. Last trip → Details lets you keep an older seed. Contracts have concrete requirements and one-time pay. New records count hands-on rescues, cases, hunt and transmission credit, clears, kills, hits, earnings and bests. Historic totals are preserved. No per-venue history is fabricated.
- Mastery includes the knife and returned loans. Four optional finishes at 8, 20, 40 and 100 kills per weapon plus five from achievements, all drawn from the original mobile textures. Preview locked finishes, fit on owned gear, drag to turn. No impact on combat. Lightweight weapons and other players use matching colours.
- 540 tests and production build passed. Staged a trip report in a disposable profile, navigated all archive tabs, saved a seed, paid one contract and equipped two finishes. Checked them across reload and on the motel range. Two real loopback clients confirmed the appearance of the pistol and knife, with unchanged tuning and ammunition. Captures include career-stripe, career-knife, career-range, finish-check and finish-pair. Next, host-owned physical boss trophies.

## Checkpoint 30

- Added eight physical trophies, earned through guardian victories. Spin each model to read attack notes. The host chooses which to light. Guest visits show the host’s collection and respect display ownership.
- Choose one of four trim colours by the planning board. At player level three the host opens Quarantine for the room. Step through the side door behind the board, take one of four firing stations and shoot red targets for 36 seconds. Spare the green crosses. Ammunition is free. Each player keeps their own bests. The host checks the moving target face and contact timing. Booths release before results appear.
- 548 tests and production build passed. Chrome touch emulation covered the locked and open door, all eight trophy inspections, trim, entering on foot, scoped and normal shooting with scripted aim, penalty, reload, saving and four simultaneous clients with a disconnect and return. Final party rerun scored 560 total with one round each. Motel, three-client survival and solo trip regressions passed. Captures include trophy-featured, trophy-visit, q-entry, q-gallery, q-crew, q-ranking. Next, verify Bellgrave route interactions and fighting around cover.

## Checkpoint 31

- Bellgrave enemies commit to the shorter clear path around a pillar or device. A rotating lock keeps the same order as the view changes. Tap Focus, Next and Unlock or drag to break focus. Shielded singers take priority over the protected Bellkeeper.
- Tidevault has flowing spillways and safe wheel grates. Iron Abbey has furnaces and casting plate cooldown rings. The Belfry has clockwork, pendulums, a visible shelter and direction markers. Kept all saved layout identities. The camera avoids large enemies and the new relief on sealed walls.
- node scripts/bay-catacombs.mjs --all and --all --half tested 24 layouts, 392 rooms, 844 directional crossings and 418 device positions at each rate. 2,463/2,463 enemy approaches to stationary probes made contact at 60 and 30 Hz, previously 31 failures at 60. 553 tests and production build passed. Chrome checked the watch, market, all three trips with staged guardian deaths and the guest disconnect. Separate staged encounters used touch to drain a flood, took damage off a guardian with a plate, reflected the peal for 237 and cycled two singers and the boss, then broke a lock with a swipe. Captures include hall-quay, hall-flood, hall-ward, hall-spire, hall-choir and hall-shelter. Next, hand contact and full ritual runs.

## Checkpoint 32

- Knights close the gap with a collision-checked step, grip wheel handles, turn mirrors, pull ropes, strike an anvil with a visible mallet and pour from a single ladle. Carrier suspension releases that tool and cancels unfinished work. Passing players cannot divert a soul. A new guide can take over. The host rejects overlapping turns and blocked use, and sends only the live battle in each recipient’s area.
- 558 tests and production build passed. Two local Chrome clients completed all seven rituals with staged positions and kills. Guest touch strikes, stick across grates, pouring, clearing the hammer on a dodge, six turns, prism, stick escort and reading chime bars. Repeated with a suspended carrier, resumption and fresh pickup. Guest earned 329 knight XP, kept no host routes and had no storage errors. The three guardian tools and absent-at-victory payout regressions passed. Captures include forge-tool, forge-carry, forge-pour, forge-release, quay-wheel1, quay-beams and choir-pull0. Next, optional lighted path from the book.

## Checkpoint 33

- Optional route guidance. In a safe place open Book → Journey, tap the current dungeon and choose Guide to guardian. Or tap any room and Light path. Golden lanterns mark one doorway and its approach. A seal diverts the route to the right mechanism or fight, then the path advances automatically. The setting is private, persists for the same route ID and switches off at the destination. In short landscape views the chart runs north to the right. Room descriptions scroll independently.
- All 563 tests and production build passed. Also simulated progression through 1,500 graphs and 14,576 open edges. Browser checked 667 × 320, 375 × 812, 812 × 375 and 896 × 414. All map targets remained on the chart with measured tap dimensions at least 44 CSS pixels. Selected a guardian, reloaded and cancelled, then used the stick across an indicated bridge to a reliquary and checked the marker cleared. Stable rerun of knight, watch, tour, all rituals, guardian tools and multiplayer passed. Captures include guide-chart-small, map-test-812, gallery-lanterns and bridge-light. Next, full campaign simulation from blank profiles.

## Checkpoint 34

- Added scripts/bay-campaign.mjs for real collision and combat, both captains, all three expeditions, combat-only drops, shopping, resuming saved progress, and recovering after a fall. All 96 full scripted solo runs passed over four weapon styles, both first-dungeon choices and 30/60 Hz. The fallen staff run resumed at ward-7A with 19 rooms and 588 XP intact and finished all 49 rooms. This is a repeatable simulation, not a performance or human difficulty measurement.
- Fixed a ranged pursuit stall at an alcove and checked all 3,965 pursuit probes at both rates. Shots preserve their released stats and runes across mid-flight loadout changes. Reprisal is consumed by successful hits including staff shocks. Production build and 565 tests passed.

## Checkpoint 35

- New reservation accounting covers both paid and pending parcels, partial boxes of ammo, field kits, prizes, crafting, reboxing and automatic garage recovery. A parcel debits once and stows once. Focus combines unmet requirements and cost. Finds and Plate Sprint use the shared town clock. A stale offer cannot spend cash or parts after midnight.
- 572 tests passed, including all five calibers, capped shelves, an exact 12-item mixed checkout, canceled transactions and a two-shop recipe across reloads. The production mobile layout passed touch checkout, leaving a shop unpaid, undo, cycling the bag, stowing in reverse order, reloading and making the Beacon lamp with four seeded scrap and two quartz.

## Checkpoint 36

- West End has eight color-coded field packages with a shared physical simulation. Touch Nudge or brush them while running. Cartons hit nearby stock, fall, bounce, slow on the floor and reset after about ten seconds. Focus follows each package. Receipts and bag contents remain personal.
- Added 30 and 60 Hz contact tests, late frame and reset checks, and a 300-run chain reaction test. Production passed 577 tests. Two emulated phones shared a shelf, a visitor nudged and inspected a fallen carton, privately bagged heavy ammunition, waited for a shared reset, and knocked the carton off again with a stick sprint.

## Checkpoint 37

- The owner and visitors now see the same parcel scale, hand grip, dip and walking movement. Aim a true-size line preview, tap Carton for a packed footprint or Unpack for the contents, and confirm with Interact. Packed items can sit in a room, survive reloads, be picked back up, returned to a shelf or unpacked. Cancel restores the original. Homeowners retain control.
- Test coverage includes every product across reload and house refit, both palms at 300 movement/view combinations, seal and variant preservation, and no empty-carton purchases. 581 tests and production build passed. Verified two-browser pickup, permissions, hiding the old copy, cancellation, persisted rotation, unpacking and reboxing with the same ID. Rechecked table, surface item and drag controls.

## Checkpoint 38

- All 21 garments and accessories now have independent physical targets in West End. The wearer, display and public appearance share details including sleeve length, cargo pockets, the watch, hood, boots and jacket cut. The fitting room shows shoe and wrist closeups, a coat toggle for tops, Before and After, and three lighting modes. My home samples the saved living-area finishes and light. Changing garment category cancels any unpaid preview.
- 584 tests passed. Two emulated 667 × 320 devices verified every display, previews and cancellations, three exact-price purchases, no closet data in the visitor look, a saved outfit after a reload and restoring clothes independently from the face preset. Checked the fitting room and Plate Sprint on a wider phone layout too.

## Checkpoint 39

- Connected both coastal shoulders using the road renderer's cross-sections, removed height jumps at the forks and sampled the exact deck triangles for walking. Connected marked crossings, kept sight stops on public paths, rerouted four obstructed paths and gave the loaner bikes a wider berth.
- Corrected reversed brass arrows, aligned them with grades and bank angles, and merged them into one draw call. Interior routes use actual exits. The graph now handles altitude in closest-point and route calculations.
- 589 tests passed, including every pair of the 29 destinations, more than 30,000 path samples and all vehicle/course probes. Real town collision scans in starter and expanded homes found no static or unattended-vehicle collisions, height gaps or submerged sections across all 998 edges. Moving cars were excluded from this geometry scan.

## Checkpoint 40

- The saved town clock advances for a guest still in town when the host visits another world. Group trips, an empty town, closed rooms and inactive guests pause the clock. Local cars anticipate a crossing runner without braking indefinitely for people on the pavement.
- 16 named neighbors follow public routes, step aside, turn and greet players. Their positions now come from the host. Peers receive compact nearby poses without private route selections. Character rigs are built only on approach.
- 594 tests passed. The scripted production sprint and four-driver split completed on the prior route build. Two-browser street checks with this change passed through a host visit to the Foyer and both leaving town. Tested all seven traffic loops with residents and players and reran the three-seat and shared-vehicle checks.

## Checkpoint 41

The town map now renders a tilted, rotatable scale model on the existing WebGL surface. The road ribbons, cliff layers, trees, plots, approaches, building palette and home additions come from the world. The house reveals its exterior only. Landmarks include the tower, bandstand, court, marquee, awnings, arcade, sign roofs, pizza emblem, boats, coast forks and suspension spans. The geometry uses one indexed batch (63,326 vertices, 36,588 triangles for the starting home). A second optional depth-tested point batch shows route dots hidden by roofs, trees and elevated spans. The model is reused and released with its town.

Map gestures preserve the elevation under the fingers. Double taps solve the actual banked deck intersections, select buildings or pick the nearest 3D path. Name tags prioritize the selected landmark, separate the party and avoid controls. Players can switch to straight overhead, fit the route, reset, clear a pin or follow a named door. A resolution adjustment no longer interrupts the gap between taps. The opening angle and overhead switch are mobile choices.

600 automated checks passed. Local production Chrome phone checks included a two-finger turn and zoom, a long hold, forced adaptive resizes mid-gesture, a high-road pin above 25 m, both layouts, 667 × 320, auto-arrival, four repeated opens with stable resources (295 geometries and 84 textures in the warmed test), and the four-profile room. No physical phone or live release in this checkpoint.

## Checkpoint 42

Expanded the unheated Ready rack from six positions to ten. This accommodates all four waiting counter customers, three drone orders and two sharing orders, even if all finish before packing. Labelled slots, fixed shelves, separate pan and carton clearances, a decelerating belt and a moving fork carry each tray through a real opening into its slot. Restore reconciles duplicate or missing slot indices on old jobs. The list stays live as other cooks take orders. The timer strip groups completed pies when busy and keeps individual bake times visible.

602 automated checks passed. New runs prepared all nine tickets and sampled a triple load through the entire transfer cycle. A phone browser fixture selected #108 from a full shelf with a concurrent removal. The solo touch order paid $16 and survived reload. One Chrome development tab crashed during the two-cook run. The production retest cooked the two pies together, swapped jobs and finished #102 first with both profiles retaining $132 and two receipts after a reconnect.

## Checkpoint 43

Separated the pickup spot from all four waiting places and split the entrance into two walkable lanes. Walk-ins use direct paths in open space, then search a small reusable floor grid only when another person or booth interferes. Visitors wait for the real door, move around players, leave in service order and resume a spot if it clears.

At 30 and 60 simulation steps per second, four layouts each filled the room with seven guests, closed the sign and handed over 103, 101, 104 and 102 in order. Every guest left. Sampled separation between bodies stayed above 57 cm. A real Chrome town with staged cooked orders and accelerated arrivals registered zero intersections with booth, wall or door solids and a real touch pickup for 103. Try opening the sign from outside, waiting at Order and accepting several tickets. Collect a later boxed order first and match the number at Pickup.

## Checkpoint 44

Preparation and packing now show articulated hands with the player's complexion, sleeves and wristwear. Tap any dough ball in the open drawer, drag from a pot straight to the pizza, press the dough, toss and catch, move both tabs, pull down the lid or cancel a partial fold. A picked-up ladle leaves its real pot. The secondary look camera no longer crosses the avatar's hands through the view. Friends see the tool in the grip and the pie leave the bench.

The guest predicts selection immediately and keeps the locally drawn layer until a corresponding or newer kitchen revision arrives. 610 automated checks passed. Phone-sized Chrome checked a continuous swipe, a single swipe moving the lid with both animated hands, lifting the left ball and looking away. In a separate two-profile room a scripted 330 ms outgoing delay on each guest kitchen action left all three swept layers identical on the host and guest. That lab delay does not establish internet performance.

## Checkpoint 45

Each of the six cut pieces retains the toppings on its half, even on reversed recipes. Cook a sharing order, put it on a booth or patio table, take a seat, look down and tap Slice. The diner reaches, lifts the correct piece, takes two bites with sound and returns their hand. The bite and sound are visual feedback for a slice the host has already assigned. The table keeps the regular meal and recipe rewards and never generates cash.

Three new tests cover the halves, six distinct takes, a rejected seventh, booth orientation, reach, two bite cues and prop release. Two real Chrome room profiles sat opposite one another at a seeded cooked meal, tapped simultaneously twice and contested the final piece. Both kept one meal, Odd Couple and exactly $95. The normal house seat and reload test passed as well. The production tests at checkpoint 44 included the solo cook, actual two-cook exchange, delayed guest swipes, dining room sweep, solo delivery and shared drone recovery.

## Checkpoint 46

Each flight is bound to its order, pad and pilot turn. Late sticks, a stale panel button, an old handover and a duplicate launch cannot affect the next turn. Guest controls travel on the pose stream with immediate button edges. Pilots predict forward using unacknowledged inputs. Lifting the goggles releases the camera and the touches immediately. Leaving town, sleeping, silent links and reloading release the craft, even if the pilot was the last person in town. Automatic returns and accepted handovers continue without a spectator.

A scripted route from all three pads to each of 19 porches at 30 and 60 Hz completed 114/114 flights, including a hover, handover and empty return, against both the pure simulation and live town colliders. The solo touch flight and two-player handoff, disconnect, rejoin and loaded recall passed. Adding 160 ms delay each way produced zero reversals during the boosted run, no pending stick replies and zero position error after braking. The body view came back before the reply. Simulated page hiding released the guest's claim for the host. These are browser checks on this PC.

## Checkpoint 47

Rotor clearance now covers the town's pitched roofs and extensions, lighthouse lantern, awnings, tree crowns, clock tower, pavilion and recipient. Bounds stop only the obstructed direction. The return controller first finds a clear column out from under cover. The camera checks the same structures, offsets to reveal the recipient on approach, and the box reaches both hands before the customer turns to go inside.

Try the online switch across from the oven, take a ticket, cook, box and load the marked pad. Goggles starts or pauses. Left thumb flies, right looks. Tap the pin to face the address, brake, descend and tap Hand over. The 114 routes and 43 additional loaded recalls under cover passed in both simulation and the live town after retrying a Chrome startup crash. Real touch events delivered a $23 pepperoni pizza at 37 Plover Lane with one receipt. Two-player takeover and delayed input passed again. Images in ../captures/cargo-ready.png and cargo-give.png.

## Checkpoint 48

Cedar Court now consumes the last drag sample before releasing a shot. Even an entire local hold processed between frames keeps its event duration. Remote holds remain bounded by the host clock. Early arc depth now accounts for the effect of spin at the front rim. The existing shorter long-range windows, aim, motion, pressure and physical rebounds still apply.

Stand at the north gate, take the ball, face a basket, hold Shoot and drag the same thumb to adjust. Release in green. A browser replay with the final correction only on pointer-up made a three and left no extra turn. Both hands and both baskets passed clean and wide launches at nine distances and both timing settings. The headless crossing, finish, pressure, fake and possession tests passed.

## Checkpoint 49

The dribble now has real floor contact across idle pauses, running and hand switches. Both wrists prepare for a crossover. Shield lowers the ball and takes it to the safer side on the bounce. Finishes rise from the actual ball position and the keeper can look down without fighting the camera. The meter sits lower in the first-person shot. In the development preview, face the court from the Pier Pizza patio and pick up the ball near the north gate. Hold Shield near a friend and try a running layup.

Dribble, gather and bounce tests at 30, 60 and 120 Hz passed. Phone-size browser checks covered a cancelled two-hand gather, committed pivot, fake, three, running floater, dunk, record after reload and final-frame drag. Two connected players passed and handed off the ball. The guest's three updated the shared scoreboard and only their personal record. Images in ../captures/cedar-eyes.png, cedar-set.png and cedar-dunk.png.

## Checkpoint 50

Face another player with the ball. Give at close range puts the single ball between the two sets of hands. Pass from further away draws it to the chest, extends both arms, then leads a moving receiver. Catching and taking a ball from the rack use its current location. Remote hand and held-ball presentation now use the same smoothed player pose.

Browser checks passed for the two-player exchange, guest three, release on disconnect and solo court. The headless regression also verified both sets of hands at contact, no duplicate pass and cancellation when a receiver leaves during the push.

## Checkpoint 51

In a room, face a nearby dribbler and tap Reach. The defender's moving hand can knock the ball loose on contact. Either player can chase it. Hold Shield to turn a bounce away. A player's torso obstructs the reach, and moving directly into someone slows you down while preserving sideways movement. These are optional live defensive actions without team selection.

A host and a guest used real touch controls with staged positioning and dribble timing. Shield defended one attempt. The open ball came loose on the next attempt, and the visitor collected it while it rolled. Pass, disconnect, shooting and pivot checks passed. A separate sweep covered 33 phases, two protection states, three directions and 30, 60 and 120 Hz with matching outcomes. Images in ../captures/reach-shield.png and reach-touch.png.

## Checkpoint 52

Block as a loose ball descends. A catch at the top of the jump now brings the ball to the chest and keeps the body airborne through the descent. The player must land before gathering again. A ball crossing the net is left alone until it clears.

At 30, 60 and 120 Hz the headless test followed fingertip contact, a two-handed catch, landing and a single rebound event. In a separate simulation, 1,568 stationary solo calls after makes and misses from both ends (including behind the basket) all returned to the shooter.

## Checkpoint 53

A guest sees a jump, reach, layup, dunk or released shot immediately. Only the host can resolve the play or pay the resulting record. The guest eases out the lead using the host ball's observed velocity. A strict test exposed a small position reversal at a changeover. Waiting until the host reaches the same point fixed it.

In two browser profiles with an extra 136 ms delay each way, the guest's shot and dunk started before the response. Both scored, the host retained their own record, and neither motion stepped backward in the trace. All 17 court tests, the normal shared-room court walkthrough and live defensive play passed. See ../captures/cedar-delay-dunk.png and cedar-delay-shot.png.

## Checkpoint 54

The three chassis now share steering and shell geometry with the rider. Actual door hinges, outside latches and interior pulls drive hand paths with a knee bend and step back. Boarding uses a side view, then blends to chase. Cockpit eyes and seat anchors follow road bank, slope, suspension and cornering lean. The right hand goes to the shifter during changes. The Finch grips turn with the bar and its outside leg clears the saddle. Dismounting from cockpit restores the full head.

25 vehicle tests passed including world-space checks on the rendered models across the steering range, both seats, door travel, arm lengths, gear and all twelve routes. Chrome touch drove all three vehicles and two browsers shared a ride, braked, reversed, disconnected and rejoined. Garage ownership and recall passed before the last pose refinements. Device feel still needs a physical phone.

## Checkpoint 55

Both car doors sweep an arc against obstacles, people and the road edge before entry or exit. Moving panels only carry collision while the door is open. A blocked seat can use an empty opposite side with a cabin shuffle. If neither side is open the player stays seated with a recovery option. Nine new regression tests passed, including a post at each door of both models, a passing scooter and removing moving panels. In Chrome a staged double blockage held the driver, then the cleared passenger side opened and the driver reached the road with all five panels released. All three models, a shared ride and garage recall passed on the dev build.

## Checkpoint 56

Guest drivers now send short overlapping histories in the existing pose cadence. The host bounds the inputs, validates vehicle, seat generation and sequence, advances once per tick and brakes on signal loss. Clients replay unprocessed steps over an authoritative snapshot with collision and road sampling. Recovery or changing drivers invalidates old pedal messages. The host alone times gates. Remote boarding animates between snapshots.

Nine new controls tests passed including 100, 333 and 600 ms synthetic round trips, uneven delivery, a one-tick brake touch, stale steering and serial changes. Two Chromium contexts with 148 ms added to each direction drove a Breaker on Bellwater Bridge. Gas and steering moved before host receipt, with zero backward steps out of 224 moving samples on that pass, a 0.00065 m final gap and delayed input rejected after recovery. Four parallel profiles completed all 46 sprint gates using both branches with scripted steering, distinct placements, exactly one reward each and private ghosts. Touch-only free drive and passenger disconnect also passed. These are localhost results.

## Checkpoint 57

Guest seats remain provisional until the host sees the matching player in a ride. Late boarding replies respect menus, other activities, distance and page suspension. A cancellation only releases its own reservation. A timed-out request cannot strand a car. Returning through pageshow alone now wakes a sleeping party.

Two added unit cases and a two-browser run with 680 ms held replies covered menu interruption, immediate pagehide and pageshow, delayed cancellation after a valid ride, release during sleep and active coordinates after resume. Delayed two-person drone and car controls, driver disconnect / rejoin and personal garage checks passed again.

## Checkpoint 58

Penalty-aware shared placements. Crossing the line first with a recovery can put a driver behind a later clean finish. The host holds affected bonuses only while the adjusted place can still change, handles ties and withdrawals and pays once. Pending personal best lines can survive getting out before the receipt and stop at the actual finish. The network frame never contains the trace.

Five new order, payout and replay tests passed. Chrome solo sprint finished with $28, rematch, +2 s recovery and one PB / ghost after reload. Both 102-gate circuits finished with six sectors and $53 each. The testing driver cut onto a curb on the final right bend, which is the next guidance check. Four Chrome drivers completed 46 gates on both forks with one private ghost and one prize each.

## Checkpoint 59

Coastal checkpoint markers follow the bank and grade. Advisory speed and early braking on the last High Street right are derived from grip and stopping distance. A close ghost now fades between the car and camera and follows road tilt. Neither hint nor replay touches the pedals.

The bounded test driver used the advisory through the corner. Both full Chrome circuits finished 102 gates with six sectors and zero logged hard contacts in the populated town. Unit coverage includes all three models with the parked loaners, ghost visibility, both branches and wrong-way recovery. 667 tests passed and the production build completed. See captures/race-pace.png, race-high.png, wheel-delay.png and pippin-drive.png beside the project.

## Checkpoint 60

A cast begins at the actual hanging float. A short forward stroke meets the gravity arc at matching velocity, and the visible shaft flexes from the changing handle to its tip. The supporting hand stays on a crank that advances only as line winds in. The spool spins separately on payout and drag. The first-person frame keeps the loaded rod visible. Resetting the line clears the old pose and strain.

18 fishing and rod tests passed, including contact against the rendered assembly under roll, four rods, short and full strokes at 30/60/120 Hz, twelve fish and the automatic clutch. Chrome touch cast from both camera views, cancelled a draw, stopped and restarted the reel, landed catches, changed rods, kept a fish and sold after reload. Cooperative landing and boat disconnect checks passed. The full stable vehicle rerun also passed.

## Checkpoint 61

Finger velocity over the last 140 ms now sets flick strength. An upward swipe uses the short screen dimension and is independent of look sensitivity, inverted camera and display refresh. Normal hold and release remains available. Releasing consumes the last pointer position even if a render did not intervene.

Three gesture tests cover 1 to 240 input events, a pull and flick, slow movement and cancellation. A same-frame Chrome gesture sent the starter float 21 m with the exact final 0.105 rad horizontal adjustment and no stale look movement. Real touch drag, cancellation, winding and the basketball release regression passed.

## Checkpoint 62

Casting checks the occupied rod sweep on the client and again on the host. A passing boat or a pier cannot be skipped in the near part of the trajectory, bridge supports block fishing, and the shore rod disappears from its holder while in use. A still aim reuses the last water sample.

Tested all seven stands plus every seat at berth and on open water with four rods. Four Chromium players boarded, fished together on independent floats, put away their rods and stepped out with no seat or rod reservations left. The host standing directly in the swing stopped the guest cast and the aiming ring returned once clear. The cooperative landing and pilot disconnect checks also passed. See captures/cast-clearance.png, puffin-crew.png and puffin-lines.png.

## Checkpoint 63

When a fish meets rocks, the hull or the pier it now slides along the boundary within one swimming step. Bite movement obeys the same geometry. The previous angular escape could move the fish at an apparent 81.56 m/s in a 60 Hz test.

Run node scripts/bay-shoals.mjs --all and repeat with --half. At each rate 3,408 legal casts reached netting distance with a scripted angler responding every 133 ms. The fixture uses all species at maximum size, all rods, seven shore sites, four seats at the berth and four offshore, at five angles. Another 192 directions had no valid water. No blocked fish positions were recorded. Peak horizontal speeds were 5.31 m/s at 60 Hz and 5.37 m/s at 30 Hz. A separate one-spot regression covers the original skip.

## Checkpoint 64

Cast and fight lines now use the shortest taut path over the sampled rock, pier lip or the actual deck sections of Puffin. Both tension and the rendered line use that path. The angler is prompted to lift over the contact, and raising the tip can free it. No extra vertices are needed in unobstructed water. The actor retains the choice to wind, wait or lift.

Five geometry tests passed including 24 boat headings, hull roll, contact clearance and the positions of the visible line. Both 3,408-cast sweeps still passed with all three kinds of contact present, no invalid fish locations and no stalled fights.

## Checkpoint 65

At Saltglass hold Cast, release over water, wait for the dip and Lift. Reel in short pulls and tap Scoop. A free friend can use Net fish. Both hands, pole, hoop and swimming fish follow the actual helper and line. The view follows the catch at its real length, then frees the helper independently of release, sale or keeping. The angler still owns the receipt on contact.

Four new checks sample every species through the lift on shore and aboard for both single and shared catches, including the flounder’s rolling mouth. All 27 fishing, line, rod and net checks passed. Chrome touch profiles completed solo keep, tackle purchase, sell after reload and a paired landing with one award. Repeated co-op and three staged sizes after the camera pass. Captures include net-silver, net-perch and net-tunny.

## Checkpoint 66

In a room try a guest rod. Draw, cancel, flick and fight steering have immediate local motion, then use the host’s arc and catch. Command and intent checks distinguish casts. A late lift can only rescue the last visible bite on this line within one third of a second. Active line frames now share visible details, without hidden bite data or catch prices. The sampled air, bite and fight lines took 447, 286 and 526 JSON characters respectively.

Six focused tests passed, including the same delayed trajectory at 30 and 60 Hz. Two browser profiles completed a guest cast with artificial 161 ms delay each way, no observed flight rewind, a delayed lift, thumb reaction before acknowledgement and one release. Also reran salt-party and groups-cast. These were local WebSocket tests.

## Checkpoint 67

Puffin now tests its actual outer shape including motor, transom, rail and fenders against nearby pier decks and piles, rocks, navigation markers, the seawall, shore cross-sections and bridge foundations. Sixteen metre bins and overlap rejection avoid checking the entire coast. The outer approach marker moved 1.4 m east for clearance. The motor also blocks fishing through the stern.

Four new tests covered 36,480 pier placements, hard reverse and recovery at both docks, fast impacts and four outer limits. Adjusted initial positions to avoid starting in rock at Parcel Pier. Rechecked the bridge run and all 3,408 valid casts at 30 Hz and 60 Hz, with 192 obstructed attempts correctly rejected per rate. The stable production preview through 66 passed 697 tests and nine local browser runs including tank and delayed guest. Test fixture generation for the tank now happens in Node, outside the production page.

## Checkpoint 68

Puffin’s shared deck transform carries the pilot, seated crew, fishing positions and first-person viewpoint through heel, pitch and swell. The steering palms ride opposite points on the actual wheel. The panel has a speed needle, return pointer and anchor light. Tap View aboard to see it.

97 tested wheel and hull combinations and 45 tilts across four seats put palm and seat points within 0.01 mm of the independent Three transforms. Chrome touch sailed, stopped, cast, changed seats, returned to the berth and stepped ashore. Four browser players also boarded and cast from all four spots. See boat-helm and puffin-crew.

## Checkpoint 69

Puffin now sends bounded samples of gas and rudder, consumes at most one per simulation step and replays only unacknowledged controls on the guest. Anchor changes, recall and pilot handover each invalidate every old control. Passenger interpolation checks the hull before cutting a corner. To recover after losing the pilot, wait for the anchor, take Helm and use Return.

Six new simulation tests passed with short taps, rejected packet variants, stale streams, seat changes, a pier corner and three artificial delays. In two local Chrome profiles at an added 147 ms each way, the guest turned before acknowledgement, with zero backward samples accelerating straight and less than a millimetre error after anchoring. Backgrounding the pilot released the helm. The passenger returned, docked and stepped off. Rechecked a shared catch and launch. Captures include helm-rider and helm-driver.

## Checkpoint 70

Guest seat and rod requests now reserve the actual spot and commit on receipt of the matching activity intent. A declined rod can restore the pilot’s own helm. A menu, a walk away, a missed response or a suspended guest cannot drag someone aboard later or occupy a rod indefinitely.

Three tests check expiry, mismatched acknowledgement and cancellation of obsolete requests. Two local Chrome profiles tested responses delayed 641–667 ms while at the steps, a rod stand and onboard, including page hide and menu interruption. No reservation, crew, rod or ownership entry remained after stepping off. Repeated helm-delay, groups-cast and salt-party.

## Checkpoint 71

Accelerate Puffin and drag the right side to look along the wake. The turn leaves port, starboard and prop wash in world space for about two seconds. One fixed geometry batch replaces the 26 individual hull-following meshes. The bow anchor drops on its line and reels in. Anchor preserves the view. Fish appears once Puffin is slow enough for the rod. The guide calls the net action Scoop.

Captured wake-turn, wake-bow and anchor-splash in Chrome. The pilot controls and return worked. Three tests at 30 and 60 Hz cover the foam buffer, motion, wake lifetime, reversing, culling and dock recall.

## Checkpoint 72

Open the fishing journal, choose a species and look for its named stand and water clue. At Wharf end cast about 5.5 m for the silver flashes and let it rest. Twenty schools add moving telltales in the three habitats, with diving gulls over open water. A well-matched presentation at a school improves the odds and the first bite arrives sooner. The same fish remain available in ordinary water.

624 simulated cane casts reached the 12 shore marks with the expected presentation. Sampled 28,800 swimmer positions and all gull approaches. The five shared instance pools draw nothing when far away. Fixed a naming collision found in a browser run and repeated the real touch cast, journal, dive, full fishing, gear and reload checks. Captures include shoal-entry, shoal-float, shoal-gull and shoal-flight.

## Checkpoint 73

Stock a glass cabinet from Kept, rotate the preview, or use Furniture and Move. Fish keep their measured lengths, shapes and markings during rearrangement. The two swimming loops maintain spacing through the turns. Bubbles stay under the light. An incompatible design preview shows the fish that fit and blocks the purchase until the collection is compatible.

A single skinned mesh batches all fish in the cabinet with one body and tail joint per catch. The bubbles are a second mesh. Hidden or distant tanks reduce work. Five tests verify the actual geometry at capacity across the three sizes, the swimming paths, release of joint textures and empty exhibits. A longer sweep sampled 180 poses per species and mixed display in each compatible cabinet. No glass, sand or lid penetrations. In Chrome, upgraded to Panorama, stocked all 12, reloaded, removed one and checked the rebox guard. See tank-world and tank-full. The checkpoint 72 production build passed 718 tests and seven local fishing and boat runs.

## Checkpoint 74

Tap a fish in the glass or use Watch and Next to follow it as the school swims. All fish eases the camera back. Guests now see changes while watching and retain their subject if it is still present. Only public markings, lengths, weights, display identifiers and the visible tank design travel with a home. Pressing fixed preview controls after rotating now resolves on release. Swipes and cancellations are ignored.

Two separate Chrome touch profiles verified live additions and removals, direct taps on a moving flank, owner-only transfer, post-drag taps and cancellations. Also repeated the fitting room and twelve-fish tank tests. Three focused tests cover redaction and preview controls.

## Checkpoint 75

A landed fish has one decision across guest retries, changed receipt keys and reloads. Confirmed decisions, residents, queued catches and packed tanks are checked by individual ID. Invalid measurements cannot enter the journal. Legacy tanks retain their own residents, overflow goes back to Kept and an incompatible bank can fall back. Journal → Kept → Packed → Move to Kept retrieves a fish from a reboxed tank without requiring a free shelf. Reel can no longer trigger Scoop on a late touch event.

733 tests and the production build passed. Chrome touch runs repeated the two-catch loop twice with a gear purchase, reload, keep and sell. Additional runs covered a reboxed fish across reload, a twelve-fish upgrade, a visitor and solo and assisted netting. New files are local only.
