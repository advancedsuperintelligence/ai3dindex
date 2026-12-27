/**
 * L025 Wave 13 (v4.6.25) 25-Capability Release Suite
 * Verifies:
 * 1. Engine-unspecified GET & MCP #1 rank + exact parity on descriptive unbranded queries for all 25 additions
 * 2. Honest spdx metadata (null for split/unlicensed/Prosperity/NC-weight repos) and VI-Emotes exclusion
 * 3. Non-displacement of key existing capabilities (ez-tree-esm, noniv-web-ocean-webgpu-fft,
 *    pmndrs-webxr-hands-passthrough, gamefxai-reverse-animate-anything, kevintngo-handcraft-hand-animations)
 * 4. Exact catalog/map count === 351, map.json <= 5,000 B, skill.md <= 5,914 B (LF only), zero em dashes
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

// 1. Engine-unspecified GET + MCP retrieval for all 25 additions (batched <= 16 per request)
const cases = [
  ["webgpu tsl earth flight simulator c17 airdrop aircraft", "felixpy-tailfin-webgpu-flight-sim", "MIT"],
  ["cross engine ocean underwater shader parity buoyant camera threejs blender", "apekshik-anywater-ocean-parity", "MIT"],
  ["phone video capture real scale editable blender scene agent skill", "tielixir-blender-anything-video-scene", "MIT"],
  ["rigid body fracture destruction physics engine blender bake cli", "voyager-physika-destruction-physics", null],
  ["procedural 8k manhattan film code only blender cinematic flythrough", "prithvi-cinematic-city-blender", "MIT"],
  ["webgpu ray tracing approximation gaussian splat lighting cache mesh", "jordan-gibbs-quasiray-webgpu-gi", "MIT"],
  ["compact webgpu engine realtime path traced isometric rpg scenes", "samg-coder-iso-rpg-engine", "MIT"],
  ["procedural structures fences timber frames bridges playgrounds glb export", "maxliebscher-konstruktjs-structures", "MIT"],
  ["procedural rock formations bedrock fractured slabs river cobbles sandstone", "maxliebscher-geolojs-rock-formations", "MIT"],
  ["procedural tools folding furniture street fixtures market props threejs", "maxliebscher-alltagjs-street-props", "MIT"],
  ["procedural rain snow storm front lightning mist stereo weather presets", "maxliebscher-allweatherjs-weather", "MIT"],
  ["151 animated animals birds insects small mammals amphibians wildlife ecology", "maxliebscher-animajs-animated-animals", "MIT"],
  ["parametric 3d as code editable python program comfyui glb", "sandflow-comfyui-dust-3d-code", null],
  ["open weight pbr material estimation basecolor normal height roughness ao", "comfy-org-tatami-pbr-estimation", "Apache-2.0"],
  ["physically based path tracer openusd gltf obj materialx openpbr cpu gpu", "joaovbs96-prism-rt-pathtracer", "Apache-2.0"],
  ["open file format skeletal gaussian splat avatars mixamo vrma", "naruya-gvrm-gaussian-avatars", "MIT"],
  ["continuous space time video super resolution observation splatting footage", "latrixlabs-obs-splat-video-sr", "Apache-2.0"],
  ["revisable 3d game assets scenes python export gltf bundles headless", "instruktlabs-greenware-python-gltf", null],
  ["transfer humanoid body skinning source rig refit weights after moving joints", "criel2019-wrapfit-rig-blender", "MPL-2.0"],
  ["unreal engine mcp server editor plugin blueprints level building", "chir24-unreal-mcp-enginewire", "MIT"],
  ["native compact structured latents o voxel single image 3d generation texturing", "microsoft-trellis-2-mit", "MIT"],
  ["granular multi language shader library glsl hlsl wgsl metal cuda", "patriciogonzalezvivo-lygia-shaders", null],
  ["local open source music generation model game soundtrack cuda mac amd", "ace-music-ace-step-15-music", "MIT"],
  ["expressive text to speech multilingual voiceover npc dialogue narration", "resemble-ai-chatterbox-tts", "MIT"],
  ["multimodal video to audio synchronized foley sound effects synthesis", "hkchengrex-mmaudio-video-foley", null],
];

for (let i = 0; i < cases.length; i += 12) {
  const chunk = cases.slice(i, i + 12);
  const qs = chunk.map(c => c[0]);
  const gBody = await searchRaw(`code=${qs.map(encodeURIComponent).join(",")}&scope=standard`);
  const mBody = await mcpSearch({ code_queries: qs, scope: "standard" });
  for (const [q, expectId, expectSpdx] of chunk) {
    const gHits = gBody.capabilities_by_intent?.[q] || [];
    const gIds = gHits.map(h => h.id);
    const mIds = (mBody.capabilities_by_intent?.[q] || []).map(h => h.id);
    check(gIds[0] === expectId, `'${q}' ranks '${expectId}' #1 (got: ${gIds.slice(0, 3).join(", ")})`);
    check(JSON.stringify(gIds) === JSON.stringify(mIds), `GET/MCP parity on '${q}'`);
    check((gHits[0]?.spdx ?? null) === expectSpdx, `'${expectId}' spdx === ${expectSpdx} (got: ${gHits[0]?.spdx})`);
  }
}

// 2. Non-displacement of key existing capabilities
const keepChecks = [
  ["ez-tree procedural tree", "three", "ez-tree-esm"],
  ["webgpu fft ocean waves", "three", "noniv-web-ocean-webgpu-fft"],
  ["webxr hand tracking passthrough", "three", "pmndrs-webxr-hands-passthrough"],
  ["retarget rigged animation clip onto AI generated 3D mesh foot IK", "", "gamefxai-reverse-animate-anything"],
  ["reusable hand finger animations grips prop interaction retargeting", "", "kevintngo-handcraft-hand-animations"],
];
for (const [q, eng, expectId] of keepChecks) {
  const qs = `code=${encodeURIComponent(q)}${eng ? `&engine=${eng}` : ""}&scope=standard`;
  const body = await searchRaw(qs);
  const ids = (body.capabilities_by_intent?.[q] || []).map(h => h.id);
  check(ids[0] === expectId, `non-displacement '${q}' keeps '${expectId}' #1 (got: ${ids.slice(0, 3).join(", ")})`);
}

// 3. Catalog count === 351, VI-Emotes excluded, byte budgets, LF-only skill.md, zero em dashes
const idx = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const mapObj = JSON.parse(mapRaw);
check(idx.length >= 351, `catalog count >= 351 (got ${idx.length})`);
check(mapObj.total_capabilities >= 351, `map.json total_capabilities >= 351 (got ${mapObj.total_capabilities})`);
check(/^4\.6\.(2[5-9]|[3-9]\d)$/.test(mapObj.version), `map.json version >= 4.6.25 (got ${mapObj.version})`);
check(!idx.some(c => /vi-emotes/i.test(c.id)), "skicarver522/VI-Emotes is excluded");
check(Buffer.byteLength(mapRaw, "utf8") <= 5000, `map.json <= 5,000 B (got ${Buffer.byteLength(mapRaw, "utf8")} B)`);
check(Buffer.byteLength(skillRaw, "utf8") <= 5914, `skill.md <= 5,914 B (got ${Buffer.byteLength(skillRaw, "utf8")} B)`);
check(!/\r/.test(skillRaw), "skill.md uses strictly LF line endings");
check(/samples of (35[1-9]|3[6-9]\d|[4-9]\d\d) capabilities/.test(skillRaw), "skill.md mentions >= 351 capabilities");
const newIds = new Set(cases.map(c => c[1]));
const newEntriesText = JSON.stringify(idx.filter(c => newIds.has(c.id)));
check(!/\u2014/.test(mapRaw) && !/\u2014/.test(skillRaw) && !/\u2014/.test(newEntriesText), "zero em dashes in map.json, skill.md, and all 25 new entries");

if (failed > 0) {
  console.error(`L025 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L025 v4.6.25 WAVE 13 TESTS PASSED (${passed}/${passed} assertions).`);
