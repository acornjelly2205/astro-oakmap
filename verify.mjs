/** Checks the answer of the language model against the posts. No network. */
import { listCandidates, oneSlip, phraseKey, vocabulary } from "./core.mjs";

/**
 * Trust nothing that is not in the posts.
 * With `before`, { concepts, candidates }, the answer only adds to a glossary
 * that exists: its concepts keep their label, phrases and parent, and only the
 * given candidates may join. Returns the concepts to save, what was added, the
 * phrases that were refused, and the likely typos. Those change nothing by
 * themselves: the model sees no sentences, so it can take "scope" for a slip of
 * "score". The author decides.
 */
export function verify({ concepts, typos = [] }, posts, before) {
  const candidates = before?.candidates ?? listCandidates(posts);
  const known = new Map(candidates.map(c => [c.key, c]));
  const { words, has } = vocabulary(posts);

  // 1. Likely typos, each of them a word the posts use.
  const fixes = new Map();
  const found = [];
  for (const t of typos) {
    const wrong = phraseKey(t.wrong);
    const right = phraseKey(t.right);
    if (t.verdict !== "typo" || !words.has(wrong) || !right || wrong === right)
      continue;
    found.push({
      wrong: t.wrong,
      right: t.right,
      count: words.get(wrong).count,
    });
    if ((words.get(right)?.count ?? 0) > words.get(wrong).count && oneSlip(wrong, right))
      fixes.set(wrong, right);
  }
  const correct = key =>
    key
      .split(" ")
      .map(w => fixes.get(w) ?? w)
      .join(" ");

  // 2. Every phrase must be one of the candidates, and belong to one concept.
  const kept = (before?.concepts ?? []).map(c => ({ ...c, match: [...c.match] }));
  const used = new Set(kept.flatMap(c => c.match.map(phraseKey)));
  const holder = label => {
    const key = phraseKey(label);
    return (
      kept.find(c => c.label === label) ??
      kept.find(c => phraseKey(c.label) === key || c.match.some(m => phraseKey(m) === key))
    );
  };
  const added = [];
  const dropped = [];
  const checked = [];
  for (const c of concepts) {
    const match = c.match.filter(m => {
      const key = phraseKey(m);
      const ok = known.has(key) && !used.has(key);
      if (ok) used.add(key);
      else dropped.push(m);
      return ok;
    });
    if (!match.length) continue;
    const old = holder(c.label.trim());
    if (old) {
      old.match.push(...match);
      added.push(`${match.join(", ")} (${old.label})`);
    } else checked.push({ ...c, match });
  }

  // 3. The label must be a spelling from the posts, and not a likely typo.
  const renamed = new Map();
  for (const c of checked) {
    const old = c.label.trim();
    const key = phraseKey(old);
    let label = old;
    if (!has(old) || correct(key) !== key)
      label = [...c.match].sort((a, b) => {
        const typo = m => correct(phraseKey(m)) !== phraseKey(m);
        const count = m => known.get(phraseKey(m)).count;
        return typo(a) - typo(b) || count(b) - count(a);
      })[0];
    renamed.set(old, label);
    c.label = label;
  }

  for (const c of checked) {
    const parent = c.parent?.trim();
    added.push(c.label);
    kept.push({
      label: c.label,
      match: c.match,
      ...(parent && { parent: renamed.get(parent) ?? parent }),
      ...(c.capitalized && { capitalized: true }),
    });
  }
  return {
    kept,
    added,
    dropped,
    typos: found,
  };
}
