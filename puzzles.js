// Puzzle system — STUB for Step 1.
// Step 2 replaces this file with real items, spots, and win conditions.
// Engine calls tryPickup / tryUse each tick; engine code never changes.

export const ITEMS = [
  { id: 0, name: 'item_a', x:  5, y: 20, carriedBy: null },
  { id: 1, name: 'item_b', x: 10, y: 20, carriedBy: null },
  { id: 2, name: 'item_c', x: 18, y: 20, carriedBy: null },
  { id: 3, name: 'item_d', x: 22, y: 20, carriedBy: null },
  { id: 4, name: 'item_e', x: 26, y: 20, carriedBy: null },
];

export const PUZZLE_SPOTS = [
  { id: 0, x:  3, y: 20, requiresItem: 1, solved: false },
  { id: 1, x:  8, y: 20, requiresItem: 2, solved: false },
  { id: 2, x: 15, y: 20, requiresItem: 3, solved: false },
  { id: 3, x: 20, y: 20, requiresItem: 4, solved: false },
  { id: 4, x: 28, y: 20, requiresItem: 0, solved: false },
];

// Called by engine when the active character walks over an item tile.
export function tryPickup(characterId, tileX, tileY) { /* stub */ }

// Called by engine when the active character walks over a puzzle-spot tile.
export function tryUse(characterId, tileX, tileY) { /* stub */ }
