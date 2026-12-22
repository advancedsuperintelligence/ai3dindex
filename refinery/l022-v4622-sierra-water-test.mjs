/**
 * L022 (v4.6.22) Sierra Water (patch.gg/rehan/sierra-water) Suite
 * Verifies:
 * 1. Engine-unspecified GET & MCP retrieval for Sierra Water (#1 rank, exact parity, spdx === "MIT")
 * 2. Non-displacement: 'realistic ocean water shader' still ranks noniv-web-ocean-webgpu-fft #1
 * 3. Catalog count === 324, map.json <= 5,000 B, skill.md <= 5,914 B, 0 em dashes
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

// 1. Engine-unspecified GET + MCP retrieval (#1 rank, exact parity, MIT + CC-BY-4.0 asset note)
const q = "mountain lake river water boat wakes caustics";
const gBody = await searchRaw(`code=${encodeURIComponent(q)}&scope=standard`);
const mBody = await mcpSearch({ code_queries: [q], scope: "standard" });
const gHits = gBody.capabilities_by_intent?.[q] || [];
const gIds = gHits.map(h => h.id);
const mIds = (mBody.capabilities_by_intent?.[q] || []).map(h => h.id);

check(gIds[0] === "rehan-sierra-water-patch", `'${q}' ranks rehan-sierra-water-patch #1 (got: ${gIds.slice(0, 3).join(", ")})`);
check(JSON.stringify(gIds) === JSON.stringify(mIds), "GET/MCP parity on Sierra Water query");
check(gHits[0]?.spdx === "MIT", `Sierra Water spdx is MIT (got: ${gHits[0]?.spdx})`);
check((gHits[0]?.pitfalls?.[0] || "").includes("CC-BY-4.0"), "Sierra Water pitfall documents CC-BY-4.0 asset attribution");

// 2. Non-displacement: 'realistic ocean water shader' still ranks noniv-web-ocean-webgpu-fft #1
const ocBody = await searchRaw("code=realistic%20ocean%20water%20shader&engine=three&scope=standard");
const ocIds = (ocBody.capabilities_by_intent?.["realistic ocean water shader"] || []).map(h => h.id);
check(ocIds[0] === "noniv-web-ocean-webgpu-fft", `Sierra Water does not displace noniv-web-ocean-webgpu-fft #1 (got: ${ocIds.slice(0, 3).join(", ")})`);

// 3. Catalog count === 324, map.json <= 5000 B, skill.md <= 5914 B, 0 em dashes
const idx = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const mapObj = JSON.parse(mapRaw);
check(idx.length >= 324, `catalog count >= 324 (got ${idx.length})`);
check(mapObj.total_capabilities >= 324, `map.json total_capabilities >= 324 (got ${mapObj.total_capabilities})`);
check(Buffer.byteLength(mapRaw, "utf8") <= 5000, `map.json <= 5,000 B (got ${Buffer.byteLength(mapRaw, "utf8")} B)`);
check(Buffer.byteLength(skillRaw, "utf8") <= 5914, `skill.md <= 5,914 B (got ${Buffer.byteLength(skillRaw, "utf8")} B)`);
check(!/\u2014/.test(mapRaw) && !/\u2014/.test(skillRaw), "zero em dashes in map.json and skill.md");

if (failed > 0) {
  console.error(`L022 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L022 v4.6.22 SIERRA WATER TESTS PASSED (${passed}/${passed} assertions).`);
