# Briar Bay Mobile, checkpoints 76–100

## Checkpoint 76

The Regent and repaired home machines now have physical control panels. Spectators see the player's hand move to the pressed button and the other hand steer the stick. Both are driven by the existing replayed commands. Updating a joystick or key changes a short range of vertices inside the room's merged geometry.

Try Third Bell with a friend standing beside you. Steer with one thumb and hold Guard or jab with the other. Tests covered two cabinet sizes, 48 fingertip contact poses, 120 stick positions in a shared mesh, short button presses and two-player Chrome touch at home and on the ground floor of the Regent. Also repeated the three-profile spectator, ticket redemption and practice checks.

## Checkpoint 77

Cabinet reservations now commit on the first validated input. Try Play free and Step away on a delayed guest connection. Cancellation, walking out of range, sleeping or a late reply cannot steal the next game. A host pause freezes the guest's round and releases held controls. A guest who steps away during that pause gives the machine back on resume.

Six focused tests and two browser profiles exercised reservations, 1.175 seconds of start-reply delay, pausing and stepping off. Four local Chrome profiles then ran Pier Circuit, Third Bell, Little Vacancy and Lantern Deep concurrently with scripted input tapes. Each player's final score, simulation frame and ticket award agreed with the host. The four wallets finished at 44, 50, 54 and 77 tickets. No reservations remained.

## Checkpoint 78

The Regent now feeds a short strip from the lip of a paying cabinet toward the player's hand. The result shows tickets pending, saving or the saved balance. The same result cannot pay through separate host and guest delivery keys. Practice and malformed difficulty records cannot mint tickets. Corrupt arcade saves can fall back to the earlier bank.

746 automated tests and the production build passed. In two Chrome profiles we withheld the guest's 28-ticket receipt until after the result, delivered it twice, reloaded and confirmed a single completed play. Repeated prize pickup and late watching. A separate small-screen repeat exposed an early Claw Cove aim miss, under investigation.

## Checkpoint 79

Early touches stay on target while any cabinet opens. Claw Cove now inverts the same perspective and depth-dependent size used for the centre of each plush. Across 1,050 centres, rounding to the input grid gave a mean error of 0.49 cabinet pixels. The nine rapid-opening touch probes in Chrome went from a maximum miss of 57.26 to 1.02. The two-player delayed-ticket test passed after the change.

The previous production build also passed a 30 fps Crossfade run at 1,000,000 points, its calibration reload, and all sixteen cabinets at 667 × 333 landscape and 360 × 760 portrait. This checked control bounds and sheet width. Physical screen testing remains open.

## Checkpoint 80

Stand next to a friend at the Regent and tap Watch. The close-up replays confirmed inputs at local speed, with quieter sound and the final score. Only a close-up spectator runs the extra simulation. A replaced snapshot, a large gap or an end packet safely resets the buffer.

Across sixteen deterministic cabinet runs, each sampled spectator frame matched the authoritative simulation at that tick. With two simultaneous Chrome spectators the same scripted claw grab went from 26 distinct display updates to 158, lagging by 5–11 ticks. Dropping a movement packet triggered recovery. The three-player ticket and late-join case and the two-player sleep and stale reservation case passed.

## Checkpoint 81

Cabinet textures refresh only for a changed frame in view. Back faces, full walls and solid upper floors hide updates. An opening in the gallery or an exposed screen edge still lets the picture through. Hands and controls simplify at a distance.

A 900 ms two-player probe advanced 54 simulation ticks in each position. When facing away, behind the cabinet or looking through the floor, screen uploads went from 11 to zero. Facing the cabinet again showed 9 updates in the next sample. Checks passed for all sixteen screen orientations, two-person hand poses and the downstairs walk and play sequence.

## Checkpoint 82

The cabinet view and controls now use measured safe insets. The button scale applies to each cabinet, the stick and keys mirror for left-handed play, and tall screens allow room below the picture for both thumbs. The picture stays put during shop choices and Tug Tactics keeps Wait in one slot when Move appears. The layout suite checked 1,664 combinations across 13 viewports. All 16 cabinets opened and rotated with Chrome touch emulation. Claw aim, two live control decks and the delayed ticket receipt also passed.

## Checkpoint 83

Select Buttons before starting a cabinet to move controls or drop one over another to swap. Save, reset or discard the preview without starting a round. Layouts follow the cabinet, screen orientation and chosen hand. Enlarged keys move to the nearest free space when a saved position conflicts. Tests cover collisions, corrupt coordinates, rotations and moving controls while holding. The Chrome touch pass used left-handed maximum scale with simulated landscape and portrait cutouts. It verified a cancel, blocked placement, swap, hold Guard plus stick movement, rotation release, storage across reload and independent reset.

