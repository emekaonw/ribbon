const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const web = path.join(__dirname, "..", "web");
const read = f => fs.readFileSync(path.join(web, f), "utf8");

test("page shell loads the app, the styles and a backend", () => {
  const html = read("index.html");
  [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach(m => new vm.Script(m[1]));
  assert.ok(html.includes('src="js/app.js"'));
  assert.ok(html.includes('href="css/app.css"'));
  assert.ok(html.includes("ribbon-firebase.js") && html.includes("demo.js"));
  assert.ok(html.includes("%%RIBBON_VERSION%%"), "version placeholder present");
  assert.ok(read("js/views-you.js").includes("%%RIBBON_VERSION%%"), "version placeholder present in the app");
});
test("every module the app imports exists and parses", async () => {
  const seen = new Set();
  const walk = async rel => {
    if (seen.has(rel)) return; seen.add(rel);
    const src = read(rel);
    for (const m of src.matchAll(/from "(\.\/[^"]+)"/g)) await walk(path.posix.join(path.posix.dirname(rel), m[1]));
  };
  await walk("js/app.js");
  assert.ok(seen.size >= 6, "expected the app to be split into modules");
  for (const rel of ["js/state.js", "js/logic.js"]) await import(path.join(web, rel));   /* the DOM-free ones can run under Node */
});
test("service worker compiles, and everything it caches exists", () => {
  const sw = read("sw.js"); new vm.Script(sw);
  const shell = JSON.parse(sw.match(/const SHELL = (\[[^\]]*\]);/)[1]);
  for (const f of shell.filter(f => f !== "./")) assert.ok(fs.existsSync(path.join(web, f)), f);
  for (const f of ["js/app.js", "js/logic.js", "css/app.css", "ribbon-firebase.js"]) assert.ok(shell.includes(f), f + " is cached for offline use");
  for (const f of ["version.json", "icons/maskable-512.png"]) assert.ok(fs.existsSync(path.join(web, f)), f);
  JSON.parse(read("manifest.webmanifest"));
});
