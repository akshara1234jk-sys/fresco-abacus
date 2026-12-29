# G1261 — Fresco Abacus

A single-screen HTML5, CSS3, and JavaScript 2D canvas physics puzzle inspired by classical fresco plaster and bronze abacus mechanics.

## Project Structure

- `index.html` — Single-screen viewport shell, HUD counters, controls, and win overlay.
- `styles.css` — Responsive fresco-toned styling with zero scrollbars and pointer-friendly controls.
- `src/main.js` — App bootstrap, pointer input wiring, DPR-aware canvas resizing, and animation loop.
- `src/physics.js` — Lightweight rod-constrained 2D physics (drag/flick, damping, optional gravity tilt, and bead-to-bead collisions).
- `src/puzzle.js` — Level definitions, move tracking, and target sum validation.
- `src/renderer.js` — 2D Canvas renderer for the fresco background, carved frame, bronze rods, ceramic beads, and ambient dust motes.

## Running Locally

Because the app uses ES modules (`type="module"`), serve the folder with any static HTTP server, for example:

```powershell
python -m http.server 8080
```

Then open `http://localhost:8080` in your browser.
