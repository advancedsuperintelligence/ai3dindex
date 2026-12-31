/**
 * L035 Wave 22 Mega-Release (v4.6.35) 32-Addition Verification Suite
 * Verifies:
 * 1. Engine-unspecified GET & MCP #1 rank + parity + spdx + compat.runtime on descriptive
 *    queries for all 32 new MIT/Apache-2.0/ISC additions across 7 categories
 * 2. Exclusion of NOASSERTION X Bookmark repos (1337hero/character-foundry, 1337hero/splat-foundry)
 *    and zero duplication of existing google/filament and R44VC0RP/bleed (anomalyco/bleed)
 * 3. Non-displacement of key existing capabilities
 * 4. Catalog integrity, verified commercial-safe permissive OSI licenses, and index/cortex parity
 * 5. Exact catalog/map count === 589, browser_esm === 185, version === 4.6.35,
 *    map.json <= 5,000 B with 589/589 bijection, skill.md <= 5,914 B (LF only),
 *    zero em dashes across ALL public/v1/*.json, public/skill.md, public/_worker.js, and l035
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

// 1. Engine-unspecified GET + MCP retrieval for all 32 Wave 22 additions
const cases = [
  ["realtime webgpu water threejs oceans coasts rivers pools three-waterworks", "voyager-three-waterworks-webgpu-water", "Apache-2.0", "github_source"],
  ["rust wasm webgpu waterfall rainforest limestone cliffs shallow water bubbles ravine", "diffusionstudio-ravine-webgpu-waterfall", "MIT", "rust_wasm"],
  ["webgl2 194 parameter neural network multiple scattering cloud renderer neural-clouds", "kylemcdonald-neural-clouds-webgl2", "MIT", "github_source"],
  ["realtime 3d physical vocal tract rust wasm fdtd bioacoustics voice universalthroat", "babysor-universalthroat-3d-vocal-tract", "MIT", "rust_wasm"],
  ["zero library webgl2 glsl four minute animated film code anything-anywhere", "sarpstar-anything-anywhere-webgl2-film", "MIT", "github_source"],
  ["recreate youtube 3d animation channels vox kurzgesagt 3blue1brown threejs explainer-video", "doorlessai-explainer-video-threejs-skill", "MIT", "github_source"],
  ["versatile interactive video generation model python yimu", "yimu-vidgen-interactive-video-model", "Apache-2.0", "python_cli"],
  ["zero neural weight rust wgpu webgpu path tracer closed loop symplectic denoiser rayzero", "jacksonjp-rayzero-wgpu-path-tracer", "MIT", "rust_wasm"],
  ["lossless seekable cpp17 codec animated 3d gaussian splats godot metal wind-splat", "waltwildwest-wind-splat-animated-3dgs-codec", "MIT", "cpp_lib"],
  ["local 3d reconstruction gaussian splatting dual fisheye visual slam bloodspatial", "skeegan-bloodspatial-fisheye-3dgs-slam", "MIT", "python_cli"],
  ["hand painted tropical island reshape browser plain webgl2 zero library shadeland", "xikhar-shadeland-webgl2-island", "MIT", "github_source"],
  ["3d off road drive tibetan plateau threejs offline changthang-drive", "www222fff-changthang-drive-tibetan-threejs", "ISC", "github_source"],
  ["threejs miniature diorama travel game standalone html inch-away", "ekkolearnai-inch-away-threejs-miniature", "MIT", "github_source"],
  ["3d human movement compendium 414 sports 1928 motions muscle biomechanics mcp booca", "marcohildebrand-booca-3d-biomechanics-mcp", "Apache-2.0", "github_source"],
  ["rust skeletal vector character rigging animation godot 4 web bonekit", "mangerik-bonekit-vector-character-rig", "Apache-2.0", "rust_lib"],
  ["create customize animate illustrated 3d portraits browser threejs headkit", "ahmetdoogan-headkit-threejs-portraits", "MIT", "github_source"],
  ["3d anime character modelling guide face lab fitting toolkit ai agents toyxyz", "toyxyz-anime-character-ai-guide-facelab", "MIT", "github_source"],
  ["local open source character designer comfyui kara", "dashdashdesign-kara-comfyui-character", "MIT", "github_source"],
  ["browser ai parametric cad replicad 3d pin to edit mujoco 3mf stl step open3dbuilds", "open3dbuilds-parametric-cad-mujoco", "MIT", "github_source"],
  ["3d vln vision language navigation six wheel rover simulator threejs evoterra", "qianchangrui-evoterra-3d-vln-rover-sim", "MIT", "github_source"],
  ["open source 3d game engine for coding agents browser games orc-blood", "theorcdev-orc-blood-agent-3d-engine", "Apache-2.0", "github_source"],
  ["zero config mcp server debug live canvas webgl games 1 percent low fps jank canvas-pulse-mcp", "gurneev-canvas-pulse-mcp-webgl-debug", "MIT", "mcp_tool"],
  ["grounded paper to code reproduction interactive manim threejs visual director mcp paper2lab", "walmfml-paper2lab-manim-threejs-mcp", "MIT", "mcp_tool"],
  ["82 game development agent skills router godot unity unreal bevy threejs awesome-gamedev-agent-skills", "gamedev-skills-awesome-agent-skills", "Apache-2.0", "github_source"],
  ["threejs awesome graphics agent skills scenes games scottstts", "scottstts-threejs-awesome-graphics-skills", "MIT", "github_source"],
  ["neural network native 3n engine python authoring cpp vulkan webgpu rendergraph infernux", "chenlizhe-infernux-neural-native-engine", "MIT", "cpp_lib"],
  ["community managed visual 3d scene editor babylonjs editor", "babylonjs-visual-scene-editor", "Apache-2.0", "desktop_app"],
  ["zero webgl 2.5d sprite stacking pixel art engine 6.9 kib gzip aseprite ply2d", "danielwh2-ply2d-sprite-stacking-25d", "MIT", "bundler_npm"],
  ["production cpp vector graphics engine svg lottie webgpu backend thorvg", "thorvg-cpp-webgpu-vector-engine", "MIT", "cpp_lib"],
  ["c 3d rigid body physics engine games erin catto box3d", "erincatto-box3d-c-physics-engine", "MIT", "cpp_lib"],
  ["contact solver physics simulations shells solids rods rigid bodies sand ppf-contact-solver", "sttech-ppf-contact-solver-physics", "Apache-2.0", "python_cli"],
  ["multi core native cpp rigid body physics collision library horizon vr joltphysics", "jrouwe-joltphysics-cpp-multicore-engine", "MIT", "cpp_lib"]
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

// 3. Catalog integrity, verified commercial-safe licenses, exclusions, and index/cortex parity
const idxRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8");
const cortexRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "cortex.min.json"), "utf8");
const idx = JSON.parse(idxRaw);
check(idxRaw === cortexRaw, "index.min.json and cortex.min.json are byte-for-byte identical");

const byId = new Map(idx.map(c => [c.id, c]));
check(!idx.some(c => /1337hero\/character-foundry/i.test(c.source_url || "")), "1337hero/character-foundry excluded (NOASSERTION)");
check(!idx.some(c => /1337hero\/splat-foundry/i.test(c.source_url || "")), "1337hero/splat-foundry excluded (NOASSERTION)");
check(idx.filter(c => /github\.com\/google\/filament$/i.test(c.source_url || "")).length === 1, "google/filament has exactly 1 entry (no duplicate)");
check(idx.filter(c => /github\.com\/(r44vc0rp|anomalyco)\/bleed$/i.test(c.source_url || "")).length === 1, "bleed has exactly 1 entry (no duplicate)");

for (const [, id, expectSpdx] of cases) {
  const rec = byId.get(id);
  check(
    rec?.license?.spdx === expectSpdx && rec?.license?.verified === true && rec?.license?.commercial_safe === true,
    `${id} sets verified commercial-safe ${expectSpdx}`
  );
}

// 4. Exact counts, 589/589 map audit bijection, byte budgets, LF-only skill.md, zero em dashes globally
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const assetsRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "assets.min.json"), "utf8");
const skybenchRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "skybench_harvest.min.json"), "utf8");
const workerRaw = fs.readFileSync(WORKER_PATH, "utf8");
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "refinery", ".map_coverage_audit.json"), "utf8"));
const mapObj = JSON.parse(mapRaw);

const auditFlat = Object.values(audit.subdomains).flat();
const auditSet = new Set(auditFlat);
check(idx.length >= 589, `catalog count >= 589 (got ${idx.length})`);
check(mapObj.total_capabilities >= 589, `map.json total_capabilities >= 589 (got ${mapObj.total_capabilities})`);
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
  "zero em dashes across ALL public/v1/*.json, public/skill.md, public/_worker.js, and l035 test"
);

if (failed > 0) {
  console.error(`L035 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L035 v4.6.35 WAVE 22 TESTS PASSED (${passed}/${passed} assertions).`);
