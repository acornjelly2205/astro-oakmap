/** Reads posts, finds their terms and links them. No dependencies, no network. */
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { EVERYDAY, FILLER, VAGUE, VERBS } from "./english.mjs";
import { PLAIN, POINTING, VAGUE_KO } from "./korean.mjs";

const STOP = new Set(
  `a about above across after again against all almost along already also although always am among an and
another any appear are around as ask at away back be because been before begin being below best better between
beyond both bring but by call can cannot case change come compare complete compute consider could cover did
different do does doing done down during each either end enough even every everything example explain far few
find first fit follow following for form found from full further general get give given go good had has have
having he help her here hers high him his how however i idea if image in indicate instead into is it its itself just keep kind
know large last later learned least less let like likely little ll look low made main make many may me mean
meaning might more most much multiple must my need never next no not now number of off often on once one
only onto or original other our out over own part pass perform place point possible post practice present
previous process produce purpose put question rather re read real really reason receive remain result right
same second section see seem separate set several she should show shown side simple simply since single so some
something stage start step still store such suppose sure take tell than that the their them then there therefore
these they thing think this those though through thus time to together too total toward two under until up us ours
use used useful using usually value various very via want was way we well were what when where whether which
while who whose why will with within without work would write yet you your
applied applies apply consist consisting consists feel increase increased increases per processes reproduce`.split(/\s+/)
);
for (const w of PLAIN) STOP.add(w);
/** Fine inside a phrase ("default value"), but not a topic alone. A tag or glossary entry overrides this. */
const GENERIC = new Set(
  `access add allow amount approach aspect benefit contents create current default deprecated description detail
directory effect feature file folder goal include info information introduction item level list name note option
optional overview performed problem reference remove run setting size solution step summary table tip type usage user
version warning`.split(/\s+/)
);
for (const w of VAGUE_KO) GENERIC.add(w);
const JOSA =
  /(으로부터|에서는|에서의|으로는|이라는|이라고|에게는|까지의|에서|에게|으로|부터|까지|처럼|보다|마다|이나|라는|라고|이란|에는|와의|과의|은|는|이|가|을|를|의|에|로|와|과|도|만)$/;
const KO_VERBISH =
  /(다|요|자|고|며|면|서|니|지|게|한|된|는|할|될|해|함|기|던|든|럼|히|있|없|하|되|까|은|[로러거까려]운)$/;

// "먹어도" and "골라" are parts of a sentence, unless the posts use them as nouns ("나라를").
const KO_PHRASE = /([해어아여]도|네요|어요|아요|려면|면서|지만|니까|라)$/;
// "있는지", "확인해야" and "현실적인" are never names, also in "있는지를".
const KO_CLAUSE = /(는지|[해어아여]야|적인|적으로)$/;
// Every syllable that ends in "ㅆ": "했다", "있기", "하겠". Nouns do not have one.
const SS = Array.from({ length: 399 }, (_, i) => String.fromCharCode(0xac00 + i * 28 + 20)).join("");
const KO_PREDICATE = new RegExp(`[${SS}]|^[없않싶]|([할될]|.을)[지까]$`);
// A noun like "바다" takes these. "했다가" and "했다는" are verbs too, so "가" and "는" say nothing.
const NOUN_JOSA = ["를", "의", "에", "로", "와", "에서", "에는", "에서는", "에서의", "까지", "처럼"];

// "정확도" is a noun, not "정확" with the particle "도".
const KO_DEGREE =
  /(정확|복잡|해상|난이|유사|신뢰|완성|만족|민감|자유|선명|우선순위|중요|선호|가독)도$/;
// These particles depend on whether the letter before them ends in a consonant.
const AFTER_CONSONANT = new Set(["이", "은", "을", "과"]);
const AFTER_VOWEL = new Set(["가", "는", "를", "와"]);

/** "이" fits after "지렁", but "가" does not after "전문": "전문가" is one word. */
function fits(stem, particle) {
  const final = (stem.charCodeAt(stem.length - 1) - 0xac00) % 28;
  if (AFTER_CONSONANT.has(particle)) return final > 0;
  if (AFTER_VOWEL.has(particle)) return final === 0;
  if (particle === "로") return final === 0 || final === 8; // 8 is "ㄹ".
  return true;
}

/**
 * Tells a particle from the last letter of a noun by the other forms the posts
 * use: "지렁이를" shows that "지렁이" is a noun, "커널을" that "커널이" is
 * "커널" with a particle. `known` holds words that are nouns for certain.
 */
