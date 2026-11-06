import fs from 'node:fs';
import path from 'node:path';
const base = process.env.VITE_ADMIN_BASE_PATH || '/';
if (!/^\/(?:[a-zA-Z0-9_-]+\/)*$/.test(base)) throw new Error('Invalid admin base path');
if (base !== '/') {
  const file = path.resolve('dist/index.html');
  let html = fs.readFileSync(file, 'utf8');
  html = html.replace(/((?:src|href)=["'])\/(?!\/)/g, (full, prefix) => prefix + base);
  // Bundled resource URLs already contain the build base.
  html = html.replaceAll(base + base.slice(1), base);
  fs.writeFileSync(file, html);
}
