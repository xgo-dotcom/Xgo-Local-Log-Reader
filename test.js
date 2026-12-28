// Xgo Local Log Reader v1000.0 — thorough local test suite.
// Run: NODE_PATH=/tmp/node_modules node test.js   (jsdom used when available;
// without jsdom the static structure/spec/honesty checks still run and the
// DOM checks are reported as skipped, not passed.)
"use strict";
const fs = require("fs");
const path = require("path");
const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
const readme = fs.readFileSync(path.join(__dirname, "README.md"), "utf8");

let pass = 0, fail = 0, skipped = 0;
const failures = [];
function check(name, ok) {
  if (ok) { pass++; console.log("PASS  " + name); }
  else { fail++; failures.push(name); console.log("FAIL  " + name); }
}

// ---- Static structure / spec / honesty checks ----
check("title says v1000.0", /<title>Xgo Local Log Reader v1000\.0/.test(html));
check("meta version is 1000.0", /<meta name="version" content="1000\.0">/.test(html));
check("VERSION constant is 1000.0", /var VERSION="1000\.0"/.test(html));
check("no stale v100.0 label in HTML", !/v100\.0(?!\d)/.test(html.replace(/v1000\.0/g, "")));
check("viewport meta (phone-first)", /name="viewport" content="width=device-width,initial-scale=1"/.test(html));
check("left icon rail present", /id="xgo-rail"/.test(html) && /class="xgo-rail-btn"/.test(html));
check("rail CSS fixed left + vertical scrolling",
  /\.xgo-rail\{position:fixed;left:0/.test(html) && /overflow-y:auto/.test(html));
check("no-overflow guard + 390px-covering phone breakpoint",
  /overflow-x:hidden/.test(html) && /body\{padding-left:56px\}/.test(html) &&
  /@media \(max-width:480px\)/.test(html));
check("spec banner present with v1000.0", /id="xgo-spec"/.test(html) && /Xgo Local Log Reader · v1000\.0/.test(html));
check("banner honest limits: no monitoring/blocking/facial recognition",
  /no real network viewing, monitoring or blocking/i.test(html) && /no facial recognition/i.test(html));
check("banner local/offline privacy note",
  /offline-first/i.test(html) && /nothing is sent anywhere/i.test(html));
check("own-logs-only warning kept", /Only your own logs/.test(html));
check("no fetch/XHR/WebSocket in page", !/fetch\(|XMLHttpRequest|WebSocket/.test(html));
check("no external http(s) resources loaded",
  !/<(script|link|img)[^>]+(src|href)=["']https?:\/\//i.test(html));
check("no inline onclick handlers", !/onclick=/.test(html));
check("core controls present (sample/analyse/clear/file/search/export/save)",
  ["btn-sample", "btn-analyse", "btn-clear", "file-input", "search-input",
   "btn-export-txt", "btn-export-csv", "btn-save", "log-input"]
    .every(id => html.includes('id="' + id + '"')));
check("README New specifications v1000.0 section", /## New specifications v1000\.0/.test(readme));
check("README how-to-use steps", /How to use \(steps\)/.test(readme));
check("README honest limits + local/offline privacy",
  /Honest limits/.test(readme) && /Local \/ offline privacy/.test(readme));
check("README guide.png + promo.mp4 refs", /guide\.png/.test(readme) && /promo\.mp4/.test(readme));
check("README ask-first / PR-only / moelzy-merges / All Rights Reserved",
  /[Aa]sk first/.test(readme) && /pull request only/i.test(readme) &&
  /moelzy merges/.test(readme) && /All Rights Reserved/.test(readme));

// ---- DOM behaviour checks (jsdom when available) ----
let JSDOM = null;
try { ({ JSDOM } = require("jsdom")); }
catch (e) {
  for (const p of ["/tmp/node_modules/jsdom", "/tmp/xgo-test/node_modules/jsdom"]) {
    try { ({ JSDOM } = require(p)); break; } catch (e2) { /* keep looking */ }
  }
}
if (!JSDOM) {
  skipped = 1;
  console.log("SKIP  DOM checks (jsdom not installed — set NODE_PATH to a folder with jsdom)");
} else {
  const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, url: "http://localhost/" });
  const d = dom.window.document;
  const api = dom.window.__xgoLogReader;
  check("test hook exposed, version 1000.0", !!api && api.version === "1000.0");
  check("footer stamp shows v1000.0", /v1000\.0/.test(d.getElementById("footer-stamp").textContent));
  const railBtns = Array.from(d.querySelectorAll("#xgo-rail .xgo-rail-btn"));
  check("rail has 6 labelled buttons", railBtns.length === 6 &&
    railBtns.every(b => b.getAttribute("aria-label")));
  check("every rail scroll/click target exists", railBtns.every(b => {
    const s = b.getAttribute("data-rail-scroll"), c = b.getAttribute("data-rail-click");
    return (!s || !!d.getElementById(s)) && (!c || !!d.getElementById(c));
  }));
  // Rail Sample button loads the demo log, rail Analyse analyses it.
  d.querySelector('#xgo-rail [data-rail-click="btn-sample"]').click();
  check("rail Sample button loads sample log + aria-current",
    d.getElementById("log-input").value.length > 0 &&
    d.querySelector('#xgo-rail [data-rail-click="btn-sample"]').getAttribute("aria-current") === "page");
  d.querySelector('#xgo-rail [data-rail-click="btn-analyse"]').click();
  const result = api && api.getLastResult();
  check("rail Analyse button produces a result", !!result && result.total > 0);
  check("sample analysis counts errors/warnings",
    !!result && result.errors >= 1 && result.warnings >= 1);
  check("verdict card shown after analyse", d.getElementById("verdict-card").hidden === false);
  check("stats rendered (total matches result)",
    !!result && d.getElementById("st-total").textContent.trim() === String(result.total));
  // Larger sample via the app hook, then clear.
  api.loadSample("B");
  api.analyse();
  const big = api.getLastResult();
  check("larger sample B analyses (60 lines)", !!big && big.total === 60);
  api.clearAll();
  check("clear empties the log input", d.getElementById("log-input").value === "");
  // Format detection + verdict helpers.
  check("detectFormat recognises JSON lines",
    /json/i.test(String(api.detectFormat(['{"level":"error","msg":"x"}']).format)));
  check("computeVerdict returns a labelled verdict",
    !!api.computeVerdict([], 0) && typeof api.computeVerdict([], 0).label === "string");
  // Theme toggle still works.
  const before = d.documentElement.getAttribute("data-theme");
  d.getElementById("btn-theme").click();
  check("dark-mode toggle flips theme", d.documentElement.getAttribute("data-theme") !== before);
  dom.window.close();
}

console.log("\n" + pass + " passed, " + fail + " failed" +
  (skipped ? ", DOM checks skipped (no jsdom)" : ""));
if (fail) { console.log("Failures: " + failures.join("; ")); process.exit(1); }
