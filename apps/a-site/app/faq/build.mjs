import {build} from '../partners/node_modules/esbuild/lib/main.js';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import path from 'node:path';
const root = path.dirname(fileURLToPath(import.meta.url));
const app = path.dirname(root);
await mkdir(path.join(root, 'dist'), {recursive: true});
const options = {bundle: true, jsx: 'automatic', target: 'es2022', nodePaths: [path.join(app, 'partners/node_modules')], define: {'process.env.NODE_ENV': '"production"'}};
await build({...options, entryPoints: [path.join(root, 'render.tsx')], outfile: path.join(root, 'dist/render.cjs'), platform: 'node', format: 'cjs'});
const {default: {renderHome, renderPage}} = await import(pathToFileURL(path.join(root, 'dist/render.cjs')));
await build({...options, entryPoints: [path.join(root, 'main.tsx')], outfile: path.join(root, 'dist/main.js'), format: 'iife', minify: true});
// The current source already contains the page HTML; containers only need its client bundle.
if (process.argv.includes('--client-only')) process.exit(0);
const homePath = path.join(app, 'welcome.html');
let home = await readFile(homePath, 'utf8');
if (!home.includes('<!-- FAQ preview start -->')) throw new Error('Homepage FAQ mount marker is missing');
home = home.replace(/<!-- FAQ preview start -->[\s\S]*?<!-- FAQ preview end -->/, `<!-- FAQ preview start -->\n  <section id="ayuda" class="faq-home" aria-labelledby="faq-title"><div id="faq-home-root">${renderHome()}</div></section>\n  <!-- FAQ preview end -->`);
await writeFile(homePath, home);
// Reuse the actual marketing navigation/footer rather than maintaining a second shell.
const nav = home.match(/<div class="marketing-nav-shell">[\s\S]*?<\/header>\s*<\/div>/)?.[0]
  .replaceAll('href="#', 'href="/#').replace(' aria-current="page"', '');
const footer = home.match(/<footer class="marketing-footer">[\s\S]*?<\/footer>/)?.[0];
if (!nav || !footer) throw new Error('Marketing navigation/footer not found');
const html = `<!doctype html>
<html lang="es-MX"><head>
<!-- Google Tag Manager -->
<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-NTL9H4KJ"></script>
<script>
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
</script>
<!-- End Google Tag Manager -->
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Preguntas frecuentes · QRVidea</title><meta name="description" content="Respuestas sobre códigos QR, archivos, plantillas, publicación y tu cuenta de QRVidea.">
<link rel="canonical" href="https://videa.qrveo.com/faq">
<link rel="icon" href="/qrvidea.svg#mark" type="image/svg+xml"><link rel="stylesheet" href="/app.css"><link rel="stylesheet" href="/marketing.css"><link rel="stylesheet" href="/marketing-v3.css"><link rel="stylesheet" href="/faq.css">
<link rel="preload" as="image" href="/faq-hero.png">
<link rel="stylesheet" href="/veo-support.css">
<script src="/i18n.js?v=20261201-retired-routes" defer></script><script src="/backend.js?v=20261201-auth-modal-links" defer></script><script src="/ui-v3-i18n.js?v=20261128-free-access" defer></script><script src="/faq.js" defer></script>
</head><body class="welcome faq-document"><a class="faq-skip" href="#faq-page-root" data-i18n="faqSkip">Ir al contenido</a>
${nav}
<main id="faq-page-root" class="faq-page">${renderPage()}</main>
${footer}
</body></html>`;
await writeFile(path.join(root, 'index.html'), html);
console.log('FAQ production build complete: shared React SSR + client bundle; 18 questions, 5 featured, 3 languages.');
