// Adds share metadata to the built dist/index.html. The template's own index.html
// is platform-owned and read-only, so the static export is finished here instead.
// Run after `npm run build`:  node tools/share-meta.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../dist/index.html', import.meta.url);
let html = readFileSync(file, 'utf8');
const title = 'Night Orchard';
const description = 'A fox carries a lantern up a moonlit orchard, gathering fireflies and hiding from owls in the shadows, to reach the greenhouse before dawn.';
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0a0e1c"/><circle cx="32" cy="34" r="16" fill="#ffb54d" opacity=".35"/><rect x="25" y="22" width="14" height="22" rx="3" fill="#ffc46b"/><rect x="23" y="18" width="18" height="5" rx="2" fill="#c99a45"/><rect x="23" y="43" width="18" height="5" rx="2" fill="#c99a45"/><circle cx="50" cy="14" r="2.5" fill="#d8ff7a"/><circle cx="12" cy="22" r="2" fill="#d8ff7a"/></svg>`;
const card = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05091a"/><stop offset="1" stop-color="#1a2240"/></linearGradient><radialGradient id="l"><stop offset="0" stop-color="#ffc46b" stop-opacity=".9"/><stop offset="1" stop-color="#ffc46b" stop-opacity="0"/></radialGradient></defs><rect width="1200" height="630" fill="url(#s)"/><circle cx="930" cy="140" r="48" fill="#f4f1e4"/><path d="M0 430 L200 380 L420 410 L640 360 L900 400 L1200 370 L1200 630 L0 630Z" fill="#0d1a14"/><circle cx="600" cy="470" r="160" fill="url(#l)"/><rect x="585" y="440" width="30" height="46" rx="6" fill="#ffd28a"/><text x="600" y="250" font-family="Georgia, serif" font-size="92" fill="#ffe3b0" text-anchor="middle">Night Orchard</text></svg>`;
const uri = (svg) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
const head = [
  `<meta name="description" content="${description}" />`,
  `<meta property="og:title" content="${title}" />`,
  `<meta property="og:description" content="${description}" />`,
  `<meta property="og:type" content="website" />`,
  `<meta property="og:image" content="${uri(card)}" />`,
  `<meta name="theme-color" content="#070b1c" />`,
  `<link rel="icon" type="image/svg+xml" href="${uri(icon)}" />`,
].join('\n    ');
html = html.replace(/\s*<!-- share -->[\s\S]*?<!-- \/share -->/, '');
html = html.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>\n    <!-- share -->\n    ${head}\n    <!-- /share -->`);
writeFileSync(file, html);
console.log('share metadata written to dist/index.html');
