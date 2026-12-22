/**
 * L016 v4.6.16 Capability Discovery Map & MCP Parity Suite (A3D46-R031 / R032)
 * Verifies:
 * 1. public/v1/map.json exists, is 3-5 KB (<= 5,000 B), zero em dashes, reports bytes & ~tokens
 * 2. 100% lossless 305/305 coverage across 11 categories and 35-45 distinct outcome subdomains
 * 3. MCP tools/list exposes list_3d_domains and tools/call returns byte-for-byte identical map.json
 * 4. Representative unexpected-capability discovery from map outcomes -> live /api/search hits
 * 5. Unchanged default /api/search payload (no map bloat) + skill.md <= 5,914 B with map pointer
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const WORKER_PATH = path.join(PUBLIC_DIR, "_worker.js");

const workerMod = await import(pathToFileURL(WORKER_PATH).href);
const worker = workerMod.default;

const env = {
  ASSETS: {
    async fetch(req) {
      const u = new URL(req.url);
      const p = path.join(PUBLIC_DIR, u.pathname.replace(/^\/+/, ""));
      if (!fs.existsSync(p)) return new Response("Not Found", { status: 404 });
      const ct = p.endsWith(".json")
        ? "application/json; charset=utf-8"
        : p.endsWith(".md")
          ? "text/markdown; charset=utf-8"
          : "text/plain; charset=utf-8";
      return new Response(fs.readFileSync(p), { status: 200, headers: { "Content-Type": ct } });
    }
  }
};
const ctx = { waitUntil() {} };

let passed = 0;
let failed = 0;
function check(cond, msg) {
  if (cond) {
    passed++;
  } else {
    failed++;
    console.error(`FAIL: ${msg}`);
  }
}

async function getRaw(urlPath) {
  const req = new Request(`https://ai3dindex.local${urlPath}`);
  return await worker.fetch(req, env, ctx);
}

async function getJson(urlPath) {
  const res = await getRaw(urlPath);
  return { status: res.status, headers: res.headers, body: await res.json() };
}

async function mcpRpc(method, params = {}) {
  const req = new Request("https://ai3dindex.local/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params })
  });
  const res = await worker.fetch(req, env, ctx);
  return { status: res.status, body: await res.json() };
}

// 1. GET /v1/map.json static artifact, size, token cost, zero em dashes
const diskMapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const getMapRes = await getRaw("/v1/map.json");
const getMapRaw = await getMapRes.text();
const mapBytes = Buffer.byteLength(getMapRaw, "utf8");
const estTokens = Math.round(mapBytes / 4);

check(getMapRes.status === 200, `GET /v1/map.json returns 200 (got ${getMapRes.status})`);
check(getMapRaw === diskMapRaw, "GET /v1/map.json matches public/v1/map.json on disk byte-for-byte");
check(mapBytes >= 3000 && mapBytes <= 5000, `map.json stays within 3-5 KB target (${mapBytes} B, ~${estTokens} tokens)`);
check(!/\u2014/.test(getMapRaw), "map.json contains zero em dashes");

const map = JSON.parse(getMapRaw);
const indexCatalog = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
const expectedCaps = indexCatalog.length;

check(/^4\.6\.(1[6-9]|[2-9]\d)$/.test(map.version), `map.json version is 4.6.16+ (got ${map.version})`);
check(map.total_capabilities === expectedCaps, `map.total_capabilities matches catalog (${map.total_capabilities} === ${expectedCaps})`);
check(map.total_categories === 11 && Array.isArray(map.categories) && map.categories.length === 11, `map has all 11 canonical categories (got ${map.total_categories})`);
check(map.total_subdomains >= 35 && map.total_subdomains <= 45, `map has 35-45 consolidated subdomains (got ${map.total_subdomains})`);

// 2. Complete 305/305 coverage & subdomain distinctness
let sumCatN = 0;
let sumSubN = 0;
let sumSubE = 0;
let subCount = 0;
const seenSubIds = new Set();
const seenOutcomes = new Set();
for (const cat of map.categories) {
  sumCatN += cat.n;
  let catSubSum = 0;
  for (const sub of cat.subs) {
    subCount++;
    catSubSum += sub.n;
    sumSubN += sub.n;
    sumSubE += sub.e;
    check(sub.n >= 1, `subdomain ${cat.id}/${sub.s} is non-empty (n=${sub.n})`);
    check(sub.e >= 0 && sub.e <= sub.n, `subdomain ${cat.id}/${sub.s} esm count valid (${sub.e}/${sub.n})`);
    check(!seenSubIds.has(sub.s), `subdomain slug '${sub.s}' is unique`);
    seenSubIds.add(sub.s);
    check(typeof sub.do === "string" && sub.do.length >= 16, `subdomain '${sub.s}' has concise outcome description`);
    check(!seenOutcomes.has(sub.do), `subdomain '${sub.s}' outcome description is distinct`);
    seenOutcomes.add(sub.do);
  }
  check(catSubSum === cat.n, `category ${cat.id} subdomain sum matches cat.n (${catSubSum} === ${cat.n})`);
}
check(sumCatN === expectedCaps, `sum of category counts === ${expectedCaps} (got ${sumCatN})`);
check(sumSubN === expectedCaps, `sum of subdomain counts === ${expectedCaps} (got ${sumSubN})`);
check(sumSubE === map.browser_esm_capabilities, `sum of browser_esm counts matches top-level (${sumSubE} === ${map.browser_esm_capabilities})`);
check(subCount === map.total_subdomains, `actual subdomain count matches total_subdomains (${subCount} === ${map.total_subdomains})`);
check(map.assets_summary?.total === 3402 && map.assets_summary?.rigged_models > 400, `assets_summary reports 3,402 assets and rigged count (${map.assets_summary?.total}, rigged=${map.assets_summary?.rigged_models})`);

// 2b. Exact 1-to-1 capability ID coverage audit (outside public/v1/map.json)
const auditPath = path.join(ROOT, "refinery", ".map_coverage_audit.json");
check(fs.existsSync(auditPath), "non-published refinery/.map_coverage_audit.json exists");
const audit = JSON.parse(fs.readFileSync(auditPath, "utf8"));
const canonicalIdSet = new Set(indexCatalog.map(c => c.id));
check(canonicalIdSet.size === expectedCaps, `canonical catalog has ${expectedCaps} unique IDs`);
const assignedAll = [];
const assignedSet = new Set();
let duplicateCount = 0;
for (const cat of map.categories) {
  for (const sub of cat.subs) {
    const ids = audit.subdomains?.[sub.s] || [];
    check(ids.length === sub.n, `audit ID count matches map.json for ${sub.s} (${ids.length} === ${sub.n})`);
    for (const id of ids) {
      if (assignedSet.has(id)) duplicateCount++;
      assignedSet.add(id);
      assignedAll.push(id);
    }
  }
}
const missingIds = [...canonicalIdSet].filter(id => !assignedSet.has(id));
const unknownIds = [...assignedSet].filter(id => !canonicalIdSet.has(id));
check(duplicateCount === 0, `zero duplicate capability ID assignments (got ${duplicateCount})`);
check(missingIds.length === 0, `zero omitted canonical capability IDs (missing: ${missingIds.slice(0, 5).join(",")})`);
check(unknownIds.length === 0, `zero unknown capability IDs in audit (unknown: ${unknownIds.slice(0, 5).join(",")})`);
check(assignedAll.length === expectedCaps && assignedSet.size === expectedCaps, `exact 1-to-1 ID bijection (${assignedSet.size}/${expectedCaps})`);

// 3. MCP tools/list & tools/call list_3d_domains byte-for-byte parity + recurring schema delta
const listRes = await mcpRpc("tools/list");
check(listRes.status === 200, "MCP tools/list returns 200");
const toolsArr = listRes.body?.result?.tools || [];
const toolNames = toolsArr.map(t => t.name);
check(toolNames.includes("list_3d_domains"), "MCP tools/list exposes list_3d_domains");
const domainsToolDef = toolsArr.find(t => t.name === "list_3d_domains");
const domainsToolBytes = Buffer.byteLength(JSON.stringify(domainsToolDef), "utf8");
check(domainsToolBytes > 0 && domainsToolBytes <= 320, `MCP list_3d_domains tool schema is lightweight (${domainsToolBytes} B)`);

const callRes = await mcpRpc("tools/call", { name: "list_3d_domains", arguments: {} });
check(callRes.status === 200, "MCP tools/call list_3d_domains returns 200");
const mcpMapRaw = callRes.body?.result?.content?.[0]?.text || "";
check(mcpMapRaw === getMapRaw, "MCP list_3d_domains output is byte-for-byte identical to GET /v1/map.json");

// 4. End-to-end discovery quality: map subdomain outcome -> audited member ID -> plain-English /api/search hit
const subBySlug = new Map(map.categories.flatMap(c => c.subs.map(s => [s.s, s])));
const unexpectedChecks = [
  { sub: "gpu_debug_opt", mapPhrase: "inspect gpu draw calls", query: "inspect gpu draw calls", expectId: "spectorjs-webgl-debugger" },
  { sub: "navmesh_crowds", mapPhrase: "crowd collision avoidance", query: "crowd collision avoidance", expectId: "rvo2-orca-crowd-avoidance" },
  { sub: "narrative_dialogue", mapPhrase: "procedural story narratives", query: "procedural story narratives", expectId: "tracery-procedural-story-grammar" },
  { sub: "hud_2d_spatial_ui", mapPhrase: "2d webgl huds/minimaps", query: "2d webgl hud minimap", expectId: "pixijs-v8-webgpu-2d-hud" },
  { sub: "noise_erosion_wfc", mapPhrase: "hydraulic erosion", query: "hydraulic erosion", expectId: "seblague-hydraulic-erosion-ref" },
  { sub: "rigging_ik_loco", mapPhrase: "auto-rig 3d characters", query: "auto rig 3d characters", expectId: "vast-unirig-auto-skeleton-rigging" },
  { sub: "fracture_bvh", mapPhrase: "voronoi physics fragments", query: "voronoi mesh fracture", expectId: "dgreenheck-three-pinata-fracture" },
];
for (const uc of unexpectedChecks) {
  const subObj = subBySlug.get(uc.sub);
  check(Boolean(subObj) && subObj.do.toLowerCase().includes(uc.mapPhrase), `subdomain '${uc.sub}' exposes outcome '${uc.mapPhrase}'`);
  check((audit.subdomains?.[uc.sub] || []).includes(uc.expectId), `subdomain '${uc.sub}' audit actually contains '${uc.expectId}'`);
  const sRes = await getJson(`/api/search?code=${encodeURIComponent(uc.query)}&scope=standard`);
  const capMap = sRes.body?.capabilities_by_intent || {};
  const hits = capMap[uc.query] || capMap[Object.keys(capMap)[0]] || [];
  const ids = hits.map(h => h.id);
  check(ids.includes(uc.expectId), `plain-English search '${uc.query}' resolves '${uc.expectId}' (got: ${ids.slice(0, 3).join(", ")})`);
}

// 5. Default /api/search payload remains unchanged (no map bloat)
const defaultSearch = await getJson("/api/search?code=wet%20streets&assets=pine%20tree&engine=three&scope=minimal");
check(defaultSearch.status === 200, "default /api/search returns 200");
check(/^4\.6\.(1[6-9]|[2-9]\d)$/.test(defaultSearch.headers.get("X-AI3DIndex-Version") || ""), `X-AI3DIndex-Version header is 4.6.16+ (got ${defaultSearch.headers.get("X-AI3DIndex-Version")})`);
check(!("map" in defaultSearch.body) && !("subdomains" in defaultSearch.body) && !("categories" in defaultSearch.body), "default /api/search payload does not inject capability map");

// 6. skill.md invariants: <= 5,914 B, 0 em dashes, clarifies Domain hints as samples, links /v1/map.json + list_3d_domains
const skillText = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const skillBytes = Buffer.byteLength(skillText, "utf8");
check(skillBytes <= 5914, `skill.md remains <= 5,914 B (got ${skillBytes} B)`);
check(!/\u2014/.test(skillText), "skill.md contains zero em dashes");
check(skillText.includes("/v1/map.json") && skillText.includes("list_3d_domains"), "skill.md links both /v1/map.json and MCP list_3d_domains");
check(/samples of \d+ capabilities & 3,402 assets/.test(skillText), "skill.md clarifies Domain hints as samples of full catalog");

console.log(`MAP TELEMETRY: map.json=${mapBytes} B (~${estTokens} tokens), caps=${sumSubN}, cats=${map.total_categories}, subs=${subCount}, skill.md=${skillBytes} B`);
if (failed > 0) {
  console.error(`L016 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L016 v4.6.16 DISCOVERY MAP TESTS PASSED (${passed}/${passed} assertions).`);
