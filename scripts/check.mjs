// Build check: run before every push (git hook) and in GitHub Actions.
// 1) type-check server + tests  2) syntax-check the page scripts  3) bundle the server  4) run the unit tests
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, readdirSync } from "node:fs";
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

run("Server bundles (esbuild via tsx)", () => {
  const dir = mkdtempSync(join(tmpdir(), "mw-build-"));
  sh(`npx esbuild src/server.ts --bundle --platform=node --format=esm --packages=external --outfile="${join(dir, "server.js")}" --log-level=error`);
});

run("Unit tests (vitest)", () => {
  const out = sh("npx vitest run --reporter=dot");
  const summary = out.split("\n").filter((l) => /Tests\s+\d/.test(l)).map((l) => l.trim()).join(" ");
  if (summary) process.stdout.write(`(${summary.replace(/\s+/g, " ")}) `);
});

const failed = steps.filter(([, ok]) => !ok);
console.log(failed.length ? `\n✕ ${failed.length} check(s) failed` : "\n✓ All checks passed");
process.exit(failed.length ? 1 : 0);
