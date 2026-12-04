// Check the generated pages so Markdown, Obsidian embeds, and layout links use
// the same validation path. External URLs are never fetched.
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "parse5";

const output = resolve(process.argv[2] ?? "dist");
const files = new Set(
  readdirSync(output, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(output.length + 1).replaceAll("\\", "/")),
);
const writeupPages = [...files].filter((file) => file.startsWith("writeups/") && file.endsWith(".html"));
const pages = new Map();
const fallbackOrigin = "https://local-build.invalid";

function readPage(file) {
  if (pages.has(file)) return pages.get(file);
  const page = { anchors: new Set(), references: [], origin: fallbackOrigin };
  const walk = (node) => {
    const attributes = Object.fromEntries((node.attrs ?? []).map(({ name, value }) => [name, value]));
    if (attributes.id) page.anchors.add(attributes.id);
    if (node.tagName === "a" && attributes.name) page.anchors.add(attributes.name);
    if (node.tagName === "a" && attributes.href) {
      page.references.push({ attribute: "href", value: attributes.href });
    }
    if (node.tagName === "img" && attributes.src) {
      page.references.push({ attribute: "src", value: attributes.src });
    }
    if (node.tagName === "link" && attributes.rel === "canonical" && attributes.href) {
      page.origin = new URL(attributes.href, fallbackOrigin).origin;
    }
    for (const child of node.childNodes ?? []) walk(child);
  };
  walk(parse(readFileSync(join(output, file), "utf8")));
  pages.set(file, page);
  return page;
}

function resolveTarget(file, reference, origin) {
  const pageUrl = "/" + file.split("/").map(encodeURIComponent).join("/").replace(/(^|\/)index\.html$/, "$1");
  const url = new URL(reference.value, origin + pageUrl);
  if (url.origin !== origin) return;

  const segments = url.pathname.slice(1).split("/").map(decodeURIComponent);
  if (segments.some((segment) => /[\\/]/.test(segment))) return "invalid path";
  const path = segments.join("/");
  const index = [path.replace(/\/$/, ""), "index.html"].filter(Boolean).join("/");
  const target = reference.attribute === "href" && files.has(index) ? index : path;
  if (!files.has(target)) return "missing file or path case mismatch";
  const fragment = decodeURIComponent(url.hash.slice(1)).split(":~:", 1)[0];
  if (reference.attribute === "href" && fragment && fragment.toLowerCase() !== "top" &&
      target.endsWith(".html") && !readPage(target).anchors.has(fragment)) {
    return "missing fragment";
  }
}

if (!writeupPages.length) {
  console.error("No generated writeup pages found. Build the site before running the check.");
  process.exit(1);
}

let checked = 0;
let failures = 0;
for (const file of writeupPages) {
  const { references, origin } = readPage(file);
  for (const reference of references) {
    checked++;
    let problem;
    try {
      problem = resolveTarget(file, reference, origin);
    } catch (error) {
      if (!(error instanceof URIError || error instanceof TypeError)) throw error;
      problem = "invalid URL";
    }
    if (problem) {
      failures++;
      console.error(`${file}: ${reference.attribute}="${reference.value}" (${problem})`);
    }
  }
}

if (failures) process.exitCode = 1;
else console.log(`Writeup output validation passed: ${writeupPages.length} pages and ${checked} references checked.`);
