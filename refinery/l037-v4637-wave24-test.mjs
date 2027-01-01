/**
 * L037 Wave 24 Release (v4.6.37) 26-Addition Verification Suite (637 Capabilities)
 * Verifies:
 * 1. Engine-unspecified GET & MCP #1 rank + parity + spdx + compat.runtime on descriptive
 *    queries for all 26 new MIT/Apache-2.0 additions across 7 categories
 * 2. Non-displacement of key existing capabilities
 * 3. Catalog integrity, verified commercial-safe permissive OSI licenses, and index/cortex parity
 * 4. Exact catalog/map count === 637, browser_esm === 185, version === 4.6.37,
 *    map.json <= 5,000 B with 637/637 bijection, skill.md <= 5,914 B (LF only),
 *    zero em dashes across ALL public/v1/*.json, public/skill.md, public/_worker.js, and l037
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

// 1. Engine-unspecified GET + MCP retrieval for all 26 Wave 24 additions
const cases = [
  ["cpp xpbd pbd physics library rigid bodies deformable solids fluids positionbaseddynamics", "icg-position-based-dynamics-cpp", "MIT", "cpp_lib"],
  ["playcanvas typescript cli library 3d gaussian splat processing conversion ply sog splat-transform", "playcanvas-splat-transform-cli", "MIT", "bundler_npm"],
  ["navigation mesh pathfinding utilities threejs patroljs zone clamping three-pathfinding", "donmccurdy-three-pathfinding-navmesh", "MIT", "bundler_npm"],
  ["webgl particle system engine threejs emitters behaviors sprite mesh three-nebula", "creativelifeform-three-nebula-particles", "MIT", "bundler_npm"],
  ["niantic labs compressed file format 3d gaussian splats 10x smaller than ply spz", "nianticlabs-spz-splat-format", "MIT", "cpp_lib"],
  ["webgpu gaussian splatting world model carrier 3dgs 4dgs avatars onnx visionary", "visionary-lab-webgpu-splat-world-model", "Apache-2.0", "github_source"],
  ["open source flight simulator rust wgsl aerodynamics fableflight", "fableflight-rust-wgsl-flight-sim", "MIT", "rust_lib"],
  ["typescript javascript webgpu 3d graphics pbr gltf engine redgpu", "redcamel-redgpu-webgpu-engine", "MIT", "bundler_npm"],
  ["rust implementation w3c web audio api non browser native dsp web-audio-api-rs", "orottier-web-audio-api-rs", "MIT", "rust_lib"],
  ["zero dependency typescript live tempo bpm detection web audio audioworklet realtime-bpm-analyzer", "dlepaux-realtime-bpm-analyzer", "Apache-2.0", "bundler_npm"],
  ["generalized inverse kinematics solver closed chains parallel kinematics damped least squares closed-chain-ik-js", "gkjohnson-closed-chain-ik-js", "Apache-2.0", "bundler_npm"],
  ["procedural threejs shading language tsl textures webgpu nodematerial tsl-textures", "boytchev-tsl-textures-threejs", "MIT", "bundler_npm"],
  ["2d 3d procedural generation wave function collapse model synthesis rust bevy ghx_proc_gen", "henauxg-ghx-proc-gen-wfc-rust", "Apache-2.0", "rust_lib"],
  ["composable shader art engine webgl2 webgpu glsl wgsl generative vfx noisemaker", "noisefactor-noisemaker-shader-engine", "MIT", "bundler_npm"],
  ["rust wgpu egui wgsl shader playground inspired by shadertoy wgshadertoy", "fralonra-wgshadertoy-wgsl-playground", "MIT", "desktop_app"],
  ["rust wgpu egui webgpu compute fluid dynamics particle vector fields pbd simuverse", "jinleili-simuverse-wgpu-fluids-pbd", "MIT", "rust_wasm"],
  ["write type checked wgsl shaders embedded directly in rust wgpu wgsl-rs", "schell-wgsl-rs-embedded-shaders", "MIT", "rust_lib"],
  ["browser fpv quadcopter drone simulator 3d gaussian splatting betaflight swept voxel shramkogsfpv", "andriishramko-gsfpv-splat-drone-sim", "MIT", "github_source"],
  ["realtime web terrain engine virtual worlds threejs react three fiber heightmap tsl hello-terrain", "kenjinp-hello-terrain-threejs-webgpu", "MIT", "bundler_npm"],
  ["26 threejs agent skills claude code cursor codex r3f webgpu shaders threejs-skills", "cesartevisual-threejs-agent-skills", "MIT", "github_source"],
  ["rust wgpu 3d engine for ai agents typescript webgpu physics gaussian splats webxr motionsdk", "brainfish-motion-wgpu-agent-engine", "Apache-2.0", "rust_wasm"],
  ["realtime gaussian splat shadows shadow mapping sparkjs threejs spark-shadow", "hh-hang-spark-shadow-splat-shadows", "MIT", "github_source"],
  ["gpu accelerated pbd simulation engine surgical robotics deformable tissue robot learning cressim-neo", "yafei-ou-cressim-neo-gpu-pbd-robotics", "Apache-2.0", "cpp_lib"],
  ["standalone 3d embodied agent simulator fusing gaussian splats meshes camera audio thermal sensors crebain", "sepahead-crebain-embodied-splat-sim", "Apache-2.0", "desktop_app"],
  ["engineless open source game dev stack mega skill coding agents threejs pixijs unmotor", "azakhary-unmotor-engineless-gamedev-skill", "MIT", "github_source"],
  ["realtime ligament soft tissue secondary motion physics simulator browser tawawa_engine", "cartelet-tawawa-engine-ligament-physics", "MIT", "github_source"]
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
  ["subsecond training 3d gaussian splatting cuda novel view synthesis instantgs", "", "jonggul2-instantgs-subsecond-3dgs"]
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
check(byId.size === idx.length, "all capability IDs are unique");

for (const [, id, expectSpdx] of cases) {
  const rec = byId.get(id);
  check(
    rec?.license?.spdx === expectSpdx && rec?.license?.verified === true && rec?.license?.commercial_safe === true,
    `${id} sets verified commercial-safe ${expectSpdx}`
  );
}

// 4. Exact counts, 637/637 map audit bijection, byte budgets, LF-only skill.md, zero em dashes globally
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const assetsRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "assets.min.json"), "utf8");
const skybenchRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "skybench_harvest.min.json"), "utf8");
const workerRaw = fs.readFileSync(WORKER_PATH, "utf8");
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "refinery", ".map_coverage_audit.json"), "utf8"));
const mapObj = JSON.parse(mapRaw);

const auditFlat = Object.values(audit.subdomains).flat();
const auditSet = new Set(auditFlat);
check(idx.length === 637, `catalog count === 637 (got ${idx.length})`);
check(mapObj.total_capabilities === 637, `map.json total_capabilities === 637 (got ${mapObj.total_capabilities})`);
check(mapObj.browser_esm_capabilities === 185, `map.json browser_esm_capabilities === 185 (got ${mapObj.browser_esm_capabilities})`);
check(mapObj.version === "4.6.37", `map.json version === 4.6.37 (got ${mapObj.version})`);
check(audit.version === "4.6.37" && audit.total_capabilities === 637 && auditFlat.length === 637 && auditSet.size === 637 && idx.every(c => auditSet.has(c.id)), "refinery/.map_coverage_audit.json has exact 637/637 ID bijection");
check(Buffer.byteLength(mapRaw, "utf8") <= 5000, `map.json <= 5,000 B (got ${Buffer.byteLength(mapRaw, "utf8")} B)`);
check(Buffer.byteLength(skillRaw, "utf8") <= 5914, `skill.md <= 5,914 B (got ${Buffer.byteLength(skillRaw, "utf8")} B)`);
check(!/\r/.test(skillRaw), "skill.md uses strictly LF line endings");
check(skillRaw.includes("637 capabilities"), "skill.md mentions 637 capabilities");

const selfText = fs.readFileSync(new URL(import.meta.url), "utf8");
check(
  !/\u2014/.test(idxRaw) && !/\u2014/.test(cortexRaw) && !/\u2014/.test(mapRaw) &&
  !/\u2014/.test(assetsRaw) && !/\u2014/.test(skybenchRaw) && !/\u2014/.test(skillRaw) &&
  !/\u2014/.test(workerRaw) && !/\u2014/.test(selfText),
  "zero em dashes across ALL public/v1/*.json, public/skill.md, public/_worker.js, and l037 test"
);

if (failed > 0) {
  console.error(`L037 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L037 v4.6.37 WAVE 24 TESTS PASSED (${passed}/${passed} assertions).`);
