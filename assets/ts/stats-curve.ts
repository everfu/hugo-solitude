type Point = { x: number; y: number };

/** A cubic through successive observations, with no overshoot at local extrema. */
export function statsCurve(points: Point[]): string {
  if (!points.length) return "";
  let path = `M ${points[0].x} ${points[0].y}`;
  const slopes = points.slice(1).map((point, i) =>
    (point.y - points[i].y) / (point.x - points[i].x)
  );
  const tangent = (i: number) => {
    if (i === 0) return slopes[0];
    if (i === slopes.length) return slopes[i - 1];
    const before = slopes[i - 1];
    const after = slopes[i];
    return before * after > 0 ? 2 * before * after / (before + after) : 0;
  };

  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const handle = (b.x - a.x) / 3;
    path += ` C ${a.x + handle} ${a.y + tangent(i - 1) * handle}, ${b.x - handle} ${b.y - tangent(i) * handle}, ${b.x} ${b.y}`;
  }
  return path;
}
