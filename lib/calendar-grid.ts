export type MonthCursor = { year: number; month: number }; // month is 0-11, UTC-based

const GRID_CELL_COUNT = 42;

export function addMonths(cursor: MonthCursor, delta: number): MonthCursor {
  const d = new Date(Date.UTC(cursor.year, cursor.month + delta, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}

export function dateKey(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** 6-week (42-cell) UTC month grid, starting from the Sunday on/before the 1st. */
export function buildMonthGrid(year: number, month: number): Date[] {
  const first = new Date(Date.UTC(year, month, 1));
  const gridStart = new Date(first);
  gridStart.setUTCDate(gridStart.getUTCDate() - first.getUTCDay());

  return Array.from({ length: GRID_CELL_COUNT }, (_, i) => {
    const d = new Date(gridStart);
    d.setUTCDate(d.getUTCDate() + i);
    return d;
  });
}
