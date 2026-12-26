/* eslint-disable no-console */
/**
 * <mind-map src="/mindmap/en.json"></mind-map>
 *
 * Works like a map: far out it shows the main topics, closer in the details.
 * Zoom with the buttons, a pinch, Ctrl or Cmd + wheel, a double click, or + and -.
 * "See all" fills the window with every keyword at once.
 *
 * It has no look of its own: the font, text, background and link colours are
 * those of the page around it, and follow a light or dark switch. To choose
 * other colours, set --oakmap-accent or --oakmap-background in CSS.
 *
 * Draws the graph made by core.mjs. No dependencies.
 *   src     graph JSON
 *   height  drawing height in px (default 560; phones use at least 520)
 *   limit   most concepts to draw (default all)
 *   credit  "off" to leave out the small link to Oakmap
 *   base    origin to put in front of post links, for use on another site
 *
 * An element inside it with slot="beside" is shown next to the posts. The event
 * "pick" tells which keyword is picked: event.detail.label, or null for none.
 */
const HOME = "https://oakmap.app";

/** Any CSS colour as [red, green, blue, alpha], 0 to 255. */
const pixel = document
  .createElement("canvas")
  .getContext("2d", { willReadFrequently: true });
function rgba(color) {
  pixel.clearRect(0, 0, 1, 1);
  pixel.fillStyle = color;
  pixel.fillRect(0, 0, 1, 1);
  return [...pixel.getImageData(0, 0, 1, 1).data];
}
function contrast(a, b) {
  const light = ([r, g, b]) =>
    [r, g, b]
      .map(c => c / 255)
      .map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** The background behind `node`, a text colour that shows on it, and the link colour. */
function pageColors(node) {
  // A link placed beside the map for a moment, to see how the page styles it.
  const probe = document.createElement("a");
  probe.href = "#";
  probe.hidden = true;
  node.after(probe);
  const read = (color, prop = "color") => {
    probe.style[prop] = color;
    return getComputedStyle(probe)[prop];
  };
  try {
    const chosen = name => getComputedStyle(node).getPropertyValue(name).trim();
    let bg = read(chosen("--oakmap-background") || "transparent", "backgroundColor");
    for (let e = node; e && rgba(bg)[3] < 128; ) {
      bg = getComputedStyle(e).backgroundColor;
      e = e.assignedSlot ?? e.parentElement ?? e.getRootNode().host;
    }
    if (rgba(bg)[3] < 128) bg = read("Canvas", "backgroundColor");

    const link = read("");
    const plain = read("LinkText");
    const back = rgba(bg);
    // Some themes colour only their paragraphs, and leave a dark text colour on a dark page here.
    const shows = c => contrast(rgba(c), back) >= 3;
    const around = getComputedStyle(node).color;
    const ink = [around, getComputedStyle(document.body).color].find(shows) ??
      (contrast([0, 0, 0], back) > contrast([255, 255, 255], back) ? "#000" : "#fff");
    const text = ink === around ? "currentColor" : ink;
    const own = chosen("--oakmap-accent");
    if (own) return { bg, ink: text, strong: own };
    // An unknown variable leaves the text colour, which is skipped below.
    const named = ["accent", "color-accent", "primary", "color-primary"].map(
      name => read(`var(--${name}, ${ink})`)
    );
    const same = (a, b) => String(rgba(a)) === String(rgba(b));
    // Prefer a colour the author chose over the browser's own link blue.
    const strong =
      [...(same(link, plain) ? [] : [link]), ...named, link].find(
        c => !same(c, ink) && shows(c)
      ) ?? ink;
    return { bg, ink: text, strong };
  } finally {
    probe.remove();
  }
}

const TEXT = {
  en: {
    label: "Mind map of this blog",
    hint: "Bigger, stronger words are the ones written about most. Zoom in for finer topics; pick one to see where it appears.",
    count: n => `${n} ${n === 1 ? "mention" : "mentions"}`,
    near: "Connected to",
    zoomIn: "Zoom in for more detail",
    zoomOut: "Zoom out to the main topics",
    shown: (n, all) => `${n} of ${all} keywords`,
    all: "See all",
    close: "Close",
    allHint: "Every keyword at once. Point at one to see its connections; pick it to see where it appears.",
    intro: "Introduction",
    error: "The mind map could not be loaded.",
  },
  ko: {
    label: "블로그 생각 지도",
    hint: "크고 진할수록 많이 다룬 키워드예요. 확대하면 세부 키워드가 나오고, 누르면 글의 어디에 나오는지 볼 수 있어요.",
    count: n => `${n}번 언급`,
    near: "연결된 키워드",
    zoomIn: "확대해서 세부 키워드 보기",
    zoomOut: "축소해서 큰 주제 보기",
    shown: (n, all) => `키워드 ${all}개 중 ${n}개`,
    all: "전체 보기",
    close: "닫기",
    allHint: "모든 키워드를 한눈에 보고 있어요. 키워드를 누르면 연결된 키워드와 글의 어디에 나오는지 볼 수 있어요.",
    intro: "도입",
    error: "생각 지도를 불러오지 못했어요.",
  },
};

const CSS = `
:host { display: block; }
.box { --mm-ink: currentColor; --mm-font: inherit;
  --mm-soft: color-mix(in oklab, var(--mm-strong) 30%, var(--mm-bg));
  --mm-line: color-mix(in oklab, var(--mm-ink) 28%, var(--mm-bg));
  color: var(--mm-ink); font-family: var(--mm-font); }
svg { display: block; width: 100%; touch-action: pan-y; }
.pan { cursor: grab; }
.zoomed { touch-action: none; }
/* Below the map, not on it, so the buttons never cover a keyword. */
.zoom { display: flex; align-items: center; justify-content: flex-end; gap: 6px; padding: 0 12px 12px; }
.zoom .side { flex: 1; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; }
.zoom span, .zoom a { font-size: 13px; padding: 3px 8px; }
.zoom a { margin-right: auto; color: color-mix(in oklab, var(--mm-ink) 75%, var(--mm-bg)); text-decoration: none; }
.zoom a:hover { text-decoration: underline; }
.zoom a:focus-visible { outline: 2px solid var(--mm-ink); outline-offset: 2px; }
.zoom button { white-space: nowrap; width: 44px; height: 44px; font: 400 24px/1 system-ui, sans-serif; cursor: pointer; border-radius: 10px;
  color: inherit; background: none; border: 1px solid color-mix(in oklab, var(--mm-ink) 40%, var(--mm-bg)); }
.zoom .all { width: auto; padding: 0 14px; font: inherit; font-size: 14px; }
dialog { border: 0; padding: 0; margin: 0; width: 100%; height: 100dvh; max-width: none; max-height: none;
  color: inherit; background: none; }
dialog .box { display: flex; flex-direction: column; height: 100%; background: var(--mm-bg); }
dialog .stage { display: contents; }
dialog .zoom { order: -1; padding: 8px 12px; }
dialog .map { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
dialog .below { box-sizing: border-box; flex: none; max-height: 40dvh; overflow-y: auto; overscroll-behavior: contain; }
.zoom button:disabled { opacity: .4; cursor: default; }
.zoom button:focus-visible { outline: 2px solid var(--mm-ink); outline-offset: 2px; }
.hidden { opacity: 0 !important; visibility: hidden; pointer-events: none; }
.edge { fill: none; stroke: var(--mm-line); transition: opacity .15s; }
.node { cursor: pointer; outline: none; transition: opacity .2s, visibility .2s; }
.node text { text-anchor: middle; fill: var(--mm-ink); stroke: var(--mm-bg); stroke-width: 5px;
  stroke-linejoin: round; paint-order: stroke; }
.shape { fill: color-mix(in oklab, var(--mm-strong) var(--p), var(--mm-soft)); }
.cold .shape { fill: var(--mm-cold, var(--mm-soft)); }
.ghost .shape { fill: var(--mm-bg); stroke: var(--mm-ink); stroke-width: 2px; stroke-dasharray: 4 3; }
.ghost text { font-style: italic; }
.ghost-edge { stroke-dasharray: 3 5; }
.active .node:not(.on), .active .edge:not(.on) { opacity: .18; }
.active .edge.on { stroke: var(--mm-ink); }
.focus { fill: none; stroke: none; }
.node:focus-visible .focus, .node[aria-pressed=true] .focus { stroke: var(--mm-ink); stroke-width: 2px; }
.below { display: flex; flex-wrap: wrap; border-top: 1px solid color-mix(in oklab, var(--mm-ink) 20%, var(--mm-bg)); }
.info { box-sizing: border-box; flex: 1 1 300px; min-width: 0; padding: 14px 20px 18px; min-height: 160px; font-size: 15px; line-height: 1.5; }
::slotted([slot=beside]) { box-sizing: border-box; flex: 1 1 300px; min-width: 0; }
.info p { margin: 0; max-width: 90ch; }
.info strong { font-size: 18px; margin-right: 8px; }
.info ul { list-style: none; margin: 6px 0 8px; padding: 0; display: flex; flex-wrap: wrap; column-gap: 20px; }
.info a { display: inline-block; padding: 5px 0; color: inherit; text-underline-offset: 3px; overflow-wrap: anywhere; }
.info button { font: inherit; font-size: 14px; color: inherit; background: none; cursor: pointer; padding: 5px 10px;
  margin: 0 0 0 6px; border: 1px solid color-mix(in oklab, var(--mm-ink) 40%, var(--mm-bg)); border-radius: 99px; }
.info a:focus-visible, .info button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
@media (max-width: 560px) { .zoom .side { justify-content: flex-start; } .info button { margin: 6px 6px 0 0; } .near { display: block; } }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
`;

const NS = "http://www.w3.org/2000/svg";
const el = (name, attrs = {}, ...kids) => {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...kids);
  return node;
};
const html = (name, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(name), props);
  node.append(...kids);
  return node;
};

