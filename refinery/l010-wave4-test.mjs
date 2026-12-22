/**
 * L010 Wave 4 (v4.6.8) Regression, Hard-Exclusion & Ranking-Displacement Suite
 * Also closes A3D46-R018 note by explicitly testing Bevy browser path under `without wasm` (GET + MCP).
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

// 1. Positive retrieval for all 12 Wave 4 net-new additions
const wave4Expect = [
  ["fastnoise-lite opensimplex2 cellular noise js", "three", "fastnoise-lite-procedural-noise", "code_tested"],
  ["raysan5 raylib simple c 3d game library", "three", "raylib-c-wasm-game-library", "url_alive"],
  ["gfx-rs wgpu rust webgpu graphics api", "webgpu", "wgpu-rust-crossplatform-gpu", "url_alive"],
  ["bkaradzic bgfx cross platform cpp rendering library", "three", "bgfx-crossplatform-rendering-lib", "url_alive"],
  ["heroiclabs nakama open source multiplayer game server", "three", "nakama-multiplayer-game-server", "url_alive"],
  ["erincatto box2d 2d rigid body physics engine", "three", "box2d-2d-rigid-body-physics", "url_alive"],
  ["floooh sokol minimal single header c graphics", "webgpu", "sokol-minimal-c-graphics-headers", "url_alive"],
  ["mxgmn markovjunior probabilistic rewrite procedural generation", "three", "markovjunior-procedural-rewrite", "url_alive"],
  ["google draco mesh compression glb", "three", "google-draco-mesh-compression", "url_alive"],
  ["nerfstudio gsplat cuda gaussian splatting rasterizer", "python", "nerfstudio-gsplat-cuda-rasterizer", "url_alive"],
  ["cedricguillemet imguizmo dear imgui 3d gizmo", "three", "imguizmo-3d-transform-gizmo", "url_alive"],
  ["inkle ink branching dialogue narrative scripting", "three", "inkle-ink-narrative-scripting", "url_alive"],
];

for (const [q, eng, expectedId, expectedVer] of wave4Expect) {
  const j = await getJson(`/api/search?code=${encodeURIComponent(q)}&engine=${eng}&scope=standard`);
  const hits = j.capabilities_by_intent[q] || [];
  check(hits[0]?.id === expectedId, `Wave4 positive '${q}' top-1 is ${expectedId} (got ${hits[0]?.id})`);
  check(hits[0]?.verification === expectedVer, `Wave4 '${expectedId}' verification is ${expectedVer} (got ${hits[0]?.verification})`);
}

// 2. Ranking-displacement regressions (core + Waves 1-3 MUST NOT be displaced)
const noDisplace = [
  ["workboat buoyancy", "three", "blueprint-archimedes-buoyancy-triplanar"],
  ["serverless webrtc peer to peer multiplayer", "three", "trystero-serverless-webrtc-p2p-3d"],
  ["first person indoor crouch jump stairs capsule collision without physics wasm", "three", "three-mesh-bvh"],
  ["tracery procedural story grammar npc dialogue", "three", "tracery-procedural-story-grammar"],
  ["dear imgui cpp immediate mode debug ui", "three", "dear-imgui-cpp-debug-ui"],
];
for (const [q, eng, expectedId] of noDisplace) {
  const j = await getJson(`/api/search?code=${encodeURIComponent(q)}&engine=${eng}&scope=standard`);
  const top1 = (j.capabilities_by_intent[q] || [])[0]?.id;
  check(top1 === expectedId, `No ranking displacement on '${q}': expected ${expectedId}, got ${top1}`);
}

// 3. Hard exclusions (including R018 follow-up: Bevy without wasm on GET + MCP) & GET/MCP parity
{
  const bevyG = await getJson("/api/search?code=bevy%20rust%20ecs%203d%20engine%20without%20wasm&engine=three&scope=standard");
  const bevyM = await postMcp("search_3d_index", { code_queries: ["bevy rust ecs 3d engine without wasm"], engine: "three", scope: "standard" });
  check(!Object.values(bevyG.capabilities_by_intent || {}).flat().some((h) => h.id === "bevy-rust-ecs-3d-engine" || h.compat?.init === "async_wasm"), "GET 'bevy without wasm' excludes async_wasm nodes");
  check(!Object.values(bevyM.capabilities_by_intent || {}).flat().some((h) => h.id === "bevy-rust-ecs-3d-engine" || h.compat?.init === "async_wasm"), "MCP 'bevy without wasm' excludes async_wasm nodes");

  const wgpuNo = await getJson("/api/search?code=gfx-rs%20wgpu%20without%20webgpu&engine=three&scope=standard");
  check(!Object.values(wgpuNo.capabilities_by_intent || {}).flat().some((h) => h.id === "wgpu-rust-crossplatform-gpu" || h.compat?.renderer === "webgpu"), "GET 'wgpu without webgpu' excludes webgpu nodes");

  const fnlG = await getJson("/api/search?code=fastnoise-lite%20opensimplex2&engine=three&scope=minimal");
  const fnlM = await postMcp("search_3d_index", { code_queries: ["fastnoise-lite opensimplex2"], engine: "three", scope: "minimal" });
  check(fnlG.capabilities_by_intent["fastnoise-lite opensimplex2"]?.[0]?.id === fnlM.capabilities_by_intent["fastnoise-lite opensimplex2"]?.[0]?.id, "GET/MCP top-1 parity on fastnoise-lite-procedural-noise");
}

// 4. skill.md ceiling, catalog count (>= 253), and zero em dashes
{
  const skillBytes = fs.statSync(path.join(PUBLIC_DIR, "skill.md")).size;
  check(skillBytes <= 5914, `skill.md remains compact (${skillBytes} <= 5914 B)`);
  const idx = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
  check(idx.length >= 253, `catalog count is >= 253 (241 + 12 net-new Wave 4; got ${idx.length})`);
  const wave4Ids = new Set(wave4Expect.map((x) => x[2]));
  const wave4Str = JSON.stringify(idx.filter((n) => wave4Ids.has(n.id)));
  check(!/\u2014/.test(wave4Str), "all 12 Wave 4 entries contain zero em dashes");
}

console.log(`ALL L010 WAVE 4 REGRESSION & DISPLACEMENT TESTS PASSED (${passed}/${passed} assertions).`);
