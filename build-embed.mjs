import { build } from "esbuild";
await build({ entryPoints: ["embed.src.js"], outfile: "embed.js", bundle: true, minify: true, format: "iife", target: "es2022", charset: "utf8", legalComments: "none",
  alias: { "node:fs/promises": "./embed-stub.mjs", "node:path": "./embed-stub.mjs" },
  banner: { js: "/* Oakmap, MIT. https://github.com/acornjelly2205/astro-oakmap */" } });
