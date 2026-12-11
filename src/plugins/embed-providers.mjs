// Names of the services behind third-party embeds, shared by the consent plugin
// (rehype-consent-embeds.mjs) and the consent banner (ConsentBanner.astro).
const NAMES = [
  [/(^|\.)vimeo\.com$/, 'Vimeo'],
  [/(^|\.)geogebra\.org$/, 'GeoGebra'],
  [/(^|\.)(youtube|youtube-nocookie)\.com$/, 'YouTube'],
];
const OWN_HOSTS = new Set(['kevinrosso.me', 'www.kevinrosso.me']);

/** Provider name for an external URL, or null for the site's own and relative URLs. */
export function providerOf(src) {
  if (typeof src !== 'string' || !/^(https?:)?\/\//i.test(src)) return null;
  try {
    const host = new URL(src, 'https://kevinrosso.me').hostname;
    if (OWN_HOSTS.has(host)) return null;
    return NAMES.find(([re]) => re.test(host))?.[1] ?? host.replace(/^www\./, '');
  } catch {
    return null;
  }
}

/** Providers embedded by a post, read from its Markdown source (iframes and scripts with an external src). */
export function providersInMarkdown(body = '') {
  const found = new Set();
  for (const m of body.matchAll(/<(?:iframe|script)\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) {
    const name = providerOf(m[1]);
    if (name) found.add(name);
  }
  return [...found];
}
