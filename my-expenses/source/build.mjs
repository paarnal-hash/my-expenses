// Builds dist/: the complete app, ready to upload to GitHub Pages (or any static host).
import { build } from "esbuild";
import { cpSync, readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, statSync } from "fs";
import { join, relative } from "path";
const BUILD = Date.now().toString(36);
rmSync("dist", { recursive: true, force: true }); mkdirSync("dist/tess/core", { recursive: true }); mkdirSync("dist/tess/lang", { recursive: true });
await build({ entryPoints: ["src/app.js"], bundle: true, minify: !process.env.NOMIN, format: "esm", target: "es2020", outfile: "dist/app.js", logLevel: "warning", define: { __BUILD__: JSON.stringify(BUILD) } });
for (const f of ["index.html", "styles.css", "manifest.webmanifest", "icons", "fonts"]) cpSync("src/" + f, "dist/" + f, { recursive: true });
writeFileSync("dist/index.html", readFileSync("dist/index.html", "utf8").replace(/(src|href)="(app\.js|styles\.css)"/g, `$1="$2?v=${BUILD}"`));
cpSync("node_modules/tesseract.js/dist/worker.min.js", "dist/tess/worker.min.js");
mkdirSync("dist/pdf", { recursive: true }); cpSync("node_modules/pdfjs-dist/build/pdf.min.mjs", "dist/pdf/pdf.min.mjs"); cpSync("node_modules/pdfjs-dist/build/pdf.worker.min.mjs", "dist/pdf/pdf.worker.min.mjs");
for (const f of ["tesseract-core-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js", "tesseract-core-relaxedsimd-lstm.wasm.js"]) cpSync("node_modules/tesseract.js-core/" + f, "dist/tess/core/" + f);
cpSync("node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "dist/tess/lang/eng.traineddata.gz");
writeFileSync("dist/.nojekyll", "");
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] });
const files = ["./", ...walk("dist").map(p => "./" + relative("dist", p).split("\\").join("/")).filter(p => !p.endsWith("/sw.js") && !p.endsWith(".nojekyll"))];
writeFileSync("dist/sw.js", readFileSync("src/sw.js", "utf8").replace("__BUILD__", BUILD).replace("__FILES__", JSON.stringify(files)));
console.log("Done: dist/ (" + files.length + " files)");
