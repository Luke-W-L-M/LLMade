import { describe, expect, test } from 'vitest';
import { telLink, waLink } from '../../src/lib/contact';

describe('waLink', () => {
  test('converts a UK mobile to the digits-only wa.me format', () => {
    expect(waLink('07392 300740')).toBe('https://wa.me/447392300740');
  });

  test('appends URL-encoded prefilled text', () => {
    expect(waLink('07392 300740', 'Hi Luke')).toBe('https://wa.me/447392300740?text=Hi%20Luke');
  });
});

describe('telLink', () => {
  test('converts a UK mobile to an international tel: link', () => {
    expect(telLink('07392 300740')).toBe('tel:+447392300740');
  });
});
