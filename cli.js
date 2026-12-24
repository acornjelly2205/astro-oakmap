#!/usr/bin/env node
/* eslint-disable no-console */
import { getViteConfig } from "astro/config";
import { findKey } from "./key.mjs";
import { suggest } from "./suggest.mjs";

const HELP = `astro-oakmap suggest   Let Claude choose and group the keywords of your map.

Uses your own API key: ANTHROPIC_API_KEY, from the environment or .env.
Saves mindmap.glossary.json. Commit it; the build reads it and needs no key.
Run it again after writing about something new: it adds the new topics and
keeps the rest of the file, with your edits.
Phrases, counts, titles and headings are sent. The text of the posts is not.

  --print   show what would be sent, and stop
  --force   start over, and lose your edits to the file`;

const [command, ...args] = process.argv.slice(2);
const root = process.cwd();

/** The options given to oakmap() in astro.config, so they are written once. */
async function readOptions() {
  await getViteConfig({}, { root, logLevel: "error" })({
    mode: "production",
    command: "build",
  });
  const found = globalThis[Symbol.for("astro-oakmap")];
  if (!found)
    throw new Error("Add oakmap() to the integrations in your Astro config first.");
  return found;
}

if (command !== "suggest") {
  console.log(HELP);
  process.exitCode = !command || /^(-h|--help|help)$/.test(command) ? 0 : 1;
} else
  try {
    const { llm, ...options } = await readOptions();
    await suggest({
      ...options,
      getKey: () => findKey(options.root),
      force: args.includes("--force"),
      print: args.includes("--print"),
    });
    if (llm === false)
      console.log("[oakmap] llm is false in your settings, so the map does not use it.");
  } catch (err) {
    console.error(`[oakmap] ${err.message}`);
    process.exitCode = 1;
  }
