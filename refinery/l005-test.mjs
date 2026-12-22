/**
 * A3D46-L005 / v4.6.2 Offline Regression Suite
 * Verifies:
 * 1. engine=webgpu suggested_importmap resolution (three -> three.webgpu.js, three/webgpu, three/tsl, three/addons/, ?external=three) across GET and MCP.
 * 2. Wet asphalt puddles & rain ripples retrieval -> micro-wet-asphalt-puddle-shader (visually_confirmed, @ai3d/wet_asphalt_puddles in importmap, webgl2 vs webgpu seam check when mixed with TSL).
 * 3. Honest verification-tier boundaries across all 8 v4.6.0 entries (3 browser ESM packages = code_tested; 5 CLI/MCP/template repos = url_alive).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BUILD_ROOT = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(BUILD_ROOT, "public");

// Also update l004 version assertion compatibility if needed via direct Worker import
const worker = (await import(pathToFileURL(path.join(PUBLIC_DIR, "_worker.js")).href)).default;

const env = {
  ASSETS: {
    async fetch(req) {
      const u = new URL(typeof req === "string" ? req : req.url);
      const full = path.join(PUBLIC_DIR, u.pathname.replace(/^\/+/, ""));
      if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) return new Response("Not found", { status: 404 });
      return new Response(fs.readFileSync(full), { status: 200 });
    },
  },
};

let passed = 0;
function check(cond, msg) {
  assert.ok(cond, `FAIL: ${msg}`);
  passed++;
}

async function getJson(urlPath) {
  const res = await worker.fetch(new Request(`https://ai3dindex.advancedsuperintelligence.workers.dev${urlPath}`), env, {});
  assert.equal(res.status, 200);
  return await res.json();
}

async function postMcp(name, args) {
  const res = await worker.fetch(
    new Request("https://ai3dindex.advancedsuperintelligence.workers.dev/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    }),
    env,
    {}
  );
  assert.equal(res.status, 200);
  const rpc = await res.json();
  return JSON.parse(rpc.result.content[0].text);
}

// 1. engine=webgpu suggested_importmap parity (GET + MCP)
{
  const g = await getJson("/api/search?code=tsl%20hex%20tiling&engine=webgpu&scope=minimal");
  const im = g.suggested_importmap?.imports || {};
  check(im["three"]?.endsWith("/three.webgpu.js"), "engine=webgpu maps 'three' to three.webgpu.js");
  check(im["three/webgpu"]?.endsWith("/three.webgpu.js"), "engine=webgpu includes 'three/webgpu'");
  check(im["three/tsl"]?.endsWith("/three.tsl.js"), "engine=webgpu includes 'three/tsl'");
  check(im["three/addons/"]?.endsWith("/examples/jsm/"), "engine=webgpu includes 'three/addons/'");
  check(im["tsl-hex-tiling"]?.includes("external=three"), "engine=webgpu appends ?external=three to tsl-hex-tiling");

  const m = await postMcp("search_3d_index", { code_queries: ["tsl hex tiling"], engine: "webgpu", scope: "minimal" });
  check(
    JSON.stringify(m.suggested_importmap) === JSON.stringify(g.suggested_importmap),
    "GET and MCP suggested_importmap match identically for engine=webgpu"
  );
}

// 2. Wet asphalt puddles & rain ripples retrieval + importmap + seam warning when mixed with WebGPU TSL
{
  const w = await getJson("/api/search?code=wet%20asphalt%20puddles%20rain%20ripples&engine=three&scope=standard");
  const hits = w.capabilities_by_intent["wet asphalt puddles rain ripples"] || [];
  check(hits[0]?.id === "micro-wet-asphalt-puddle-shader", "wet asphalt puddles rain ripples top-1 is micro-wet-asphalt-puddle-shader");
  check(hits[0]?.verification === "visually_confirmed", "micro-wet-asphalt-puddle-shader is visually_confirmed");
  check(
    w.suggested_importmap?.imports?.["@ai3d/wet_asphalt_puddles"]?.includes("/kit/wet_asphalt_puddles.js"),
    "suggested_importmap includes @ai3d/wet_asphalt_puddles"
  );
  check(!hits.some((h) => h.id.includes("bottle")), "zero glass/bottle false positives on wet asphalt puddles");

  // micro-wet-asphalt-puddle-shader now supports WebGPU TSL parity -> zero webgl2_vs_webgpu seam when paired with tsl-hex-tiling!
  const mixOk = await getJson("/api/search?code=wet%20asphalt%20puddles,tsl%20hex%20tiling&engine=webgpu&scope=standard");
  check(
    !(mixOk.seam_warnings || []).some((s) => s.includes("webgl2_vs_webgpu")),
    "wet asphalt puddles (dual WebGL2+TSL) + tsl-hex-tiling emits zero webgl2_vs_webgpu conflict"
  );
  // Genuine WebGL2-only GTAOPass EffectComposer + WebGPU TSL hex tiling still emits SEAM [webgl2_vs_webgpu]
  const mixBad = await getJson("/api/search?code=gtaopass%20ambient%20occlusion,tsl%20hex%20tiling&engine=three&scope=standard");
  check(
    (mixBad.seam_warnings || []).some((s) => s.includes("webgl2_vs_webgpu")),
    "mixing WebGL2-only gtaopass with WebGPU TSL hex tiling emits SEAM [webgl2_vs_webgpu]"
  );
}

// 3. Strict verification-tier boundaries across all 8 v4.6.0 entries
{
  const index = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8"));
  const byId = new Map(index.map((n) => [n.id, n]));

  for (const id of ["tsl-hex-tiling-anti-repetition", "gaussian-splat-lite-streaming-3dgs", "sparkjs-radix-webgpu-3dgs"]) {
    check(byId.get(id)?.verification === "code_tested", `${id} upgraded to code_tested`);
  }
  for (const id of [
    "norio-vrm-game-starter-webgpu-bvh",
    "holtsetio-aurelia-webgpu-fauna",
    "freegame3d-cc0-game-assets-cli",
    "tangency-solidcraft-rust-cad-mcp",
    "claude-animation-skills-procedural-3d",
  ]) {
    check(byId.get(id)?.verification === "url_alive", `${id} preserved honestly at url_alive`);
  }
}

// 4. skill.md size & zero em-dash check
{
  const skillBytes = fs.statSync(path.join(PUBLIC_DIR, "skill.md")).size;
  check(skillBytes <= 5914, `skill.md remains compact (${skillBytes} <= 5914 B)`);
  const kitTxt = fs.readFileSync(path.join(PUBLIC_DIR, "kit", "wet_asphalt_puddles.js"), "utf8");
  check(!/\u2014/.test(kitTxt), "wet_asphalt_puddles.js has zero em dashes");
}

console.log(`ALL L005 v4.6.2 REGRESSION TESTS PASSED (${passed}/${passed} assertions).`);
