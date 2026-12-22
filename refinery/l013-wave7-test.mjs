/**
 * L013 Wave 7 (v4.6.11) Regression & Ranking-Displacement Suite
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

// 1. Positive retrieval for all 12 Wave 7 net-new additions
const wave7Expect = [
  ["yarnspinner branching dialogue compiler", "three", "yarnspinner-dialogue-compiler", "url_alive"],
  ["zeux niagara vulkan meshlet culling", "webgpu", "zeux-niagara-vulkan-meshlets", "url_alive"],
  ["snape rvo2 orca reciprocal collision avoidance", "three", "rvo2-orca-crowd-avoidance", "url_alive"],
  ["orangeduck learned motion matching inertialization", "three", "orangeduck-motion-matching", "url_alive"],
  ["sebbbi offsetallocator o1 gpu buffer suballocator", "webgpu", "sebbbi-offset-allocator", "url_alive"],
  ["friduric voxel cone tracing vxgi glsl", "webgpu", "voxel-cone-tracing-gi-ref", "url_alive"],
  ["therealmjp shadows csm pcss vsm evsm msm", "three", "mjp-realtime-shadows-ref", "url_alive"],
  ["libtcod roguelike field of view bsp dungeon", "three", "libtcod-roguelike-algorithms", "url_alive"],
  ["huanngzh mv-adapter multiview consistent 3d texture", "python", "mv-adapter-multiview-texture-gen", "url_alive"],
  ["wave-harmonic crest unity fft ocean clipmap", "three", "crest-unity-fft-ocean-water", "url_alive"],
  ["ramokz phantom-camera godot 4 cinemachine", "three", "phantom-camera-godot-cinemachine", "url_alive"],
  ["mirrornetworking mirror unity multiplayer syncvar", "three", "mirror-unity-multiplayer-netcode", "url_alive"],
];

for (const [q, eng, expectedId, expectedVer] of wave7Expect) {
  const j = await getJson(`/api/search?code=${encodeURIComponent(q)}&engine=${eng}&scope=standard`);
  const hits = j.capabilities_by_intent[q] || [];
  check(hits[0]?.id === expectedId, `Wave7 positive '${q}' top-1 is ${expectedId} (got ${hits[0]?.id})`);
  check(hits[0]?.verification === expectedVer, `Wave7 '${expectedId}' verification is ${expectedVer} (got ${hits[0]?.verification})`);
}

// 2. Ranking-displacement & negative checks (core + Waves 1-6 MUST NOT be displaced)
const noDisplace = [
  ["workboat buoyancy", "three", "blueprint-archimedes-buoyancy-triplanar"],
  ["3 cascade fft ocean", "webgpu", "directed-ocean-fft-webgpu"],
  ["yomotsu camera-controls dolly to cursor", "three", "yomotsu-camera-controls"],
  ["serverless webrtc peer to peer multiplayer", "three", "trystero-serverless-webrtc-p2p-3d"],
  ["inkle ink branching dialogue narrative scripting", "three", "inkle-ink-narrative-scripting"],
];
for (const [q, eng, expectedId] of noDisplace) {
  const j = await getJson(`/api/search?code=${encodeURIComponent(q)}&engine=${eng}&scope=standard`);
  const top1 = (j.capabilities_by_intent[q] || [])[0]?.id;
  check(top1 === expectedId, `No ranking displacement on '${q}': expected ${expectedId}, got ${top1}`);
}

// 3. OS camera negative check + GET/MCP parity + skill/count/em-dash invariants
{
  const osCam = await getJson("/api/search?code=raw%20camera%20frames%20os%20enterprise%20entitlements&engine=three&scope=standard");
  check(!Object.values(osCam.capabilities_by_intent || {}).flat().some((h) => h.id === "phantom-camera-godot-cinemachine"), "OS camera entitlements does NOT leak phantom-camera-godot-cinemachine");

  const g = await getJson("/api/search?code=zeux%20niagara%20vulkan%20meshlet&engine=webgpu&scope=minimal");
  const m = await postMcp("search_3d_index", { code_queries: ["zeux niagara vulkan meshlet"], engine: "webgpu", scope: "minimal" });
  check(g.capabilities_by_intent["zeux niagara vulkan meshlet"]?.[0]?.id === m.capabilities_by_intent["zeux niagara vulkan meshlet"]?.[0]?.id, "GET/MCP top-1 parity on zeux-niagara-vulkan-meshlets");

  const skillBytes = fs.statSync(path.join(PUBLIC_DIR, "skill.md")).size;
  check(skillBytes <= 5914, `skill.md remains compact (${skillBytes} <= 5914 B)`);
  const idx = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
  check(idx.length >= 289, `catalog count is >= 289 (277 + 12 net-new Wave 7; got ${idx.length})`);
  const wave7Ids = new Set(wave7Expect.map((x) => x[2]));
  const wave7Str = JSON.stringify(idx.filter((n) => wave7Ids.has(n.id)));
  check(!/\u2014/.test(wave7Str), "all 12 Wave 7 entries contain zero em dashes");
}

console.log(`ALL L013 WAVE 7 REGRESSION & DISPLACEMENT TESTS PASSED (${passed}/${passed} assertions).`);
