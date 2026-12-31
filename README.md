# THE LAST SHIFT

A single-player, first-person survival horror game set inside St. Agnes Hospital on 16 October 1998. You are the night guard on duty for the final shift before the building is demolished, and the handover note on the security desk is where it begins.

Built with Three.js and Web Audio. Runs in the browser on desktop and mobile devices.

> **License:** source code and all original assets are free to play and share for non-commercial use, and may not be sold, monetized, modified or claimed as your own. See [LICENSE](LICENSE).

## Overview

| | |
| --- | --- |
| Genre | First-person survival horror |
| Setting | St. Agnes Hospital, 16 October 1998 |
| Endings | Three |
| Platforms | Desktop and mobile browsers |
| Requirements | WebGL 2 with hardware acceleration |
| Audio | Headphones recommended |

## Getting Started

You need a browser with WebGL 2 and hardware acceleration enabled. Headphones are strongly recommended for the sound design.

If flickering lights are a concern, turn off **Light flicker** in Settings before starting. The **Low** graphics preset limits the render resolution and disables flashlight shadows.

### Touch Devices

Turn your phone or tablet sideways before playing. If the rotate screen appears in portrait orientation, you can return to the main menu from it.

| Action | Touch input |
| --- | --- |
| Move | Drag the left stick |
| Sprint | Hold the stick above its rim while standing |
| Look | Swipe on the right side of the screen |
| Interact | Tap the prompt or the hand button |
| Flashlight | Tap the flashlight button |
| Crouch | Tap the crouch button |
| Map, objectives and notes | Tap the map button |
| Pause and settings | Tap the pause button |

A red stamina bar means you have to recover before you can sprint again. Fullscreen and automatic screen rotation depend on browser support, and the fullscreen button is hidden where the browser does not offer it.

### Desktop Controls

| Action | Input |
| --- | --- |
| Move / look | WASD / mouse |
| Sprint | Hold Shift |
| Crouch | C or Ctrl |
| Flashlight | F |
| Interact | E or left click with pointer lock |
| Shift book and map | M or Tab |
| Change CCTV feed | A and D, arrows or on-screen buttons |
| Pause or back | Esc or P |

If mouse capture is unavailable, drag or use the arrow keys to look around, and press E to interact.

### Saving

Local storage keeps one checkpoint and your settings per browser origin. **Continue** restores the completed objectives and returns you to Security. Starting another shift replaces the saved checkpoint.

## Development

### Prerequisites

- Node.js 22.12 or newer
- npm
- A Chromium-based browser for the test suites

### Setup and Build

```bash
npm ci                              # install dependencies
npm run dev -- --port 3000          # start the dev server
npm run build                       # build the static site into dist/
npm run offline                     # build the single-file version
```

`npm run offline` produces a single HTML file with all fonts, artwork, textures, code and audio embedded. Open `dist/The-Last-Shift.html` directly to play it offline.

### Testing

The test suites run against a dev server on port 3000.

```bash
npm test               # instrumented desktop playthrough
node mobile.mjs        # touchscreen input and layout checks
node smoke.mjs         # offline build smoke test
```

| Variable | Purpose |
| --- | --- |
| `CHROME` | Path to the browser executable. Defaults to `/usr/bin/chromium`. |
| `GAME_URL` | URL of the Vite dev server under test. Defaults to `http://localhost:3000/`. |
| `CAPTURE` | Existing folder for screenshots written by `mobile.mjs`. |

- **`npm test`** covers physical movement, a sliding door, pursuit, light defence and routes. It then moves to legal interaction positions for every puzzle and ending, skipping intermediate rendered frames.
- **`mobile.mjs`** verifies touchscreen input, stamina recovery and layout on phone, wide-phone and tablet viewports.
- **`smoke.mjs`** runs the offline build with all other network requests blocked, proving the single file is self-contained.

## Project Structure

| File | Description |
| --- | --- |
| `index.html` | Page shell, HUD and touch controls markup |
| `main.js` | Game flow, menus, input handling, HUD and save state |
| `engine.js` | Renderer, player controller and per-frame simulation |
| `world.js` | Hospital architecture, props, colliders and interactables |
| `hunt.js` | Enemy behaviour and pursuit logic |
| `sound.js` | Audio playback and procedural Web Audio effects |
| `materials.py` | Procedural material generator (NumPy, SciPy, Pillow) |
| `public/` | Bundled textures, audio, artwork and third-party licenses |
| `test.mjs`, `mobile.mjs`, `smoke.mjs` | Automated test suites |
| `offline.mjs` | Single-file build script |

## Assets and Credits

All resources are bundled locally; the game makes no external network requests at runtime.

- The menu artwork was created with image generation.
- The hospital architecture, props, character and lighting are constructed in Three.js.
- The material generator in `materials.py` uses NumPy, SciPy and Pillow. The generated maps are already included.
- The hospital ambience and wordless whisper effects were created with Sound.
- All other effects are synthesised with Web Audio.

Third-party code and font licenses, including three.js (MIT) and the Anton, Barlow Condensed and IBM Plex Mono fonts (SIL OFL 1.1), are reproduced in [`public/THIRD-PARTY.txt`](public/THIRD-PARTY.txt).

## License

Copyright (c) 2026 zenoxyn. All rights reserved.

The software is provided free of charge for personal, educational and other non-commercial use. You may share unmodified copies with attribution and this license included.

The following are **not permitted** without prior written permission:

- selling, renting, licensing or otherwise distributing the game for money
- monetizing the game through ads, sponsorship, paid access, subscriptions or in-app purchases
- modifying the game or publishing derivative works
- removing copyright or attribution notices
- claiming authorship or ownership of the game

The software is provided "as is", without warranty of any kind. The complete terms are in [LICENSE](LICENSE). For commercial licensing, contact the copyright holder.
