interface RoutePath { pts: number[][]; _g?: { seg: number[]; L: number } }

function routeGeo(r: RoutePath) { if (r._g) return r._g; const seg = []; let L = 0; for (let i = 1; i < r.pts.length; i++) { const d = Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]); seg.push(d); L += d; } r._g = { seg, L }; return r._g; }
export function posAt(r: RoutePath, t: number) {
  const { seg, L } = routeGeo(r); let target = Math.max(0, Math.min(1, t)) * L;
  for (let i = 0; i < seg.length; i++) {
    if (target <= seg[i] || i === seg.length - 1) { const f = seg[i] ? Math.min(1, target / seg[i]) : 0; const a = r.pts[i], b = r.pts[i + 1]; return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, ang: Math.atan2(b[1] - a[1], b[0] - a[0]), i }; }
    target -= seg[i];
  }
  return { x: r.pts[0][0], y: r.pts[0][1], ang: 0, i: 0 };
}
export function subPts(r: RoutePath, t: number) { const p = posAt(r, t); const out = r.pts.slice(0, p.i + 1).map(q => q.join(',')); out.push(`${p.x},${p.y}`); return out.join(' '); }
