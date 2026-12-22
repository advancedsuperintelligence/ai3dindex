/**
 * Wet-Asphalt Puddle & Rain-Ripple Material Patcher (Dependency-Free ES Module, 0BSD)
 *
 * Modulates Three.js WebGL2 MeshStandardMaterial / MeshPhysicalMaterial via onBeforeCompile:
 * - World-space (+Y up, meters) 2-octave smooth value-noise puddle mask with gravity slope drainage
 *   (vertical walls and steep curbs drain automatically via pow(max(worldNormal.y, 0.0), slopeDrainPower)).
 * - Porous-surface Angstrom/Lekner diffuse darkening in damp and standing-water zones.
 * - Roughness collapse from dry aggregate -> damp margin -> mirror-low puddle film (~0.035).
 * - Flattened puddle water-film normals perturbed by staggered expanding concentric raindrop ring waves.
 * - Zero external textures, zero Three.js import dependency, zero import-time side effects.
 */

export const DEFAULT_PUDDLE_OPTIONS = Object.freeze({
  puddleScale: 0.22,        // spatial frequency in 1/meters across world XZ
  puddleCoverage: 0.48,     // [0..1] fraction of flat surface covered by damp/standing puddles
  wetDarkening: 0.44,       // [0..0.85] porous diffuse albedo darkening factor when saturated
  puddleRoughness: 0.035,   // mirror-smooth water film roughness inside standing puddles
  dampRoughnessScale: 0.55, // multiplier on base material roughness in damp transition margins
  rainIntensity: 0.65,      // [0..1] amplitude of expanding concentric raindrop ring normals
  rippleFreq: 18.0,         // spatial ring frequency (rad/m)
  rippleSpeed: 4.2,         // ring expansion rate (cycles/s)
  slopeDrainPower: 4.0      // gravity drainage exponent on max(worldNormal.y, 0)
});

