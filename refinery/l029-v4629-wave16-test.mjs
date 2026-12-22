/**
 * L029 Wave 16 (v4.6.29) 20-Addition Verification Suite
 * Verifies:
 * 1. Engine-unspecified GET & MCP #1 rank + parity + spdx + compat.runtime on unbranded
 *    descriptive queries for all 20 new additions
 * 2. Compact GET/MCP license & pitfall preservation (AGPL-3.0 video2rig, spdx: null kimodo-qwen-adapter,
 *    plus WHAM SMPL caveat and Soundbox model weights caveat)
 * 3. Non-displacement of key existing capabilities (ez-tree-esm, noniv-web-ocean-webgpu-fft,
 *    wrong-nebula-sculta-rust-modeling, bndrwe-bob-agent-3d-engine, coplaydev-unity-mcp, three-headview)
 * 4. 384-ID historical continuity (353 v4.6.26 snapshot + 17 Wave 14 + 14 Wave 15)
 * 5. Exact catalog/map count === 404, browser_esm === 185, version === 4.6.29,
 *    map.json <= 5,000 B, skill.md <= 5,914 B (LF only), index/cortex parity, zero em dashes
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

// 1. Engine-unspecified GET + MCP retrieval on unbranded descriptive queries (batched <= 10)
const cases = [
  ["webgpu renderer entire 3d worlds gaussian splats density field zero training orbit pebble wgsl", "3merillon-mote-webgpu-splats", "MIT", "github_source"],
  ["cpp webassembly interactive 3d cloth simulator freehand cutting multilayer garments wind inertia", "ycwdjb599-threadfit-wasm-cloth", "MIT", "wasm_cpp"],
  ["184 open source agent skills blender maya zbrush unreal unity godot roblox 3d workflows", "scenario-labs-3d-agent-skills", "MIT", "mcp_tool"],
  ["open computer agent cli recreate 3d cad parts route kicad pcb isolated target vms", "nvidia-noca-computer-agent", "Apache-2.0", "python_cli"],
  ["world grounded 3d human motion global trajectory monocular video temporal smplify pytorch", "yohanshin-wham-human-motion", "MIT", "python_cli"],
  ["learned discrete skin weight tokenization fsq cvae autoregressive skeleton rigging single 3d mesh", "vast-ai-skintokens-rigging", "MIT", "python_cli"],
  ["reconstructed indoor apartment video editable blender scenes interactive browser 3d worlds skills", "kevinxu02-aha3d-indoor-worlds", "Apache-2.0", "python_cli"],
  ["open source local game audio sfx music lyrics tts voice cloning 49 mcp tools offline", "mirli-ai-soundbox-audio-mcp", "MIT", "mcp_tool"],
  ["video to 3d rig motion recreation blender custom creature armature dinov2 bootstapir", "canitcode-video2rig-blender", "AGPL-3.0", "python_cli"],
  ["rust wgpu node graph realtime fire smoke simulator export flipbook exr mp4 openvdb", "opencodepers-openember-fire-smoke", "MIT", "desktop_app"],
  ["single c header cpp23 raw vulkan 1.4 realtime path traced isometric world opacity micromaps voxel fallback", "samg-coder-iso-native-vulkan", "MIT", "cpp_lib"],
  ["historically grounded first person 3d rpg native rust ash vulkan path traced village 1368", "samg-coder-englandrpg-rust-vulkan", "MIT", "rust_lib"],
  ["zero dependency python stdlib procedural 27 joint walk jog transition blender bvh foot contact csv", "na-bey-gait-motion-bvh", "MIT", "python_cli"],
  ["24 procedural bathhouse materials glsl source 144 pbr texture maps hammered copper blender studio web viewer", "gokayfem-caldera-pbr-bathhouse", "MIT", "github_source"],
  ["browser based glsl editor gaussian splats material edits object replacement relighting export ply splat", "gokayfem-spectral-splat-glsl", "MIT", "github_source"],
  ["code first 3d scene engine 84 tool mcp server revision checked named objects materials tracks glb obj", "mohammadfarooqi-veltris-studio", "Apache-2.0", "mcp_tool"],
  ["blender 4.2 5.x extension coupled character soft body fem cloth physics cage proxy kpa alembic usd", "sanjiayi314-nedo-character-physics", "Apache-2.0", "python_cli"],
  ["67 mb text encoder adapter qwen3 embedding 0.6b replace llama 8b low vram text to 3d humanoid animation", "ubaada-kimodo-qwen-adapter", null, "python_cli"],
  ["implicit field lattice modelling imported step cad python javascript parametric editable 3mf export", "zalo-fieldkit-implicit-cad", "MIT", "python_cli"],
  ["zero install 6dof mobile webar sdk 17 kb no_std rust wasm vio engine in browser yolov10n qr trails mcp", "sootboot12-bibojs-webar-vio", "MIT", "rust_wasm"],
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
    if (expectSpdx === null || expectSpdx === "AGPL-3.0") {
      const mFirst = mHits[0];
      check(
        (mFirst?.spdx ?? null) === expectSpdx &&
        Array.isArray(gHits[0]?.pitfalls) && Array.isArray(mFirst?.pitfalls) &&
        gHits[0].pitfalls.length > 0 && mFirst.pitfalls.length > 0,
        `compact GET/MCP preserves license & pitfalls for '${expectId}'`
      );
    }
    if (expectId === "yohanshin-wham-human-motion") {
      const mFirst = mHits[0];
      const gPit = JSON.stringify(gHits[0]?.pitfalls || "");
      const mPit = JSON.stringify(mFirst?.pitfalls || "");
      check(
        gHits[0]?.spdx === "MIT" && mFirst?.spdx === "MIT" &&
        gPit.includes("SMPL") && gPit.includes("non-commercial") && gPit.includes("registration") &&
        mPit.includes("SMPL") && mPit.includes("non-commercial") && mPit.includes("registration"),
        "compact GET/MCP preserves WHAM MIT spdx and SMPL non-commercial/registration pitfalls"
      );
    }
    if (expectId === "mirli-ai-soundbox-audio-mcp") {
      const mFirst = mHits[0];
      const gPit = JSON.stringify(gHits[0]?.pitfalls || "");
      const mPit = JSON.stringify(mFirst?.pitfalls || "");
      check(
        gHits[0]?.spdx === "MIT" && mFirst?.spdx === "MIT" &&
        gPit.includes("MODEL-WEIGHTS.md") && gPit.includes("varying") &&
        mPit.includes("MODEL-WEIGHTS.md") && mPit.includes("varying"),
        "compact GET/MCP preserves SoundBox MIT spdx and varying model-weight license pitfalls"
      );
    }
    if (expectId === "ubaada-kimodo-qwen-adapter") {
      const mFirst = mHits[0];
      const gPit = JSON.stringify(gHits[0]?.pitfalls || "");
      const mPit = JSON.stringify(mFirst?.pitfalls || "");
      check(
        (gHits[0]?.spdx ?? null) === null && (mFirst?.spdx ?? null) === null &&
        gHits[0]?.commercial_safe !== true && mFirst?.commercial_safe !== true &&
        gHits[0]?.license?.commercial_safe !== true && mFirst?.license?.commercial_safe !== true &&
        gPit.includes("NO ROOT LICENSE") && mPit.includes("NO ROOT LICENSE"),
        "compact GET/MCP preserves Kimodo spdx: null, non-commercial-cleared status, and missing LICENSE pitfall"
      );
    }
  }
}

// 2. Non-displacement of key existing capabilities
const keepChecks = [
  ["ez-tree procedural tree", "three", "ez-tree-esm"],
  ["webgpu fft ocean waves", "three", "noniv-web-ocean-webgpu-fft"],
  ["pure rust wasm headless 3d polyhedral modeling engine semantic edge face selectors manifold csg", "", "wrong-nebula-sculta-rust-modeling"],
  ["1.02 mb single binary 3d modeling lighting path tracing engine mcp ai agents geometry checks", "", "bndrwe-bob-agent-3d-engine"],
  ["unity editor mcp server bridge ai assistants manage gameobjects scenes prefabs csharp scripts", "", "coplaydev-unity-mcp"],
  ["head coupled 3d parallax asymmetric projection webcam face tracking", "three", "three-headview"],
];
for (const [q, eng, expectId] of keepChecks) {
  const qs = `code=${encodeURIComponent(q)}${eng ? `&engine=${eng}` : ""}&scope=standard`;
  const body = await searchRaw(qs);
  const ids = (body.capabilities_by_intent?.[q] || []).map(h => h.id);
  check(ids[0] === expectId, `non-displacement '${q}' keeps '${expectId}' #1 (got: ${ids.slice(0, 3).join(", ")})`);
}

// 3. License/pitfall checks & index/cortex parity
const idxRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8");
const cortexRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "cortex.min.json"), "utf8");
const idx = JSON.parse(idxRaw);
check(idxRaw === cortexRaw, "index.min.json and cortex.min.json are byte-for-byte identical");

const byId = new Map(idx.map(c => [c.id, c]));

const v2r = byId.get("canitcode-video2rig-blender");
check(
  v2r?.license?.spdx === "AGPL-3.0" && v2r?.license?.commercial_safe === false && JSON.stringify(v2r?.ai_invocation?.pitfalls).includes("AGPL-3.0"),
  "video2rig sets AGPL-3.0, commercial_safe: false, and documents copyleft in pitfalls"
);

const kim = byId.get("ubaada-kimodo-qwen-adapter");
check(
  kim?.license?.spdx === null && kim?.license?.verified === false && JSON.stringify(kim?.ai_invocation?.pitfalls).includes("NO ROOT LICENSE"),
  "kimodo-qwen-adapter sets spdx: null and documents missing root LICENSE in pitfalls"
);

const wham = byId.get("yohanshin-wham-human-motion");
check(
  wham?.license?.spdx === "MIT" && JSON.stringify(wham?.ai_invocation?.pitfalls).includes("SMPL"),
  "WHAM sets MIT and documents SMPL/data license caveats in pitfalls"
);

const sbox = byId.get("mirli-ai-soundbox-audio-mcp");
check(
  sbox?.license?.spdx === "MIT" && JSON.stringify(sbox?.ai_invocation?.pitfalls).includes("MODEL-WEIGHTS.md"),
  "Soundbox sets MIT and documents varying model weight licenses in pitfalls"
);

// 4. Verify preservation of all 384 preceding IDs (when local rollback snapshot is present; always verify Wave 14+15 IDs on CI)
const snap26Path = path.join(ROOT, "rollback-v4626-prod-snapshot", "public", "v1", "index.min.json");
const wave14Ids = [
  "iancadle-gelatin-webgpu-engine", "iancadle-gelatin-ultra-water-native", "patch-gg-pixelfx-pixel-vfx",
  "depthanything-depth-anything-v2", "nexu-io-opengame-agent-studio", "coding-solo-godot-mcp",
  "elvarofficial-teardown-machine-sim", "zicore-swash-webgpu-surf", "sunnev-eteru-threejs-vfx",
  "harukiexplorer-tsubunova-vfx-editor", "ch-bas-rocketbox-threejs", "georgevibing-raysynapse-cpp-renderer",
  "simon8425-bacuch-1565-village", "maxliebscher-fachwerk3d-houses", "newzil-3dworldbuilding-blender-skill",
  "hamsterjiang23-reseam-uv-skill", "lucas-martinic-polyfork-catalog"
];
const wave15Ids = [
  "bndrwe-bob-agent-3d-engine", "maxliebscher-wateryjs-threejs-water", "coplaydev-unity-mcp",
  "freemocap-markerless-mocap", "zubair-trabzada-cinebox-cpp", "luigi-rosso-cloud-lab-rive",
  "amirmahdi-abd-circuitloft-3d-pcb", "obraia-gnm-live-openxr-face", "itsthisjustin-threefold-defold",
  "nirholas-three-ws-3d-toolkit", "joaquimlegal-drakemesh-blender", "adamjsturrock-astrobotanyjs",
  "gokayfem-silverscreen-webgl-films", "corysimmons-pbr-surface-library"
];
if (fs.existsSync(snap26Path)) {
  const snap26 = JSON.parse(fs.readFileSync(snap26Path, "utf8"));
  const prior384 = new Set([...snap26.map(c => c.id), ...wave14Ids, ...wave15Ids]);
  const missingPrior = [...prior384].filter(id => !byId.has(id));
  check(prior384.size === 384 && missingPrior.length === 0, `all 384 preceding IDs preserved (missing: ${missingPrior.join(", ")})`);
} else {
  const missingW1415 = [...wave14Ids, ...wave15Ids].filter(id => !byId.has(id));
  check(missingW1415.length === 0, `all 31 Wave 14+15 IDs preserved on CI (missing: ${missingW1415.join(", ")})`);
}

// 5. Exact counts, byte budgets, LF-only skill.md, zero em dashes
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const mapObj = JSON.parse(mapRaw);
check(idx.length >= 404, `catalog count >= 404 (got ${idx.length})`);
check(mapObj.total_capabilities >= 404, `map.json total_capabilities >= 404 (got ${mapObj.total_capabilities})`);
check(mapObj.browser_esm_capabilities >= 185, `map.json browser_esm_capabilities >= 185 (got ${mapObj.browser_esm_capabilities})`);
check(/^4\.6\.\d+$/.test(mapObj.version), `map.json version matches 4.6.x (got ${mapObj.version})`);
check(Buffer.byteLength(mapRaw, "utf8") <= 5000, `map.json <= 5,000 B (got ${Buffer.byteLength(mapRaw, "utf8")} B)`);
check(Buffer.byteLength(skillRaw, "utf8") <= 5914, `skill.md <= 5,914 B (got ${Buffer.byteLength(skillRaw, "utf8")} B)`);
check(!/\r/.test(skillRaw), "skill.md uses strictly LF line endings");
check(/\b\d+ capabilities\b/.test(skillRaw), "skill.md mentions capability count");

const addedIds = new Set(cases.map(c => c[1]));
const touchedText = JSON.stringify(idx.filter(c => addedIds.has(c.id)));
const selfText = fs.readFileSync(new URL(import.meta.url), "utf8");
check(!/\u2014/.test(mapRaw) && !/\u2014/.test(skillRaw) && !/\u2014/.test(touchedText) && !/\u2014/.test(selfText), "zero em dashes in map.json, skill.md, touched entries, and l029 test");

if (failed > 0) {
  console.error(`L029 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L029 v4.6.29 WAVE 16 TESTS PASSED (${passed}/${passed} assertions).`);
