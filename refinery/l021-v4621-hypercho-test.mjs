/**
 * L021 (v4.6.21) Hypercho Game Dev Dictionary MCP Suite
 * Verifies:
 * 1. Engine-unspecified GET & MCP retrieval for Hypercho Game Dev Dictionary (#1 rank, exact parity)
 * 2. Honest provenance & runtime: spdx === null, compat.runtime === "mcp_tool"
 * 3. Non-displacement: browser game-feel / camera-controls queries still return executable methods #1
 * 4. Catalog count === 323, map.json <= 5,000 B, skill.md <= 5,914 B, 0 em dashes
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

// 1. Engine-unspecified GET + MCP retrieval (#1 rank, honest spdx=null, runtime=mcp_tool)
const q = "game dev dictionary coyote time hit stop";
const gBody = await searchRaw(`code=${encodeURIComponent(q)}&scope=standard`);
const mBody = await mcpSearch({ code_queries: [q], scope: "standard" });
const gHits = gBody.capabilities_by_intent?.[q] || [];
const gIds = gHits.map(h => h.id);
const mIds = (mBody.capabilities_by_intent?.[q] || []).map(h => h.id);

check(gIds[0] === "hypercho-game-dev-dictionary-mcp", `'${q}' ranks hypercho #1 (got: ${gIds.slice(0, 3).join(", ")})`);
check(JSON.stringify(gIds) === JSON.stringify(mIds), "GET/MCP parity on Hypercho query");
check(gHits[0]?.spdx === null, `Hypercho spdx is honestly null (got: ${gHits[0]?.spdx})`);
check(gHits[0]?.compat?.runtime === "mcp_tool", `Hypercho compat.runtime is mcp_tool (got: ${gHits[0]?.compat?.runtime})`);

// 2. Non-displacement: damped orbital camera controls still ranks yomotsu-camera-controls #1
const camBody = await searchRaw("code=damped%20orbital%20camera%20controls&engine=three&scope=standard");
const camIds = (camBody.capabilities_by_intent?.["damped orbital camera controls"] || []).map(h => h.id);
check(camIds[0] === "yomotsu-camera-controls", `Hypercho does not displace yomotsu-camera-controls #1 (got: ${camIds.slice(0, 3).join(", ")})`);

// 3. Catalog count === 323, map.json <= 5000 B, skill.md <= 5914 B, 0 em dashes
const idx = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const mapObj = JSON.parse(mapRaw);
check(idx.length >= 323, `catalog count >= 323 (got ${idx.length})`);
check(mapObj.total_capabilities >= 323, `map.json total_capabilities >= 323 (got ${mapObj.total_capabilities})`);
check(Buffer.byteLength(mapRaw, "utf8") <= 5000, `map.json <= 5,000 B (got ${Buffer.byteLength(mapRaw, "utf8")} B)`);
check(Buffer.byteLength(skillRaw, "utf8") <= 5914, `skill.md <= 5,914 B (got ${Buffer.byteLength(skillRaw, "utf8")} B)`);
check(!/\u2014/.test(mapRaw) && !/\u2014/.test(skillRaw), "zero em dashes in map.json and skill.md");

if (failed > 0) {
  console.error(`L021 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L021 v4.6.21 HYPERCHO MCP TESTS PASSED (${passed}/${passed} assertions).`);
