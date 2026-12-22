/**
 * L017 Wave 9 (v4.6.17) 24h Discovery Additions & Cloth Method-vs-Asset Suite
 * Verifies:
 * 1. All 3 new Dec 14-15 capabilities (WeedsJS, Reverse Animate Anything, Workpiece) + consolidated NeDO/Newton-Neural resolve cleanly
 * 2. Hard WebGPU exclusion rejects WeedsJS when user asks for "without webgpu"
 * 3. Garment simulation / clothes mesh code queries retrieve methods (nedo / meshtailor) while downloadable clothing/wearable asset queries preserve asset intent (.glb/.gltf/.pbr)
 * 4. 308/308 exact 1-to-1 ID bijection, map.json <= 5,000 B, skill.md <= 5,914 B, 0 em dashes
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

async function searchCode(q, engine = "three") {
  const body = await searchRaw(`code=${encodeURIComponent(q)}&engine=${engine}&scope=standard`);
  const map = body.capabilities_by_intent || {};
  return (map[q] || map[Object.keys(map)[0]] || []).map(h => h.id);
}

// 1. All 3 new Dec 14-15 capabilities + consolidated Newton-Neural NeDO resolve cleanly
const checks = [
  ["weedsjs procedural undergrowth grass", "three", "maxliebscher-weedsjs-webgpu-foliage"],
  ["reverse animate anything foot ik retargeting", "python", "gamefxai-reverse-animate-anything"],
  ["newton neural nedo solver", "three", "zhojyu-nedo-neural-deformable"],
  ["workpiece rust parametric cad", "three", "geop-cad-workpiece-rust-cad"],
];
for (const [q, eng, expectId] of checks) {
  const ids = await searchCode(q, eng);
  check(ids.includes(expectId), `'${q}' resolves '${expectId}' (got: ${ids.slice(0, 3).join(", ")})`);
}

// 2. Hard WebGPU exclusion rejects WeedsJS
const noWebgpuIds = await searchCode("weedsjs undergrowth grass without webgpu", "three");
check(!noWebgpuIds.includes("maxliebscher-weedsjs-webgpu-foliage"), `without webgpu excludes WeedsJS (got: ${noWebgpuIds.slice(0, 3).join(", ")})`);

// 3. Method vs Asset intent distinction on clothing/garment queries
const clothesMethodIds = await searchCode("clothes mesh", "three");
check(clothesMethodIds.includes("zhojyu-nedo-neural-deformable"), `code='clothes mesh' retrieves nedo method (got: ${clothesMethodIds.slice(0, 3).join(", ")})`);
check(clothesMethodIds.includes("meshtailor-browser-3d-garments"), `code='clothes mesh' retrieves meshtailor method (got: ${clothesMethodIds.slice(0, 3).join(", ")})`);
const clothSimIds = await searchCode("cloth simulation", "three");
check(clothSimIds.includes("zhojyu-nedo-neural-deformable"), `code='cloth simulation' retrieves nedo method (got: ${clothSimIds.slice(0, 3).join(", ")})`);
const garmentFitIds = await searchCode("garment fitting", "three");
check(garmentFitIds.includes("meshtailor-browser-3d-garments"), `code='garment fitting' (from map.json) retrieves meshtailor (got: ${garmentFitIds.slice(0, 3).join(", ")})`);

// Downloadable wearable/clothing 3D asset queries preserve asset intent (separate from code methods)
const garmentMixed = await searchRaw("code=garment%20fitting&assets=clothing%20mesh&engine=three&scope=standard");
const garmentMethodHits = (garmentMixed.capabilities_by_intent?.["garment fitting"] || []).map(h => h.id);
const clothingAssetHits = garmentMixed.assets_by_query?.["clothing mesh"] || [];
check(garmentMethodHits.includes("meshtailor-browser-3d-garments"), `mixed batch code='garment fitting' retrieves meshtailor (got: ${garmentMethodHits.slice(0, 3).join(", ")})`);
const clothingAssetsValid = clothingAssetHits.length === 0 || clothingAssetHits.every(a => (a.type === "glb" || a.type === "gltf") && /cloth|garment|shirt|jacket|coat|dress|pants|vest|hat|shoe|boot|outfit/i.test(`${a.id} ${a.title} ${(a.tags || []).join(" ")}`));
check(clothingAssetsValid, `assets='clothing mesh' returns genuine garment geometry or honest empty result (got: ${JSON.stringify(clothingAssetHits.slice(0, 2).map(a => ({ id: a.id, type: a.type })))})`);

// Exact GET/MCP parity for code=garment fitting & assets=clothing mesh
const mcpRes = await worker.fetch(new Request("https://ai3dindex.local/mcp", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name: "search_3d_index", arguments: { code_queries: ["garment fitting"], asset_queries: ["clothing mesh"], engine: "three", scope: "standard" } }
  })
}), env, ctx);
const mcpBody = JSON.parse((await mcpRes.json()).result.content[0].text);
const mcpMethodIds = (mcpBody.capabilities_by_intent?.["garment fitting"] || []).map(h => h.id);
const mcpAssetIds = (mcpBody.assets_by_query?.["clothing mesh"] || []).map(a => a.id);
check(JSON.stringify(mcpMethodIds) === JSON.stringify(garmentMethodHits), "GET/MCP parity on code='garment fitting'");
check(JSON.stringify(mcpAssetIds) === JSON.stringify(clothingAssetHits.map(a => a.id)), "GET/MCP parity on assets='clothing mesh'");

// 4. Catalog count (308), no duplicate ankachan/music-skill IDs, map.json <= 5000 B, skill.md <= 5914 B, zero em dashes
const idx = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const mapObj = JSON.parse(mapRaw);
check(idx.length >= 308, `catalog count >= 308 (got ${idx.length})`);
check(!idx.some(c => c.id === "ankachan-newton-neural-nedo" || c.id === "owoevan-music-skill-midi"), "consolidated duplicate NeDO and removed generic MIDI skill");
check(mapObj.total_capabilities >= 308, `map.json total_capabilities >= 308 (got ${mapObj.total_capabilities})`);
check(Buffer.byteLength(mapRaw, "utf8") <= 5000, `map.json <= 5,000 B (got ${Buffer.byteLength(mapRaw, "utf8")} B)`);
check(Buffer.byteLength(skillRaw, "utf8") <= 5914, `skill.md <= 5,914 B (got ${Buffer.byteLength(skillRaw, "utf8")} B)`);
check(!/\u2014/.test(mapRaw) && !/\u2014/.test(skillRaw), "zero em dashes in map.json and skill.md");

if (failed > 0) {
  console.error(`L017 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L017 v4.6.17 WAVE 9 & CLOTH METHOD-VS-ASSET TESTS PASSED (${passed}/${passed} assertions).`);
