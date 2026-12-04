import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const validator = fileURLToPath(new URL("./validate-writeup-output.mjs", import.meta.url));

function runFixture(t, files) {
  const temp = realpathSync(tmpdir());
  const output = mkdtempSync(join(temp, "writeup-output-test-"));
  t.after(() => {
    if (dirname(realpathSync(output)) === temp) rmSync(output, { recursive: true });
  });
  for (const [name, content] of Object.entries(files)) {
    const file = join(output, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
  return spawnSync(process.execPath, [validator, output], { encoding: "utf8" });
}

test("accepts local image files, linked routes and anchors, and ignores external URLs", (t) => {
  const result = runFixture(t, {
    "writeups/first/index.html": `
      <link rel="canonical" href="https://site.test/writeups/first/">
      <h1 id="intro">First</h1>
      <img src="/images/evidence%20one.png">
      <a href="#intro">Intro</a>
      <a href="#top">Back to top</a>
      <a href="../second#chart">Second</a>
      <a href="https://site.test/writeups/second/">Canonical site link</a>
      <a href="https://external.test/missing">External link</a>
      <a href="mailto:contact@example.test">Email</a>
      <code>&lt;img src="/ignore.png"&gt;</code>`,
    "writeups/second/index.html": '<h1 id="chart">Chart</h1>',
    "images/evidence one.png": "",
  });
  assert.equal(result.status, 0, result.stderr);
});

test("fails on broken local images, routes, and fragments while retaining case sensitivity", (t) => {
  const result = runFixture(t, {
    "writeups/first/index.html": `
      <link rel="canonical" href="https://site.test/writeups/first/">
      <img src="/images/Evidence.png">
      <img src="/images/missing.png">
      <a href="/writeups/missing/">Missing page</a>
      <a href="https://site.test/writeups/missing/">Missing absolute site page</a>
      <a href="/%zz">Invalid encoding</a>
      <a href="../second/#missing">Missing heading</a>`,
    "writeups/second/index.html": '<h1 id="chart">Chart</h1>',
    "images/evidence.png": "",
  });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /writeups\/first\/index\.html/);
  assert.match(result.stderr, /\/images\/Evidence\.png/);
  assert.match(result.stderr, /\/images\/missing\.png/);
  assert.match(result.stderr, /href="\/writeups\/missing\/"/);
  assert.match(result.stderr, /href="https:\/\/site\.test\/writeups\/missing\/"/);
  assert.match(result.stderr, /href="\/%zz" \(invalid URL\)/);
  assert.match(result.stderr, /\.\.\/second\/#missing/);
});

test("fails cleanly when no writeup pages were produced", (t) => {
  const result = runFixture(t, {});
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /No generated writeup pages found/);
});