## Checkpoint 84

Crossfade now distributes timestamped taps and slides across the actual audio-clock ticks covered by a frame. A crowded frame carries extra pointer samples over the 16-point tape limit without discarding cancels. Keyboard lanes have their own slots, and tap-anywhere cabinets now respect the first held finger. All three charts cleared at full chain under irregular 1–16 tick batches and six-tick replay matched. The live Chrome 30 fps run used calibration, pause and resume, scored 74 perfect on Lilt with eight holds and four slides, then restored the record and 56 tickets.

## Checkpoint 85

Crossfade has a taller note track on upright phones, a shorter scoreboard in narrow views and six touch pads sized independently of the 16:9 cabinet image. The dial slider waits for an earlier note on its side. The drawing and touch projection share the same measurements. Unit coverage checks each pad's corners and center. Live 30 fps Lilt runs in Chrome touch emulation at 375 × 812 and 854 × 392 each finished with all 74 perfect and restored 56 tickets on reload. Captures include tall-pair, tall-hold, cross-slide and cross-pair.

## Checkpoint 86

Bank Shot lets the charging thumb drag the shooting arc. Signal Range carries the last aim movement into the paint shot, including a lift between browser frames. The initiating finger keeps ownership through its release. Tests cover an ignored second touch, cancelling a charge, direct touch without a move event and a held Moon Hopper thruster. The 30 fps Chrome touch run changed the arc from 1.016 to 1.163 radians and consumed one ball after the earlier cancelled charge. Live rechecks also passed for Claw Cove, Splash Drop, Snap Lock, Signal Range, Little Vacancy and Brick Blitz.

## Checkpoint 87

A short partition could isolate the bedside report while leaving its nearby floor marker reachable. The builder now requires an unobstructed view of the real interaction from a connected standing spot. The dresser opens saved outfits. Tests targeted 672 fixtures across the 64 standard upgrade combinations, rejected the hidden report as both owner and guest, and credited the incompatible old wall once. A browser check against the actual furnished starter and expanded houses focused all nine and twelve targets respectively, including the garage switch, workbench and loft.

## Checkpoint 88

All seat interactions use the real cushion and a checked approach, including custom chairs, booths and benches. The host checks range, sight, floor and one-seat ownership. Delayed claims expire. Guests stand before going away. Occupied targets show the occupant. Two live Chrome sessions competed for a bench, suspended and resumed the visitor, forced a late claim after walking away, and disconnected on a sofa. The house walk, four-player party, paired pizza orders and live architect review also passed.

## Checkpoint 89

The homeowner's construction and furniture checks include an approved seat during the handoff to the visitor. Rechecks reject moving, rotating, packing or enclosing occupied furniture. Standing tests the old approach and nearby clear floor with a sight check. The regression suite enclosed a chair behind four walls and verified no debit, displacement or escape through a wall. Repeated live checks covered seating, the furnished home, linked furniture and a visiting builder.

## Checkpoint 90

A connected standing spot must be able to see placed furniture, cartons and wall art. Home cabinets also need room in front. Rugs can still go underneath. The placement guide checks the local footprint immediately, throttles the wider floor survey during motion and rechecks before accepting. A failed placement pulses its existing explanation without leaving a stale second notice. A browser test turned a blocked cabinet, installed it, reloaded and started Claw Cove practice. The ticket-to-prize, linked table and aquarium checks passed. A local Node sample with all standard upgrades and 49 pieces ran the full validation at 1.25 ms median and 1.61 ms p95.

## Checkpoint 91

Move starts at the original position of installed furniture. Grabbing near the top of a cabinet preserves its screen offset. A held preview suppresses walking and camera drift, accepts final lift coordinates and rolls back a cancelled drag. The projection suite exercised seven pieces, three grab heights, four phone or tablet sizes and all four picture orientations. In a live Chrome test the cabinet moved 80 cm right and 20 cm nearer while a second finger dragged. The camera remained still. Cancel restored it, and repeating the drag then confirming persisted through reload. Linked table and practice placement tests passed.

## Checkpoint 92

Nearby players see a live outline of proposed furniture placement. Linked objects turn with the surface. Colors distinguish the homeowner, a visitor and an invalid footprint. Previews carry no shelf IDs, fish or inventory records, have no collision or interaction and vanish on cancel, distance, disconnect or a room change. Three targeted tests passed. In two local touch profiles both directions showed a table with its fern, cancel cleared the preview and owner review applied the guest suggestion once without changing the guest's house.

## Checkpoint 93

