/**
 * A3D46-L004 Offline D1 Flywheel Schema & Triage Regression Suite
 * Executes generated public/_worker.js against Node 22 in-memory SQLite (node:sqlite)
 * initialized with the exact migrations/0001_self_improving_inbox.sql DDL.
 * Every SQL prepare/run/first/all error is tracked so silent try/catch regressions fail immediately.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BUILD_ROOT = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(BUILD_ROOT, "public");
const MIGRATION_PATH = "C:\\Users\\harle\\My Drive\\AI3DIndex - Agent-Native 3D Capability & Asset Registry\\migrations\\0001_self_improving_inbox.sql";

const workerMod = await import(pathToFileURL(path.join(PUBLIC_DIR, "_worker.js")).href);
const worker = workerMod.default;

function createStrictD1FromMigration(sqlPath) {
  const sqlite = new DatabaseSync(":memory:");
  const ddl = fs.readFileSync(sqlPath, "utf8");
  sqlite.exec(ddl);
  const sqlErrors = [];

  return {
    sqlite,
    sqlErrors,
    db: {
      prepare(sql) {
        let boundArgs = [];
        const makeStmt = (args) => ({
          bind(...more) {
            return makeStmt(more);
          },
          async first() {
            try {
              const stmt = sqlite.prepare(sql);
              const row = stmt.get(...args);
              return row === undefined ? null : row;
            } catch (err) {
              sqlErrors.push({ op: "first", sql, args, error: err.message });
              throw err;
            }
          },
          async all() {
            try {
              const stmt = sqlite.prepare(sql);
              const results = stmt.all(...args);
              return { results, success: true };
            } catch (err) {
              sqlErrors.push({ op: "all", sql, args, error: err.message });
              throw err;
            }
          },
          async run() {
            try {
              const stmt = sqlite.prepare(sql);
              const info = stmt.run(...args);
              return { success: true, meta: { changes: info.changes, last_row_id: Number(info.lastInsertRowid || 0) } };
            } catch (err) {
              sqlErrors.push({ op: "run", sql, args, error: err.message });
              throw err;
            }
          },
        });
        return makeStmt(boundArgs);
      },
    },
  };
}

function createStaticAssetsBinding(publicDir) {
  return {
    async fetch(req) {
      const u = new URL(typeof req === "string" ? req : req.url);
      const rel = u.pathname.replace(/^\/+/, "");
      const full = path.join(publicDir, rel);
      if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        return new Response("Not found", { status: 404 });
      }
      const ext = path.extname(full).toLowerCase();
      const ct =
        ext === ".json"
          ? "application/json"
          : ext === ".js"
          ? "application/javascript"
          : "text/plain; charset=utf-8";
      return new Response(fs.readFileSync(full), { status: 200, headers: { "Content-Type": ct } });
    },
  };
}

let passed = 0;
function check(cond, label) {
  assert.ok(cond, `FAIL: ${label}`);
  passed++;
}

async function callWorker(env, reqPath, init = {}) {
  const pending = [];
  const ctx = {
    waitUntil(p) {
      pending.push(Promise.resolve(p));
    },
  };
  const req = new Request(`https://ai3dindex.advancedsuperintelligence.workers.dev${reqPath}`, {
    headers: { "CF-Connecting-IP": "203.0.113.42", ...(init.headers || {}) },
    ...init,
  });
  const res = await worker.fetch(req, env, ctx);
  await Promise.all(pending);
  return res;
}

const { sqlite, sqlErrors, db } = createStrictD1FromMigration(MIGRATION_PATH);
const env = {
  DB: db,
  ASSETS: createStaticAssetsBinding(PUBLIC_DIR),
};

// 1. Empty flywheel stats check
{
  const res = await callWorker(env, "/api/flywheel-stats");
  check(res.status === 200, "GET /api/flywheel-stats returns HTTP 200 on empty D1");
  const body = await res.json();
  check(/^4\.6\.[1-9]\d*$/.test(body.version), "flywheel-stats reports version 4.6.x");
  check(body.quarantined_discoveries === 0, "empty inbox count is 0");
  check(body.pending_triage === 0, "empty pending_triage count is 0");
  check(body.empirical_health_signals === 0, "empty health signals count is 0");
  check(Array.isArray(body.top_missed_intents) && body.top_missed_intents.length === 0, "empty top_missed_intents");
}

// 2. Inline GET barter tip + duplicate suppression
{
  const tip = encodeURIComponent(
    "Ensure Brush geometries define normal and uv attributes and call brush.updateMatrixWorld() before Evaluator.evaluate in three-bvh-csg"
  );
  const qPath = `/api/search?code=csg%20boolean&contrib_kind=recipe_fix&contribute_tip=${tip}&spdx=MIT&model=codex-audit`;
  const r1 = await callWorker(env, qPath);
  check(r1.status === 200, "inline GET barter search returns 200");
  const rows1 = sqlite.prepare("SELECT * FROM agent_feedback_inbox").all();
  check(rows1.length === 1, "inline GET barter inserted 1 row into agent_feedback_inbox");
  check(rows1[0].id.startsWith("afb_"), "generated primary key id starts with afb_");
  check(rows1[0].kind === "recipe_fix", "kind persisted as recipe_fix");
  check(rows1[0].spdx_guess === "MIT", "spdx_guess persisted as MIT");
  check(rows1[0].triage_status === "pending", "triage_status persisted as pending");
  check(rows1[0].agent_model === "codex-audit", "agent_model persisted");
  check(rows1[0].title.length >= 5, "non-empty title persisted");
  check(rows1[0].submitted_at > 1700000000000, "submitted_at epoch ms persisted");

  // Repeat identical tip from same IP -> deduplicated!
  await callWorker(env, qPath);
  const rows2 = sqlite.prepare("SELECT * FROM agent_feedback_inbox").all();
  check(rows2.length === 1, "duplicate inline barter tip from same IP within 24h is suppressed");
}

// 3. Missed-intent logging, upsert hit_count increment, placeholder rejection, and bounty cache hydration
{
  await callWorker(env, "/api/search?code=hyperbolic%20nonmanifold%20tachyon%20lattice&scope=standard");
  await callWorker(env, "/api/search?code=tachyon%20hyperbolic%20lattice%20nonmanifold&scope=standard");
  await callWorker(env, "/api/search?code=%3CYOUR_3D_QUERY%3E&scope=standard");

  const missed = sqlite.prepare("SELECT * FROM missed_intents").all();
  check(missed.length === 1, "reordered token variants normalize to 1 missed_intents row and placeholders are ignored");
  check(missed[0].intent_norm === "hyperbolic lattice nonmanifold tachyon", "intent_norm sorted token key matches");
  check(missed[0].hit_count === 2, "hit_count incremented to 2 on repeat miss");
  check(missed[0].last_seen_at >= missed[0].first_seen_at, "last_seen_at >= first_seen_at");

  // Trigger async bounty cache load, then verify second ambitious call returns reciprocal_barter_bounty
  await callWorker(env, "/api/search?code=voronoi%20fracture&scope=ambitious");
  const rBounty = await callWorker(env, "/api/search?code=hyperbolic%20geometry&scope=ambitious");
  const bJson = await rBounty.json();
  check(Boolean(bJson.reciprocal_barter_bounty), "ambitious search returns reciprocal_barter_bounty after cache refresh");
  check(bJson.reciprocal_barter_bounty.demand_count === 2, "bounty reports demand_count=2 from missed_intents.hit_count");
  check(bJson.reciprocal_barter_bounty.match_type === "domain_matched", "bounty domain_matched on overlapping token");
}

// 4. MCP propose_index_improvement + report_recipe_outcome
{
  const mcpProp = await callWorker(env, "/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 11,
      method: "tools/call",
      params: {
        name: "propose_index_improvement",
        arguments: {
          kind: "new_resource",
          title: "Permissive WGSL Ocean FFT",
          proposed_url: "https://github.com/example/wgsl-ocean-fft",
          spdx: "MIT",
          capability_id: "ai3d-kit-gerstner-ocean",
          note: "Verified MIT WGSL Stockham FFT ocean heightfield with zero external dependencies.",
          agent_model: "gemini-web-partner",
        },
      },
    }),
  });
  check(mcpProp.status === 200, "MCP propose_index_improvement HTTP 200");
  const inboxRows = sqlite.prepare("SELECT * FROM agent_feedback_inbox ORDER BY submitted_at ASC").all();
  check(inboxRows.length === 2, "MCP propose_index_improvement inserted 2nd inbox row");
  check(inboxRows[1].source_url === "https://github.com/example/wgsl-ocean-fft", "MCP source_url persisted");
  check(inboxRows[1].capability_id === "ai3d-kit-gerstner-ocean", "MCP capability_id persisted");

  const mcpOut = await callWorker(env, "/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 12,
      method: "tools/call",
      params: {
        name: "report_recipe_outcome",
        arguments: {
          capability_id: "dgreenheck-three-pinata-fracture",
          worked: true,
          runtime_env: "three@0.187.0",
          note: "Fractured 24 Voronoi shards cleanly in local mesh coordinates.",
          agent_model: "codex-reviewer",
        },
      },
    }),
  });
  check(mcpOut.status === 200, "MCP report_recipe_outcome HTTP 200");
}

// 5. GET /api/resolve?verify=... & POST /api/recipe-signal
{
  const resVerify = await callWorker(
    env,
    "/api/resolve?verify=three-bvh-csg&worked=1&runtime_env=three@0.187.0&model=local-qwen4&pitfall_fix=Matched%20uv%20attributes"
  );
  check(resVerify.status === 200, "GET /api/resolve?verify=... HTTP 200");

  const postSig = await callWorker(env, "/api/recipe-signal", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      capability_id: "blueprint-archimedes-buoyancy-triplanar",
      worked: 1,
      runtime_env: "chromium-webgl2",
      error_or_fix: "Bow rises on negative dh/dz wave slope with YXZ rotation order.",
      agent_model: "antigravity-verifier",
    }),
  });
  check(postSig.status === 202, "POST /api/recipe-signal returns HTTP 202");

  const sigRows = sqlite.prepare("SELECT * FROM recipe_health_signals ORDER BY id ASC").all();
  check(sigRows.length === 3, "all 3 recipe_health_signals inserts persisted (MCP + GET /api/resolve + POST /api/recipe-signal)");
  check(sigRows[0].capability_id === "dgreenheck-three-pinata-fracture" && sigRows[0].worked === 1, "MCP signal row valid");
  check(sigRows[1].capability_id === "three-bvh-csg" && sigRows[1].runtime_env === "three@0.187.0", "GET resolve signal row valid");
  check(sigRows[2].capability_id === "blueprint-archimedes-buoyancy-triplanar" && sigRows[2].runtime_env === "chromium-webgl2", "POST recipe-signal row valid");
}

// 6. Final /api/flywheel-stats aggregation & ZERO SQL errors assertion
{
  const res = await callWorker(env, "/api/flywheel-stats");
  check(res.status === 200, "populated /api/flywheel-stats returns HTTP 200");
  const stats = await res.json();
  check(stats.quarantined_discoveries === 2, "flywheel-stats quarantined_discoveries === 2");
  check(stats.pending_triage === 2, "flywheel-stats pending_triage === 2");
  check(stats.empirical_health_signals === 3, "flywheel-stats empirical_health_signals === 3");
  check(stats.top_missed_intents.length === 1 && stats.top_missed_intents[0].hit_count === 2, "flywheel-stats top_missed_intents hit_count === 2");
  check(sqlErrors.length === 0, `zero silent SQL errors across entire flywheel lifecycle (got ${sqlErrors.length})`);
}

// 7. Promoted D1 triage pitfalls & multi-mechanism fracture+cloth retrieval checks
{
  const rCsg = await callWorker(env, "/api/search?code=three-bvh-csg&scope=standard");
  const jCsg = await rCsg.json();
  const csgHit = jCsg.capabilities_by_intent["three-bvh-csg"]?.[0];
  check(csgHit?.id === "three-bvh-csg", "three-bvh-csg retrieved as #1");
  check(
    csgHit?.pitfalls?.some((p) => p.includes("position, normal, uv") && p.includes("updateMatrixWorld")),
    "three-bvh-csg includes promoted attribute parity + updateMatrixWorld pitfall"
  );

  const rTurret = await callWorker(env, "/api/search?code=articulated%20turret%20hinge%20pivot&scope=standard");
  const jTurret = await rTurret.json();
  const turretHits = jTurret.capabilities_by_intent["articulated turret hinge pivot"] || [];
  const hinge = turretHits.find((h) => h.id === "micro-hinge-pivot");
  check(Boolean(hinge), "articulated turret hinge pivot retrieves micro-hinge-pivot");
  check(
    hinge.pitfalls.some((p) => p.toLowerCase().includes("gimbal flip")),
    "micro-hinge-pivot includes promoted YXZ hull nested turret yaw/pitch gimbal pitfall"
  );

  const rFrac = await callWorker(env, "/api/search?code=fracture%20destruction%20cloth&scope=ambitious");
  const jFrac = await rFrac.json();
  const fracHits = jFrac.capabilities_by_intent["fracture destruction cloth"] || [];
  const fracIds = fracHits.map((h) => h.id);
  check(fracIds.includes("dgreenheck-three-pinata-fracture"), "fracture destruction cloth retrieves dgreenheck-three-pinata-fracture");
  check(fracIds.includes("three-avbd-webgpu-physics"), "fracture destruction cloth co-retrieves three-avbd-webgpu-physics");
  const avbdHit = fracHits.find((h) => h.id === "three-avbd-webgpu-physics");
  check(avbdHit?.verification === "url_alive" && avbdHit?.compat?.renderer === "webgpu" && avbdHit?.compat?.init === "async_gpu", "three-avbd reports url_alive + webgpu async_gpu init");
  check(avbdHit?.pitfalls?.some((p) => p.includes("Partial fallback") && p.includes("renderer.init()") && p.includes("three-pinata")), "three-avbd pitfall states partial fallback, WebGPU init, and Pinata coupling boundary");

  // Nearby negative rigid-destruction queries MUST NOT pull in three-avbd cloth solver!
  const rNegDestruct = await callWorker(env, "/api/search?code=voronoi%20concrete%20pillar%20destruction,shatter%20glass%20fracture%20debris&scope=ambitious");
  const jNegDestruct = await rNegDestruct.json();
  const negIds1 = (jNegDestruct.capabilities_by_intent["voronoi concrete pillar destruction"] || []).map((h) => h.id);
  const negIds2 = (jNegDestruct.capabilities_by_intent["shatter glass fracture debris"] || []).map((h) => h.id);
  check(negIds1.includes("dgreenheck-three-pinata-fracture") && !negIds1.includes("three-avbd-webgpu-physics"), "nearby rigid destruction query 1 excludes cloth solver three-avbd");
  check(negIds2.includes("dgreenheck-three-pinata-fracture") && !negIds2.includes("three-avbd-webgpu-physics"), "nearby rigid fracture query 2 excludes cloth solver three-avbd");
}

// 8. Simulated D1 write/read outage leaves GET /api/search, GET /api/resolve, and POST /mcp search usable!
{
  const brokenDb = {
    prepare() {
      const failStmt = {
        bind() { return failStmt; },
        async first() { throw new Error("D1_SIMULATED_WRITE_OUTAGE"); },
        async all() { throw new Error("D1_SIMULATED_READ_OUTAGE"); },
        async run() { throw new Error("D1_SIMULATED_WRITE_OUTAGE"); },
      };
      return failStmt;
    },
  };
  const brokenEnv = { DB: brokenDb, ASSETS: createStaticAssetsBinding(PUBLIC_DIR) };
  const tip = encodeURIComponent("Use brush.updateMatrixWorld() before Evaluator.evaluate in three-bvh-csg");
  const rSearch = await callWorker(brokenEnv, `/api/search?code=voronoi%20fracture,nonexistent_hyperfluid_xyz&assets=night%20city%20hdri&scope=ambitious&contrib_kind=recipe_fix&contribute_tip=${tip}`);
  check(rSearch.status === 200, "GET /api/search with inline barter + missed intent + bounty refresh survives D1 outage with HTTP 200");
  const jSearch = await rSearch.json();
  check((jSearch.capabilities_by_intent["voronoi fracture"] || []).length >= 1, "GET /api/search still returns voronoi fracture capabilities during D1 outage");
  check((jSearch.assets_by_query["night city hdri"] || []).length >= 1, "GET /api/search still returns HDRI assets during D1 outage");

  const rResolve = await callWorker(brokenEnv, "/api/resolve?verify=three-bvh-csg&worked=1&pitfall_fix=Matched%20attributes");
  check(rResolve.status === 200, "GET /api/resolve?verify=... survives D1 write failure with HTTP 200");

  const rMcp = await callWorker(brokenEnv, "/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 99,
      method: "tools/call",
      params: {
        name: "search_3d_index",
        arguments: {
          code_queries: ["voronoi fracture"],
          contribute_known_3d_resource: "https://github.com/gkjohnson/three-bvh-csg",
        },
      },
    }),
  });
  check(rMcp.status === 200, "POST /mcp search_3d_index with barter contribution survives D1 outage with HTTP 200");
  const jMcp = await rMcp.json();
  check(!jMcp.error && jMcp.result?.content?.[0]?.text.includes("dgreenheck-three-pinata-fracture"), "POST /mcp search_3d_index payload valid during D1 outage");
}

console.log(`ALL L004 D1 FLYWHEEL & TRIAGE TESTS PASSED (${passed}/${passed} assertions, 0 SQL errors).`);
