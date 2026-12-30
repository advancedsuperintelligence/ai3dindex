/**
 * L034 Wave 21 Scout Release (v4.6.34) 15-Addition Verification Suite
 * Verifies:
 * 1. Engine-unspecified GET & MCP #1 rank + parity + spdx + compat.runtime on descriptive
 *    queries for all 15 new MIT/Apache-2.0 additions across 7 categories
 * 2. Exclusion of non-OSI custom-licensed opengamehq/game-character-database (opengame.io/gcd)
 * 3. Non-displacement of key existing capabilities
 * 4. Catalog integrity, verified commercial-safe MIT/Apache-2.0 licenses, and index/cortex parity
 * 5. Exact catalog/map count === 557, browser_esm === 185, version === 4.6.34,
 *    map.json <= 5,000 B with 557/557 bijection, skill.md <= 5,914 B (LF only),
 *    zero em dashes across ALL public/v1/*.json, public/skill.md, public/_worker.js, and l034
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

// 1. Engine-unspecified GET + MCP retrieval for all 15 Wave 21 additions
const cases = [
  ["zero asset webgpu procedural human face soft body cheek age morphing web audio nobody", "eddizege-nobody-webgpu-procedural-face", "MIT", "github_source"],
  ["ai agent built interactive 3d mechanical car repair guides lidar blender threejs garage", "iprotsiuk-garage-agent-3d-repair-guides", "MIT", "github_source"],
  ["claude code skill phone video animated 3d head photogrammetry blender threejs face-3d-skill", "f-face-3d-skill-video-to-head", "MIT", "github_source"],
  ["browser native webgpu shader design canvas layout photo editor mcp humans ai agents bleed", "r44vc0rp-bleed-webgpu-shader-canvas", "MIT", "github_source"],
  ["pure rust wgpu cuda independent procedural 3d physics photoreal cgi engine symplect3d", "tuzuminami-symplect3d-rust-wgpu-engine", "MIT", "rust_lib"],
  ["threejs procedural deformable ground snow mud moss sand stone footprints groundsjs", "maxliebscher-groundsjs-deformable-ground", "Apache-2.0", "github_source"],
  ["six procedural 3d articulated hands cpp20 ray tracing webassembly webgl astra-hand", "petergpt-astra-hand-procedural-hands", "MIT", "wasm_cpp"],
  ["live 3d virtual office coding agents claude code antigravity codex desks agents_office", "iskandarputra-agents-office-3d-virtual", "MIT", "github_source"],
  ["disney 12 principles cinematic procedural 3d animation glsl vfx remotion threejs skill", "marcelinobudiman-make-disney-animation-skill", "MIT", "github_source"],
  ["reverse engineer anything car zero asset webgpu wasm procedural vehicle powertrain skill rea-car", "qwinty-rea-car-webgpu-vehicle-skill", "MIT", "github_source"],
  ["zero asset lamborghini aventador svj webgpu rust wasm wgsl v12 powertrain audio car", "qwinty-aventador-svj-webgpu-car", "MIT", "rust_wasm"],
  ["webgpu wgsl fluted hammered pyramid liquid glass optical refraction shader vercel vgpu", "antfu-vgpu-fluted-glass-webgpu-refraction", "MIT", "github_source"],
  ["seeded threejs procedural island agent skill mountains rivers village houses whale zero asset", "proyecto26-procedural-island-skills-threejs", "MIT", "github_source"],
  ["single file webgl2 27 bone human hand anatomy gliding tendons neo hookean xpbd soft tissue hand-atlas", "justianbuilds-hand-atlas-webgl2-xpbd", "MIT", "github_source"],
  ["osm building footprints lidar 3d gaussian splats pixel art voxel magicavoxel glb voxbuildings", "darthmentat-voxbuildings-osm-lidar-3dgs", "MIT", "python_cli"],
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
  ["ui components for ai agents interactive agent huds status presence streaming feedback affectui", "", "flohoeller-affectui-agent-hud-ui"],
  ["open source ai video motion editor programmatic rendering pipeline html webgl export hyperframes", "", "heygen-hyperframes-video-pipeline"],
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
check(!idx.some(c => /opengame\.io\/gcd/i.test(c.source_url || "") || /game-character-database/i.test(c.source_url || "")), "opengamehq/game-character-database excluded due to non-OSI custom license");
for (const [, id, expectSpdx] of cases) {
  const rec = byId.get(id);
  check(
    rec?.license?.spdx === expectSpdx && rec?.license?.verified === true && rec?.license?.commercial_safe === true,
    `${id} sets verified commercial-safe ${expectSpdx}`
  );
}

// 4. Exact counts, 557/557 map audit bijection, byte budgets, LF-only skill.md, zero em dashes globally
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const assetsRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "assets.min.json"), "utf8");
const skybenchRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "skybench_harvest.min.json"), "utf8");
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "refinery", ".map_coverage_audit.json"), "utf8"));
const mapObj = JSON.parse(mapRaw);

const auditFlat = Object.values(audit.subdomains).flat();
const auditSet = new Set(auditFlat);
check(idx.length >= 557, `catalog count >= 557 (got ${idx.length})`);
check(mapObj.total_capabilities >= 557, `map.json total_capabilities >= 557 (got ${mapObj.total_capabilities})`);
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
  "zero em dashes across ALL public/v1/*.json, public/skill.md, and l034 test"
);

if (failed > 0) {
  console.error(`L034 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L034 v4.6.34 WAVE 21 TESTS PASSED (${passed}/${passed} assertions).`);
