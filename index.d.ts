import type { AstroIntegration } from "astro";

export interface Source {
  /** Folder of Markdown or MDX posts, relative to the project. */
  dir: string;
  /** Address of the posts: "/blog/", or a pattern such as "/{year}/{month}/{day}/{slug}/". */
  url: string;
  /** Language of the posts. Default: i18n.defaultLocale, or "en". */
  lang?: string;
}

export interface GlossaryEntry {
  /** Name to print. */
  label: string;
  /** Other spellings of the same thing. */
  match?: string[];
  /** Label of the broader keyword this one belongs to. */
  parent?: string;
  /** Count it only when capitalised. */
  capitalized?: boolean;
}

export interface Settings {
  /** Most keywords on the map. Default 80. */
  maxNodes?: number;
  /** Least uses of a keyword. Default: fits the size of the blog. */
  minCount?: number;
  /** Most links per keyword. Default 3. */
  linksPerNode?: number;
  glossary?: GlossaryEntry[];
  /** Words to keep off the map. */
  exclude?: string[];
  /** Use the glossary saved by "npx astro-oakmap suggest". Default true. */
  llm?: boolean;
  /** Claude model for "npx astro-oakmap suggest". */
  model?: string;
}

/** Without `dir`, `url` and `sources`: posts in "src/content/blog", at "/blog/". */
export interface DefaultSource {
  dir?: undefined;
  url?: undefined;
  sources?: undefined;
  /** Language of the posts. Default: i18n.defaultLocale, or "en". */
  lang?: string;
}

export type Options = Settings & (Source | { sources: Source[] } | DefaultSource);

export default function oakmap(options?: Options): AstroIntegration;
