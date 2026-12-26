/**
 * Oakmap for any blog: paste one tag where the map should go.
 *
 *   <script src=".../embed.js" async></script>
 *
 * It runs on the blog itself: finds the posts through the blog's own feed,
 * reads them in the visitor's browser and draws the map. No server, no account.
 *
 *   data-feed     address of the feed, if it is not found by itself
 *   data-lang     "en" or "ko" (default: the page's language, then the posts')
 *   data-max      most posts to read (default 40)
 *   data-exclude  topics to leave out, separated by commas
 *   data-height   drawing height in px (default 560)
 *   data-limit    most topics to draw
 *   data-credit   "off" to leave out the small link to Oakmap
 *   data-target   CSS selector of the place for the map, if not here
 */
import { buildGraph, dayOf } from "./core.mjs";
import "./mind-map.js";

const me = document.currentScript ?? document.querySelector("script[src*='embed.js']");
const opt = me?.dataset ?? {};
const MAX = Math.min(Number(opt.max) || 40, 200);
const HOUR = 36e5;
const KEEP = 12 * HOUR;
const SAY = {
  en: { wait: "Drawing the map…", none: "The map could not be drawn." },
  ko: { wait: "지도를 그리는 중…", none: "지도를 그리지 못했어요." },
};

const parse = (text, type) => new DOMParser().parseFromString(text, type);
const own = url => {
  try {
    const u = new URL(url, location.href);
    // A feed may still say http, or leave out www; the post is on this site all the same.
    const bare = h => h.replace(/^www\./, "");
    return bare(u.host) === bare(location.host) ? location.origin + u.pathname + u.search : null;
  } catch {
    return null;
  }
};
async function get(url) {
  const at = own(url);
  if (!at) return null;
  try {
    const res = await fetch(at, { signal: AbortSignal.timeout(15000) });
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

/* ---- One post: its HTML as sections, the shape core.mjs works on. ---- */
const BODY = [
  "[itemprop=articleBody]", ".entry-content", ".post-content", ".article-content", ".post-body",
  ".gh-content", ".tt_article_useless_p_margin", ".contents_style", ".e-content", ".prose", "article", "main",
];
const NOISE =
  "script,style,noscript,template,pre,svg,math,table,nav,aside,footer,form,button,iframe,mind-map,.katex,.MathJax,.toc,#toc,.sharedaddy,.related,.comments";
const BLOCK = "h1,h2,h3,h4,h5,h6,p,li,blockquote,dd,dt,figcaption";

const clean = s => s.replace(/https?:\/\/\S+/g, " ").replace(/\s+/g, " ").trim();

function sectionsOf(root) {
  root.querySelectorAll(NOISE).forEach(e => e.remove());
  root.querySelectorAll("br").forEach(e => e.replaceWith("\n"));
  const out = [{ heading: "", anchor: "", blocks: [] }];
  const add = text => (text = clean(text)) && out.at(-1).blocks.push(text);
  const walk = node => {
    for (const e of node.childNodes) {
      if (e.nodeType === 3) add(e.data);
      if (e.nodeType !== 1) continue;
      if (/^H[1-6]$/.test(e.tagName)) {
        const heading = clean(e.textContent).replace(/\s*[#¶]$/, "");
        if (heading)
          out.push({ heading, anchor: e.id || e.querySelector("[id]")?.id || "", blocks: [] });
      } else if (e.matches(BLOCK) && !e.querySelector(BLOCK)) add(e.textContent);
      else if (e.querySelector(BLOCK) || !e.textContent.trim()) walk(e);
      else add(e.textContent);
    }
  };
  walk(root);
  return out;
}
const words = sections => sections.reduce((n, s) => n + s.blocks.join(" ").length, 0);

function readPage(text) {
  const doc = parse(text, "text/html");
  const found = BODY.flatMap(s => {
    // Several <article>s on one page are cards in a list, not the post.
    const all = doc.querySelectorAll(s);
    return all.length === 1 ? [all[0]] : [];
  })[0] ?? doc.body;
  const title =
    doc.querySelector("meta[property='og:title']")?.content ||
    doc.querySelector("h1")?.textContent || doc.title;
  const tags = [...doc.querySelectorAll("meta[property='article:tag'],a[rel~=tag]")]
    .map(e => clean(e.content || e.textContent).replace(/^#/, ""));
  const said = doc.querySelector("meta[property='article:published_time'],meta[itemprop=datePublished]")?.content ??
    text.match(/"datePublished"\s*:\s*"([^"]+)"/)?.[1] ?? doc.querySelector("[itemprop=datePublished][datetime]")?.getAttribute("datetime");
  const sections = sectionsOf(found);
  // The title is often repeated at the top of the post.
  if (sections[1] && !words(sections.slice(0, 1)) && sections[1].heading === clean(title))
    Object.assign(sections[1], { heading: "", anchor: "" });
  return { title: clean(title), date: dayOf(said), tags, sections };
}

/* ---- Finding the posts. ---- */
async function fromWordPress() {
  const api = document.querySelector("link[rel='https://api.w.org/']")?.href;
  if (!api) return [];
  const url = new URL(api);
  const route = `wp/v2/posts`;
  if (url.searchParams.has("rest_route")) url.searchParams.set("rest_route", `/${route}`);
  else url.pathname = url.pathname.replace(/\/*$/, "/") + route;
  url.searchParams.set("per_page", Math.min(MAX, 100));
  url.searchParams.set("_embed", "wp:term");
  try {
    return JSON.parse((await get(url)) ?? "[]").map(p => ({
      url: p.link,
      date: dayOf(p.date),
      title: clean(parse(p.title.rendered, "text/html").body.textContent),
      tags: (p._embedded?.["wp:term"] ?? []).flat().map(t => t.name).filter(n => n && n !== "Uncategorized"),
      html: p.content.rendered,
    }));
  } catch {
    return [];
  }
}

function readFeed(text) {
  const doc = parse(text, "text/xml");
  const one = (e, ...names) => {
    for (const n of names) {
      const hit = [...e.children].find(c => c.nodeName === n);
      if (hit?.textContent.trim()) return hit.textContent.trim();
    }
    return "";
  };
  return [...doc.querySelectorAll("item, entry")].map(e => {
    const link = [...e.children].filter(c => c.localName === "link");
    const at = link.find(l => !l.getAttribute("rel") || l.getAttribute("rel") === "alternate") ?? link[0];
    return {
      url: at?.getAttribute("href") || at?.textContent.trim() || one(e, "guid", "id"),
      date: dayOf(one(e, "pubDate", "published", "dc:date")),
      title: clean(parse(one(e, "title"), "text/html").body.textContent),
      tags: [...e.children].filter(c => c.localName === "category")
        .map(c => clean(c.getAttribute("term") || c.textContent)).filter(Boolean),
      html: one(e, "content:encoded", "content", "description", "summary"),
    };
  });
}

async function fromFeed() {
  const listed = [...document.querySelectorAll("link[rel~=alternate]")]
    .filter(l => /rss|atom/.test(l.type) && !/comments/i.test(l.href)).map(l => l.href);
  const usual = ["/rss.xml", "/feed/", "/feed.xml", "/atom.xml", "/index.xml", "/rss", "/feeds/posts/default"];
  // Some pages give the address with a slash too many, as in "/rss.xml/".
  const either = url => (url.endsWith("/") ? [url, url.slice(0, -1)] : [url]);
  for (const url of new Set(opt.feed ? either(opt.feed) : [...listed.flatMap(either), ...usual])) {
    const text = await get(url);
    if (text && /<(rss|feed|rdf)/i.test(text.slice(0, 2000))) {
      const posts = readFeed(text);
      if (posts.length) return posts;
    }
  }
  return [];
}

/** A feed often stops at the newest 10 posts; the sitemap has the rest. */
async function fromSitemap(known) {
  if (!known.length) return [];
  const folder = u => new URL(u).pathname.replace(/\/$/, "").replace(/[^/]*$/, "")
    .replace(/\d+/g, "0"); // "/2026/12/" and "/2025/03/" are the same place
  const places = new Set(known.map(p => folder(p.url)));
  // Posts at the top level sit among other pages, so there is no telling them apart.
  places.delete("/");
  if (!places.size) return [];
  const read = async (url, depth) => {
    const text = await get(url);
    if (!text) return [];
    const doc = parse(text, "text/xml");
    const locs = tag => [...doc.querySelectorAll(`${tag} > loc`)].map(e => e.textContent.trim());
    if (depth < 1) {
      const more = locs("sitemap").slice(0, 8);
      if (more.length) return (await Promise.all(more.map(u => read(u, depth + 1)))).flat();
    }
    return locs("url");
  };
  let urls = await read("/sitemap.xml", 0);
  if (!urls.length) urls = await read("/sitemap-index.xml", 0);
  const have = new Set(known.map(p => p.url));
  // "/posts/2/" is the second page of the list, unless the feed's own posts there are numbered.
  const isNumber = u => /\/\d{1,3}\/?$/.test(new URL(u).pathname);
  const numbered = new Set(known.filter(p => isNumber(p.url)).map(p => folder(p.url)));
  const isList = u => /\/(page|tag|category)\//.test(u) || (isNumber(u) && !numbered.has(folder(u)));
  return [...new Set(urls.map(own))]
    .filter(u => u && !have.has(u) && places.has(folder(u)) && !isList(u))
    .map(url => ({ url, title: "", date: null, tags: [], html: "" }));
}

async function collect() {
  let posts = await fromWordPress();
  if (!posts.length) posts = await fromFeed();
  const seen = new Set();
  posts = posts.map(p => ({ ...p, url: own(p.url) }))
    .filter(p => p.url && !seen.has(p.url) && seen.add(p.url));
  if (posts.length < MAX && !opt.feed) posts.push(...(await fromSitemap(posts)));
  posts = posts.slice(0, MAX);

  // Read four posts at a time, and only those the feed does not give in full.
  const out = new Array(posts.length);
  let next = 0;
  const worker = async () => {
    while (next < posts.length) {
      const i = next++;
      const { url, title, date, tags, html } = posts[i];
      let sections = html ? sectionsOf(parse(html, "text/html").body) : [];
      let page;
      if (words(sections) < 1200) {
        const text = await get(url);
        if (text) page = readPage(text);
        if (page && words(page.sections) > words(sections)) sections = page.sections;
      }
      if (words(sections))
        out[i] = { url, title: title || page?.title || url, date: date ?? page?.date ?? null, tags: tags.length ? tags : page?.tags ?? [], sections };
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return out.filter(Boolean);
}

/* ---- Drawing. ---- */
const isKorean = p => {
  const text = p.sections.flatMap(s => s.blocks).join(" ").slice(0, 4000);
  return (text.match(/[가-힣]/g)?.length ?? 0) > text.length * 0.15;
};
const pageLang = () => (opt.lang || document.documentElement.lang || "").slice(0, 2).toLowerCase();

async function graph() {
  const key = `oakmap:1:${location.origin}:${JSON.stringify({ ...opt })}:${pageLang()}`;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && Date.now() - saved.at < KEEP) return saved.graph;
  } catch { /* No storage here, or nothing in it: read the posts. */ }
  const all = await collect();
  if (!all.length) throw new Error("no posts found. Set data-feed to the address of your blog's feed.");
  const want = pageLang();
  if (want && !["en", "ko"].includes(want))
    throw new Error(`"${want}" is not supported yet. Oakmap reads English and Korean.`);
  const ko = all.filter(isKorean), en = all.filter(p => !isKorean(p));
  let lang = want || (ko.length >= en.length ? "ko" : "en");
  // Many Korean blogs are still marked lang="en", so the posts have the last word.
  if (!(lang === "ko" ? ko : en).length) lang = lang === "ko" ? "en" : "ko";
  const made = buildGraph(lang === "ko" ? ko : en, lang, {
    exclude: (opt.exclude ?? "").split(",").map(s => s.trim()).filter(Boolean),
  });
  if (!made.nodes.length) throw new Error("the posts are too short to find topics in.");
  try {
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), graph: made }));
  } catch { /* Full or blocked: it is read again next time. */ }
  return made;
}

function start() {
  const place = opt.target && document.querySelector(opt.target);
  const height = Number(opt.height) || 560;
  const box = document.createElement("div");
  box.className = "oakmap";
  box.style.cssText = `min-height:${height + 60}px;width:100%`;
  const note = document.createElement("p");
  const say = SAY[pageLang()] ?? SAY.en;
  note.setAttribute("role", "status");
  note.style.cssText = "opacity:.6;text-align:center;padding-top:3em;margin:0";
  note.textContent = say.wait;
  box.append(note);
  if (place) place.append(box);
  else if (me && !me.closest("head")) me.after(box);
  else return console.error("[oakmap] Put the script where the map should go, or set data-target.");

  const draw = async () => {
    try {
      const map = document.createElement("mind-map");
      const made = await graph();
      map.setAttribute("src", URL.createObjectURL(new Blob([JSON.stringify(made)], { type: "application/json" })));
      map.setAttribute("height", height);
      map.style.display = "block";
      for (const name of ["limit", "credit"]) if (opt[name]) map.setAttribute(name, opt[name]);
      box.replaceChildren(map);
    } catch (err) {
      console.error("[oakmap]", err.message ?? err);
      box.style.minHeight = "";
      note.textContent = say.none;
    }
  };
  // Posts are read only when a reader gets near the map.
  const near = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    near.disconnect();
    draw();
  }, { rootMargin: "400px" });
  near.observe(box);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
else start();
