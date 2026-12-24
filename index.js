/**
 * Astro integration: reads the posts and serves one graph per language at
 * /mindmap/<lang>.json, in development and in the build.
 *
 *   oakmap({ dir: "src/content/blog", url: "/blog/" })
 *
 * Those two are the defaults, so a blog laid out that way needs only oakmap().
 *
 * With a glossary saved by "npx astro-oakmap suggest", the map shows the
 * keywords Claude chose. The site itself never calls the API.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildGraph, loadPosts } from "./core.mjs";
import { GLOSSARY, loadSuggested, newPhrases } from "./suggest.mjs";

const ID = "virtual:astro-oakmap";
const RESOLVED = `\0${ID}`;

/** Where Astro's own blog template keeps its posts. */
const DEFAULTS = { dir: "src/content/blog", url: "/blog/" };

function readSources({ dir, url, lang, sources }, config) {
  const unset = !sources && !dir && !url;
  const list = sources ?? [unset ? { ...DEFAULTS, lang } : { dir, url, lang }];
  if (
    !list.length ||
    list.some(s => !s.dir || !s.url) ||
    (unset && !existsSync(path.join(fileURLToPath(config.root), DEFAULTS.dir)))
  )
    throw new Error(
      '[astro-oakmap] Set the folder and the address of your posts: oakmap({ dir: "src/content/blog", url: "/blog/" })'
    );
  const base = config.base.replace(/\/+$/, "");
  return list.map(s => ({
    dir: s.dir,
    lang: s.lang ?? config.i18n?.defaultLocale ?? "en",
    url: `${base}/${s.url.replace(/^\/+/, "")}`,
  }));
}

export default function oakmap(options = {}) {
  let root;
  let sources;
  let slash = true;
  let log;
  const warned = new Set();

  async function graphs() {
    const out = {};
    const suggested = options.llm === false ? {} : await loadSuggested(root);
    for (const [lang, posts] of await loadPosts(sources, root)) {
      if (!posts.length) {
        const dirs = sources.filter(s => s.lang === lang).map(s => s.dir);
        log.warn(`No posts found for "${lang}" in ${dirs.join(", ")}.`);
      }
      const saved = suggested[lang];
      if (saved && !warned.has(lang) && newPhrases(posts, saved).length) {
        warned.add(lang);
        log.warn(
          `"${lang}" posts have new phrases that the glossary does not know, so new topics may be missing. To add them, run: npx astro-oakmap suggest`
        );
      }
      if (!slash)
        for (const p of posts) p.url = p.url.replace(/(.)\/$/, "$1");
      out[lang] = buildGraph(posts, lang, options, saved?.concepts);
      log.debug(`${lang}: ${posts.length} posts, ${out[lang].nodes.length} keywords`);
    }
    return out;
  }

  const plugin = {
    name: "astro-oakmap",
    resolveId: id => (id === ID ? RESOLVED : undefined),
    async load(id) {
      if (id === RESOLVED)
        return `export default ${JSON.stringify(await graphs())};`;
    },
    // A post that is added, changed or removed shows up on the next reload.
    configureServer(server) {
      const dirs = sources.map(s => path.resolve(root, s.dir) + path.sep);
      const glossary = path.join(root, GLOSSARY);
      server.watcher.add([...dirs, glossary]);
      server.watcher.on("all", (_, file) => {
        const full = path.resolve(file);
        const post =
          /\.(mdx?|markdown)$/.test(full) && dirs.some(d => full.startsWith(d));
        if (!post && full !== glossary) return;
        for (const env of Object.values(server.environments)) {
          const mod = env.moduleGraph.getModuleById(RESOLVED);
          if (mod) env.moduleGraph.invalidateModule(mod);
        }
      });
    },
  };

  return {
    name: "astro-oakmap",
    hooks: {
      "astro:config:setup": ({ config, injectRoute, updateConfig }) => {
        readSources(options, config); // Fail early, with a clear message.
        injectRoute({
          pattern: "/mindmap/[lang].json",
          entrypoint: "astro-oakmap/graph.json.js",
          prerender: true,
        });
        updateConfig({
          vite: { plugins: [plugin], ssr: { noExternal: ["astro-oakmap"] } },
        });
      },
      "astro:config:done": ({ config, logger }) => {
        log = logger;
        root = fileURLToPath(config.root);
        sources = readSources(options, config);
        slash = config.trailingSlash !== "never";
        // For the "suggest" command, which loads the Astro config to get here.
        globalThis[Symbol.for("astro-oakmap")] = {
          root,
          sources,
          model: options.model,
          llm: options.llm,
        };
      },
    },
  };
}
