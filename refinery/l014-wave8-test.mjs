/**
 * L014 Wave 8 (v4.6.12) Regression, Hard-Exclusion, skill.md & Ranking-Displacement Suite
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

// 1. Positive retrieval for all 16 Wave 8 net-new additions
const wave8Expect = [
  ["dreamtechai direct3d-v3 latent free 3d diffusion", "python", "direct3d-v3-latent-free-3d", "url_alive"],
  ["seed3d puppeteer rig and animate 3d", "python", "seed3d-puppeteer-auto-rig-animate", "url_alive"],
  ["seed3d magicarticulate articulation ready 3d", "python", "seed3d-magicarticulate-3d", "url_alive"],
  ["jasongzy make-it-animatable auto rigging character", "python", "make-it-animatable-3d-rigging", "url_alive"],
  ["stepfun-ai step1x-3d controllable textured 3d", "python", "step1x-3d-textured-assets", "url_alive"],
  ["zjp-shadow charactergen single image 3d character", "python", "charactergen-single-image-3d", "url_alive"],
  ["samg-coder solstice nanite lumen browser webgpu", "webgpu", "solstice-browser-nanite-lumen", "url_alive"],
  ["wrong-nebula bonedry rust wasm rigging kinematics", "three", "bonedry-rust-wasm-rigging", "url_alive"],
  ["teamhypersomnia rectpack2d 2d texture atlas packing", "three", "rectpack2d-texture-atlas-packer", "url_alive"],
  ["vleue polyanya any angle polygonal navmesh", "three", "polyanya-any-angle-navmesh", "url_alive"],
  ["boristhebrave debroglie wave function collapse", "three", "debroglie-wfc-constraint-gen", "url_alive"],
  ["crashkonijn goap multithreaded goal oriented action planning", "three", "goap-multithreaded-ai-planner", "url_alive"],
  ["gmshaders radiance cascades global illumination", "webgpu", "radiance-cascades-gi-reference", "url_alive"],
  ["seblague hydraulic erosion droplet terrain", "three", "seblague-hydraulic-erosion-ref", "url_alive"],
  ["meshtailor browser 3d garment fitting", "three", "meshtailor-browser-3d-garments", "url_alive"],
  ["meshshears paint 3d model to cut pieces browser", "three", "meshshears-browser-3d-slicer", "url_alive"],
];

for (const [q, eng, expectedId, expectedVer] of wave8Expect) {
  const j = await getJson(`/api/search?code=${encodeURIComponent(q)}&engine=${eng}&scope=standard`);
  const hits = j.capabilities_by_intent[q] || [];
  check(hits[0]?.id === expectedId, `Wave8 positive '${q}' top-1 is ${expectedId} (got ${hits[0]?.id})`);
  check(hits[0]?.verification === expectedVer, `Wave8 '${expectedId}' verification is ${expectedVer} (got ${hits[0]?.verification})`);
}

// 2. Ranking-displacement regressions + hard exclusions (Solstice without webgpu/wasm)
const noDisplace = [
  ["workboat buoyancy", "three", "blueprint-archimedes-buoyancy-triplanar"],
  ["serverless webrtc peer to peer multiplayer", "three", "trystero-serverless-webrtc-p2p-3d"],
  ["first person indoor crouch jump stairs capsule collision without physics wasm", "three", "three-mesh-bvh"],
  ["vast unirig ai auto rigging skeleton", "python", "vast-unirig-auto-skeleton-rigging"],
  ["zeux niagara vulkan meshlet culling", "webgpu", "zeux-niagara-vulkan-meshlets"],
];
for (const [q, eng, expectedId] of noDisplace) {
  const j = await getJson(`/api/search?code=${encodeURIComponent(q)}&engine=${eng}&scope=standard`);
  const top1 = (j.capabilities_by_intent[q] || [])[0]?.id;
  check(top1 === expectedId, `No ranking displacement on '${q}': expected ${expectedId}, got ${top1}`);
}

{
  const solG = await getJson("/api/search?code=solstice%20nanite%20lumen%20without%20webgpu&engine=three&scope=standard");
  const solM = await postMcp("search_3d_index", { code_queries: ["solstice nanite lumen without webgpu"], engine: "three", scope: "standard" });
  check(!Object.values(solG.capabilities_by_intent || {}).flat().some((h) => h.id === "solstice-browser-nanite-lumen" || h.compat?.renderer === "webgpu"), "GET 'solstice without webgpu' excludes webgpu nodes");
  check(!Object.values(solM.capabilities_by_intent || {}).flat().some((h) => h.id === "solstice-browser-nanite-lumen" || h.compat?.renderer === "webgpu"), "MCP 'solstice without webgpu' excludes webgpu nodes");

  // Refreshed skill.md invariants: compact <= 5914 B, 0 em dashes, surfaces key Wave 1-8 families
  const skillText = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
  const skillBytes = Buffer.byteLength(skillText, "utf8");
  check(skillBytes <= 5914, `refreshed skill.md remains <= 5914 B (got ${skillBytes} B)`);
  check(!/\u2014/.test(skillText), "refreshed skill.md contains zero em dashes");
  for (const token of ["PixiJS", "FastNoiseLite", "Howler.js", "Direct3D-V3", "Spector.js", "UniRig", "Solstice"]) {
    check(skillText.includes(token), `refreshed skill.md surfaces '${token}' in Domain hints`);
  }

  const idx = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
  check(idx.length >= 305, `catalog count is >= 305 (289 + 16 net-new Wave 8; got ${idx.length})`);
  const wave8Ids = new Set(wave8Expect.map((x) => x[2]));
  const wave8Str = JSON.stringify(idx.filter((n) => wave8Ids.has(n.id)));
  check(!/\u2014/.test(wave8Str), "all 16 Wave 8 entries contain zero em dashes");
}

console.log(`ALL L014 WAVE 8 & SKILL.MD REGRESSION TESTS PASSED (${passed}/${passed} assertions).`);
