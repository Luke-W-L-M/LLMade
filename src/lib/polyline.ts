/** Pure geometry for the page's one line (src/scripts/line.ts): points in, points out, no DOM. */
export interface Pt { x: number; y: number }
export interface Box { left: number; right: number; top: number; bottom: number }

/** Running length along a polyline: cum[i] is the distance from the first point to point i. */
export function cumulative(pts: Pt[]): number[] {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  return cum;
}

/** The point a distance `len` along a polyline (clamped to its ends). */
export function pointAt(pts: Pt[], cum: number[], len: number): Pt {
  if (pts.length < 2) return pts[0] ?? { x: 0, y: 0 };
  const L = Math.min(Math.max(len, 0), cum[cum.length - 1]);
  let lo = 0, hi = cum.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (cum[mid] <= L) lo = mid; else hi = mid - 1;
  }
  const seg = cum[lo + 1] - cum[lo];
  const t = seg > 0 ? (L - cum[lo]) / seg : 0;
  return { x: pts[lo].x + (pts[lo + 1].x - pts[lo].x) * t, y: pts[lo].y + (pts[lo + 1].y - pts[lo].y) * t };
}

/** A cubic curve as points roughly `step` apart. */
export function cubic(a: Pt, c1: Pt, c2: Pt, b: Pt, step = 5): Pt[] {
  const rough = Math.hypot(c1.x - a.x, c1.y - a.y) + Math.hypot(c2.x - c1.x, c2.y - c1.y) + Math.hypot(b.x - c2.x, b.y - c2.y);
  const n = Math.max(2, Math.ceil(rough / step));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t;
    const k0 = u * u * u, k1 = 3 * u * u * t, k2 = 3 * u * t * t, k3 = t * t * t;
    return { x: k0 * a.x + k1 * c1.x + k2 * c2.x + k3 * b.x, y: k0 * a.y + k1 * c1.y + k2 * c2.y + k3 * b.y };
  });
}

/**
 * A path drawing as points. Reads absolute M, L, H, V and C only, which is all LineArt.astro uses: the browser's own
 * getPointAtLength took most of a second over the three drawings.
 */
export function trace(d: string, step = 5): Pt[] {
  const out: Pt[] = [];
  for (const [, c, rest] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const n = (rest.match(/-?[\d.]+/g) ?? []).map(Number);
    const at = out[out.length - 1];
    if (c === 'H') for (const x of n) out.push({ x, y: at.y });
    else if (c === 'V') for (const y of n) out.push({ x: at.x, y });
    else if (c === 'M' || c === 'L') for (let i = 0; i < n.length; i += 2) out.push({ x: n[i], y: n[i + 1] });
    else if (c === 'C') for (let i = 0; i < n.length; i += 6) out.push(...cubic(out[out.length - 1], { x: n[i], y: n[i + 1] }, { x: n[i + 2], y: n[i + 3] }, { x: n[i + 4], y: n[i + 5] }, step).slice(1));
    else throw new Error(`trace() cannot read the path command "${c}"`);
  }
  return out;
}

/** Leaves `a` heading down and arrives at `b` heading down, without ever going above `a` or below `b`. */
export function sCurve(a: Pt, b: Pt): Pt[] {
  const k = Math.max(0, b.y - a.y) * 0.62;
  return cubic(a, { x: a.x, y: a.y + k }, { x: b.x, y: b.y - k }, b);
}

/** How many of the points fall inside any box grown by `pad`; stops counting at `enough`. */
export function hits(pts: Pt[], boxes: Box[], pad = 0, enough = Infinity): number {
  let n = 0;
  for (const p of pts) if (boxes.some((b) => p.x > b.left - pad && p.x < b.right + pad && p.y > b.top - pad && p.y < b.bottom + pad) && ++n >= enough) break;
  return n;
}

/** Straight down from `a` for `drop`, then one sweep to `b`: lets the line clear whatever is beside it before it turns. */
const fall = (a: Pt, b: Pt, drop: number): Pt[] => (drop > 0 ? [...sCurve(a, { x: a.x, y: a.y + drop }), ...sCurve({ x: a.x, y: a.y + drop }, b).slice(1)] : sCurve(a, b));

/**
 * Joins two points round the things it must not cross: one sweep if that is clear, otherwise down whichever alley
 * (an x to run straight down) touches least, taking the earlier alley when they tie.
 */