function fract(v) {
  return v - Math.floor(v);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash2(ix, iz) {
  return fract(Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123);
}

function valueNoise2(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

/**
 * Deterministic CPU mirror of the shader puddle field at world (x, z) and worldNormal.y.
 * Useful for synchronized hydroplaning grip, splash particles, or wet-footstep audio foley.
 */
export function evaluatePuddleField(x, z, normalY = 1.0, options = {}) {
  const opt = { ...DEFAULT_PUDDLE_OPTIONS, ...options };
  const up = clamp(normalY, 0, 1);
  const drain = Math.pow(up, opt.slopeDrainPower);
  const sx = x * opt.puddleScale;
  const sz = z * opt.puddleScale;
  const n = valueNoise2(sx, sz) * 0.68 + valueNoise2(sx * 2.31 + 17.3, sz * 2.31 - 9.1) * 0.32;
  const thresh = 1.0 - clamp(opt.puddleCoverage, 0, 1);
  const dampMask = smoothstep(thresh - 0.14, thresh + 0.06, n) * drain;
  const standingMask = smoothstep(thresh + 0.02, thresh + 0.18, n) * drain;
  const albedoScale = 1.0 - opt.wetDarkening * clamp(dampMask * 0.65 + standingMask * 0.35, 0, 1);
  return { noise: n, drain, dampMask, standingMask, albedoScale };
}

/**
 * Deterministic CPU mirror of expanding raindrop ring normal slope (dh/dx, dh/dz).
 */
export function evaluateRippleSlope(x, z, timeSec = 0, options = {}) {
  const opt = { ...DEFAULT_PUDDLE_OPTIONS, ...options };
  if (opt.rainIntensity <= 0) return { dhdx: 0, dhdz: 0 };
  let dhdx = 0;
  let dhdz = 0;
  for (let layer = 0; layer < 2; layer++) {
    const cellScale = layer === 0 ? 1.35 : 2.15;
    const gx = x * cellScale + layer * 13.7;
    const gz = z * cellScale - layer * 7.9;
    const cx = Math.floor(gx);
    const cz = Math.floor(gz);
    const jx = hash2(cx + 5.0, cz + 3.0);
    const jz = hash2(cx + 19.0, cz + 11.0);
    const phaseOff = hash2(cx + 37.0, cz + 29.0);
    const age = fract(timeSec * (opt.rippleSpeed * 0.25) + phaseOff);
    const dx = gx - (cx + 0.2 + 0.6 * jx);
    const dz = gz - (cz + 0.2 + 0.6 * jz);
    const r = Math.hypot(dx, dz) + 1e-4;
    const radius = age * 0.55;
    const env = Math.exp(-Math.abs(r - radius) * 14.0) * (1.0 - age);
    const wave = Math.cos((r - radius) * opt.rippleFreq) * env * opt.rainIntensity * 0.16;
    dhdx += (dx / r) * wave;
    dhdz += (dz / r) * wave;
  }
  return { dhdx, dhdz };
}

/**
 * Patches a Three.js MeshStandardMaterial or MeshPhysicalMaterial in-place via onBeforeCompile.
 */
export function applyWetPuddlePatch(material, options = {}) {
  if (!material || typeof material !== "object") {
    throw new TypeError("applyWetPuddlePatch requires a Three.js material object");
  }
  const opt = { ...DEFAULT_PUDDLE_OPTIONS, ...options };
  const uniforms = {
    uWetTime: { value: 0 },
    uPuddleScale: { value: opt.puddleScale },
    uPuddleCoverage: { value: clamp(opt.puddleCoverage, 0, 1) },
    uWetDarkening: { value: clamp(opt.wetDarkening, 0, 0.85) },
    uPuddleRoughness: { value: clamp(opt.puddleRoughness, 0.01, 1) },
    uDampRoughnessScale: { value: clamp(opt.dampRoughnessScale, 0.05, 1) },
    uRainIntensity: { value: clamp(opt.rainIntensity, 0, 1) },
    uRippleFreq: { value: opt.rippleFreq },
    uRippleSpeed: { value: opt.rippleSpeed },
    uSlopeDrainPower: { value: Math.max(0.5, opt.slopeDrainPower) }
  };

  material.userData = material.userData || {};
  material.userData.wetPuddleUniforms = uniforms;

  const prevCompile = material.onBeforeCompile;
  const prevCacheKey = typeof material.customProgramCacheKey === "function" ? material.customProgramCacheKey.bind(material) : null;

  material.customProgramCacheKey = function wetPuddleCacheKey() {
    return (prevCacheKey ? prevCacheKey() : "") + "|ai3d-wet-puddles-v1";
  };

  material.onBeforeCompile = function compileWetPuddles(shader, renderer) {
    if (typeof prevCompile === "function") prevCompile.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vWetWorldPos;\nvarying vec3 vWetWorldNormal;"
      )
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvec4 ai3dWetWp = modelMatrix * vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n  ai3dWetWp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);\n#endif\nvWetWorldPos = ai3dWetWp.xyz;\nvWetWorldNormal = normalize(mat3(modelMatrix) * objectNormal);"
      );

    const helperGlsl = `
varying vec3 vWetWorldPos;
varying vec3 vWetWorldNormal;
uniform float uWetTime;
uniform float uPuddleScale;
uniform float uPuddleCoverage;
uniform float uWetDarkening;
uniform float uPuddleRoughness;
uniform float uDampRoughnessScale;
uniform float uRainIntensity;
uniform float uRippleFreq;
uniform float uRippleSpeed;
uniform float uSlopeDrainPower;

float ai3dWetHash2(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float ai3dWetNoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = ai3dWetHash2(i);
  float b = ai3dWetHash2(i + vec2(1.0, 0.0));
  float c = ai3dWetHash2(i + vec2(0.0, 1.0));
  float d = ai3dWetHash2(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
vec2 ai3dWetMasks(vec3 wPos, vec3 wNorm) {
  float drain = pow(clamp(wNorm.y, 0.0, 1.0), uSlopeDrainPower);
  vec2 s = wPos.xz * uPuddleScale;
  float n = ai3dWetNoise2(s) * 0.68 + ai3dWetNoise2(s * 2.31 + vec2(17.3, -9.1)) * 0.32;
  float th = 1.0 - uPuddleCoverage;
  float damp = smoothstep(th - 0.14, th + 0.06, n) * drain;
  float stand = smoothstep(th + 0.02, th + 0.18, n) * drain;
  return vec2(damp, stand);
}
vec2 ai3dRippleSlope(vec2 xz) {
  if (uRainIntensity <= 0.001) return vec2(0.0);
  vec2 slope = vec2(0.0);
  for (int layer = 0; layer < 2; layer++) {
    float cs = layer == 0 ? 1.35 : 2.15;
    vec2 g = xz * cs + (layer == 0 ? vec2(0.0) : vec2(13.7, -7.9));
    vec2 c = floor(g);
    vec2 jit = vec2(ai3dWetHash2(c + vec2(5.0, 3.0)), ai3dWetHash2(c + vec2(19.0, 11.0)));
    float ph = ai3dWetHash2(c + vec2(37.0, 29.0));
    float age = fract(uWetTime * (uRippleSpeed * 0.25) + ph);
    vec2 d = g - (c + vec2(0.2) + 0.6 * jit);
    float r = length(d) + 1e-4;
    float rad = age * 0.55;
    float env = exp(-abs(r - rad) * 14.0) * (1.0 - age);
    float w = cos((r - rad) * uRippleFreq) * env * uRainIntensity * 0.16;
    slope += (d / r) * w;
  }
  return slope;
}
`;

    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + helperGlsl)
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\nvec2 ai3dWet = ai3dWetMasks(vWetWorldPos, normalize(vWetWorldNormal));\ndiffuseColor.rgb *= (1.0 - uWetDarkening * clamp(ai3dWet.x * 0.65 + ai3dWet.y * 0.35, 0.0, 1.0));"
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nfloat ai3dDampRough = roughnessFactor * mix(1.0, uDampRoughnessScale, ai3dWet.x);\nroughnessFactor = mix(ai3dDampRough, uPuddleRoughness, ai3dWet.y);"
      )
      .replace(
        "#include <normal_fragment_maps>",
        "#include <normal_fragment_maps>\nif (ai3dWet.y > 0.002) {\n  vec2 ai3dSl = ai3dRippleSlope(vWetWorldPos.xz) * ai3dWet.y;\n  vec3 ai3dWaterWorldN = normalize(vec3(-ai3dSl.x, 1.0, -ai3dSl.y));\n  vec3 ai3dWaterViewN = normalize((viewMatrix * vec4(ai3dWaterWorldN, 0.0)).xyz);\n  normal = normalize(mix(normal, ai3dWaterViewN, ai3dWet.y * 0.92));\n}"
      );
  };

  material.needsUpdate = true;
  return uniforms;
}

