// Serves third-party content from the site itself, so visitors' browsers never contact
// Google Drive: the documents of src/data/documents.ts are downloaded into public/docs/
// (git-ignored) before the build, and on `astro dev` when missing or older than a day.
// Link-preview images (src/plugins/rehype-link-previews.mjs) are written to public/link-previews/
// while pages render, possibly after public/ was copied: they are copied into the build at the end.
import { cp, mkdir, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { documents } from '../data/documents.ts';

const DAY = 24 * 3600 * 1000;

async function download(fileId) {
  const url = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
  const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  // Drive answers with an HTML page (sign-in, quota, virus-scan warning) when it won't serve the file.
  if (bytes.subarray(0, 5).toString() !== '%PDF-') {
    throw new Error('Drive did not return a PDF: check that the file is shared as "Anyone with the link"');
  }
  return bytes;
}

export default function selfHost() {
  return {
    name: 'self-host',
    hooks: {
      'astro:config:setup': async ({ command, config, logger }) => {
        const dir = new URL('docs/', config.publicDir);
        await mkdir(dir, { recursive: true });
        for (const doc of documents) {
          const file = new URL(`${doc.id}.pdf`, dir);
          if (command !== 'build') {
            const age = await stat(file).then((s) => Date.now() - s.mtimeMs, () => Infinity);
            if (age < DAY) continue;
          }
          try {
            await writeFile(file, await download(doc.fileId));
            logger.info(`docs/${doc.id}.pdf downloaded from Drive`);
          } catch (err) {
            const message = `docs/${doc.id}.pdf: ${err.message}`;
            // A build must not ship a broken viewer; in dev, keep working with the old copy.
            if (command === 'build') throw new Error(message);
            logger.warn(message);
          }
        }
      },
      'astro:build:done': async ({ dir }) => {
        const previews = new URL('../../public/link-previews/', import.meta.url);
        if (existsSync(previews)) await cp(previews, new URL('link-previews/', dir), { recursive: true });
      },
    },
  };
}