Home arcade reservations stop an active drag and guard suggestion, review and acceptance, including provisional reservations. The cabinet keeps its illustrated attract screen in the overhead preview and first-person drag. Furniture refreshes cancel stale drafts. Four focused tests passed. In two local touch profiles a visitor started Claw Cove during a drag, then again after owner review opened. Both original positions stayed put. The same review applied once after the round ended. Drag, cancel, reload and shared table tests passed too.

## Checkpoint 94

Cartons leave the actual hands with a two-palm release, an arc timed to the chosen point, hinged flaps, a weighty landing and one sound and haptic on contact. The same event plays for friends in range. Closed cartons stay shut. The full placement is saved immediately. Five tests covered endpoint and gravity checks at four sampling rates, wall mounting, flap timing and cleanup. Two touch profiles carried, dropped and picked up the same chair, cancelled, returned and reboxed it. A reload during fern unboxing kept one plant on one table and one fewer carton. The repaired arcade placement test passed.

## Checkpoint 95

The eight-section garage gate runs between shared hinge pins and has matching collision and overhead clearance through the bend. Real handle, status lights, rollers and a reversing safety beam use oriented car shells, a short velocity sweep, people and open car doors. Only the owner driver's remote is accepted. Late joins and rebuilds receive the lift immediately. Host motion continues from another world. Eight tests passed including 121 lift samples and driven passage with all three models. In two profiles a visitor joined during motion, failed to operate the switch, tripped the beam during closing, and watched the gate close even with the host in the Foyer. The guest finished within one simulation tick of the host on the last run. The touch garage purchase and drive, builder and split-world review tests passed. The previous local app build passed 781 tests.

## Checkpoint 96

The $440 garden is a furnishing area with a separate path check. The bench, planted border, fence and lawn are shared by the builder, clipping, touch placement and walking. Door-to-bench paving follows the room choices. An occupied bench cannot be relocated by a room addition. The garden does not apply indoor finishes or create a false route through a locked room. Five new tests include all 576 garden room sizes and adjacent upgrade combinations, with 516 valid nonoverlapping paving sets and 60 previously forbidden lab conflicts. In touch play I bought the garden, walked through the garage door, used the bench and set a table with a fern outside. A reload and a new room kept the furniture together. Day and night previews were checked.

## Checkpoint 97

Floor, beacon, sign and restored lights now illuminate nearby surfaces and the character, with one light slot and a single clipped floor layer for each house. Fence lamps mark the back path. The power-saving preset retains the floor glow. Switches validate sight and update just that fitting and its color range. Four light tests passed. Two touch profiles verified a wall rejection, on and off states both indoors and outdoors, stable scene and lamp mesh references, reload into the saved state and guest save isolation. The home smoke now waits for the chair to finish unpacking before using it.

## Checkpoint 98

An immediate seat claim now has a visible approach, turn, knee bend and rise in both views, including a continuous stand when you interrupt a sit. Looking down leans the torso to show both hands resting above the thighs. Other players see the head turn independently of the hips and the hand return after a seated wave.

Four new motion tests and five seat tests pass. Separate browser players checked the lap, opposite head turns, waving, standing, interruptions, the house and sharing a staged six-slice pie at Pier Pizza. Under software rendering at reduced frame rates both diners saw the final slice clear after two bites at 1.433 seconds of game time. Both received one meal record, even when competing for the last slice.

## Checkpoint 99

All ordinary hinges now accelerate and settle along the same arc used for collision. A swing waits for people, loose packages, vehicle panels or bodies and resumes when clear. A closing door reverses at an occupied threshold. Reopening partway keeps the same hinge direction. The host checks distance, visibility and side from the actor, shares partial and obstructed positions and bounds prediction if an update is missed.

Six tests cover both faces, angled frames, two tick rates, furniture stock, car panels, interruptions, occlusion and joining mid-swing. The touch house walkthrough passed in software rendering. Four isolated browser profiles also passed the shared-door, payment and reconnect scenario with rendering sampled every seventh frame in the test harness to limit machine load. This was a functional check only.

## Checkpoint 100

Near a door, tap the named action. Your nearest hand takes the lever as the spindle turns and releases it as the leaf swings away. Aim sideways at an open panel to close it. Pier Pizza has both a push plate and a bar. The gate at Cedar Court has a cross handle. At a distance, your arm reaches toward the door without moving your feet. Guests see the shared gesture.

Checked the swing, line of sight, both hands on real lever vertices, rotations, press and release, bounded reach, open panel targeting and push plate choice in ten tests. In two Chrome profiles both players measured contact at less than 1 mm from the lever centre. The door reversed for a body on the threshold and again for a player in the outer arc. It closed once clear. Both profiles saw a swing from the opposite side hold at 44.3% and finish when the person stepped away. Captures include lever-press, lever-friend and lever-stall.
