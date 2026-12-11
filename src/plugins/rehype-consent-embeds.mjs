// Holds back third-party embeds in posts until the visitor accepts them in the consent banner
// (src/components/ConsentBanner.astro):
// - an external <iframe> keeps its place and size but shows a placeholder (srcdoc); its address
//   moves to data-consent-src. Vimeo players also get dnt=1 (no tracking cookies).
// - an external <script> becomes inert (type="text/plain"), its address in data-consent-src.
// - any other element that would load from another site (img, video, audio, source, track,
//   embed, object: src, srcset, poster, data) stops the build: download the file into the post
//   folder instead, or ask for an embed that can wait for consent.
// The providers found are stored in the post's frontmatter (embedProviders), read by the post
// page to show the banner. Must run last: it parses the raw HTML of the post itself, because
// Astro only does that after the user plugins.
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

const MEDIA_ATTRS = {
  img: ['src', 'srcSet'],
  source: ['src', 'srcSet'],
  video: ['src', 'poster'],
  audio: ['src'],
  track: ['src'],
  embed: ['src'],
  object: ['data'],
};

function externalMedia(node) {
  for (const attr of MEDIA_ATTRS[node.tagName] ?? []) {
    const value = node.properties?.[attr];
    const urls = attr === 'srcSet' ? String(value ?? '').split(',').map((c) => c.trim().split(/\s+/)[0]) : [value];
    const hit = urls.find((u) => providerOf(u));
    if (hit) return hit;
  }
  return null;
}

function walk(node, file, providers) {
  if (node.type === 'element') {
    const remote = externalMedia(node);
    if (remote) {
      file.fail(`<${node.tagName}> loads ${remote} from another site before consent: download it into the post folder instead`);
    }
    const p = node.properties ?? {};
    const provider = providerOf(p.src);
    if (provider && node.tagName === 'iframe') {
      p.dataConsentSrc = withDnt(String(p.src));
      p.dataProvider = provider;
      p.srcDoc = placeholder(provider);
      delete p.src;
      providers.add(provider);
    } else if (provider && node.tagName === 'script') {
      p.dataConsentSrc = String(p.src);
      p.dataProvider = provider;
      p.type = 'text/plain';
      delete p.src;
      providers.add(provider);
    }
  }
  for (const child of node.children ?? []) walk(child, file, providers);
}

export default function rehypeConsentEmbeds() {
  const raw = rehypeRaw();
  return (tree, file) => {
    const parsed = raw(tree, file);
    const providers = new Set();
    walk(parsed, file, providers);
    const frontmatter = file.data.astro?.frontmatter;
    if (frontmatter) frontmatter.embedProviders = [...providers];
    return parsed;
  };
}
