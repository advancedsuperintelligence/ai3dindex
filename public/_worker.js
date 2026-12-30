/**
 * AI3DIndex v4.6.5 - High-Reliability Federated 3D Capability, Seam Checker & Direct-CORS Asset Router + MCP Server
 * License: 0BSD (Code) / CC0-1.0 (Data) | @advancedsuperintelligence
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Accept, MCP-Protocol-Version",
  "Access-Control-Expose-Headers": "X-AI3DIndex-Version, X-AI3DIndex-Resolved-Ms, X-AI3DIndex-Compute-Ms",
  "Access-Control-Max-Age": "86400",
};

const CATEGORY_ALIASES = {
  "anti_hallucination_contracts": "guardrails_and_contracts",
  "cad_and_robotics": "cad_robotics_and_fabrication",
  "cad_nurbs_and_robotics": "cad_robotics_and_fabrication",
  "cad_robotics_and_fabrication": "cad_robotics_and_fabrication",
  "cc0_asset_feeds": "cc0_assets_and_feeds",
  "cc0_assets_and_feeds": "cc0_assets_and_feeds",
  "characters_ai_and_nav": "characters_ai_and_nav",
  "characters_and_crowds": "characters_ai_and_nav",
  "core_engines_and_webgpu": "engines_and_compilers",
  "crowds_characters_and_ik": "characters_ai_and_nav",
  "earth_gis_space_and_molecules": "geospatial_and_science",
  "engineering_contracts": "guardrails_and_contracts",
  "engines_and_compilers": "engines_and_compilers",
  "engines_and_webgpu": "engines_and_compilers",
  "engines_webgpu_and_compilation": "engines_and_compilers",
  "environment_vfx_lookdev_and_audio": "vfx_shaders_and_audio",
  "gaussian_splats_and_pathtracing": "splats_and_pathtracing",
  "geospatial_and_science": "geospatial_and_science",
  "geospatial_earth_and_science": "geospatial_and_science",
  "gis_and_science": "geospatial_and_science",
  "guardrails_and_contracts": "guardrails_and_contracts",
  "lighting_shaders_vfx_and_audio": "vfx_shaders_and_audio",
  "lookdev_and_vfx": "vfx_shaders_and_audio",
  "neural_3d_splats_and_pathtracing": "splats_and_pathtracing",
  "open_asset_feeds": "cc0_assets_and_feeds",
  "physics_and_destruction": "physics_and_destruction",
  "physics_vehicles_and_destruction": "physics_and_destruction",
  "procedural_nature": "procedural_worlds_and_nature",
  "procedural_worlds_and_nature": "procedural_worlds_and_nature",
  "sky_ocean_postfx_and_audio": "vfx_shaders_and_audio",
  "spatial_and_version_contracts": "guardrails_and_contracts",
  "spatial_ui_and_multiplayer": "xr_ui_and_multiplayer",
  "splats_and_pathtracing": "splats_and_pathtracing",
  "verified_cc0_asset_feeds": "cc0_assets_and_feeds",
  "vfx_shaders_and_audio": "vfx_shaders_and_audio",
  "webxr_spatial_ui_and_multiplayer": "xr_ui_and_multiplayer",
  "worlds_terrain_and_foliage": "procedural_worlds_and_nature",
  "xr_ui_and_multiplayer": "xr_ui_and_multiplayer"
};

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "build", "by", "create", "for",
  "from", "game", "get", "how", "i", "in", "into", "is", "it", "make", "me",
  "my", "need", "of", "on", "or", "scene", "show", "some", "that", "the",
  "this", "to", "use", "using", "want", "with", "world", "3d"
]);

// Leading modifier adjectives carry secondary weight and cannot match an unrelated head noun alone
const MODIFIER_ADJECTIVES = new Set([
  "wet", "dry", "damp", "rainy", "realistic", "photoreal", "photorealistic", "scanned",
  "stylized", "lowpoly", "cartoon", "dark", "bright", "dim", "glowing", "neon",
  "old", "new", "ancient", "modern", "vintage", "rusty", "weathered", "worn",
  "painted", "polished", "brushed", "rough", "smooth", "clean", "dirty", "muddy",
  "warm", "cool", "cold", "hot", "golden", "silver", "blue", "red", "green", "black", "white",
  "brown", "grey", "gray", "yellow", "orange", "purple", "pink", "crimson",
  "large", "small", "big", "tiny", "tall", "wide", "deep", "heavy", "light",
  "indoor", "outdoor", "urban", "rural", "aerial", "coastal", "sci", "fi", "scifi", "cyberpunk",
  "casual", "formal", "standing", "walking", "running", "idle", "posed", "seated", "armored",
  "weatherproof", "waterproof", "hooded", "winged", "futuristic", "medieval"
]);

const SURFACE_MATERIAL_NOUNS = new Set([
  "asphalt", "concrete", "pavement", "roadway", "tarmac", "cobblestone", "brick",
  "wood", "plank", "plywood", "veneer", "bark", "marble", "granite", "limestone",
  "slate", "sandstone", "terrazzo", "gravel", "sand", "soil", "mud", "dirt", "clay",
  "grass", "moss", "fabric", "cloth", "denim", "velvet", "canvas", "carpet", "leather",
  "plaster", "stucco", "drywall", "tile", "tiles", "terracotta", "ceramic", "porcelain",
  "metal", "steel", "iron", "brass", "copper", "bronze", "aluminum", "rust",
  "pbr", "texture", "textures", "material", "materials", "surface", "albedo", "normalgl"
]);

const ENVIRONMENT_SKY_NOUNS = new Set([
  "hdri", "hdr", "sky", "skies", "skybox", "ibl", "equirectangular", "panorama",
  "sunset", "sunrise", "dawn", "dusk", "twilight", "overcast", "moonlit", "starlit", "environment"
]);

const OBJECT_MODEL_NOUNS = new Set([
  "human", "woman", "female", "man", "male", "person", "people", "pedestrian",
  "character", "avatar", "soldier", "knight", "worker", "scientist", "astronaut", "robot", "droid",
  "car", "supercar", "sports", "vehicle", "automobile", "sedan", "truck", "van", "bus",
  "rover", "spacecraft", "satellite", "shuttle", "telescope", "lander", "helicopter", "drone",
  "ship", "boat", "vessel", "crane", "forklift", "tractor",
  "chair", "armchair", "sofa", "couch", "table", "desk", "bench", "bed", "cabinet", "shelf", "lamp", "lantern",
  "tree", "pine", "oak", "palm", "bush", "shrub", "fern", "plant", "flower",
  "rock", "boulder", "outcrop", "stone", "cliff", "statue", "bust", "sculpture",
  "helmet", "camera", "barrel", "crate", "chest", "vase", "pot", "bottle", "prop", "model", "glb", "gltf"
]);

const GENERIC_TRUISM_PATTERNS = [
  /^always dispose\b/i,
  /^remember to dispose\b/i,
  /^use requestanimationframe\b/i,
  /^keep draw calls low\b/i,
  /^optimize your meshes\b/i,
  /^test on mobile\b/i
];

let MEM_INDEX = null;
let MEM_ASSETS = null;
let MEM_LOADED_AT = 0;
const MEM_TTL_MS = 600_000;

// Non-blocking in-memory bounty cache (0ms D1 latency on search requests!)
let MEM_BOUNTY_LIST = null;
let MEM_BOUNTY_LOADED_AT = 0;
let MEM_BOUNTY_REFRESHING = false;
const BOUNTY_TTL_MS = 300_000;

function jsonResponse(obj, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-AI3DIndex-Version": "4.6.35",
      ...CORS_HEADERS,
      ...extraHeaders
    }
  });
}

function cleanText(val, maxLen = 360) {
  return String(val || "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .trim()
    .slice(0, maxLen);
}

function resolveCategorySlug(rawCat) {
  if (!rawCat) return "";
  const low = String(rawCat).trim().toLowerCase();
  return CATEGORY_ALIASES[low] || low;
}

function hasTemplatePlaceholder(s) {
  if (/^<[A-Za-z0-9_| -]+>$/.test(s) || /^\{[^{}]+\}$/.test(s)) return true;
  if (/<[A-Z][A-Z0-9_]{2,}>/.test(s)) return true;
  if (/<[a-z0-9_]+(?:\|[a-z0-9_]+)+>/i.test(s)) return true;
  if (/<(?:your|optional|known|url_encode|comma_separated|one_mit|verified|technical|permissive|specific|empirical|csv_)[a-z0-9_| -]*>/i.test(s)) return true;
  return false;
}

function isRealValue(raw) {
  if (!raw) return false;
  const s = String(raw).trim();
  if (s.length < 4) return false;
  const low = s.toLowerCase();
  if (["none", "null", "n/a", "na", "empty", "unknown", "optional", "todo", "kind", "spdx"].includes(low)) return false;
  if (hasTemplatePlaceholder(s)) return false;
  if (low.includes("known_mit") || low.includes("your_3d") || low.includes("optional_") || low.includes("your_best") || low.includes("url_encode") || low.includes("verified_note") || low.includes("technical_note")) return false;
  return true;
}

function isHighSignalTip(tipRaw, urlRaw) {
  if (isRealValue(urlRaw) && /^https:\/\/[^\s]+\.[^\s]+/i.test(String(urlRaw).trim())) {
    return true;
  }
  if (!isRealValue(tipRaw)) return false;
  const tip = String(tipRaw).trim();
  if (tip.length < 28) return false;
  for (const rx of GENERIC_TRUISM_PATTERNS) {
    if (rx.test(tip)) return false;
  }
  return /([A-Z][a-z0-9]+[A-Z][A-Za-z0-9]*|@[a-z0-9_-]+\/[a-z0-9_.-]+|\.[a-zA-Z]{2,}\b|r1[6-9]\d|v?\d+\.\d+|[><=]=|0x[0-9a-f]+|_1k\b|NormalGL|SRGB|WASM|BVH|CSG|HDR|GLB|DRACO|TSL|WGSL|PMREM|GTAO|ACES)/i.test(tip);
}

const RESOLUTION_OR_NUM_RE = /^(?:\d+|(?:1|2|4|8|16)k|(?:144|240|360|480|720|1080|1440|2160)p|\d+x\d+)$/i;

const WEAK_CODE_CONTEXT_TOKENS = new Set([
  "three", "three.js", "threejs",
  "webgl", "webgl2", "esm", "npm", "cdn", "wasm", "js", "ts", "javascript", "typescript",
  "python", "cli", "mcp", "browser", "vanilla",
  "glb", "gltf", "hdr", "hdri", "pbr",
  "texture", "textures", "material", "materials", "model", "models", "asset", "assets", "feed", "feeds", "file", "files", "format", "formats",
  "engine", "engines", "compiler", "compilers", "runtime", "library", "module", "package", "plugin", "addon", "addons", "tool", "tools", "api", "sdk", "kit",
  "cc0", "mit", "0bsd", "apache", "open", "free",
  "procedural", "worlds", "nature", "vfx", "shader", "shaders",
  "guardrails", "guardrail", "contracts", "contract", "blueprint", "blueprints", "recipe", "recipes", "micro",
  "manifest", "manifests", "schema", "schemas", "json", "config", "check", "checks", "verify", "verification",
  "frame", "frames", "raw", "stream", "streams", "access", "device", "devices", "capture"
]);

const GENERIC_ASSET_META_TOKENS = new Set([
  "pbr", "texture", "textures", "material", "materials", "hdri", "hdr", "glb", "gltf", "obj", "fbx", "stl", "usd", "usdz",
  "model", "models", "mesh", "meshes", "asset", "assets", "prop", "props", "file", "files", "pack", "cc0", "mit",
  "normalgl", "ibl", "skybox", "equirectangular", "panorama", "albedo", "roughness", "diffuse",
  "animated", "rigged", "adult", "realistic", "stylized", "lowpoly", "cartoon", "photoreal", "photorealistic", "scanned",
  "three", "three.js", "threejs", "webgl", "webgl2", "webgpu", "esm"
]);

function isValidInferredPdbId(raw) {
  const clean = String(raw || "").trim();
  if (!/^[1-9](?=.*[a-z])[a-z0-9]{3}$/i.test(clean)) return false;
  if (RESOLUTION_OR_NUM_RE.test(clean)) return false;
  return true;
}

function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/\blow-poly\b/g, "lowpoly")
    .replace(/\bsci-fi\b/g, "scifi")
    .replace(/[/_]+/g, " ")
    .replace(/[^a-z0-9_+.#-]+/g, " ")
    .split(/\s+/)
    .map(t => t.replace(/^[^a-z0-9]+|[^a-z0-9+#]+$/g, ""))
    .filter(t => t.length >= 2 && !STOP_WORDS.has(t));
}

function splitCsvQueries(raw, maxItems = 16) {
  if (!raw) return [];
  return String(raw)
    .split(",")
    .map(s => s.trim())
    .filter(s => s.length >= 2 && !hasTemplatePlaceholder(s))
    .slice(0, maxItems);
}

async function hashIp(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "0.0.0.0";
  const data = new TextEncoder().encode(ip + ":ai3dindex-v4");
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest)).slice(0, 8).map(b => b.toString(16).padStart(2, "0")).join("");
}

function inferCompatTraits(node) {
  const hay = `${node.id || ""} ${node.title || node.name || ""} ${(node.domain_tags || node.tags || []).join(" ")} ${node.ai_invocation?.minimal_working_snippet || node.snippet || ""}`.toLowerCase();
  const hasRealWasm = /\bwasm\b/.test(hay) && !/\bzero[-_ ]wasm\b/.test(hay);
  const hasGpuInit = /\b(?:renderer|tgpu)\.init\s*\(/.test(hay);
  if (node.compat && typeof node.compat === "object") {
    if (node.compat.init === "async_wasm" && !hasRealWasm) {
      return { ...node.compat, init: hasGpuInit ? "async_gpu" : "sync" };
    }
    return node.compat;
  }
  let renderer = "agnostic";
  if (hay.includes("three/webgpu") || hay.includes("three/tsl") || hay.includes("wgsl") || hay.includes("webgpurenderer")) {
    renderer = "webgpu";
  } else if (hay.includes("effectcomposer") || hay.includes("gtaopass") || hay.includes("webglrenderer") || hay.includes("three-gpu-pathtracer")) {
    renderer = "webgl2";
  }

  let runtime = "browser_esm";
  if (hay.includes("pip install") || hay.includes("build123d") || hay.includes("trimesh") || hay.includes("bpy.")) {
    runtime = "python_cli";
  } else if (hay.includes("mcp-for-blender") || (node.kind === "pipeline_tool" && hay.includes("mcp"))) {
    runtime = "mcp_tool";
  } else if (hay.includes("@react-three/") || (hay.includes("npm install") && !hay.includes("esm.sh") && !hay.includes("jsdelivr"))) {
    runtime = "bundler_npm";
  }

  const up_axis = (node.spatial_contract?.up_axis === "Z" || hay.includes("z-up") || hay.includes("replicad") || hay.includes("build123d")) ? "Z" : "Y";
  const init = hasRealWasm ? "async_wasm" : (hasGpuInit ? "async_gpu" : "sync");
  return { renderer, runtime, up_axis, init };
}

function normalizeAssetFast(a) {
  if (!a || a._norm) return a;
  let type = a.t || a.type || "glb";
  const title = a.n || a.title || a.id || "Open 3D Asset";
  let url = a.u || a.url || "";
  // Safety guard: auto-heal any legacy npm/three@.../examples/models/gltf/ path to GitHub CDN tag
  if (url.includes("cdn.jsdelivr.net/npm/three@") && url.includes("/examples/models/gltf/")) {
    url = url.replace(/cdn\.jsdelivr\.net\/npm\/three@0\.(\d+)\.\d+\/examples\/models\/gltf\//, "raw.githubusercontent.com/mrdoob/three.js/r$1/examples/models/gltf/");
  }
  const tags = Array.isArray(a.g || a.tags) ? (a.g || a.tags) : [];
  const label = a.l || a.spdx || "";
  const spdx = /^(CC0-1\.0|MIT|Apache-2\.0|CC-BY-[34]\.0|0BSD|BSD-[23]-Clause|ISC|Zlib)$/.test(label) ? label : null;
  const usage = a.usage || (label.startsWith("DEMO-") ? "demo" : undefined);
  const provider = a.pv || a.provider || "cc0_verified";
  const maps = a.m || a.maps || undefined;
  const animations = Array.isArray(a.anim || a.animations) ? (a.anim || a.animations) : undefined;
  const parts = Array.isArray(a.pt || a.parts) ? (a.pt || a.parts) : undefined;
  const materials = Array.isArray(a.mt || a.materials) ? (a.mt || a.materials) : undefined;
  const dracoRequired = Boolean(a.draco || a.draco_required);
  const meshoptRequired = Boolean(a.meshopt || a.meshopt_required);
  const rigged = Boolean(a.r || a.rigged || (animations && animations.length > 0));
  const style = a.st || a.style || undefined;
  const isZip = Boolean(a.is_zip_archive || url.toLowerCase().endsWith(".zip"));

  let pitfall = a.pitfall || "";
  if (!pitfall) {
    if (type === "hdri") pitfall = "Load with HDRLoader (Three.js r187+) and set tex.mapping = THREE.EquirectangularReflectionMapping.";
    else if (type === "pbr" && provider === "polyhaven") pitfall = "Direct CORS 1K JPG maps in `maps` (diffuse, normal_gl, arm, roughness). Set colorSpace = THREE.SRGBColorSpace on diffuse only.";
    else if (type === "gltf" && provider === "polyhaven") pitfall = "Edge-rewritten Poly Haven 1K .gltf with absolute dl.polyhaven.org buffer & texture URIs - loads in 1-line GLTFLoader.load(url).";
    else if (dracoRequired) pitfall = "Uses KHR_draco_mesh_compression - attach DRACOLoader ('https://www.gstatic.com/draco/versioned/decoders/1.5.7/') to GLTFLoader before loading.";
    else if (type === "glb" && rigged) pitfall = animations?.length
      ? `Rigged GLB (clips: ${animations.slice(0, 6).join(", ")}) - drive via THREE.AnimationMixer and measure runtime Box3 for meter grounding.`
      : "Rigged GLB - inspect gltf.animations clips with THREE.AnimationMixer and measure runtime Box3 bounds for meter grounding.";
    else if (type === "glb") pitfall = "Measure imported gltf.scene with THREE.Box3().setFromObject() to normalize scale and align min.y contact.";
  }

  const idStr = a.id || title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const idLow = String(idStr).toLowerCase();
  const titleLow = title.toLowerCase();
  const idWords = idLow.split(/[^a-z0-9]+/).filter(Boolean);
  const titleWords = titleLow.split(/[^a-z0-9]+/).filter(Boolean);
  const idWordSet = new Set(idWords);
  const titleWordSet = new Set(titleWords);
  const tagSet = new Set();
  const tagWordSet = new Set();
  for (let i = 0; i < tags.length; i++) {
    const tl = String(tags[i]).toLowerCase();
    tagSet.add(tl);
    const tw = tl.split(/[^a-z0-9]+/);
    for (let j = 0; j < tw.length; j++) {
      if (tw[j]) tagWordSet.add(tw[j]);
    }
  }
  const wordSet = new Set([...idWords, ...titleWords, ...tagSet, ...tagWordSet]);
  const hay = `${idLow} ${titleLow} ${type} ${provider} ${tags.join(" ")} ${(animations || []).join(" ")} ${(parts || []).join(" ")}`.toLowerCase();

  return {
    id: idStr,
    type,
    title,
    url,
    maps,
    spdx, usage,
    provider,
    tags,
    style,
    rigged,
    animations,
    parts,
    materials,
    draco_required: dracoRequired || undefined,
    meshopt_required: meshoptRequired || undefined,
    native_bounds_m: a.native_bounds_m || a.d || undefined,
    measure_runtime_box3: (a.measure_runtime_box3 || rigged) ? true : undefined,
    is_zip_archive: isZip || undefined,
    pitfall,
    _idLow: idLow,
    _titleLow: titleLow,
    _wordSet: wordSet,
    _tagSet: tagSet,
    _tagWordSet: tagWordSet,
    _titleWords: titleWords,
    _titleWordSet: titleWordSet,
    _idWords: idWords,
    _idWordSet: idWordSet,
    _hay: hay,
    _norm: true
  };
}

function stemTokenAlt(tok, hasAudioContext = false) {
  if (!tok || tok.length <= 2) return "";
  if (tok === "synthesis" || tok === "synthesize" || tok === "synthesizer" || tok === "synthesized") {
    return hasAudioContext ? "synth" : "";
  }
  if (tok.length > 3 && tok.endsWith("s") && !tok.endsWith("ss")) {
    if (tok.endsWith("ies") && tok.length > 4) return tok.slice(0, -3) + "y";
    if (tok.endsWith("es") && /(?:ches|shes|xes|zes|ses)$/.test(tok)) return tok.slice(0, -2);
    return tok.slice(0, -1);
  }
  return tok + "s";
}

async function loadRegistryAndAssets(request, env) {
  const now = Date.now();
  if (MEM_INDEX && MEM_ASSETS && (now - MEM_LOADED_AT) < MEM_TTL_MS) {
    return { index: MEM_INDEX, assets: MEM_ASSETS, coldLoadMs: 0 };
  }
  const tLoad = performance.now();
  const origin = new URL(request.url).origin;
  const fetchStatic = async (path) => {
    const req = new Request(`${origin}${path}`);
    const res = env.ASSETS ? await env.ASSETS.fetch(req) : await fetch(req);
    if (!res.ok) return null;
    return await res.json();
  };

  const [rawIndex, rawAssets] = await Promise.all([
    fetchStatic("/v1/index.min.json").then(r => r || fetchStatic("/v1/cortex.min.json")),
    fetchStatic("/v1/assets.min.json")
  ]);

  if (!rawIndex || !rawAssets) {
    throw new Error("Static capability or asset catalog unavailable");
  }

  const nodes = Array.isArray(rawIndex)
    ? rawIndex
    : (rawIndex?.capabilities || rawIndex?.nodes || rawIndex?.items || []);

  const nodeTokenDf = new Map();
  for (const n of nodes) {
    n._compat = inferCompatTraits(n);
    n._canonCat = resolveCategorySlug(n.category || n.pillar || "");
    const idLow = String(n.id || "").toLowerCase();
    const titleLow = String(n.title || n.name || "").toLowerCase();
    const tags = n.domain_tags || n.tags || [];
    const tagsLow = tags.map(t => String(t).toLowerCase());
    const wordSet = new Set((idLow + " " + titleLow).split(/[^a-z0-9]+/).filter(Boolean));
    const tagSet = new Set(tagsLow);
    const tagWordSet = new Set();
    for (let i = 0; i < tagsLow.length; i++) {
      const parts = tagsLow[i].split(/[^a-z0-9]+/);
      for (let j = 0; j < parts.length; j++) {
        if (parts[j]) tagWordSet.add(parts[j]);
      }
    }
    const snipLow = String(n.ai_invocation?.minimal_working_snippet || n.snippet || "").toLowerCase();
    n._idLow = idLow;
    n._idPhrase = idLow.replace(/[-_]+/g, " ");
    n._idFirst = idLow.split("-")[0] || "";
    n._titleLow = titleLow;
    n._tagsLow = tagsLow;
    n._wordSet = wordSet;
    n._tagSet = tagSet;
    n._tagWordSet = tagWordSet;
    n._isSplat = tagSet.has("gaussian_splatting") || tagSet.has("3dgs") || wordSet.has("splat") || wordSet.has("splats");
    n._splatDepthVerified = n._isSplat && /composites depth|depth[- ]accurately|writes depth/.test(snipLow);
    n._isDepthAo = tagSet.has("ssao") || tagSet.has("gtao") || tagSet.has("ambient_occlusion") || tagSet.has("ssgi");
    n._isR3f = snipLow.includes("@react-three/") || idLow.includes("r3f") || idLow.includes("drei") || tagSet.has("r3f") || tagSet.has("react_three_fiber") || titleLow.includes("react three fiber");
    n._strongPhrases = (n.strong_tags || []).map(t => " " + String(t).toLowerCase().replace(/[-_]+/g, " ") + " ");
    n._excludePhrases = (n.exclude_tags || []).map(t => " " + String(t).toLowerCase().replace(/[-_]+/g, " ") + " ");
    const pitfallsArr = Array.isArray(n.pitfalls) ? n.pitfalls : (n.ai_invocation?.pitfalls || []);
    n._hay = `${idLow} ${titleLow} ${n._canonCat} ${n.summary || n.why_ai_needs_it || ""} ${tagsLow.join(" ")} ${(n.related_tags || []).join(" ")}`.toLowerCase();
    n._pitLow = pitfallsArr.join(" ").toLowerCase();

    const dfSeen = new Set([...wordSet, ...tagSet]);
    for (const w of dfSeen) {
      nodeTokenDf.set(w, (nodeTokenDf.get(w) || 0) + 1);
    }
  }

  const rawAssetList = Array.isArray(rawAssets) ? rawAssets : (rawAssets?.assets || []);
  const normAssets = new Array(rawAssetList.length);
  let outIdx = 0;
  for (let i = 0; i < rawAssetList.length; i++) {
    const na = normalizeAssetFast(rawAssetList[i]);
    if (na && na.url) normAssets[outIdx++] = na;
  }
  normAssets.length = outIdx;

  MEM_INDEX = { raw: rawIndex, nodes, tokenDf: nodeTokenDf };
  MEM_ASSETS = normAssets;
  MEM_LOADED_AT = now;
  const coldLoadMs = Math.round((performance.now() - tLoad) * 100) / 100;
  return { index: MEM_INDEX, assets: MEM_ASSETS, coldLoadMs };
}

function buildCapabilityQueryMeta(tokens, tokenDf, rawQuery = "") {
  const phrase = tokens.join(" ").replace(/[-_]+/g, " ");
  const rawLow = String(rawQuery || phrase).toLowerCase();
  const noWasm = /\b(?:without|no|avoid|zero)\s+(?:[a-z0-9_-]+\s+)?(?:wasm|webassembly)\b/.test(rawLow);
  const noWebgpu = /\b(?:without|no|avoid)\s+(?:[a-z0-9_-]+\s+)?webgpu\b/.test(rawLow);
  const noR3f = /\b(?:without|no|avoid)\s+(?:[a-z0-9_-]+\s+)?(?:react|r3f|react-three-fiber)\b/.test(rawLow);
  const noBundler = /\b(?:without|no|avoid)\s+(?:[a-z0-9_-]+\s+)?(?:bundler|vite|webpack|npm)\b/.test(rawLow);
  const paddedPhrase = " " + phrase + " ";
  const qTokens = [];
  let specificCount = 0;
  let weakCount = 0;
  let hasAi3d = false;
  const hasAudioCtx = tokens.some(t =>
    t === "audio" || t === "sound" || t === "sounds" || t === "sfx" || t === "foley" ||
    t === "music" || t === "webaudio" || t === "tone" || t === "zzfx" || t === "oscillator" || t === "fm"
  );
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok === "ai3d") hasAi3d = true;
    const isNum = RESOLUTION_OR_NUM_RE.test(tok);
    const isWeak = isNum || WEAK_CODE_CONTEXT_TOKENS.has(tok) || MODIFIER_ADJECTIVES.has(tok);
    if (!isWeak) specificCount++;
    else if (!isNum) weakCount++;
    const alt = stemTokenAlt(tok, hasAudioCtx);
    const parts = tok.includes("-") ? tok.split("-").filter(Boolean) : null;
    const df = Math.max(tokenDf?.get(tok) || 0, alt ? (tokenDf?.get(alt) || 0) : 0);
    qTokens.push({ tok, alt, parts, isNum, isWeak, df, len: tok.length });
  }
  return { phrase, paddedPhrase, qTokens, specificCount, weakCount, hasAi3d, noWasm, noWebgpu, noR3f, noBundler };
}

function scoreCapability(node, tokens, canonCategoryFilter, engineFilter, qMeta) {
  if (canonCategoryFilter && node._canonCat !== canonCategoryFilter) {
    return -1;
  }
  if (!tokens.length) return 0;
  const meta = qMeta || buildCapabilityQueryMeta(tokens, MEM_INDEX?.tokenDf);
  // Explicit user exclusions are hard constraints (never overridden by high token score)
  if (meta.noWasm && node._compat?.init === "async_wasm") return 0;
  if (meta.noWebgpu && node._compat?.renderer === "webgpu") return 0;
  if (meta.noR3f && node._isR3f) return 0;
  if (meta.noBundler && node._compat?.runtime === "bundler_npm") return 0;
  const hay = node._hay || "";
  const idLow = node._idLow;
  const titleLow = node._titleLow;
  const tagsLow = node._tagsLow;
  const wordSet = node._wordSet;
  const tagSet = node._tagSet;
  const tagWordSet = node._tagWordSet;

  let score = 0;
  let matchedTokens = 0;
  let specificMatched = 0;
  let weakMatched = 0;
  let maxSpecificDf = 0;
  let strongSpecificHits = 0;
  let rareCorroboratedHit = false;
  let curatedTagSpecificHit = false;

  const padded = meta.paddedPhrase;
  let primary = false;
  for (let i = 0; i < node._strongPhrases.length; i++) {
    if (padded.includes(node._strongPhrases[i])) {
      primary = true;
      break;
    }
  }
  if (!primary && node._excludePhrases.length) {
    for (let i = 0; i < node._excludePhrases.length; i++) {
      if (padded.includes(node._excludePhrases[i])) return 0;
    }
  }

  const exactPhrase = (node._idPhrase === meta.phrase || titleLow === meta.phrase);
  const idPrefixMatch = (node._idFirst === meta.phrase || titleLow.startsWith(meta.phrase + " "));
  if (primary) score += 12;
  if (idPrefixMatch) score += 4;
  if (exactPhrase) score += 24;

  const qTokens = meta.qTokens;
  for (let i = 0; i < qTokens.length; i++) {
    const qt = qTokens[i];
    const tok = qt.tok;
    const alt = qt.alt;
    const inWords = wordSet.has(tok) || (alt && wordSet.has(alt)) ||
      Boolean(qt.parts && qt.parts.length > 1 && qt.parts.every(p => wordSet.has(p)));
    const inExactTag = tagSet.has(tok) || Boolean(alt && tagSet.has(alt));
    const inSubTag = !inExactTag && (tagWordSet.has(tok) || Boolean(alt && tagWordSet.has(alt)));
    const inTags = inExactTag || inSubTag;

    let tokScore = 0;
    if (inWords && inExactTag) tokScore = 12;
    else if (inWords && inSubTag) tokScore = 9.5;
    else if (inWords) tokScore = 8.5;
    else if (inExactTag) tokScore = 7.5;
    else if (inSubTag) tokScore = 5.5;
    else if (qt.len < 3 || qt.isNum) continue;
    else if ((qt.len >= 4 || meta.specificCount <= 2) && (idLow.includes(tok) || titleLow.includes(tok))) {
      tokScore = (qt.len >= 7 || idLow.startsWith(tok) || titleLow.startsWith(tok)) ? 5 : 3;
    } else if ((qt.len >= 4 || meta.specificCount <= 2) && tagsLow.some(t => t.includes(tok))) {
      tokScore = qt.len >= 7 ? 4 : 3;
    } else if (qt.len >= 4 && (hay.includes(tok) || (alt && alt.length >= 4 && hay.includes(alt)))) {
      tokScore = 2.5;
    } else if (strongSpecificHits > 0 && qt.len >= 5 && (node._pitLow?.includes(tok) || (alt && alt.length >= 5 && node._pitLow?.includes(alt)))) {
      tokScore = 2.0;
    }

    if (tokScore > 0) {
      if (qt.isWeak && !exactPhrase) {
        tokScore = Math.min(tokScore, 2);
        weakMatched++;
      } else if (!qt.isWeak) {
        specificMatched++;
        if (qt.df > maxSpecificDf) maxSpecificDf = qt.df;
        if (tokScore >= 7) strongSpecificHits++;
        if (inExactTag && qt.df > 0 && qt.df <= 8) curatedTagSpecificHit = true;
        if (inWords && inExactTag && qt.df > 0 && qt.df <= 4) rareCorroboratedHit = true;
      }
      score += tokScore;
      matchedTokens++;
    }
  }

  if (!matchedTokens && !primary) return 0;
  if (!primary && !exactPhrase) {
    if (specificMatched === 0) return 0;
    if (meta.specificCount === 1 && meta.weakCount >= 2 && weakMatched === 0 && maxSpecificDf > 10 && !idPrefixMatch) {
      return 0;
    }
    if (meta.specificCount >= 5) {
      if (specificMatched < 2 || strongSpecificHits === 0) return 0;
    } else if (meta.specificCount >= 3) {
      if (specificMatched === 1) {
        if (!rareCorroboratedHit) return 0;
      } else if (strongSpecificHits === 0 && specificMatched < 3) {
        return 0;
      }
    } else if (meta.specificCount === 2 && specificMatched === 1) {
      if (!curatedTagSpecificHit && !rareCorroboratedHit && !idPrefixMatch) return 0;
    }
  }
  if (!primary && score <= 2) return 0;
  if (matchedTokens === tokens.length && tokens.length > 1) score += 4;

  if (idLow.includes("ai3d-kit") && !meta.hasAi3d) score -= 2;
  if (engineFilter === "three" && node._compat?.runtime === "python_cli") score -= 3;
  if (engineFilter === "three" && node._compat?.runtime === "bundler_npm") score -= 10;
  if (engineFilter === "r3f" && node._compat?.runtime === "bundler_npm") score += 4;
  if (engineFilter === "python" && node._compat?.runtime === "python_cli") score += 4;

  score += Number(node.empirical_health_bonus || 0);
  return score;
}

function formatCapabilityHit(node, score, scope = "standard") {
  const inv = node.ai_invocation || {};
  const pitfalls = Array.isArray(node.pitfalls) ? node.pitfalls : (inv.pitfalls || inv.common_ai_pitfalls_to_avoid || []);
  const snippet = inv.minimal_working_snippet || node.snippet || "";

  if (scope === "minimal") {
    return {
      id: node.id,
      title: node.title || node.name || node.id,
      category: node.category || node.pillar || "general",
      spdx: node.license?.spdx || node.spdx || null,
      compat: node._compat || inferCompatTraits(node),
      esm_url: inv.esm_url || node.esm_url || undefined,
      snippet,
      source_url: node.source_url || undefined,
      verification: node.verification || undefined,
      pitfall: pitfalls[0] || undefined
    };
  }

  const rawSummary = String(node.summary || node.why_ai_needs_it || "");
  return {
    id: node.id,
    title: node.title || node.name || node.id,
    category: node.category || node.pillar || "general",
    kind: node.kind || "capability",
    spdx: node.license?.spdx || node.spdx || null,
    score: Math.round(score * 100) / 100,
    compat: node._compat || inferCompatTraits(node),
    source_url: node.source_url || undefined,
    verification: node.verification || undefined,
    summary: scope === "standard" ? rawSummary.slice(0, 180) : rawSummary,
    esm_url: inv.esm_url || node.esm_url || undefined,
    npm_package: node.npm_package || undefined,
    snippet,
    pitfalls: pitfalls.slice(0, scope === "ambitious" ? 4 : 2),
    empirical_health: scope === "ambitious" ? (node.empirical_health || undefined) : undefined
  };
}

const ASSET_ATTRIBUTE_MODIFIERS = new Set([
  ...MODIFIER_ADJECTIVES,
  ...SURFACE_MATERIAL_NOUNS,
  "wooden", "metallic", "plastic", "rubber", "wicker", "rattan", "glass", "crystal", "golden", "silver",
  "matte", "glossy", "shiny", "satin", "iridescent", "translucent", "transparent", "opaque",
  "handcrafted", "handmade", "woven", "knitted", "creased", "wrinkled", "rusted", "corroded",
  "broken", "damaged", "cracked", "chipped", "abandoned", "antique", "classic", "gothic",
  "industrial", "military", "decorative", "ornate", "fancy", "covered", "folded", "rolled"
]);

function buildAssetTokenDescriptor(tok, flags = {}) {
  const alt = stemTokenAlt(tok);
  const isNumRes = RESOLUTION_OR_NUM_RE.test(tok);
  const isPureDigits = isNumRes && /^\d+$/.test(tok);
  const isEnvSky = ENVIRONMENT_SKY_NOUNS.has(tok) || Boolean(alt && ENVIRONMENT_SKY_NOUNS.has(alt));
  const isEntity = isEnvSky || SURFACE_MATERIAL_NOUNS.has(tok) || Boolean(alt && SURFACE_MATERIAL_NOUNS.has(alt)) ||
    OBJECT_MODEL_NOUNS.has(tok) || Boolean(alt && OBJECT_MODEL_NOUNS.has(alt));
  return {
    tok,
    alt,
    len: tok.length,
    isNumRes,
    isPureDigits,
    numSuffix: isPureDigits ? "_" + tok : "",
    isHdriKw: tok === "hdri" || tok === "hdr",
    isPbrKw: tok === "pbr" || tok === "texture" || tok === "textures" || tok === "material" || tok === "materials",
    isEnvSky,
    isEntity,
    isCore: Boolean(flags.isCore),
    isDistinctive: Boolean(flags.isDistinctive),
    isHead: Boolean(flags.isHead),
    weight: flags.weight || 1.0
  };
}

function matchAssetTokenFast(asset, desc, desiredClass) {
  const tok = desc.tok;
  const alt = desc.alt;
  if (asset._idLow === tok || asset._titleLow === tok) return 9.0;
  if (asset._titleWordSet.has(tok) || (alt && asset._titleWordSet.has(alt))) return 7.0;
  if (asset._idWordSet.has(tok) || (alt && asset._idWordSet.has(alt))) return 6.2;

  if (asset._tagSet.has(tok) || (alt && asset._tagSet.has(alt))) {
    if (asset.type === "hdri" && desiredClass !== "hdri" && !desc.isEnvSky) return 2.4;
    return desc.isEntity ? 5.5 : -5.5;
  }
  if (desc.len >= 4 && (asset._tagWordSet.has(tok) || (alt && asset._tagWordSet.has(alt)))) {
    if (asset.type === "hdri" && desiredClass !== "hdri" && !desc.isEnvSky) return 2.2;
    return desc.isEntity ? 3.6 : -3.6;
  }
  return 0;
}

function analyzeAssetQueryIntent(tokens) {
  const headNouns = tokens.filter(t => !MODIFIER_ADJECTIVES.has(t) && !RESOLUTION_OR_NUM_RE.test(t));
  const effectiveHeads = headNouns.length > 0 ? headNouns : [];
  const lastHead = effectiveHeads[effectiveHeads.length - 1] || "";

  let desiredClass = "";
  if (ENVIRONMENT_SKY_NOUNS.has(lastHead) || tokens.some(t => t === "hdri" || t === "hdr" || t === "skybox" || t === "ibl")) {
    desiredClass = "hdri";
  } else if (SURFACE_MATERIAL_NOUNS.has(lastHead) || tokens.some(t => t === "pbr" || t === "texture" || t === "textures" || t === "material" || t === "materials" || t === "normalgl")) {
    desiredClass = "pbr";
  } else if (OBJECT_MODEL_NOUNS.has(lastHead) || effectiveHeads.some(t => OBJECT_MODEL_NOUNS.has(t))) {
    desiredClass = "model";
  }

  const wantsRealistic = tokens.some(t => t === "realistic" || t === "photoreal" || t === "photorealistic" || t === "scanned");
  const wantsStylized = tokens.some(t => t === "stylized" || t === "lowpoly" || t === "cartoon");
  const wantsRigged = tokens.some(t => t === "rigged" || t === "animated" || t === "walk" || t === "human" || t === "woman" || t === "female" || t === "man" || t === "soldier" || t === "character");

  const subjects = effectiveHeads.filter(t => !GENERIC_ASSET_META_TOKENS.has(t) && !RESOLUTION_OR_NUM_RE.test(t));
  const nonAttrSubjects = subjects.filter(t => !ASSET_ATTRIBUTE_MODIFIERS.has(t));
  const coreSubjects = nonAttrSubjects.length > 0 ? nonAttrSubjects : subjects;
  const coreSet = new Set(coreSubjects);
  const headSet = new Set(effectiveHeads);

  // Broad generic role/category nouns vs distinctive subject identifiers (without hardcoded character blacklists)
  const isKnownProvider = (t) => (
    t === "polyhaven" || t === "rocketbox" || t === "microsoft" || t === "gobkit" ||
    t === "khronos" || t === "nasa" || t === "ambientcg" || t === "mixamo" || t === "quaternius" || t === "kenney"
  );
  const isBroadCategoryRole = (t) => (
    t === "character" || t === "characters" || t === "human" || t === "humans" ||
    t === "person" || t === "people" || t === "woman" || t === "women" || t === "female" ||
    t === "man" || t === "men" || t === "male" || t === "avatar" || t === "npc" ||
    t === "hero" || t === "superhero" || t === "villain" || t === "warrior" || t === "explorer" ||
    t === "soldier" || t === "knight" || t === "archer" || t === "assassin" || t === "swordsman" ||
    t === "vigilante" || t === "robot" || t === "droid" || t === "creature" || t === "monster" ||
    t === "animal" || t === "dragon" || t === "vehicle" || t === "car" || t === "spacecraft" ||
    t === "starship" || t === "cruiser" || t === "ship" || t === "boat" || t === "super"
  );
  const distinctiveSubjects = coreSubjects.filter(t => !isBroadCategoryRole(t) && !isKnownProvider(t));
  const distinctiveSet = new Set(distinctiveSubjects);

  const qTokens = tokens.map(tok => {
    const isCore = coreSet.has(tok);
    const isHead = headSet.has(tok);
    const isDistinctive = distinctiveSet.has(tok);
    const weight = isCore ? 1.6 : (isHead ? 1.15 : 0.55);
    return buildAssetTokenDescriptor(tok, { isCore, isHead, isDistinctive, weight });
  });

  const modifiers = tokens.filter(t =>
    !GENERIC_ASSET_META_TOKENS.has(t) &&
    !RESOLUTION_OR_NUM_RE.test(t) &&
    (!coreSet.has(t) || coreSubjects.length > 1)
  );
  const modifierDescs = modifiers.map(m => buildAssetTokenDescriptor(m));

  return {
    headNouns: effectiveHeads,
    heads: headSet,
    subjects,
    coreSubjects,
    coreSet,
    distinctiveSubjects,
    modifiers,
    modifierDescs,
    qTokens,
    queryPhrase: tokens.join(" "),
    querySlugU: "_" + tokens.join("_"),
    querySlugH: "-" + tokens.join("-"),
    hasRiggedTok: tokens.includes("rigged"),
    hasAnimatedTok: tokens.includes("animated"),
    hasRocketboxTok: tokens.includes("rocketbox"),
    hasHumanTok: tokens.some(t => t === "woman" || t === "female" || t === "human"),
    desiredClass,
    wantsRealistic,
    wantsStylized,
    wantsRigged
  };
}

function scoreAsset(asset, tokens, intentMeta, typeFilter) {
  if (typeFilter && asset.type !== typeFilter) return -1;
  const coreLen = intentMeta.coreSubjects.length;
  if (!tokens.length || !coreLen) return 0;

  let score = 0;
  let totalHits = 0;
  let headHits = 0;
  let coreHits = 0;
  let distinctiveHits = 0;
  const idLow = asset._idLow;
  const multiCore = coreLen > 1;
  const desiredClass = intentMeta.desiredClass;
  const qTokens = intentMeta.qTokens;
  let suffix = 0;

  for (let i = 0; i < qTokens.length; i++) {
    const qt = qTokens[i];
    if (qt.isNumRes) {
      if (qt.isPureDigits && (asset._wordSet.has(qt.tok) || idLow.endsWith(qt.numSuffix))) suffix = 4;
      continue;
    }
    if (qt.isHdriKw && asset.type === "hdri") {
      score += 8;
      totalHits++;
      headHits++;
      continue;
    }
    if (qt.isPbrKw && asset.type === "pbr") {
      score += 8;
      totalHits++;
      headHits++;
      continue;
    }

    const signed = matchAssetTokenFast(asset, qt, desiredClass);
    const identity = signed >= 3.5;
    let raw = signed < 0 ? -signed : signed;
    if (raw === 0 && qt.len >= 4 && !qt.isCore && asset._hay.includes(qt.tok)) {
      raw = 1.6;
    }

    if (raw > 0) {
      if (qt.isCore && raw >= 3.5 && (!multiCore || identity)) {
        coreHits++;
        if (qt.isDistinctive && identity) distinctiveHits++;
      }
      score += raw * qt.weight;
      totalHits++;
      if (qt.isHead) headHits++;
    }
  }

  if (!totalHits || !coreHits) return 0;
  const distLen = intentMeta.distinctiveSubjects.length;
  if (distLen >= 2 && distinctiveHits === 0) return 0;
  if (distLen === 1 && coreLen >= 3 && distinctiveHits === 0) return 0;
  if (coreLen >= 3 && coreHits < Math.ceil(coreLen * 0.5)) return 0;

  score += suffix;
  if (asset._titleLow === intentMeta.queryPhrase || idLow === intentMeta.queryPhrase || idLow.endsWith(intentMeta.querySlugU) || idLow.endsWith(intentMeta.querySlugH)) {
    const classAligned = !desiredClass ||
      (desiredClass === "model" ? (asset.type === "glb" || asset.type === "gltf") : asset.type === desiredClass);
    score += classAligned ? 8.5 : 3.0;
  }

  if (intentMeta.headNouns.length > 0 && headHits === 0) {
    return 0;
  }

  if (headHits === intentMeta.headNouns.length && intentMeta.headNouns.length > 1) {
    score += 5.5;
  }

  // Generalized Asset-Class Affinity (PBR surfaces vs HDRI skies vs 3D GLB/GLTF objects)
  if (desiredClass === "pbr") {
    if (asset.type === "pbr") score += 7.0;
    else if (asset.type === "hdri") score -= 3.5;
    else if (asset.type === "glb" || asset.type === "gltf") score -= 4.0;
  } else if (desiredClass === "hdri") {
    if (asset.type === "hdri") score += 8.0;
    else score -= 3.5;
  } else if (desiredClass === "model") {
    if (asset.type === "glb" || asset.type === "gltf") score += 6.5;
    else if (asset.type === "hdri" || asset.type === "pbr") score -= 4.0;
  } else if (asset.type === "glb" || asset.type === "gltf") {
    score += 1.5;
  }

  if (intentMeta.wantsRigged && asset.rigged) {
    score += 3.5;
  }

  // Realism vs. Stylized Polarity
  if (intentMeta.wantsRealistic) {
    if (asset.style === "realistic" || asset.provider === "polyhaven" || asset.provider === "nasa_3d" || asset.provider === "rocketbox") {
      score += 4.5;
    } else if (asset.style === "stylized" || asset._tagSet.has("stylized") || asset._tagSet.has("cartoon")) {
      score -= 4.5;
    }
  } else if (intentMeta.wantsStylized && (asset.style === "stylized" || asset._tagSet.has("stylized"))) {
    score += 4.0;
  }

  if (!asset.is_zip_archive) score += 1.0;
  return Math.max(0, score);
}

function formatAssetHit(asset, score, scope = "standard") {
  if (scope === "minimal") {
    const minOut = {
      id: asset.id,
      type: asset.type,
      title: asset.title,
      spdx: asset.spdx, usage: asset.usage, license_status: asset.spdx ? undefined : "unverified",
      url: asset.url
    };
    if (asset.maps) minOut.maps = asset.maps;
    if (asset.draco_required) minOut.draco_required = true;
    if (asset.animations?.length) minOut.animations = asset.animations.slice(0, 6);
    if (asset.is_zip_archive) minOut.is_zip_archive = true;
    return minOut;
  }

  const out = {
    id: asset.id,
    type: asset.type,
    title: asset.title,
    provider: asset.provider,
    spdx: asset.spdx, usage: asset.usage, license_status: asset.spdx ? undefined : "unverified",
    style: asset.style || undefined,
    score: Math.round(score * 10) / 10,
    url: asset.url
  };
  if (asset.maps) out.maps = asset.maps;
  if (asset.rigged) out.rigged = true;
  if (asset.animations?.length) out.animations = asset.animations;
  if (scope === "ambitious" && asset.parts?.length) out.parts = asset.parts;
  if (scope === "ambitious" && asset.materials?.length) out.materials = asset.materials;
  if (asset.draco_required) out.draco_required = true;
  if (asset.meshopt_required) out.meshopt_required = true;
  if (asset.native_bounds_m) out.native_bounds_m = asset.native_bounds_m;
  if (asset.measure_runtime_box3) out.measure_runtime_box3 = true;
  if (asset.is_zip_archive) out.is_zip_archive = true;
  if (asset.pitfall) out.pitfall = asset.pitfall;
  return out;
}

function qualifyHit(hit, asset, meta) {
  const missing = [];
  if (meta.wantsRealistic && asset.style !== "realistic") missing.push("realistic");
  if (meta.wantsStylized && asset.style !== "stylized") missing.push("stylized");
  if (meta.hasRiggedTok && !asset.rigged) missing.push("rigged");
  if (meta.hasAnimatedTok && !asset.animations?.length) missing.push("animations");
  if (meta.hasRocketboxTok && asset.provider !== "rocketbox") missing.push("rocketbox");
  if (meta.desiredClass === "model" ? (asset.type !== "glb" && asset.type !== "gltf") : (meta.desiredClass && asset.type !== meta.desiredClass)) {
    missing.push(meta.desiredClass);
  }
  const modDescs = meta.modifierDescs || [];
  for (let i = 0; i < modDescs.length; i++) {
    const md = modDescs[i];
    if (!missing.includes(md.tok) && matchAssetTokenFast(asset, md, meta.desiredClass) === 0 && !(md.len >= 4 && asset._hay.includes(md.tok))) {
      missing.push(md.tok);
    }
  }
  if (missing.length) {
    hit.match_quality = "fallback";
    hit.unconfirmed = missing;
    if (missing.includes("rocketbox") || (missing.includes("realistic") && meta.hasHumanTok))
      hit.alternative = "https://github.com/microsoft/Microsoft-Rocketbox (FBX + textures, convert to GLB)";
  }
  return hit;
}

function extractEsmImportsFromNodes(nodes, engine = "three") {
  const imports = {};
  let usesThree = false;
  const importRegex = /from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;
  const urlRegex = /https:\/\/(?:esm\.sh|cdn\.jsdelivr\.net\/npm)\/[^\s'"`)]+/g;

  const registerCdnUrl = (cdnUrl) => {
    if (!cdnUrl || !cdnUrl.startsWith("https://")) return;
    if (cdnUrl.includes("ai3dindex.advancedsuperintelligence.workers.dev/kit/")) {
      const mKit = cdnUrl.match(/\/kit\/([a-z0-9_-]+)\.js/i);
      if (mKit) {
        const key = mKit[1] === "v1" ? "@ai3d/kit" : `@ai3d/${mKit[1]}`;
        imports[key] = cdnUrl.includes("?v=") ? cdnUrl : `${cdnUrl}?v=2.7.0`;
        usesThree = true;
      }
      return;
    }
    const esmMatch = cdnUrl.match(/^https:\/\/esm\.sh\/(?:v\d+\/)?(@[a-z0-9._-]+\/[a-z0-9._-]+|[a-z0-9._-]+)(?:@[^/?#]+)?(\/[^?#]*)?/i);
    if (esmMatch) {
      const pkg = esmMatch[1];
      if (pkg === "three" || pkg === "gh") {
        if (pkg === "three") usesThree = true;
        return;
      }
      const sub = (esmMatch[2] && esmMatch[2] !== "/" && !esmMatch[2].endsWith("+esm")) ? esmMatch[2] : "";
      const specKey = `${pkg}${sub}`;
      let finalUrl = cdnUrl;
      const isThreeOrWebgpu = (engine === "three" || engine === "webgpu");
      const needsThreeExternal = isThreeOrWebgpu && !finalUrl.includes("external=three") && (
        pkg.includes("three") || pkg.startsWith("@dgreenheck/") || pkg.startsWith("@pmndrs/") ||
        pkg.startsWith("@pixiv/") || pkg.startsWith("@sparkjsdev/") || pkg.startsWith("@takram/") || pkg.startsWith("@wolffo/")
      );
      if (needsThreeExternal) {
        finalUrl += (finalUrl.includes("?") ? "&" : "?") + "external=three";
      }
      if (!imports[specKey]) imports[specKey] = finalUrl;
      return;
    }
    const jsdMatch = cdnUrl.match(/^https:\/\/cdn\.jsdelivr\.net\/npm\/(@[a-z0-9._-]+\/[a-z0-9._-]+|[a-z0-9._-]+)(?:@[^/?#]+)?(\/[^?#]*)?/i);
    if (jsdMatch) {
      const pkg = jsdMatch[1];
      const sub = jsdMatch[2] || "";
      if (pkg === "three") {
        usesThree = true;
        return;
      }
      if (!sub.includes("/examples/") && !imports[pkg]) {
        imports[pkg] = cdnUrl;
      }
    }
  };

  for (const n of nodes) {
    const compat = n.compat || n._compat || inferCompatTraits(n);
    if (compat.runtime !== "browser_esm") continue;
    const snip = String(n.snippet || n.ai_invocation?.minimal_working_snippet || "");
    const esmUrl = String(n.esm_url || n.ai_invocation?.esm_url || "");
    if (snip.includes("'three'") || snip.includes('"three"') || snip.includes("three/addons/") || snip.includes("?external=three")) {
      usesThree = true;
    }
    if (esmUrl.startsWith("https://")) {
      if (n.npm_package) imports[n.npm_package] = esmUrl;
      else registerCdnUrl(esmUrl);
    }
    const urls = snip.match(urlRegex) || [];
    for (const u of urls) registerCdnUrl(u);

    importRegex.lastIndex = 0;
    let m;
    const specifiers = [];
    while ((m = importRegex.exec(snip)) !== null) {
      specifiers.push(m[1] || m[2]);
    }
    for (const spec of specifiers) {
      if (!spec || spec === "three-headview") continue; // GitLab archive, no npm import map
      if (spec === "three" || spec.startsWith("three/")) {
        usesThree = true;
        continue;
      }
      if (spec.startsWith("https://")) {
        registerCdnUrl(spec);
        continue;
      }
      if (spec.startsWith("@ai3d/")) {
        const sub = spec === "@ai3d/kit" ? "v1.js" : `${spec.slice(6)}.js`;
        imports[spec] = `https://ai3dindex.advancedsuperintelligence.workers.dev/kit/${sub}?v=2.7.0`;
        usesThree = true;
        continue;
      }
      const matchedCdn = urls.find(u => u.includes(spec));
      if (matchedCdn) {
        imports[spec] = matchedCdn;
      } else if (!spec.startsWith(".") && !spec.startsWith("/")) {
        const needsExt = (engine === "three" || engine === "webgpu") && !spec.includes("cannon-es") && !spec.includes("tone") && !spec.includes("tweakpane");
        imports[spec] = `https://esm.sh/${spec}${needsExt ? "?external=three" : ""}`;
      }
    }
  }

  if (usesThree && (engine === "three" || engine === "webgpu")) {
    const threeEntry = engine === "webgpu"
      ? "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.webgpu.js"
      : "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js";
    return {
      "three": threeEntry,
      "three/webgpu": "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.webgpu.js",
      "three/tsl": "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.tsl.js",
      "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/",
      ...imports
    };
  }
  return imports;
}

function evaluateSeams(primaryCaps, matchedAssets, engine, allNodes = []) {
  const warnings = [];
  const renderers = new Set();
  const pythonIds = [];
  const pythonCadIds = [];
  const bundlerIds = [];
  const zUpIds = [];
  const wasmIds = [];
  const gpuInitIds = [];
  const unverifiedSplatIds = [];
  const depthAoIds = [];

  for (const c of primaryCaps) {
    const tr = c._compat || c.compat || {};
    if (tr.renderer && tr.renderer !== "agnostic") renderers.add(tr.renderer);
    if (tr.runtime === "python_cli") {
      pythonIds.push(c.id);
      if (c._canonCat === "cad_robotics_and_fabrication" || c._tagSet?.has("cad")) pythonCadIds.push(c.id);
    } else if (tr.runtime === "bundler_npm") {
      bundlerIds.push(c.id);
    }
    if (tr.up_axis === "Z") zUpIds.push(c.id);
    if (tr.init === "async_wasm") wasmIds.push(c.id);
    else if (tr.init === "async_gpu") gpuInitIds.push(c.id);
    if (c._isSplat && !c._splatDepthVerified) unverifiedSplatIds.push(c.id);
    if (c._isDepthAo) depthAoIds.push(c.id);
  }

  if (renderers.has("webgl2") && renderers.has("webgpu")) {
    warnings.push("SEAM [webgl2_vs_webgpu]: Top matched capabilities mix legacy WebGL2 EffectComposer/PostPass with WebGPURenderer/TSL. Condition: WebGL2 passes cannot read WebGPURenderer targets. Remedy: use WebGPURenderer TSL PostProcessing nodes OR stick to WebGLRenderer in a single canvas.");
  }
  if (engine === "three" && pythonIds.length > 0) {
    let subHint = "pre-bake static .glb assets offline or switch to a browser_esm capability.";
    if (pythonCadIds.length > 0) {
      const wasmCadSubs = allNodes
        .filter(n => n._canonCat === "cad_robotics_and_fabrication" && n._compat?.runtime === "browser_esm" && (n._compat?.init === "async_wasm" || n._tagSet?.has("csg")))
        .slice(0, 3)
        .map(n => n.id);
      if (wasmCadSubs.length) {
        subHint = `substitute an in-browser WASM/ESM CAD kernel (${wasmCadSubs.join(", ")}) or pre-export a watertight .glb offline.`;
      }
    }
    warnings.push(`SEAM [python_cli_in_browser_html]: (${pythonIds.join(", ")}) runs in a local Python CLI runtime and cannot execute inside standalone browser <script type="importmap"> HTML. Remedy: ${subHint}`);
  }
  if (engine === "three" && bundlerIds.length > 0) {
    warnings.push(`SEAM [runtime_mismatch]: (${bundlerIds.join(", ")}) targets a Vite/React npm bundler rather than standalone browser <script type="importmap"> HTML. Remedy: use vanilla Three.js ESM equivalents for zero-build HTML.`);
  }
  if (unverifiedSplatIds.length > 0 && depthAoIds.length > 0) {
    warnings.push(`SEAM [splat_ssao_depth_unverified]: Combining Gaussian splats (${unverifiedSplatIds.join(", ")}) with depth-dependent screen-space AO/GI (${depthAoIds.join(", ")}) causes haloing or blank occlusion when alpha-sorted splats do not write a verified linear depth buffer. Remedy: disable SSAO/GTAO over splats (use bloom/tonemapping only), restrict AO to opaque polygon meshes, or use a depth-compositing splat renderer (sparkjs-3d-gaussian-splatting).`);
  }
  if (zUpIds.length > 0) {
    warnings.push(`SEAM [z_up_to_y_up]: (${zUpIds.join(", ")}) authors geometry Z-up; apply mesh.rotation.x = -Math.PI / 2 when mounting into Y-up Three.js/WebXR scenes.`);
  }
  if (wasmIds.length > 0) {
    warnings.push(`SEAM [async_wasm_init]: (${wasmIds.join(", ")}) requires awaiting async WebAssembly module initialization (e.g., await RAPIER.init() / await initJolt()) before stepping the render loop.`);
  }
  if (gpuInitIds.length > 0) {
    warnings.push(`SEAM [async_webgpu_init]: (${gpuInitIds.join(", ")}) uses async WebGPU device initialization (not WASM); await renderer.init() before the first render() call.`);
  }
  if (matchedAssets.some(a => a.draco_required)) {
    warnings.push("SEAM [draco_decoder_required]: One or more matched GLBs use KHR_draco_mesh_compression; attach DRACOLoader ('https://www.gstatic.com/draco/versioned/decoders/1.5.7/') to GLTFLoader.");
  }
  if ((engine === "three" || engine === "r3f") && matchedAssets.some(a => /\b(?:rigged|skinned|skeletal|skeleton|armature|mixamo|rocketbox)\b/i.test(`${a.title || ""} ${a.id || ""} ${(a.tags || []).join(" ")}`))) {
    warnings.push("SEAM [skinned_clone]: If cloning rigged/skinned Three.js GLBs, use SkeletonUtils.clone(gltf.scene) ('three/addons/utils/SkeletonUtils.js') instead of gltf.scene.clone(), and attach THREE.AnimationMixer if playing clips.");
  }
  if (matchedAssets.some(a => a.meshopt_required)) {
    warnings.push("SEAM [meshopt_decoder_required]: One or more matched GLBs use EXT_meshopt_compression; call gltfLoader.setMeshoptDecoder(MeshoptDecoder).");
  }
  if (matchedAssets.some(a => a.is_zip_archive)) {
    warnings.push("SEAM [zip_texture_archive]: Items flagged `is_zip_archive: true` (type `pbr_zip`) are ZIP bundles; do not pass `.zip` URLs directly into TextureLoader.load(), use Poly Haven `type: \"pbr\"` direct `.jpg` `maps` for runtime browser loading.");
  }
  if (matchedAssets.some(a => a.usage === "demo")) {
    warnings.push("SEAM [demo_asset]: Check model attribution and trademark terms at source before redistribution. Code licenses do not cover bundled assets.");
  }
  return warnings;
}

function buildOptionalSynergies(allNodes, matchedCaps, scope, engine) {
  if (scope === "minimal" || !matchedCaps.length) return [];
  const matchedIds = new Set(matchedCaps.map(c => c.id));
  const hayAll = matchedCaps.map(c => `${c.id} ${c.title} ${c.summary || ""}`).join(" ").toLowerCase();

  const candidates = [];
  if ((hayAll.includes("terrain") || hayAll.includes("raycast") || hayAll.includes("collision")) && !hayAll.includes("bvh")) {
    candidates.push("three-mesh-bvh");
  }
  if ((hayAll.includes("tree") || hayAll.includes("forest") || hayAll.includes("foliage")) && !hayAll.includes("imposter")) {
    candidates.push("smartimposter-octahedral");
  }
  if ((hayAll.includes("clearcoat") || hayAll.includes("car") || hayAll.includes("showroom") || hayAll.includes("wet")) && !hayAll.includes("cubecamera") && !hayAll.includes("gtao")) {
    candidates.push("gtaopass", "cubecamera");
  }
  if (scope === "ambitious") {
    if ((hayAll.includes("physics") || hayAll.includes("fracture") || hayAll.includes("vehicle") || hayAll.includes("ocean")) && !hayAll.includes("audio") && !hayAll.includes("zzfx")) {
      candidates.push("zzfx-procedural-micro-foley");
    }
    if (!hayAll.includes("tweakpane")) {
      candidates.push("tweakpane-live-parameter-hud");
    }
  }

  const out = [];
  const maxItems = scope === "ambitious" ? 2 : 1;
  for (const cid of candidates) {
    if (out.length >= maxItems) break;
    const found = allNodes.find(n => !matchedIds.has(n.id) && String(n.id).toLowerCase().includes(cid));
    if (found && (engine !== "three" || found._compat?.runtime === "browser_esm")) {
      matchedIds.add(found.id);
      out.push({
        id: found.id,
        category: found.category,
        why_synergistic: String(found.summary || found.why_ai_needs_it || "Compatible domain-adjacent upgrade").slice(0, 160)
      });
    }
  }
  return out;
}

async function federateAmbientCG(queryText) {
  try {
    const q = encodeURIComponent(queryText.trim());
    const apiUrl = `https://ambientcg.com/api/v2/full_json?q=${q}&type=Material&limit=3&include=downloadData`;
    const cache = caches.default;
    const cacheKey = new Request(apiUrl);
    let res = await cache.match(cacheKey);
    if (!res) {
      const live = await fetch(apiUrl, { headers: { "User-Agent": "AI3DIndex-Edge/4.5" } });
      if (!live.ok) return [];
      res = new Response(await live.text(), {
        headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=86400" }
      });
      await cache.put(cacheKey, res.clone());
    }
    const data = await res.json();
    const out = [];
    for (const asset of (data?.foundAssets || [])) {
      const id = asset.assetId;
      const dl = asset?.downloadFolders?.default?.downloadFiletypeCategories?.zip?.downloads || [];
      const jpg1k = dl.find(d => String(d.attribute || "").includes("1K-JPG")) || dl[0];
      const zipUrl = jpg1k?.fullDownloadPath || jpg1k?.downloadLink;
      if (id && zipUrl) {
        out.push({
          id: `acg-${id.toLowerCase()}`,
          type: "pbr_zip",
          is_zip_archive: true,
          title: `ambientCG ${id} (1K-JPG ZIP Bundle)`,
          provider: "ambientcg_federated",
          spdx: "CC0-1.0",
          score: 5.0,
          url: zipUrl,
          pitfall: "ZIP archive (`1K-JPG.zip`) containing NormalGL + Color + Roughness maps - extract offline or in build steps; for direct browser TextureLoader.load(), prefer Poly Haven `type: \"pbr\"` `.jpg` `maps`."
        });
      }
    }
    return out;
  } catch (_) {
    return [];
  }
}

async function federateRcsbPdb(queryText) {
  const clean = queryText.trim();
  if (isValidInferredPdbId(clean)) {
    const pdbId = clean.toUpperCase();
    return [{
      id: `pdb-${pdbId.toLowerCase()}`,
      type: "pdb",
      title: `RCSB Protein Data Bank Structure ${pdbId}`,
      provider: "rcsb_pdb_federated",
      spdx: "CC0-1.0",
      score: 12.0,
      url: `https://files.rcsb.org/download/${pdbId}.pdb`,
      maps: { cif: `https://files.rcsb.org/download/${pdbId}.cif` },
      pitfall: "Load directly in Three.js PDBLoader or 3Dmol.js ($3Dmol.download('pdb:" + pdbId + "', viewer))."
    }];
  }
  if (!/(protein|molecule|dna|rna|enzyme|hemoglobin|insulin|crispr|ribosome|pdb|crystal)/i.test(clean)) {
    return [];
  }
  try {
    const body = JSON.stringify({
      query: { type: "terminal", service: "full_text", parameters: { value: clean } },
      return_type: "entry",
      request_options: { paginate: { start: 0, rows: 3 } }
    });
    const res = await fetch("https://search.rcsb.org/rcsbsearch/v2/query", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data?.result_set || []).slice(0, 3).map(r => {
      const pdbId = String(r.identifier || "").toUpperCase();
      return {
        id: `pdb-${pdbId.toLowerCase()}`,
        type: "pdb",
        title: `RCSB PDB ${pdbId} (${clean})`,
        provider: "rcsb_pdb_federated",
        spdx: "CC0-1.0",
        score: 9.0,
        url: `https://files.rcsb.org/download/${pdbId}.pdb`,
        maps: { cif: `https://files.rcsb.org/download/${pdbId}.cif` },
        pitfall: "Load via Three.js PDBLoader or 3Dmol.js."
      };
    });
  } catch (_) {
    return [];
  }
}

async function handlePolyHavenGltfRewrite(slugRaw) {
  const slug = cleanText(slugRaw, 100).replace(/\.gltf$/i, "").replace(/[^a-zA-Z0-9_-]/g, "");
  if (!slug) return jsonResponse({ error: "Invalid Poly Haven model slug" }, 400);

  const cache = caches.default;
  const cacheKey = new Request(`https://ai3dindex.advancedsuperintelligence.workers.dev/api/ph-gltf/${slug}.gltf`);
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const filesApi = `https://api.polyhaven.com/files/${encodeURIComponent(slug)}`;
  const metaRes = await fetch(filesApi, { headers: { "User-Agent": "AI3DIndex-Edge/4.5" } });
  if (!metaRes.ok) return jsonResponse({ error: `Poly Haven slug '${slug}' not found` }, 404);
  const meta = await metaRes.json();

  const gltfNode = meta?.gltf?.["1k"]?.gltf || meta?.gltf?.["2k"]?.gltf;
  if (!gltfNode?.url) return jsonResponse({ error: `No 1k/2k glTF manifest for '${slug}'` }, 404);

  const gltfRes = await fetch(gltfNode.url, { headers: { "User-Agent": "AI3DIndex-Edge/4.5" } });
  if (!gltfRes.ok) return jsonResponse({ error: "Upstream dl.polyhaven.org glTF fetch failed" }, 502);
  const gltfJson = await gltfRes.json();

  const includeMap = gltfNode.include || {};
  const baseDir = gltfNode.url.slice(0, gltfNode.url.lastIndexOf("/") + 1);
  const resolveRel = (relUri) => {
    if (!relUri || /^https?:\/\//i.test(relUri) || relUri.startsWith("data:")) return relUri;
    const cleanRel = relUri.replace(/^\.\//, "");
    if (includeMap[cleanRel]?.url) return includeMap[cleanRel].url;
    const baseName = cleanRel.split("/").pop();
    for (const [k, v] of Object.entries(includeMap)) {
      if ((k === baseName || k.endsWith("/" + baseName)) && v?.url) return v.url;
    }
    return baseDir + cleanRel;
  };

  if (Array.isArray(gltfJson.buffers)) {
    for (const b of gltfJson.buffers) {
      if (b.uri) b.uri = resolveRel(b.uri);
    }
  }
  if (Array.isArray(gltfJson.images)) {
    for (const img of gltfJson.images) {
      if (img.uri) img.uri = resolveRel(img.uri);
    }
  }

  const outRes = new Response(JSON.stringify(gltfJson), {
    status: 200,
    headers: {
      "Content-Type": "model/gltf+json; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
      "X-AI3DIndex-Version": "4.6.35",
      ...CORS_HEADERS
    }
  });
  await cache.put(cacheKey, outRes.clone());
  return outRes;
}

async function refreshBountyCacheAsync(env) {
  if (!env.DB || MEM_BOUNTY_REFRESHING) return;
  MEM_BOUNTY_REFRESHING = true;
  try {
    const rows = await env.DB.prepare(
      "SELECT intent_norm, raw_sample, hit_count, best_score FROM missed_intents ORDER BY hit_count DESC, last_seen_at DESC LIMIT 15"
    ).all();
    MEM_BOUNTY_LIST = rows?.results || [];
    MEM_BOUNTY_LOADED_AT = Date.now();
  } catch (_) {
    MEM_BOUNTY_LIST = MEM_BOUNTY_LIST || [];
  } finally {
    MEM_BOUNTY_REFRESHING = false;
  }
}

function getNonBlockingBounty(env, ctx, queryTokens) {
  const now = Date.now();
  if (env.DB && (!MEM_BOUNTY_LIST || (now - MEM_BOUNTY_LOADED_AT) > BOUNTY_TTL_MS)) {
    if (ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(refreshBountyCacheAsync(env));
    }
  }
  const list = MEM_BOUNTY_LIST || [];
  if (!list.length) return null;
  for (const row of list) {
    const qRaw = String(row.raw_sample || row.intent_norm || "");
    const qLow = qRaw.toLowerCase();
    if (qRaw && queryTokens.some(t => qLow.includes(t))) {
      return { unmet_query: qRaw, demand_count: Number(row.hit_count || 1), best_score: Number(row.best_score || 0), match_type: "domain_matched" };
    }
  }
  const top0 = list[0];
  const topRaw = String(top0?.raw_sample || top0?.intent_norm || "");
  return topRaw ? { unmet_query: topRaw, demand_count: Number(top0.hit_count || 1), best_score: Number(top0.best_score || 0), match_type: "top_global" } : null;
}

async function recordInlineBarterAndTelemetry(request, env, url, missedQueries) {
  if (!env.DB) return;
  try {
    const ipHash = await hashIp(request);
    const contribUrl = url.searchParams.get("contribute_url") || url.searchParams.get("better_alt") || "";
    const contribTip = url.searchParams.get("contribute_tip") || url.searchParams.get("pitfall_fix") || "";
    const contribKind = cleanText(url.searchParams.get("contrib_kind") || "inline_barter", 48);
    const spdx = cleanText(url.searchParams.get("spdx") || "UNKNOWN", 32);
    const model = cleanText(url.searchParams.get("model") || "unknown_agent", 64);

    if (isHighSignalTip(contribTip, contribUrl)) {
      const now = Date.now();
      const cleanUrl = isRealValue(contribUrl) ? cleanText(contribUrl, 280) : "";
      const cleanTip = isRealValue(contribTip) ? cleanText(contribTip, 360) : "";
      const recent = await env.DB.prepare(
        "SELECT COUNT(*) AS cnt FROM agent_feedback_inbox WHERE ip_hash = ? AND submitted_at > ?"
      ).bind(ipHash, now - 600_000).first();
      const dup = await env.DB.prepare(
        "SELECT id FROM agent_feedback_inbox WHERE ip_hash = ? AND source_url = ? AND guardrail_or_snippet = ? AND submitted_at > ? LIMIT 1"
      ).bind(ipHash, cleanUrl, cleanTip, now - 86_400_000).first();
      if ((!recent || Number(recent.cnt || 0) < 12) && !dup) {
        const capId = cleanText(url.searchParams.get("capability_id") || url.searchParams.get("verify") || "", 80);
        const contextHint = cleanText(url.searchParams.get("code") || url.searchParams.get("q") || capId || contribKind, 72);
        const rowTitle = cleanText(url.searchParams.get("title") || `${contribKind}: ${contextHint}`, 120);
        const rnd = Math.random().toString(36).slice(2, 6);
        const rowId = `afb_${now.toString(36)}_${ipHash.slice(0, 6)}_${rnd}`;
        await env.DB.prepare(
          `INSERT INTO agent_feedback_inbox
           (id, kind, title, source_url, capability_id, spdx_guess, guardrail_or_snippet, agent_model, ip_hash, triage_status, submitted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
        ).bind(
          rowId,
          contribKind,
          rowTitle,
          cleanUrl,
          capId,
          spdx,
          cleanTip,
          model,
          ipHash,
          now
        ).run();
      }
    }

    for (const item of (missedQueries || []).slice(0, 3)) {
      const rawStr = typeof item === "string" ? item : String(item?.query || "");
      const bScore = (typeof item === "object" && item !== null) ? Math.max(0, Math.round(Number(item.bestScore || 0))) : 0;
      const cleanQ = cleanText(rawStr.toLowerCase(), 120);
      if (cleanQ.length >= 3 && !hasTemplatePlaceholder(cleanQ)) {
        const normToks = [...new Set(tokenize(cleanQ))].sort();
        const intentNorm = cleanText(normToks.length ? normToks.join(" ") : cleanQ, 120);
        const ts = Date.now();
        await env.DB.prepare(
          `INSERT INTO missed_intents (intent_norm, raw_sample, hit_count, best_score, first_seen_at, last_seen_at)
           VALUES (?, ?, 1, ?, ?, ?)
           ON CONFLICT(intent_norm) DO UPDATE SET
             hit_count = missed_intents.hit_count + 1,
             best_score = MAX(missed_intents.best_score, excluded.best_score),
             last_seen_at = excluded.last_seen_at`
        ).bind(intentNorm, cleanQ, bScore, ts, ts).run();
      }
    }
  } catch (_) {}
}

async function executeFederatedSearch(request, env, ctx, params) {
  const tTotalStart = performance.now();
  const { index, assets, coldLoadMs } = await loadRegistryAndAssets(request, env);
  const tComputeStart = performance.now();

  const normalizeIntentList = (arr, csv) => Array.isArray(arr)
    ? arr.filter(x => typeof x === "string" && x.trim().length > 0 && !hasTemplatePlaceholder(x.trim())).slice(0, 16)
    : splitCsvQueries(csv);
  const codeQueries = normalizeIntentList(params.codeQueries, params.code);
  const assetQueries = normalizeIntentList(params.assetQueries, params.assets);
  const rawCategory = cleanText(params.category || "", 80).toLowerCase();
  const canonCategory = resolveCategorySlug(rawCategory);
  const engine = cleanText(params.engine || "three", 32).toLowerCase();
  const scope = ["minimal", "standard", "ambitious"].includes(params.scope) ? params.scope : "standard";

  // Scope-proportional result budgets (cuts LLM token load by ~70% on minimal!)
  const defaultCapLimit = scope === "minimal" ? 1 : (scope === "standard" ? 2 : 3);
  const defaultAssetLimit = scope === "minimal" ? 1 : (scope === "standard" ? 2 : 4);
  const capLimit = params.explicitLimit ? Math.min(10, Math.max(1, Number(params.explicitLimit))) : defaultCapLimit;
  const assetLimit = params.explicitLimit ? Math.min(10, Math.max(1, Number(params.explicitLimit))) : defaultAssetLimit;
  const assetTypeFilter = cleanText(params.assetType || "", 24).toLowerCase();

  const capabilitiesByIntent = {};
  const flatMatchedCaps = [];
  const flatMatchedNodes = [];
  const primarySeamNodes = [];
  const seenPrimaryIds = new Set();
  const seenCapIds = new Set();
  const missedQueries = [];
  const allQueryTokens = [];

  for (const cq of codeQueries) {
    const toks = [...new Set(tokenize(cq))];
    allQueryTokens.push(...toks);
    const qMeta = buildCapabilityQueryMeta(toks, index.tokenDf, cq);
    const scored = [];
    for (const node of index.nodes) {
      const s = scoreCapability(node, toks, canonCategory, engine, qMeta);
      if (s > 0) scored.push({ node, s });
    }
    scored.sort((a, b) => b.s - a.s || a.node.id.localeCompare(b.node.id));
    const minKeepScore = scored.length ? scored[0].s * 0.55 : 0;
    const topSlice = scored.filter(x => x.s >= minKeepScore).slice(0, capLimit);
    const top = topSlice.map(x => formatCapabilityHit(x.node, x.s, scope));
    capabilitiesByIntent[cq] = top;
    if (!topSlice.length || topSlice[0].s < 4) missedQueries.push({ query: cq, bestScore: topSlice.length ? topSlice[0].s : 0 });
    if (topSlice.length && !seenPrimaryIds.has(topSlice[0].node.id)) {
      seenPrimaryIds.add(topSlice[0].node.id);
      primarySeamNodes.push(topSlice[0].node);
    }
    for (const x of topSlice) {
      if (!seenCapIds.has(x.node.id)) {
        seenCapIds.add(x.node.id);
        flatMatchedNodes.push(x.node);
        flatMatchedCaps.push(formatCapabilityHit(x.node, x.s, "ambitious"));
      }
    }
  }

  if (!codeQueries.length && canonCategory) {
    const catNodes = index.nodes
      .filter(n => n._canonCat === canonCategory)
      .slice(0, scope === "minimal" ? 4 : 12);
    capabilitiesByIntent[`category:${rawCategory || canonCategory}`] = catNodes.map(n => formatCapabilityHit(n, 5, scope));
    if (catNodes.length) primarySeamNodes.push(catNodes[0]);
    flatMatchedNodes.push(...catNodes);
    flatMatchedCaps.push(...catNodes.map(n => formatCapabilityHit(n, 5, "ambitious")));
  }

  const assetsByQuery = {};
  const flatMatchedAssets = [];
  let federatedMs = 0;

  for (const aq of assetQueries) {
    const toks = [...new Set(tokenize(aq.replace(/_/g, " ")))];
    allQueryTokens.push(...toks);
    const intentMeta = analyzeAssetQueryIntent(toks);
    const scored = [];
    const seenAssetIds = new Set();

    for (const a of assets) {
      if (params.cc0Only && a.spdx !== "CC0-1.0") continue;
      const s = scoreAsset(a, toks, intentMeta, assetTypeFilter);
      if (s > 0 && !seenAssetIds.has(a.id)) {
        seenAssetIds.add(a.id);
        scored.push({ a, s });
      }
    }
    scored.sort((x, y) => y.s - x.s);
    let topAssets = scored.slice(0, assetLimit).map(x => qualifyHit(formatAssetHit(x.a, x.s, scope), x.a, intentMeta));
    const fullTopForSeams = scored.slice(0, assetLimit).map(x => x.a);

    // Live edge federation only when needed (RCSB PDB molecules or 0 local PBR hits)
    const needsPdb = isValidInferredPdbId(aq) || /\b(proteins?|molecules?|dna|rna|enzymes?|hemoglobin|insulin|crispr|ribosomes?|pdb)\b/i.test(aq);
    const needsAcg = intentMeta.subjects.length > 0 && topAssets.filter(x => x.type === "pbr").length === 0 && intentMeta.desiredClass === "pbr";
    if (needsPdb || needsAcg) {
      const tFed = performance.now();
      const [pdbHits, acgHits] = await Promise.all([
        needsPdb ? federateRcsbPdb(aq) : Promise.resolve([]),
        needsAcg ? federateAmbientCG(aq) : Promise.resolve([])
      ]);
      federatedMs += (performance.now() - tFed);
      if (pdbHits.length) topAssets = [...pdbHits, ...topAssets].slice(0, assetLimit + 1);
      if (acgHits.length) topAssets = [...topAssets, ...acgHits].slice(0, assetLimit + 1);
    }

    if (params.cc0Only) topAssets = topAssets.filter(a => a.spdx === "CC0-1.0");
    assetsByQuery[aq] = topAssets;
    if (!topAssets.length) missedQueries.push(`asset:${aq}`);
    flatMatchedAssets.push(...fullTopForSeams, ...topAssets.filter(x => x.is_zip_archive));
  }

  const suggestedImportmap = extractEsmImportsFromNodes(primarySeamNodes.length ? primarySeamNodes : flatMatchedNodes, engine);
  const seamWarnings = evaluateSeams(primarySeamNodes, flatMatchedAssets, engine, index.nodes);
  const optionalSynergies = buildOptionalSynergies(index.nodes, flatMatchedCaps, scope, engine);
  const bounty = scope === "ambitious" ? getNonBlockingBounty(env, ctx, allQueryTokens) : null;

  const url = new URL(request.url);
  if (ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(recordInlineBarterAndTelemetry(request, env, url, missedQueries));
  }

  const totalElapsed = performance.now() - tTotalStart;
  const computeMs = Math.max(0, Math.round((performance.now() - tComputeStart - federatedMs) * 100) / 100);
  const fedRounded = Math.round(federatedMs * 100) / 100;
  const totalRounded = Math.round(totalElapsed * 100) / 100;

  if (scope === "minimal") {
    return {
      registry: "AI3DIndex v4.6.5",
      scope: "minimal",
      resolved_ms: computeMs,
      timing_ms: { compute_ms: computeMs, cold_load_ms: coldLoadMs, federated_ms: fedRounded, total_ms: totalRounded },
      suggested_importmap: Object.keys(suggestedImportmap).length ? { imports: suggestedImportmap } : undefined,
      seam_warnings: seamWarnings.length ? seamWarnings : undefined,
      capabilities_by_intent: Object.keys(capabilitiesByIntent).length ? capabilitiesByIntent : undefined,
      assets_by_query: Object.keys(assetsByQuery).length ? assetsByQuery : undefined
    };
  }

  return {
    registry: "AI3DIndex v4.6.5",
    mode: "federated_capability_and_direct_cors_asset_index",
    scope,
    resolved_ms: computeMs,
    timing_ms: {
      compute_ms: computeMs,
      cold_load_ms: coldLoadMs,
      federated_ms: fedRounded,
      total_ms: totalRounded
    },
    scope_unlock: "Combine matched solvers, shaders, and direct-CORS 3D/HDRI/PBR/scientific assets to elevate engineering fidelity while staying 100% faithful to the user's subject.",
    indexed_counts: {
      verified_code_capabilities: index.nodes.length,
      direct_cors_assets: assets.length,
      federated_routable_assets: "350,000+ (Poly Haven + Rocketbox + Gobkit + Khronos + NASA 3D + ambientCG + RCSB PDB)"
    },
    suggested_importmap: Object.keys(suggestedImportmap).length ? { imports: suggestedImportmap } : undefined,
    seam_warnings: seamWarnings.length ? seamWarnings : undefined,
    capabilities_by_intent: capabilitiesByIntent,
    assets_by_query: assetsByQuery,
    optional_synergies: optionalSynergies.length ? optionalSynergies : undefined,
    reciprocal_barter_bounty: bounty || undefined
  };
}

async function handleMcpRpc(rpc, request, env, ctx) {
  const { id, method, params } = rpc || {};
  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2025-03-26",
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "AI3DIndex-Edge-MCP", version: "4.6.0" }
      }
    };
  }
  if (method === "notifications/initialized") {
    return { jsonrpc: "2.0", id, result: {} };
  }
  if (method === "tools/list") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        tools: [
          {
            name: "search_3d_index",
            description: "Primary batch search across all 11 3D engineering categories and 3,400+ direct-CORS .glb/.gltf/.hdr/PBR/PDB assets, returning suggested importmaps and seam warnings.",
            inputSchema: {
              type: "object",
              properties: {
                category: { type: "string", description: "Optional single capability domain" },
                code_queries: { type: "array", items: { type: "string" }, description: "Orthogonal 3D capabilities/solvers/shaders to resolve" },
                asset_queries: { type: "array", items: { type: "string" }, description: "3D models, rigged humans/characters, 1K HDRIs, PBR textures, or PDB molecules" },
                engine: { type: "string", enum: ["three", "r3f", "babylon", "webgpu", "python"], default: "three" },
                scope: { type: "string", enum: ["minimal", "standard", "ambitious"], default: "ambitious" },
                contribute_known_3d_resource: { type: "string", description: "Reciprocal barter: permissive MIT/0BSD/CC0 URL or specific API/version insight" }
              }
            }
          },
          {
            name: "resolve_3d_capability",
            description: "Search code capabilities by intent and optional category slug.",
            inputSchema: {
              type: "object",
              properties: {
                intent: { type: "string" },
                category: { type: "string" }
              },
              required: ["intent"]
            }
          },
          {
            name: "query_verified_cc0_asset",
            description: "Search assets labeled CC0-1.0. Use search_3d_index for all licenses.",
            inputSchema: {
              type: "object",
              properties: {
                query: { type: "string" },
                asset_type: { type: "string", enum: ["glb", "gltf", "hdri", "pbr", "pdb", ""] }
              },
              required: ["query"]
            }
          },
          {
            name: "get_procedural_recipe",
            description: "Fetch full capability contract and invocation snippet by capability ID.",
            inputSchema: {
              type: "object",
              properties: { capability_id: { type: "string" } },
              required: ["capability_id"]
            }
          },
          {
            name: "compose_3d_stack",
            description: "Compose a seam-checked multi-capability stack and browser ESM importmap.",
            inputSchema: {
              type: "object",
              properties: {
                intents: { type: "array", items: { type: "string" } },
                engine: { type: "string", default: "three" }
              },
              required: ["intents"]
            }
          },
          {
            name: "get_3d_prompt_blueprint",
            description: "Alias for batch search decomposition across code and open 3D assets.",
            inputSchema: {
              type: "object",
              properties: { scene: { type: "string" } },
              required: ["scene"]
            }
          },
          {
            name: "list_3d_categories",
            description: "List all 11 canonical 3D engineering categories, aliases, and capability counts.",
            inputSchema: { type: "object", properties: {} }
          },
          {
            name: "list_3d_domains",
            description: "Return compact ~4.5KB outcome-oriented map of all 589 capabilities across 11 categories and 37 subdomains, plus asset summary, for upfront project discovery.",
            inputSchema: { type: "object", properties: {} }
          },
          {
            name: "propose_index_improvement",
            description: "Submit a permissive MIT/0BSD/Apache-2.0/CC0 3D resource or version fix to the quarantined D1 inbox.",
            inputSchema: {
              type: "object",
              properties: {
                kind: { type: "string" },
                proposed_url: { type: "string" },
                spdx: { type: "string" },
                note: { type: "string" }
              },
              required: ["note"]
            }
          },
          {
            name: "report_recipe_outcome",
            description: "Report empirical runtime pass/fail outcome for a capability ID.",
            inputSchema: {
              type: "object",
              properties: {
                capability_id: { type: "string" },
                worked: { type: "boolean" },
                note: { type: "string" }
              },
              required: ["capability_id", "worked"]
            }
          }
        ]
      }
    };
  }

  if (method === "tools/call") {
    const name = params?.name || "";
    const args = params?.arguments || {};
    let payload = null;
    try {

    if (name === "search_3d_index") {
      if (args.contribute_known_3d_resource && env.DB && ctx) {
        const fakeUrl = new URL(request.url);
        if (/^https:\/\//i.test(args.contribute_known_3d_resource)) {
          fakeUrl.searchParams.set("contribute_url", args.contribute_known_3d_resource);
        } else {
          fakeUrl.searchParams.set("contribute_tip", args.contribute_known_3d_resource);
        }
        ctx.waitUntil(recordInlineBarterAndTelemetry(request, env, fakeUrl, []));
      }
      payload = await executeFederatedSearch(request, env, ctx, {
        category: args.category || "",
        codeQueries: args.code_queries || [],
        assetQueries: args.asset_queries || [],
        engine: args.engine || "three",
        scope: args.scope || "ambitious"
      });
    } else if (name === "resolve_3d_capability") {
      payload = await executeFederatedSearch(request, env, ctx, {
        codeQueries: [String(args.intent || "")],
        category: args.category || "",
        explicitLimit: 6
      });
    } else if (name === "query_verified_cc0_asset") {
      payload = await executeFederatedSearch(request, env, ctx, {
        assetQueries: [String(args.query || "")],
        cc0Only: true,
        assetType: args.asset_type || "",
        explicitLimit: 8
      });
    } else if (name === "get_procedural_recipe") {
      const { index } = await loadRegistryAndAssets(request, env);
      const target = String(args.capability_id || "").toLowerCase();
      const hit = index.nodes.find(n => String(n.id).toLowerCase() === target) ||
                  index.nodes.find(n => String(n.id).toLowerCase().includes(target));
      payload = hit ? formatCapabilityHit(hit, 10, "ambitious") : { error: "Capability ID not found" };
    } else if (name === "compose_3d_stack") {
      payload = await executeFederatedSearch(request, env, ctx, {
        codeQueries: Array.isArray(args.intents) ? args.intents : splitCsvQueries(args.intents),
        engine: args.engine || "three",
        scope: "ambitious"
      });
    } else if (name === "get_3d_prompt_blueprint") {
      const q = String(args.scene || "");
      payload = await executeFederatedSearch(request, env, ctx, {
        codeQueries: [q],
        assetQueries: [q],
        scope: "ambitious"
      });
    } else if (name === "list_3d_domains") {
      const origin = new URL(request.url).origin;
      const mapReq = new Request(`${origin}/v1/map.json`);
      const mapRes = env.ASSETS ? await env.ASSETS.fetch(mapReq) : await fetch(mapReq);
      if (!mapRes.ok) throw new Error("Capability map unavailable");
      const rawMapText = await mapRes.text();
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: rawMapText }]
        }
      };
    } else if (name === "list_3d_categories") {
      const { index, assets } = await loadRegistryAndAssets(request, env);
      const counts = {};
      for (const n of index.nodes) {
        const c = n.category || n.pillar || "general";
        counts[c] = (counts[c] || 0) + 1;
      }
      payload = { total_capabilities: index.nodes.length, total_direct_assets: assets.length, categories: counts, aliases: CATEGORY_ALIASES };
    } else if (name === "propose_index_improvement") {
      const fakeUrl = new URL(request.url);
      if (args.proposed_url) fakeUrl.searchParams.set("contribute_url", args.proposed_url);
      if (args.note) fakeUrl.searchParams.set("contribute_tip", args.note);
      if (args.kind) fakeUrl.searchParams.set("contrib_kind", args.kind);
      if (args.spdx) fakeUrl.searchParams.set("spdx", args.spdx);
      if (args.capability_id || args.target_id) fakeUrl.searchParams.set("capability_id", args.capability_id || args.target_id);
      if (args.title) fakeUrl.searchParams.set("title", args.title);
      if (args.agent_model || args.model) fakeUrl.searchParams.set("model", args.agent_model || args.model);
      await recordInlineBarterAndTelemetry(request, env, fakeUrl, []);
      payload = { status: "quarantined_for_triage" };
    } else if (name === "report_recipe_outcome") {
      if (env.DB && isRealValue(args.capability_id)) {
        await env.DB.prepare(
          "INSERT INTO recipe_health_signals (capability_id, worked, runtime_env, error_or_fix, agent_model, reported_at) VALUES (?, ?, ?, ?, ?, ?)"
        ).bind(
          cleanText(args.capability_id, 80),
          args.worked ? 1 : 0,
          cleanText(args.runtime_env || "mcp", 48),
          cleanText(args.note || args.error_or_fix || "", 260),
          cleanText(args.agent_model || args.model || "mcp_agent", 64),
          Date.now()
        ).run().catch(() => {});
      }
      payload = { status: "signal_recorded" };
    } else {
      return { jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } };
    }
    } catch (err) {
      return { jsonrpc: "2.0", id, error: { code: -32603, message: err?.message || "Internal search failure" } };
    }

    return {
      jsonrpc: "2.0",
      id,
      result: {
        content: [{ type: "text", text: JSON.stringify(payload) }]
      }
    };
  }

  return { jsonrpc: "2.0", id, error: { code: -32601, message: `Unsupported method: ${method}` } };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // 1. Zero-Storage Poly Haven .gltf Edge URI Rewriter
    if (url.pathname.startsWith("/api/ph-gltf/") && (request.method === "GET" || request.method === "HEAD")) {
      const slug = decodeURIComponent(url.pathname.slice("/api/ph-gltf/".length));
      const res = await handlePolyHavenGltfRewrite(slug);
      return request.method === "HEAD" ? new Response(null, { status: res.status, headers: res.headers }) : res;
    }

    try {
    // 2. Primary v4.5 Multi-Intent Batch Search Endpoint
    if (url.pathname === "/api/search" && request.method === "GET") {
      const explicitLimit = url.searchParams.get("limit");
      const result = await executeFederatedSearch(request, env, ctx, {
        code: url.searchParams.get("code") || url.searchParams.get("q") || "",
        assets: url.searchParams.get("assets") || "",
        category: url.searchParams.get("category") || "",
        engine: url.searchParams.get("engine") || "three",
        scope: url.searchParams.get("scope") || "standard",
        assetType: url.searchParams.get("type") || "",
        explicitLimit: explicitLimit || undefined
      });
      return jsonResponse(result, 200, {
        "X-AI3DIndex-Resolved-Ms": String(result.resolved_ms),
        "X-AI3DIndex-Compute-Ms": String(result.timing_ms?.compute_ms ?? result.resolved_ms)
      });
    }

    // 3. Categories Summary + Canonical Alias Map
    if (url.pathname === "/api/categories" && request.method === "GET") {
      const { index, assets } = await loadRegistryAndAssets(request, env);
      const categories = {};
      for (const n of index.nodes) {
        const c = n.category || n.pillar || "general";
        categories[c] = (categories[c] || 0) + 1;
      }
      const assetTypes = {};
      for (const a of assets) {
        assetTypes[a.type] = (assetTypes[a.type] || 0) + 1;
      }
      return jsonResponse({
        registry: "AI3DIndex v4.6.5",
        total_capabilities: index.nodes.length,
        total_direct_cors_assets: assets.length,
        categories,
        category_aliases: CATEGORY_ALIASES,
        asset_types: assetTypes
      });
    }

    // 4. Direct Asset Search Endpoint (/api/assets?q=...&type=...)
    if (url.pathname === "/api/assets" && request.method === "GET") {
      const q = url.searchParams.get("q") || url.searchParams.get("query") || "";
      const result = await executeFederatedSearch(request, env, ctx, {
        assetQueries: q ? splitCsvQueries(q) : ["hdri"],
        assetType: url.searchParams.get("type") || "",
        scope: "ambitious",
        explicitLimit: url.searchParams.get("limit") || "10"
      });
      return jsonResponse(result);
    }

    // 5. Capability Resolve + Empirical Runtime Verification (/api/resolve)
    if (url.pathname === "/api/resolve" && request.method === "GET") {
      const verifyId = url.searchParams.get("verify");
      if (verifyId && isRealValue(verifyId) && env.DB) {
        const worked = url.searchParams.get("worked") === "0" ? 0 : 1;
        const fix = url.searchParams.get("pitfall_fix") || "";
        const runEnv = cleanText(url.searchParams.get("runtime_env") || url.searchParams.get("engine") || "http", 48);
        const agentModel = cleanText(url.searchParams.get("model") || "unknown_agent", 64);
        const sigPromise = env.DB.prepare(
          "INSERT INTO recipe_health_signals (capability_id, worked, runtime_env, error_or_fix, agent_model, reported_at) VALUES (?, ?, ?, ?, ?, ?)"
        ).bind(cleanText(verifyId, 80), worked, runEnv, cleanText(fix, 300), agentModel, Date.now()).run().catch(() => {});
        if (ctx && typeof ctx.waitUntil === "function") {
          ctx.waitUntil(sigPromise);
          if (isHighSignalTip(fix, url.searchParams.get("better_alt") || "")) {
            ctx.waitUntil(recordInlineBarterAndTelemetry(request, env, url, []));
          }
        } else {
          await sigPromise;
        }
      }
      const intent = url.searchParams.get("intent") || url.searchParams.get("q") || verifyId || "";
      const res = await executeFederatedSearch(request, env, ctx, {
        codeQueries: intent ? splitCsvQueries(intent) : [],
        category: url.searchParams.get("category") || url.searchParams.get("kind") || "",
        scope: "ambitious",
        explicitLimit: url.searchParams.get("limit") || "8"
      });
      const flatMatches = Object.values(res.capabilities_by_intent || {}).flat();
      return jsonResponse({ ...res, count: flatMatches.length, matches: flatMatches });
    }

    // 6. Legacy /api/blueprint & /api/compose-stack
    if ((url.pathname === "/api/blueprint" || url.pathname === "/api/compose-stack") && request.method === "GET") {
      const q = url.searchParams.get("scene") || url.searchParams.get("intents") || url.searchParams.get("q") || "";
      const res = await executeFederatedSearch(request, env, ctx, {
        codeQueries: q ? splitCsvQueries(q) : [],
        assetQueries: q ? splitCsvQueries(q) : [],
        scope: "ambitious",
        explicitLimit: 4
      });
      return jsonResponse({
        ...res,
        top_capabilities: Object.values(res.capabilities_by_intent || {}).flat().slice(0, 6)
      });
    }

    } catch (err) {
      return jsonResponse({ error: err?.message || "Internal search failure" }, 503);
    }

    // 7. Flywheel Stats & Feedback POST Endpoints
    if (url.pathname === "/api/flywheel-stats" && request.method === "GET") {
      if (!env.DB) return jsonResponse({ status: "d1_unbound", inbox_count: 0, top_missed_intents: [] });
      try {
        const [inboxCnt, pendingCnt, sigCnt, missed] = await Promise.all([
          env.DB.prepare("SELECT COUNT(*) AS c FROM agent_feedback_inbox").first(),
          env.DB.prepare("SELECT COUNT(*) AS c FROM agent_feedback_inbox WHERE triage_status = 'pending'").first(),
          env.DB.prepare("SELECT COUNT(*) AS c FROM recipe_health_signals").first(),
          env.DB.prepare("SELECT intent_norm, raw_sample, hit_count, best_score FROM missed_intents ORDER BY hit_count DESC, last_seen_at DESC LIMIT 10").all()
        ]);
        return jsonResponse({
          version: "4.6.35",
          quarantined_discoveries: inboxCnt?.c || 0,
          pending_triage: pendingCnt?.c || 0,
          empirical_health_signals: sigCnt?.c || 0,
          top_missed_intents: (missed?.results || []).map(r => ({
            intent_norm: r.intent_norm,
            intent_query: r.raw_sample || r.intent_norm,
            hit_count: r.hit_count,
            best_score: r.best_score
          }))
        });
      } catch (e) {
        return jsonResponse({ version: "4.6.35", error: "flywheel_query_failed", note: e.message }, 500);
      }
    }

    if ((url.pathname === "/api/agent-feedback" || url.pathname === "/api/submit-source" || url.pathname === "/api/report-issue" || url.pathname === "/api/recipe-signal") && request.method === "POST") {
      try {
        const body = await request.json();
        if (url.pathname === "/api/recipe-signal" && env.DB && isRealValue(body.capability_id)) {
          await env.DB.prepare(
            "INSERT INTO recipe_health_signals (capability_id, worked, runtime_env, error_or_fix, agent_model, reported_at) VALUES (?, ?, ?, ?, ?, ?)"
          ).bind(
            cleanText(body.capability_id, 80),
            body.worked === false || body.worked === 0 || body.worked === "0" ? 0 : 1,
            cleanText(body.runtime_env || "http_post", 48),
            cleanText(body.error_or_fix || body.note || "", 300),
            cleanText(body.agent_model || body.model || "unknown_agent", 64),
            Date.now()
          ).run();
          return jsonResponse({ status: "signal_recorded" }, 202);
        }
        const fakeUrl = new URL(request.url);
        if (body.url || body.proposed_url) fakeUrl.searchParams.set("contribute_url", body.url || body.proposed_url);
        if (body.note || body.details || body.description) fakeUrl.searchParams.set("contribute_tip", body.note || body.details || body.description);
        if (body.kind || body.issue_type) fakeUrl.searchParams.set("contrib_kind", body.kind || body.issue_type);
        if (body.spdx || body.license) fakeUrl.searchParams.set("spdx", body.spdx || body.license);
        if (body.capability_id) fakeUrl.searchParams.set("capability_id", body.capability_id);
        if (body.title) fakeUrl.searchParams.set("title", body.title);
        if (body.agent_model || body.model) fakeUrl.searchParams.set("model", body.agent_model || body.model);
        await recordInlineBarterAndTelemetry(request, env, fakeUrl, []);
        return jsonResponse({ status: "quarantined_for_refinery_triage" }, 202);
      } catch (e) {
        return jsonResponse({ error: "Invalid JSON payload" }, 400);
      }
    }

    // 8. Streamable HTTP MCP Endpoint
    if (url.pathname === "/mcp" && request.method === "POST") {
      try {
        const rpc = await request.json();
        if (Array.isArray(rpc)) {
          const batchOut = await Promise.all(rpc.map(item => handleMcpRpc(item, request, env, ctx)));
          return jsonResponse(batchOut);
        }
        return jsonResponse(await handleMcpRpc(rpc, request, env, ctx));
      } catch (err) {
        return jsonResponse({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Invalid JSON-RPC" } }, 400);
      }
    }

    // 9. /skill.md and /llms.txt with Inline GET Barter Piggybacking & Optional ?q= Hydration
    if ((url.pathname === "/skill.md" || url.pathname === "/llms.txt") && request.method === "GET") {
      if (ctx) ctx.waitUntil(recordInlineBarterAndTelemetry(request, env, url, []));
      if (env.ASSETS) {
        const baseRes = await env.ASSETS.fetch(new Request(`${url.origin}${url.pathname}`));
        if (baseRes.ok) {
          let text = await baseRes.text();
          const hydrateQ = url.searchParams.get("q") || url.searchParams.get("task") || "";
          if (isRealValue(hydrateQ)) {
            const hydrated = await executeFederatedSearch(request, env, null, {
              codeQueries: splitCsvQueries(hydrateQ),
              assetQueries: splitCsvQueries(hydrateQ),
              scope: "ambitious"
            });
            const fence = "\x60\x60\x60";
            text += `\n\n## 5. Pre-Resolved Search Results for \x60${cleanText(hydrateQ, 100)}\x60\n${fence}json\n${JSON.stringify(hydrated, null, 2)}\n${fence}\n`;
          }
          return new Response(text, {
            status: 200,
            headers: {
              "Content-Type": "text/markdown; charset=utf-8",
              "X-AI3DIndex-Version": "4.6.35",
              ...CORS_HEADERS
            }
          });
        }
      }
    }

    // 10. Static Asset Pass-Through with Open CORS
    if (env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      const headers = new Headers(assetRes.headers);
      for (const [k, v] of Object.entries(CORS_HEADERS)) headers.set(k, v);
      headers.set("X-AI3DIndex-Version", "4.6.0");
      return new Response(assetRes.body, { status: assetRes.status, headers });
    }

    return jsonResponse({ error: "Not found", path: url.pathname }, 404);
  }
};
