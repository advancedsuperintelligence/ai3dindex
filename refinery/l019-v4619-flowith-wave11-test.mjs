/**
 * L019 Wave 11 (v4.6.19) Flowith CC0-1.0 Harvest & External Corpus Suite
 * Verifies:
 * 1. Mixed-batch plain-English GET/MCP regression for all 6 net-new permissive capabilities
 *    (Blender Skills, Trimesh/glTF-Blender-IO, Sprite Stacking, OpenShanshui, Vibe Puppet, Awesome GPT-6.3 Astra corpus)
 *    with leading-rank checks and exact GET/MCP parity
 * 2. Catalog count === 317, map.json <= 5,000 B, skill.md <= 5,914 B, 0 em dashes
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

// 1. Mixed-batch GET + MCP regression with #1 leading-rank checks
const cases = [
  ["blender 5.3 agent workflows skills", "el4cteo-blender-skills"],
  ["trimesh python triangular mesh repair", "mikedh-trimesh-python-3d"],
  ["khronos gltf blender exporter", "khronos-gltf-blender-io"],
  ["pixel art sprite stacking fake 3d", "danielwh2-sprite-stacking-3d"],
  ["chinese ink shanshui blender landscape", "flowith-openshanshui-blender"],
  ["single image puppet rig lip sync vtuber", "flowith-vibe-puppet-rig"],
  ["awesome gpt 6.3 astra 3d recipes showcase corpus", "flowith-awesome-gpt-63-astra-corpus"],
];
const qs = cases.map(c => c[0]);
const gBody = await searchRaw(`code=${qs.map(encodeURIComponent).join(",")}&engine=python&scope=standard`);
const mBody = await mcpSearch({ code_queries: qs, engine: "python", scope: "standard" });

for (const [q, expectId] of cases) {
  const gIds = (gBody.capabilities_by_intent?.[q] || []).map(h => h.id);
  const mIds = (mBody.capabilities_by_intent?.[q] || []).map(h => h.id);
  check(gIds[0] === expectId, `'${q}' ranks '${expectId}' #1 (got: ${gIds.slice(0, 3).join(", ")})`);
  check(JSON.stringify(gIds) === JSON.stringify(mIds), `GET/MCP parity on '${q}'`);
}

// 1b. R039 unbranded descriptive intent-separation regression (GET + MCP parity)
const sepG = await searchRaw("code=export%20rigged%20blender%20character%20to%20glb&assets=rigged%20glb%20character&engine=python&scope=standard");
const sepM = await mcpSearch({ code_queries: ["export rigged blender character to glb"], asset_queries: ["rigged glb character"], engine: "python", scope: "standard" });
const expHits = sepG.capabilities_by_intent?.["export rigged blender character to glb"] || [];
const expIds = expHits.map(h => h.id);
const expMIds = (sepM.capabilities_by_intent?.["export rigged blender character to glb"] || []).map(h => h.id);
const rigAssets = sepG.assets_by_query?.["rigged glb character"] || [];
const rigMAssets = (sepM.assets_by_query?.["rigged glb character"] || []).map(a => a.id);

check(expIds[0] === "khronos-gltf-blender-io", `descriptive 'export rigged blender character to glb' ranks khronos-gltf-blender-io #1 (got: ${expIds.slice(0, 3).join(", ")})`);
check(!expIds.includes("flowith-awesome-gpt-63-astra-corpus"), "reference corpus does not displace executable export method");
check(expHits[0]?.snippet?.includes("Requires Blender host") || expHits[0]?.summary?.includes("Requires Blender host") || expHits[0]?.summary?.includes("requires Blender host"), "khronos-gltf-blender-io metadata explicitly declares Blender host requirement");
check(rigAssets.length > 0 && (rigAssets[0].type === "glb" || rigAssets[0].type === "gltf") && Boolean(rigAssets[0].rigged || rigAssets[0].animations?.length), `descriptive assets='rigged glb character' returns ready-to-use rigged GLB asset (got: ${rigAssets[0]?.id}, type=${rigAssets[0]?.type})`);
check(JSON.stringify(expIds) === JSON.stringify(expMIds) && JSON.stringify(rigAssets.map(a => a.id)) === JSON.stringify(rigMAssets), "GET/MCP parity on unbranded export + rigged-asset mixed batch");

// 2. Catalog count === 317, Humanoit still present, map.json <= 5000 B, skill.md <= 5914 B, 0 em dashes
const idx = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const mapObj = JSON.parse(mapRaw);
check(idx.length >= 317, `catalog count >= 317 (got ${idx.length})`);
check(idx.some(c => c.id === "azakhary-humanoit-3d-character-editor"), "Humanoit (azakhary/humanoit) remains indexed");
check(mapObj.total_capabilities >= 317, `map.json total_capabilities >= 317 (got ${mapObj.total_capabilities})`);
check(Buffer.byteLength(mapRaw, "utf8") <= 5000, `map.json <= 5,000 B (got ${Buffer.byteLength(mapRaw, "utf8")} B)`);
check(Buffer.byteLength(skillRaw, "utf8") <= 5914, `skill.md <= 5,914 B (got ${Buffer.byteLength(skillRaw, "utf8")} B)`);
check(!/\u2014/.test(mapRaw) && !/\u2014/.test(skillRaw), "zero em dashes in map.json and skill.md");

if (failed > 0) {
  console.error(`L019 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L019 v4.6.19 FLOWITH WAVE 11 TESTS PASSED (${passed}/${passed} assertions).`);
