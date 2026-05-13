# Everyone's a Wally — JavaScript Remake

Step 1 engine built from data extracted from the original ZX Spectrum TZX file.

## How to run

ES modules require an HTTP server — you cannot open `index.html` directly from
the filesystem (browsers block module imports on `file://`).

**Option A — Node.js**
```
npx serve wally-js
```

**Option B — Python**
```
python -m http.server --directory wally-js 8080
```

Then open `http://localhost:8080` (or whatever port is shown).

## Controls

| Key | Action |
|-----|--------|
| Arrow Left / Right | Move active character |
| Arrow Up / Z | Jump |
| Space | Cycle to next character |
| 1 – 5 | Switch directly to character 1–5 |
| B | Cycle border colour |
| P | Pause / unpause |

## File guide

| File | Role | Changes in Step 2? |
|------|------|--------------------|
| `index.html` | Entry point, canvas, layout | No |
| `engine.js` | Game loop, renderer, physics | No |
| `sprites.js` | 128 tile/sprite bitmaps | **Yes** |
| `map.js` | 32×24 tile layout | **Yes** |
| `characters.js` | 5 character definitions | **Yes** |
| `puzzles.js` | Items, puzzle spots, win condition | **Yes** |
| `sounds.js` | Beeper frequency table + playBeep | No |

## Modding for Step 2

Only replace the four data files marked above. The engine reads them at
startup via ES module imports — no build step needed.

- **sprites.js** — swap in new 8×8 bitmaps; keep `export default SPRITES`
- **map.js** — replace MAP with a new 32×24 (or larger) string grid using W/S/P
- **characters.js** — new names, ink colours, sprite base indices
- **puzzles.js** — real item positions, puzzle spots, `tryPickup`/`tryUse` logic

## ZX Spectrum colour reference

| Index | Name | Normal RGB | Bright RGB |
|-------|------|------------|------------|
| 0 | Black | 0,0,0 | 0,0,0 |
| 1 | Blue | 0,0,215 | 0,0,255 |
| 2 | Red | 215,0,0 | 255,0,0 |
| 3 | Magenta | 215,0,215 | 255,0,255 |
| 4 | Green | 0,215,0 | 0,255,0 |
| 5 | Cyan | 0,215,215 | 0,255,255 |
| 6 | Yellow | 215,215,0 | 255,255,0 |
| 7 | White | 215,215,215 | 255,255,255 |
