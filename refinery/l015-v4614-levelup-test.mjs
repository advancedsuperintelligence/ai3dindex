/**
 * L015 v4.6.14 Website Level-Up Regression Suite (R026-hardened):
 * 1. Exact 16-intent and 17-intent mixed (code + assets) GET & MCP boundary truncation + worst-case size/latency
 * 2. SEAM [skinned_clone] positive on rigged human GLBs (GET+MCP) AND negative on static assets & non-Three engines
 * 3. Ocean water shader ranking fix + mixed-domain 'ocean water in a glass' preserved
 * 4. skill.md <= 5,914 B with refined asset-first guidance & 3D model batch example
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const WORKER_PATH = path.join(PUBLIC_DIR, "_worker.js");

const mod = await import(pathToFileURL(WORKER_PATH).href);
const worker = mod.default;

const env = {
  ASSETS: {
    fetch: async (input) => {
      const u = new URL(typeof input === "string" ? input : input.url);
      const p = path.join(PUBLIC_DIR, u.pathname.replace(/^\/+/, ""));
      if (!fs.existsSync(p) || !fs.statSync(p).isFile()) return new Response("Not found", { status: 404 });
      return new Response(fs.readFileSync(p), { status: 200 });
    },
  },
};

let passed = 0;
function check(cond, msg) {
  assert.ok(cond, `FAIL: ${msg}`);
  passed++;
}

async function getRaw(urlPath) {
  const t0 = performance.now();
  const res = await worker.fetch(new Request(`https://ai3dindex.local${urlPath}`), env, {});
  const text = await res.text();
  const ms = performance.now() - t0;
  assert.equal(res.status, 200, `GET ${urlPath} status 200`);
  return { json: JSON.parse(text), bytes: Buffer.byteLength(text, "utf8"), ms };
}

async function postMcp(name, args) {
  const res = await worker.fetch(
    new Request("https://ai3dindex.local/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    }),
    env,
    {}
  );
  assert.equal(res.status, 200);
  return JSON.parse((await res.json()).result.content[0].text);
}

// 1. Exact 16-intent and 17-intent mixed (code + assets) GET & MCP boundary truncation
{
  const code17 = [
    "fastnoise-lite opensimplex2", "workboat buoyancy", "wet asphalt puddles",
    "voronoi 3d mesh fracture", "troika 3d sdf text", "autonomous crowd steering",
    "tracery procedural story grammar", "pixijs v8 2d hud minimap", "yomotsu camera-controls",
    "lil-gui floating debug control panel", "howlerjs spatial web audio",
    "spectorjs webgl frame debugger", "google draco mesh compression", "volumetric clouds",
    "3 cascade fft ocean", "directed-lighting webgpu gi", "extra seventeenth dropped"
  ];
  const assets17 = [
    "rigged human", "pine tree", "wooden crate", "barrel", "lantern", "rock", "pier",
    "asphalt texture", "dusk hdri", "ferrari", "brick texture", "wood texture",
    "concrete texture", "grass texture", "sand texture", "night hdri", "seventeenth asset dropped"
  ];

  const g16 = await getRaw(`/api/search?code=${code17.slice(0, 16).map(encodeURIComponent).join(",")}&assets=${assets17.slice(0, 16).map(encodeURIComponent).join(",")}&engine=three&scope=minimal`);
  const g17 = await getRaw(`/api/search?code=${code17.map(encodeURIComponent).join(",")}&assets=${assets17.map(encodeURIComponent).join(",")}&engine=three&scope=minimal`);
  const m17 = await postMcp("search_3d_index", { code_queries: code17, asset_queries: assets17, engine: "three", scope: "minimal" });

  check(Object.keys(g16.json.capabilities_by_intent).length === 16, `GET 16-code batch resolves all 16 (got ${Object.keys(g16.json.capabilities_by_intent).length})`);
  check(Object.keys(g16.json.assets_by_query).length === 16, `GET 16-asset batch resolves all 16 (got ${Object.keys(g16.json.assets_by_query).length})`);
  check(Object.keys(g17.json.capabilities_by_intent).length === 16, `GET 17-code batch truncates cleanly at 16 (got ${Object.keys(g17.json.capabilities_by_intent).length})`);
  check(Object.keys(g17.json.assets_by_query).length === 16, `GET 17-asset batch truncates cleanly at 16 (got ${Object.keys(g17.json.assets_by_query).length})`);
  check(Object.keys(m17.capabilities_by_intent).length === 16, `MCP 17-code batch truncates cleanly at 16 (got ${Object.keys(m17.capabilities_by_intent).length})`);
  check(Object.keys(m17.assets_by_query).length === 16, `MCP 17-asset batch truncates cleanly at 16 (got ${Object.keys(m17.assets_by_query).length})`);

  // Measure warm 16+16 worst-case latency & response bytes
  const warmMs = [];
  for (let i = 0; i < 9; i++) {
    const r = await getRaw(`/api/search?code=${code17.slice(0, 16).map(encodeURIComponent).join(",")}&assets=${assets17.slice(0, 16).map(encodeURIComponent).join(",")}&engine=three&scope=minimal`);
    warmMs.push(r.ms);
  }
  warmMs.sort((a, b) => a - b);
  console.log(`WORST_CASE_16x16_MINIMAL: bytes=${g16.bytes} | warm_median_ms=${warmMs[4].toFixed(2)} | warm_max_ms=${warmMs[warmMs.length - 1].toFixed(2)}`);
}

// 2. SEAM [skinned_clone]: positive on rigged human (three), negative on static prop & python engine
{
  const gRig = (await getRaw("/api/search?assets=rigged%20human&engine=three&scope=standard")).json;
  const mRig = await postMcp("search_3d_index", { asset_queries: ["rigged human"], engine: "three", scope: "standard" });
  check((gRig.seam_warnings || []).some((w) => w.includes("SEAM [skinned_clone]") && w.includes("SkeletonUtils.clone")), "GET rigged human (three) emits SEAM [skinned_clone]");
  check((mRig.seam_warnings || []).some((w) => w.includes("SEAM [skinned_clone]") && w.includes("SkeletonUtils.clone")), "MCP rigged human (three) emits SEAM [skinned_clone]");

  const gStatic = (await getRaw("/api/search?assets=wooden%20crate,lantern&engine=three&scope=standard")).json;
  check(!(gStatic.seam_warnings || []).some((w) => w.includes("SEAM [skinned_clone]")), "Static assets do NOT emit false SEAM [skinned_clone]");

  const gPy = (await getRaw("/api/search?assets=rigged%20human&engine=python&scope=standard")).json;
  check(!(gPy.seam_warnings || []).some((w) => w.includes("SEAM [skinned_clone]")), "Non-Three engine (python) does NOT emit Three.js SEAM [skinned_clone]");

  const gWgpu = (await getRaw("/api/search?assets=rigged%20human&engine=webgpu&scope=standard")).json;
  check(!(gWgpu.seam_warnings || []).some((w) => w.includes("SEAM [skinned_clone]")), "Generic webgpu engine does NOT emit Three.js SEAM [skinned_clone]");

  // Explicit static-soldier fixture (has 'soldier' in title/id/tags, ZERO rigging evidence) via GET + MCP
  const staticSoldierAsset = [{
    id: "static-toy-soldier-statue",
    title: "Static Toy Soldier Statue",
    category: "props",
    type: "model",
    format: "glb",
    url: "https://example.invalid/static_toy_soldier.glb",
    spdx: "CC0-1.0",
    tags: ["soldier", "statue", "toy", "static"]
  }];
  const staticEnv = {
    ASSETS: {
      fetch: async (input) => {
        const u = new URL(typeof input === "string" ? input : input.url);
        if (u.pathname === "/v1/assets.min.json") return new Response(JSON.stringify(staticSoldierAsset), { status: 200 });
        const p = path.join(PUBLIC_DIR, u.pathname.replace(/^\/+/, ""));
        if (!fs.existsSync(p) || !fs.statSync(p).isFile()) return new Response("Not found", { status: 404 });
        return new Response(fs.readFileSync(p), { status: 200 });
      },
    },
  };
  const freshMod = await import(`${pathToFileURL(WORKER_PATH).href}?staticFixture=1`);
  const ssGRes = await freshMod.default.fetch(new Request("https://ai3dindex.local/api/search?assets=static%20toy%20soldier&engine=three&scope=standard"), staticEnv, {});
  const ssG = await ssGRes.json();
  const ssMRes = await freshMod.default.fetch(new Request("https://ai3dindex.local/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "search_3d_index", arguments: { asset_queries: ["static toy soldier"], engine: "three", scope: "standard" } } }),
  }), staticEnv, {});
  const ssM = JSON.parse((await ssMRes.json()).result.content[0].text);
  check(ssG.assets_by_query["static toy soldier"]?.[0]?.id === "static-toy-soldier-statue", "Static soldier fixture matched via GET");
  check(!(ssG.seam_warnings || []).some((w) => w.includes("SEAM [skinned_clone]")), "GET static soldier emits ZERO SEAM [skinned_clone] warnings");
  check(!(ssM.seam_warnings || []).some((w) => w.includes("SEAM [skinned_clone]")), "MCP static soldier emits ZERO SEAM [skinned_clone] warnings");
}

// 3. Ocean water shader ranking fix + mixed-domain 'ocean water in a glass' preserved
{
  const ocean = (await getRaw("/api/search?code=realistic%20ocean%20water%20shader&engine=three&scope=standard")).json;
  const oceanTop = ocean.capabilities_by_intent["realistic ocean water shader"]?.[0]?.id;
  check(oceanTop && oceanTop !== "bottle-sea-glass-refraction-study", `realistic ocean water shader top-1 is real ocean shader (got ${oceanTop})`);

  const glass = (await getRaw("/api/search?code=ocean%20in%20glass%20refraction%20bottle&engine=webgpu&scope=standard")).json;
  check(glass.capabilities_by_intent["ocean in glass refraction bottle"]?.[0]?.id === "bottle-sea-glass-refraction-study", "ocean in glass refraction returns bottle-sea-glass-refraction-study #1");

  const mixed = (await getRaw("/api/search?code=ocean%20water%20in%20a%20glass&engine=webgpu&scope=standard")).json;
  check(mixed.capabilities_by_intent["ocean water in a glass"]?.[0]?.id === "bottle-sea-glass-refraction-study", "mixed-domain 'ocean water in a glass' still returns bottle-sea-glass-refraction-study #1");
}

// 4. skill.md refined asset-first guidance, 3D model batch example, and byte ceiling
{
  const skillText = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
  const skillBytes = Buffer.byteLength(skillText, "utf8");
  check(skillBytes <= 5914, `skill.md remains <= 5914 B (got ${skillBytes} B)`);
  check(!/\u2014/.test(skillText), "skill.md contains zero em dashes");
  check(skillText.includes("Prioritize `assets` for key visible subjects") && skillText.includes("procedural construction"), "skill.md includes refined conditional asset-first guidance");
  check(skillText.includes("rigged human") && skillText.includes("pine tree"), "skill.md example demonstrates real 3D model asset queries");
}

console.log(`ALL L015 v4.6.14 LEVEL-UP TESTS PASSED (${passed}/${passed} assertions).`);
