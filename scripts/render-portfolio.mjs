import { readFile, writeFile } from "node:fs/promises";
import { escapeHtml, sections } from "../assets/portfolio-render.mjs";
import { profileCopy } from "../assets/portfolio-data.mjs";

const file = new URL("../index.html", import.meta.url);
const original = await readFile(file, "utf8");
let page = original;
for (const [name, html] of Object.entries(sections)) {
  const start = `<!-- portfolio:${name} -->`;
  const end = `<!-- /portfolio:${name} -->`;
  const position = page.indexOf(start);
  const finish = page.indexOf(end, position + start.length);
  if (position === -1 || finish === -1) throw new Error(`Missing portfolio region ${name}`);
  const indent = page.slice(page.lastIndexOf("\n", position) + 1, position);
  page = `${page.slice(0, position)}${start}\n${html.split("\n").map((line) => line.trim() ? indent + line.trimEnd() : "").join("\n")}\n${indent}${page.slice(finish)}`;
}

for (const [key, [full]] of Object.entries(profileCopy)) {
  const region = new RegExp(`(data-k-copy="${key}"[^>]*>)[^<]*(<\\/)`, "g");
  page = page.replace(region, (_, before, after) => `${before}${escapeHtml(full)}${after}`);
}

if (process.argv.includes("--check")) {
  if (original !== page) throw new Error("Portfolio HTML is stale. Run node scripts/render-portfolio.mjs.");
} else {
  await writeFile(file, page);
}
