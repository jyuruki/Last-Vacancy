# Briar Bay Mobile

This browser game lives on the isolated branch `mobile/living-in-the-bay`. The original WebXR and classic lobby remain available. [Checkpoints 1–75](docs/mobile-01-75.md) include the first playable slices, tests and the earlier iPhone publication. That public preview ends at checkpoint 25 plus its WebKit fixes. Later work stays local until separately authorized.

## Play and test

- On this PC, start **Play Briar Bay.cmd** and open [the local build](http://127.0.0.1:4188/). For phones on a trusted local network run **Play over Wi-Fi.cmd** and use the address it prints. Each origin has separate saves. Keep the host tab open and active. Use the front hall radio to host a code or join a room.
- A clean checkout needs Node 22.12+ and `npm ci`. Use `npm test`, `npm run build`, then `npm run preview` or `npm run lan`. For development use `npm run dev`. On loopback only, `?lab=tag` creates a separate test household. Production needs HTTPS or localhost for offline caching. Single player works on a static host. For private rooms the preview server includes the WebSocket broker in `server/rooms.mjs`.
- Touch left to walk, extend the stick to run, drag right to look and tap the named action. Tap the camera to change view. Open the map to pick a destination. The front door leads to town. The strange door leads to the Foyer, the red motel and the blue cathedral.
- For a short trip, follow the map to the Regent and tap Claw Cove. Drag toward a bear, press Drop and keep holding through the grab. Visit Ticket Exchange for a prize and pick up the carton at the garage shelves. Repaired home cabinets have practice records. Only completed public games issue tickets.
- At Saltglass, hold Cast, release and tap Lift when the float goes under. Steer against a run and wind in bursts. Tap Scoop. Keep, sell or release. At a placed aquarium use Kept to add fish, Design to upgrade and Watch to follow one.
- A new player can also cook and deliver pizza, play basketball, shop, dress, drive, race, build rooms, go boating, fight through seven survival maps and explore Bellgrave. The homes, equipment and progress persist locally. Existing classic saves have a separate namespace.

- In the house, look at a carton shelf in the garage and tap the named action. Rotate the outline before unpacking or drag a placed item in Arrange. At a seat tap Sit, look down or wave. Move to stand. Prepare a pizza to share at a booth. Try closing the front door with someone crossing and again once clear.

## Verification boundary

[Checkpoints 76–100](docs/mobile-76-100.md) cover the arcade, room building, garden, garage, seats and physical doors. Through checkpoint 100, all 812 automated tests and the production build passed locally. Browser coverage included shared rooms with up to four isolated profiles. See the checkpoint notes for scripted setups and individual results. Physical phones, heat, remote internet play and headset hardware still need checks. Do not infer mobile frame rates from a desktop browser.

[Checkpoints 101–125](docs/mobile-101-125.md) cover door crossings, guest previews, reflection and body views, character shaping, save recovery, the 24 low-poly weapons, equipment and packing, trip reservations, supply reports and offline installation. At the end of this group, 884 tests passed together and three more offline tests passed separately. The public preview still ends at checkpoint 25.

[Checkpoints 126–150](docs/mobile-126-150.md) cover the reversible motel entrance, party arrivals, pursuit paths, touch aim, grenade flight, temporary allies, exotic weapons, field powers, gear notes, live weapon trials and hinged plate practice. All 955 tests and the production build passed, including a stand-alone boss drill without a map. Start at the practice wall in the motel to try any weapon for free.

[Checkpoints 151–175](docs/mobile-151-175.md) cover buffered shooting, Bellgrave touch aim, released arrows, panes, parry and physical melee, recovery and footwork, route validation and resuming, group landings, sight and heraldry. Both 30 and 60 Hz route sweeps passed all 3,965 pursuits. The local build passes 1,052 tests.

[Checkpoints 176–200](docs/mobile-176-200.md) cover Bellgrave flasks and rescues, party status, frame pacing, graphics recovery, touch layouts, save validation, durable group payments, physical garage shelves, previews, lifts, door clearance and the clean household touch walk.

[Checkpoints 201–225](docs/mobile-201-225.md) covers the clean-save shopping, court, kitchen, drone, two-world salvage, bench and aquarium routes. Includes shared table and wall placement, tosses and timed catches, physical cases, hand-operated copper and beacon work and catch release. 1,187 tests and build passed.

[Checkpoints 226–250](docs/mobile-226-250.md) cover the home releases and fishing, Second Tide cabinet repair, Tideline field trials, friend tracking, the fitting room and Plate Sprint, terminal scenery, 28 homecomings, bulk supplies, pursuit repairs and a full Classic and Chaos campaign with an exotic purchase.

## Checkpoint 251

In a trip report, overflow now lists the materials sent to storage. Visit Parts in a shop or in your personal bag after crafting and tap Overflow salvage to refill shelf space. Refill works with older saves that split the same material into several batches. At the West End or motel counter, the preview, wallet and checkout show both cash and core costs. An unavailable gun can still be tried. Drag it sideways or tip it to inspect the finish. The camera fits its full rotation beside the panel and respects cutouts.

1,252 tests and production build passed. Chromium at 568 × 320 checked 16 angles for each of 24 detailed and 24 lightweight previews, at least 11 px clear, no name overflow. Staged Chrome used 4 copper to make 2 bars then moved 7 materials across three old batches. It retained 31 boxed copper and 19 boxed samples, charged $980 and one core and kept the Neon Comet after reload. Shop, motel and eight-box regressions passed. Captures include comet-short-568, overflow-drawer-568 and rack-turn-hi-568. An independent fresh scripted campaign reached Terminal Zero then stalled in wave eight near the A02 stairs at [40.45, −2.60, −0.09] on 283376046. Keep that as a pursuit regression.

## Checkpoint 252

At Terminal Zero try a stop midway up the longer escalator, then follow the lower passage between the boarding platforms. Approach checks now distinguish the ceiling from a walkable ramp. If the party blocks the nearer landing the wave can use side aisles. Enemies use fixed floors for emergence and movement. A docked train still carries players, and enemies stay on the platform after it pulls away. Repaired the four-centimetre gaps above both flights of each island underpass. The campaign driver now walks off a train when it boards one and stays in range for knife contact with no rounds left.

Reproduced the unreachable wave-eight enemy above the A02 rider on seed 283376046, a pair stuck over the departing train's track at Aoyagi and a Stalker looping on the north stair of the B2 underpass. 2,130 rider probes across seven layouts found at least three viable approaches apiece and rejected the tunnel roof. The optional --islands sweep in scripts/bay-escalators.mjs recorded 840 windups in 840 starts at 30 Hz and 882 of 882 at 60 Hz across three seeds. No relocations. Production Chromium repeated 14 accelerated runs with staged kit and a fixed mid-escalator position entering wave eight. All 14 reached the tenth wave, including a train trip. Twelve cleared ten, two lost in combat, all fourteen settled, and none stalled. 1,253 tests and build passed including the in-progress drink cue.

## Checkpoint 253

In the red world, approach a breaker and tap Restore power. Use any powered machine to drink a free perk for this trip. The gun stays in the firing hand. Watch a partner's fingers lift the coloured bottle and tilt it to their lips. Aiming, shooting, swapping, a quick slash or reloading takes priority. The mobile Revive display waits for power and Field kit reflects power changes from teammates. The shared station art still allows free pre-power Revive in classic mode.

1,256 tests passed plus production build. Chrome on a staged solo layout blocked a premature use, then took all four with the same cash. Health reached 200. Firing during the Speed drink put it down and spent one round. Two live browser profiles saw matching breaker and vending timestamps and bottle poses from both sides. Only the drinker gained the perk. Guest and host handled interruption and the other supply poses and all seven site checks passed. Captures tonic-Jug-29-844, tonic-Jug-59-844, tonic-host-sees and tonic-guest-sees.

## Checkpoint 254

At the motel board, choose Sundown and enter seed 283376046. Step through, tap the kit bag and tap Trace power. Follow the bearings and the gold stripes through three doors, restore power and open Perks → Locate for Firepower back in the generator room. Tracking clears automatically. Field signals can use the same door guide. Only your own exploration fills in the chart. Forest and metro use separate navigation.

Two landscape touch walks in clean profiles (568 × 320 development and 844 × 390 production) went from home to the breaker and back to the drink with the first wave live. Both reloaded at home with $101. See walk-mains-kit, walk-mains-route, walk-mains-12, walk-mains-switch, walk-drink-list and walk-drink-first. Repeat with BAY_MAINS=1 and node scripts/bay-world-walk.cjs. All 1,258 tests, build and production checks for tonic, guide, motel, dispatch and field chart passed. Phone hardware still needs testing.

## Checkpoint 255

In Terminal Zero try seed 6789123. Tap the kit bag → Trace power, then open Map → Lines. Follow Akane P3 to Kiyose, Kiku P6 to Sakuragawa and Nami P1 to Hibari. Aim for the gold arrows, including those on underpass stairs. Stand at a matching door for boarding cues. Pins, signals and stops work on your own screen. A through train no longer appears as a transfer to itself. A new guide page covers riding.

Production Chrome checks passed for line strip, compact signal and manual pins, field guide and a staged three-train visit to the breaker (wave held, scripted travel, touch to board and use). See connect-lines-small, connect-hall, connect-Akane-gate, connect-Akane-off, connect-underpass, connect-switch and connect-online. The build and all 1,263 tests passed. Geometry and timetable sweep with node scripts/bay-connections.mjs 6789123 283376046 283376047 6789125 6789124 6789126 covered 368 station pairs, 262 changes, 1,984 screen doors, 126 facility approaches and 314 underpass paths. This sampled collision paths without playing those 368 trips or measuring phone performance.

## Checkpoint 256

With the bow drawn, step sideways if the stonework catches your arrow. A left or right cue requires room to move and a real shot at a visible target. It accounts for the offset of the string, active hazards and enemy attacks. A staged touch reproduction beside the Cinder Ward arch showed the blocked shot, a left step with the bow held and a full draw that defeated the Cantor. See archery-obstructed and archery-left.

Run node scripts/bay-belfry.cjs --reload --red --touch for the accelerated Chrome campaign. It starts with a fresh household's starting kit at the Square, plays through both districts and the central climb, reloads the page after one wheel turn, one forged link and one chime, and continues from the book in the Square. It checks room identity, earned items and progress after reload. The --touch run uses real-time touch to operate the ritual fixtures and sprint away from the falling hammer. Movement and combat between them use scripted input and accelerated steps. Districts in both orders passed with 21, 21 and 7 rooms, 56 pieces, 4 market choices, and 1,803 or 1,808 XP across different seeds. See campaign-use-anvil-0, campaign-hammer, campaign-use-wheel-1 and campaign-spire-book. Build, 1,265 tests and production bow, watch and party checks passed. Physical devices and a complete all-touch campaign still need testing.

## Checkpoint 257

In Iron Abbey, pull the hanging grip and sprint outside the red ring. The weight falls with gravity to the host's impact time and rises again. In the Last Belfry read the bars, step between the posts and ring in order. The clapper swings independently of the cord. Both hands now follow real sliding grips on the chimes, hammer and bell rope. Busy devices, spent wheels and grips blocked by a column no longer invite unusable taps. Hidden finds sit beside the thick octagonal piers, preserving their claim ids.

At 568 × 320 the browser campaign took the red district first, operated the devices by touch, resumed all three expeditions on reload and cleared 49 rooms with all four market weapons. Movement and combat used scripted game inputs. The production duo solved the rituals, the watch and party return passed. Both 30 and 60 Hz sweeps passed 3,969 enemy approaches, 418 devices and 844 passages across 24 layouts. Updated the headless campaign for asynchronous landings and revision receipts. All 16 scripted runs across both orders, two seeds, four main weapons and both rates completed 49 rooms. Production build and 1,273 tests passed.

## Checkpoint 258

Tap Nock and hold Draw immediately or keep Draw held through the previous shot’s recovery. The draw begins when the bow is ready. Tapping too early and lifting again before the ordinary input window, cancelling or pausing cannot leave a stray shot. The button shows preparation, pull and full strength. A backstep at either captain now keeps the distant Cantor engaged. The book stays closed while the player is still within the formation's reach. Unattended fights still reset.

BAY_CHAPTER=quay node scripts/bay-world-walk.cjs made the first trip from home entirely with touch input on 568 × 320. Cleared the watch, learned, refunded and relearned Flock, took the side street, defeated the captain and Cantor, crossed the market and opened a Tidevault treasury. Returned through the Foyer and reloaded with 11 pieces, 173 XP and the original $95. Added stronger checks for the next run. The rushed captain attack passed on the dev server and bow, watch, networked evade and shot clearance passed on production. Both pursuit sweeps passed and all 1,276 tests passed.

## Checkpoint 259

The knight's book fits the sixteen skills, four schools, selected effect and action side by side in landscape. With no free points, tap Replace and select one checked skill. Journey now shows all districts and uses the actual lantern route to name the next room, ritual or guardian. Tap Light path there or choose a different room on the district map. Reopening the book hides lingering reward and path notices.

Checked 568 × 320 through 1180 × 820 for clipped entries, including all sixteen descriptions, learning, cancelling a trade, trading across disciplines and refunding. Touch outings on both sides opened a treasury, sorted equipment, rotated and zoomed in on a real find, equipped it, combined Flock with First Light and returned home. The Drowned Quay run also lit the route to the Parish of lost souls. Reload retained the gear ids, two talents, seed, checkpoint, claims, lit path and $95. The build and 1,278 tests passed.

## Checkpoint 260

Open a treasury or market chest from the front, side or back. Feet settle at the nearest pull bar. Both hands pull the four linked bars down as the knight crouches. The hinged lid opens with a metal impact and a short rebound at the end. Stopping before the release leaves the lock intact. The mechanism is one moving batch plus one lid.

Checked 48 compass positions at three distances and both 30 and 60 Hz for the two styles. On a restored market in two connected browser profiles the visitor opened the chest, the observer saw the pull and lift, the lid shut for the observer and both collected one key each. Rechecked a saved legendary and three victories through reload, plus eight Ward-first scripted 49-room runs with four primary weapons. 1,281 tests and production build passed.

## Checkpoint 261

Gear and keys lift out of the chest, turn in the light and settle toward the player's hand. In third person the lift clears the helmet. In first person it stays near the sight line. Weapons reuse the fighting models. Compact armor models use the awarded design and palette. The reveal waits for the player's delivered item and receipt, does not award anything, and frees its geometry after the lift or on departure.

Verified the market key with host and visitor cameras, including first person. Touch runs from bed opened Crimson spurs in Iron Abbey and Leather greaves in Tidevault, compared and equipped the matching item and reloaded. Checked bounds for all 48 designs, delayed personal receipt, departure and cleanup. Production build, 1,284 tests, two-player market, book and 568 × 320 Quay outing passed.

## Checkpoint 262

Pause requested. The production build is checkpoint 261. This checkpoint only changes touch test scripts. The new bay-pier-party-walk.cjs connected two clean profiles through the radio, waved at the door, walked to Pier Pizza, prepared different recipes, passed a baked pan during a cargo hover, served #102, switched pilots and delivered #101. Both three-star orders paid both players once, $95 to $139 each, and the sign closed. The comparison of receipt ids stopped the run before reload. Guest receipts add their recipient id by design. Updated the assertion and checked syntax only. Next run this same test through shutdown and reload. No new publication.
