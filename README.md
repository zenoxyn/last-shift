# THE LAST SHIFT

A single-player, first-person horror game set inside St. Agnes Hospital on 16 October 1998. The guard's last night before demolition begins with a handover note on the security desk.

## Play

Use a browser with WebGL 2 and hardware acceleration. Headphones are recommended. If flickering light is a concern, turn off Light flicker in Settings before starting. The Low graphics preset limits resolution and disables flashlight shadows.

On a phone or tablet, turn the device sideways. Drag the left stick to walk and hold above its rim to sprint while standing. A red stamina bar means you need to recover. Swipe on the right to look. Tap the prompt or hand to interact, and open the map in the upper right for objectives and clues. Fullscreen and automatic rotation depend on browser support.

### Desktop controls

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

If mouse capture is unavailable, drag or use the arrow keys to look and E to interact. Local storage keeps one checkpoint and settings per browser origin. Continue restores completed objectives and returns you to Security. Starting another shift replaces this checkpoint. There are three endings.

## Development

Run `node mobile.mjs` against the same Vite server as the desktop tests to check touchscreen input and layouts in mobile Chromium. Set CHROME to your browser executable and optionally CAPTURE to an existing folder for screenshots.

Use Node 22.12 or newer. Run `npm ci` and `npm run dev -- --port 3000`. Run `npm run build` for the static site in dist. To create a single-file version with embedded fonts, artwork, textures, code and audio, run `npm run offline` and open dist/The-Last-Shift.html.

With the dev server on port 3000, run `npm test` for the instrumented Chromium playthrough. Set CHROME to the Chromium path if it differs from /usr/bin/chromium. GAME_URL may point to another Vite dev server. The suite tests physical movement, a sliding door, pursuit, light defence and routes, then moves to legal interaction positions for each puzzle and ending. It skips drawing intermediate simulation frames. After the offline build, `node smoke.mjs` tests that HTML alone with all other network requests blocked.

## Assets

All resources are bundled locally. The menu artwork was made with image generation. Hospital architecture, props, character and lighting are constructed in Three.js. The material generator in materials.py uses NumPy, SciPy and Pillow. The generated maps are already included. Hospital ambience and wordless whisper effects were created with Sound. The other effects use Web Audio. Third-party code and font licenses are included in THIRD-PARTY.txt.
