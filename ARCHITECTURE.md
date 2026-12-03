# Pawtown Nightfall architecture

## Repository layout

The browser entry point is `frontend/src/main.mjs`. The build combines
`frontend/src/`, game assets, the local Threejs-Punk map, and
`database/catalog.json` into `dist/`.
The Node HTTP server in `backend/server.mjs` serves that directory. Vercel
serves the same build directly. Both expose the playable roster at `/catalog.json`.

The Panda3D client and its authoring tools live in `frontend/desktop/`. They
read `database/dog_catalog.json` and `database/custom_catalog.json`. Their model
paths resolve relative to the desktop directory.

## Simulation and rendering

The Three.js viewport shows the rainy Threejs-Punk alley. The ten-dog selection
menu hands control to the selected animated model. The `choose`, `playing`, and
`paused` modes coordinate input, simulation, and overlays.

`engine.mjs` accumulates a bounded frame delta into 60 Hz steps for player
movement and collision. The player's rendered position interpolates the two
latest simulation states. Pausing freezes simulation and animation while the
camera can finish easing into position. The HUD and minimap refresh about every
80 ms. The renderer adjusts the drawing-buffer resolution using a smoothed
frame time and starts at a lower pixel ratio on touch devices.

## Animation

`animation.mjs` blends Idle, Walk, Trot and Gallop continuously using authored
gait-speed references scaled to the dog's world height. Gaits share a
travel-driven normalized phase and are not reset at threshold crossings. Weights
and speed ease with elapsed time; tiny inactive weights are removed and the
remaining weights normalized. The mixer samples gait clips at the shared phase,
while idle breathing and one-shot gestures use time normally.

Only four gaits plus Bark and Lie_Idle get mixer actions. Ambient dogs also use
measured travel speed to select their gaits as they walk around the alley.

## Food and refuge

Three food pickups followed by a return to either refuge complete the run.
The interaction control restores sprint stamina at a refuge or at the water
bowl. Resting at a refuge has an eight-second cooldown.

## Atmosphere and assets

`world.mjs` loads and lights the city, boundary mesh, and car from the local
`threejs-conference/` checkout. The alley entrance is the player spawn and
one of two refuges. The street grid samples the original geometry at gameplay
heights for movement and the minimap. The orbit camera tests the city and car
meshes directly. Ambient dogs update their poses when they are in view.

`street-details.mjs` batches storefront signs, brackets, neon glows, puddles, and
road markings. Four point lights illuminate the wet road and the
surroundings. `weather.mjs` moves rain streaks in a vertex shader.
`paw-effects.mjs` batches timed paw prints and ripples in one draw call and uses
soft ground shadows beneath the dogs.

`roster.mjs` and the asset validator enforce exactly ten playable IDs. Existing
Dog meshes use Meshopt. The conference map uses Draco and KTX2, decoded locally.
`assets.mjs` clones skin hierarchies, protects resources used by current/ambient
dogs and evicts unused entries beyond a three-model cache. Selection tokens
prevent late previous loads from replacing a newer choice.

## Verification and deployment

Node tests exercise motion and collision, mixer weight and phase continuity,
gestures, asset validation, and HTTP behavior.

Vercel serves the static build. Docker packages the same files behind the
non-root Node static server; the app has no runtime database or API secret.
Original desktop/authoring inputs remain local and unchanged.
