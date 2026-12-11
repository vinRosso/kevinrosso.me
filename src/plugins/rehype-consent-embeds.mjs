// Holds back third-party embeds in posts until the visitor accepts them in the consent banner
// (src/components/ConsentBanner.astro):
// - an external <iframe> keeps its place and size but shows a placeholder (srcdoc); its address
//   moves to data-consent-src. Vimeo players also get dnt=1 (no tracking cookies).
// - an external <script> becomes inert (type="text/plain"), its address in data-consent-src.
// Must run last: it parses the raw HTML of the post itself, because Astro only does that after
// the user plugins.
import rehypeRaw from 'rehype-raw';
import { providerOf } from './embed-providers.mjs';

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function placeholder(provider) {
  const name = escapeHtml(provider);
  return `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;height:100%}
body{display:grid;place-items:center;padding:16px;box-sizing:border-box;background:#1f1f1f;color:#a3a3a3;
font:14px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif;text-align:center}
b{color:#fff;font-weight:600}
button{margin-top:10px;padding:8px 16px;border:1px solid #e24043;border-radius:6px;background:none;color:#fff;font:inherit;cursor:pointer}
button:hover{background:#e24043}
</style><div><p><b>${name}</b> content is blocked until you accept it.</p>
<button type="button" onclick="parent.postMessage('consent-open','*')">Cookie settings</button></div>`;
}

function withDnt(src) {
  try {
    const url = new URL(src);
    if (url.hostname === 'player.vimeo.com') url.searchParams.set('dnt', '1');
    return url.toString();
  } catch {
    return src;
  }
}

function walk(node) {
  if (node.type === 'element') {
    const p = node.properties ?? {};
    const provider = providerOf(p.src);
    if (provider && node.tagName === 'iframe') {
      p.dataConsentSrc = withDnt(String(p.src));
      p.dataProvider = provider;
      p.srcDoc = placeholder(provider);
      delete p.src;
    } else if (provider && node.tagName === 'script') {
      p.dataConsentSrc = String(p.src);
      p.dataProvider = provider;
      p.type = 'text/plain';
      delete p.src;
    }
  }
  for (const child of node.children ?? []) walk(child);
}

export default function rehypeConsentEmbeds() {
  const raw = rehypeRaw();
  return (tree, file) => {
    const parsed = raw(tree, file);
    walk(parsed);
    return parsed;
  };
}
