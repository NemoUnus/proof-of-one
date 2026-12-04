// SPDX-License-Identifier: Apache-2.0
// Turns the full consent text (docs/pilot/consent-v0.8*.md) into simple blocks that the Android
// app and the iPhone page show in place, without a browser or a Markdown library:
//   {t:"h", s}  heading     {t:"p", s}  paragraph     {t:"li", s, n?}  list item (n: its number in a numbered list)
//   {t:"row", a, b}  one row of a table: a = its first cell, b = "Header: cell" lines for the rest
// Inline Markdown (**bold**, *italic*, `code`, [text](link)) is reduced to its text.
// Usage: node docs/pilot/consent-blocks.mjs   (writes the files listed in OUT; run it after every change to the text)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, "..", "..");
const SRC = { en: "consent-v0.8.md", fa: "consent-v0.8-fa.md" };
const OUT = (lang) => [
  join(root, "reference/android-prototype/app/src/main/assets", `consent-v0.8-${lang}.json`),
  join(root, "reference/iphone", `consent-v0.8-${lang}.json`),
];

const inline = (s) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1").replace(/`([^`]+)`/g, "$1").replace(/<[^>]+>/g, "").trim();
const cells = (line) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => inline(c));

export function blocks(md) {
  const out = [], lines = md.split("\n");
  let para = [], head = null;
  const flush = () => { if (para.length) { out.push({ t: "p", s: inline(para.join(" ")) }); para = []; } };
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (/^<\/?div/.test(line.trim())) continue;
    if (!line.trim()) { flush(); head = null; continue; }
    let m;
    if ((m = line.match(/^#{1,6}\s+(.*)$/))) { flush(); out.push({ t: "h", s: inline(m[1]) }); continue; }
    if (line.trim().startsWith("|")) {
      flush();
      if (/^\|[\s|:-]+\|$/.test(line.trim())) continue;   // the separator row
      const c = cells(line);
      if (!head) { head = c; continue; }
      out.push({ t: "row", a: c[0], b: c.slice(1).map((x, i) => head[i + 1] + ": " + x).join("\n") });
      continue;
    }
    if ((m = line.match(/^\s*([-*]|\d+\.|[۰-۹]+\.)\s+(.*)$/))) { flush(); out.push(/^[-*]$/.test(m[1]) ? { t: "li", s: inline(m[2]) } : { t: "li", n: m[1].replace(".", ""), s: inline(m[2]) }); continue; }
    para.push(line.trim());
  }
  flush();
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [lang, f] of Object.entries(SRC)) {
    const json = JSON.stringify(blocks(readFileSync(join(here, f), "utf8")), null, 1) + "\n";
    for (const o of OUT(lang)) writeFileSync(o, json);
    console.log(lang, "→", OUT(lang).join(", "));
  }
}
