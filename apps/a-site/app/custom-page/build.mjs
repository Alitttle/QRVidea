import { build } from "esbuild";
import { writeFile, readFile, mkdir, copyFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
await mkdir("dist", { recursive: true });
await build({
  entryPoints: ["catalogue-entry.ts"],
  outfile: "dist/catalogue-build.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  logLevel: "warning",
});
const { catalogue } = await import(
  pathToFileURL(process.cwd() + "/dist/catalogue-build.mjs")
);
// Authorized catalogue only. Customer imports still pass the server HTML/CSS sanitizer.
// Remove source hover handlers before parsing thumbnails, so CSP never compiles them.
for (const data of Object.values(catalogue)) {
  for (const item of [
    ...Object.values(data.presets).flat(),
    ...data.templates,
  ]) {
    item.html = item.html.replace(
      /\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
      ""
    );
  }
}
let serialized = JSON.stringify(catalogue);
await writeFile("dist/catalogue-source.json", serialized);
try {
  const manifest = JSON.parse(await readFile("media-manifest.json", "utf8"));
  for (const [source, asset] of Object.entries(manifest).sort(
    (a, b) => b[0].length - a[0].length
  )) {
    const replacement = asset.path || "/logo.png";
    const normalized = source.replace(/["']+$/, "");
    serialized = serialized
      .replaceAll(normalized.replaceAll("&", "&amp;"), replacement)
      .replaceAll(normalized, replacement)
      .replaceAll(source.replaceAll("&", "&amp;"), replacement)
      .replaceAll(source, replacement);
  }
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
await writeFile("dist/catalogue.json", serialized);
console.log(
  JSON.stringify({
    presets: Object.values(catalogue.en.presets).reduce(
      (n, items) => n + items.length,
      0
    ),
    templates: catalogue.en.templates.length,
    themes: catalogue.en.themes.length,
  })
);
await copyFile(
  "node_modules/grapesjs/dist/css/grapes.min.css",
  "dist/grapes.min.css"
);
// main/runtime are built after the host adapters are authored.
if (process.argv.includes("--catalogue")) process.exit(0);
await build({
  entryPoints: ["main.ts", "runtime.ts"],
  outdir: "dist",
  entryNames: "[name]",
  bundle: true,
  format: "iife",
  target: "es2020",
  minify: true,
  legalComments: "eof",
  plugins: [
    {
      name: "local-form-preview",
      setup(build) {
        build.onLoad({ filter: /video-widgets\.ts$/ }, async (args) => ({
          contents: (await readFile(args.path, "utf8"))
            .replace(
              "editor.on('component:add', (comp: any) => {",
              "editor.on('component:add', (comp: any) => { if(!comp.getAttributes?.()['data-cp-video-widget'] && !(comp.getClasses?.() || []).includes('cp-vw__clip')) return;"
            )
            .replace(
              "editor.on('component:remove', () => {",
              "editor.on('component:remove', (comp: any) => { if(!comp.getAttributes?.()['data-cp-video-widget'] && !(comp.getClasses?.() || []).includes('cp-vw__clip')) return;"
            ),
          loader: "ts",
        }));
        build.onLoad({ filter: /rich-text-editor\.ts$/ }, async (args) => ({
          contents: (await readFile(args.path, "utf8")).replace(
            "sc.textContent = body;",
            "sc.src = '/custom-page/preview-runtime.js';"
          ),
          loader: "ts",
        }));
      },
    },
  ],
  alias: {
    "@/utils/vod-private-runtime": "./adapters/runtime.ts",
    "@/utils/share-page-footer": "./adapters/footer.ts",
    "@/tools/common": "./adapters/common.ts",
  },
  define: {
    "import.meta.env.API_HOST": '""',
    "import.meta.env.VITE_PLAYER_SCRIPT_URL": '""',
  },
  logLevel: "warning",
});
await build({
  entryPoints: ["source-runtime-entry.ts"],
  outfile: "dist/source-runtime.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  logLevel: "warning",
});
const { scripts } = await import(
  pathToFileURL(process.cwd() + "/dist/source-runtime.mjs")
);
const trusted = scripts
  .map((script) => script.replace(/<\/?script[^>]*>/gi, ""))
  .join("\n");
await writeFile(
  "dist/runtime.js",
  trusted + "\n" + (await readFile("dist/runtime.js", "utf8"))
);
