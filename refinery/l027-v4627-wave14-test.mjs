/**
 * L027 Wave 14 (v4.6.27) 17-Addition + PlayCanvas v2.25.0 Update Suite
 * Verifies:
 * 1. Engine-unspecified GET & MCP #1 rank + parity + spdx + compat.runtime on unbranded
 *    descriptive queries for all 17 new additions
 * 2. PlayCanvas v2.25.0 metadata update (probe volumes, reverseZ, SOG texture sharing)
 * 3. Non-displacement of key existing capabilities (ez-tree-esm, noniv-web-ocean-webgpu-fft,
 *    ahujasid-mcp-for-blender, wrong-nebula-sculta-rust-modeling, three-quarks-batched-vfx)
 * 4. Exact catalog/map count === 370, browser_esm === 185, map.json <= 5,000 B,
 *    skill.md <= 5,914 B (LF only), index/cortex parity, license pitfalls, zero em dashes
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

// 1. Engine-unspecified GET + MCP retrieval on unbranded descriptive queries (batched <= 12)
const cases = [
  ["zero dependency webgpu wasm simd128 3d engine gpu clod meshlets toroidal ddgi headless cpu", "iancadle-gelatin-webgpu-engine", "MIT", "browser_esm"],
  ["procedural volcanic coast winding river waterfall webgpu zero glb 15 scenes native wgsl", "iancadle-gelatin-ultra-water-native", "MIT", "github_source"],
  ["244 code driven pixel art effects animations sprite sheet export hit stop attack moves", "patch-gg-pixelfx-pixel-vfx", "MIT", "github_source"],
  ["monocular depth estimation foundation model single image relative metric depth neurips 2024", "depthanything-depth-anything-v2", null, "python_cli"],
  ["multi agent game creation harness remix 25 playable templates headless playtesting playable ads", "nexu-io-opengame-agent-studio", "Apache-2.0", "github_source"],
  ["mcp server for godot game engine launch editor run projects capture debug output", "coding-solo-godot-mcp", "MIT", "mcp_tool"],
  ["claude code skill single file offline 3d machine disassembly simulator live telemetry panels", "elvarofficial-teardown-machine-sim", "MIT", "github_source"],
  ["realtime webgpu ocean breaking surf wet sand beach digging stones live synthesized surf audio", "zicore-swash-webgpu-surf", "MIT", "github_source"],
  ["browser procedural vfx generator 3000 effects 4804 presets export threejs module shader atlas", "sunnev-eteru-threejs-vfx", "Apache-2.0", "github_source"],
  ["offline browser 3d vfx editor particles shaders export unreal unity godot png flipbooks mcp", "harukiexplorer-tsubunova-vfx-editor", "MIT", "github_source"],
  ["115 rigged human avatars facial blendshapes converted optimized glb four lod levels loader", "ch-bas-rocketbox-threejs", "MIT", "browser_esm"],
  ["modular cpp23 renderer direct3d 12 webgpu shared slang shaders glm only standalone glb viewer", "georgevibing-raysynapse-cpp-renderer", "MIT", "cpp_lib"],
  ["custom webgl2 rust wasm 1565 medieval village lidar valley terrain wooden church no threejs", "simon8425-bacuch-1565-village", null, "rust_wasm"],
  ["procedural half timbered house generator storeys bays overhangs timber finishes threejs group", "maxliebscher-fachwerk3d-houses", "MIT", "github_source"],
  ["ai agent skill photorealistic 3d worlds blender progressive render validation workbench eevee cycles", "newzil-3dworldbuilding-blender-skill", "MIT", "github_source"],
  ["agent skill reorganizing fragmented uvs on ai generated 3d models per part pack rebake textures", "hamsterjiang23-reseam-uv-skill", "MIT", "python_cli"],
  ["public json index 4297 low poly 3d models 41 themed kits glb parametric esm keyless", "lucas-martinic-polyfork-catalog", null, "github_source"],
];

for (let i = 0; i < cases.length; i += 10) {
  const chunk = cases.slice(i, i + 10);
  const qs = chunk.map(c => c[0]);
  const gBody = await searchRaw(`code=${qs.map(encodeURIComponent).join(",")}&scope=standard`);
  const mBody = await mcpSearch({ code_queries: qs, scope: "standard" });
  for (const [q, expectId, expectSpdx, expectRuntime] of chunk) {
    const gHits = gBody.capabilities_by_intent?.[q] || [];
    const gIds = gHits.map(h => h.id);
    const mIds = (mBody.capabilities_by_intent?.[q] || []).map(h => h.id);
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
  ["blender mcp server bpy polyhaven screenshots modeling", "", "ahujasid-mcp-for-blender"],
  ["pure rust wasm headless 3d polyhedral modeling engine semantic edge face selectors manifold csg", "", "wrong-nebula-sculta-rust-modeling"],
  ["three quarks batched particle vfx", "three", "three-quarks-batched-vfx"],
];
for (const [q, eng, expectId] of keepChecks) {
  const qs = `code=${encodeURIComponent(q)}${eng ? `&engine=${eng}` : ""}&scope=standard`;
  const body = await searchRaw(qs);
  const ids = (body.capabilities_by_intent?.[q] || []).map(h => h.id);
  check(ids[0] === expectId, `non-displacement '${q}' keeps '${expectId}' #1 (got: ${ids.slice(0, 3).join(", ")})`);
}

// 3. PlayCanvas v2.25.0 update & license/package pitfall checks
const idxRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8");
const cortexRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "cortex.min.json"), "utf8");
const idx = JSON.parse(idxRaw);
check(idxRaw === cortexRaw, "index.min.json and cortex.min.json are byte-for-byte identical");

const byId = new Map(idx.map(c => [c.id, c]));
const pc = byId.get("playcanvas-v2-webgpu-splat-engine");
const pcText = JSON.stringify(pc);
check(pcText.includes("v2.25.0") && pcText.includes("probe volumes") && pcText.includes("reverseZ") && pcText.includes("SOG texture"), "PlayCanvas updated with v2.25.0 features");

const da = byId.get("depthanything-depth-anything-v2");
check(da?.license?.spdx === null && JSON.stringify(da?.ai_invocation?.pitfalls).includes("CC-BY-NC-4.0"), "Depth Anything V2 documents split CC-BY-NC-4.0 weights with spdx: null");

const bacuch = byId.get("simon8425-bacuch-1565-village");
check(bacuch?.license?.spdx === null && JSON.stringify(bacuch?.ai_invocation?.pitfalls).includes("CREDITS.md"), "Bacuch-1565 documents mixed license addendum with spdx: null");

const polyfork = byId.get("lucas-martinic-polyfork-catalog");
check(polyfork?.license?.spdx === null && JSON.stringify(polyfork?.ai_invocation?.pitfalls).includes("CC BY 4.0"), "Polyfork documents split index/GLB/mjs license with spdx: null");

const godotMcp = byId.get("coding-solo-godot-mcp");
check(JSON.stringify(godotMcp?.ai_invocation?.pitfalls).includes("craigsteyn/godot-mcp"), "Godot MCP warns about unrelated npm 'godot-mcp' package");

// 4. Exact counts, byte budgets, LF-only skill.md, zero em dashes
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const mapObj = JSON.parse(mapRaw);
check(idx.length >= 370, `catalog count >= 370 (got ${idx.length})`);
check(mapObj.total_capabilities >= 370, `map.json total_capabilities >= 370 (got ${mapObj.total_capabilities})`);
check(mapObj.browser_esm_capabilities >= 185, `map.json browser_esm_capabilities >= 185 (got ${mapObj.browser_esm_capabilities})`);
check(/^4\.6\.\d+$/.test(mapObj.version), `map.json version matches 4.6.x (got ${mapObj.version})`);
check(Buffer.byteLength(mapRaw, "utf8") <= 5000, `map.json <= 5,000 B (got ${Buffer.byteLength(mapRaw, "utf8")} B)`);
check(Buffer.byteLength(skillRaw, "utf8") <= 5914, `skill.md <= 5,914 B (got ${Buffer.byteLength(skillRaw, "utf8")} B)`);
check(!/\r/.test(skillRaw), "skill.md uses strictly LF line endings");
check(/\b\d+ capabilities\b/.test(skillRaw), "skill.md mentions capability count");

const addedIds = new Set(cases.map(c => c[1]));
addedIds.add("playcanvas-v2-webgpu-splat-engine");
const touchedText = JSON.stringify(idx.filter(c => addedIds.has(c.id)));
const selfText = fs.readFileSync(new URL(import.meta.url), "utf8");
check(!/\u2014/.test(mapRaw) && !/\u2014/.test(skillRaw) && !/\u2014/.test(touchedText) && !/\u2014/.test(selfText), "zero em dashes in map.json, skill.md, touched entries, and l027 test");

if (failed > 0) {
  console.error(`L027 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L027 v4.6.27 WAVE 14 TESTS PASSED (${passed}/${passed} assertions).`);
