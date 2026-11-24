import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(fileURLToPath(import.meta.url));
await mkdir(path.join(root,'dist'),{recursive:true});
await build({entryPoints:[path.join(root,'main.tsx')],outfile:path.join(root,'dist/carousel.js'),bundle:true,
  format:'iife',target:['es2022'],jsx:'automatic',minify:true,legalComments:'inline',
  define:{'process.env.NODE_ENV':'"production"'},
  banner:{js:'/*! QRVidea partner carousel: adapted from React Bits, Copyright (c) 2026 David Haz. MIT + Commons Clause; license retained in app/partners/reference/LICENSE.md. */'}});
const bundle=await readFile(path.join(root,'dist/carousel.js'));
console.log(`Partner carousel production bundle: ${bundle.length} bytes`);
