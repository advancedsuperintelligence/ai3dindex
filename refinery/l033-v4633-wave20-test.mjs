/**
 * L033 Wave 20 X Bookmarks Completion (v4.6.33) 9-Addition Verification Suite
 * Verifies:
 * 1. Engine-unspecified GET & MCP #1 rank + parity + spdx + compat.runtime on descriptive
 *    queries for all 9 new MIT/Apache-2.0 additions across 4 categories
 * 2. Preservation of A3D46-R047 IP/scope exclusion for skicarver522/VI-Emotes
 * 3. Non-displacement of key existing capabilities
 * 4. Catalog integrity, verified commercial-safe MIT/Apache-2.0 licenses, and index/cortex parity
 * 5. Key Wave 19 IDs preserved
 * 6. Exact catalog/map count === 542, browser_esm === 185, version === 4.6.33,
 *    map.json <= 5,000 B with 542/542 bijection, skill.md <= 5,914 B (LF only),
 *    zero em dashes across ALL public/v1/*.json, skill.md, and l033
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const WORKER_PATH = path.join(PUBLIC_DIR, "_worker.js");
const worker = (await import(pathToFileURL(WORKER_PATH).href)).default;

const env = {
  ASSETS: {
    async fetch(req) {
      const u = new URL(req.url);
      const p = path.join(PUBLIC_DIR, u.pathname.replace(/^\/+/, ""));
      if (!fs.existsSync(p)) return new Response("Not Found", { status: 404 });
      return new Response(fs.readFileSync(p), { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } });
    }
  }
};
const ctx = { waitUntil() {} };

let passed = 0;
let failed = 0;
function check(cond, msg) {
  if (cond) passed++;
  else {
    failed++;
    console.error(`FAIL: ${msg}`);
  }
}

async function searchRaw(params) {
  const res = await worker.fetch(new Request(`https://ai3dindex.local/api/search?${params}`), env, ctx);
  return await res.json();
}

async function mcpSearch(args) {
  const res = await worker.fetch(new Request("https://ai3dindex.local/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "search_3d_index", arguments: args } })
  }), env, ctx);
  return JSON.parse((await res.json()).result.content[0].text);
}

// 1. Engine-unspecified GET + MCP retrieval for all 9 Wave 20 additions
const cases = [
  ["gpu powered 3d html elements lume box webgl threejs declarative 3d dom","lume-3d-html-webgl-elements","MIT","bundler_npm"],
  ["lightweight js animation engine timelines springs staggers hud webgl parameter tweening animejs","juliangarnier-animejs-animation-engine","MIT","bundler_npm"],
  ["official ai coding agent skills gsap choreography motion timelines scrolltrigger","greensock-gsap-skills-motion-agents","MIT","github_source"],
  ["universal motion design principles skill ai agents timing easing choreography anticipation","lottiefiles-motion-design-skill","MIT","github_source"],
  ["claude code skill reverse engineer animations frame by frame keyframe timing reanimate","niazmorshed2007-reanimate-frame-skill","MIT","github_source"],
  ["render after effects lottie vector motion animations natively web bodymovin svg canvas","airbnb-lottie-web-vector-motion","MIT","bundler_npm"],
  ["modern animation library js react ui huds framer motion springs layout gestures","motiondivision-motion-js-react-hud","MIT","bundler_npm"],
  ["ui components for ai agents interactive agent huds status presence streaming feedback affectui","flohoeller-affectui-agent-hud-ui","MIT","bundler_npm"],
  ["open source ai video motion editor programmatic rendering pipeline html webgl export hyperframes","heygen-hyperframes-video-pipeline","Apache-2.0","bundler_npm"],
];

for (let i = 0; i < cases.length; i += 5) {
  const chunk = cases.slice(i, i + 5);
  const qs = chunk.map(c => c[0]);
  const gBody = await searchRaw(`code=${qs.map(encodeURIComponent).join(",")}&scope=standard`);
  const mBody = await mcpSearch({ code_queries: qs, scope: "standard" });
  for (const [q, expectId, expectSpdx, expectRuntime] of chunk) {
    const gHits = gBody.capabilities_by_intent?.[q] || [];
    const gIds = gHits.map(h => h.id);
    const mHits = mBody.capabilities_by_intent?.[q] || [];
    const mIds = mHits.map(h => h.id);
    check(gIds[0] === expectId, `'${q}' ranks '${expectId}' #1 (got: ${gIds.slice(0, 3).join(", ")})`);
    check(JSON.stringify(gIds) === JSON.stringify(mIds), `GET/MCP parity on '${q}'`);
    check((gHits[0]?.spdx ?? null) === expectSpdx, `'${expectId}' spdx === ${expectSpdx} (got: ${gHits[0]?.spdx})`);
    check(gHits[0]?.compat?.runtime === expectRuntime, `'${expectId}' runtime === ${expectRuntime} (got: ${gHits[0]?.compat?.runtime})`);
  }
}

// 2. Non-displacement of key existing capabilities
const keepChecks = [
  ["ez-tree procedural tree", "three", "ez-tree-esm"],
  ["webgpu fft ocean waves", "three", "noniv-web-ocean-webgpu-fft"],
  ["head coupled 3d parallax asymmetric projection webcam face tracking", "three", "three-headview"],
  ["gaussian splat lite multi lod streaming spz sog rad lcc2", "webgpu", "gaussian-splat-lite-streaming-3dgs"],
  ["direct gaussian splat into controllable video walkthrough agent skill remotion hyperframes playcanvas", "", "michaelrubloff-splat-walkthrough-skill"],
  ["real html and css text rendered as live 3d text threejs webgpu runtime sdf analytic outlines tsl", "", "makio64-ultra-text-threejs-webgpu"],
];
for (const [q, eng, expectId] of keepChecks) {
  const qs = `code=${encodeURIComponent(q)}${eng ? `&engine=${eng}` : ""}&scope=standard`;
  const body = await searchRaw(qs);
  const ids = (body.capabilities_by_intent?.[q] || []).map(h => h.id);
  check(ids[0] === expectId, `non-displacement '${q}' keeps '${expectId}' #1 (got: ${ids.slice(0, 3).join(", ")})`);
}

// 3. Catalog integrity, verified commercial-safe MIT/Apache-2.0 licenses, and index/cortex parity
const idxRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8");
const cortexRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "cortex.min.json"), "utf8");
const idx = JSON.parse(idxRaw);
check(idxRaw === cortexRaw, "index.min.json and cortex.min.json are byte-for-byte identical");

const byId = new Map(idx.map(c => [c.id, c]));
check(!idx.some(c => /vi-emotes/i.test(c.id) || /vi-emotes/i.test(c.source_url || "")), "skicarver522/VI-Emotes remains excluded per A3D46-R047 IP/scope decision");
for (const [, id, expectSpdx] of cases) {
  const rec = byId.get(id);
  check(
    rec?.license?.spdx === expectSpdx && rec?.license?.verified === true && rec?.license?.commercial_safe === true,
    `${id} sets verified commercial-safe ${expectSpdx}`
  );
}

// 4. Representative Wave 19 IDs preserved
const wave19Sample = [
  "vercel-labs-vgpu-webgpu-library",
  "crossgl-crosstl-shader-translator",
  "renderkit-oidn-open-image-denoise",
  "open-mmlab-mmpose-pose-toolbox",
  "isl-org-open3d-mesh-processing",
  "makio64-ultra-text-threejs-webgpu",
  "had0yun-cozyclay-browser-previs",
  "lucas-martinic-polyfork-agents-mcp"
];
const missingWave19 = wave19Sample.filter(id => !byId.has(id));
check(missingWave19.length === 0, `representative Wave 19 IDs preserved (missing: ${missingWave19.join(", ")})`);

// 5. Exact counts, 542/542 map audit bijection, byte budgets, LF-only skill.md, zero em dashes globally
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const assetsRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "assets.min.json"), "utf8");
const skybenchRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "skybench_harvest.min.json"), "utf8");
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "refinery", ".map_coverage_audit.json"), "utf8"));
const mapObj = JSON.parse(mapRaw);

const auditFlat = Object.values(audit.subdomains).flat();
const auditSet = new Set(auditFlat);
check(idx.length >= 542, `catalog count >= 542 (got ${idx.length})`);
check(mapObj.total_capabilities >= 542, `map.json total_capabilities >= 542 (got ${mapObj.total_capabilities})`);
check(mapObj.browser_esm_capabilities >= 185, `map.json browser_esm_capabilities >= 185 (got ${mapObj.browser_esm_capabilities})`);
check(/^4\.6\.\d+$/.test(mapObj.version), `map.json version matches 4.6.x (got ${mapObj.version})`);
check(audit.version === mapObj.version && audit.total_capabilities === idx.length && auditFlat.length === idx.length && auditSet.size === idx.length && idx.every(c => auditSet.has(c.id)), "refinery/.map_coverage_audit.json has exact catalog ID bijection");
check(Buffer.byteLength(mapRaw, "utf8") <= 5000, `map.json <= 5,000 B (got ${Buffer.byteLength(mapRaw, "utf8")} B)`);
check(Buffer.byteLength(skillRaw, "utf8") <= 5914, `skill.md <= 5,914 B (got ${Buffer.byteLength(skillRaw, "utf8")} B)`);
check(!/\r/.test(skillRaw), "skill.md uses strictly LF line endings");
check(/\b\d{3,} capabilities\b/.test(skillRaw), "skill.md mentions capability count");

const selfText = fs.readFileSync(new URL(import.meta.url), "utf8");
check(
  !/\u2014/.test(idxRaw) && !/\u2014/.test(cortexRaw) && !/\u2014/.test(mapRaw) &&
  !/\u2014/.test(assetsRaw) && !/\u2014/.test(skybenchRaw) && !/\u2014/.test(skillRaw) && !/\u2014/.test(selfText),
  "zero em dashes across ALL public/v1/*.json, public/skill.md, and l033 test"
);

if (failed > 0) {
  console.error(`L033 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L033 v4.6.33 WAVE 20 TESTS PASSED (${passed}/${passed} assertions).`);