function koreanWords(posts, known) {
  const seen = new Map();
  const particles = new Map();
  const read = text => {
    for (const [w] of text.matchAll(/(?<![A-Za-z0-9가-힣])[가-힣]+/g)) {
      seen.set(w, (seen.get(w) ?? 0) + 1);
      if (seen.get(w) > 1) continue;
      const particle = w.match(JOSA)?.[0];
      const stem = particle && w.slice(0, -particle.length);
      if (!stem || !fits(stem, particle)) continue;
      if (!particles.has(stem)) particles.set(stem, new Set());
      particles.get(stem).add(particle);
    }
  };
  for (const p of posts) {
    read(p.title);
    for (const sec of p.sections) [sec.heading, ...sec.blocks].forEach(read);
  }

  // "보내고", "보내면" and "보내서" show that "보내" is the stem of a verb. A noun
  // takes "이고" and "이면", or none of these.
  const isVerb = w => {
    if (known.has(w)) return false;
    if (KO_PREDICATE.test(w)) return true;
    if (["를", "을"].some(p => seen.has(w + p))) return false;
    const ends = ["고", "면", "서", "지", "기", "거나", "려고", "려면", "도록", "는데", "는지", "니까"];
    return ends.filter(e => seen.has(w + e)).length > 1;
  };

  // Most words in "다", "요" and "까" end a sentence, and a blog that talks about
  // the word "했다" may write "했다를" once. A noun takes a particle regularly.
  const uses = (w, ends) => ends.reduce((n, p) => n + (seen.get(w + p) ?? 0), 0);
  const isRegular = w => {
    const n = uses(w, NOUN_JOSA);
    return n > 0 && n >= 0.05 * (n + uses(w, ["", "가", "는", "고", "면", "도"]));
  };

  // A word that takes a noun's particle is a noun, though it may end like a
  // verb ("이미지", "상자"). "하기를" is a verb made into one, not a topic, and
  // "하다가" and "하고는" are verbs whose endings look like particles.
  const isNoun = w => {
    if (known.has(w)) return true;
    if (/[다요까]$/.test(w)) return isRegular(w);
    if (/(하|되)[기자]$/.test(w)) return false;
    return (
      ["를", "을", "의", "에", "에서", "로", "으로"].some(p => seen.has(w + p)) ||
      // "있는가" is a question, not "있는" with a particle: that would be "이".
      (fits(w, "가") && seen.has(`${w}가`)) ||
      (/[자기]$/.test(w) && seen.has(`${w}는`))
    );
  };

  /** The word without its particle, or the word itself when it has none. */
  const stem = w => {
    if (PLAIN.has(w)) return w;
    const particle = w.match(JOSA)?.[0];
    const base = particle && w.slice(0, -particle.length);
    if (!base || KO_DEGREE.test(w) || !fits(base, particle)) return w;
    if (known.has(w) || seen.has(`${w}를`) || seen.has(`${w}가`)) return w;
    // "만드는데" shows that "만드는" is a verb.
    if (particle === "는" && ["는데", "는지", "는가"].some(e => seen.has(base + e))) return w;
    if (STOP.has(base) || /^[을를은]$/.test(particle)) return base;
    // "이나" and "이라는" after "지렁" may be "나" and "라는" after "지렁이".
    const others = [...(particles.get(base) ?? [])].filter(
      p => p !== particle && !(particle === "이" && p.startsWith("이"))
    ).length;
    // One letter with a particle ("물이") looks like many two-letter nouns.
    if (base.length === 1) return others > 1 ? base : w;
    // Nouns often end in these two, so they need a sign that the rest is a word.
    // "독자" is that sign for "독자들이"; nothing is for "나들이".
    const one = base.length > 2 && base.endsWith("들") && base.slice(0, -1);
    if (/^[이도]$/.test(particle))
      return others || seen.has(base) || (one && (seen.has(one) || particles.has(one))) ? base : w;
    return base;
  };
  return { isNoun, isVerb, stem };
}

const lower = s => s.toLowerCase();
const singular = w =>
  /[^s]s$/.test(w) && w.length > 3 && !/(us|is|as)$/.test(w)
    ? w.slice(0, -1)
    : w;

