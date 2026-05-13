// engine.js — game loop, renderer, physics, collision
// All game data lives in the imported modules; this file never changes in Step 2.

import SPRITES    from './sprites.js';
import MAP        from './map.js';
import { CHARACTERS }                        from './characters.js';
import { ITEMS, PUZZLE_SPOTS, tryPickup, tryUse } from './puzzles.js';
import { playBeep }                          from './sounds.js';

// ── Constants ────────────────────────────────────────────────────────────────

const SCREEN_W = 256;
const SCREEN_H = 192;
const TILE     = 8;
const CHAR_H   = 16;  // characters are 16px tall (2×2 sprite grid)
const MAP_W    = 32;
const MAP_H    = 24;

// ZX Spectrum palette: index → [normal [r,g,b], bright [r,g,b]]
const COLOURS = [
  [[0,0,0],       [0,0,0]],        // 0 Black
  [[0,0,215],     [0,0,255]],      // 1 Blue
  [[215,0,0],     [255,0,0]],      // 2 Red
  [[215,0,215],   [255,0,255]],    // 3 Magenta
  [[0,215,0],     [0,255,0]],      // 4 Green
  [[0,215,215],   [0,255,255]],    // 5 Cyan
  [[215,215,0],   [255,255,0]],    // 6 Yellow
  [[215,215,215], [255,255,255]],  // 7 White
];

// Visual definition for each tile type: ink colour index, paper colour index
const TILE_DEF = {
  W: { ink: 5, paper: 1 },   // Cyan on Blue
  S: { ink: 5, paper: 1 },   // Cyan on Blue (sky = paper colour)
  P: { ink: 6, paper: 0 },   // Yellow on Black
};

// ── Canvas setup ─────────────────────────────────────────────────────────────

const canvas    = document.getElementById('screen');
const ctx       = canvas.getContext('2d');
const imageData = ctx.createImageData(SCREEN_W, SCREEN_H);
const pixels    = imageData.data;  // Uint8ClampedArray, 4 bytes per pixel

// ── Input ─────────────────────────────────────────────────────────────────────

const keys = {};
document.addEventListener('keydown', e => { keys[e.code] = true;  handleKey(e.code); e.preventDefault(); });
document.addEventListener('keyup',   e => { keys[e.code] = false; });

// ── Game state ────────────────────────────────────────────────────────────────

let borderColourIdx = 1;  // 1 = Blue
let paused          = false;
let tick            = 0;
let activeChar      = 0;

// Runtime state for each character (spread static def + add mutable fields)
const charState = CHARACTERS.map(c => ({
  ...c,
  x:         (17 + c.id * 2) * TILE,  // start on the platform, spaced 2 tiles apart
  y:         19 * TILE - CHAR_H,      // standing on top of platform row 19
  vx:        0,
  vy:        0,
  grounded:  false,
  facing:    1,       // 1 = right, -1 = left
  walkFrame: 0,
  walkTick:  0,
}));

// ── Border colour ─────────────────────────────────────────────────────────────

export function setBorderColour(idx) {
  borderColourIdx = idx;
  const [r, g, b] = COLOURS[idx][0];
  document.getElementById('border').style.backgroundColor = `rgb(${r},${g},${b})`;
}

// ── Input handler ─────────────────────────────────────────────────────────────

function handleKey(code) {
  switch (code) {
    case 'KeyP':    paused = !paused; return;
    case 'Space':   activeChar = (activeChar + 1) % CHARACTERS.length; playBeep(activeChar * 10); return;
    case 'Digit1':  activeChar = 0; playBeep(0);  return;
    case 'Digit2':  activeChar = 1; playBeep(10); return;
    case 'Digit3':  activeChar = 2; playBeep(20); return;
    case 'Digit4':  activeChar = 3; playBeep(30); return;
    case 'Digit5':  activeChar = 4; playBeep(40); return;
    case 'KeyB':    setBorderColour((borderColourIdx + 1) % 8); return;
  }
}

// ── Map helpers ───────────────────────────────────────────────────────────────

function tileAt(tx, ty) {
  if (tx < 0 || tx >= MAP_W || ty < 0 || ty >= MAP_H) return 'W';
  const row = MAP[ty];
  if (!row || tx >= row.length) return 'W';
  return row[tx];
}

// Walls AND platforms block downward/upward movement (can stand on both)
function isSolidV(tx, ty) {
  const t = tileAt(tx, ty);
  return t === 'W' || t === 'P';
}

// Only walls block horizontal movement (can walk through platform tiles sideways)
function isSolidH(tx, ty) {
  return tileAt(tx, ty) === 'W';
}

// Returns true when there is a solid tile immediately below the character's feet
function isGrounded(cs) {
  const feetY   = cs.y + CHAR_H;            // pixel just below bottom of character
  const tileRow = Math.floor(feetY / TILE);
  const lCol    = Math.floor(cs.x / TILE);
  const rCol    = Math.floor((cs.x + 15) / TILE);
  return isSolidV(lCol, tileRow) || isSolidV(rCol, tileRow);
}

