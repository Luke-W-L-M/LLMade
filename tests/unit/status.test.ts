import { describe, expect, test } from 'vitest';
import { badgeText } from '../../src/lib/status';

describe('badgeText', () => {
  test('maps each status to its badge wording', () => {
    expect(badgeText('live')).toBe('Live');
    expect(badgeText('in-progress')).toBe('In progress');
    expect(badgeText('concept')).toBe('Concept build');
  });

  test('uses the status note for a coming project', () => {
    expect(badgeText('coming', 'Launching spring 2027')).toBe('Launching spring 2027');
  });

  test('throws when a coming project has no note saying when', () => {
    expect(() => badgeText('coming')).toThrow();
  });
});
