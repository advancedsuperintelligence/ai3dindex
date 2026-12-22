/**
 * Wet-Asphalt Puddle & Rain-Ripple TSL Node Helper (Three.js r187 WebGPU / NodeMaterial, 0BSD)
 *
 * Composable TSL peer to /kit/wet_asphalt_puddles.js for MeshStandardNodeMaterial & MeshPhysicalNodeMaterial:
 * - Zero WebGL2 ShaderChunk / onBeforeCompile mutation; assigns colorNode, roughnessNode, and view-space normalNode.
 * - Chains cleanly after upstream color/roughness node modifiers (e.g., tsl-hex-tiling applyHexTiling).
 * - World-space (+Y up, meters) slope drainage via normalWorld.y so vertical/rotated walls stay completely dry.
 * - Porous diffuse darkening (set wetDarkening: 0 for non-porous metals/clearcoat), mirror-low puddle roughness,
 *   and expanding concentric raindrop ring normals transformed into view space via transformNormalToView().
 */
import {
  Fn,
  cameraViewMatrix,
  clamp,
  dot,
  exp,
  float,
  floor,
  fract,
  length,
  materialColor,
  materialRoughness,
  mix,
  normalView,
  normalWorld,
  normalize,
  positionWorld,
  pow,
  sin,
  smoothstep,
  uniform,
  vec2,
  vec3,
  vec4
} from "three/tsl";

export const DEFAULT_TSL_PUDDLE_OPTIONS = Object.freeze({
  puddleScale: 0.22,
  puddleCoverage: 0.48,
  wetDarkening: 0.44,
  puddleRoughness: 0.035,
  dampRoughnessScale: 0.55,
  rainIntensity: 0.65,
  rippleFreq: 18.0,
  rippleSpeed: 4.2,
  slopeDrainPower: 4.0
});

const hash2 = Fn(([p]) => {
  return fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453123));
});

const valueNoise2 = Fn(([p]) => {
  const i = floor(p);
  const f = fract(p);
  const u = f.mul(f).mul(float(3.0).sub(f.mul(2.0)));
  const a = hash2(i);
  const b = hash2(i.add(vec2(1.0, 0.0)));
  const c = hash2(i.add(vec2(0.0, 1.0)));
  const d = hash2(i.add(vec2(1.0, 1.0)));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
});

const rippleLayer = Fn(([xz, time, speed, freq, intensity]) => {
  const c = floor(xz);
  const jit = vec2(hash2(c.add(vec2(5.0, 3.0))), hash2(c.add(vec2(19.0, 11.0))));
  const ph = hash2(c.add(vec2(37.0, 29.0)));
  const age = fract(time.mul(speed.mul(0.25)).add(ph));
  const d = xz.sub(c.add(vec2(0.2)).add(jit.mul(0.6)));
  const r = length(d).add(1e-4);
  const rad = age.mul(0.55);
  const env = exp(r.sub(rad).abs().mul(-14.0)).mul(float(1.0).sub(age));
  const w = sin(r.sub(rad).mul(freq).add(1.5707963)).mul(env).mul(intensity).mul(0.18);
  return d.div(r).mul(w);
});

/**
 * Applies composable world-space wet-puddle & rain-ripple TSL nodes to a MeshStandardNodeMaterial.
 * Preserves existing nodeMaterial.colorNode and nodeMaterial.roughnessNode (e.g., from applyHexTiling).
 */
export function applyWetPuddleNodes(nodeMaterial, options = {}) {
  if (!nodeMaterial || typeof nodeMaterial !== "object") {
    throw new TypeError("applyWetPuddleNodes requires a Three.js NodeMaterial object");
  }
  const opt = { ...DEFAULT_TSL_PUDDLE_OPTIONS, ...options };
  const uTime = uniform(Number.isFinite(options.time) ? options.time : 0);
  const uPuddleScale = uniform(opt.puddleScale);
  const uPuddleCoverage = uniform(Math.min(1, Math.max(0, opt.puddleCoverage)));
  const uWetDarkening = uniform(Math.min(0.85, Math.max(0, opt.wetDarkening)));
  const uPuddleRoughness = uniform(Math.min(1, Math.max(0.01, opt.puddleRoughness)));
  const uDampRoughnessScale = uniform(Math.min(1, Math.max(0.05, opt.dampRoughnessScale)));
  const uRainIntensity = uniform(Math.min(1, Math.max(0, opt.rainIntensity)));
  const uRippleFreq = uniform(opt.rippleFreq);
  const uRippleSpeed = uniform(opt.rippleSpeed);
  const uSlopeDrainPower = uniform(Math.max(0.5, opt.slopeDrainPower));

  const baseColor = nodeMaterial.colorNode ?? materialColor;
  const baseRough = nodeMaterial.roughnessNode ?? materialRoughness;

  const wNorm = normalize(normalWorld);
  const drain = pow(clamp(wNorm.y, 0.0, 1.0), uSlopeDrainPower);
  const s = positionWorld.xz.mul(uPuddleScale);
  const n = valueNoise2(s).mul(0.68).add(valueNoise2(s.mul(2.31).add(vec2(17.3, -9.1))).mul(0.32));
  const th = float(1.0).sub(uPuddleCoverage);
  const dampMask = smoothstep(th.sub(0.14), th.add(0.06), n).mul(drain);
  const standingMask = smoothstep(th.add(0.02), th.add(0.18), n).mul(drain);

  const wetAmount = clamp(dampMask.mul(0.65).add(standingMask.mul(0.35)), 0.0, 1.0);
  nodeMaterial.colorNode = baseColor.mul(float(1.0).sub(uWetDarkening.mul(wetAmount)));

  const dampRough = baseRough.mul(mix(float(1.0), uDampRoughnessScale, dampMask));
  nodeMaterial.roughnessNode = mix(dampRough, uPuddleRoughness, standingMask);

  const baseNormalView = nodeMaterial.normalNode ?? normalView;
  const ripA = rippleLayer(positionWorld.xz.mul(1.35), uTime, uRippleSpeed, uRippleFreq, uRainIntensity);
  const ripB = rippleLayer(positionWorld.xz.mul(2.15).add(vec2(13.7, -7.9)), uTime, uRippleSpeed, uRippleFreq, uRainIntensity);
  const slope = ripA.add(ripB).mul(standingMask);
  const waterWorldN = normalize(vec3(slope.x.negate(), float(1.0), slope.y.negate()));
  const waterViewN = normalize(cameraViewMatrix.mul(vec4(waterWorldN, 0.0)).xyz);
  nodeMaterial.normalNode = normalize(mix(baseNormalView, waterViewN, standingMask.mul(0.92)));
  nodeMaterial.needsUpdate = true;

  const uniforms = {
    uTime,
    uPuddleScale,
    uPuddleCoverage,
    uWetDarkening,
    uPuddleRoughness,
    uDampRoughnessScale,
    uRainIntensity,
    uRippleFreq,
    uRippleSpeed,
    uSlopeDrainPower
  };
  nodeMaterial.userData = nodeMaterial.userData || {};
  nodeMaterial.userData.wetPuddleTSL = uniforms;

  return {
    uniforms,
    update(timeSec) {
      if (Number.isFinite(timeSec)) uTime.value = timeSec;
    }
  };
}

export function updateWetPuddleNodes(nodeMaterial, timeSec) {
  const u = nodeMaterial?.userData?.wetPuddleTSL;
  if (!u || !Number.isFinite(timeSec)) return false;
  u.uTime.value = timeSec;
  return true;
}
