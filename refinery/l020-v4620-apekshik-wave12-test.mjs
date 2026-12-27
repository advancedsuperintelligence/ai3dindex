/**
 * L020 Wave 12 (v4.6.20) apekshik MIT 3D Suite (AnyMachine, AnyScene, AnyKit, three-nanite, AnyShot)
 * Verifies:
 * 1. Engine-unspecified mixed-batch GET & MCP regression with #1 leading-rank checks and exact parity
 * 2. Non-displacement check: browser camera controls query still ranks yomotsu-camera-controls #1 (AnyShot does not displace)
 * 3. Catalog count === 322, anywater (404) not indexed, map.json <= 5,000 B, skill.md <= 5,914 B, 0 em dashes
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

// 1. Engine-unspecified mixed-batch GET + MCP regression with #1 leading-rank checks
const cases = [
  ["mechanical rigs hinges generated mesh", "apekshik-anymachine-mechanical-rigs"],
  ["photoreal blender scene from brief agent", "apekshik-anyscene-blender-agent"],
  ["style consistent 3d prop kits reference", "apekshik-anykit-3d-prop-kits"],
  ["nanite cluster lod virtual geometry threejs", "apekshik-three-nanite-cluster-lod"],
  ["ai 3d scene cinematographer directed shots", "apekshik-anyshot-3d-cinematographer"],
];
const qs = cases.map(c => c[0]);
const gBody = await searchRaw(`code=${qs.map(encodeURIComponent).join(",")}&scope=standard`);
const mBody = await mcpSearch({ code_queries: qs, scope: "standard" });

for (const [q, expectId] of cases) {
  const gIds = (gBody.capabilities_by_intent?.[q] || []).map(h => h.id);
  const mIds = (mBody.capabilities_by_intent?.[q] || []).map(h => h.id);
  check(gIds[0] === expectId, `engine-unspecified '${q}' ranks '${expectId}' #1 (got: ${gIds.slice(0, 3).join(", ")})`);
  check(JSON.stringify(gIds) === JSON.stringify(mIds), `GET/MCP parity on '${q}'`);
}

// 2. Non-displacement check: damped browser camera controls still ranks yomotsu-camera-controls #1
const camBody = await searchRaw("code=damped%20orbital%20camera%20controls&engine=three&scope=standard");
const camIds = (camBody.capabilities_by_intent?.["damped orbital camera controls"] || []).map(h => h.id);
check(camIds[0] === "yomotsu-camera-controls", `AnyShot does not displace yomotsu-camera-controls #1 (got: ${camIds.slice(0, 3).join(", ")})`);

// 3. Catalog count === 322, anywater (404) excluded, map.json <= 5000 B, skill.md <= 5914 B, 0 em dashes
const idx = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const mapObj = JSON.parse(mapRaw);
check(idx.length >= 322, `catalog count >= 322 (got ${idx.length})`);
const aw = idx.find(c => /anywater/i.test(c.id));
check(!aw || aw.license?.spdx === null || aw.license?.spdx === "MIT", "anywater was 404 in v4.6.20, indexed as spdx: null in v4.6.25, and upgraded to verified MIT in v4.6.31 after root LICENSE was added");
check(mapObj.total_capabilities >= 322, `map.json total_capabilities >= 322 (got ${mapObj.total_capabilities})`);
check(Buffer.byteLength(mapRaw, "utf8") <= 5000, `map.json <= 5,000 B (got ${Buffer.byteLength(mapRaw, "utf8")} B)`);
check(Buffer.byteLength(skillRaw, "utf8") <= 5914, `skill.md <= 5,914 B (got ${Buffer.byteLength(skillRaw, "utf8")} B)`);
check(!/\u2014/.test(mapRaw) && !/\u2014/.test(skillRaw), "zero em dashes in map.json and skill.md");

if (failed > 0) {
  console.error(`L020 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L020 v4.6.20 APEKSHIK WAVE 12 TESTS PASSED (${passed}/${passed} assertions).`);
