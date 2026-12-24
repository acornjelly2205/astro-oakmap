/** Finds the author's own API key. It is used by the command only, never by the site. */
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseEnv } from "node:util";

const NAME = "ANTHROPIC_API_KEY";

/** False only when git would commit the file. */
function ignored(root, file) {
  try {
    execFileSync("git", ["check-ignore", "-q", file], { cwd: root, stdio: "ignore" });
  } catch (err) {
    return err.status !== 1; // 1: not ignored. Others: no git, or no repository.
  }
  return true;
}

export async function findKey(root) {
  if (process.env[NAME]) return process.env[NAME];
  for (const file of [".env.local", ".env"]) {
    let text;
    try {
      text = await readFile(path.join(root, file), "utf8");
    } catch (err) {
      if (err.code === "ENOENT") continue;
      throw err;
    }
    const key = parseEnv(text)[NAME];
    if (!key) continue;
    if (!ignored(root, file))
      throw new Error(
        `${file} holds your API key, but git would commit it. Add ${file} to .gitignore first. If it was committed before, also run: git rm --cached ${file}`
      );
    return key;
  }
  throw new Error(
    `No API key. Create one at https://platform.claude.com and put this line in .env:\n  ${NAME}=your-key`
  );
}
