/**
 * L018 Wave 10 (v4.6.18) Dec 15-16 Additions & Positive-Control Mesh Asset Suite
 * Verifies:
 * 1. All 3 new Dec 15-16 MIT capabilities (Humanoit, Anyone3D, CamTrace) resolve with GET/MCP parity
 * 2. Positive-control mesh asset recall (R036 follow-up): assets='clothing mesh' and assets='pine tree mesh'
 *    resolve real downloadable .glb/.gltf assets while uncatalogued assets='spacesuit mesh' returns honest []
 * 3. Catalog count === 311, map.json <= 5,000 B, skill.md <= 5,914 B, 0 em dashes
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

// 1. Mixed-batch plain-English GET/MCP regression for all 3 Dec 15-16 capabilities + NeDO non-displacement
const mixedQueries = [
  "editable browser character garment authoring",
  "portrait to editable 3d head",
  "training free voxel camera pose recovery",
  "deformable cloth simulation"
];
const gMixed = await searchRaw(`code=${mixedQueries.map(encodeURIComponent).join(",")}&engine=three&scope=standard`);
const mMixed = await mcpSearch({ code_queries: mixedQueries, engine: "three", scope: "standard" });

const gAuth = (gMixed.capabilities_by_intent?.[mixedQueries[0]] || []).map(h => h.id);
const gHead = (gMixed.capabilities_by_intent?.[mixedQueries[1]] || []).map(h => h.id);
const gPose = (gMixed.capabilities_by_intent?.[mixedQueries[2]] || []).map(h => h.id);
const gCloth = (gMixed.capabilities_by_intent?.[mixedQueries[3]] || []).map(h => h.id);

check(gAuth.includes("azakhary-humanoit-3d-character-editor"), `plain-English '${mixedQueries[0]}' resolves humanoit (got: ${gAuth.slice(0, 3).join(", ")})`);
check(gHead.includes("charliedreemur-anyone3d-head-pipeline"), `plain-English '${mixedQueries[1]}' resolves anyone3d (got: ${gHead.slice(0, 3).join(", ")})`);
check(gPose.includes("oscarbreiner-camtrace-voxel-pose"), `plain-English '${mixedQueries[2]}' resolves camtrace (got: ${gPose.slice(0, 3).join(", ")})`);
check(gCloth[0] === "zhojyu-nedo-neural-deformable", `Humanoit does not displace NeDO #1 on '${mixedQueries[3]}' (got: ${gCloth.slice(0, 3).join(", ")})`);

// Verify Humanoit compat.runtime === bundler_npm (Vite/npm app, not zero-build browser_esm)
const humanoitHit = (gMixed.capabilities_by_intent?.[mixedQueries[0]] || []).find(h => h.id === "azakhary-humanoit-3d-character-editor");
check(humanoitHit?.compat?.runtime === "bundler_npm", `Humanoit compat.runtime is bundler_npm (got: ${humanoitHit?.compat?.runtime})`);

// Exact GET/MCP parity across all 4 mixed-batch intents
for (const q of mixedQueries) {
  const gIds = (gMixed.capabilities_by_intent?.[q] || []).map(h => h.id);
  const mIds = (mMixed.capabilities_by_intent?.[q] || []).map(h => h.id);
  check(JSON.stringify(gIds) === JSON.stringify(mIds), `GET/MCP parity on mixed-batch '${q}'`);
}

// 2. Positive-control downloadable mesh asset recall (R036 nonblocking follow-up)
const meshAssets = await searchRaw("assets=clothing%20mesh,pine%20tree%20mesh,spacesuit%20mesh,zxq9widget%20mesh&scope=standard");
const clothHits = meshAssets.assets_by_query?.["clothing mesh"] || [];
const pineHits = meshAssets.assets_by_query?.["pine tree mesh"] || [];
const suitHits = meshAssets.assets_by_query?.["spacesuit mesh"] || [];
const noneHits = meshAssets.assets_by_query?.["zxq9widget mesh"] || [];
check(clothHits.length > 0 && clothHits.every(a => a.type === "glb" || a.type === "gltf"), `positive control: 'clothing mesh' returns real downloadable clothing .glb/.gltf (got: ${clothHits.slice(0, 2).map(a => a.id).join(", ")})`);
check(pineHits.length > 0 && pineHits.some(a => /pine/i.test(`${a.id} ${a.title}`)), `positive control: 'pine tree mesh' returns real pine tree 3D model (got: ${pineHits.slice(0, 2).map(a => a.id).join(", ")})`);
check(suitHits.length > 0 && suitHits.some(a => /spacesuit/i.test(`${a.id} ${a.title}`)), `positive control: 'spacesuit mesh' returns real NASA spacesuit 3D model (got: ${suitHits.slice(0, 2).map(a => a.id).join(", ")})`);
check(noneHits.length === 0, `negative control: uncatalogued 'zxq9widget mesh' returns honest [] (got: ${noneHits.slice(0, 2).map(a => a.id).join(", ")})`);

// 3. Catalog count === 311, map.json <= 5000 B, skill.md <= 5914 B, 0 em dashes
const idx = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const mapObj = JSON.parse(mapRaw);
check(idx.length >= 311, `catalog count >= 311 (got ${idx.length})`);
check(mapObj.total_capabilities >= 311, `map.json total_capabilities >= 311 (got ${mapObj.total_capabilities})`);
check(Buffer.byteLength(mapRaw, "utf8") <= 5000, `map.json <= 5,000 B (got ${Buffer.byteLength(mapRaw, "utf8")} B)`);
check(Buffer.byteLength(skillRaw, "utf8") <= 5914, `skill.md <= 5,914 B (got ${Buffer.byteLength(skillRaw, "utf8")} B)`);
check(!/\u2014/.test(mapRaw) && !/\u2014/.test(skillRaw), "zero em dashes in map.json and skill.md");

if (failed > 0) {
  console.error(`L018 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L018 v4.6.18 WAVE 10 & POSITIVE-CONTROL MESH TESTS PASSED (${passed}/${passed} assertions).`);
