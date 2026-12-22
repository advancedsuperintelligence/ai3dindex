/**
 * L008 Wave 2 (v4.6.6) Regression, Hard-Exclusion & Ranking-Displacement Suite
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

// 1. Positive retrieval for all 12 Wave 2 net-new additions
const wave2Expect = [
  ["lil-gui floating debug control panel", "three", "lil-gui-debug-controls", "code_tested"],
  ["littlejs zero dependency html5 game engine", "three", "littlejs-2d-3d-html5-engine", "code_tested"],
  ["pixijs v8 webgpu 2d hud minimap", "webgpu", "pixijs-v8-webgpu-2d-hud", "code_tested"],
  ["cloud-lab webgl2 volumetric clouds", "three", "cloud-lab-volumetric-clouds", "url_alive"],
  ["matsuoka webgpu ocean 3d fluid simulation", "webgpu", "matsuoka-webgpu-ocean-fluid", "url_alive"],
  ["frostbitten hair webgpu strands oit", "webgpu", "frostbitten-hair-webgpu-strands", "url_alive"],
  ["redblobgames mapgen4 procedural wilderness rivers", "three", "redblob-mapgen4-procedural-terrain", "url_alive"],
  ["vast unirig ai auto rigging skeleton", "python", "vast-unirig-auto-skeleton-rigging", "url_alive"],
  ["brush webgpu gaussian splat trainer", "webgpu", "brush-webgpu-3dgs-trainer", "url_alive"],
  ["newton-physics nvidia warp gpu physics", "python", "newton-gpu-warp-physics", "url_alive"],
  ["nv-tlabs 3dgrut ray tracing gaussian splats", "python", "nvidia-3dgrut-raytraced-splats", "url_alive"],
  ["msdfgen multi-channel signed distance field font atlas", "three", "msdfgen-crisp-sdf-fonts", "url_alive"],
];

for (const [q, eng, expectedId, expectedVer] of wave2Expect) {
  const j = await getJson(`/api/search?code=${encodeURIComponent(q)}&engine=${eng}&scope=standard`);
  const hits = j.capabilities_by_intent[q] || [];
  check(hits[0]?.id === expectedId, `Wave2 positive '${q}' top-1 is ${expectedId} (got ${hits[0]?.id})`);
  check(hits[0]?.verification === expectedVer, `Wave2 '${expectedId}' verification is ${expectedVer} (got ${hits[0]?.verification})`);
}

// 2. Ranking-displacement regressions (core + Wave 1 entries MUST NOT be displaced by Wave 2)
const noDisplace = [
  ["workboat buoyancy", "three", "blueprint-archimedes-buoyancy-triplanar"],
  ["procedural metallic collision and motor sound synthesis", "three", "zzfx-micro-procedural-sfx"],
  ["serverless webrtc peer to peer multiplayer", "three", "trystero-serverless-webrtc-p2p-3d"],
  ["first person indoor crouch jump stairs capsule collision without physics wasm", "three", "three-mesh-bvh"],
  ["playcanvas", "three", "playcanvas-v2-webgpu-splat-engine"],
  ["3 cascade fft ocean", "webgpu", "directed-ocean-fft-webgpu"],
];
for (const [q, eng, expectedId] of noDisplace) {
  const j = await getJson(`/api/search?code=${encodeURIComponent(q)}&engine=${eng}&scope=standard`);
  const top1 = (j.capabilities_by_intent[q] || [])[0]?.id;
  check(top1 === expectedId, `No ranking displacement on '${q}': expected ${expectedId}, got ${top1}`);
}

// 3. Hard-exclusion & GET/MCP parity checks
{
  const noWgpu = await getJson("/api/search?code=frostbitten%20hair%20webgpu%20strands%20without%20webgpu&engine=three&scope=standard");
  const noWgpuHits = Object.values(noWgpu.capabilities_by_intent || {}).flat();
  check(!noWgpuHits.some((h) => h.id === "frostbitten-hair-webgpu-strands" || h.compat?.renderer === "webgpu"), "'frostbitten hair without webgpu' excludes webgpu-only nodes");

  const noWgpuM = await postMcp("search_3d_index", { code_queries: ["matsuoka webgpu ocean without webgpu"], engine: "three", scope: "standard" });
  const noWgpuMHits = Object.values(noWgpuM.capabilities_by_intent || {}).flat();
  check(!noWgpuMHits.some((h) => h.id === "matsuoka-webgpu-ocean-fluid" || h.compat?.renderer === "webgpu"), "MCP 'matsuoka webgpu ocean without webgpu' excludes webgpu-only nodes");

  const guiG = await getJson("/api/search?code=lil-gui%20floating%20debug%20control%20panel&engine=three&scope=minimal");
  const guiM = await postMcp("search_3d_index", { code_queries: ["lil-gui floating debug control panel"], engine: "three", scope: "minimal" });
  check(guiG.capabilities_by_intent["lil-gui floating debug control panel"]?.[0]?.id === guiM.capabilities_by_intent["lil-gui floating debug control panel"]?.[0]?.id, "GET/MCP top-1 parity on lil-gui-debug-controls");
}

// 4. skill.md ceiling, catalog count (229), and zero em dashes
{
  const skillBytes = fs.statSync(path.join(PUBLIC_DIR, "skill.md")).size;
  check(skillBytes <= 5914, `skill.md remains compact (${skillBytes} <= 5914 B)`);
  const idx = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
  check(idx.length >= 229, `catalog count is >= 229 (217 + 12 net-new Wave 2; got ${idx.length})`);
  const wave2Ids = new Set(wave2Expect.map((x) => x[2]));
  const wave2Str = JSON.stringify(idx.filter((n) => wave2Ids.has(n.id)));
  check(!/\u2014/.test(wave2Str), "all 12 Wave 2 entries contain zero em dashes");
}

console.log(`ALL L008 WAVE 2 REGRESSION & DISPLACEMENT TESTS PASSED (${passed}/${passed} assertions).`);
