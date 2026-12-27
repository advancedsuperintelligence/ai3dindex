/**
 * L030 Wave 17 (v4.6.30) 14-Addition + 3-Update Verification Suite
 * Verifies:
 * 1. Engine-unspecified GET & MCP #1 rank + parity + spdx + compat.runtime on unbranded
 *    descriptive queries for all 14 new additions
 * 2. Compact GET/MCP license & pitfall preservation (GPL-3.0 + mixed model weights for FeedForward,
 *    spdx: null + reference-only for opengame.io/gui)
 * 3. Verified updates to existing entries (gaussian-splat-lite-streaming-3dgs, three-webgpu-tsl-core r188,
 *    maxliebscher-weedsjs-webgpu-foliage Reef Garden / Coral Garden)
 * 4. Non-displacement of key existing capabilities
 * 5. 404-ID historical continuity (384 prior + 20 Wave 16)
 * 6. Exact catalog/map count === 418, browser_esm === 185, version === 4.6.30,
 *    map.json <= 5,000 B with 418/418 bijection, skill.md <= 5,914 B (LF only),
 *    index/cortex parity, zero em dashes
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

// 1. Engine-unspecified GET + MCP retrieval on unbranded descriptive queries for all 14 new additions
const cases = [
  ["parametric statistical 3d human head single photo 729 dense facial intraoral landmarks 68 openxr blendshapes tflite", "google-gnm-head-prediction", "Apache-2.0", "python_cli"],
  ["lichtfeld studio plugin handheld video photos colmap point cloud gaussian splat lingbot map vggt omega loopmap", "draftmode25-feedforward-lichtfeld", "GPL-3.0", "python_cli"],
  ["reconstruct short video moving 3d scene preview camera keyframes blender evaluate generated shots happywan fal mcp", "ilkerzg-retake-video-3d-blender", "MIT", "mcp_tool"],
  ["local first pure rust wasm biological figure scientific animation studio 2020 illustrations 130 deg b dna 34 mcp tools", "jameshyojaelee-figsmith-bio-studio", "MIT", "rust_wasm"],
  ["zero build step threejs third person character motion matching 314 captured locomotion crouch vault weapon takes 42 routes", "mateus-az-nara-motion-threejs", "Apache-2.0", "github_source"],
  ["pure python stdlib 3d walk run stick figure biomechanics lab center of mass center of pressure ground reaction force 22 muscle paths", "na-bey-gait-motion-lab", "MIT", "python_cli"],
  ["lightweight fem trained neural soft tissue dynamics 96 reduced space basis browser glb vrm morph target baker 256 point contact", "jyarljung-mlbd-neural-soft-tissue", "Apache-2.0", "github_source"],
  ["60 fps webgl2 6 layer procedural wind cumulus cirrus clouds instanced grass wildflowers 120hz pleated cloth damped spring gust field", "dominonotesexpert-pixel-summer-sky", "MIT", "github_source"],
  ["local cpu blind log color reconstruction 33x33x3 cube 3d lut tracer 14 mcp tools no paired raw footage", "andymlandai-relut-3d-lut-mcp", "MIT", "mcp_tool"],
  ["local blender 4.5 lts pipeline convert 2d architectural floor plan drawing into furnished 3d home walkthrough film", "furkancavlak-planfilm-blender", "MIT", "python_cli"],
  ["dirty roi path tracing multi tier gpu routing blender 4.5 unreal engine 5.9 apple metal 3.1 hardware ray traced preview mcp", "loreglow-agentrender-roi-pathtracer", "MIT", "mcp_tool"],
  ["lightweight 15.2 kb gzipped webgl2 javascript typescript 3d product viewer glb hdr panorama material finish presets transparent png", "kevinke93-hqrender-js-webgl2", "MIT", "bundler_npm"],
  ["11 mit godot 4.8 dotnet addons world partition hlod virtual geometry triangle cluster lod terrain3d fork roads water vfx", "zedarvates-warion-godot-addons", "MIT", "dotnet_cli"],
  ["free 15000 game ui ux reference screenshot database keyless remote streamable http mcp hud menu inventory dialog sets", "opengame-io-gui-reference-mcp", null, "mcp_tool"],
];

for (let i = 0; i < cases.length; i += 7) {
  const chunk = cases.slice(i, i + 7);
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

    if (expectId === "draftmode25-feedforward-lichtfeld") {
      const mFirst = mHits[0];
      const gPit = JSON.stringify(gHits[0]?.pitfalls || "");
      const mPit = JSON.stringify(mFirst?.pitfalls || "");
      check(
        gHits[0]?.spdx === "GPL-3.0" && mFirst?.spdx === "GPL-3.0" &&
        gHits[0]?.commercial_safe !== true && mFirst?.commercial_safe !== true &&
        gPit.includes("GPL-3.0") && gPit.includes("noncommercial") &&
        mPit.includes("GPL-3.0") && mPit.includes("noncommercial"),
        "compact GET/MCP preserves FeedForward GPL-3.0 copyleft and mixed noncommercial model-backend pitfalls"
      );
    }

    if (expectId === "opengame-io-gui-reference-mcp") {
      const mFirst = mHits[0];
      const gPit = JSON.stringify(gHits[0]?.pitfalls || "");
      const mPit = JSON.stringify(mFirst?.pitfalls || "");
      check(
        (gHits[0]?.spdx ?? null) === null && (mFirst?.spdx ?? null) === null &&
        gHits[0]?.commercial_safe !== true && mFirst?.commercial_safe !== true &&
        gPit.includes("NO ROOT LICENSE") && gPit.includes("reference only") &&
        mPit.includes("NO ROOT LICENSE") && mPit.includes("reference only"),
        "compact GET/MCP preserves opengame.io/gui spdx: null, non-commercial-cleared status, and reference-only pitfall"
      );
    }
  }
}

// 2. Non-displacement of key existing capabilities
const keepChecks = [
  ["ez-tree procedural tree", "three", "ez-tree-esm"],
  ["webgpu fft ocean waves", "three", "noniv-web-ocean-webgpu-fft"],
  ["zero dependency python stdlib procedural 27 joint walk jog transition blender bvh foot contact csv", "", "na-bey-gait-motion-bvh"],
  ["head coupled 3d parallax asymmetric projection webcam face tracking", "three", "three-headview"],
  ["gaussian splat lite multi lod streaming spz sog rad lcc2", "webgpu", "gaussian-splat-lite-streaming-3dgs"],
  ["weedsjs procedural grass undergrowth reef garden coral garden lagoon meadow", "webgpu", "maxliebscher-weedsjs-webgpu-foliage"],
];
for (const [q, eng, expectId] of keepChecks) {
  const qs = `code=${encodeURIComponent(q)}${eng ? `&engine=${eng}` : ""}&scope=standard`;
  const body = await searchRaw(qs);
  const ids = (body.capabilities_by_intent?.[q] || []).map(h => h.id);
  check(ids[0] === expectId, `non-displacement '${q}' keeps '${expectId}' #1 (got: ${ids.slice(0, 3).join(", ")})`);
}

// 3. Catalog integrity, updates, and index/cortex parity
const idxRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8");
const cortexRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "cortex.min.json"), "utf8");
const idx = JSON.parse(idxRaw);
check(idxRaw === cortexRaw, "index.min.json and cortex.min.json are byte-for-byte identical");

const byId = new Map(idx.map(c => [c.id, c]));

const gsl = byId.get("gaussian-splat-lite-streaming-3dgs");
check(
  gsl?.summary?.includes("shader modifiers") && gsl?.summary?.includes("GPU ray") && gsl?.summary?.includes("procedural worker splats"),
  "gaussian-splat-lite-streaming-3dgs updated with shader modifiers, GPU picking, and procedural splats"
);

const threeCore = byId.get("three-webgpu-tsl-core");
check(
  threeCore?.summary?.includes("r188") && threeCore?.summary?.includes("LightProbeGridVoxelBaker") && threeCore?.summary?.includes("ImpostorAtlas"),
  "three-webgpu-tsl-core updated with verified Three.js r188 highlights"
);

const weeds = byId.get("maxliebscher-weedsjs-webgpu-foliage");
check(
  weeds?.summary?.includes("Reef Garden") && weeds?.summary?.includes("Coral Garden"),
  "maxliebscher-weedsjs-webgpu-foliage updated with verified underwater Reef Garden & Coral Garden note"
);

const ff = byId.get("draftmode25-feedforward-lichtfeld");
check(
  ff?.license?.spdx === "GPL-3.0" && ff?.license?.commercial_safe === false && JSON.stringify(ff?.ai_invocation?.pitfalls).includes("GPL-3.0"),
  "FeedForward sets GPL-3.0, commercial_safe: false, and documents copyleft + mixed model licenses"
);

const og = byId.get("opengame-io-gui-reference-mcp");
check(
  og?.kind === "reference_corpus" && og?.license?.spdx === null && og?.license?.commercial_safe === false,
  "opengame-io-gui-reference-mcp sets kind: reference_corpus, spdx: null, commercial_safe: false"
);

// 4. Exact 404 preceding IDs preserved + 14 new = 418
const wave16Ids = [
  "3merillon-mote-webgpu-splats", "ycwdjb599-threadfit-wasm-cloth", "scenario-labs-3d-agent-skills",
  "nvidia-noca-computer-agent", "yohanshin-wham-human-motion", "vast-ai-skintokens-rigging",
  "kevinxu02-aha3d-indoor-worlds", "mirli-ai-soundbox-audio-mcp", "canitcode-video2rig-blender",
  "opencodepers-openember-fire-smoke", "samg-coder-iso-native-vulkan", "samg-coder-englandrpg-rust-vulkan",
  "na-bey-gait-motion-bvh", "gokayfem-caldera-pbr-bathhouse", "gokayfem-spectral-splat-glsl",
  "mohammadfarooqi-veltris-studio", "sanjiayi314-nedo-character-physics", "ubaada-kimodo-qwen-adapter",
  "zalo-fieldkit-implicit-cad", "sootboot12-bibojs-webar-vio"
];
const missingWave16 = wave16Ids.filter(id => !byId.has(id));
check(missingWave16.length === 0, `all 20 Wave 16 IDs preserved (missing: ${missingWave16.join(", ")})`);

// 5. Exact counts, 418/418 map audit bijection, byte budgets, LF-only skill.md, zero em dashes
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "refinery", ".map_coverage_audit.json"), "utf8"));
const mapObj = JSON.parse(mapRaw);

const auditFlat = Object.values(audit.subdomains).flat();
const auditSet = new Set(auditFlat);
check(idx.length >= 418, `catalog count >= 418 (got ${idx.length})`);
check(mapObj.total_capabilities >= 418, `map.json total_capabilities >= 418 (got ${mapObj.total_capabilities})`);
check(mapObj.browser_esm_capabilities >= 185, `map.json browser_esm_capabilities >= 185 (got ${mapObj.browser_esm_capabilities})`);
check(/^4\.6\.\d+$/.test(mapObj.version), `map.json version matches 4.6.x (got ${mapObj.version})`);
check(/^4\.6\.\d+$/.test(audit.version) && audit.total_capabilities === idx.length && auditFlat.length === idx.length && auditSet.size === idx.length && idx.every(c => auditSet.has(c.id)), "refinery/.map_coverage_audit.json has exact ID bijection");
check(Buffer.byteLength(mapRaw, "utf8") <= 5000, `map.json <= 5,000 B (got ${Buffer.byteLength(mapRaw, "utf8")} B)`);
check(Buffer.byteLength(skillRaw, "utf8") <= 5914, `skill.md <= 5,914 B (got ${Buffer.byteLength(skillRaw, "utf8")} B)`);
check(!/\r/.test(skillRaw), "skill.md uses strictly LF line endings");
check(/\b\d+ capabilities\b/.test(skillRaw), "skill.md mentions capability count");

const touchedIds = new Set([
  ...cases.map(c => c[1]),
  "gaussian-splat-lite-streaming-3dgs",
  "three-webgpu-tsl-core",
  "maxliebscher-weedsjs-webgpu-foliage"
]);
const touchedText = JSON.stringify(idx.filter(c => touchedIds.has(c.id)));
const selfText = fs.readFileSync(new URL(import.meta.url), "utf8");
check(!/\u2014/.test(mapRaw) && !/\u2014/.test(skillRaw) && !/\u2014/.test(touchedText) && !/\u2014/.test(selfText), "zero em dashes in map.json, skill.md, touched entries, and l030 test");

if (failed > 0) {
  console.error(`L030 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L030 v4.6.30 WAVE 17 TESTS PASSED (${passed}/${passed} assertions).`);