const APART = 3;
const ROOM = 0.45; // The share of the map that the largest of each part may fill.

/**
 * The map may be in several parts with no line between them. Gives every
 * concept the most important one of its part, as `head`.
 */
function findParts(nodes, links) {
  for (const n of nodes) n.head = n;
  const top = n => {
    while (n.head !== n) n = n.head;
    return n;
  };
  for (const l of links) {
    const [a, b] = [top(l.a), top(l.b)];
    if (a.i < b.i) b.head = a;
    else a.head = b;
  }
  for (const n of nodes) n.head = top(n);
}

/**
 * Places every concept once, on the fully zoomed-in map. Zooming only scales
 * these positions, so a concept never jumps. No randomness: same input, same map.
 */
function layout(nodes, links, W, H, zoom) {
  const w = W * zoom;
  const h = H * zoom;
  nodes.forEach((n, i) => {
    const a = i * 2.39996;
    const d = Math.sqrt((i + 0.3) / nodes.length) * 0.42;
    n.x = w / 2 + Math.cos(a) * d * w;
    n.y = h / 2 + Math.sin(a) * d * h;
    n.push = 0.5 + n.weight * 1.6; // Main topics claim more room.
  });
  const k = Math.sqrt((w * h) / nodes.length) * 0.75;
  for (let step = 0; step < 400; step++) {
    const heat = k * 0.25 * (1 - step / 400);
    for (const n of nodes) {
      n.fx = (w / 2 - n.x) * 0.05;
      n.fy = (h / 2 - n.y) * 0.05 * (w / h);
    }
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const dx = a.x - b.x || 0.1;
        const dy = a.y - b.y || 0.1;
        // Parts keep more distance, so that one does not end up inside another.
        const apart = a.head === b.head ? 1 : APART;
        const f = (k * k * a.push * b.push * apart) / (dx * dx + dy * dy);
        a.fx += dx * f;
        a.fy += dy * f;
        b.fx -= dx * f;
        b.fy -= dy * f;
      }
    for (const { a, b, w: strength } of links) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const f = (Math.hypot(dx, dy) / k) * (0.35 + strength * 0.5);
      a.fx += dx * f;
      a.fy += dy * f;
      b.fx -= dx * f;
      b.fy -= dy * f;
    }
    for (const n of nodes) {
      const len = Math.hypot(n.fx, n.fy) || 1;
      n.x += (n.fx / len) * Math.min(len, heat);
      n.y += (n.fy / len) * Math.min(len, heat);
    }
  }

  // Fill the map. Margins are for zoom 1, where labels sit closest to the edge.
  const pad = 12;
  const lowX = n => (n.hw + pad) * zoom;
  const lowY = n => (n.top + pad) * zoom;
  const highY = n => h - (n.bottom + pad) * zoom;
  for (const [axis, low, high] of [
    ["x", lowX, n => w - lowX(n)],
    ["y", lowY, highY],
  ]) {
    const sorted = [...nodes].sort((a, b) => a[axis] - b[axis]);
    const from = sorted[0][axis];
    const span = sorted.at(-1)[axis] - from || 1;
    // Part true position, part rank order, to even out the crowding.
    sorted.forEach((n, i) => {
      const at =
        ((n[axis] - from) / span) * 0.55 + (i / (nodes.length - 1 || 1)) * 0.45;
      n[axis] = low(n) + at * (high(n) - low(n));
    });
  }
  for (let pass = 0; pass < 600; pass++) {
    let moved = false;
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        // Make room at the zoom where the lesser of the two should appear, so
        // the main topics already fit side by side when fully zoomed out.
        const scale = Math.max(a.due, b.due) / zoom;
        const o = overlap(a, b, scale);
        const ox = o.x / scale;
        const oy = o.y / scale;
        if (ox <= 0 || oy <= 0) continue;
        if (o.x > 1 && o.y > 1) moved = true; // Under a pixel is spacing, not overlap.
        // A jam against the edges clears by also trying the longer way out.
        if (pass % 40 < 30 ? ox < oy : ox >= oy) {
          const s = ((b.x < a.x ? -1 : 1) * ox) / 2;
          a.x -= s;
          b.x += s;
        } else {
          const s = ((b.y < a.y ? -1 : 1) * oy) / 2;
          a.y -= s;
          b.y += s;
        }
      }
    for (const n of nodes) {
      n.x = Math.max(lowX(n), Math.min(w - lowX(n), n.x));
      n.y = Math.max(lowY(n), Math.min(highY(n), n.y));
    }
    if (!moved) break;
  }
  for (const n of nodes) {
    n.x /= zoom;
    n.y /= zoom;
  }
}

