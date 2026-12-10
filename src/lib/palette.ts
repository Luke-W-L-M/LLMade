/**
 * The site's colours. A black opening, then flat bright grounds, each fading straight to the next as you reach it, every word on
 * them in the one black. LLMade's orange is the M, the headline's full stop and the tip of the line.
 */
export const black = '#141414';
export const white = '#ffffff';
export const orange = '#f2553c';
/** The line where it crosses the black opening. */
export const heroLine = '#ffe14d';

/** The ground under each section, in page order. Project grounds are named by the project's file. */
export const grounds: Record<string, string> = {
  idea: '#ffe14d',
  'wheelyboat-trust': '#8fd0ff',
  'inna-pickle': '#b6e88a',
  givewise: '#ffac85',
  'doggy-duvets': '#d6c4ff',
  services: '#ffe14d',
  about: '#ffe14d',
  contact: '#ff6446',
};

/** The line's tip on a ground: orange, or white where orange would vanish. */
export const tipOn = (ground: string): string => (ground === 'contact' ? white : orange);

/** The palette as CSS custom properties, for <head>. */
export const paletteCss = `:root{${[
  `--hero:${black}`, `--hero-fg:${white}`, `--hero-line:${heroLine}`, `--ink:${black}`, `--orange:${orange}`,
  ...Object.entries(grounds).map(([k, v]) => `--g-${k}:${v}`),
].join(';')}}`;
