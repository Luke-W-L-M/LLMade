/** The site's public origin: SITE_URL, else Vercel's production domain, else the planned domain. */
export function resolveSiteUrl(env: Record<string, string | undefined>): string {
  if (env.SITE_URL) return env.SITE_URL;
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return 'https://llmade.co.uk';
}
