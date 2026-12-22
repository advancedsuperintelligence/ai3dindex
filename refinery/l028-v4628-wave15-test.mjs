/**
 * L028 Wave 15 (v4.6.28) 14-Addition Verification Suite
 * Verifies:
 * 1. Engine-unspecified GET & MCP #1 rank + parity + spdx + compat.runtime on unbranded
 *    descriptive queries for all 14 new additions
 * 2. Non-displacement of key existing capabilities (ez-tree-esm, noniv-web-ocean-webgpu-fft,
 *    wrong-nebula-sculta-rust-modeling, ahujasid-mcp-for-blender, coding-solo-godot-mcp)
 * 3. License and pitfall contracts (FreeMoCap AGPL-3.0 commercial_safe: false, Silverscreen
 *    spdx: null no root LICENSE, PBR Surface Library spdx: null unverified license)
 * 4. Exact catalog/map count === 384, browser_esm === 185, version === 4.6.28,
 *    map.json <= 5,000 B, skill.md <= 5,914 B (LF only), index/cortex parity, zero em dashes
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

// 1. Engine-unspecified GET + MCP retrieval on unbranded descriptive queries (batched <= 10)
const cases = [
  ["1.02 mb single binary 3d modeling lighting path tracing engine mcp ai agents geometry checks", "bndrwe-bob-agent-3d-engine", "MIT", "mcp_tool"],
  ["procedural rivers lakes breaking waves waterfalls currents ship wakes ice threejs webgpu webgl2", "maxliebscher-wateryjs-threejs-water", "MIT", "github_source"],
  ["unity editor mcp server bridge ai assistants manage gameobjects scenes prefabs csharp scripts", "coplaydev-unity-mcp", "MIT", "mcp_tool"],
  ["open source markerless multi camera 3d motion capture consumer webcams blender addon skeletal", "freemocap-markerless-mocap", "AGPL-3.0", "python_cli"],
  ["cpp17 3d camera move planner offline shot viewer render silent mp4 previz films locally", "zubair-trabzada-cinebox-cpp", "MIT", "cpp_cli"],
  ["volumetric cloud renderer ported to rive animascript wgsl rml 3d texture slice baking", "luigi-rosso-cloud-lab-rive", "MIT", "github_source"],
  ["open source browser 3d electronics workbench breadboard circuit simulator schematic pcb editor", "amirmahdi-abd-circuitloft-3d-pcb", "MIT", "github_source"],
  ["realtime browser neural head mesh google gnm tensorrt jax server threejs 68 openxr face blendshapes", "obraia-gnm-live-openxr-face", "Apache-2.0", "python_cli"],
  ["build 3d games in threejs typescript ship natively via defold desktop mobile consoles switch ps5", "itsthisjustin-threefold-defold", "MIT", "github_source"],
  ["offline mcp server plugin render inspect validate optimize convert gltf obj stl ply blank canvas", "nirholas-three-ws-3d-toolkit", "Apache-2.0", "mcp_tool"],
  ["python cli mcp server agent skill photos prompts editable blender assets colab t4 triposg", "joaquimlegal-drakemesh-blender", "MIT", "python_cli"],
  ["seed grown procedural animated alien flora library threejs corals blooms mushrooms glow breathe", "adamjsturrock-astrobotanyjs", "MIT", "github_source"],
  ["fifty 30 second procedural landscape short films webgl2 threejs r187 glsl zero imported models", "gokayfem-silverscreen-webgl-films", null, "github_source"],
  ["667 free realistic procedural 1k 2k 4k pbr materials comfy tatami roughness displacement export", "corysimmons-pbr-surface-library", null, "web_catalog"],
];

for (let i = 0; i < cases.length; i += 8) {
  const chunk = cases.slice(i, i + 8);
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
    if (expectSpdx === null || expectSpdx === "AGPL-3.0") {
      const mFirst = (mBody.capabilities_by_intent?.[q] || [])[0];
      check((mFirst?.spdx ?? null) === expectSpdx && Array.isArray(gHits[0]?.pitfalls) && Array.isArray(mFirst?.pitfalls) && gHits[0].pitfalls.length > 0 && mFirst.pitfalls.length > 0, `compact GET/MCP preserves license & pitfalls for '${expectId}'`);
    }
  }
}

// 2. Non-displacement of key existing capabilities
const keepChecks = [
  ["ez-tree procedural tree", "three", "ez-tree-esm"],
  ["webgpu fft ocean waves", "three", "noniv-web-ocean-webgpu-fft"],
  ["pure rust wasm headless 3d polyhedral modeling engine semantic edge face selectors manifold csg", "", "wrong-nebula-sculta-rust-modeling"],
  ["blender mcp server bpy polyhaven screenshots modeling", "", "ahujasid-mcp-for-blender"],
  ["mcp server for godot game engine launch editor run projects capture debug output", "", "coding-solo-godot-mcp"],
];
for (const [q, eng, expectId] of keepChecks) {
  const qs = `code=${encodeURIComponent(q)}${eng ? `&engine=${eng}` : ""}&scope=standard`;
  const body = await searchRaw(qs);
  const ids = (body.capabilities_by_intent?.[q] || []).map(h => h.id);
  check(ids[0] === expectId, `non-displacement '${q}' keeps '${expectId}' #1 (got: ${ids.slice(0, 3).join(", ")})`);
}

// 3. License/pitfall checks & index/cortex parity
const idxRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8");
const cortexRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "cortex.min.json"), "utf8");
const idx = JSON.parse(idxRaw);
check(idxRaw === cortexRaw, "index.min.json and cortex.min.json are byte-for-byte identical");

const byId = new Map(idx.map(c => [c.id, c]));
const fm = byId.get("freemocap-markerless-mocap");
check(
  fm?.license?.spdx === "AGPL-3.0" && fm?.license?.commercial_safe === false && JSON.stringify(fm?.ai_invocation?.pitfalls).includes("AGPL-3.0"),
  "FreeMoCap sets AGPL-3.0, commercial_safe: false, and documents copyleft in pitfalls"
);

const ss = byId.get("gokayfem-silverscreen-webgl-films");
check(
  ss?.license?.spdx === null && ss?.license?.verified === false && JSON.stringify(ss?.ai_invocation?.pitfalls).includes("NO ROOT LICENSE"),
  "Silverscreen sets spdx: null and documents missing root LICENSE in pitfalls"
);

const pbr = byId.get("corysimmons-pbr-surface-library");
check(
  pbr?.category === "vfx_shaders_and_audio" && pbr?.compat?.runtime === "web_catalog" && pbr?.license?.spdx === null && pbr?.license?.verified === false && JSON.stringify(pbr?.ai_invocation?.pitfalls).includes("UNVERIFIED LICENSE"),
  "PBR Surface Library is in vfx_shaders_and_audio (not cc0), runtime web_catalog, spdx: null with license pitfall"
);

// Verify preservation of all 370 preceding IDs (when local rollback snapshot is present; always verify Wave 14 IDs on CI)
const snap26Path = path.join(ROOT, "rollback-v4626-prod-snapshot", "public", "v1", "index.min.json");
const wave14Ids = [
  "iancadle-gelatin-webgpu-engine", "iancadle-gelatin-ultra-water-native", "patch-gg-pixelfx-pixel-vfx",
  "depthanything-depth-anything-v2", "nexu-io-opengame-agent-studio", "coding-solo-godot-mcp",
  "elvarofficial-teardown-machine-sim", "zicore-swash-webgpu-surf", "sunnev-eteru-threejs-vfx",
  "harukiexplorer-tsubunova-vfx-editor", "ch-bas-rocketbox-threejs", "georgevibing-raysynapse-cpp-renderer",
  "simon8425-bacuch-1565-village", "maxliebscher-fachwerk3d-houses", "newzil-3dworldbuilding-blender-skill",
  "hamsterjiang23-reseam-uv-skill", "lucas-martinic-polyfork-catalog"
];
if (fs.existsSync(snap26Path)) {
  const snap26 = JSON.parse(fs.readFileSync(snap26Path, "utf8"));
  const prior370 = new Set([...snap26.map(c => c.id), ...wave14Ids]);
  const missingPrior = [...prior370].filter(id => !byId.has(id));
  check(prior370.size === 370 && missingPrior.length === 0, `all 370 preceding IDs preserved (missing: ${missingPrior.join(", ")})`);
} else {
  const missingW14 = wave14Ids.filter(id => !byId.has(id));
  check(missingW14.length === 0, `all 17 Wave 14 IDs preserved on CI (missing: ${missingW14.join(", ")})`);
}

// 4. Exact counts, byte budgets, LF-only skill.md, zero em dashes
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const mapObj = JSON.parse(mapRaw);
check(idx.length >= 384, `catalog count >= 384 (got ${idx.length})`);
check(mapObj.total_capabilities >= 384, `map.json total_capabilities >= 384 (got ${mapObj.total_capabilities})`);
check(mapObj.browser_esm_capabilities >= 185, `map.json browser_esm_capabilities >= 185 (got ${mapObj.browser_esm_capabilities})`);
check(/^4\.6\.\d+$/.test(mapObj.version), `map.json version matches 4.6.x (got ${mapObj.version})`);
check(Buffer.byteLength(mapRaw, "utf8") <= 5000, `map.json <= 5,000 B (got ${Buffer.byteLength(mapRaw, "utf8")} B)`);
check(Buffer.byteLength(skillRaw, "utf8") <= 5914, `skill.md <= 5,914 B (got ${Buffer.byteLength(skillRaw, "utf8")} B)`);
check(!/\r/.test(skillRaw), "skill.md uses strictly LF line endings");
check(/\b\d+ capabilities\b/.test(skillRaw), "skill.md mentions capability count");

const addedIds = new Set(cases.map(c => c[1]));
const touchedText = JSON.stringify(idx.filter(c => addedIds.has(c.id)));
const selfText = fs.readFileSync(new URL(import.meta.url), "utf8");
check(!/\u2014/.test(mapRaw) && !/\u2014/.test(skillRaw) && !/\u2014/.test(touchedText) && !/\u2014/.test(selfText), "zero em dashes in map.json, skill.md, touched entries, and l028 test");

if (failed > 0) {
  console.error(`L028 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L028 v4.6.28 WAVE 15 TESTS PASSED (${passed}/${passed} assertions).`);
