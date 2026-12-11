# EU compliance: privacy page, footer, self-hosted documents, blog consent

Date: 2026-12-11

## Intent

The site is a portfolio that also advertises freelance work, run from the EU. It must
meet GDPR (privacy notice), the ePrivacy rules on cookies and device access (consent
before third-party embeds), and the e-Commerce rules for service providers (VAT number
visible). The aim is to send nothing to third parties without need, and to ask consent
only where a third party is unavoidable.

**Goals**
- A `/privacy/` page, linked from a footer on every page.
- VAT number in the footer.
- No request to Google when a visitor opens the home page: résumé and portfolio served
  by the site itself.
- No request to third parties on blog posts, except embeds the visitor has accepted.

**Non-goals**
- A site-wide cookie banner. The home page and posts without embeds need none.
- Postal address and REA in the footer (owner's decision).

**Anti-goals**
- Implied consent ("by navigating you accept"), consent by scrolling, or closing the
  banner counting as acceptance: not valid consent in the EU (CJEU Planet49, EDPB
  Guidelines 05/2020, Garante cookie guidelines 2021).

## Approaches considered

- **Blog consent:** a banner on posts with embeds (chosen by the owner) vs a click-to-load
  placeholder per embed. The banner, built to EU rules, was chosen.
- **Link-preview images:** download at build time and serve them from the site (chosen)
  vs keeping them remote and putting them behind the banner (that would show a banner on
  every post and break previews after a Reject).
- **Documents:** pdf.js viewer over PDFs downloaded at build time from the existing Drive
  links (chosen: same look on phones, and the owner keeps updating the files on Drive)
  vs the browser's built-in PDF viewer (shows only the first page, or a download prompt,
  on phones) vs PDFs committed to the repository (loses the Drive update habit).

## Design

### Footer (every page, `Base.astro`)
`© <year> Kevin Rosso · VAT <number> · Privacy` and, on posts with embeds, `· Cookie settings`.
The VAT number lives in `src/data/site.ts` (`vatNumber`); empty hides it. The © line
moves out of `Contacts.astro` into the shared footer. It sits above the fixed bottom nav.

### `/privacy/` page
Plain prose page in the site's style, `noindex` not needed. Sections:
who is responsible (name, email revealed as in Contacts, VAT number, and a postal
address only if `site.address` is set); hosting (GitHub Pages server logs, IP address,
GitHub as processor, EU-US Data Privacy Framework); statistics (GoatCounter: no cookies,
what is counted, legitimate interest; reel-link events per application); the reel
(Vimeo loads only after unlocking, with do-not-track; the password is kept for the
browser session only); résumé and portfolio (served by the site, Drive is used only at
build time); blog embeds (Vimeo, GeoGebra, loaded only after consent; the choice is
stored in the browser for 6 months); link previews (served by the site); visitors'
rights and the right to complain to their data protection authority; last updated date.

### Self-hosted documents
- At build time, download each `site.documents[].fileId` from Drive
  (`https://drive.google.com/uc?export=download&id=<id>`) into the built site as
  `/docs/<id-of-document>.pdf`. A failed download fails the build loudly rather than
  shipping a broken viewer.
- The About panel keeps its tabs. The viewer draws the pages with `pdfjs-dist`
  (bundled, worker included), stacked and scrollable inside the existing dark panel,
  fitted to its width, only when the section comes into view. A "Download PDF" link
  under the tabs. No Google request at any point in the visitor's browser.
- Updates: replace the file on Drive as today; it appears on the site after the next
  deploy (weekly rebuild or a manual run).

### Link-preview images
The preview plugin also downloads each preview image at build/dev time, shrinks it to a
small WebP (sharp, already installed with Astro), and serves it from the site. The hover
card uses the local file. A failed download means a card without image, as today.

### Blog consent banner
- Shown only on posts containing third-party embeds (iframes or scripts whose host is not
  the site). Today: the catenary post (Vimeo, GeoGebra).
- Until consent, each embed is replaced by a placeholder naming the provider, with a
  button that opens the banner. Embed scripts (Vimeo `player.js`) are also held back.
- Banner: one line naming the providers on that post and what loading them sends (IP
  address, their cookies), link to `/privacy/`, **Accept** and **Reject** with equal size
  and style, a close button that counts as Reject.
- Choice stored in `localStorage` with its date; asked again after 6 months. "Cookie
  settings" in the footer reopens the banner.
- Vimeo embeds get `dnt=1` regardless.

## Left to the builder
How embeds are held back (build-time rewrite of the post HTML vs a client script that
swaps placeholders), file locations, styling details within the existing look.

## Open with the owner
- VAT number value.
- Postal address: on the privacy page, or not published at all (e-Commerce rules ask for a
  geographic address; it need not be in the footer).
