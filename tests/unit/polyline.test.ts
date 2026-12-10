import { describe, expect, it } from 'vitest';
import { connect, cumulative, firstPart, hits, lengthAt, pointAt, sCurve, settleKeys, splitBands, splitRun, trace } from '../../src/lib/polyline';

describe('walking a polyline', () => {
  const pts = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }];
  const cum = cumulative(pts);
  it('finds the point a distance along, round corners and clamped at the ends', () => {
    expect(cum).toEqual([0, 100, 150]);
    expect(pointAt(pts, cum, 40)).toEqual({ x: 40, y: 0 });
    expect(pointAt(pts, cum, 125)).toEqual({ x: 100, y: 25 });
    expect(pointAt(pts, cum, -5)).toEqual({ x: 0, y: 0 });
    expect(pointAt(pts, cum, 999)).toEqual({ x: 100, y: 50 });
  });
});

describe('connect', () => {
  const a = { x: 500, y: 0 }, b = { x: 100, y: 800 };
  it('takes one sweep when nothing is in the way', () => {
    expect(connect(a, b, [], [20])).toEqual(sCurve(a, b));
  });
  it('goes round text down a clear alley', () => {
    const text = [{ left: 60, right: 560, top: 200, bottom: 600 }];
    const pts = connect(a, b, text, [300, 20]);
    expect(hits(sCurve(a, b), text, 12)).toBeGreaterThan(0);
    expect(hits(pts, text, 12)).toBe(0);
    expect(pts[0]).toEqual(a);
    expect(pts.at(-1)!.x).toBeCloseTo(b.x);
  });
  it('a sweep never leaves the space between its two ends', () => {
    for (const p of sCurve(a, b)) { expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThanOrEqual(800); }
  });
});

describe('splitBands', () => {
  it('cuts the line exactly at each section edge and keeps its full length', () => {
    const runs = splitBands([{ x: 0, y: 0 }, { x: 0, y: 250 }], [0, 100, 200]);
    expect(runs.map((r) => [r.band, r.from, r.to])).toEqual([[0, 0, 100], [1, 100, 200], [2, 200, 250]]);
    expect(runs[1].pts[0]).toEqual({ x: 0, y: 100 });
  });
  it('copes with a line that loops back over an edge', () => {
    const runs = splitBands([{ x: 0, y: 90 }, { x: 0, y: 110 }, { x: 10, y: 110 }, { x: 10, y: 90 }], [0, 100]);
    expect(runs.map((r) => r.band)).toEqual([0, 1, 0]);
    expect(runs.at(-1)!.to).toBeCloseTo(50);
  });
});

describe('scroll to drawn length', () => {
  it('never goes backwards, and finishes before the page does', () => {
    const keys = settleKeys([{ s: -50, len: 0 }, { s: 100, len: 200 }, { s: 80, len: 400 }, { s: 1200, len: 900 }], 1000, 500);
    let prev = -1;
    for (let s = 0; s <= 1000; s += 10) { const l = lengthAt(keys, s); expect(l).toBeGreaterThanOrEqual(prev); prev = l; }
    expect(lengthAt(keys, 1000)).toBe(900);
  });
  it('gives the same length for a scroll position whichever way you arrive', () => {
    const keys = settleKeys([{ s: 0, len: 10 }, { s: 100, len: 110 }], 500, 100);
    expect(lengthAt(keys, 50)).toBe(60);
  });
});

describe('trace', () => {
  it('follows straight runs and curves to their exact ends', () => {
    const pts = trace('M10 0V20H40L50 30C50 60 80 60 80 30');
    expect(pts.slice(0, 4)).toEqual([{ x: 10, y: 0 }, { x: 10, y: 20 }, { x: 40, y: 20 }, { x: 50, y: 30 }]);
    expect(pts.at(-1)).toEqual({ x: 80, y: 30 });
    expect(Math.max(...pts.map((p) => p.y))).toBeCloseTo(52.5, 0);
  });
  it('refuses a command it cannot draw', () => expect(() => trace('M0 0A5 5 0 0 0 10 10')).toThrow());
});

describe('drawing only what has been reached', () => {
  const pts = trace('M0 0V100H100V200H0');
  it('stops exactly at the tip', () => {
    const cum = cumulative(pts);
    expect(firstPart(pts, cum, 150)).toEqual([{ x: 0, y: 0 }, { x: 0, y: 100 }, { x: 50, y: 100 }]);
    expect(firstPart(pts, cum, 400)).toEqual(pts);
  });
  it('cuts a run into short pieces with no gaps', () => {
    const parts = splitRun({ band: 2, from: 10, to: 410, pts }, 3);
    expect(parts.map((p) => [p.from, p.to])).toEqual([[10, 310], [310, 410]]);
    expect(parts[1].pts[0]).toEqual(parts[0].pts.at(-1));
    expect(parts.every((p) => p.band === 2)).toBe(true);
  });
});
