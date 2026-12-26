# astro-oakmap

**[oakmap.app](https://oakmap.app)**: draw a map of any blog from its address, with nothing to install.

A map of what your Astro blog is about, drawn from your posts.

[![A keyword map: Transformer in the middle, linked to Token, Attention block and other topics](https://raw.githubusercontent.com/acornjelly2205/astro-oakmap/main/screenshot.png)](https://acornjelly2205.github.io/map/)

**[See it on a real blog](https://acornjelly2205.github.io/map/)**

- Shows your main topics first, and finer ones as the reader zooms in.
- "See all" fills the window with every keyword at once.
- Picking a keyword lists the posts and sections where it appears.
- Uses your blog's own font and colors, in light and dark mode.
- Is made at build time. No account or API key needed.
- Not using Astro? [Add it with one tag](#any-other-blog).

It reads posts in **English and Korean**. Other languages are not supported yet.

## Set up

Requires Astro 7.

```sh
npx astro add astro-oakmap
```

This installs the package and adds `oakmap()` to your Astro config. It reads the posts in `src/content/blog` and links them to `/blog/`. If yours are somewhere else, say where they are and what address they have:

```js
// astro.config.mjs
import { defineConfig } from "astro/config";
import oakmap from "astro-oakmap";

export default defineConfig({
  integrations: [oakmap({ dir: "src/content/blog", url: "/blog/" })],
});
```

To set it up by hand instead, run `npm install astro-oakmap` and edit the config as above.

Then put the map on any page, such as `src/pages/map.astro`:

```astro
---
import MindMap from "astro-oakmap/MindMap.astro";
---

<MindMap />
```

The map updates when you build, or when you reload the page in development. Posts with `draft: true` and files whose names start with `_` are left out.

## Any other blog

For WordPress and other blogs that let you add a script, paste this tag where the map should go:

```html
<script src="https://cdn.jsdelivr.net/npm/astro-oakmap@0.2.5/embed.js" async></script>
```

There is nothing to install or build. The tag finds your posts through WordPress or your blog's feed and sitemap, and reads them in the visitor's browser when they scroll near the map. The posts are not sent anywhere, and the finished map is kept in that browser for 12 hours. On a blog with many long posts, the Astro version is faster for readers.

To change something, add options to the tag:

```html
<script
  src="https://cdn.jsdelivr.net/npm/astro-oakmap@0.2.5/embed.js"
  data-max="60"
  data-exclude="newsletter, sponsor"
  async
></script>
```

All of them are listed under [Options](#the-script-tag).

If the map does not appear, look for a message starting with `[oakmap]` in the browser console. The usual reasons:

- **No posts found:** set `data-feed` to the address of your feed. It must be on the same site as the page.
- **Testing on your own computer:** the feed has your public address in it, so its posts count as another site. Try it on the published blog.
- **The tag disappears when you save:** your blog service does not allow scripts there.

## More than one language

```js
oakmap({
  sources: [
    { lang: "en", dir: "src/content/blog/en", url: "/blog/" },
    { lang: "ko", dir: "src/content/blog/ko", url: "/ko/blog/" },
  ],
});
```

`<MindMap />` shows the map in the language of the page, using Astro's `i18n` settings. To choose one yourself, write `<MindMap lang="ko" />`.

## Improve the keywords

Keywords are counted in your posts, titles and tags. One that more posts mention is larger, unless it is in most posts but seldom in their titles, tags or headings. Two are linked when they often share a paragraph, or do so in three posts, or stand in one title or heading; the rest stand apart. A few may be odd or appear under two names. You can fix them by hand:

```js
oakmap({
  dir: "src/content/blog",
  url: "/blog/",
  glossary: [{ label: "Matrix multiplication", match: ["GEMM", "matmul"] }],
  exclude: ["learning professional"],
});
```

### Or let Claude do it (optional)

With your own [Anthropic API key](https://platform.claude.com), Claude can choose the real topics, join different names for the same thing, and point out possible typos.

1. Put `ANTHROPIC_API_KEY=your-key` in `.env`, and make sure `.env` is in `.gitignore`.
2. Run `npx astro-oakmap suggest`.
3. Check `mindmap.glossary.json`, then commit it. You can rename, remove or add topics in it.

Your site reads that file and never calls the API, so your host does not need the key. Anthropic bills you for each request, and nothing is sent if your posts have no new phrases.

Topics missing from the file are not shown, so run the command again after you write about something new. The build tells you when. It adds the new topics and leaves the rest as it is, including your edits; a topic you removed does not come back. To start over instead, use `--force`.

To go back to the counted keywords, set `llm: false` or delete `mindmap.glossary.json`.

**What is sent:** repeated phrases and their counts, titles, headings, words that look like typos, and the topics you already have. The full text of your posts is not sent. To see it all first, run `npx astro-oakmap suggest --print`.

## Colors

The map takes the text, background and link colors of the page around it. If that text color is too faint on the background, it uses the page's main text color, or else black or white. To choose others:

```css
mind-map {
  --oakmap-accent: #a8431f;
  --oakmap-background: #fbf3e4;
}
```

The map itself is transparent. Set `--oakmap-background` when it sits on an image or gradient, so the outline around its text matches.

## Options

### `oakmap()`

| Option | Default | |
| --- | --- | --- |
| `dir` | `src/content/blog` | Folder of Markdown or MDX posts |
| `url` | `/blog/` | Address of the posts, such as `/blog/` or `/{year}/{month}/{slug}/` |
| `lang` | your default locale, or `en` | Language of the posts |
| `sources` | | List of `{ dir, url, lang }`, in place of the three above |
| `glossary` | | Keywords to join: `{ label, match, parent, capitalized }` |
| `exclude` | | Keywords to leave out |
| `maxNodes` | `80` | Most keywords on the map |
| `minCount` | fits your blog | Fewest times a keyword must be used |
| `linksPerNode` | `3` | Lower it for fewer lines between keywords |
| `llm` | `true` | Set to `false` to ignore `mindmap.glossary.json` |
| `model` | `claude-haiku-5-5` | Claude model for `suggest` |

Set `dir` and `url` together: the defaults apply only when you give neither.

With a pattern such as `/{year}/{month}/{slug}/`, the date comes from the file name: `2026-01-31-my-post.md`.

### `<MindMap />`

| Prop | Default | |
| --- | --- | --- |
| `height` | `560` | Height of the drawing in pixels, at least 520 on phones |
| `limit` | all | Most keywords to draw |
| `lang` | language of the page | Which map to show |
| `credit` | `true` | Set to `{false}` to leave out the small "Oakmap" link below the map. It is a plain link and tracks nobody |

### The script tag

| Option | Default | |
| --- | --- | --- |
| `data-feed` | found by itself | Address of the RSS or Atom feed. When set, the sitemap is not read, so only posts in the feed are used |
| `data-lang` | language of the page, then of the posts | `en` or `ko`. Set it if your page is marked as another language |
| `data-max` | `40` | Most posts to read, up to 200. More posts take longer to load |
| `data-exclude` | | Keywords to leave out, separated by commas |
| `data-height` | `560` | Height of the drawing in pixels, at least 520 on phones |
| `data-limit` | all | Most keywords to draw |
| `data-target` | where the tag is | CSS selector of the place for the map, such as `#map`. Needed if the tag is in `<head>` |
| `data-credit` | on | Set to `off` to leave out the small "Oakmap" link below the map |

The `oakmap()` options and `mindmap.glossary.json` do not apply to the tag.

## License

[MIT](./LICENSE)
