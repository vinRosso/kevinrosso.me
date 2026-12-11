# EU compliance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Privacy page and legal footer, no third-party requests from the home page, and consent before any third-party embed on the blog.

**Architecture:** Build-time work does the heavy lifting: an Astro integration downloads the Drive PDFs, the link-preview plugin downloads and shrinks preview images, and a rehype plugin turns third-party embeds into inert placeholders. Small client scripts render the PDFs (pdf.js) and run the consent banner.

**Tech Stack:** Astro 7, unified/rehype plugins, `pdfjs-dist`, `sharp` (direct dependency, 0.35.5 to match the lockfile's allowScripts entry).

**Spec:** `docs/superpowers/specs/2026-12-11-eu-compliance-design.md`

Saved under `docs/`: checked that `docs/` is not published (the deploy workflow uploads `dist/`, built from `src/` and `public/` only).

## Global Constraints

- Accept and Reject equal in size and style; closing the banner = Reject; no implied consent.
- Consent stored in `localStorage` key `embed-consent` as `{ "choice": "accept" | "reject", "at": <ms> }`, valid 182 days.
- Banner and footer "Cookie settings" only on pages that contain blocked embeds.
- Vimeo embeds always carry `dnt=1`.
- `site.vatNumber` / `site.address` empty = not shown.
- No request from the visitor's browser to Google; no remote preview images.

## Review Focus

1. Storage unavailable (private mode, blocked localStorage): banner still works for the page view, choice simply not remembered.
2. A post with an embed inside other raw HTML (Vimeo wrapper div + `player.js` script): both blocked, both restored on Accept, script runs after iframe exists.
3. Drive download returns an HTML page (quota/virus-scan interstitial) instead of a PDF: build must fail, not ship HTML as `.pdf`.
4. Preview image that is SVG, huge, or 404: card without image, build continues.
5. Reject then Cookie settings → Accept: embeds load without reload.

Each is checked in the owning task's verification step.

---

### Task 1: Footer and privacy page

**Files:** Modify `src/data/site.ts` (add `vatNumber: ''`, `address: ''`), create `src/components/Footer.astro`, modify `src/layouts/Base.astro` (render `<Footer />` after `<main>`), modify `src/components/Contacts.astro` (remove `.copy` line and style), create `src/pages/privacy.astro`.

**Interfaces:** Produces footer element `button[data-consent-open][hidden]` (Task 4 unhides it).

- [ ] Footer: `© <year> name · VAT <vatNumber> · Privacy · [Cookie settings, hidden]`, small muted text, above the fixed nav (bottom padding = `var(--nav-h)`).
- [ ] Privacy page with the sections listed in the spec; email revealed by the same scramble as Contacts (extract `scrambleEmail()` into `src/lib/email.ts` and reuse).
- [ ] Verify: `npm run build`; `dist/privacy/index.html` exists; every page in `dist` contains `href="/privacy/"`; home page has one © line.
- [ ] Commit.

### Task 2: Self-hosted PDFs

**Files:** Create `src/integrations/drive-docs.mjs`, modify `astro.config.mjs`, `.gitignore` (`public/docs/`), `src/components/About.astro`, `package.json` (`pdfjs-dist`).

**Interfaces:** `driveDocs(): AstroIntegration` — in `astro:config:setup` downloads every `site.documents[].fileId` to `public/docs/<id>.pdf` (`id` = document id, e.g. `resume`); on build always, in dev only when missing or older than a day. Rejects unless the body starts with `%PDF-`.

- [ ] Viewer: replace the iframe with a scrollable `div.viewer`; on first view, dynamic-import `pdfjs-dist` (worker via `?url`), render each page to a canvas fitted to the panel width (devicePixelRatio aware). Tabs switch documents; a "Download PDF" link points at the current file.
- [ ] Verify Review Focus 3: point one fileId at a non-PDF temporarily → build fails with a clear message; restore.
- [ ] Verify: build; `dist/docs/resume.pdf` and `portfolio.pdf` start with `%PDF-`; `grep -r drive.google dist` finds only the resume link if kept in the privacy text, nothing in scripts/iframes; browser: both tabs render, no request to google in network log.
- [ ] Commit.

### Task 3: Self-hosted link-preview images

**Files:** Modify `src/plugins/rehype-link-previews.mjs`, `.gitignore` (`public/link-previews/`), `package.json` (`sharp@0.35.5`), `src/integrations/drive-docs.mjs` → rename to `src/integrations/self-host.mjs` adding `astro:build:done` copy of `public/link-previews/` into `dist/` for files written during rendering.

**Interfaces:** `localPreviewImage(url: string): Promise<string | undefined>` returns `/link-previews/<sha1(url)>.webp`; sharp resize to width 480, webp quality 75; failures (non-image, SVG, >5 MB, timeout) → `undefined`.

- [ ] Cache entries store the local path; old cache entries with remote URLs are re-processed.
- [ ] Verify: build; `grep -o 'data-preview-image="[^"]*"' dist/blog/*/index.html` shows only `/link-previews/…` paths and each file exists in `dist`.
- [ ] Commit.

### Task 4: Blog consent banner

**Files:** Create `src/plugins/rehype-consent-embeds.mjs`, `src/components/ConsentBanner.astro`; modify `astro.config.mjs` (plugin last), `src/pages/blog/[...slug].astro` (render banner), `src/content/blog/kr-catenary/index.md` (only if the plugin can't reach raw HTML).

**Interfaces:** Plugin rewrites external `iframe[src]` → `data-consent-src` (+ `dnt=1` for `player.vimeo.com`) wrapped with a placeholder `div.embed-blocked[data-provider]` containing a `button[data-consent-open]`; external `script[src]` → `type="text/plain" data-consent-src`. Provider names: Vimeo, GeoGebra, YouTube, else hostname.

- [ ] Pre-flight: confirm raw HTML from markdown reaches rehype plugins as elements (print the hast for the catenary post).
- [ ] Banner script: if the page has `[data-consent-src]`, unhide footer button, show banner unless a valid choice exists; Accept → restore iframes, then re-create scripts; Reject/close → store reject; `[data-consent-open]` reopens.
- [ ] Verify: built catenary HTML has no `src="https://player.vimeo.com` / `geogebra` / `player.js` in `src` attributes; car-autopilot page has no banner. Browser: Review Focus 1, 2, 5 by hand (localStorage cleared, then accept/reject/settings flows; network shows no vimeo/geogebra before Accept).
- [ ] Commit.

### Task 5: Final check

- [ ] `npm run build` clean; browser pass of home, privacy, both posts on desktop and mobile width; network log of home shows only own origin + gc.zgo.at/goatcounter.
