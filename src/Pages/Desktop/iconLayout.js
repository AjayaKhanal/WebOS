// Pure, deterministic helpers for arranging desktop icons into vertical
// columns that wrap into a new column once the current one runs out of
// vertical space — the classic OS desktop behaviour.
//
// These functions are intentionally free of DOM / React so the wrap logic can
// be unit-tested in isolation (see iconLayout.test.js). The Desktop component
// feeds them measured pixel values and renders the resulting slots.

// How many icons fit in a single column.
//
// `n` icons stacked with `rowGap` between them occupy:
//     n * iconHeight + (n - 1) * rowGap   pixels
// We want the largest `n` with that height <= availableHeight, which solves to
//     n <= (availableHeight + rowGap) / (iconHeight + rowGap)
//
// Always returns at least 1: even a desktop too short for a full icon should
// still place one per column rather than dividing by producing zero (which
// would make placeIcons loop forever / put everything in column 0).
export const columnCapacity = (availableHeight, iconHeight, rowGap) => {
  if (!(iconHeight > 0) || !(availableHeight > 0)) return 1;
  const n = Math.floor((availableHeight + rowGap) / (iconHeight + rowGap));
  return Math.max(1, n);
};

// Assign every icon index a { col, row } slot, filling each column top-to-
// bottom before starting the next column to the right. Index `i` always maps
// to the same slot for a given capacity, so the layout is stable between
// refreshes and re-renders.
export const placeIcons = (count, capacity) => {
  const cap = Math.max(1, capacity);
  const slots = [];
  for (let i = 0; i < count; i++) {
    slots.push({ col: Math.floor(i / cap), row: i % cap });
  }
  return slots;
};

// Convert a { col, row } slot to absolute pixel coordinates within the icon
// layer. `iconWidth`/`iconHeight` are the icons' rendered border-box sizes;
// `colGap`/`rowGap` are the spacing between columns and rows respectively.
export const slotToXY = (slot, { iconWidth, iconHeight, colGap, rowGap }) => ({
  x: slot.col * (iconWidth + colGap),
  y: slot.row * (iconHeight + rowGap),
});