// ── Physics & character update ────────────────────────────────────────────────

function updateCharacter(cs, isActive) {
  // Ground check
  cs.grounded = isGrounded(cs);

  // Gravity — only when airborne
  if (!cs.grounded) {
    cs.vy = Math.min(cs.vy + 1, 4);
  } else if (cs.vy > 0) {
    cs.vy = 0;
  }

  // Player input
  if (isActive) {
    if (keys['ArrowLeft']) {
      cs.vx = -cs.speed; cs.facing = -1;
    } else if (keys['ArrowRight']) {
      cs.vx = cs.speed;  cs.facing =  1;
    } else {
      cs.vx = 0;
    }
    if ((keys['ArrowUp'] || keys['KeyZ']) && cs.grounded) {
      cs.vy = cs.jumpHeight >= 30 ? -8 : -7;
    }
  } else {
    cs.vx = 0;
  }

  // ── Horizontal movement + collision ──────────────────────────────────────
  cs.x += cs.vx;
  if (cs.vx !== 0) {
    const topRow = Math.floor(cs.y / TILE);
    const botRow = Math.floor((cs.y + CHAR_H - 1) / TILE);
    if (cs.vx < 0) {
      const lCol = Math.floor(cs.x / TILE);
      if (isSolidH(lCol, topRow) || isSolidH(lCol, botRow)) {
        cs.x = (lCol + 1) * TILE;
        cs.vx = 0;
      }
    } else {
      const rCol = Math.floor((cs.x + 15) / TILE);
      if (isSolidH(rCol, topRow) || isSolidH(rCol, botRow)) {
        cs.x = rCol * TILE - 16;
        cs.vx = 0;
      }
    }
  }
  // Hard bounds (stay inside the 32×24 tile area, excluding border walls)
  cs.x = Math.max(TILE, Math.min(cs.x, (MAP_W - 2) * TILE - 16));

  // ── Vertical movement + collision ────────────────────────────────────────
  cs.y += cs.vy;
  if (cs.vy > 0) {
    // Falling: check the tile containing the bottom of the character
    const botRow = Math.floor((cs.y + CHAR_H - 1) / TILE);
    const lCol   = Math.floor(cs.x / TILE);
    const rCol   = Math.floor((cs.x + 15) / TILE);
    if (isSolidV(lCol, botRow) || isSolidV(rCol, botRow)) {
      cs.y = botRow * TILE - CHAR_H;  // snap so feet sit on top of the solid row
      cs.vy = 0;
    }
  } else if (cs.vy < 0) {
    // Rising: check the tile at the top of the character
    const topRow = Math.floor(cs.y / TILE);
    const lCol   = Math.floor(cs.x / TILE);
    const rCol   = Math.floor((cs.x + 15) / TILE);
    if (isSolidH(lCol, topRow) || isSolidH(rCol, topRow)) {
      cs.y = (topRow + 1) * TILE;
      cs.vy = 0;
    }
  }
  // Vertical bounds
  if (cs.y < TILE)                           { cs.y = TILE;                        cs.vy = 0; }
  if (cs.y > (MAP_H - 2) * TILE - CHAR_H)   { cs.y = (MAP_H - 2) * TILE - CHAR_H; cs.vy = 0; }

  // ── Walk animation ────────────────────────────────────────────────────────
  if (cs.vx !== 0) {
    if (++cs.walkTick >= 8) { cs.walkTick = 0; cs.walkFrame ^= 1; }
  } else {
    cs.walkFrame = 0;
    cs.walkTick  = 0;
  }
}

// ── Pixel / sprite drawing ────────────────────────────────────────────────────

function setPixel(x, y, r, g, b) {
  if (x < 0 || x >= SCREEN_W || y < 0 || y >= SCREEN_H) return;
  const i = (y * SCREEN_W + x) << 2;
  pixels[i] = r; pixels[i+1] = g; pixels[i+2] = b; pixels[i+3] = 255;
}

function fillRect(px, py, w, h, r, g, b) {
  for (let dy = 0; dy < h; dy++)
    for (let dx = 0; dx < w; dx++)
      setPixel(px + dx, py + dy, r, g, b);
}

// Draw one 8×8 sprite.
// ink pixels (bit=1) → ink colour; paper pixels (bit=0) → paper colour from the
// background tile at that position, matching authentic ZX Spectrum attribute behaviour.
// flipH mirrors the sprite horizontally.
function drawSprite(idx, px, py, inkR, inkG, inkB, flipH) {
  if (idx < 0 || idx >= SPRITES.length) return;
  const sprite = SPRITES[idx];
  // Look up the paper colour from the tile behind this sprite slot
  const tDef = TILE_DEF[tileAt(Math.floor(px / TILE), Math.floor(py / TILE))] || TILE_DEF.S;
  const [papR, papG, papB] = COLOURS[tDef.paper][0];
  for (let row = 0; row < 8; row++) {
    const byte = sprite[row];
    for (let col = 0; col < 8; col++) {
      const srcCol = flipH ? (7 - col) : col;
      if ((byte >> (7 - srcCol)) & 1) {
        setPixel(px + col, py + row, inkR, inkG, inkB);
      } else {
        setPixel(px + col, py + row, papR, papG, papB);
      }
    }
  }
}

