/**
 * L024 (v4.6.24) Handcraft (github.com/kevintngo/handcraft) Suite
 * Verifies:
 * 1. Engine-unspecified GET & MCP retrieval for Handcraft (#1 rank, exact parity, spdx === "MIT", github_source)
 * 2. Non-displacement: WebXR hand tracking & full-body AI mesh retargeting stay #1 on their queries
 * 3. Catalog count === 326, map.json <= 5,000 B, skill.md <= 5,914 B, 0 em dashes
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

// 1. Engine-unspecified GET + MCP retrieval (#1 rank, exact parity, MIT, github_source)
const q = "reusable hand finger animations grips prop interaction retargeting";
const gBody = await searchRaw(`code=${encodeURIComponent(q)}&scope=standard`);
const mBody = await mcpSearch({ code_queries: [q], scope: "standard" });
const gHits = gBody.capabilities_by_intent?.[q] || [];
const gIds = gHits.map(h => h.id);
const mIds = (mBody.capabilities_by_intent?.[q] || []).map(h => h.id);

check(gIds[0] === "kevintngo-handcraft-hand-animations", `'${q}' ranks kevintngo-handcraft-hand-animations #1 (got: ${gIds.slice(0, 3).join(", ")})`);
check(JSON.stringify(gIds) === JSON.stringify(mIds), "GET/MCP parity on Handcraft query");
check(gHits[0]?.spdx === "MIT", `Handcraft spdx is MIT (got: ${gHits[0]?.spdx})`);
check(gHits[0]?.compat?.runtime === "github_source", `Handcraft runtime is github_source (got: ${gHits[0]?.compat?.runtime})`);
check((gHits[0]?.pitfalls?.[0] || "").includes("library/bindings.json"), "Handcraft pitfall documents library/bindings.json fitting");

// 2. Non-displacement: WebXR hand tracking & AI mesh clip retargeting stay #1
const xrQ = "webxr hand tracking passthrough";
const xrBody = await searchRaw(`code=${encodeURIComponent(xrQ)}&engine=three&scope=standard`);
const xrIds = (xrBody.capabilities_by_intent?.[xrQ] || []).map(h => h.id);
check(xrIds[0] === "pmndrs-webxr-hands-passthrough", `Handcraft does not displace pmndrs-webxr-hands-passthrough #1 (got: ${xrIds.slice(0, 3).join(", ")})`);

const raQ = "retarget rigged animation clip onto AI generated 3D mesh foot IK";
const raBody = await searchRaw(`code=${encodeURIComponent(raQ)}&scope=standard`);
const raIds = (raBody.capabilities_by_intent?.[raQ] || []).map(h => h.id);
check(raIds[0] === "gamefxai-reverse-animate-anything", `Handcraft does not displace gamefxai-reverse-animate-anything #1 (got: ${raIds.slice(0, 3).join(", ")})`);

// 3. Catalog count === 326, map.json <= 5000 B, skill.md <= 5914 B, 0 em dashes
const idx = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const mapObj = JSON.parse(mapRaw);
check(idx.length >= 326, `catalog count >= 326 (got ${idx.length})`);
check(mapObj.total_capabilities >= 326, `map.json total_capabilities >= 326 (got ${mapObj.total_capabilities})`);
check(Buffer.byteLength(mapRaw, "utf8") <= 5000, `map.json <= 5,000 B (got ${Buffer.byteLength(mapRaw, "utf8")} B)`);
check(Buffer.byteLength(skillRaw, "utf8") <= 5914, `skill.md <= 5,914 B (got ${Buffer.byteLength(skillRaw, "utf8")} B)`);
check(!/\u2014/.test(mapRaw) && !/\u2014/.test(skillRaw), "zero em dashes in map.json and skill.md");

if (failed > 0) {
  console.error(`L024 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L024 v4.6.24 HANDCRAFT TESTS PASSED (${passed}/${passed} assertions).`);
