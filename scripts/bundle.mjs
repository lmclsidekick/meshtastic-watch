// Bundles the server into plain JavaScript in one folder (default dist/): used by the Docker image and the build check.
//     node scripts/bundle.mjs [outdir]       then: node <outdir>/server.js
// Packages stay in node_modules (only the app's own code is bundled). --splitting keeps the parts loaded only when
// needed (Bluetooth) in their own files, so their native modules aren't loaded at startup.
import { build } from "esbuild";

const outdir = process.argv[2] ?? "dist";
await build({
  entryPoints: ["src/server.ts", "src/notify-test.ts"],
  bundle: true, splitting: true, platform: "node", format: "esm", packages: "external",
  outdir, logLevel: "error",
});