/** How far two labels reach into each other when the map is scaled by `scale`. */
function overlap(a, b, scale) {
  const middle = (b.bottom - b.top - a.bottom + a.top) / 2;
  return {
    x: a.hw + b.hw + 10 - Math.abs(b.x - a.x) * scale,
    y:
      (a.top + a.bottom + b.top + b.bottom) / 2 +
      8 -
      Math.abs((b.y - a.y) * scale + middle),
  };
}

/**
 * The zoom at which each concept appears: once there is room next to every more
 * important one, and not before the concept it belongs to. The largest of each
 * part goes first, so that no part is missing from the whole map.
 */
function reveal(nodes, links) {
  const order = [...nodes].sort((a, b) => (b.head === b) - (a.head === a) || a.i - b.i);
  order.forEach((n, i) => {
    let from = n.due;
    for (const l of links)
      if (l.b === n && l.up) from = Math.max(from, l.a.from);
    let clear = false;
    while (!clear && from < 12) {
      clear = order.slice(0, i).every(m => {
        // A label only has to avoid the ones on screen at the same time.
        const o = overlap(m, n, Math.max(from, m.from));
        return o.x <= 1 || o.y <= 1;
      });
      if (!clear) from *= 1.04;
    }
    n.from = from;
  });
}

const edgePath = (a, b) => `M${a.sx} ${a.sy}L${b.sx} ${b.sy}`;

