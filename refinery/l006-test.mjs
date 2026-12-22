/**
 * A3D46-L006 / v4.6.3 Adversarial Cross-Engine, Negation & TSL Parity Regression Suite
 * Exercises all 10 adversarial queries from A3D46-G011 against staged public/_worker.js.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "public");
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

// 1. P1: WebGPU non-repeating wet asphalt puddles + raindrop ripples -> TSL importmap & zero webgl2_vs_webgpu seam
{
  const j = await getJson("/api/search?code=tsl%20hex%20tiling,wet%20asphalt%20puddles%20raindrop%20ripples&engine=webgpu&scope=standard");
  const im = j.suggested_importmap?.imports || {};
  check(im["three"]?.endsWith("/three.webgpu.js"), "P1 maps three -> three.webgpu.js");
  check(Boolean(im["@ai3d/wet_asphalt_puddles_tsl"]), "P1 includes @ai3d/wet_asphalt_puddles_tsl in suggested_importmap");
  check(Boolean(im["tsl-hex-tiling"]), "P1 includes tsl-hex-tiling in suggested_importmap");
  check(!(j.seam_warnings || []).some((s) => s.includes("webgl2_vs_webgpu")), "P1 emits zero webgl2_vs_webgpu conflict");
}

// 2. P2: Mobile 60fps instanced pine forest + wind sway + LOD
{
  const j = await getJson("/api/search?code=mobile%2060fps%20sunlit%20instanced%20pine%20forest%20wind%20sway%20distance%20lod&engine=three&scope=standard");
  const ids = (j.capabilities_by_intent["mobile 60fps sunlit instanced pine forest wind sway distance lod"] || []).map((c) => c.id);
  check(ids.includes("three-ez-instanced-mesh2-bvh") || ids.includes("smartimposter-octahedral"), "P2 ranks instanced/imposter LOD foliage");
}

// 3. P3: First-person crouch/jump/stairs capsule collision WITHOUT physics WASM (engine=three) -> vanilla three-mesh-bvh beats R3F bundler_npm!
{
  const j = await getJson("/api/search?code=first%20person%20indoor%20crouch%20jump%20stairs%20capsule%20collision%20without%20physics%20wasm&engine=three&scope=standard");
  const hits = j.capabilities_by_intent["first person indoor crouch jump stairs capsule collision without physics wasm"] || [];
  check(hits.length > 0, "P3 returns non-empty hits");
  check(hits[0].compat?.runtime === "browser_esm" && hits[0].compat?.init !== "async_wasm", `P3 top-1 is non-WASM browser_esm (got ${hits[0]?.id} ${hits[0]?.compat?.runtime}/${hits[0]?.compat?.init})`);
  check(hits[0].id === "three-mesh-bvh", `P3 top-1 is three-mesh-bvh (got ${hits[0]?.id})`);

  // Verify engine=r3f still ranks R3F controller when explicitly requested!
  const jR3f = await getJson("/api/search?code=first%20person%20character%20controller%20capsule%20collision&engine=r3f&scope=standard");
  const r3fHits = jR3f.capabilities_by_intent["first person character controller capsule collision"] || [];
  check(r3fHits[0]?.compat?.runtime === "bundler_npm", `engine=r3f preserves bundler_npm top-1 (got ${r3fHits[0]?.id})`);
}

// 4. P4: Non-porous brushed chrome rain guidance
{
  const j = await getJson("/api/search?code=pbr%20brushed%20chrome%20hood%20sliding%20rain%20streaks&engine=three&scope=ambitious");
  const hit = (j.capabilities_by_intent["pbr brushed chrome hood sliding rain streaks"] || [])[0];
  check(hit?.id === "micro-wet-asphalt-puddle-shader", "P4 retrieves wet puddle/rain shader");
  check(hit?.pitfalls?.some((p) => p.includes("wetDarkening: 0")), "P4 pitfall warns to set wetDarkening: 0 on non-porous metals");
}

// 5. P5: Single-file offline HTML GLB viewer
{
  const j = await getJson("/api/search?code=single-file%20offline%20html%20glb%20viewer%20orbit%20controls%20studio%20lighting&engine=three&scope=standard");
  const ids = (j.capabilities_by_intent["single-file offline html glb viewer orbit controls studio lighting"] || []).map((c) => c.id);
  check(ids.includes("micro-single-file-html-packaging"), "P5 retrieves micro-single-file-html-packaging");
}

// 6. N1: Babylon.js WebGPU fluid buoyancy MUST NOT emit three@0.187.0 importmap
{
  const j = await getJson("/api/search?code=babylonjs%20webgpu%20compute%20fluid%20buoyancy%20wgsl%20heightfield&engine=babylon&scope=standard");
  const im = j.suggested_importmap?.imports || {};
  check(!im["three"] && !im["three/webgpu"] && !im["three/tsl"], "N1 engine=babylon emits zero Three.js importmap entries");
  const ids = Object.values(j.capabilities_by_intent || {}).flat().map((c) => c.id);
  check(ids[0]?.includes("babylon"), `N1 top-1 is Babylon capability (got ${ids[0]})`);
}

// 7. N2: Commercial zero-attribution rigged anime GLB from Sketchfab (cc0=1) -> honest empty asset result
{
  const j = await getJson("/api/search?assets=commercial%20game%20ready%20rigged%20anime%20protagonist%20glb%20sketchfab%20zero%20attribution&cc0=1&scope=standard");
  const assets = Object.values(j.assets_by_query || {}).flat();
  check(assets.length === 0, "N2 returns honest empty result (zero CC-BY or unverified leak)");
}

// 8. N3: Explicit 'without webgpu' constraint suppresses WebGPU-only capabilities
{
  const j = await getJson("/api/search?code=gaussian%20splat%20walkthrough%20without%20webgpu&engine=three&scope=standard");
  const hits = j.capabilities_by_intent["gaussian splat walkthrough without webgpu"] || [];
  check(hits.length > 0 && hits[0].compat?.renderer !== "webgpu", `N3 'without webgpu' ranks non-WebGPU-only splat renderer #1 (got ${hits[0]?.id} ${hits[0]?.compat?.renderer})`);
}

// 9. N4: Cross-modal audio vs GLB token collision
{
  const j = await getJson("/api/search?code=procedural%20engine%20exhaust%20sound%20metallic%20crash%20audio&assets=procedural%20engine%20exhaust%20sound%20metallic%20crash%20audio%20texture%20glb&engine=three&scope=standard");
  const caps = Object.values(j.capabilities_by_intent || {}).flat().map((c) => c.id);
  const assets = Object.values(j.assets_by_query || {}).flat();
  check(caps.some((id) => id.includes("zzfx") || id.includes("audio")), "N4 routes code intent to procedural audio");
  check(assets.length === 0, "N4 avoids false-positive GLB assets on audio-only tokens");
}

// 10. Hard exclusion constraints (Codex R010): prohibited highest-scoring, prohibited sole candidate, non-R3F npm under 'no r3f', and GET/MCP parity
{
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
    return JSON.parse((await res.json()).result.content[0].text);
  }

  // 10a. Prohibited highest-scoring candidate (Rapier3D is async_wasm -> hard-excluded by 'without wasm')
  const gNoWasm = await getJson("/api/search?code=rapier3d%20physics%20collision%20without%20wasm&engine=three&scope=standard");
  const mNoWasm = await postMcp("search_3d_index", { code_queries: ["rapier3d physics collision without wasm"], engine: "three", scope: "standard" });
  const gNoWasmHits = gNoWasm.capabilities_by_intent["rapier3d physics collision without wasm"] || [];
  const mNoWasmHits = mNoWasm.capabilities_by_intent["rapier3d physics collision without wasm"] || [];
  check(!gNoWasmHits.some((h) => h.compat?.init === "async_wasm"), "10a GET 'without wasm' hard-excludes async_wasm top scorer (rapier3d)");
  check(JSON.stringify(gNoWasmHits.map((h) => h.id)) === JSON.stringify(mNoWasmHits.map((h) => h.id)), "10a GET/MCP parity on prohibited highest-scoring candidate");

  // 10b. Prohibited sole candidate (manifold-3d is async_wasm -> honest empty result!)
  const gSole = await getJson("/api/search?code=manifold-3d%20without%20wasm&engine=three&scope=standard");
  const mSole = await postMcp("search_3d_index", { code_queries: ["manifold-3d without wasm"], engine: "three", scope: "standard" });
  const gSoleHits = gSole.capabilities_by_intent["manifold-3d without wasm"] || [];
  const mSoleHits = mSole.capabilities_by_intent["manifold-3d without wasm"] || [];
  check(gSoleHits.length === 0 && mSoleHits.length === 0, "10b 'manifold-3d without wasm' returns honest empty result on both GET and MCP");

  // 10c. 'without r3f' hard-excludes R3F (@react-three/*) while PRESERVING compatible non-R3F bundler_npm packages (norio-vrm-game-starter-webgpu-bvh)!
  const gNoR3f = await getJson("/api/search?code=vrm%20game%20starter%20three-mesh-bvh%20controller%20without%20r3f&engine=three&scope=standard");
  const mNoR3f = await postMcp("search_3d_index", { code_queries: ["vrm game starter three-mesh-bvh controller without r3f"], engine: "three", scope: "standard" });
  const gNoR3fIds = (gNoR3f.capabilities_by_intent["vrm game starter three-mesh-bvh controller without r3f"] || []).map((h) => h.id);
  const mNoR3fIds = (mNoR3f.capabilities_by_intent["vrm game starter three-mesh-bvh controller without r3f"] || []).map((h) => h.id);
  check(gNoR3fIds.includes("norio-vrm-game-starter-webgpu-bvh"), `10c 'without r3f' preserves compatible non-R3F npm package (got ${gNoR3fIds.join(",")})`);
  check(!gNoR3fIds.includes("pmndrs-ecctrl-character-controller"), "10c 'without r3f' excludes R3F controller");
  check(JSON.stringify(gNoR3fIds) === JSON.stringify(mNoR3fIds), "10c GET/MCP parity on non-R3F npm preservation");

  // 10d. 'without bundler' DOES exclude bundler_npm packages (distinct from 'without r3f')
  const gNoBundler = await getJson("/api/search?code=vrm%20game%20starter%20three-mesh-bvh%20controller%20without%20bundler&engine=three&scope=standard");
  const gNoBundlerIds = (gNoBundler.capabilities_by_intent["vrm game starter three-mesh-bvh controller without bundler"] || []).map((h) => h.id);
  check(!gNoBundlerIds.includes("norio-vrm-game-starter-webgpu-bvh"), "10d 'without bundler' excludes bundler_npm package");
}

// 11. TSL kit hygiene + v4.6.4 zero jsDelivr /gh/ 403 asset URLs check
{
  const tslTxt = fs.readFileSync(path.join(PUBLIC_DIR, "kit", "wet_asphalt_puddles_tsl.js"), "utf8");
  check(!/\u2014/.test(tslTxt), "wet_asphalt_puddles_tsl.js has zero em dashes");
  const assetsRaw = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, "v1", "assets.min.json"), "utf8"));
  const assetsList = Array.isArray(assetsRaw) ? assetsRaw : (assetsRaw.assets || []);
  const leftoverJsdGh = assetsList.filter((a) => String(a.u || a.url || "").includes("cdn.jsdelivr.net/gh/"));
  check(leftoverJsdGh.length === 0, `zero cdn.jsdelivr.net/gh/ asset URLs remain in assets.min.json (got ${leftoverJsdGh.length})`);
  const ferrari = assetsList.find((a) => String(a.id || "").includes("ferrari"));
  check(
    String(ferrari?.u || "").startsWith("https://raw.githubusercontent.com/mrdoob/three.js/r187/"),
    `ferrari.glb migrated to raw.githubusercontent.com (${ferrari?.u})`
  );
}

// 12. Offline /api/ph-gltf/ GET vs HEAD parity (success 200, missing 404, upstream error 502)
{
  const origFetch = globalThis.fetch;
  const origCaches = globalThis.caches;
  const memCache = new Map();
  globalThis.caches = {
    default: {
      async match(req) {
        const hit = memCache.get(typeof req === "string" ? req : req.url);
        return hit ? hit.clone() : undefined;
      },
      async put(req, res) {
        memCache.set(typeof req === "string" ? req : req.url, res.clone());
      },
    },
  };
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u === "https://api.polyhaven.com/files/ok_chair") {
      return new Response(
        JSON.stringify({ gltf: { "1k": { gltf: { url: "https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/ok_chair/ok_chair_1k.gltf", include: {} } } } }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    if (u === "https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/ok_chair/ok_chair_1k.gltf") {
      return new Response(
        JSON.stringify({ asset: { version: "2.0" }, buffers: [{ uri: "ok_chair.bin", byteLength: 16 }], images: [{ uri: "textures/ok_chair_diff_1k.jpg" }] }),
        { status: 200, headers: { "Content-Type": "model/gltf+json" } }
      );
    }
    if (u === "https://api.polyhaven.com/files/missing_prop") {
      return new Response("Not Found", { status: 404 });
    }
    if (u === "https://api.polyhaven.com/files/upstream_fail") {
      return new Response(
        JSON.stringify({ gltf: { "1k": { gltf: { url: "https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/upstream_fail/upstream_fail_1k.gltf", include: {} } } } }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    return new Response("Upstream Gateway Error", { status: 502 });
  };
  try {
    for (const [slug, expectStatus] of [["ok_chair.gltf", 200], ["missing_prop.gltf", 404], ["upstream_fail.gltf", 502]]) {
      const gRes = await worker.fetch(new Request(`https://ai3dindex.advancedsuperintelligence.workers.dev/api/ph-gltf/${slug}`, { method: "GET" }), env, {});
      const hRes = await worker.fetch(new Request(`https://ai3dindex.advancedsuperintelligence.workers.dev/api/ph-gltf/${slug}`, { method: "HEAD" }), env, {});
      const gBody = await gRes.text();
      const hBody = await hRes.text();
      check(gRes.status === expectStatus && hRes.status === expectStatus, `ph-gltf ${slug}: GET (${gRes.status}) and HEAD (${hRes.status}) both return ${expectStatus}`);
      check(gRes.headers.get("Access-Control-Allow-Origin") === "*" && hRes.headers.get("Access-Control-Allow-Origin") === "*", `ph-gltf ${slug}: GET and HEAD both carry CORS *`);
      check(hBody.length === 0, `ph-gltf ${slug}: HEAD body is empty (len=${hBody.length})`);
      if (expectStatus === 200) {
        check(gBody.includes("https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/ok_chair/ok_chair.bin"), "ph-gltf 200 GET rewrites relative buffer URI to absolute Poly Haven URL");
      }
    }
  } finally {
    globalThis.fetch = origFetch;
    globalThis.caches = origCaches;
  }
}

console.log(`ALL L006 v4.6.3 ADVERSARIAL & TSL PARITY TESTS PASSED (${passed}/${passed} assertions).`);
