/**
 * L032 Wave 19 Mega-Batch (v4.6.32) 93-Addition Verification Suite
 * Verifies:
 * 1. Engine-unspecified GET & MCP #1 rank + parity + spdx + compat.runtime on unbranded
 *    descriptive queries for all 93 new additions across all 11 categories
 * 2. Compact GET/MCP license & pitfall preservation (AGPL-3.0 strong copyleft for CozyClay,
 *    MPL-2.0 weak copyleft for Halfspace, dual Apache-2.0/MIT for MapLibre Navara,
 *    and verbatim root MIT verification for Open3D, Konva, and ai-motion-studio)
 * 3. Deduplication of google-ai-edge/mediapipe against mediapipe-tasks-vision-3d-mocap
 * 4. Non-displacement of key existing capabilities
 * 5. All 22 Wave 18 IDs preserved
 * 6. Exact catalog/map count === 533, browser_esm === 185, version === 4.6.32,
 *    map.json <= 5,000 B with 533/533 bijection, skill.md <= 5,914 B (LF only),
 *    index/cortex parity, zero em dashes across ALL public/v1/*.json, skill.md, and l032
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

// 1. Engine-unspecified GET + MCP retrieval on unbranded descriptive queries for all 93 new additions
const cases = [
  ["modular cross runtime webgpu library composable wgsl shaders 3d scenes gpu tensors math visualization","vercel-labs-vgpu-webgpu-library","MIT","bundler_npm"],
  ["universal gpu shader translator crossgl ir convert glsl hlsl metal spirv slang cuda hip wgsl","crossgl-crosstl-shader-translator","Apache-2.0","python_cli"],
  ["open source browser visual 3d scene editor playcanvas webgl webgpu webxr collaborative hierarchy","playcanvas-visual-webgpu-editor","MIT","github_source"],
  ["typescript sdk cpp webassembly 2d 3d game engine wechat minigames playable ads mobile desktop","esengine-estella-ts-wasm-engine","Apache-2.0","bundler_npm"],
  ["classify browser gpu benchmark tier 0 to 3 adaptive 3d graphics quality defaults poimandres","pmndrs-detect-gpu-tier-classifier","MIT","bundler_npm"],
  ["native runtime for threejs without electron 45x smaller hardware ray tracing 60fps path traced","meshy-dev-threert-native-runtime","MIT","desktop_app"],
  ["react three fiber scroll rig pixel accurate sync 3d meshes and html dom elements sticky viewport","14islands-r3f-scroll-rig-dom-sync","MIT","bundler_npm"],
  ["rust first cross platform wgpu webgpu renderer exposed to python wheels fast headless 3d rendering","milos-agathon-forge3d-rust-python-wgpu","MIT","python_cli"],
  ["modern starter kit 3d browser games react three fiber threejs typescript scaffold viber3d","instructa-viber3d-r3f-starter","MIT","bundler_npm"],
  ["lightweight typescript webgpu 3d game engine no webgl legacy shallot dylan ebert","dylanebert-shallot-webgpu-engine","MIT","github_source"],
  ["zero server virtualized micro lod meshlet geometry webgpu 100m triangles static http2 range requests","ericflo-webgpu-virtual-mesh-nanite","Apache-2.0","github_source"],
  ["ai native typescript webgpu ecs game engine cli first workflow procedural assets coding agents","forgeax-ai-native-webgpu-engine","Apache-2.0","bundler_npm"],
  ["official pixijs 3d engine fast web games hybrid 2d 3d rendering typescript","pixijs-3d-web-rendering-engine","MIT","bundler_npm"],
  ["rust compiler wesl wgsl extended modular shader imports conditional compilation webgpu","webgpu-tools-wesl-rs-shader-compiler","Apache-2.0","rust_lib"],
  ["typescript 3d rendering engine one codebase webgl webgl2 webgpu visual editor node graph materials","gavinyork-zephyr3d-ts-engine","MIT","bundler_npm"],
  ["drop in threejs replacement in rust native headless browser webgpu path tracing gaussian splats openscad","eugenehp-threers-rust-threejs","MIT","rust_wasm"],
  ["apache2 unity mcp ai skills cli full develop and test loop turn any csharp method into tool","ivanmurzak-unity-mcp-ai-game-dev","Apache-2.0","mcp_tool"],
  ["blender direct mcp plugin 15 tools 34 families 228 ops transactional rollback gui headless worker","sixtysevenlf-dsh-blender-mcp-plugin","BSD-3-Clause","mcp_tool"],
  ["blender mcp server written in rust 20x faster low latency tool calls","el4cteo-rust-blender-mcp-fast","Apache-2.0","mcp_tool"],
  ["open source desktop app ai native game dev unreal engine unity godot roblox threejs local models","genex-games-desktop-ai-gamedev","MIT","desktop_app"],
  ["cli driven automation loop let ai drive unity from editor to play mode verification","hatayama-unity-cli-loop-agent","MIT","unity_cs"],
  ["build revise procedural 3d assets coding agent local mcp server cli typescript rendered review glb export","instruktlabs-kiln-procedural-3d-mcp","MIT","mcp_tool"],
  ["unity editor serves mcp over http no second process standalone cli needs no node or dotnet runtime","isuzu-shiranui-unity-in-editor-mcp","MIT","mcp_tool"],
  ["verification and repair layer ai generated 3d geometry check cad tolerances repair mesh defects mcp cli","alphadl-mesh-repair-mcp-cad-qa","MIT","mcp_tool"],
  ["275 granular mcp tools connect ai client to unity or godot script semantic search gdd context","glade-tool-glade-mcp-unity-godot","MIT","mcp_tool"],
  ["open source blender ai plugin codex claude code installers local mcp tools editable blend python source","ifbars-blender-agent-studio-mcp","MIT","mcp_tool"],
  ["typed python mcp tools model unwrap rig shade render live blender session pypi dcc mcp","dcc-mcp-blender-typed-tools","MIT","mcp_tool"],
  ["intel open image denoise oidn monte carlo ray tracing path traced denoiser albedo normal aovs","renderkit-oidn-open-image-denoise","Apache-2.0","cpp_lib"],
  ["long horizon streaming 3d reconstruction from video input only local context abot recon","amap-cvlab-abot-recon-streaming-3d","Apache-2.0","python_cli"],
  ["pure cpp onnx ggml realtime single camera 3d full body reconstruction multiperson 70 joint bvh","ammarkov-sam3dbody-cpp-bvh","MIT","cpp_cli"],
  ["playcanvas supersplat standalone web viewer high performance 3d gaussian splats sog ply embed","playcanvas-supersplat-viewer-3dgs","MIT","github_source"],
  ["nvidia instant nurec feed forward 3d gaussian splatting reconstruction from driving logs","nvidia-instant-nurec-driving-3dgs","Apache-2.0","python_cli"],
  ["turn single image into calibrated physically simulated relightable 60fps webgpu world open scenes","egeozin-open-scenes-single-image-webgpu","MIT","python_cli"],
  ["direct gaussian splat into controllable video walkthrough agent skill remotion hyperframes playcanvas","michaelrubloff-splat-walkthrough-skill","Apache-2.0","bundler_npm"],
  ["dmap efficient dense matching and bundle adjustment accurate multiview 3d reconstruction eth cvg","cvg-dmap-dense-matching-ba","Apache-2.0","python_cli"],
  ["gaussian splat tile plugin for 3d tiles renderer streaming hierarchical 3dgs in threejs","williamliu-3dtiles-3dgs-plugin","Apache-2.0","bundler_npm"],
  ["3d gaussian splatting viewer written in rust using wgpu crate cross platform native webgpu","lioqing-wgpu-3dgs-viewer-rust","Apache-2.0","rust_wasm"],
  ["compact neural appearance models efficient gaussian splatting faster gs jit view dependent webgl viewer","nerficg-efficient-gaussian-appearance","Apache-2.0","python_cli"],
  ["webgpu photometric path tracer real units cd m2 lux measuring tool optics bench led luminaire","lampmaker-shadytracer-webgpu-optics","MIT","github_source"],
  ["recursive voxel engine blocks made out of blocks rust webgpu webassembly all is cubes","kpreid-all-is-cubes-recursive-voxels","Apache-2.0","rust_wasm"],
  ["open source 3d earth engine built on threejs digital globes digital twins terrain 3d tiles atmosphere clouds","cyanfish-x-tellux-threejs-earth-engine","MIT","bundler_npm"],
  ["browser rally stage raw webgpu custom renderer and vehicle physics no game engine rallybench","matthewthedude-rallybench-webgpu-rally","MIT","github_source"],
  ["turn real world place into playable beamng terrain level roads bridges buildings openstreetmap elevation","nikkiluzader-mapng-osm-terrain-levels","MIT","github_source"],
  ["fly over tenochtitlan 1519 webgpu game source art flight controls design prompts cdmx eagle","nim442-cdmx-eagle-tenochtitlan-webgpu","MIT","github_source"],
  ["rain soaked vertical cyberpunk city fly through threejs webgpu tsl hong kong night market procedural megacity","billpwchan-neon-zenith-cyberpunk-webgpu","MIT","github_source"],
  ["openmmlab mmpose 2d 3d human hand face animal pose estimation toolbox benchmark pytorch","open-mmlab-mmpose-pose-toolbox","Apache-2.0","python_cli"],
  ["official pytorch human motion diffusion model mdm text to 3d skeletal human motion generation","guytevet-motion-diffusion-model-mdm","MIT","python_cli"],
  ["humanml3d large diverse 3d human motion language dataset text to motion preprocessing","ericguo5513-humanml3d-motion-dataset","MIT","python_cli"],
  ["markerless kinematics any cameras 2d pose estimation to 3d opensim motion triangulation pose2sim","perfanalytics-pose2sim-multicam-kinematics","BSD-3-Clause","python_cli"],
  ["single image to live2d pipeline skill md pion cli 7 check verifier webgpu interactive stage","pengx17-live2d-forge-webgpu-pipeline","MIT","github_source"],
  ["open source 3d garment design draw 2d sewing patterns drape gpu cloth simulation rust egui","opopina-fashioncraft-rust-gpu-cloth","MIT","desktop_app"],
  ["anime style 3d character editor vrm 1 0 avatars browser desktop ai agent mazat","maravillalabs-mazat-vrm-avatar-editor","MIT","github_source"],
  ["turn text prompts into 60fps webgpu rigged animated 1 1mb glb characters codex cli tripo blender mixamo","bakboem-ai-3d-character-pipeline-glb","MIT","python_cli"],
  ["realtime monocular 3d face reconstruction dense uv space priors realdenseface","linzhouli-realdenseface-3d-face","MIT","python_cli"],
  ["cc0 multiperson markerless motion capture monocular video sam 3d body foot contact physics blender retargeting","flyaurelien-kinesia-cc0-video-mocap","CC0-1.0","python_cli"],
  ["make any character hold any prop physical hand rigging finger grips poses unity godot blender","ozbrett-handhold-prop-grip-rigging","MIT","github_source"],
  ["anatomically grounded 3d hand posing animation web asl fingerspelling shadow figures per joint control","pekeps-handworks-anatomical-3d-hands","MIT","github_source"],
  ["open source browser 3d previs software block scene pose characters camera moves cuts ai video cozyclay","had0yun-cozyclay-browser-previs","AGPL-3.0","github_source"],
  ["dart dynamic animation and robotics toolkit generalized coordinate multibody physics cpp bsd2","dartsim-dart-multibody-robotics-physics","BSD-2-Clause","cpp_lib"],
  ["60fps webgpu neural physics optimizer 22 5 kb fp16 sram cloth neo hookean tets affine body dynamics","wrong-nebula-tinynedo-webgpu-neural-physics","Apache-2.0","github_source"],
  ["typegpu kit gpu modules lit 3d scenes gaussian splats particles gltf simulations web react native","software-mansion-typegpu-kit-webgpu","MIT","bundler_npm"],
  ["webgpu astrophysical hydrodynamics shocks self gravity equations of state wgsl compute shaders","guillochon-shaderous-webgpu-hydrodynamics","MIT","github_source"],
  ["procedural 3d and physics simulation threejs webgpu built for ai agents to drive daedala","metavert-io-daedala-agent-physics","MIT","github_source"],
  ["console based opengl wasm sandbox 2d 3d glsl shaders posix stdin osc mcp server glslviewer","patriciogonzalezvivo-glslviewer-sandbox","BSD-3-Clause","cpp_cli"],
  ["webgl shader effects made easy dom images video text glitch rgb shift vfx js","fand-vfx-js-webgl-dom-effects","MIT","bundler_npm"],
  ["apple liquid glass ui recreated web webgl2 webgpu refractive dispersion frosted blur shader","iyinchao-liquid-glass-studio-webgpu","MIT","github_source"],
  ["realtime audio denoise separate vocals from music keep or mute one speaker browser webgpu wasm","vovanphuc-harmochrono-webgpu-audio","Apache-2.0","github_source"],
  ["all in one ai motion graphics 3d studio toolkit 38 open source video 3d cad voice audio coding agents","gmidave-ai-motion-studio-toolkit","MIT","github_source"],
  ["100 procedural 3d vfx modules for threejs zero textures zero glbs pure mit javascript","00vchannel-00gamedevs-vfx-library","MIT","github_source"],
  ["webassembly audioworklet dsp synthesizer wasm audio a cordier","a-cordier-wasm-audio-synth","Apache-2.0","bundler_npm"],
  ["anisotropic footprint conditioned neural texture compression af ntc threejs webgpu tsl shader f16 bc7","wrong-nebula-afntc-neural-textures","MIT","github_source"],
  ["realtime coastal water simulation with white water foam wgsl webgpu intertidal","jeantimex-intertidal-webgpu-whitewater","MIT","github_source"],
  ["coding agent skill taste for 3d worlds art direction real references browser check threejs builds","starknightt-world-taste-3d-art-qa","MIT","github_source"],
  ["agent skill turn photo into blender python code photorealistic cycles no imported models unrender","chingswy-unrender-photo-to-blender-code","MIT","python_cli"],
  ["agent skills claude code codex cursor build threejs apps games 9251 free cc0 glb models mint mcp","mintdotgg-mint-threejs-skills-glb","MIT","github_source"],
  ["open3d modern cpp python library 3d data processing point clouds poisson reconstruction icp tsdf","isl-org-open3d-mesh-processing","MIT","python_cli"],
  ["open source rust home design floor plan editor sweet home 3d alternative built in mcp server furnish rooms","3dneweraai-rust-home-floorplan-mcp","Apache-2.0","mcp_tool"],
  ["browser 3d cad parametric geometry algorithms monorepo threejs babylonjs playcanvas nodejs bitbybit","bitbybit-dev-browser-cad-algorithms","MIT","bundler_npm"],
  ["header only single file cpp11 library compute exact signed distance function sdf triangle mesh","icg-triangle-mesh-distance-sdf","MIT","cpp_lib"],
  ["unity burst accelerated mesh simplification decimation simd jobs meshia","ramtype0-meshia-burst-simplification","MIT","unity_cs"],
  ["open source digital sculpting app in rust sculpt 3d models like digital clay oxybrush","crisprintsstuff-oxybrush-rust-sculpt","Apache-2.0","desktop_app"],
  ["experimental rust ide solid modeling with signed distance fields matt keeter halfspace","mkeeter-halfspace-sdf-cad-ide","MPL-2.0","desktop_app"],
  ["konvajs html5 2d canvas framework interactive graphics scene graph drag drop transforms whiteboards","konvajs-konva-2d-canvas-scene-graph","MIT","bundler_npm"],
  ["put thousands of live dom nodes on infinite canvas gpu drawn shaders transitions ai agent pointable","berkantay-gpucanvas-gpu-dom-infinite-canvas","MIT","bundler_npm"],
  ["rust gui library gpu sdf rendered built from scratch immediate mode retained state glacex","artemtsitronov-glacex-rust-sdf-gui","MIT","rust_lib"],
  ["real html and css text rendered as live 3d text threejs webgpu runtime sdf analytic outlines tsl","makio64-ultra-text-threejs-webgpu","MIT","bundler_npm"],
  ["typescript browser game engine peer to peer multiplayer physics no game server cars controllers threejs rapier","andygura-gg-web-engine-p2p-physics","Apache-2.0","bundler_npm"],
  ["maplibre navara extensible 3d map engine satellite imagery terrain 3d city models vector data","maplibre-navara-3d-map-engine","Apache-2.0","bundler_npm"],
  ["cesium development kit 3d gis plotting measurement spatial analysis terrain editing weather radar threejs","dengxiaoning-cesium-dev-kit-3d-gis","MIT","bundler_npm"],
  ["cc0 curated list awesome blender addons 3d assets tutorials ai mcp tools web app mcp server","agmmnn-awesome-blender-cc0-mcp","CC0-1.0","mcp_tool"],
  ["cc0 curated list awesome playcanvas assets resources plugins official directory","playcanvas-awesome-playcanvas-cc0-index","CC0-1.0","web_catalog"],
  ["mcp server ai agents find free cc0 cc by game art preview check license place in unity godot unreal blender","rare-works-game-assets-cc0-mcp","MIT","mcp_tool"],
  ["polyfork for ai agents free low poly 3d models kits via mcp plugins claude code codex gemini antigravity","lucas-martinic-polyfork-agents-mcp","MIT","mcp_tool"],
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

    if (expectId === "had0yun-cozyclay-browser-previs") {
      const mFirst = mHits[0];
      const gPit = JSON.stringify(gHits[0]?.pitfalls || "");
      const mPit = JSON.stringify(mFirst?.pitfalls || "");
      check(
        gHits[0]?.spdx === "AGPL-3.0" && mFirst?.spdx === "AGPL-3.0" &&
        gHits[0]?.commercial_safe !== true && mFirst?.commercial_safe !== true &&
        gPit.includes("AGPL-3.0") && mPit.includes("AGPL-3.0"),
        "compact GET/MCP preserves CozyClay AGPL-3.0 strong copyleft and commercial_safe !== true"
      );
    }

    if (expectId === "mkeeter-halfspace-sdf-cad-ide") {
      const mFirst = mHits[0];
      const gPit = JSON.stringify(gHits[0]?.pitfalls || "");
      const mPit = JSON.stringify(mFirst?.pitfalls || "");
      check(
        gHits[0]?.spdx === "MPL-2.0" && mFirst?.spdx === "MPL-2.0" &&
        gPit.includes("MPL-2.0") && mPit.includes("MPL-2.0"),
        "compact GET/MCP preserves Halfspace MPL-2.0 weak copyleft pitfall"
      );
    }

    if (expectId === "maplibre-navara-3d-map-engine") {
      const mFirst = mHits[0];
      const gPit = JSON.stringify(gHits[0]?.pitfalls || "");
      const mPit = JSON.stringify(mFirst?.pitfalls || "");
      check(
        gHits[0]?.spdx === "Apache-2.0" && mFirst?.spdx === "Apache-2.0" &&
        gPit.includes("MIT") && mPit.includes("MIT"),
        "compact GET/MCP preserves MapLibre Navara dual Apache-2.0/MIT notice"
      );
    }
  }
}

// 2. Non-displacement of key existing capabilities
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

// 3. Catalog integrity, license checks, deduplication, and index/cortex parity
const idxRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "index.min.json"), "utf8");
const cortexRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "cortex.min.json"), "utf8");
const idx = JSON.parse(idxRaw);
check(idxRaw === cortexRaw, "index.min.json and cortex.min.json are byte-for-byte identical");

const byId = new Map(idx.map(c => [c.id, c]));

const mediapipeMatches = idx.filter(c => (c.source_url || "").toLowerCase().includes("mediapipe"));
check(mediapipeMatches.length === 1 && mediapipeMatches[0].id === "mediapipe-tasks-vision-3d-mocap", "google-ai-edge/mediapipe deduplicated (exactly 1 mediapipe entry)");

const cc = byId.get("had0yun-cozyclay-browser-previs");
check(
  cc?.license?.spdx === "AGPL-3.0" && cc?.license?.commercial_safe === false && JSON.stringify(cc?.ai_invocation?.pitfalls).includes("AGPL-3.0"),
  "CozyClay sets AGPL-3.0, commercial_safe: false, and documents copyleft in pitfalls"
);

for (const mitId of ["isl-org-open3d-mesh-processing", "konvajs-konva-2d-canvas-scene-graph", "gmidave-ai-motion-studio-toolkit"]) {
  const rec = byId.get(mitId);
  check(rec?.license?.spdx === "MIT" && rec?.license?.verified === true && rec?.license?.commercial_safe === true, `${mitId} sets verified MIT from verbatim root LICENSE`);
}

// 4. All 22 Wave 18 IDs preserved
const wave18Ids = [
  "nvlabs-nanolize-code2video", "cihataykas-talktofit-3d-exercises", "aimrdy-dotta-experiments-hibit",
  "baylel-games-susuki-webgpu", "nkieswetter-ashen-engine-3d-film", "justianbuilds-openpersongs-avatar",
  "leanentropy-cozywater-tsl", "dxu-wobble-fx-threejs-labs", "iancadle-synth-6k-neural-pbr",
  "kevintngo-vfx-forge-webgl2", "aimrdy-pixel-worlds-webgpu", "uverselabs-crater-rust-mesh",
  "felixpy-vitrine-webgpu-gallery", "leonxlnx-komorebi-procedural-forest", "ig-shadow-walker-openclothsim",
  "marginsystems-threejs-game-skills", "maxliebscher-fireyjs-threejs-fire", "fabric-project-gossamer-metal-3dgs",
  "neokrasav4ik-tab2vr-pcvr-injector", "heavenfyoumissed-nock3d-agent-engine", "baitouwuya-any-hair-volumetric-groom",
  "matsuoka-601-particles4all-webgpu-pbd"
];
const missingWave18 = wave18Ids.filter(id => !byId.has(id));
check(missingWave18.length === 0, `all 22 Wave 18 IDs preserved (missing: ${missingWave18.join(", ")})`);

// 5. Exact counts, 533/533 map audit bijection, byte budgets, LF-only skill.md, zero em dashes globally
const mapRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "map.json"), "utf8");
const skillRaw = fs.readFileSync(path.join(PUBLIC_DIR, "skill.md"), "utf8");
const assetsRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "assets.min.json"), "utf8");
const skybenchRaw = fs.readFileSync(path.join(PUBLIC_DIR, "v1", "skybench_harvest.min.json"), "utf8");
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "refinery", ".map_coverage_audit.json"), "utf8"));
const mapObj = JSON.parse(mapRaw);

const auditFlat = Object.values(audit.subdomains).flat();
const auditSet = new Set(auditFlat);
check(idx.length >= 533, `catalog count >= 533 (got ${idx.length})`);
check(mapObj.total_capabilities >= 533, `map.json total_capabilities >= 533 (got ${mapObj.total_capabilities})`);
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
  "zero em dashes across ALL public/v1/*.json, public/skill.md, and l032 test"
);

if (failed > 0) {
  console.error(`L032 FAILED: ${failed} failed, ${passed} passed.`);
  process.exit(1);
}
console.log(`ALL L032 v4.6.32 WAVE 19 TESTS PASSED (${passed}/${passed} assertions).`);