/** Without the scrollbar of the page, which stays on top of a full window. */
const windowWidth = () => document.documentElement.clientWidth;

class MindMap extends HTMLElement {
  static observedAttributes = ["src", "height", "limit", "base", "credit"];

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    // In place before the first draw: an inline element has no width to draw into.
    this.root = html("div");
    this.shadowRoot.append(html("style", { textContent: CSS }), this.root);
  }
  connectedCallback() {
    this.width = 0;
    this.resize = new ResizeObserver(([e]) => {
      const w = Math.round(e.contentRect.width);
      if (w && w !== this.width) {
        this.width = w;
        this.draw();
      }
    });
    this.resize.observe(this);
    // A light or dark switch changes the page's colours, at once or by a fade.
    this.away = new AbortController();
    const { signal } = this.away;
    const paint = () => this.paint();
    this.restyle = new MutationObserver(paint);
    for (const e of [document.documentElement, document.body])
      this.restyle.observe(e, { attributes: true });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", paint, { signal });
    document.addEventListener(
      "transitionend",
      e => /color|background/.test(e.propertyName) && paint(),
      { signal }
    );
    // Labels are measured, so they are placed again once the web font is in.
    document.fonts.addEventListener("loadingdone", () => this.draw(), { signal });
    // A phone changes only the height while scrolling; that needs no new map.
    window.addEventListener(
      "resize",
      () => this.full && (windowWidth() !== this.W || innerWidth >= 560) && this.draw(),
      { signal }
    );
    this.load();
  }
  disconnectedCallback() {
    this.resize?.disconnect();
    this.restyle?.disconnect();
    this.away?.abort();
    this.full = false;
  }
  attributeChangedCallback(name, before, after) {
    if (!this.isConnected || before === after) return;
    if (name === "src") {
      this.picked = null;
      this.load();
    } else this.draw();
  }
  async load() {
    const src = this.getAttribute("src");
    if (!src) return;
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error(`${res.status} ${src}`);
      const graph = await res.json();
      if (src !== this.getAttribute("src")) return; // A newer src won.
      this.graph = graph;
      this.draw();
    } catch (err) {
      console.error("[mind-map]", err);
      if (src === this.getAttribute("src"))
        this.root.replaceChildren(
          html("p", {
            textContent:
              TEXT[this.closest("[lang]")?.lang]?.error ?? TEXT.en.error,
          })
        );
    }
  }

  draw() {
    const { graph, full } = this;
    const W = full ? windowWidth() : this.width;
    if (!graph || !W || !graph.nodes.length) return;
    const t = TEXT[graph.lang] ?? TEXT.en;
    const small = W < 560;
    let H = Math.max(
      small ? 520 : 0,
      Number(this.getAttribute("height")) || 560
    );
    const limit = Number(this.getAttribute("limit")) || Infinity;

    const box = html("div", { className: "box", lang: graph.lang });
    const svg = el("svg", {
      viewBox: `0 0 ${W} ${H}`,
      height: H,
      role: "group",
      "aria-label": t.label,
    });
    this.info = html("div", { className: "info" });
    this.info.setAttribute("aria-live", "polite");
    const button = (textContent, label, by) => {
      const b = html("button", {
        type: "button",
        textContent,
        title: label,
        onclick: () => this.zoomBy(by),
      });
      b.setAttribute("aria-label", label);
      return b;
    };
    this.out = button("\u2212", t.zoomOut, 1 / 1.6);
    this.in = button("+", t.zoomIn, 1.6);
    this.shown = html("span");
    this.all = html("button", {
      type: "button",
      className: "all",
      textContent: full ? t.close : t.all,
      onclick: () => this.showAll(!full),
    });
    const side = html("div", { className: "side" }, this.shown);
    // nofollow: the link is there for readers, not to lift a search ranking.
    if (this.getAttribute("credit") !== "off")
      side.prepend(
        html("a", {
          href: HOME,
          target: "_blank",
          rel: "nofollow noopener",
          textContent: "Oakmap",
        })
      );
    const buttons = full ? [this.all] : [this.all, this.out, this.in];
    box.append(
      html(
        "div",
        { className: "stage" },
        full ? html("div", { className: "map" }, svg) : svg,
        html("div", { className: "zoom" }, side, ...buttons)
      ),
      html("div", { className: "below" }, this.info, html("slot", { name: "beside" }))
    );
    if (full) {
      // Escape closes a dialog by itself.
      const dialog = html("dialog", { onclose: () => this.showAll(false) }, box);
      dialog.setAttribute("aria-label", t.label);
      this.root.replaceChildren(dialog);
      dialog.showModal();
    } else this.root.replaceChildren(box);
    const { overlay } = this;
    this.box = box;
    this.paint();
    // Measured with the colours in place: the line under the map needs them.
    if (full) H = Math.max(320, svg.parentNode.clientHeight);

    // Size and darkness both follow how much was written.
    // Measured in the page itself, so the fallback font is the one that shows.
    const pen = el("text");
    svg.append(pen);
    const ghosts = (overlay?.ghosts ?? []).map(g => ({
      ...g,
      ghost: true,
      weight: 0.24,
      count: 0,
      refs: [],
    }));
    const measure = scale => [...graph.nodes.slice(0, limit), ...ghosts].map((n, i) => {
      const w = n.weight;
      const size = Math.max(11, Math.round((13 + w * (small ? 11 : 17)) * scale));
      const bold = w > 0.6 ? 700 : w > 0.35 ? 600 : 400;
      pen.setAttribute("font-size", size);
      pen.setAttribute("font-weight", bold);
      pen.textContent = n.label;
      const text = pen.getComputedTextLength();
      const r = ((small ? 5 : 6) + w * (small ? 17 : 26)) * scale;
      return {
        ...n,
        i,
        size,
        bold,
        r,
        text,
        hw: Math.max(text / 2 + 2, r),
        top: r,
        bottom: r + size * 1.35,
      };
    });
    const connect = nodes => {
      const links = graph.links
        .filter(([a, b]) => a < nodes.length && b < nodes.length)
        .map(([a, b, w, up]) => ({ a: nodes[a], b: nodes[b], w, up }));
      for (const g of nodes)
        for (const label of g.ghost ? g.near : []) {
          const a = nodes.find(n => !n.ghost && n.label === label);
          if (a) links.push({ a, b: g, w: 0.3 });
        }
      findParts(nodes, links);
      return links;
    };
    let nodes;
    let links;
    // All at once: smaller text first, then a taller map that scrolls.
    for (let scale = 1; full; ) {
      nodes = measure(scale);
      links = connect(nodes);
      for (const n of nodes) n.due = 1;
      layout(nodes, links, W, H, 1);
      reveal(nodes, links);
      if (nodes.every(n => n.from <= 1) || H > 6000) break;
      if (scale > 0.75) scale -= 0.08;
      else H = Math.round(H * 1.15);
    }
    // Smaller text when there are more parts than there is room for. If that is
    // not enough, the least of them wait for a zoom, as other details do.
    const late = new Set();
    for (let scale = 1; !full; scale = 0.8) {
      nodes = measure(scale);
      links = connect(nodes);
      // Trying to place more than surely fits takes long and helps nobody.
      late.clear();
      let room = W * H * ROOM;
      for (const n of nodes)
        if (n.head === n && !n.ghost && (room -= (n.hw * 2 + 10) * (n.top + n.bottom + 8)) < 0) late.add(n.i);
      const area = nodes.reduce(
        (sum, n) => sum + n.hw * 2 * (n.top + n.bottom),
        0
      );
      // How many to show at first, and at what zoom each further one is due.
      const first = Math.max(8, Math.min(14, (W * H) / 45000));
      for (const n of nodes)
        n.due = n.ghost || (n.head === n && !late.has(n.i)) ? 1 : Math.max(1, Math.pow((n.i + 1) / first, 0.8));
      const zoom = Math.min(
        8,
        Math.max(1.6, ...nodes.map(n => n.due), Math.sqrt((area * 4) / (W * H)))
      );
      layout(nodes, links, W, H, zoom);
      reveal(nodes, links);
      if (scale < 1 || nodes.every(n => n.head !== n || n.ghost || n.from <= 1)) break;
    }
    pen.remove();
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("height", H);

    for (const l of links) {
      l.path = el("path", {
        class: l.b.ghost ? "edge ghost-edge" : "edge",
        "stroke-width": (1 + l.w * 2.5).toFixed(2),
      });
      svg.append(l.path);
    }
    // Drawn from least to most important, so main topics stay on top.
    for (const n of [...nodes].reverse()) {
      const { r } = n;
      // With an overlay, colour shows what the page says instead of the writing.
      const heat = overlay?.heat
        ? (overlay.heat.get(n.label) ?? null)
        : undefined;
      const g = el("g", {
        class: `node${n.ghost ? " ghost" : heat === null ? " cold" : ""}`,
        tabindex: 0,
        role: "button",
        "aria-pressed": "false",
        "aria-label": n.ghost ? n.label : `${n.label}, ${t.count(n.count)}`,
        style: `--p:${Math.round((heat ?? n.weight) * 100)}%`,
      });
      g.append(
        el("rect", {
          class: "focus",
          x: -n.hw - 3,
          y: -n.top - 3,
          width: n.hw * 2 + 6,
          height: n.top + n.bottom + 6,
          rx: 6,
          "pointer-events": "all",
        })
      );
      g.append(el("circle", { class: "shape", r }));
      const text = el("text", {
        y: r + n.size * 1.05,
        "font-size": n.size,
        "font-weight": n.bold,
      });
      text.textContent = n.label;
      g.append(text);
      g.addEventListener(
        "pointerenter",
        e => e.pointerType === "mouse" && !this.dragged && this.light(n.i)
      );
      g.addEventListener("pointerleave", () => this.light(this.picked));
      g.addEventListener(
        "click",
        () => this.dragged || this.pick(this.picked === n.i ? null : n.i)
      );
      g.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          this.pick(this.picked === n.i ? null : n.i);
        } else if (e.key === "Escape") this.pick(null);
      });
      n.g = g;
      svg.append(g);
    }
    cancelAnimationFrame(this.frame);
    const same = this.view && this.view.graph === graph;
    Object.assign(this, { svg, nodes, links, t, W, H });
    this.maxZoom = full ? 1 : Math.max(...nodes.map(n => n.from)) * 1.05;
    this.all.hidden = !full && nodes.every(n => n.from <= 1);
    // A new width or font keeps the place the reader had zoomed to.
    this.moveTo(
      same ? this.view.zoom : 1,
      same ? this.view.cx : 0.5,
      same ? this.view.cy : 0.5
    );
    this.gestures(svg);
    this.pick(this.picked < nodes.length ? this.picked : null);
  }

  /** Every keyword at once in a window of its own, or back to the map in the page. */
  showAll(full) {
    if (full === Boolean(this.full)) return;
    cancelAnimationFrame(this.frame);
    if (full) this.before = this.view;
    this.full = full;
    this.view = full ? null : this.before;
    this.draw();
    this.all.focus();
  }

  /** Take the page's colours; an overlay may bring its own. */
  paint() {
    if (!this.box) return;
    const colors = { ...pageColors(this), ...this.overlay?.colors };
    for (const [k, value] of Object.entries(colors))
      this.box.style.setProperty(`--mm-${k}`, value);
  }

  /** Show the map at `zoom`, with the point (cx, cy) of it, 0 to 1, in the middle. */
  moveTo(zoom, cx, cy) {
    const { W, H, nodes, links } = this;
    const z = Math.max(1, Math.min(this.maxZoom, zoom));
    const half = 0.5 / z;
    const keep = c => Math.max(half, Math.min(1 - half, c));
    this.view = { graph: this.graph, zoom: z, cx: keep(cx), cy: keep(cy) };
    const left = W / 2 - this.view.cx * W * z;
    const top = H / 2 - this.view.cy * H * z;
    let count = 0;
    for (const n of nodes) {
      n.sx = n.x * z + left;
      n.sy = n.y * z + top;
      n.on = this.full || n.from <= z + 0.001;
      if (n.on) count++;
      n.g.setAttribute(
        "transform",
        `translate(${n.sx.toFixed(1)} ${n.sy.toFixed(1)})`
      );
      n.g.classList.toggle("hidden", !n.on);
    }
    for (const l of links) {
      l.path.classList.toggle("hidden", !(l.a.on && l.b.on));
      l.path.setAttribute("d", edgePath(l.a, l.b));
    }
    const said = this.t.shown(count, nodes.length);
    // Beside the buttons a phone has room for the numbers only.
    this.shown.textContent = W < 560 && !this.full ? `${count} / ${nodes.length}` : said;
    this.shown.title = said;
    this.in.disabled = z >= this.maxZoom - 0.001;
    this.out.disabled = z <= 1.001;
    this.svg.classList.toggle("pan", z > 1.001);
    this.svg.classList.toggle("zoomed", z > 1.001);
  }

  glideTo(zoom, cx, cy) {
    cancelAnimationFrame(this.frame);
    const from = { ...this.view };
    const to = Math.max(1, Math.min(this.maxZoom, zoom));
    if (matchMedia("(prefers-reduced-motion: reduce)").matches)
      return this.moveTo(to, cx, cy);
    const start = performance.now();
    const step = now => {
      const p = Math.max(0, Math.min(1, (now - start) / 280));
      const e = 1 - Math.pow(1 - p, 3);
      this.moveTo(
        from.zoom * Math.pow(to / from.zoom, e),
        from.cx + (cx - from.cx) * e,
        from.cy + (cy - from.cy) * e
      );
      if (p < 1) this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  /** Zoom around a point on screen, or around the picked concept, or the middle. */
  zoomBy(by, at, glide = true) {
    const { W, H } = this;
    const { zoom, cx, cy } = this.view;
    const z = Math.max(1, Math.min(this.maxZoom, zoom * by));
    const picked = this.nodes[this.picked];
    const go = glide ? this.glideTo : this.moveTo;
    if (!at && picked?.on) return go.call(this, z, picked.x / W, picked.y / H);
    const dx = ((at?.x ?? W / 2) - W / 2) / W;
    const dy = ((at?.y ?? H / 2) - H / 2) / H;
    go.call(this, z, cx + dx / zoom - dx / z, cy + dy / zoom - dy / z);
  }

  gestures(svg) {
    const place = e => {
      const b = svg.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top };
    };
    const down = new Map();
    const middle = () => {
      const [a, b] = [...down.values()];
      return {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        gap: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      };
    };
    const shift = (dx, dy) => {
      const { zoom, cx, cy } = this.view;
      this.moveTo(zoom, cx - dx / (this.W * zoom), cy - dy / (this.H * zoom));
    };
    // A plain wheel keeps scrolling the page the map sits in.
    svg.addEventListener(
      "wheel",
      e => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        cancelAnimationFrame(this.frame);
        this.zoomBy(
          Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.01),
          place(e),
          false
        );
      },
      { passive: false }
    );
    svg.addEventListener("dblclick", e => {
      if (!e.target.closest(".node")) this.zoomBy(1.6, place(e));
    });
    svg.addEventListener("keydown", e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "+" || e.key === "=") this.zoomBy(1.6);
      else if (e.key === "-") this.zoomBy(1 / 1.6);
      else if (e.key === "0") this.glideTo(1, 0.5, 0.5);
      else return;
      e.preventDefault();
    });
    // Tabbing to a concept that is off to the side brings it into view.
    svg.addEventListener("focusin", e => {
      const n = this.nodes.find(n => n.g === e.target);
      if (
        n &&
        e.target.matches(":focus-visible") &&
        (n.sx < 0 || n.sy < 0 || n.sx > this.W || n.sy > this.H)
      )
        this.glideTo(this.view.zoom, n.x / this.W, n.y / this.H);
    });
    svg.addEventListener("pointerdown", e => {
      if (e.button) return;
      if (!down.size) this.dragged = false;
      down.set(e.pointerId, place(e));
      cancelAnimationFrame(this.frame);
    });
    svg.addEventListener("pointermove", e => {
      const before = down.get(e.pointerId);
      if (!before) return;
      const now = place(e);
      if (down.size === 2) {
        const was = middle();
        down.set(e.pointerId, now);
        const is = middle();
        this.dragged = true;
        shift(is.x - was.x, is.y - was.y);
        this.zoomBy(is.gap / was.gap, is, false);
        return;
      }
      if (this.view.zoom <= 1.001) return;
      if (!this.dragged && Math.hypot(now.x - before.x, now.y - before.y) < 5)
        return;
      if (!this.dragged) {
        this.dragged = true;
        svg.setPointerCapture(e.pointerId);
      }
      down.set(e.pointerId, now);
      shift(now.x - before.x, now.y - before.y);
    });
    const up = e => down.delete(e.pointerId);
    for (const type of ["pointerup", "pointercancel", "pointerleave"])
      svg.addEventListener(type, up);
  }

  /** Bring one concept and its neighbours forward. */
  light(i) {
    const on = new Set([i]);
    for (const l of this.links) {
      const hit = l.a.i === i || l.b.i === i;
      l.path.classList.toggle("on", hit);
      if (hit) on.add(l.a.i).add(l.b.i);
    }
    for (const n of this.nodes) n.g.classList.toggle("on", on.has(n.i));
    this.svg.classList.toggle("active", i != null);
  }

  /** Extra layer for the admin page: { heat: Map, ghosts: [], colors: {} }. */
  setOverlay(overlay) {
    this.overlay = overlay;
    this.view = null;
    this.picked = null;
    this.draw();
  }

  pickLabel(label) {
    const i = this.nodes?.findIndex(n => n.label === label) ?? -1;
    if (i < 0) return;
    const n = this.nodes[i];
    this.pick(i);
    this.glideTo(Math.max(n.from * 1.02, 1.6), n.x / this.W, n.y / this.H);
  }

  pick(i) {
    this.picked = i;
    this.light(i);
    const target = this.nodes[i];
    // A detail that is not on the map yet: fly to where it appears.
    if (target && !target.on)
      this.glideTo(target.from * 1.02, target.x / this.W, target.y / this.H);
    for (const n of this.nodes)
      n.g.setAttribute("aria-pressed", String(n.i === i));
    this.dispatchEvent(new CustomEvent("pick", { detail: { label: target?.label ?? null } }));
    const { t, graph } = this;
    if (i == null) {
      this.info.replaceChildren(
        html("p", { textContent: this.overlay?.hint ?? (this.full ? t.allHint : t.hint) })
      );
      return;
    }
    const n = this.nodes[i];
    const list = html("ul");
    // A link into the page behind the window would otherwise seem to do nothing.
    const leave = e =>
      e.ctrlKey || e.metaKey || e.shiftKey || setTimeout(() => this.showAll(false));
    for (const [p, heading, anchor] of n.refs) {
      const post = graph.posts[p];
      const name = heading || t.intro;
      const url = new URL(
        post.url + (anchor ? `#${encodeURIComponent(anchor)}` : ""),
        this.getAttribute("base") || location.href
      );
      if (!/^https?:$/.test(url.protocol)) continue;
      const text = graph.posts.length > 1 ? `${post.title} › ${name}` : name;
      list.append(
        html("li", {}, html("a", { href: url.href, textContent: text, onclick: leave }))
      );
    }
    const near = this.links
      .filter(l => l.a.i === i || l.b.i === i)
      .sort((a, b) => b.w - a.w)
      .slice(0, 8)
      .map(l => (l.a.i === i ? l.b : l.a));
    this.info.replaceChildren(
      html(
        "p",
        {},
        html("strong", { textContent: n.label }),
        this.overlay?.describe?.(n) ?? t.count(n.count)
      ),
      list
    );
    if (near.length)
      this.info.append(
        html("span", { className: "near", textContent: t.near }),
        ...near.map(m =>
          html("button", {
            type: "button",
            textContent: m.label,
            onclick: () => this.pick(m.i),
          })
        )
      );
  }
}

if (!customElements.get("mind-map")) customElements.define("mind-map", MindMap);
