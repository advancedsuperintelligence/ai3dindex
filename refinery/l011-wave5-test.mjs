/**
 * L011 Wave 5 (v4.6.9) Regression, Hard-Exclusion & Ranking-Displacement Suite
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const WORKER_PATH = path.join(PUBLIC_DIR, "_worker.js");

const mod = await import(pathToFileURL(WORKER_PATH).href);
const worker = mod.default;

const env = {
  ASSETS: {
    fetch: async (input) => {
      const u = new URL(typeof input === "string" ? input : input.url);
      const p = path.join(PUBLIC_DIR, u.pathname.replace(/^\/+/, ""));
      if (!fs.existsSync(p) || !fs.statSync(p).isFile()) return new Response("Not found", { status: 404 });
      return new Response(fs.readFileSync(p), { status: 200 });
    },
  },
};

let passed = 0;
function check(cond, msg) {
  assert.ok(cond, `FAIL: ${msg}`);
  passed++;
}

async function getJson(urlPath) {
  const res = await worker.fetch(new Request(`https://ai3dindex.local${urlPath}`), env, {});
  assert.equal(res.status, 200, `GET ${urlPath} status 200`);
  return res.json();
}

async function postMcp(name, args) {
  const res = await worker.fetch(
    new Request("https://ai3dindex.local/mcp", {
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

// 1. Positive retrieval for all 12 Wave 5 net-new additions
const wave5Expect = [
  ["lo-th phy unified threejs physics physx havok jolt", "three", "loth-phy-unified-threejs-physics", "url_alive"],
  ["turanszkij wickedengine cpp dx12 vulkan 3d engine", "three", "wickedengine-modern-cpp-3d", "url_alive"],
  ["fyrox rust 3d game engine with editor", "webgpu", "fyrox-rust-3d-game-engine", "url_alive"],
  ["nvidia warp python gpu simulation kernels", "python", "nvidia-warp-gpu-sim-python", "url_alive"],
  ["material-maker open source procedural pbr texture authoring", "three", "material-maker-procedural-pbr", "url_alive"],
  ["deepnight ldtk modern 2d level editor json", "three", "ldtk-2d-level-editor-json", "url_alive"],
  ["behaviortree.cpp xml behavior trees game ai", "three", "behaviortree-cpp-game-ai", "url_alive"],
  ["dougbinks enkits cpp game engine job system", "three", "enkits-cpp-task-scheduler", "url_alive"],
  ["nfrechette acl skeletal animation compression cpp", "three", "acl-animation-compression-lib", "url_alive"],
  ["tesselode kira rust expressive game audio", "three", "kira-rust-expressive-game-audio", "url_alive"],
  ["lightyear bevy multiplayer prediction replication", "webgpu", "lightyear-bevy-multiplayer-netcode", "url_alive"],
  ["mas-bandwidth yojimbo cpp reliable udp game networking", "three", "yojimbo-cpp-reliable-udp-netcode", "url_alive"],
];

for (const [q, eng, expectedId, expectedVer] of wave5Expect) {
  const j = await getJson(`/api/search?code=${encodeURIComponent(q)}&engine=${eng}&scope=standard`);
  const hits = j.capabilities_by_intent[q] || [];
  check(hits[0]?.id === expectedId, `Wave5 positive '${q}' top-1 is ${expectedId} (got ${hits[0]?.id})`);
  check(hits[0]?.verification === expectedVer, `Wave5 '${expectedId}' verification is ${expectedVer} (got ${hits[0]?.verification})`);
}

// 2. Ranking-displacement regressions (core + Waves 1-4 MUST NOT be displaced)
const noDisplace = [
  ["workboat buoyancy", "three", "blueprint-archimedes-buoyancy-triplanar"],
  ["procedural metallic collision and motor sound synthesis", "three", "zzfx-micro-procedural-sfx"],
  ["serverless webrtc peer to peer multiplayer", "three", "trystero-serverless-webrtc-p2p-3d"],
  ["first person indoor crouch jump stairs capsule collision without physics wasm", "three", "three-mesh-bvh"],
  ["fastnoise-lite opensimplex2 cellular noise js", "three", "fastnoise-lite-procedural-noise"],
];
for (const [q, eng, expectedId] of noDisplace) {
  const j = await getJson(`/api/search?code=${encodeURIComponent(q)}&engine=${eng}&scope=standard`);
  const top1 = (j.capabilities_by_intent[q] || [])[0]?.id;
  check(top1 === expectedId, `No ranking displacement on '${q}': expected ${expectedId}, got ${top1}`);
}

// 3. Hard-exclusion (without wasm) & GET/MCP parity checks
{
  const phyG = await getJson("/api/search?code=lo-th%20phy%20physics%20without%20wasm&engine=three&scope=standard");
  const phyM = await postMcp("search_3d_index", { code_queries: ["lo-th phy physics without wasm"], engine: "three", scope: "standard" });
  check(!Object.values(phyG.capabilities_by_intent || {}).flat().some((h) => h.id === "loth-phy-unified-threejs-physics" || h.compat?.init === "async_wasm"), "GET 'lo-th phy without wasm' excludes async_wasm nodes");
  check(!Object.values(phyM.capabilities_by_intent || {}).flat().some((h) => h.id === "loth-phy-unified-threejs-physics" || h.compat?.init === "async_wasm"), "MCP 'lo-th phy without wasm' excludes async_wasm nodes");

  const mmG = await getJson("/api/search?code=material-maker%20procedural%20pbr&engine=three&scope=minimal");
  const mmM = await postMcp("search_3d_index", { code_queries: ["material-maker procedural pbr"], engine: "three", scope: "minimal" });
  check(mmG.capabilities_by_intent["material-maker procedural pbr"]?.[0]?.id === mmM.capabilities_by_intent["material-maker procedural pbr"]?.[0]?.id, "GET/MCP top-1 parity on material-maker-procedural-pbr");
}

// 4. skill.md ceiling, catalog count (>= 265), and zero em dashes
{
  const skillBytes = fs.statSync(path.join(PUBLIC_DIR, "skill.md")).size;
  check(skillBytes <= 5914, `skill.md remains compact (${skillBytes} <= 5914 B)`);
  const idx = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
  check(idx.length >= 265, `catalog count is >= 265 (253 + 12 net-new Wave 5; got ${idx.length})`);
  const wave5Ids = new Set(wave5Expect.map((x) => x[2]));
  const wave5Str = JSON.stringify(idx.filter((n) => wave5Ids.has(n.id)));
  check(!/\u2014/.test(wave5Str), "all 12 Wave 5 entries contain zero em dashes");
}

console.log(`ALL L011 WAVE 5 REGRESSION & DISPLACEMENT TESTS PASSED (${passed}/${passed} assertions).`);