// Chinese characters and punctuation are not read, but the words on their two sides are no phrase.
const BREAK = /[.,;:!?()[\]{}"“”‘’«»—–|=<>+*×/→\n\p{Script=Han}\u3001-\u3004\u3008-\u301f\uff01-\uff0f\uff1a-\uff20\uff3b-\uff40\uff5b-\uff65]+|……/u;

/**
 * Split text into runs of tokens; punctuation breaks a run. Without `korean`,
 * for a phrase that is already clean, words keep their endings.
 */
function tokenize(text, korean) {
  const out = [];
  const plain = text
    .normalize("NFC")
    // "Farm's" is "Farm"; "don't" and "we'll" only join other words.
    .replace(/(?<=\p{L})['’]s(?!\p{L})/gu, "")
    .replace(/\p{Script=Latin}+['’](?:t|re|ve|ll|d|m)(?!\p{L})/gu, ",");
  for (const run of plain.split(BREAK)) {
    const tokens = [];
    for (const m of run.matchAll(
      /\p{Script=Latin}[\p{Script=Latin}0-9_-]*|[가-힣]+/gu
    )) {
      const raw = m[0].replace(/[-_]+$/, "");
      if (/[가-힣]/.test(raw)) {
        const before = run.slice(0, m.index);
        if (korean && /\d$/.test(before) && !/\p{Script=Latin}[\p{Script=Latin}0-9_-]*$/u.test(before)) {
          tokens.push({ key: "", raw: "" }); // What is counted: the "그램" of "50그램".
          continue;
        }
        if (korean && /\d\s+$/.test(before) && tokens.length) tokens.push({ key: "", raw: "" });
        const glued = m.index > 0 && /[A-Za-z0-9]/.test(run[m.index - 1]);
        const stem = glued
          ? raw.replace(JOSA, "")
          : korean
            ? korean.stem(raw)
            : raw;
        // A particle closes the phrase, except "의", which joins two nouns.
        const end = stem !== raw && !raw.endsWith("의");
        // A particle glued to a Latin word ("token은") ends the phrase.
        tokens.push(
          stem.length < 2
            ? { key: "", raw: "", points: POINTING.test(raw) }
            : {
                key: stem,
                raw: stem,
                ko: true,
                points: POINTING.test(raw),
                end,
                noun: korean?.isNoun(stem),
                verb: korean?.isVerb(stem),
              }
        );
      } else if (/\d/.test(run[m.index - 1] ?? "")) {
        tokens.push({ key: "", raw: "" }); // The "th" of "5th".
      } else tokens.push({ key: singular(lower(raw)), raw });
    }
    out.push(tokens);
  }
  return out;
}
/** The key of a tag, a glossary entry or a phrase found before. */
export const phraseKey = s =>
  tokenize(s.replace(/-/g, " ").replace(/(?<=[가-힣]{2})의(?=\s)/g, ""))
    .flat()
    .map(t => t.key)
    .join(" ");

// The raw word is checked too: "does" has already become "doe" in the key.
const isStop = t =>
  !t.key ||
  STOP.has(t.key) ||
  (t.ko
    ? /번째$|.[는은인던]가$/.test(t.key) || ((KO_VERBISH.test(t.key) || KO_PHRASE.test(t.key)) && !t.noun) || KO_CLAUSE.test(t.key) || t.verb || /(하여|되어|있어|없어)$/.test(t.key)
    : STOP.has(lower(t.raw)) || t.key.length < 2);

const slugify = text =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, "")
    .replace(/ /g, "-");
/** "My Post/index" -> "my-post", as Astro's glob() loader does. */
const astroId = id =>
  id.split("/").map(slugify).join("/").replace(/\/index$/, "");

/** Same ids as github-slugger, which Astro and most generators use. */
function slugger() {
  const seen = new Map();
  return text => {
    const base = slugify(text);
    let slug = base;
    while (seen.has(slug)) {
      seen.set(base, seen.get(base) + 1);
      slug = `${base}-${seen.get(base)}`;
    }
    seen.set(slug, 0);
    return slug;
  };
}

const MARKS = {
  acute: "\u0301", grave: "\u0300", circ: "\u0302", tilde: "\u0303",
  uml: "\u0308", ring: "\u030a", cedil: "\u0327", caron: "\u030c",
};
const LETTERS = {
  szlig: "ß", oslash: "ø", Oslash: "Ø", aelig: "æ", AElig: "Æ", oelig: "œ", OElig: "Œ", eth: "ð", thorn: "þ",
  amp: "&", rsquo: "’", lsquo: "‘", apos: "'",
};
/** "eacute" and "#233" are "é"; what is no letter becomes a space. */
function entity(name) {
  const code = name.match(/^#(?:x([\da-f]+)|(\d+))$/i);
  if (code) {
    const n = code[1] ? parseInt(code[1], 16) : Number(code[2]);
    return n > 31 && n <= 0x10ffff ? String.fromCodePoint(n) : " ";
  }
  const [, letter, mark] = name.match(/^([a-z])([a-z]+)$/i) ?? [];
  if (MARKS[mark]) return (letter + MARKS[mark]).normalize("NFC");
  return LETTERS[name] ?? " ";
}

const inline = s =>
  s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#?\w+);/g, (_, name) => entity(name))
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[*`]/g, "");

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
/** The day as it was written, "2024-03-05", whatever the time zone; null when there is none. */
export function dayOf(text) {
  const s = String(text ?? "").replace(/^[\s"']+/, "");
  let [, y, m, d] = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/) ?? [];
  // "Tue, 05 Mar 2024 23:30:00 -0800" and "Mar 5, 2024". Date.parse() would take "Part 3" for a day too.
  if (!y) [, d, m, y] = s.match(/^(?:[a-z]+,\s*)?(\d{1,2})\s+([a-z]{3,9})\.?,?\s+(\d{4})(?!\d)/i) ?? [];
  if (!y) [, m, d, y] = s.match(/^(?:[a-z]+,\s*)?([a-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})(?!\d)/i) ?? [];
  if (!y) return null;
  const month = /\d/.test(m) ? m - 1 : MONTHS.indexOf(m.slice(0, 3).toLowerCase());
  const day = new Date(Date.UTC(y, month, d));
  return y >= 1990 && day.getUTCMonth() === month && day.getUTCDate() === +d ? day.toISOString().slice(0, 10) : null;
}

// The names that Astro themes, Hugo and Jekyll use for the day of publishing. Never that of an edit.
const DATE_FIELDS = ["date", "pubDate", "pubDatetime", "publishDate", "publishedAt", "publishedDate", "published", "datePublished"];

function parsePost(source, file) {
  const fm = source.match(/^\s*---\r?\n([\s\S]*?)\r?\n---/);
  const meta = fm?.[1] ?? "";
  const field = name =>
    meta.match(new RegExp(`^${name}:\\s*(.+)$`, "m"))?.[1].trim();
  if (field("draft") === "true") return null;
  const title = (field("title") ?? path.basename(file)).replace(
    /^["']|["']$/g,
    ""
  );
  const tagBlock = meta.match(/^tags:\s*\n((?:\s*(?:-.*)?\n?)*)/m)?.[1] ?? "";
  const tags = [
    ...[...tagBlock.matchAll(/^\s*-\s*(.+)$/gm)].map(m => m[1]),
    ...(field("tags")?.match(/^\[(.*)\]/)?.[1].split(",") ?? []),
  ]
    .map(t => t.trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);
  // Jekyll has the day in the name of the file.
  const date = DATE_FIELDS.map(name => dayOf(field(name))).find(Boolean) ?? dayOf(path.basename(file));
  const slugField = field("slug")?.replace(/^["']|["']$/g, "");

  const body = source
    .slice(fm ? fm[0].length : 0)
    .replace(/^(```|~~~)[\s\S]*?^\1.*$/gm, "\n")
    .replace(/^import\s[^;]*?["'][^"'\n]+["'];?[ \t]*\r?$/gm, " ") // MDX
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|pre|svg)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/\{%[\s\S]*?%\}/g, " ")
    .replace(/\$\$[\s\S]*?\$\$/g, " ")
    .replace(/\$[^$\n]+\$/g, " ");

  const slug = slugger();
  const sections = [{ heading: "", anchor: "", blocks: [] }];
  for (const block of body.split(/\n\s*\n|\n(?=#{1,6}\s)|(?<=^#{1,6}\s.*)\n/m)) {
    const h = block.trim().match(/^#{1,6}\s+(.+?)\s*#*$/);
    if (h) {
      const heading = inline(h[1]).trim();
      sections.push({ heading, anchor: slug(heading), blocks: [] });
    } else if (block.trim() && !/^\s*\|/.test(block)) {
      sections.at(-1).blocks.push(inline(block));
    }
  }
  return { title, date, tags, sections, slug: slugField };
}

async function* walk(dir) {
  let entries = [];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return; // An empty collection has no folder yet.
  }
  for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (/^[^_].*\.(mdx?|markdown)$/.test(e.name)) yield p;
  }
}

/** Every spelling in the glossary maps to one concept. */
function readGlossary(glossary, lang) {
  const alias = new Map();
  // "Key" the concept, not "key" the adjective.
  const capitalized = new Set();
  for (const g of glossary) {
    const label = g[lang] ?? g.label;
    for (const m of [label, g.label, ...(g.match ?? [])])
      alias.set(phraseKey(m), label);
    if (g.capitalized) capitalized.add(phraseKey(g.label));
  }

  return { alias, capitalized };
}

const inList = (list, t) => list.has(t.key) || list.has(lower(t.raw));
const isVague = t =>
  !t.ko && (inList(VAGUE, t) || inList(FILLER, t) || inList(VERBS, t));
const isCapital = t => /^\p{Lu}/u.test(t.raw);

/** A word on one of the lists, or a Korean verb: spelled right, and no topic. */
const isCommon = t =>
  isStop(t) ||
  (!t.ko && [STOP, VERBS, FILLER, VAGUE, EVERYDAY].some(list => inList(list, t)));

// A noun follows these. A verb may follow "to" and "and", so they are left out.
const BEFORE_NOUN = new Set(
  `a about an any at by each every for from her his in into its my near no of on or our some that the their this
through with without your`.split(/\s+/)
);

/**
 * Tells English nouns by how the posts use them: "the temple was", "in Beijing"
 * and "with garlic and", or a capital in the middle of a sentence.
 */
function englishNouns(posts, runsOf) {
  const words = new Map();
  for (const p of posts)
    for (const sec of p.sections)
      for (const block of sec.blocks)
        for (const run of runsOf(block))
          run.forEach((t, i) => {
            if (!t.key || t.ko) return;
            const w = words.get(t.key) ?? { all: 0, inside: 0, noun: 0, capital: 0 };
            const next = run[i + 1];
            w.all++;
            if (i) {
              w.inside++;
              if (isCapital(t)) w.capital++;
              if (
                BEFORE_NOUN.has(lower(run[i - 1].raw)) &&
                (!next || next.ko || isStop(next))
              )
                w.noun++;
            }
            words.set(t.key, w);
          });
  /** Written with a capital inside sentences: "Beijing". */
  const isProper = key => {
    const w = words.get(key);
    return w !== undefined && w.capital > 1 && w.capital / w.inside >= 0.6;
  };
  const isNoun = key => {
    const w = words.get(key);
    if (!w) return false;
    // "fully" and "tossed" stand there by chance; "family" and "bed" often do.
    const least = /(ly|[^e]ed)$/.test(key) ? 0.3 : 0.08;
    return (w.noun > 1 && w.noun / w.all >= least) || isProper(key);
  };
  return { isNoun, isProper };
}

// A place is written about in its own few posts, so a name is ranked as if it
// were in at least this share of the posts that the most widespread keyword is in.
const NAME_SPREAD = 0.25;
/**
 * A keyword of most posts that is the subject of few of them is only their
 * background. "Subject" is what the title, the tags or a heading name.
 */
const MOST = 0.5; // Of the posts of the blog. It begins to count a little earlier.
const SUBJECT = 0.25; // Of the posts of the keyword. With fewer it is drawn smaller.
const SUBJECT_IN_TITLE = 0.1; // The same, in a blog without headings.
const BACKGROUND_WORTH = 0.25; // At the least.
/** Keywords that share a paragraph in so many posts are linked, however often each is written. */
const POSTS_TOGETHER = 3;
/** A part of the map with fewer keywords is joined to the others when a title names both. */
const SMALL_PART = 5;
// What a use of an everyday word counts for: "hotel".
const EVERYDAY_WORTH = 0.25;

/** Tags and glossary entries are written without particles. */
const sureNouns = (posts, keys = []) =>
  new Set(
    [...keys, ...posts.flatMap(p => p.tags.map(phraseKey))].flatMap(k =>
      k.split(" ")
    )
  );

/**
 * "organisation" and "organization", "메소드" and "메서드" have the same skeleton.
 * So have "company" and "companie", which is what is left of "companies".
 */
function skeleton(key) {
  if (/[가-힣]/.test(key)) {
    // Loanwords differ in a vowel. Shorter words that do are often two words ("게", "개").
    if (key.length < 3) return key;
    return [...key]
      .map(c => {
        const n = c.charCodeAt(0) - 0xac00;
        const vowel = Math.floor(n / 28) % 21;
        const as = vowel === 4 ? 8 : vowel === 5 ? 1 : vowel; // ㅓ as ㅗ, ㅔ as ㅐ
        return String.fromCharCode(0xac00 + n + (as - vowel) * 28);
      })
      .join("");
  }
  if (/is$/.test(key)) return key.slice(0, -1); // "APIs"
  if (key.length < 5) return key;
  return key
    .replace(/(?<=[^aeiou])ie$/, "y")
    .replace(/(?<=ch|sh|ss|x|o)e$/, "")
    .replace(/our(?=$|ed$|ing$|ful$|ite$)/, "or")
    .replace(/([bt])re$/, "$1er")
    .replace(/(?<=.{3})is(?=(e|ed|ing|er|ation)$)/, "iz");
}

/**
 * Joins the spellings of one word when the posts use more than one of them:
 * "메소드" and "메서드", "부모 급여" and "부모급여", "창업가" and "창업가들".
 * Returns a function that rewrites a run of tokens. A spelling in `fixed`, the keys of tags and glossary
 * entries, is the one that is kept.
 */
function oneSpelling(posts, runsOf, fixed) {
  const words = new Map();
  const nouns = new Set();
  const pairs = new Map();
  for (const p of posts)
    for (const sec of p.sections)
      for (const text of [sec.heading, ...sec.blocks])
        for (const run of runsOf(text))
          run.forEach((t, i) => {
            if (isStop(t)) return;
            words.set(t.key, (words.get(t.key) ?? 0) + 1);
            if (t.ko && t.noun) nouns.add(t.key);
            const next = run[i + 1];
            if (!next || t.end || isStop(next) || Boolean(t.ko) !== Boolean(next.ko)) return;
            if (!t.ko && Math.min(t.key.length, next.key.length) < 3) return;
            pairs.set(`${t.key} ${next.key}`, t.key + next.key);
          });

  const groups = new Map();
  for (const key of words.keys()) {
    const s = skeleton(key);
    groups.set(s, [...(groups.get(s) ?? []), key]);
  }
  const instead = new Map();
  for (const keys of groups.values()) {
    if (keys.length < 2) continue;
    const [best, ...rest] = keys.sort(
      (a, b) => fixed.has(b) - fixed.has(a) || words.get(b) - words.get(a) || a.localeCompare(b)
    );
    for (const key of rest) if (!fixed.has(key)) instead.set(key, best);
  }

  // The plural "창업가들" counts for "창업가". "줄어" is no noun, so "줄어들" is a
  // verb, and "우아한형제들" is a name when the posts hardly ever write it without
  // "들". One letter is left alone: "아들" is a son.
  const kept = new Set([...fixed].flatMap(key => key.split(" ")));
  const single = new Map();
  for (const [key, n] of words) {
    const one = key.replace(/들$/, "");
    if (one === key || one.length < 2 || kept.has(key) || !nouns.has(one)) continue;
    if (words.get(one) * 10 >= n) single.set(key, instead.get(one) ?? one);
  }

  const joined = new Set();
  const split = new Map();
  for (const [apart, together] of pairs) {
    if (!words.has(together) || (fixed.has(apart) && fixed.has(together))) continue;
    if (fixed.has(apart)) split.set(together, apart.split(" "));
    else joined.add(apart);
  }
  if (!instead.size && !single.size && !joined.size && !split.size) return run => run;

  return run => {
    const out = [];
    for (let i = 0; i < run.length; i++) {
      const t = run[i];
      const next = run[i + 1];
      if (next && !t.end && joined.has(`${t.key} ${next.key}`))
        out.push({ ...next, key: t.key + next.key, raw: `${t.raw} ${next.raw}`, noun: true, verb: false, points: t.points }), i++;
      else if (split.has(t.key))
        split.get(t.key).forEach((key, k) => out.push({ ...t, key, raw: key, end: k > 0 && t.end }));
      else if (single.has(t.key))
        out.push({ ...t, key: single.get(t.key), raw: single.get(t.key), noun: true, verb: false });
      else if (instead.has(t.key)) out.push({ ...t, key: instead.get(t.key) });
      else out.push(t);
    }
    return out;
  };
}

/** "New Zealand": words written with capitals together, more than once inside sentences. */
function capitalNames(posts, runsOf) {
  const seen = new Map();
  for (const p of posts)
    for (const sec of p.sections)
      for (const block of sec.blocks)
        for (const run of runsOf(block))
          for (let i = 1; i < run.length; i++)
            for (let n = 2; n < 4 && i + n <= run.length; n++) {
              const gram = run.slice(i, i + n);
              if (!gram.every(isCapital)) break;
              const key = gram.map(t => t.key).join(" ");
              seen.set(key, (seen.get(key) ?? 0) + 1);
            }
  return new Set([...seen].filter(([, n]) => n > 1).map(([key]) => key));
}

/** Collect candidate phrases of one to three words, with their positions. */
function collect(posts, { alias, capitalized }) {
  const korean = koreanWords(posts, sureNouns(posts, alias.keys()));
  const units = [];
  const read = new Map();
  const runsOf = text => {
    if (!read.has(text)) read.set(text, tokenize(text.replace(/-/g, " "), korean));
    return read.get(text);
  };
  const { isNoun, isProper } = englishNouns(posts, runsOf);
  const names = capitalNames(posts, runsOf);
  const respell = oneSpelling(
    posts,
    runsOf,
    new Set([...alias.keys(), ...posts.flatMap(p => p.tags.map(phraseKey))])
  );
  // "load" ends a phrase well when the posts also write "the load".
  const isFiller = t =>
    !t.ko && (inList(FILLER, t) || (inList(VERBS, t) && !isNoun(t.key)));
  const isEnding = t => !t.ko && /(ly|[^e]ed)$/.test(t.key) && !isNoun(t.key);
  /** Whether these words, side by side, could name something. */
  const isName = (gram, isHeading, inside, key) => {
    if (names.has(key) && gram.every(isCapital)) return true;
    // "Great Wall" in a sentence is a name; in a heading any word has a capital.
    if (gram.length > 1 && !isHeading && inside && gram.every(isCapital)) return true;
    if (gram.every(isVague)) return false;
    const [first, last] = [gram[0], gram.at(-1)];
    if (isFiller(first) || isFiller(last) || isEnding(last)) return false;
    if (/ly$/.test(first.key) && isEnding(first)) return false;
    return true;
  };
  const cand = new Map();
  const seenLines = new Set();
  const allTags = new Set(posts.flatMap(p => p.tags.map(phraseKey)));
  posts.forEach((post, p) => {
    const tagKeys = new Set(post.tags.map(phraseKey));
    // The title says what the post is about, as a heading does.
    for (const run of tokenize(post.title.replace(/-/g, " "), korean).map(respell))
      run.forEach((_, i) => {
        for (let n = 1; n < 4 && i + n <= run.length; n++)
          tagKeys.add(run.slice(i, i + n).map(t => t.key).join(" "));
      });
    /** `about`: the title and the tags. Many posts may have the same, so they are never a copied line. */
    const take = (s, text, { isHeading = false, about = false } = {}) => {
      const hits = [];
      for (const [row, line] of text.split("\n").entries()) {
        // A copied line makes its terms candidates but is counted once.
        const same = lower(line).trim();
        const inText = !isHeading && !about;
        const again = inText && seenLines.has(same);
        if (inText) seenLines.add(same);
        for (const run of tokenize(line.replace(/-/g, " "), korean).map(respell)) {
          for (let i = 0; i < run.length; i++)
            for (let n = Math.min(3, run.length - i); n > 0; n--) {
              const gram = run.slice(i, i + n);
              const key = gram.map(t => t.key).join(" ");
              if (
                !alias.has(key) &&
                (gram.some(isStop) ||
                  gram.slice(0, -1).some(t => t.end) ||
                  (!allTags.has(key) &&
                  ((n === 1 && GENERIC.has(key)) ||
                    !isName(gram, !inText, i > 0, key))))
              )
                continue;
              if (capitalized.has(key) && !/^[A-Z]/.test(gram[0].raw)) continue;
              const twice = about && hits.some(h => h.key === key); // In the title and in a tag: once for the post.
              hits.push({ key, i, n, run, again, inTitle: about && !row });
              if (twice) continue;
              const raw = gram.map(t => t.raw).join(" ");
              const c = cand.get(key) ?? {
                count: 0,
                fresh: 0,
                headings: 0,
                titles: 0,
                sections: new Set(),
                forms: new Map(),
                strong: false,
                noun: n === 1 && (gram[0].ko ? Boolean(gram[0].noun) : isNoun(key)),
                proper: n === 1 && isProper(key),
                inside: 0,
                capital: 0,
                pointed: 0,
                after: new Map(),
              };
              c.count++;
              const after = run[i + n]?.key ?? "";
              c.after.set(after, (c.after.get(after) ?? 0) + 1);
              if (!again) c.fresh++;
              if (run[i - 1]?.points) c.pointed++;
              if (about) c.titles++;
              if (isHeading) c.headings++;
              else if (inText && i && n > 1 && !gram[0].ko) {
                c.inside++;
                if (gram.every(isCapital)) c.capital++;
              }
              c.sections.add(`${p}:${s}`);
              c.forms.set(raw, (c.forms.get(raw) ?? 0) + 1);
              c.strong ||=
                isHeading ||
                tagKeys.has(key) ||
                /[a-z][A-Z]|[A-Z]{2}/.test(raw);
              cand.set(key, c);
            }
        }
      }
      units.push({ p, s, isHeading, about, hits });
    };
    take(0, [post.title, ...post.tags].join("\n"), { about: true });
    post.sections.forEach((sec, s) => {
      if (sec.heading) take(s, sec.heading, { isHeading: true });
      sec.blocks.forEach(b => take(s, b));
    });
  });

  // "freshly ground black" is always followed by "pepper": the end is missing.
  for (const [key, c] of cand) {
    if (alias.has(key) || key.split(" ").length < 3 || /[가-힣]/.test(key)) continue;
    const [word, times] = [...c.after].sort((a, b) => b[1] - a[1])[0];
    if (word && !STOP.has(word) && times / c.count >= 0.8) cand.delete(key);
  }
  // "아래 그림", "다음 표": a word that is mostly pointed at is no topic.
  for (const [key, c] of cand)
    if (!alias.has(key) && !allTags.has(key) && c.pointed > 1 && c.pointed / c.count >= 0.5)
      cand.delete(key);
  return { units, cand, korean };
}

const topForm = c =>
  [...c.forms].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];

const rankOf = c =>
  c.fresh * Math.sqrt(c.sections.size) * (c.strong ? 3 : 1);

/**
 * The [key, candidate] pairs repeated often enough. With no minCount, that is
 * three times; a small blog that has fewer than `few` such phrases is topped up
 * with the best of those used twice. They give way one by one as posts are
 * added, so a new post never empties the map.
 */
function repeated(entries, minCount, few) {
  if (minCount) return entries.filter(([, c]) => c.count >= minCount);
  const often = entries.filter(([, c]) => c.count >= 3);
  if (often.length >= few) return often;
  const twice = entries
    .filter(([, c]) => c.count === 2)
    .sort((a, b) => rankOf(b[1]) - rankOf(a[1]) || a[0].localeCompare(b[0]));
  return [...often, ...twice.slice(0, few - often.length)];
}

/**
 * The repeated phrases a language model gets to choose from: the `max` most
 * used, and up to `topics` more that stand in a title or a tag. What a post is
 * about may be written there and seldom in the text.
 */
export function listCandidates(posts, { max = 250, topics = 100, minCount } = {}) {
  const { cand } = collect(posts, readGlossary([], ""));
  const all = repeated([...cand], minCount, 60)
    .sort((a, b) => rankOf(b[1]) - rankOf(a[1]) || a[0].localeCompare(b[0]));
  const named = all
    .slice(max)
    .filter(([, c]) => c.titles)
    .sort((a, b) => b[1].titles - a[1].titles) // The more used first among equals.
    .slice(0, topics);
  return [...all.slice(0, max), ...named]
    .map(([key, c]) => ({
      key,
      text: topForm(c),
      count: c.fresh,
      sections: c.sections.size,
      strong: c.strong,
    }));
}

/** Every word in the posts, and a check that a phrase really occurs in them. */
export function vocabulary(posts) {
  const words = new Map();
  const runs = new Set();
  const korean = koreanWords(posts, sureNouns(posts));
  const read = text => {
    for (const run of tokenize(text.replace(/-/g, " "), korean)) {
      runs.add(` ${run.map(t => t.key).join(" ")} `);
      for (const t of run) {
        if (!t.key) continue;
        const w = words.get(t.key) ?? { count: 0, forms: new Map(), common: isCommon(t) };
        w.count++;
        w.forms.set(t.raw, (w.forms.get(t.raw) ?? 0) + 1);
        words.set(t.key, w);
      }
    }
  };
  for (const p of posts) {
    read(p.title);
    p.tags.forEach(read);
    for (const s of p.sections) [s.heading, ...s.blocks].forEach(read);
  }
  const text = [...runs].join("\n");
  return {
    words,
    has: phrase => {
      const key = phraseKey(phrase);
      return key !== "" && text.includes(` ${key} `);
    },
  };
}

/** One letter added, missing or changed, or two neighbours swapped. */
export function oneSlip(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return (
    x.slice(1) === y.slice(1) ||
    x.slice(1) === y ||
    x === y.slice(1) ||
    (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2))
  );
}

