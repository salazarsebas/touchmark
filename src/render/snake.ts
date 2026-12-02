export interface Point {
  x: number;
  y: number;
}

export interface SnakePlan {
  /** Turning points of the path, starting and ending at the top-left cell. Consecutive points share an axis. */
  points: Point[];
  /** Cell-to-cell moves along the whole path. */
  steps: number;
  /** For every active cell ("x,y"), the step at which the snake's head reaches it. */
  eatenAt: Record<string, number>;
  /** Cumulative step count at each turning point, parallel to `points`. */
  at: number[];
}

/**
 * Plans a snake that eats every active cell of a contribution grid.
 * Greedy nearest-cell tour with Manhattan moves (horizontal, then vertical), then a return to the start
 * so the animation loops without jumping. Deterministic for a given grid.
 */
export function planSnake(levels: number[][]): SnakePlan {
  const remaining = new Set<string>();
  levels.forEach((col, x) => col.forEach((l, y) => l > 0 && remaining.add(`${x},${y}`)));
  if (remaining.size === 0) return { points: [], steps: 0, eatenAt: {}, at: [] };

  const eatenAt: Record<string, number> = {};
  const points: Point[] = [{ x: 0, y: 0 }];
  const at: number[] = [0];
  let cur: Point = { x: 0, y: 0 };
  let steps = 0;

  const eat = (p: Point) => {
    const k = `${p.x},${p.y}`;
    if (remaining.delete(k)) eatenAt[k] = steps;
  };
  const walk = (to: Point) => {
    for (const axis of ["x", "y"] as const) {
      if (cur[axis] === to[axis]) continue;
      const dir = Math.sign(to[axis] - cur[axis]);
      while (cur[axis] !== to[axis]) {
        cur = { ...cur, [axis]: cur[axis] + dir };
        steps++;
        eat(cur);
      }
      points.push({ ...cur });
      at.push(steps);
    }
  };

  eat(cur);
  while (remaining.size) {
    let best: Point | null = null;
    let bestD = Infinity;
    for (const k of remaining) {
      const [x, y] = k.split(",").map(Number) as [number, number];
      const d = Math.abs(x - cur.x) + Math.abs(y - cur.y);
      if (d < bestD || (d === bestD && best && (x < best.x || (x === best.x && y < best.y)))) {
        best = { x, y };
        bestD = d;
      }
    }
    walk(best!);
  }
  walk({ x: 0, y: 0 });
  if (points.length === 1) {
    points.push({ x: 0, y: 0 });
    at.push(0);
  }
  return { points, steps, eatenAt, at };
}
