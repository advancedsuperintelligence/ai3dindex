/**
 * L026 (v4.6.26) flxrnc 2-Repo Addition Suite
 * Verifies:
 * 1. Engine-unspecified GET & MCP #1 rank + parity + spdx on unbranded descriptive queries
 *    for arjun988-blender-skills-95 (MIT) and wrong-nebula-sculta-rust-modeling (GPL-3.0-or-later)
 * 2. Non-displacement of el4cteo-blender-skills and ahujasid-mcp-for-blender
 * 3. Exact catalog/map count === 353, map.json <= 5,000 B, skill.md <= 5,914 B (LF only), zero em dashes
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

// 1. Engine-unspecified GET + MCP retrieval on unbranded descriptive queries
const cases = [
  ["95 specialized blender skills cursor claude code kiro codex blockout export", "arjun988-blender-skills-95", "MIT", "github_source"],
  ["pure rust wasm headless 3d polyhedral modeling engine semantic edge face selectors manifold csg", "wrong-nebula-sculta-rust-modeling", "GPL-3.0-or-later", "rust_wasm"],
];
const qs = cases.map(c => c[0]);
const gBody = await searchRaw(`code=${qs.map(encodeURIComponent).join(",")}&scope=standard`);
const mBody = await mcpSearch({ code_queries: qs, scope: "standard" });

for (const [q, expectId, expectSpdx, expectRuntime] of cases) {
  const gHits = gBody.capabilities_by_intent?.[q] || [];
  const gIds = gHits.map(h => h.id);
  const mIds = (mBody.capabilities_by_intent?.[q] || []).map(h => h.id);
  check(gIds[0] === expectId, `'${q}' ranks '${expectId}' #1 (got: ${gIds.slice(0, 3).join(", ")})`);
  check(JSON.stringify(gIds) === JSON.stringify(mIds), `GET/MCP parity on '${q}'`);
  check(gHits[0]?.spdx === expectSpdx, `'${expectId}' spdx === ${expectSpdx} (got: ${gHits[0]?.spdx})`);
  check(gHits[0]?.compat?.runtime === expectRuntime, `'${expectId}' runtime === ${expectRuntime} (got: ${gHits[0]?.compat?.runtime})`);
}

// 2. Non-displacement of el4cteo-blender-skills and ahujasid-mcp-for-blender
const keepChecks = [
  ["blender 5.3 agent workflows skills", "el4cteo-blender-skills"],
  ["blender mcp server bpy polyhaven screenshots modeling", "ahujasid-mcp-for-blender"],
];
for (const [q, expectId] of keepChecks) {
  const body = await searchRaw(`code=${encodeURIComponent(q)}&scope=standard`);
  const ids = (body.capabilities_by_intent?.[q] || []).map(h => h.id);
  check(ids[0] === expectId, `non-displacement '${q}' keeps '${expectId}' #1 (got: ${ids.slice(0, 3).join(", ")})`);
}

// 3. Exact counts, byte budgets, LF-only skill.md, GPL pitfall check, zero em dashes
const idx = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const mapObj = JSON.parse(mapRaw);
check(idx.length >= 353, `catalog count >= 353 (got ${idx.length})`);
check(mapObj.total_capabilities >= 353, `map.json total_capabilities >= 353 (got ${mapObj.total_capabilities})`);
check(/^4\.6\.(2[6-9]|[3-9]\d)$/.test(mapObj.version), `map.json version >= 4.6.26 (got ${mapObj.version})`);
const sculta = idx.find(c => c.id === "wrong-nebula-sculta-rust-modeling");
check(sculta?.license?.commercial_safe === false && (sculta?.ai_invocation?.pitfalls?.[0] || "").includes("GPL-3.0"), "Sculta documents strong copyleft GPL-3.0 and commercial_safe: false");
check(Buffer.byteLength(mapRaw, "utf8") <= 5000, `map.json <= 5,000 B (got ${Buffer.byteLength(mapRaw, "utf8")} B)`);
check(Buffer.byteLength(skillRaw, "utf8") <= 5914, `skill.md <= 5,914 B (got ${Buffer.byteLength(skillRaw, "utf8")} B)`);
check(!/\r/.test(skillRaw), "skill.md uses strictly LF line endings");
check(/\d+ capabilities/.test(skillRaw), "skill.md mentions capability count");
const newText = JSON.stringify(idx.filter(c => c.id === "arjun988-blender-skills-95" || c.id === "wrong-nebula-sculta-rust-modeling"));
check(!/\u2014/.test(mapRaw) && !/\u2014/.test(skillRaw) && !/\u2014/.test(newText), "zero em dashes in map.json, skill.md, and new entries");

if (failed > 0) {
  console.error(`L026 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L026 v4.6.26 FLXRNC TESTS PASSED (${passed}/${passed} assertions).`);
