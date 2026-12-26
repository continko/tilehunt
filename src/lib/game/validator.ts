const GRID_SIZE = 4;
const TOTAL_TILES = GRID_SIZE * GRID_SIZE;

export function isAdjacent(a: number, b: number, size = GRID_SIZE): boolean {
  if (a < 0 || b < 0 || a === b) return false;
  const r1 = Math.floor(a / size);
  const c1 = a % size;
  const r2 = Math.floor(b / size);
  const c2 = b % size;
  return Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1;
}

export function isValidPath(path: number[], size = GRID_SIZE): boolean {
  const maxIndex = size * size;
  if (path.length < 3 || path.length > maxIndex) return false;

  const seen = new Set<number>();
  for (let i = 0; i < path.length; i += 1) {
    const idx = path[i];
    if (!Number.isInteger(idx) || idx < 0 || idx >= maxIndex) return false;
    if (seen.has(idx)) return false;
    seen.add(idx);

    if (i > 0 && !isAdjacent(path[i - 1], idx, size)) {
      return false;
    }
  }

  return true;
}

export function wordFromPath(board: string, path: number[]): string {
  const normalized = board.toUpperCase();
  return path
    .map((idx) => (idx >= 0 && idx < TOTAL_TILES ? normalized[idx] ?? "" : ""))
    .join("");
}

export function scoreWord(length: number): number {
  if (length < 3) return 0;
  if (length === 3) return 100;
  if (length === 4) return 400;
  if (length === 5) return 800;
  if (length === 6) return 1400;
  if (length === 7) return 1800;
  return 2200 + (length - 8) * 400;
}