export function connect(a: Pt, b: Pt, boxes: Box[], alleys: number[], pad = 12): Pt[] {
  const near = boxes.filter((k) => k.bottom + pad > a.y && k.top - pad < b.y);
  const direct = sCurve(a, b);
  let best = direct, least = hits(direct, near, pad);
  if (!least) return direct;
  const H = b.y - a.y;
  const take = (pts: Pt[]) => {
    const h = hits(pts, near, pad, least);
    if (h < least) { best = pts; least = h; }
    return !h;
  };
  const drops = [0, 0.2, 0.35, 0.5, 0.65, 0.8];
  for (const d of drops.slice(1)) if (take(fall(a, b, H * d))) return best;
  for (const d of drops) for (const x of alleys) for (const turn of [160, 90, 50, 28]) {
    const left = H * (1 - d), r = Math.min(turn, left / 2);
    const end = { x, y: b.y - r };
    if (take([...fall(a, { x, y: a.y + H * d + r }, H * d), ...sCurve({ x, y: a.y + H * d + r }, end).slice(1), ...sCurve(end, b).slice(1)])) return best;
  }
  return best;
}

export interface Run { band: number; from: number; to: number; pts: Pt[] }
/** Cuts a line into runs, one for each stretch inside one section. `edges` are the sections' tops, ascending. */
export function splitBands(pts: Pt[], edges: number[]): Run[] {
  if (pts.length < 2) return [];
  const bandOf = (y: number) => { let i = 0; while (i < edges.length - 1 && y >= edges[i + 1]) i++; return i; };
  const runs: Run[] = [];
  let len = 0;
  let run: Run = { band: bandOf(pts[0].y), from: 0, to: 0, pts: [pts[0]] };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const band = bandOf(b.y), d = Math.hypot(b.x - a.x, b.y - a.y);
    while (band !== run.band) {
      const next = run.band + Math.sign(band - run.band);
      const edge = edges[Math.max(next, run.band)];
      const t = b.y === a.y ? 0 : (edge - a.y) / (b.y - a.y);
      const cut = { x: a.x + (b.x - a.x) * t, y: edge };
      run.pts.push(cut);
      run.to = len + d * t;
      runs.push(run);
      run = { band: next, from: run.to, to: run.to, pts: [cut] };
    }
    run.pts.push(b);
    len += d;
    run.to = len;
  }
  runs.push(run);
  return runs;
}

/** Cuts a run into shorter ones of at most `size` points, end to end, so drawing the tip only touches a short piece. */
export function splitRun(run: Run, size = 60): Run[] {
  const cum = cumulative(run.pts), out: Run[] = [];
  for (let i = 0; i < run.pts.length - 1; i += size) {
    const j = Math.min(i + size, run.pts.length - 1);
    out.push({ band: run.band, from: run.from + cum[i], to: j === run.pts.length - 1 ? run.to : run.from + cum[j], pts: run.pts.slice(i, j + 1) });
  }
  return out;
}

/** The first `len` of a polyline. */
export function firstPart(pts: Pt[], cum: number[], len: number): Pt[] {
  if (len >= cum[cum.length - 1]) return pts;
  return [...pts.filter((_, i) => cum[i] < len), pointAt(pts, cum, len)];
}

export interface Key { s: number; len: number }
/**
 * Makes a scroll → drawn length table usable: scroll never steps backwards, and the line always finishes before the
 * page runs out of scroll (the last `span` px of keys are squeezed to fit).
 */
export function settleKeys(keys: Key[], max: number, span: number): Key[] {
  const out: Key[] = [];
  for (const k of keys) out.push({ s: Math.max(k.s, out.at(-1)?.s ?? 0), len: Math.max(k.len, out.at(-1)?.len ?? 0) });
  const end = out.at(-1)?.s ?? 0;
  if (end > max) {
    const from = Math.max(0, max - span);
    for (const k of out) if (k.s > from) k.s = from + ((k.s - from) / (end - from)) * (max - from);
  }
  return out;
}

/** The drawn length at scroll `s`. */
export function lengthAt(keys: Key[], s: number): number {
  if (!keys.length) return 0;
  if (s <= keys[0].s) return keys[0].len;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1], b = keys[i];
    if (s < b.s) return a.len + ((s - a.s) / (b.s - a.s)) * (b.len - a.len);
  }
  return keys.at(-1)!.len;
}
