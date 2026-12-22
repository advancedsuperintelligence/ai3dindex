/**
 * L009 Wave 3 (v4.6.7) Regression, Hard-Exclusion & Ranking-Displacement Suite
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

// 1. Positive retrieval for all 12 Wave 3 net-new additions
const wave3Expect = [
  ["tracery procedural story grammar npc dialogue", "three", "tracery-procedural-story-grammar", "code_tested"],
  ["google filament pbr engine webgl wasm", "three", "google-filament-pbr-engine", "url_alive"],
  ["bevy rust ecs 3d game engine", "webgpu", "bevy-rust-ecs-3d-engine", "url_alive"],
  ["dear imgui cpp immediate mode debug ui", "three", "dear-imgui-cpp-debug-ui", "url_alive"],
  ["skypjack entt header only cpp ecs", "three", "entt-modern-cpp-ecs", "url_alive"],
  ["tinybvh header only bvh cwbvh ray traversal", "three", "tinybvh-header-only-bvh", "url_alive"],
  ["ggpo deterministic rollback netcode sdk", "three", "ggpo-rollback-netcode-sdk", "url_alive"],
  ["valvesoftware steam-audio hrtf acoustic occlusion", "three", "steam-audio-spatial-acoustics", "url_alive"],
  ["partcrafter compositional multi-part 3d mesh", "python", "partcrafter-compositional-3d-mesh", "url_alive"],
  ["triposg rectified flow image to 3d mesh", "python", "triposg-rectified-flow-3d-mesh", "url_alive"],
  ["mesh-2-hair convert hair mesh to strands", "three", "mesh-2-hair-strands-converter", "url_alive"],
  ["matchbox rust wasm webrtc networking", "webgpu", "matchbox-rust-wasm-webrtc", "url_alive"],
];

for (const [q, eng, expectedId, expectedVer] of wave3Expect) {
  const j = await getJson(`/api/search?code=${encodeURIComponent(q)}&engine=${eng}&scope=standard`);
  const hits = j.capabilities_by_intent[q] || [];
  check(hits[0]?.id === expectedId, `Wave3 positive '${q}' top-1 is ${expectedId} (got ${hits[0]?.id})`);
  check(hits[0]?.verification === expectedVer, `Wave3 '${expectedId}' verification is ${expectedVer} (got ${hits[0]?.verification})`);
}

// 2. Ranking-displacement regressions (core + Wave 1 + Wave 2 entries MUST NOT be displaced)
const noDisplace = [
  ["workboat buoyancy", "three", "blueprint-archimedes-buoyancy-triplanar"],
  ["procedural metallic collision and motor sound synthesis", "three", "zzfx-micro-procedural-sfx"],
  ["serverless webrtc peer to peer multiplayer", "three", "trystero-serverless-webrtc-p2p-3d"],
  ["first person indoor crouch jump stairs capsule collision without physics wasm", "three", "three-mesh-bvh"],
  ["lil-gui floating debug control panel", "three", "lil-gui-debug-controls"],
  ["pixijs v8 webgpu 2d hud minimap", "webgpu", "pixijs-v8-webgpu-2d-hud"],
];
for (const [q, eng, expectedId] of noDisplace) {
  const j = await getJson(`/api/search?code=${encodeURIComponent(q)}&engine=${eng}&scope=standard`);
  const top1 = (j.capabilities_by_intent[q] || [])[0]?.id;
  check(top1 === expectedId, `No ranking displacement on '${q}': expected ${expectedId}, got ${top1}`);
}

// 3. Hard-exclusion (without wasm) & GET/MCP parity checks
{
  const noWasmG = await getJson("/api/search?code=google%20filament%20pbr%20without%20wasm&engine=three&scope=standard");
  const noWasmGHits = Object.values(noWasmG.capabilities_by_intent || {}).flat();
  check(!noWasmGHits.some((h) => h.id === "google-filament-pbr-engine" || h.compat?.init === "async_wasm"), "GET 'google filament without wasm' excludes async_wasm nodes");

  const noWasmM = await postMcp("search_3d_index", { code_queries: ["matchbox rust webrtc without wasm"], engine: "three", scope: "standard" });
  const noWasmMHits = Object.values(noWasmM.capabilities_by_intent || {}).flat();
  check(!noWasmMHits.some((h) => h.id === "matchbox-rust-wasm-webrtc" || h.compat?.init === "async_wasm"), "MCP 'matchbox without wasm' excludes async_wasm nodes");

  const trG = await getJson("/api/search?code=tracery%20procedural%20story%20grammar&engine=three&scope=minimal");
  const trM = await postMcp("search_3d_index", { code_queries: ["tracery procedural story grammar"], engine: "three", scope: "minimal" });
  check(trG.capabilities_by_intent["tracery procedural story grammar"]?.[0]?.id === trM.capabilities_by_intent["tracery procedural story grammar"]?.[0]?.id, "GET/MCP top-1 parity on tracery-procedural-story-grammar");
}

// 4. skill.md ceiling, catalog count (>= 241), and zero em dashes
{
  const skillBytes = fs.statSync(path.join(PUBLIC_DIR, "skill.md")).size;
  check(skillBytes <= 5914, `skill.md remains compact (${skillBytes} <= 5914 B)`);
  const idx = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
  check(idx.length >= 241, `catalog count is >= 241 (229 + 12 net-new Wave 3; got ${idx.length})`);
  const wave3Ids = new Set(wave3Expect.map((x) => x[2]));
  const wave3Str = JSON.stringify(idx.filter((n) => wave3Ids.has(n.id)));
  check(!/\u2014/.test(wave3Str), "all 12 Wave 3 entries contain zero em dashes");
}

console.log(`ALL L009 WAVE 3 REGRESSION & DISPLACEMENT TESTS PASSED (${passed}/${passed} assertions).`);