/**
 * Rare words one slip away from a common one. Only suspects: "GEMM" and "GEMV"
 * look the same to this, so suggest.mjs asks about them, and the author decides.
 */
export function listTypos(posts, { max = 60 } = {}) {
  const words = [...vocabulary(posts).words].filter(
    ([key, w]) => !w.common && key.length >= (/[가-힣]/.test(key) ? 3 : 4)
  );
  const common = words.filter(([, w]) => w.count >= 3);
  const digitless = s => s.replace(/\d/g, "");
  const out = [];
  for (const [wrong, w] of words) {
    if (w.count > 2) continue;
    const near = common
      .filter(
        ([right, r]) =>
          r.count >= w.count * 3 &&
          oneSlip(wrong, right) &&
          // Endings ("compile", "compiled") and versions ("gpt2", "gpt3").
          !wrong.startsWith(right) &&
          !right.startsWith(wrong) &&
          digitless(wrong) !== digitless(right)
      )
      .sort((a, b) => b[1].count - a[1].count)[0];
    if (near)
      out.push({
        wrong: topForm(w),
        count: w.count,
        right: topForm(near[1]),
        rightCount: near[1].count,
      });
  }
  return out
    .sort((a, b) => b.rightCount - a.rightCount || a.wrong.localeCompare(b.wrong))
    .slice(0, max);
}

