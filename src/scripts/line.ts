import { connect, cubic, cumulative, firstPart, hits, lengthAt, pointAt, sCurve, settleKeys, splitBands, splitRun, trace, type Box, type Key, type Pt } from '../lib/polyline';
import { tipOn } from '../lib/palette';

/**
 * The page's one line. It leaves the headline's full stop, passes through every stop marked `data-line` in document
 * order (a drawing, a link to underline, the closing words) and ends under "Let's talk". How much of it is drawn
 * depends only on the scroll position, so scrolling back up takes it away again. It is cut at each section's edge into
 * separate small drawings, and those into short pieces, so a phone only redraws the piece being drawn. Only the part
 * reached so far is ever in the page: hiding the rest with stroke-dashoffset fails in Safari, which draws ahead of the tip.
 *
 * The same loop changes the background from one ground to the next (`data-ground`) and settles pictures into place
 * (`data-settle`). Without JS or with reduced motion none of this runs and the page shows finished.
 */
const SVG = 'http://www.w3.org/2000/svg';
/** The tip stays about this far down the screen. */
const TIP = 0.66;
/** A section's colour comes in once its top edge is this far down the screen (so its name is about half way). */
const SWAP = 0.3;
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const easeOut = (t: number) => 1 - (1 - t) ** 3;

interface Piece { pts: Pt[]; s0: number; s1: number }
interface Chunk { path: SVGPathElement; ground: string; top: number; pts: Pt[]; cum: number[]; from: number; to: number; shown: number }
const pathOf = (pts: Pt[], top: number) => 'M' + pts.map((p) => `${p.x.toFixed(1)} ${(p.y - top).toFixed(1)}`).join('L');

