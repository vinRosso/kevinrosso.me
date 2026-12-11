// Checks the built site (dist/) for the privacy rules the site promises:
// legal footer, privacy page, no request to Google, local link-preview images,
// and third-party embeds held back until consent. Run after `npm run build`:
//   npm run check
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const DIST = 'dist';
const failures = [];
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `\n      ${detail}`}`);
  if (!ok) failures.push(name);
};

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

if (!existsSync(DIST)) {
  console.error('dist/ not found: run `npm run build` first.');
  process.exit(1);
}

const files = walk(DIST);
const pages = files.filter((f) => f.endsWith('.html'));
const scripts = files.filter((f) => f.endsWith('.js') || f.endsWith('.mjs'));
const read = (f) => readFileSync(f, 'utf8');
const rel = (f) => relative(DIST, f).replaceAll('\\', '/');

// 1. Footer and privacy page.
check('privacy page exists', existsSync(join(DIST, 'privacy/index.html')));
const noPrivacyLink = pages.filter((f) => !read(f).includes('href="/privacy/"'));
check('every page links to /privacy/', noPrivacyLink.length === 0, noPrivacyLink.map(rel).join(', '));
const home = read(join(DIST, 'index.html'));
check('home page has exactly one © line', (home.match(/©|&copy;/g) ?? []).length === 1);

// Contact details from secrets (CONTACT_EMAIL, VAT_NUMBER, ADDRESS) never appear in plain text;
// VAT number and address are shipped scrambled where they are shown. Skipped when not set.
const scramble = (v) => Buffer.from([...v].reverse().join('')).toString('base64');
for (const name of ['CONTACT_EMAIL', 'VAT_NUMBER', 'ADDRESS']) {
  const value = (process.env[name] ?? '').trim();
  if (!value) {
    console.log(`SKIP  ${name} not set`);
    continue;
  }
  const plain = [...pages, ...scripts].filter((f) => read(f).includes(value));
  check(`${name} is not in plain text`, plain.length === 0, plain.map(rel).join(', '));
}
const vat = (process.env.VAT_NUMBER ?? '').trim();
if (vat) check('every page shows the scrambled VAT number', pages.filter((f) => !read(f).includes(scramble(vat))).length === 0);
const address = (process.env.ADDRESS ?? '').trim();
if (address) check('privacy page shows the scrambled address', read(join(DIST, 'privacy/index.html')).includes(scramble(address)));

// 2. Résumé and portfolio served by the site, never from Google in the browser.
for (const doc of ['resume', 'portfolio']) {
  const p = join(DIST, 'docs', `${doc}.pdf`);
  check(`docs/${doc}.pdf is a PDF`, existsSync(p) && readFileSync(p).subarray(0, 5).toString() === '%PDF-');
}
const google = [...pages, ...scripts].filter((f) => /drive\.google\.com\/file\/d\/[^"'\s]+\/preview/.test(read(f)));
check('no Google Drive viewer anywhere', google.length === 0, google.map(rel).join(', '));

// 3. Link-preview images served by the site.
const previewImgs = pages.flatMap((f) => [...read(f).matchAll(/data-preview-image="([^"]*)"/g)].map((m) => m[1]));
const remote = previewImgs.filter((src) => !src.startsWith('/link-previews/'));
check('link-preview images are local', remote.length === 0, remote.slice(0, 5).join(', '));
const missing = previewImgs.filter((src) => src.startsWith('/') && !existsSync(join(DIST, src)));
check('link-preview image files exist', missing.length === 0, missing.slice(0, 5).join(', '));

// 4. Blog embeds held back until consent.
const blogPages = pages.filter((f) => rel(f).startsWith('blog/'));
const external = /<(iframe|script|img|video|audio|source|track|embed|object)\b[^>]*\s(src|srcset|poster|data)="(https?:)?\/\/(?!kevinrosso\.me|gc\.zgo\.at)[^"]+"/gi;
const leaks = blogPages.flatMap((f) => [...read(f).matchAll(external)].map((m) => `${rel(f)}: ${m[0].slice(0, 90)}`));
check('no third-party embed or media loads on blog pages', leaks.length === 0, leaks.slice(0, 5).join('\n      '));
const catenary = blogPages.find((f) => rel(f) === 'blog/kr-catenary/index.html');
const catHtml = catenary ? read(catenary) : '';
check('catenary post holds its embeds for consent', /data-consent-src=/.test(catHtml));
check('catenary post shows the consent banner', /data-consent-banner/.test(catHtml));
const vimeo = [...catHtml.matchAll(/data-consent-src="(https:\/\/player\.vimeo\.com\/video\/[^"]*)"/g)].map((m) => m[1]);
check('Vimeo embeds carry dnt=1', vimeo.length > 0 && vimeo.every((u) => /[?&]dnt=1/.test(u.replace(/&(amp|#x26|#38);/g, '&'))));
const plain = blogPages.find((f) => rel(f) === 'blog/car-autopilot/index.html');
check('posts without embeds have no banner', plain ? !/data-consent-banner/.test(read(plain)) : false);

console.log(failures.length ? `\n${failures.length} check(s) failed.` : '\nAll checks passed.');
process.exit(failures.length ? 1 : 0);
