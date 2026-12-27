# Merritt Mayhem

Open Merritt-Mayhem.html in a WebGL 2 browser. For mobile, serve it as index.html on a static host. Gameplay runs offline. Public leaderboard posts require https://merritt.et3.media and an explicit initials submission.

Use left/right or A/D to steer, up/down or W/S for gas and brake. Hold Shift for fine adjustment. P pauses and R restarts. Tap the arrows for small corrections on mobile. Released pedals return to cruise. Braking has a rolling minimum. There is no speed governor. Engine power, drag and tire slip limit acceleration. The original top gear references remain for RPM and gear selection only.

Vehicle contact, a guardrail hit or an underpass strike ends the drive. Steering and acceleration stop accepting input while the impact and police response play out. Visible vehicle damage depends on both speeds and their difference. The game issues an arcade ticket when the cruiser arrives. The fine starts at $350 for traffic or guardrail incidents and $750 for a bridge strike, with $10 per mph above 55. These are fictional amounts separate from leaderboard damage.

U-FAIL rolls a 67% chance at each crossing regardless of steering. Both larger rigs score impact damage at the first arch. Rotate after impact to see the wreck from several angles. Dollar amounts are arcade points. All clearances and collision outcomes are fictional. This game is unsuitable for navigation.

## Instant replay

After damage settles, Replay shows 1.8 seconds of approach and 8.5 seconds of aftermath. Automatic cuts follow the bridge strike, spill, pileup and overhead scene. Tap the view control or press C to cycle through the six manual cameras and Auto. Drag to seek, use Play or Pause, select 0.25×, 0.5× or 1× speed, then tap Done or Escape for the original score. Replay stays in memory for the current run. Sound toggles playback. Engine, impact, tearing, cargo, individual collisions and sirens follow replay speed and seeking. The recorder samples at 30 Hz, interpolating transforms and restoring vehicle damage without rerunning collisions. Individual warning light and wheel animations are illustrative.

## Vertical video

After the score settles, choose Share, then Make video. A replay export uses automatic camera cuts, independent of your current frame. Keep the tab open while encoding. Use Save video or the device share sheet where supported. The target is a 16-second portrait H.264 MP4 at 720 × 1280, 30 fps. The first nine seconds show the approach and impact in slow motion. The last three seconds show damage, ticket and driver excuse. The exported video includes game effects even when playback is muted. WebCodecs encodes frames with explicit timestamps and uses AAC when supported, otherwise Opus. Otherwise the browser uses MediaRecorder, with WebM as a last resort. Realtime capture can drop frames on slow devices. No footage leaves the device unless shared.

## Sharing a wreck

Share opens a 1080 × 1350 JPEG preview with the impact, damage and excuse. Rotate first for a different view, or choose Share frame in replay to pause and capture a moment. The camera is reframed for the portrait card. The native share sheet is available on supporting devices over HTTPS. Apps can ignore text or images. Save image and Copy caption are independent fallbacks. The card is created locally, without leaderboard initials, a posted score or automatic publication. The link opens the game, not the individual replay.

## Build

Use Node 24, npm, Bash and Python 3. Run `npm ci` then `npm run build`. The HTML includes Three.js and Barlow Condensed. LICENSES.txt contains their notices.

The source includes ET3 Media Route 7 Racer's vehicles.js and fleet-bodies.js. physics.js adapts the powertrain, cornering and tire calculations from sim.js and bike-physics.js. The big rigs use a simplified single chassis. Debris follows ballistic paths with ground bounce, without full rigid-body collisions. The SOUND button toggles recorded diesel, impact and emergency response effects. Sound starts on a user gesture and the browser saves the mute preference.

After impact, wait for the camera to pull back. Police arrive first, followed by EMS and Engine 7. The response uses Route 7 Racer’s police and ambulance models and adapts its timed braking and parking sequence. Responders are visual only.

## Cloudflare deployment

Run `npm ci` and `npm run build:release` from the repository root. The release command runs the tests, rebuilds the game and checks that the current terrain is embedded. Only `dist/index.html` is published. The `merritt-scores` Worker and its D1 database have a separate deployment.

