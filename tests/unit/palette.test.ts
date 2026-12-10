import { describe, expect, test } from 'vitest';
import { black, grounds, heroLine, orange, tipOn, white } from '../../src/lib/palette';

function lum(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

/** What the browser shows part-way through a fade. */
const mix = (a: string, b: string, t: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

describe('palette', () => {
  test('the opening: text, line and orange all show on black', () => {
    expect(contrast(white, black)).toBeGreaterThanOrEqual(7);
    expect(contrast(heroLine, black)).toBeGreaterThanOrEqual(3);
    expect(contrast(orange, black)).toBeGreaterThanOrEqual(3);
  });
  test('black text is readable on every ground, and all the way through every fade', () => {
    const g = Object.values(grounds);
    for (const a of g) for (const b of g) for (const t of [0, 0.25, 0.5, 0.75]) {
      expect(contrast(black, mix(a, b, t)), `${a} to ${b} at ${t}`).toBeGreaterThanOrEqual(5);
    }
  });
  test('the tip of the line shows on every ground', () => {
    for (const [k, g] of Object.entries(grounds)) expect(contrast(tipOn(k), g), k).toBeGreaterThanOrEqual(1.7);
  });
});
