import { columnCapacity, placeIcons, slotToXY } from "./iconLayout";

describe("columnCapacity", () => {
  test("fits as many icons as the height allows", () => {
    // icon 90px tall, 10px gap. 3 icons = 90*3 + 10*2 = 290 <= 300.
    expect(columnCapacity(300, 90, 10)).toBe(3);
  });

  test("counts an exact fit (no trailing gap needed after the last icon)", () => {
    // 3 icons exactly: 90*3 + 10*2 = 290.
    expect(columnCapacity(290, 90, 10)).toBe(3);
    // One pixel short of a 4th icon's gap+height stays at 3.
    expect(columnCapacity(389, 90, 10)).toBe(3);
    // Exactly enough for a 4th: 90*4 + 10*3 = 390.
    expect(columnCapacity(390, 90, 10)).toBe(4);
  });

  test("never returns less than one, even when nothing fits", () => {
    expect(columnCapacity(10, 90, 10)).toBe(1);
    expect(columnCapacity(0, 90, 10)).toBe(1);
  });

  test("guards against bad inputs", () => {
    expect(columnCapacity(300, 0, 10)).toBe(1);
    expect(columnCapacity(300, -5, 10)).toBe(1);
    expect(columnCapacity(-1, 90, 10)).toBe(1);
  });
});

describe("placeIcons", () => {
  test("single column when everything fits in one column", () => {
    const slots = placeIcons(3, 5);
    expect(slots).toEqual([
      { col: 0, row: 0 },
      { col: 0, row: 1 },
      { col: 0, row: 2 },
    ]);
  });

  test("wraps into a new column once the current one is full", () => {
    // capacity 3 -> first 3 in col 0, next 3 in col 1, etc.
    const slots = placeIcons(7, 3);
    expect(slots).toEqual([
      { col: 0, row: 0 },
      { col: 0, row: 1 },
      { col: 0, row: 2 },
      { col: 1, row: 0 },
      { col: 1, row: 1 },
      { col: 1, row: 2 },
      { col: 2, row: 0 },
    ]);
  });

  test("partially-filled final column places remaining icons top-to-bottom", () => {
    const slots = placeIcons(5, 4); // 4 in col 0, 1 in col 1
    expect(slots[3]).toEqual({ col: 0, row: 3 });
    expect(slots[4]).toEqual({ col: 1, row: 0 });
    const lastCol = slots.filter((s) => s.col === 1);
    expect(lastCol).toHaveLength(1);
  });

  test("is deterministic — same inputs yield identical slots", () => {
    expect(placeIcons(9, 4)).toEqual(placeIcons(9, 4));
  });

  test("treats a non-positive capacity as a single column", () => {
    expect(placeIcons(2, 0)).toEqual([
      { col: 0, row: 0 },
      { col: 1, row: 0 },
    ]);
  });

  test("empty when there are no icons", () => {
    expect(placeIcons(0, 5)).toEqual([]);
  });
});

describe("slotToXY", () => {
  const metrics = { iconWidth: 100, iconHeight: 90, colGap: 10, rowGap: 6 };

  test("row advances by icon height + row gap", () => {
    expect(slotToXY({ col: 0, row: 2 }, metrics)).toEqual({ x: 0, y: 192 });
  });

  test("column advances by icon width + column gap", () => {
    expect(slotToXY({ col: 2, row: 0 }, metrics)).toEqual({ x: 220, y: 0 });
  });

  test("no overlap: adjacent slots never share coordinates", () => {
    const a = slotToXY({ col: 0, row: 0 }, metrics);
    const b = slotToXY({ col: 0, row: 1 }, metrics);
    const c = slotToXY({ col: 1, row: 0 }, metrics);
    expect(a).not.toEqual(b);
    expect(a).not.toEqual(c);
    expect(b.y - a.y).toBeGreaterThanOrEqual(metrics.iconHeight);
    expect(c.x - a.x).toBeGreaterThanOrEqual(metrics.iconWidth);
  });
});