export function initLine(root: Document): () => void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const sections = [...root.querySelectorAll<HTMLElement>('[data-ground]')];
  const stops = [...root.querySelectorAll<HTMLElement | SVGSVGElement>('[data-line]')];
  const settlers = [...root.querySelectorAll<HTMLElement>('[data-settle]')];
  if (!sections.length || stops.length < 2) return () => {};
  const html = root.documentElement;
  html.classList.add('line-live');

  const tip = root.createElement('span');
  tip.className = 'line-tip';
  tip.setAttribute('aria-hidden', 'true');
  root.body.append(tip);
  const layers = sections.map((s) => {
    const svg = root.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'line-layer');
    svg.setAttribute('aria-hidden', 'true');
    s.prepend(svg);
    return svg;
  });

  let pts: Pt[] = [], cum: number[] = [0], keys: Key[] = [], chunks: Chunk[] = [];
  let grounds: { at: number; key: string; colour: string }[] = [];
  let settle: { el: HTMLElement; top: number; height: number; dx: number; turn: number }[] = [];
  let vh = innerHeight, intro = 0, hellos = 1.5, shown = -1, ground = '';

  const traced = new Map<Element, Pt[]>();
  const drawing = (el: Element) => traced.get(el) ?? traced.set(el, trace(el.querySelector('path')!.getAttribute('d')!, 3)).get(el)!;

  const build = () => {
    const t0 = performance.now();
    vh = innerHeight;
    settlers.forEach((el) => { el.style.transform = ''; });
    const y0 = scrollY, w = html.clientWidth;
    const page = (r: DOMRect): Box => ({ left: r.left, right: r.right, top: r.top + y0, bottom: r.bottom + y0 });
    const wide = w >= 768;

    // what the line must not cross: every line of text and every picture
    const boxes: Box[] = [], own = new Set<Box>();
    root.querySelectorAll<HTMLElement>('main [data-keep]').forEach((el) => {
      if (el.dataset.keep === 'box') { boxes.push(page(el.getBoundingClientRect())); return; }
      const range = root.createRange(), words = root.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = words.nextNode(); n; n = words.nextNode()) {
        const host = n.parentElement!.closest('[data-line]')?.getAttribute('data-line');
        if (host === 'start' || n.parentElement!.closest('.sr-only')) continue;
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) if (r.width > 1) { boxes.push(page(r)); if (host) own.add(boxes[boxes.length - 1]); }
      }
    });

    const gutter = wide ? Math.max(24, w * 0.025) : 11;
    const alleys = [w - gutter, gutter, w / 2];
    const pieces: Piece[] = [];
    let at: Pt | null = null, atS = 0;
    const go = (p: Pt[], s0: number, s1: number) => { pieces.push({ pts: p, s0, s1 }); at = p[p.length - 1]; atS = s1; };
    /** Runs on to `to`, arriving as the tip reaches it. */
    const run = (to: Pt) => { if (at) go(connect(at, to, boxes, alleys), atS, to.y - vh * TIP); };

    for (const el of stops) {
      const kind = el.getAttribute('data-line'), b = page(el.getBoundingClientRect());
      if (kind === 'start') {
        const s: Pt = { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 };
        const hero = page(sections[0].getBoundingClientRect());
        const next = stops[1];
        const isArt = next.getAttribute('data-line') === 'art';
        const n = page(next.getBoundingClientRect()), exitX = isArt ? n.left + (drawing(next)[0].x / 320) * (n.right - n.left) : 0;
        let p: Pt[];
        if (wide && isArt && n.top < hero.bottom) {
          // the drawing is right here in the opening: one turn down into it
          p = cubic(s, { x: s.x + (exitX - s.x) * 0.7, y: s.y }, { x: exitX, y: s.y }, { x: exitX, y: n.top - 2 });
        } else if (wide && isArt) {
          // one big loop in the hero's empty side, then straight down into the bulb's flex: the largest that clears the headline
          const top = hero.bottom - hero.top, cy = s.y - top * 0.02;
          const loop = (r: number, cx: number): Pt[] => {
            const k = r * 0.5523;
            return [
              ...cubic(s, { x: s.x + (cx - s.x) * 0.6, y: s.y + r * 0.5 }, { x: cx + r, y: cy + r * 1.5 }, { x: cx + r, y: cy }),
              ...cubic({ x: cx + r, y: cy }, { x: cx + r, y: cy - k }, { x: cx + k, y: cy - r }, { x: cx, y: cy - r }).slice(1),
              ...cubic({ x: cx, y: cy - r }, { x: cx - k, y: cy - r }, { x: cx - r, y: cy - k }, { x: cx - r, y: cy }).slice(1),
              ...cubic({ x: cx - r, y: cy }, { x: cx - r, y: cy + r * 1.7 }, { x: exitX, y: cy + r * 1.3 }, { x: exitX, y: Math.max(cy + r * 2.4, hero.bottom - 60) }).slice(1),
            ];
          };
          const words = boxes.filter((k) => k.top < hero.bottom);
          p = [];
          find: for (const size of [1, 0.88, 0.76, 0.64, 0.52]) {
            const r = Math.min(w * 0.095, top * 0.17) * size, far = w - gutter - r * 1.1;
            const near = Math.min(far, Math.max(exitX + r * 0.9, s.x + r * 2.2));
            for (const t of [0, 0.5, 1]) { p = loop(r, near + (far - near) * t); if (!hits(p.filter((q) => q.x > s.x + 40), words, 22)) break find; }
          }
        } else {
          const ax = w - gutter, drop = s.y + (wide ? 110 : 46);
          p = cubic(s, { x: s.x + (ax - s.x) * 0.6, y: s.y }, { x: ax, y: s.y + 4 }, { x: ax, y: drop });
          // down the margin past everything in the opening, unless the next stop is in the opening too
          if (page(next.getBoundingClientRect()).top > hero.bottom) {
            const bodyEnd = Math.max(drop, ...boxes.filter((k) => k.bottom < hero.bottom).map((k) => k.bottom)) + 14;
            p = [...p, ...sCurve({ x: ax, y: drop }, { x: ax, y: bodyEnd }).slice(1)];
          }
        }
        go(p, 0, Math.max(40, p[p.length - 1].y - vh * TIP));
      } else if (kind === 'art') {
        const k = (b.right - b.left) / 320;
        const art = drawing(el).map((q) => ({ x: b.left + q.x * k, y: b.top + q.y * k }));
        run(art[0]);
        go(art, atS, b.bottom - vh * TIP);
      } else if (kind === 'under') {
        // a small dip in from the left, under the words, and away down on the right
        const y = b.bottom + 1, lead = wide ? 34 : 18;
        const inAt: Pt = { x: b.left - lead, y: y - lead };
        run(inAt);
        go([
          ...cubic(inAt, { x: b.left - lead, y: y - 4 }, { x: b.left - lead * 0.5, y }, { x: b.left, y }),
          { x: b.right, y },
          ...cubic({ x: b.right, y }, { x: b.right + lead, y }, { x: b.right + lead, y: y + 10 }, { x: b.right + lead, y: y + lead }).slice(1),
        ], atS, y + lead - vh * (TIP - 0.1));
      } else if (kind === 'end') {
        const y = b.bottom + (b.bottom - b.top) * 0.05, lead = Math.min(40, b.left - 8);
        const inAt: Pt = { x: b.left - lead, y: y - lead };
        run(inAt);
        go([
          ...cubic(inAt, { x: b.left - lead, y: y - 4 }, { x: b.left - lead * 0.4, y }, { x: b.left + 10, y }),
          ...cubic({ x: b.left + 10, y }, { x: b.left + (b.right - b.left) * 0.35, y: y - 5 }, { x: b.left + (b.right - b.left) * 0.7, y: y + 6 }, { x: b.right + 16, y: y - 2 }).slice(1),
        ], atS, y - vh * 0.5);
      }
    }

    pts = pieces.flatMap((p, i) => (i ? p.pts.slice(1) : p.pts));
    cum = cumulative(pts);
    const max = Math.max(1, html.scrollHeight - vh);
    let len = 0, i = 0;
    const raw: Key[] = [];
    pieces.forEach((p, j) => {
      raw.push({ s: p.s0, len });
      i += p.pts.length - 1;
      len = cum[i];
      raw.push({ s: p.s1, len });
      void j;
    });
    // a first stretch is already drawn on arrival, so the line is seen before anyone scrolls
    keys = settleKeys(raw, max - 8, vh * 0.8);
    // (and a drawing that shares the opening with it is drawn straight away)
    const opens = stops[1].getAttribute('data-line') === 'art' && sections[0].contains(stops[1]);
    const hello = opens ? cum[pieces.slice(0, 3).reduce((n, p) => n + p.pts.length - 1, 0)] : cum[pieces[0].pts.length - 1] * (wide ? 0.62 : 0.55);
    hellos = opens ? 3 : 1.5;
    keys = keys.map((k) => ({ ...k, len: Math.max(k.len, hello) }));

    const tops = sections.map((s) => page(s.getBoundingClientRect()).top);
    layers.forEach((l) => l.replaceChildren());
    chunks = splitBands(pts, tops).flatMap((r) => splitRun(r)).map((r) => {
      const path = root.createElementNS(SVG, 'path');
      layers[r.band].append(path);
      return { path, ground: sections[r.band].dataset.ground!, top: tops[r.band], pts: r.pts, cum: cumulative(r.pts), from: r.from, to: r.to, shown: -1 };
    });

    const css = getComputedStyle(html);
    // the last sections may not be able to scroll that far: they change just before the page ends
    grounds = sections.map((s, k) => ({ at: Math.min(tops[k] - vh * SWAP, max - 40), key: s.dataset.ground!, colour: css.getPropertyValue(`--g-${s.dataset.ground}`).trim() }))
      .filter((g) => g.colour);
    settle = settlers.map((el) => {
      const b = page(el.getBoundingClientRect());
      const side = (b.left + b.right) / 2 < w / 2 ? -1 : 1, big = el.dataset.settle === 'photo';
      return { el, top: b.top, height: b.bottom - b.top, dx: big ? side * (wide ? 90 : 30) : 0, turn: big ? side * (wide ? 5 : 3) : 0 };
    });
    (window as any).__line = { ms: performance.now() - t0, pts, keys, cum, boxes: boxes.filter((b) => !own.has(b)) }; // read by the route checks in scripts/line-check.mjs
    shown = -1;
    ground = '';
  };

  const paint = (s: number) => {
    const len = lengthAt(keys, s) * intro;
    if (Math.abs(len - shown) > 0.3) {
      shown = len;
      for (const c of chunks) {
        const v = Math.min(c.to, Math.max(c.from, len));
        if (v === c.shown) continue;
        c.shown = v;
        if (v > c.from) c.path.setAttribute('d', pathOf(v >= c.to ? c.pts : firstPart(c.pts, c.cum, v - c.from), c.top));
        else c.path.removeAttribute('d');
      }
      const p = pointAt(pts, cum, len);
      tip.style.transform = `translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,0)`;
    }
    // the colour changes once the new section fills most of the screen (the fade itself is in global.css: it
    // runs on the clock, not the scroll, so no one can stop on a muddy half-way colour). The tip matches the colour shown.
    let now = grounds[0];
    for (const g of grounds) if (s >= g.at) now = g;
    if (now && now.colour !== ground) { ground = now.colour; html.style.setProperty('--ground', now.colour); tip.style.backgroundColor = tipOn(now.key); }
    for (const e of settle) {
      const p = easeOut(clamp01((s + vh - e.top) / Math.min(vh * 0.8, e.height + vh * 0.2)));
      const r = 1 - p;
      e.el.style.transform = r < 0.001 ? '' : `translate3d(${(e.dx * r).toFixed(1)}px,${((e.dx ? 120 : 44) * r).toFixed(1)}px,0) rotate(${(e.turn * r).toFixed(2)}deg)`;
    }
  };

  let smooth = scrollY, raf = 0, last = 0;
  const frame = (t: number) => {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    const gap = scrollY - smooth;
    smooth = Math.abs(gap) > vh * 2 || Math.abs(gap) < 0.4 ? scrollY : smooth + gap * (1 - Math.exp(-dt / 0.07));
    if (intro < 1) intro = Math.min(1, intro + dt / hellos);
    const real = intro;
    intro = easeOut(real);
    paint(smooth);
    intro = real;
    raf = smooth === scrollY && intro === 1 ? 0 : requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  let width = innerWidth, height = html.scrollHeight;
  const rebuild = () => { width = innerWidth; build(); height = html.scrollHeight; wake(); };
  // a phone's address bar changes the height as it hides; only a real change of layout re-measures
  const watch = new ResizeObserver(() => { if (innerWidth !== width || Math.abs(html.scrollHeight - height) > 2) rebuild(); });
  rebuild();
  watch.observe(root.body);
  root.fonts?.ready.then(rebuild);
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', wake);
  return () => {
    cancelAnimationFrame(raf);
    watch.disconnect();
    removeEventListener('scroll', wake);
    removeEventListener('resize', wake);
  };
}
