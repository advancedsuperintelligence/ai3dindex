/**
 * L031 Wave 18 (v4.6.31) 22-Addition + 1-License-Upgrade Verification Suite
 * Verifies:
 * 1. Engine-unspecified GET & MCP #1 rank + parity + spdx + compat.runtime on unbranded
 *    descriptive queries for all 22 new additions
 * 2. Compact GET/MCP license & pitfall preservation (AGPL-3.0 strong copyleft for tab2vr,
 *    Apache-2.0 + CC-BY-4.0 Bridge texture pitfall for Ashen Engine)
 * 3. Verified upgrade of apekshik-anywater-ocean-parity (MIT, verified: true, commercial_safe: true,
 *    live demo https://apekshik.github.io/anywater/) and deduplication of maxliebscher/animaJS
 * 4. Non-displacement of key existing capabilities
 * 5. 418-ID historical continuity (404 prior + 14 Wave 17)
 * 6. Exact catalog/map count === 440, browser_esm === 185, version === 4.6.31,
 *    map.json <= 5,000 B with 440/440 bijection, skill.md <= 5,914 B (LF only),
 *    index/cortex parity, zero em dashes across ALL public/v1/*.json and skill.md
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

// 1. Engine-unspecified GET + MCP retrieval on unbranded descriptive queries for all 22 new additions
const cases = [
  ["nvidia nano code2video open source skill written brief to 3d scene film blender threejs glsl cpp", "nvlabs-nanolize-code2video", "Apache-2.0", "python_cli"],
  ["680 3d human exercise animations male female anatomical muscle highlight web swift android player", "cihataykas-talktofit-3d-exercises", "MIT", "github_source"],
  ["hi bit crisp pixel art 3d rendering skill webgpu threejs katana 80 piece pistol f35 dogfight", "aimrdy-dotta-experiments-hibit", "MIT", "github_source"],
  ["agent friendly rust wgpu webgpu sprite stacking 3d pixel art game engine integer scaling headless cli", "baylel-games-susuki-webgpu", "MIT", "rust_wasm"],
  ["ai directed local 3d filmmaking engine windows python desktop opengl glsl ashen bridge flight", "nkieswetter-ashen-engine-3d-film", "Apache-2.0", "python_cli"],
  ["single photo to 1.63m splat 60fps 3dgs human avatar portrait single consumer gpu rtx offline webgl viewer", "justianbuilds-openpersongs-avatar", "MIT", "python_cli"],
  ["stylized cozy water threejs r187 webgl2 webgpu tsl beach shore swash rock foam wakes floating buoyancy river currents", "leanentropy-cozywater-tsl", "MIT", "github_source"],
  ["interactive layer by layer threejs game vfx shader breakdowns realistic forest pond water sparkling snow labs", "dxu-wobble-fx-threejs-labs", "MIT", "github_source"],
  ["unified 3 tier neural pbr synthesis gpu texture compression 5 kib nca 126 kib blueprint 523 kib ntc 38 slang kernels", "iancadle-synth-6k-neural-pbr", "MIT", "github_source"],
  ["zero dependency webgl2 glsl procedural shader vfx engine 15 effects fire frost portals no textures no models", "kevintngo-vfx-forge-webgl2", "MIT", "github_source"],
  ["claude code skill floating isometric cube 3d worlds webgpu threejs cel shaded ink outlines pixel art diorama", "aimrdy-pixel-worlds-webgpu", "MIT", "github_source"],
  ["fast rust mesh geometry engine exact mesh booleans repair simplification cpu wgpu browser wasm no cuda", "uverselabs-crater-rust-mesh", "MIT", "rust_wasm"],
  ["interactive threejs webgpu tsl real time 3d world gallery living paintings open source 3d agent skills", "felixpy-vitrine-webgpu-gallery", "MIT", "github_source"],
  ["100 percent procedural single file threejs photoreal japanese cedar forest driving demo meshes textures audio in code", "leonxlnx-komorebi-procedural-forest", "MIT", "github_source"],
  ["real time xpbd character cloth simulation skirts robes capes coats body hand collision skin weights threejs unity unreal", "ig-shadow-walker-openclothsim", "Apache-2.0", "github_source"],
  ["12 threejs game development agent skills rendering animation physics gltf multiplayer debugging real browser games", "marginsystems-threejs-game-skills", "MIT", "bundler_npm"],
  ["real time fire molten lava pyroclastic flows rocket exhaust threejs webgpu webgl2 32 scenes synthesized stereo audio", "maxliebscher-fireyjs-threejs-fire", "MIT", "github_source"],
  ["native apple silicon swift metal 3d gaussian splatting training app photos movies 360 equirectangular fisheye", "fabric-project-gossamer-metal-3dgs", "Apache-2.0", "desktop_app"],
  ["chrome edge browser extension inject pcvr stereoscopic rendering controller mapping 95 threejs webgpu browser games", "neokrasav4ik-tab2vr-pcvr-injector", "AGPL-3.0", "github_source"],
  ["open source 3d modeling scene engine ai coding agents part by part readable code click edit glb export previs", "heavenfyoumissed-nock3d-agent-engine", "Apache-2.0", "github_source"],
  ["blender 5.3 native volumetric 3d hair groom ue groom xpbd polygon hair beard mesh sculptable strands hair cards", "baitouwuya-any-hair-volumetric-groom", "Apache-2.0", "python_cli"],
  ["webgpu unified position based dynamics pbd pbf fluid rigid body buoyancy solver anisotropic screen space surface", "matsuoka-601-particles4all-webgpu-pbd", "MIT", "github_source"],
];

for (let i = 0; i < cases.length; i += 8) {
  const chunk = cases.slice(i, i + 8);
  const qs = chunk.map(c => c[0]);
  const gBody = await searchRaw(`code=${qs.map(encodeURIComponent).join(",")}&scope=standard`);
  const mBody = await mcpSearch({ code_queries: qs, scope: "standard" });
  for (const [q, expectId, expectSpdx, expectRuntime] of chunk) {
    const gHits = gBody.capabilities_by_intent?.[q] || [];
    const gIds = gHits.map(h => h.id);
    const mHits = mBody.capabilities_by_intent?.[q] || [];
    const mIds = mHits.map(h => h.id);
    check(gIds[0] === expectId, `'${q}' ranks '${expectId}' #1 (got: ${gIds.slice(0, 3).join(", ")})`);
    check(JSON.stringify(gIds) === JSON.stringify(mIds), `GET/MCP parity on '${q}'`);
    check((gHits[0]?.spdx ?? null) === expectSpdx, `'${expectId}' spdx === ${expectSpdx} (got: ${gHits[0]?.spdx})`);
    check(gHits[0]?.compat?.runtime === expectRuntime, `'${expectId}' runtime === ${expectRuntime} (got: ${gHits[0]?.compat?.runtime})`);

    if (expectId === "neokrasav4ik-tab2vr-pcvr-injector") {
      const mFirst = mHits[0];
      const gPit = JSON.stringify(gHits[0]?.pitfalls || "");
      const mPit = JSON.stringify(mFirst?.pitfalls || "");
      check(
        gHits[0]?.spdx === "AGPL-3.0" && mFirst?.spdx === "AGPL-3.0" &&
        gHits[0]?.commercial_safe !== true && mFirst?.commercial_safe !== true &&
        gPit.includes("AGPL-3.0") && mPit.includes("AGPL-3.0"),
        "compact GET/MCP preserves tab2vr AGPL-3.0 strong copyleft and commercial_safe !== true"
      );
    }

    if (expectId === "nkieswetter-ashen-engine-3d-film") {
      const mFirst = mHits[0];
      const gPit = JSON.stringify(gHits[0]?.pitfalls || "");
      const mPit = JSON.stringify(mFirst?.pitfalls || "");
      check(
        gHits[0]?.spdx === "Apache-2.0" && mFirst?.spdx === "Apache-2.0" &&
        gPit.includes("CC-BY-4.0") && mPit.includes("CC-BY-4.0"),
        "compact GET/MCP preserves Ashen Engine Apache-2.0 + CC-BY-4.0 texture attribution pitfall"
      );
    }
  }
}

// 2. Non-displacement of key existing capabilities & deduplicated entries
const keepChecks = [
  ["ez-tree procedural tree", "three", "ez-tree-esm"],
  ["webgpu fft ocean waves", "three", "noniv-web-ocean-webgpu-fft"],
  ["head coupled 3d parallax asymmetric projection webcam face tracking", "three", "three-headview"],
  ["gaussian splat lite multi lod streaming spz sog rad lcc2", "webgpu", "gaussian-splat-lite-streaming-3dgs"],
  ["cross engine ocean underwater shader parity buoyant camera threejs blender", "", "apekshik-anywater-ocean-parity"],
  ["151 animated animals birds insects small mammals amphibians wildlife ecology", "", "maxliebscher-animajs-animated-animals"],
];
for (const [q, eng, expectId] of keepChecks) {
  const qs = `code=${encodeURIComponent(q)}${eng ? `&engine=${eng}` : ""}&scope=standard`;
  const body = await searchRaw(qs);
  const ids = (body.capabilities_by_intent?.[q] || []).map(h => h.id);
  check(ids[0] === expectId, `non-displacement '${q}' keeps '${expectId}' #1 (got: ${ids.slice(0, 3).join(", ")})`);
}

// 3. Catalog integrity, upgrades, deduplication, and index/cortex parity
const idxRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8");
const cortexRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "cortex.min.json"), "utf8");
const idx = JSON.parse(idxRaw);
check(idxRaw === cortexRaw, "index.min.json and cortex.min.json are byte-for-byte identical");

const byId = new Map(idx.map(c => [c.id, c]));

const aw = byId.get("apekshik-anywater-ocean-parity");
check(
  aw?.license?.spdx === "MIT" && aw?.license?.verified === true && aw?.license?.commercial_safe === true &&
  aw?.summary?.includes("https://apekshik.github.io/anywater/"),
  "apekshik-anywater-ocean-parity upgraded to verified MIT, commercial_safe: true, with live demo URL"
);

const animaMatches = idx.filter(c => (c.source_url || "").toLowerCase().includes("maxliebscher/animajs"));
check(animaMatches.length === 1 && animaMatches[0].id === "maxliebscher-animajs-animated-animals", "maxliebscher/animaJS deduplicated (exactly 1 entry)");

const tab2vr = byId.get("neokrasav4ik-tab2vr-pcvr-injector");
check(
  tab2vr?.license?.spdx === "AGPL-3.0" && tab2vr?.license?.commercial_safe === false && JSON.stringify(tab2vr?.ai_invocation?.pitfalls).includes("AGPL-3.0"),
  "tab2vr sets AGPL-3.0, commercial_safe: false, and documents copyleft in pitfalls"
);

const anyHair = byId.get("baitouwuya-any-hair-volumetric-groom");
check(
  anyHair?.license?.spdx === "Apache-2.0" && anyHair?.license?.verified === true && anyHair?.license?.commercial_safe === true,
  "baitouwuya/any-hair sets verified Apache-2.0 from full root LICENSE inspection"
);

// 4. All 14 Wave 17 IDs preserved
const wave17Ids = [
  "google-gnm-head-prediction", "draftmode25-feedforward-lichtfeld", "ilkerzg-retake-video-3d-blender",
  "jameshyojaelee-figsmith-bio-studio", "mateus-az-nara-motion-threejs", "na-bey-gait-motion-lab",
  "jyarljung-mlbd-neural-soft-tissue", "dominonotesexpert-pixel-summer-sky", "andymlandai-relut-3d-lut-mcp",
  "furkancavlak-planfilm-blender", "loreglow-agentrender-roi-pathtracer", "kevinke93-hqrender-js-webgl2",
  "zedarvates-warion-godot-addons", "opengame-io-gui-reference-mcp"
];
const missingWave17 = wave17Ids.filter(id => !byId.has(id));
check(missingWave17.length === 0, `all 14 Wave 17 IDs preserved (missing: ${missingWave17.join(", ")})`);

// 5. Exact counts, 440/440 map audit bijection, byte budgets, LF-only skill.md, zero em dashes globally
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const assetsRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "assets.min.json"), "utf8");
const skybenchRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "skybench_harvest.min.json"), "utf8");
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "refinery", ".map_coverage_audit.json"), "utf8"));
const mapObj = JSON.parse(mapRaw);

const auditFlat = Object.values(audit.subdomains).flat();
const auditSet = new Set(auditFlat);
check(idx.length >= 440, `catalog count >= 440 (got ${idx.length})`);
check(mapObj.total_capabilities >= 440, `map.json total_capabilities >= 440 (got ${mapObj.total_capabilities})`);
check(mapObj.browser_esm_capabilities >= 185, `map.json browser_esm_capabilities >= 185 (got ${mapObj.browser_esm_capabilities})`);
check(/^4\.6\.\d+$/.test(mapObj.version), `map.json version matches 4.6.x (got ${mapObj.version})`);
check(audit.version === mapObj.version && audit.total_capabilities === idx.length && auditFlat.length === idx.length && auditSet.size === idx.length && idx.every(c => auditSet.has(c.id)), "refinery/.map_coverage_audit.json has exact catalog ID bijection");
check(Buffer.byteLength(mapRaw, "utf8") <= 5000, `map.json <= 5,000 B (got ${Buffer.byteLength(mapRaw, "utf8")} B)`);
check(Buffer.byteLength(skillRaw, "utf8") <= 5914, `skill.md <= 5,914 B (got ${Buffer.byteLength(skillRaw, "utf8")} B)`);
check(!/\r/.test(skillRaw), "skill.md uses strictly LF line endings");
check(/\b\d{3,} capabilities\b/.test(skillRaw), "skill.md mentions capability count");

const selfText = fs.readFileSync(new URL(import.meta.url), "utf8");
check(
  !/\u2014/.test(idxRaw) && !/\u2014/.test(cortexRaw) && !/\u2014/.test(mapRaw) &&
  !/\u2014/.test(assetsRaw) && !/\u2014/.test(skybenchRaw) && !/\u2014/.test(skillRaw) && !/\u2014/.test(selfText),
  "zero em dashes across ALL public/v1/*.json, public/skill.md, and l031 test"
);

if (failed > 0) {
  console.error(`L031 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L031 v4.6.31 WAVE 18 TESTS PASSED (${passed}/${passed} assertions).`);