export function buildGraph(posts, lang, config, suggested) {
  const { maxNodes = 80, minCount, linksPerNode = 3 } = config;
  // Hand-written entries come last, so they win over suggested ones.
  const words = readGlossary(
    [...(suggested ?? []), ...(config.glossary ?? [])],
    lang
  );
  const { alias } = words;
  // "Token embedding" belongs to "Embedding": it adds to it and hangs from it.
  const parentOf = new Map();
  for (const g of [...(suggested ?? []), ...(config.glossary ?? [])]) {
    const label = lower(g[lang] ?? g.label);
    const parent = g.parent && alias.get(phraseKey(g.parent));
    if (parent && lower(parent) !== label) parentOf.set(label, parent);
  }
  const banned = new Set((config.exclude ?? []).map(phraseKey));

  // 1. Candidates.
  const { units, cand, korean } = collect(posts, words);

  // 2. Keep phrases that behave like terms: glossary entries, repeated
  //    phrases, or single words the author put in a heading, tag or acronym.
  //    A suggested glossary has already made that choice, so it stands alone.
  const accepted = new Map();
  const terms = [];
  for (const [key, c] of cand) {
    if (banned.has(key)) continue;
    if (alias.has(key)) accepted.set(key, alias.get(key));
    else if (
      !suggested &&
      // A noun needs no heading or tag, only to be used often enough.
      (key.includes(" ") || c.strong || (c.noun && c.count >= 3))
    )
      terms.push([key, c]);
  }
  for (const [key, c] of repeated(terms, minCount, 20))
    accepted.set(key, topForm(c));

  // Common words turn up everywhere but are rarely what a section is about. A
  // single word used often yet seldom in a heading ranks lower; it is not cut.
  const about = new Set(
    posts.flatMap(p =>
      [...p.tags, ...tokenize(p.title, korean).flat().map(t => t.raw)].map(phraseKey)
    )
  );
  // Headings say little in a blog that has hardly any.
  const headed = posts.filter(p => p.sections.some(sec => sec.heading)).length / posts.length;
  const focus = key => {
    const c = cand.get(key);
    if (
      alias.has(key) ||
      key.includes(" ") ||
      about.has(key) ||
      /[a-z][A-Z]|[A-Z]{2}/.test(topForm(c))
    )
      return 1;
    const share = Math.min(1, Math.sqrt(c.headings / (c.fresh * 0.04)));
    return 1 - headed * (1 - Math.max(0.3, share));
  };

  // Names and special terms set a blog apart more than everyday words do.
  const isName = key => {
    const c = cand.get(key);
    return c.proper || (c.capital > 1 && c.capital / c.inside >= 0.7);
  };
  // A tag or glossary entry is the blogger's own choice and never held back.
  const tags = new Set(posts.flatMap(p => p.tags.map(phraseKey)));
  const worth = key =>
    !alias.has(key) &&
    !tags.has(key) &&
    !isName(key) &&
    key.split(" ").every(w => EVERYDAY.has(w))
      ? EVERYDAY_WORTH
      : 1;

  // 3. Count longest matches only, so "score matrix" does not also feed "matrix".
  const nodes = new Map();
  const pairs = new Map();
  const subjects = new Map(); // Keyword -> the posts that are about it, also as a part of a longer name.
  for (const u of units) {
    if (u.about || u.isHeading)
      for (const h of u.hits) {
        const id = accepted.has(h.key) && lower(accepted.get(h.key));
        if (id) subjects.set(id, (subjects.get(id) ?? new Set()).add(u.p));
      }
    const taken = new Map();
    const here = new Set();
    const titled = new Set();
    for (const h of [...u.hits].sort((a, b) => b.n - a.n)) {
      if (!accepted.has(h.key)) continue;
      const used = taken.get(h.run) ?? new Set();
      const span = Array.from({ length: h.n }, (_, k) => h.i + k);
      if (span.some(k => used.has(k))) continue;
      span.forEach(k => used.add(k));
      taken.set(h.run, used);
      const w = u.isHeading ? 3 : 1;
      const line = [accepted.get(h.key)];
      if (h.inTitle) titled.add(lower(line[0]));
      for (let up; (up = parentOf.get(lower(line.at(-1)))); line.push(up))
        if (line.some(l => lower(l) === lower(up))) break;
      for (const label of line) {
        const id = lower(label);
        const node = nodes.get(id) ?? {
          label,
          count: 0,
          seen: 0,
          focus: 0,
          score: 0,
          posts: new Set(),
          name: false,
          refs: new Map(),
        };
        nodes.set(id, node);
        if (u.about && here.has(id)) continue;
        if (!u.isHeading) node.seen++;
        if (h.again) continue;
        if (!u.isHeading) node.count++;
        node.focus = Math.max(node.focus, focus(h.key) * worth(h.key));
        node.score += w;
        node.posts.add(u.p);
        node.name ||= isName(h.key);
        const ref = `${u.p}:${u.s}`;
        node.refs.set(ref, (node.refs.get(ref) ?? 0) + w);
        here.add(id);
      }
    }
    const ids = [...here].sort();
    ids.forEach((a, i) =>
      ids.slice(i + 1).forEach(b => {
        const k = `${a}\t${b}`;
        const pair = pairs.get(k) ?? { together: 0, posts: new Set(), titles: 0, headings: 0 };
        pair.together++;
        if (titled.has(a) && titled.has(b)) pair.titles++;
        if (u.isHeading) pair.headings++;
        if (!u.about && !u.isHeading) pair.posts.add(u.p);
        pairs.set(k, pair);
      })
    );
  }

  const chosen = new Set([...alias.values()].map(lower));

  const widest = Math.max(0, ...[...nodes.values()].map(n => n.posts.size));

  const enough = SUBJECT_IN_TITLE + (SUBJECT - SUBJECT_IN_TITLE) * headed;
  const background = (id, n) => {
    if (n.posts.size < 5) return 1; // Too few to tell.
    const most = Math.min(1, Math.max(0, (n.posts.size / posts.length - MOST + 0.1) / 0.2));
    const subject = Math.min(1, (subjects.get(id)?.size ?? 0) / n.posts.size / enough);
    return 1 - most * (1 - Math.max(BACKGROUND_WORTH, subject));
  };

  // 4. Rank by the number of posts. How often it is written adds less and less,
  //    so three long posts do not outweigh a dozen short ones.
  const ranked = [...nodes]
    // A glossary entry is a detail worth showing even if it is used once.
    .filter(([id, n]) => n.seen >= (chosen.has(id) ? 1 : (minCount ?? 2)))
    .map(([id, n]) => ({
      id,
      ...n,
      rank: Math.max(n.posts.size, n.name ? NAME_SPREAD * widest : 0) * Math.log2(1 + n.score) * n.focus * background(id, n),
    }))
    .sort((a, b) => b.rank - a.rank || a.id.localeCompare(b.id))
    .slice(0, maxNodes);
  const at = new Map(ranked.map((n, i) => [n.id, i]));

  // 5. Links: concepts sharing paragraphs more than their frequency explains.
  const all = [...pairs]
    .map(([k, { together, posts: shared, titles, headings }]) => {
      const ends = k.split("\t").map(id => at.get(id));
      if (ends.includes(undefined)) return null;
      const [a, b] = ends.sort((x, y) => x - y);
      const w = together / Math.sqrt(ranked[a].count * ranked[b].count);
      return { a, b, together, posts: shared.size, titles, headings, w: w * Math.log2(1 + together) };
    })
    .filter(Boolean)
    .sort((x, y) => y.w - x.w);
  const degree = ranked.map(() => 0);
  const kept = new Map();
  const keep = (e, up) => {
    kept.set(e, up);
    degree[e.a]++;
    degree[e.b]++;
  };
  // Two keywords of one title or heading are what the post is about.
  const named = e => e.titles + e.headings > 0;
  // Together in more than one paragraph, and in a fair share of those of the rarer
  // one; or in a paragraph of several posts, which one odd post cannot bring about.
  const related = e =>
    e.posts >= POSTS_TOGETHER ||
    (e.together > 1 &&
      e.together / Math.min(ranked[e.a].count, ranked[e.b].count) >= 0.1);
  // A concept hangs from a more important one that it is related to, or from
  // its parent in the glossary. One without either stands alone: the map may
  // be in several parts.
  ranked.forEach((n, b) => {
    if (!b) return;
    const parent = parentOf.get(n.id);
    const above = parent === undefined ? undefined : at.get(lower(parent));
    const up =
      above < b
        ? (all.find(e => e.a === above && e.b === b) ?? {
            a: above,
            b,
            together: 1,
            posts: 1,
            w: 0,
          })
        : all.find(e => e.b === b && related(e));
    if (up) keep(up, 1);
  });
  // The others may not use up the room of one that has no link yet.
  for (const e of all)
    if (!kept.has(e) && related(e) && !(degree[e.a] && degree[e.b])) keep(e, 0);
  const fill = fits => {
    for (const e of all)
      if (
        !kept.has(e) &&
        fits(e) &&
        degree[e.a] < linksPerNode &&
        degree[e.b] < linksPerNode
      )
        keep(e, 0);
  };
  fill(related);

  // What is still alone, in a small part, or held by nothing but a single
  // link, is joined to the most important keyword that shares a title with it,
  // however many that one has. Without one it stays where it is.
  const part = ranked.map((_, i) => i);
  const partOf = i => (part[i] === i ? i : (part[i] = partOf(part[i])));
  for (const e of kept.keys()) part[partOf(e.a)] = partOf(e.b);
  const home = ranked.map((_, i) => partOf(i));
  const size = Map.groupBy(home, p => p);
  const hung = new Set([...kept].filter(([, up]) => up).map(([e]) => e.b));
  ranked.forEach((_, i) => {
    if (size.get(home[i]).length >= SMALL_PART && degree[i] > 1) return;
    const other = e => (e.a === i ? e.b : e.a);
    const [best] = all
      .filter(e => e.titles && (e.a === i || e.b === i))
      .sort((x, y) => (home[other(x)] === home[i]) - (home[other(y)] === home[i]) || other(x) - other(y));
    if (best && !kept.has(best)) keep(best, best.b === i && !hung.has(i) ? 1 : 0);
  });
  fill(named);

  const max = ranked[0]?.rank ?? 1;
  const topW = all[0]?.w ?? 1;
  return {
    lang,
    posts: posts.map(p => ({ title: p.title, url: p.url, date: p.date ?? null })),
    nodes: ranked.map(n => ({
      label: n.label,
      count: n.count,
      weight: +Math.sqrt(n.rank / max).toFixed(3),
      refs: [...n.refs]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([r]) => {
          const [p, s] = r.split(":").map(Number);
          const { heading, anchor } = posts[p].sections[s] ?? { heading: "", anchor: "" };
          return [p, heading, anchor];
        }),
    })),
    // The last value marks the link a concept hangs from.
    links: [...kept].map(([e, up]) => [
      e.a,
      e.b,
      +(e.w / topW).toFixed(3),
      up,
    ]),
  };
}

