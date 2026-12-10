import { expect, test } from 'vitest';
import { resolveSiteUrl } from '../../src/lib/site-url';

test('uses the Vercel production domain when deployed', () => {
  expect(resolveSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: 'llmade.vercel.app' })).toBe('https://llmade.vercel.app');
});

test('an explicit SITE_URL wins', () => {
  expect(resolveSiteUrl({ SITE_URL: 'https://llmade.co.uk', VERCEL_PROJECT_PRODUCTION_URL: 'llmade.vercel.app' })).toBe('https://llmade.co.uk');
});

test('falls back to the planned domain locally', () => {
  expect(resolveSiteUrl({})).toBe('https://llmade.co.uk');
});