To enable automatic releases, open the existing Worker for [merritt.et3.media](https://merritt.et3.media/) in **Workers & Pages → Settings → Builds**. Connect `etatton/merrittmadness` and select `main` as the production branch. Use the repository root, disable non-production builds and leave the build command blank. Set the deploy command to `npx wrangler@4.177.0 deploy --name <worker-name>`, replacing `<worker-name>` with the exact name shown on that Worker. Wrangler runs the release command from `wrangler.jsonc`. Keep the existing custom domain in Cloudflare.

For a local rehearsal, run `npx wrangler@4.177.0 deploy --dry-run --name merritt-local-test`. After the production build succeeds, run `npm run verify:live` from a release build of the same commit to compare the public game with the staged file.

## Northbound Route 15 reconstruction

Run `npm test` to check the road profile, bridge openings, vehicle transforms and replay camera. See [terrain sources and regeneration](docs/terrain.md) for the USGS elevations.

Start at MP 17.41 before Main Avenue. Distances follow the published milepost differences at 1,609.344 metres per mile. The game covers 3.89 miles to the last overhead crossing. Exit numbers follow the CTDOT highway log.

| MP | Landmark | Player travels |
|---|---|---|
| 18.08 | West Rocks Road | under |
| 18.48 | East Rocks Road | under |
| 18.97 | Grumman Avenue | under |
| 19.56–19.58 | Chestnut Hill Road | over |
| 20.24 | Newtown Turnpike | under |
| 20.64–20.66 | Wilton Road | over |
| 21.07–21.12 | Saugatuck River | over |
| 21.30 | North Clinton Avenue | under |

The main line has two lanes each way. A smoothed heading profile follows the broad turns along the corridor. Roadside objects and the steering model use the same metre stations. Bridge spacing and ramp connection mileposts follow the [CTDOT Highway Log](https://portal.ct.gov/dot/-/media/dot/policy/hwylog/highwaylog_final.pdf). The ramp curves and turning radii are visual estimates from the diagrams. Cross streets and beyond-ramp approaches are abbreviated. All posted heights are fictional gameplay data.

Northbound exits are at MP 17.53, 17.63 and 20.73. Slow traffic merges at MP 17.57, 17.67 and 20.84. Drivers have a 46% chance to take each eligible exit. The southbound lanes also have mapped connections. Side roads stop beyond the immediate approach.

## Models and scores

Rebuild the supplied mesh data with blender -b -t 2 -P art/models.py using Blender 4.3.2. The normal web build reads src/models.json. The ET3 logo and racing typography follow ET3 Media's other games.

The leaderboard Worker uses a D1 binding named DB. See leaderboard/schema.sql and leaderboard/worker.js. Run node leaderboard/test.mjs for isolated SQLite checks. The tractor randomizes boxes, oranges, chickens, medical supplies or giant rubber ducks each run. Upper-deck cars deform at the bridge. Following and oncoming traffic can change lanes, steer toward the road edge, brake or crash. Rotate cycles through the queue, cargo, truck and southbound lanes. SB is the southbound subset of the total. One of 16 driver remarks accompanies each wreck.

The leaderboard locks the result 8.5 simulation seconds after impact. The truck base plus $1,200 per missing stone scales with the square of impact speed relative to 27 m/s, then with clearance at the lower of the two truck edges (1 plus the difference below 160 inches divided by 95). For traffic impacts the base is $5,000 plus 35 times the squared truck speed, $18,500 for the initial vehicle, 150 times the squared difference in speeds and 12 times the squared other vehicle speed (all in m/s). Guardrails only incur the base and truck term. Each additional crashing driver adds $18,500 for debris or truck contact or $12,500 for a secondary car collision, once per driver. The server recalculates damage rounded to $100, with support for older clients. It cannot independently authenticate a gameplay session. Local fallback is device-only.

### References

- [CTDOT Route 15 ADT diagrams](https://portal.ct.gov/-/media/DOT/documents/dpolicy/policymaps/adt/2012ExpresswaysNew/Rt15GreenwichMeriden.pdf) sheets 10 and 11 show Main Avenue and Route 33 before exit renumbering. Junctions and exit labels use the Highway Log, page 63. The diagrams are schematic. No surveyed coordinates or radii are implied.

- [CTDOT Merritt Parkway Landscape Master Plan](https://portal.ct.gov/dot/-/media/dot/highway-operations-and-maintenance/ctdot-vegetation-management-guidelines-2024.pdf) — land use map LU-2 and the spatial sequence map in the appendix establish the corridor and crossing order.
- [CTDOT Norwalk road map](https://portal.ct.gov/-/media/DOT/documents/dpolicy/policymaps/fcl/pdf/102fcl.pdf) — local road names.
- [CTDOT project 0102-0368](https://portal.ct.gov/dot/ctdot-construction-advisories/archive/2021/start-of-construction-on-the-merritt-parkway-in-norwalk-and-westport) — shoulder and median improvements, over/under relationships.
- [Historic American Engineering Record CT-48](https://tile.loc.gov/storage-services/master/pnp/habshaer/ct/ct0400/ct0484/data/ct0484data.pdf) — inventory and architecture.
- [Merritt bridge list](https://en.wikipedia.org/wiki/List_of_bridges_of_the_Merritt_Parkway) — supplemental mileposts, coordinates, IDs and historic structural descriptions. These values are separate from CTDOT's plan maps.
