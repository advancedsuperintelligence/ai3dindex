/**
 * A3D46-Wave1 / v4.6.5 Positive, Ranking-Displacement & Hard-Exclusion Regression Suite
 * Verifies:
 * 1. All 12 Wave 1 additions resolve cleanly on their target intents with exact verification tiers (3 code_tested, 9 url_alive).
 * 2. Zero ranking displacement on established core AI3DIndex top-1 capabilities (buoyancy, zzfx foley, sparkjs, three-mesh-bvh, trystero).
 * 3. Hard-exclusion & negative-query discipline (camera-controls does NOT leak on OS camera entitlements; directed-lighting/desert excluded by 'without webgpu'; pmndrs-gltfjsx excluded by 'without r3f').
 * 4. GET/MCP parity, skill.md <= 5,914 B, and zero em dashes in new entries.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "public");
const worker = (await import(pathToFileURL(path.join(PUBLIC_DIR, "_worker.js")).href)).default;

const env = {
  ASSETS: {
    async fetch(req) {
      const u = new URL(typeof req === "string" ? req : req.url);
      const full = path.join(PUBLIC_DIR, u.pathname.replace(/^\/+/, ""));
      if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) return new Response("Not found", { status: 404 });
      return new Response(fs.readFileSync(full), { status: 200 });
    },
  },
};

let passed = 0;
function check(cond, msg) {
  assert.ok(cond, `FAIL: ${msg}`);
  passed++;
}

async function getJson(urlPath) {
  const res = await worker.fetch(new Request(`https://ai3dindex.advancedsuperintelligence.workers.dev${urlPath}`), env, {});
  assert.equal(res.status, 200);
  return await res.json();
}

async function postMcp(name, args) {
  const res = await worker.fetch(
    new Request("https://ai3dindex.advancedsuperintelligence.workers.dev/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    }),
    env,
    {}
  );
  assert.equal(res.status, 200);
  return JSON.parse((await res.json()).result.content[0].text);
}

// 1. Positive retrieval for all 12 Wave 1 additions
const wave1Expect = [
  ["3 cascade fft ocean", "webgpu", "directed-ocean-fft-webgpu", "url_alive"],
  ["directed-lighting webgpu gi volumetrics", "webgpu", "directed-lighting-webgpu-gi", "url_alive"],
  ["tsl clipmap dunes desert biome", "webgpu", "directed-desert-tsl-clipmap", "url_alive"],
  ["charbaby image to 3d character pipeline", "python", "directed-charbaby-image-to-3d", "url_alive"],
  ["webgpu inspector frame debugger", "webgpu", "webgpu-inspector-devtools", "url_alive"],
  ["spectorjs webgl frame debugger", "three", "spectorjs-webgl-debugger", "code_tested"],
  ["yomotsu camera-controls dolly to cursor", "three", "yomotsu-camera-controls", "code_tested"],
  ["howlerjs audio sprites spatial sound", "three", "howlerjs-spatial-web-audio", "code_tested"],
  ["supersplat compress ply to sog", "three", "supersplat-gaussian-splat-editor", "url_alive"],
  ["webgpu samples canonical wgsl compute", "webgpu", "webgpu-official-wgsl-samples", "url_alive"],
  ["geckos.io webrtc udp game server", "three", "geckosio-webrtc-udp-netcode", "url_alive"],
  ["pmndrs gltfjsx convert glb to r3f jsx", "r3f", "pmndrs-gltfjsx-cli", "url_alive"],
];

for (const [q, eng, expectedId, expectedVer] of wave1Expect) {
  const j = await getJson(`/api/search?code=${encodeURIComponent(q)}&engine=${eng}&scope=standard`);
  const hits = j.capabilities_by_intent[q] || [];
  check(hits[0]?.id === expectedId, `Wave1 positive '${q}' top-1 is ${expectedId} (got ${hits[0]?.id})`);
  check(hits[0]?.verification === expectedVer, `Wave1 '${expectedId}' verification is ${expectedVer} (got ${hits[0]?.verification})`);
}

// 2. Ranking-displacement regressions (existing core top-1 hits MUST NOT be displaced by Wave 1!)
const coreNoDisplace = [
  ["workboat buoyancy", "three", "blueprint-archimedes-buoyancy-triplanar"],
  ["procedural metallic collision and motor sound synthesis", "three", "zzfx-micro-procedural-sfx"],
  ["serverless webrtc peer to peer multiplayer", "three", "trystero-serverless-webrtc-p2p-3d"],
  ["playcanvas", "three", "playcanvas-v2-webgpu-splat-engine"],
  ["first person indoor crouch jump stairs capsule collision without physics wasm", "three", "three-mesh-bvh"],
];
for (const [q, eng, expectedId] of coreNoDisplace) {
  const j = await getJson(`/api/search?code=${encodeURIComponent(q)}&engine=${eng}&scope=standard`);
  const top1 = (j.capabilities_by_intent[q] || [])[0]?.id;
  check(top1 === expectedId, `No ranking displacement on '${q}': expected ${expectedId}, got ${top1}`);
}

// 3. Hard-exclusion & negative-query checks + GET/MCP parity
{
  const osCam = await getJson("/api/search?code=raw%20camera%20frames%20os%20enterprise%20entitlements&engine=three&scope=standard");
  const osCamIds = Object.values(osCam.capabilities_by_intent || {}).flat().map((h) => h.id);
  check(!osCamIds.includes("yomotsu-camera-controls"), "OS camera entitlements query does NOT leak yomotsu-camera-controls");

  const noWgpu = await getJson("/api/search?code=directed-lighting%20webgpu%20gi%20without%20webgpu&engine=three&scope=standard");
  const noWgpuHits = Object.values(noWgpu.capabilities_by_intent || {}).flat();
  check(!noWgpuHits.some((h) => h.id === "directed-lighting-webgpu-gi" || h.compat?.renderer === "webgpu_only"), "'directed-lighting without webgpu' excludes directed-lighting-webgpu-gi and all webgpu_only nodes");

  const noR3fG = await getJson("/api/search?code=pmndrs%20gltfjsx%20without%20r3f&engine=three&scope=standard");
  const noR3fM = await postMcp("search_3d_index", { code_queries: ["pmndrs gltfjsx without r3f"], engine: "three", scope: "standard" });
  const noR3fGHits = Object.values(noR3fG.capabilities_by_intent || {}).flat();
  const noR3fMHits = Object.values(noR3fM.capabilities_by_intent || {}).flat();
  check(!noR3fGHits.some((h) => h.id === "pmndrs-gltfjsx-cli" || h.compat?.runtime === "r3f_only"), "GET 'pmndrs gltfjsx without r3f' excludes pmndrs-gltfjsx-cli and all r3f_only nodes");
  check(!noR3fMHits.some((h) => h.id === "pmndrs-gltfjsx-cli" || h.compat?.runtime === "r3f_only"), "MCP 'pmndrs gltfjsx without r3f' excludes pmndrs-gltfjsx-cli and all r3f_only nodes");

  // GET/MCP parity on camera-controls
  const ccG = await getJson("/api/search?code=yomotsu%20camera-controls&engine=three&scope=minimal");
  const ccM = await postMcp("search_3d_index", { code_queries: ["yomotsu camera-controls"], engine: "three", scope: "minimal" });
  check(JSON.stringify(ccG.suggested_importmap) === JSON.stringify(ccM.suggested_importmap), "GET/MCP importmap parity on yomotsu-camera-controls");
}

// 4. skill.md ceiling & zero em dashes in Wave 1 catalog entries
{
  const skillBytes = fs.statSync(path.join(PUBLIC_DIR, "skill.md")).size;
  check(skillBytes <= 5914, `skill.md remains compact (${skillBytes} <= 5914 B)`);
  const idx = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
  check(idx.length >= 217, `catalog count is >= 217 (got ${idx.length})`);
  const wave1Ids = new Set(wave1Expect.map((x) => x[2]));
  const wave1Str = JSON.stringify(idx.filter((n) => wave1Ids.has(n.id)));
  check(!/\u2014/.test(wave1Str), "all 12 Wave 1 entries contain zero em dashes");
}

console.log(`ALL L007 WAVE 1 REGRESSION & DISPLACEMENT TESTS PASSED (${passed}/${passed} assertions).`);
