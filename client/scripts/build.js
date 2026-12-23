/** Build buildbanner.min.js, buildbanner.js and buildbanner.css into dist/ or a given directory. */
// Usage: node scripts/build.js [outDir]. Tests pass a temporary directory so they never
// overwrite the committed files in dist/.
const { resolve } = require("node:path");
const { buildSync } = require("esbuild");
const { writeFallbackCss } = require("./build-css.js");

const CLIENT_DIR = resolve(__dirname, "..");
const DEFAULT_OUT_DIR = resolve(CLIENT_DIR, "dist");
// Set absWorkingDir so esbuild writes the same source paths in the unminified bundle's
// comments regardless of the caller's working directory.
const BUNDLE_OPTIONS = {
  absWorkingDir: CLIENT_DIR,
  entryPoints: ["buildbanner.js"],
  bundle: true,
  format: "iife",
  target: "es2017",
  logLevel: "warning",
};

/** Write the minified bundle, the unminified bundle and the fallback CSS into outDir. */
function build(outDir) {
  buildSync({ ...BUNDLE_OPTIONS, outfile: resolve(outDir, "buildbanner.min.js"), minify: true });
  buildSync({ ...BUNDLE_OPTIONS, outfile: resolve(outDir, "buildbanner.js") });
  writeFallbackCss(outDir);
}

module.exports = { build, DEFAULT_OUT_DIR };

if (require.main === module) {
  const outDir = resolve(process.argv[2] || DEFAULT_OUT_DIR);
  build(outDir);
  console.log(`OK: built buildbanner.min.js, buildbanner.js and buildbanner.css in ${outDir}`);
}
