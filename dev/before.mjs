/* Runs the app as it was before the redesign (git tag `before-redesign`) on the demo data, for comparing or recording.
   Usage: node dev/before.mjs [port=4174]   then open http://localhost:4174/?demo */
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serve } from "./serve.mjs";

const TAG = "before-redesign";
/* Rebuilds the old app in a temporary folder. It loaded its backend from ribbon-firebase.js, so the demo data goes there. */
export function prepareBefore() {
  const dir = mkdtempSync(join(tmpdir(), "ribbon-before-"));
  const show = f => execFileSync("git", ["show", `${TAG}:${f}`], { maxBuffer: 1 << 26 });
  writeFileSync(join(dir, "index.html"), show("index.html"));
  mkdirSync(join(dir, "icons"));
  for (const f of ["icon-192.png", "icon-512.png", "apple-touch-icon.png"]) writeFileSync(join(dir, "icons", f), show(f));
  cpSync("web/demo.js", join(dir, "ribbon-firebase.js"));
  cpSync("web/demo", join(dir, "demo"), { recursive: true });
  return dir;
}

if (import.meta.url === new URL(process.argv[1], "file://").href) {
  const port = Number(process.argv[2]) || 4174;
  await serve(prepareBefore(), port);
  console.log(`The app as it was, at http://localhost:${port}/?demo`);
}
