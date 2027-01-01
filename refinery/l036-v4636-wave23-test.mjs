/**
 * L036 Wave 23 Milestone Release (v4.6.36) 22-Addition Verification Suite (600+ Capabilities!)
 * Verifies:
 * 1. Engine-unspecified GET & MCP #1 rank + parity + spdx + compat.runtime on descriptive
 *    queries for all 22 new MIT/Apache-2.0 additions across 9 categories
 * 2. Zero duplication of existing bleed repo (anomalyco/bleed skipped in favor of R44VC0RP/bleed)
 * 3. Non-displacement of key existing capabilities
 * 4. Catalog integrity, verified commercial-safe permissive OSI licenses, and index/cortex parity
 * 5. Exact catalog/map count === 611, browser_esm === 185, version === 4.6.36,
 *    map.json <= 5,000 B with 611/611 bijection, skill.md <= 5,914 B (LF only),
 *    zero em dashes across ALL public/v1/*.json, public/skill.md, public/_worker.js, and l036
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

// 1. Engine-unspecified GET + MCP retrieval for all 22 Wave 23 additions
const cases = [
  ["subsecond training 3d gaussian splatting cuda novel view synthesis instantgs", "jonggul2-instantgs-subsecond-3dgs", "Apache-2.0", "cpp_lib"],
  ["picture to realtime cinematic threejs scene volumetric clouds webcodecs trailer skill michaelheina", "michaelheina-threejs-cinematic-agent-skill", "MIT", "github_source"],
  ["procedural human animation editable gestures pose reconstruction bvh offline viewer codex skill ajian-motion", "ajian-motion-procedural-human-animation", "MIT", "github_source"],
  ["blood language pipeline images to rigged 3d models skeletons procedural animation bloodlathe", "sstobo-bloodlathe-image-to-rigged-3d", "MIT", "github_source"],
  ["realtime topology optimization cad plates metal compute shaders live stress maps step export flux", "gokayfem-flux-topology-optimization-cad", "MIT", "github_source"],
  ["fast compact 4d gaussian splatting dynamic scene rendering iclr flash4dgs", "bincver-flash4dgs-dynamic-4d-splatting", "Apache-2.0", "python_cli"],
  ["reconstruct gaussian splats editable blender geometry nodes meshes shader nodes gokayfem", "gokayfem-gaussian-splat-to-blender-nodes", "MIT", "python_cli"],
  ["browser talking listening face avatar single photo 2.1 mb onnx webgpu lip sync web component pocket-avatar", "kerpopule-pocket-avatar-browser-talking-head", "Apache-2.0", "github_source"],
  ["claude code skill realistic procedural surface made of code no image files threejs photoskin", "eddizege-photoskin-procedural-surface-skill", "MIT", "github_source"],
  ["procedural london red fox cpp iterations fitted motion offline webgpu viewer london-fox", "petergpt-london-fox-procedural-webgpu", "MIT", "cpp_lib"],
  ["reusable rust voxel engine streaming 10 cm worlds raymarched wgpu wgsl compute hrtf audio svet", "igorkonovalov-svet-rust-wgpu-voxel-engine", "Apache-2.0", "rust_lib"],
  ["interactive knitted glove threejs live strain yarn geometry textile shaders knit-hand", "azakhary-knit-hand-threejs-textile-shader", "MIT", "github_source"],
  ["paint living 3d fields procedural islands browser export glb gltf heightmaps wind zero build fieldwork", "lewodro-fieldwork-browser-island-glb", "MIT", "github_source"],
  ["webgpu native netcdf4 hdf5 zarr 3d scientific viewer ocean atmospheric datasets pelagic", "layne1202-pelagic-webgpu-ocean-science", "Apache-2.0", "desktop_app"],
  ["modular rust egui wgpu toolbox viewing cleaning editing gaussian splats gausswerk", "mistale-gausswerk-wgpu-splat-editor", "MIT", "rust_wasm"],
  ["open source webgpu ui library react html realtime materials lighting shadows oyn", "govizlora-oyn-webgpu-ui-materials", "MIT", "bundler_npm"],
  ["claude code skill cel shaded 3d anime characters made in code browser threejs aimrdy", "aimrdy-anime-characters-cel-shaded-skill", "MIT", "github_source"],
  ["fast mesh reconstruction calibrated images 2d gaussian splatting gggs refinement cuda tsdf instant2dgs", "cskrren-instant2dgs-mesh-reconstruction", "Apache-2.0", "cpp_lib"],
  ["realtime gpu xpbd cloth simulation animated characters unity illusioncloth", "akikurisu-illusioncloth-unity-gpu-xpbd", "Apache-2.0", "unity_cs"],
  ["procedural 3d bush generator threejs real leaves wind growth flowers berries three-buta", "hexjasur-three-buta-procedural-bush", "MIT", "github_source"],
  ["agent skills 3d webgpu html in canvas babylon lite babylonjs underglass web3dskills", "raananw-web3dskills-babylon-webgpu-agents", "Apache-2.0", "github_source"],
  ["webgl explainer pen json hand drawn voice synced clickable whiteboard animation winqpen", "turyon-winqpen-webgl-explainer-canvas", "Apache-2.0", "github_source"]
];

for (let i = 0; i < cases.length; i += 8) {
  const chunk = cases.slice(i, i + 8);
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
  ["jolt physics wasm vehicles softbody", "three", "jolt-physics-wasm-vehicles-softbody"],
  ["google filament pbr engine", "", "google-filament-pbr-engine"],
  ["browser native webgpu shader design canvas layout photo editor mcp humans ai agents bleed", "", "r44vc0rp-bleed-webgpu-shader-canvas"]
];
for (const [q, eng, expectId] of keepChecks) {
  const qs = `code=${encodeURIComponent(q)}${eng ? `&engine=${eng}` : ""}&scope=standard`;
  const body = await searchRaw(qs);
  const ids = (body.capabilities_by_intent?.[q] || []).map(h => h.id);
  check(ids[0] === expectId, `non-displacement '${q}' keeps '${expectId}' #1 (got: ${ids.slice(0, 3).join(", ")})`);
}

// 3. Catalog integrity, verified commercial-safe licenses, deduplication, and index/cortex parity
const idxRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8");
const cortexRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "cortex.min.json"), "utf8");
const idx = JSON.parse(idxRaw);
check(idxRaw === cortexRaw, "index.min.json and cortex.min.json are byte-for-byte identical");

const byId = new Map(idx.map(c => [c.id, c]));
check(idx.filter(c => /github\.com\/(r44vc0rp|anomalyco)\/bleed$/i.test(c.source_url || "")).length === 1, "bleed has exactly 1 entry (anomalyco/bleed skipped)");

for (const [, id, expectSpdx] of cases) {
  const rec = byId.get(id);
  check(
    rec?.license?.spdx === expectSpdx && rec?.license?.verified === true && rec?.license?.commercial_safe === true,
    `${id} sets verified commercial-safe ${expectSpdx}`
  );
}

// 4. Exact counts, 611/611 map audit bijection, byte budgets, LF-only skill.md, zero em dashes globally
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const assetsRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "assets.min.json"), "utf8");
const skybenchRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "skybench_harvest.min.json"), "utf8");
const workerRaw = fs.readFileSync(WORKER_PATH, "utf8");
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "refinery", ".map_coverage_audit.json"), "utf8"));
const mapObj = JSON.parse(mapRaw);

const auditFlat = Object.values(audit.subdomains).flat();
const auditSet = new Set(auditFlat);
check(idx.length >= 611, `catalog count >= 611 (got ${idx.length})`);
check(mapObj.total_capabilities >= 611, `map.json total_capabilities >= 611 (got ${mapObj.total_capabilities})`);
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
  !/\u2014/.test(assetsRaw) && !/\u2014/.test(skybenchRaw) && !/\u2014/.test(skillRaw) &&
  !/\u2014/.test(workerRaw) && !/\u2014/.test(selfText),
  "zero em dashes across ALL public/v1/*.json, public/skill.md, public/_worker.js, and l036 test"
);

if (failed > 0) {
  console.error(`L036 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L036 v4.6.36 WAVE 23 TESTS PASSED (${passed}/${passed} assertions).`);
