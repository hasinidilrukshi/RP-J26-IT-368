/** Geo helpers used by the "along route" endpoints for the Flutter route planner. */

const R = 6371000; // earth radius (m)
const toRad = (d) => (d * Math.PI) / 180;

/** Haversine distance in meters between [lat,lng] points */
export function distance(a, b) {
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Approx distance (m) from point p to segment a-b (equirectangular projection, fine for short segments) */
function pointToSegment(p, a, b) {
  const lat0 = toRad(p[0]);
  const proj = (q) => [toRad(q[1]) * Math.cos(lat0) * R, toRad(q[0]) * R];
  const [px, py] = proj(p);
  const [ax, ay] = proj(a);
  const [bx, by] = proj(b);
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

/** Minimum distance (m) from point to a polyline of [lat,lng] points */
export function distanceToRoute(point, path) {
  if (path.length === 1) return distance(point, path[0]);
  let min = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    min = Math.min(min, pointToSegment(point, path[i], path[i + 1]));
  }
  return min;
}

/** Bounding box of a path padded by `meters` – used to pre-filter in MongoDB */
export function paddedBox(path, meters) {
  const lats = path.map((p) => p[0]);
  const lngs = path.map((p) => p[1]);
  const padLat = meters / 111320;
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const padLng = meters / (111320 * Math.max(Math.cos(toRad(midLat)), 0.01));
  return [
    [Math.min(...lngs) - padLng, Math.min(...lats) - padLat], // bottom-left [lng,lat]
    [Math.max(...lngs) + padLng, Math.max(...lats) + padLat], // top-right
  ];
}

/** Validates & normalises a route path: [[lat,lng], ...] */
export function parsePath(path) {
  if (!Array.isArray(path) || path.length === 0) return null;
  const clean = path
    .map((p) => (Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [Number(p.lat), Number(p.lng)]))
    .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
  return clean.length ? clean : null;
}
