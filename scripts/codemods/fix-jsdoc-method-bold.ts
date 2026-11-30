/**
 * One-off cleanup: fix the `* **METHOD* ` JSDoc typo (missing trailing `**`).
 * Several endpoint files have this and it breaks the audit's regex-based
 * method+path extraction.
 *
 * Idempotent.
 */

import { readFileSync, writeFileSync, globSync } from "node:fs";
import { resolve } from "node:path";

const projectRoot = resolve(import.meta.dirname, `../..`);

const targetFiles = globSync(`packages/client/src/**/*.ts`, {
  cwd: projectRoot
});

let changed = 0;
for (const rel of targetFiles) {
  const file = resolve(projectRoot, rel);
  const source = readFileSync(file, `utf8`);
  // Match: leading `* ` indent (any spaces), `**`, METHOD, `*` (single), space, backtick.
  // Replace the trailing single `*` with `**`.
  const next = source.replaceAll(
    /^(?<head>\s+\*\s+\*\*(?:GET|POST|PUT|PATCH|DELETE))\*(?<tail>\s+`)/gm,
    `$<head>**$<tail>`
  );
  if (next !== source) {
    writeFileSync(file, next, `utf8`);
    changed++;
  }
}
console.log(`fix-jsdoc-method-bold: ${changed} files updated`);