/**
 * "/blog/" + the id Astro gives the post, or a pattern such as
 * "/{year}/{month}/{day}/{slug}/", filled in from the file name.
 */
function postUrl(pattern, id, ownSlug) {
  if (!pattern.includes("{"))
    return `${pattern.replace(/\/*$/, "/")}${ownSlug ?? astroId(id)}/`;
  const [, year = "", month = "", day = "", slug] = path.posix
    .basename(id)
    .match(/^(?:(\d{4})-(\d\d)-(\d\d)-)?(.*)$/);
  const parts = { year, month, day, slug };
  return pattern.replace(/\{(\w+)\}/g, (_, k) => parts[k] ?? "");
}

/** All published posts, grouped by language. Folders are relative to `root`. */
export async function loadPosts(sources, root = process.cwd()) {
  const byLang = new Map();
  for (const src of sources) {
    if (!byLang.has(src.lang)) byLang.set(src.lang, []);
    const dir = path.resolve(root, src.dir);
    for await (const file of walk(dir)) {
      const post = parsePost(await readFile(file, "utf8"), file);
      if (!post) continue;
      const id = path
        .relative(dir, file)
        .replace(/\\/g, "/")
        .replace(/(\/index)?\.(mdx?|markdown)$/, "");
      byLang.get(src.lang).push({ ...post, url: postUrl(src.url, id, post.slug) });
    }
  }
  return byLang;
}
