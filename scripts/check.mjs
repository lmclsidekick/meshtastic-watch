// Build check: run before every push (git hook) and in GitHub Actions.
// 1) type-check server + tests  2) syntax-check the page scripts  3) bundle the server  4) run the unit tests
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, readdirSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const steps = [];
const run = (name, fn) => {
  process.stdout.write(`• ${name} ... `);
  try { fn(); console.log("ok"); steps.push([name, true]); }
  catch (e) {
    console.log("FAILED");
    // show everything the failing command printed (some tools put the reason on stderr)
    console.error([e.stdout, e.stderr].filter(Boolean).join("\n").trim() || String(e.message || e));
    steps.push([name, false]);
  }
};
const sh = (cmd) => execSync(cmd, { stdio: "pipe", encoding: "utf8" });

run("TypeScript type-check (src/, tests/)", () => sh("npx tsc --noEmit -p ."));

run("Page script syntax (public/index.html)", () => {
  const html = readFileSync("public/index.html", "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  if (!scripts.length) throw new Error("no inline <script> found in public/index.html");
  const dir = mkdtempSync(join(tmpdir(), "mw-check-"));
  scripts.forEach((src, i) => { const f = join(dir, `page${i}.js`); writeFileSync(f, src); sh(`node --check "${f}"`); });
  for (const f of readdirSync("public").filter((f) => f.endsWith(".js"))) sh(`node --check "public/${f}"`);
});

run("Server bundles (as in the Docker image)", () => {
  const dir = mkdtempSync(join(tmpdir(), "mw-build-"));
  sh(`node scripts/bundle.mjs "${dir}"`);
  // Bluetooth's native module must load only when a Bluetooth radio is used (it isn't built in the Docker image)
  if (/^import[^;]*"@abandonware\/noble"/m.test(readFileSync(join(dir, "server.js"), "utf8"))) {
    throw new Error("server.js loads @abandonware/noble at startup: keep Bluetooth behind a dynamic import()");
  }
});

// The failed tests and why, from vitest's JSON results: listed first, so they show even when the full output is long
const testFailures = (file) => {
  if (!existsSync(file)) return "";
  const plain = (s) => String(s ?? "").replace(/\x1b\[[0-9;]*m/g, "");
  const lines = [];
  for (const f of JSON.parse(readFileSync(file, "utf8")).testResults ?? []) {
    const name = plain(f.name).replace(/^.*[\\/](tests[\\/])/, "$1");
    const failed = (f.assertionResults ?? []).filter((a) => a.status === "failed");
    if (f.status === "failed" && !failed.length) lines.push(`✕ ${name}: ${plain(f.message).slice(0, 2000)}`);
    for (const a of failed) lines.push(`✕ ${name} > ${a.fullName}\n    ${plain((a.failureMessages ?? []).join("\n")).slice(0, 2000).replace(/\n/g, "\n    ")}`);
  }
  return lines.length ? `Failed tests:\n${lines.join("\n")}\n` : "";
};

run("Unit tests (vitest)", () => {
  const results = join(mkdtempSync(join(tmpdir(), "mw-test-")), "results.json");
  let out;
  try { out = sh(`npx vitest run --reporter=dot --reporter=json --outputFile.json="${results}"`); }
  catch (e) { e.stdout = testFailures(results) + (e.stdout ?? ""); throw e; }
  const summary = out.split("\n").filter((l) => /Tests\s+\d/.test(l)).map((l) => l.trim()).join(" ");
  if (summary) process.stdout.write(`(${summary.replace(/\s+/g, " ")}) `);
});

const failed = steps.filter(([, ok]) => !ok);
console.log(failed.length ? `\n✕ ${failed.length} check(s) failed` : "\n✓ All checks passed");
// exitCode, not exit(): on Linux a pipe (as in GitHub Actions) takes output in the background, and exit() would cut it off
process.exitCode = failed.length ? 1 : 0;
