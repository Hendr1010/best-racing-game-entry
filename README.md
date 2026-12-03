# SENJA CIRCUIT — Last Lap at Dusk

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Hendr1010/best-racing-game-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Hendr1010/best-racing-game-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete, original top-down racing game that runs offline in a desktop browser from its own static files. Four cars, three laps, one coastal circuit at sunset: brake early for the hairpin, drift the S-curves, spend nitro on the bridge straight, and beat three rivals to the chequered flag.

## How to play

```sh
node serve.ts
# open http://localhost:8141
```

- **Win the race.** 3 laps around the Senja Circuit. You start at the back of the grid (P4) — overtaking is the race.
- **Brake early, win the corner.** The hairpin and the S-curves reward lifting before the apex; the bridge straight rewards holding nitro.
- **Drift to earn boost.** Hold `SHIFT` through a fast corner to fill the drift meter — a full drift fires a short burst.
- **Nitro pads.** Cyan chevrons on the track refill the nitro meter; `SPACE` spends it for a 2-second burst.
- **Stay on the asphalt.** Sand and grass slow you to little more than half speed; 8 checkpoints a lap stop corner-cutting from stealing a lap.

`↑ / W` accelerate · `↓ / S` brake & reverse · `← → / A D` steer · `SHIFT` drift · `SPACE` nitro · `P` pause · `R` restart · `M` mute.

## What makes it a racing game

- **A track you can recognise from one screenshot:** a coastal loop with a shape of its own — bottom start straight, fast right-hand sweepers, a bridge straight across the top, an S-curve, and a tight hairpin at the bottom-left, with the sea on one side and the town on the other.
- **A race, not a time trial:** three rivals with their own racing lines and pace, rubber-banding that keeps the field close for the whole race, and a live position tower.
- **Feel:** speed you can see — the camera pulls back on straights, skid marks stay on the asphalt, drift smoke and off-track dust hang in the air, and the countdown lights feel like a start.
- **Look:** a dusk coast — warm sun on the sea, long shadows, headlight cones, red-and-white curbs, and a HUD drawn in the same sunset palette as the world.
- **Sound:** procedural WebAudio only — engine hum that follows your speed, skid noise, lap chimes, countdown beeps, finish fanfare. No audio files.

## Structure

- `game/src/config.js` — constants, physics, colours
- `game/src/random.js` — seeded RNG (mulberry32) and hashing
- `game/src/track.js` — the circuit: Catmull-Rom loop, arc-length table, checkpoints, nitro pads, decorations
- `game/src/car.js` — car physics (throttle, steering, drift, grip, off-track drag, nitro) and lap bookkeeping
- `game/src/ai.js` — rival drivers and the scripted autopilot used by screenshots and tests
- `game/src/input.js` — keyboard and click input
- `game/src/audio.js` — procedural WebAudio sounds
- `game/src/render.js` — coast, track, cars, skid marks, particles
- `game/src/hud.js` — lap counter, speed readout, position, times, nitro meter, minimap, title and results
- `game/src/shots.js` — staged states for the four screenshots
- `game/src/race.js` — the race: countdown, laps, positions, collisions, camera, finish
- `game/src/main.js` — game loop and screen flow

The simulation is pure (no DOM, no `Math.random`): the same seed always produces the same race, verified by the local determinism test (`node test-sim.mjs`, two full autopilot races byte-identical).

## License

MIT — see `LICENSE`.