// Draw a character as a 2×2 grid of 8×8 sprites = 16×16 px.
// Walk frame 0 uses sprites [base, base+1, base+2, base+3].
// Walk frame 1 uses the same indices +32 (alternate pose set).
function drawCharacter(cs, isActive) {
  const [inkR, inkG, inkB] = COLOURS[cs.inkColour][0];
  const flip   = cs.facing < 0;
  const px     = Math.round(cs.x);
  const py     = Math.round(cs.y);
  const offset = cs.walkFrame * 32;  // 0 or 32
  const b      = cs.spriteBase + offset;

  if (!flip) {
    drawSprite(b,     px,     py,     inkR, inkG, inkB, false);  // top-left
    drawSprite(b + 1, px + 8, py,     inkR, inkG, inkB, false);  // top-right
    drawSprite(b + 2, px,     py + 8, inkR, inkG, inkB, false);  // bottom-left
    drawSprite(b + 3, px + 8, py + 8, inkR, inkG, inkB, false);  // bottom-right
  } else {
    // Horizontal flip: swap left/right columns and mirror each sprite
    drawSprite(b + 1, px,     py,     inkR, inkG, inkB, true);
    drawSprite(b,     px + 8, py,     inkR, inkG, inkB, true);
    drawSprite(b + 3, px,     py + 8, inkR, inkG, inkB, true);
    drawSprite(b + 2, px + 8, py + 8, inkR, inkG, inkB, true);
  }

  // Two-pixel yellow dot above the active character
  if (isActive) {
    setPixel(px + 7, py - 3, 255, 255, 0);
    setPixel(px + 8, py - 3, 255, 255, 0);
  }
}

// ── Tile rendering ────────────────────────────────────────────────────────────

function drawTile(tx, ty) {
  const t   = tileAt(tx, ty);
  const def = TILE_DEF[t] || TILE_DEF.S;
  const [inkR, inkG, inkB] = COLOURS[def.ink][0];
  const [papR, papG, papB] = COLOURS[def.paper][0];
  const px  = tx * TILE;
  const py  = ty * TILE;

  if (t === 'W') {
    // Wall: solid ink colour with a subtle 1-px dark grid
    fillRect(px, py, 8, 8, inkR, inkG, inkB);
    setPixel(px,     py,     papR, papG, papB);
    setPixel(px + 7, py,     papR, papG, papB);
    setPixel(px,     py + 7, papR, papG, papB);
    setPixel(px + 7, py + 7, papR, papG, papB);
  } else if (t === 'P') {
    // Platform: yellow top pixel strip, black below
    fillRect(px, py,     8, 2, inkR, inkG, inkB);
    fillRect(px, py + 2, 8, 6, papR, papG, papB);
  } else {
    // Sky: solid paper colour (blue)
    fillRect(px, py, 8, 8, papR, papG, papB);
  }
}

// ── Item rendering ────────────────────────────────────────────────────────────

function drawItem(item) {
  if (item.carriedBy !== null) return;
  // Render as a bright 6×6 yellow square centred in the tile
  fillRect(item.x * TILE + 1, item.y * TILE + 1, 6, 6, 255, 255, 0);
}

// ── Main render ───────────────────────────────────────────────────────────────

function render() {
  // 1. Map tiles
  for (let ty = 0; ty < MAP_H; ty++)
    for (let tx = 0; tx < MAP_W; tx++)
      drawTile(tx, ty);

  // 2. Items (stub coloured squares)
  for (const item of ITEMS) drawItem(item);

  // 3. Inactive characters first, then active on top
  for (let i = 0; i < charState.length; i++)
    if (i !== activeChar) drawCharacter(charState[i], false);
  drawCharacter(charState[activeChar], true);

  ctx.putImageData(imageData, 0, 0);
}

// ── Game loop ─────────────────────────────────────────────────────────────────

function gameLoop() {
  if (!paused) {
    tick++;
    for (let i = 0; i < charState.length; i++)
      updateCharacter(charState[i], i === activeChar);

    // Puzzle hooks (stubs in Step 1)
    const ac = charState[activeChar];
    const tx = Math.floor((ac.x + 8) / TILE);
    const ty = Math.floor((ac.y + 4) / TILE);
    tryPickup(activeChar, tx, ty);
    tryUse(activeChar, tx, ty);
  }

  render();
  requestAnimationFrame(gameLoop);
}

gameLoop();
