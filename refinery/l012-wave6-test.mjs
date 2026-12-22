/**
 * L012 Wave 6 (v4.6.10) Regression & Ranking-Displacement Suite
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

// 1. Positive retrieval for all 12 Wave 6 net-new additions
const wave6Expect = [
  ["tencentarc instantmesh sparse view 3d mesh", "python", "tencent-instantmesh-3d-gen", "url_alive"],
  ["aiuniai unique3d multiview single image to 3d", "python", "unique3d-multiview-image-to-3d", "url_alive"],
  ["tencentarc pixal3d pixel aligned 3d generation", "python", "tencent-pixal3d-pixel-aligned", "url_alive"],
  ["stable-x stable3dgen modular 3d geometry", "python", "stable3dgen-modular-geometry", "url_alive"],
  ["comfyui-3d-pack mesh uv texture nodes", "python", "comfyui-3d-pack-node-suite", "url_alive"],
  ["pixelorama open source pixel art sprite sheet", "three", "pixelorama-pixel-art-studio", "url_alive"],
  ["zylann godot_voxel transvoxel smooth voxels", "three", "godot-voxel-volumetric-terrain", "url_alive"],
  ["limboai godot 4 behavior trees state machine", "three", "limboai-godot-behavior-trees", "url_alive"],
  ["embarkstudios puffin rust game loop profiler", "three", "puffin-rust-game-profiler", "url_alive"],
  ["accesskit cross platform ui accessibility engine", "three", "accesskit-crossplatform-ui-a11y", "url_alive"],
  ["luau-lang fast typed lua game scripting", "three", "luau-embeddable-game-scripting", "url_alive"],
  ["a16z-infra ai-town multi agent npc virtual town", "three", "a16z-ai-town-npc-simulation", "url_alive"],
];

for (const [q, eng, expectedId, expectedVer] of wave6Expect) {
  const j = await getJson(`/api/search?code=${encodeURIComponent(q)}&engine=${eng}&scope=standard`);
  const hits = j.capabilities_by_intent[q] || [];
  check(hits[0]?.id === expectedId, `Wave6 positive '${q}' top-1 is ${expectedId} (got ${hits[0]?.id})`);
  check(hits[0]?.verification === expectedVer, `Wave6 '${expectedId}' verification is ${expectedVer} (got ${hits[0]?.verification})`);
}

// 2. Ranking-displacement regressions (core + Waves 1-5 MUST NOT be displaced)
const noDisplace = [
  ["workboat buoyancy", "three", "blueprint-archimedes-buoyancy-triplanar"],
  ["serverless webrtc peer to peer multiplayer", "three", "trystero-serverless-webrtc-p2p-3d"],
  ["first person indoor crouch jump stairs capsule collision without physics wasm", "three", "three-mesh-bvh"],
  ["behaviortree.cpp xml behavior trees game ai", "three", "behaviortree-cpp-game-ai"],
  ["pixijs v8 webgpu 2d hud minimap", "webgpu", "pixijs-v8-webgpu-2d-hud"],
];
for (const [q, eng, expectedId] of noDisplace) {
  const j = await getJson(`/api/search?code=${encodeURIComponent(q)}&engine=${eng}&scope=standard`);
  const top1 = (j.capabilities_by_intent[q] || [])[0]?.id;
  check(top1 === expectedId, `No ranking displacement on '${q}': expected ${expectedId}, got ${top1}`);
}

// 3. GET/MCP parity & skill/count/em-dash invariants
{
  const g = await getJson("/api/search?code=luau-lang%20typed%20lua%20game%20scripting&engine=three&scope=minimal");
  const m = await postMcp("search_3d_index", { code_queries: ["luau-lang typed lua game scripting"], engine: "three", scope: "minimal" });
  check(g.capabilities_by_intent["luau-lang typed lua game scripting"]?.[0]?.id === m.capabilities_by_intent["luau-lang typed lua game scripting"]?.[0]?.id, "GET/MCP top-1 parity on luau-embeddable-game-scripting");

  const skillBytes = fs.statSync(path.join(PUBLIC_DIR, "skill.md")).size;
  check(skillBytes <= 5914, `skill.md remains compact (${skillBytes} <= 5914 B)`);
  const idx = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
  check(idx.length >= 277, `catalog count is >= 277 (265 + 12 net-new Wave 6; got ${idx.length})`);
  const wave6Ids = new Set(wave6Expect.map((x) => x[2]));
  const wave6Str = JSON.stringify(idx.filter((n) => wave6Ids.has(n.id)));
  check(!/\u2014/.test(wave6Str), "all 12 Wave 6 entries contain zero em dashes");
}

console.log(`ALL L012 WAVE 6 REGRESSION & DISPLACEMENT TESTS PASSED (${passed}/${passed} assertions).`);