/**
 * Advances rain-ripple animation time (and optional live uniform overrides) on a patched material.
 */
export function updateWetPuddles(material, timeSec, overrides = null) {
  const u = material?.userData?.wetPuddleUniforms;
  if (!u) return false;
  if (Number.isFinite(timeSec)) u.uWetTime.value = timeSec;
  if (overrides && typeof overrides === "object") {
    if (Number.isFinite(overrides.puddleCoverage)) u.uPuddleCoverage.value = clamp(overrides.puddleCoverage, 0, 1);
    if (Number.isFinite(overrides.rainIntensity)) u.uRainIntensity.value = clamp(overrides.rainIntensity, 0, 1);
    if (Number.isFinite(overrides.wetDarkening)) u.uWetDarkening.value = clamp(overrides.wetDarkening, 0, 0.85);
    if (Number.isFinite(overrides.puddleRoughness)) u.uPuddleRoughness.value = clamp(overrides.puddleRoughness, 0.01, 1);
  }
  return true;
}

/**
 * Explicit self-test verifying drainage, albedo bounds, ripple finiteness, and shader hook wiring.
 */
export function selfTest() {
  const wall = evaluatePuddleField(2.5, -3.1, 0.0, { puddleCoverage: 0.9 });
  if (wall.standingMask !== 0 || wall.dampMask !== 0 || wall.albedoScale !== 1.0) {
    throw new Error("Vertical wall (normalY=0) must drain puddles completely");
  }
  const flatFull = evaluatePuddleField(2.5, -3.1, 1.0, { puddleCoverage: 1.0, wetDarkening: 0.44 });
  if (!(flatFull.standingMask > 0.95 && flatFull.albedoScale < 0.65 && flatFull.albedoScale >= 0.15)) {
    throw new Error("Full-coverage flat puddle failed standingMask or porous darkening bounds");
  }
  const rip0 = evaluateRippleSlope(1.2, 3.4, 0.15, { rainIntensity: 0.8 });
  const ripOff = evaluateRippleSlope(1.2, 3.4, 0.15, { rainIntensity: 0.0 });
  if (!Number.isFinite(rip0.dhdx) || !Number.isFinite(rip0.dhdz) || ripOff.dhdx !== 0 || ripOff.dhdz !== 0) {
    throw new Error("Ripple slope finiteness or zero-intensity mute check failed");
  }
  const mockMat = { needsUpdate: false };
  applyWetPuddlePatch(mockMat, { puddleCoverage: 0.55 });
  const fakeShader = {
    uniforms: {},
    vertexShader: "#include <common>\nvoid main(){#include <worldpos_vertex>\n}",
    fragmentShader: "#include <common>\nvoid main(){#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>\n}"
  };
  mockMat.onBeforeCompile(fakeShader, {});
  updateWetPuddles(mockMat, 1.25, { rainIntensity: 0.9 });
  if (fakeShader.uniforms.uWetTime.value !== 1.25 || !fakeShader.fragmentShader.includes("ai3dRippleSlope")) {
    throw new Error("onBeforeCompile uniform binding or GLSL injection failed");
  }
  return { ok: true, checks: 4 };
}
