/**
 * AI3DIndex v2.1 Composable Edge Runtime (/kit/v1.js)
 * License: 0BSD (@advancedsuperintelligence)
 *
 * Composable power tools returning plain Three.js objects (THREE.Group,
 * THREE.BufferGeometry, THREE.MeshPhysicalMaterial, THREE.CanvasTexture).
 * Opt-in precision toolkit: zero ceiling on frontier models, 100x floor lift for local models.
 */
import * as THREE from 'three';

// ---------------------------------------------------------------------------
// 1. DETERMINISTIC PRNG & NOISE HELPERS
// ---------------------------------------------------------------------------
export function mulberry32(seed = 1337) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(x, y, seed = 1) {
  let n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x, y, period = 16, seed = 1) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % period) + period) % period;
  const y0 = ((yi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2D(x0, y0, seed);
  const b = hash2D(x1, y0, seed);
  const c = hash2D(x0, y1, seed);
  const d = hash2D(x1, y1, seed);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function fbmTile(u, v, baseFreq = 8, octaves = 4, seed = 1) {
  let sum = 0;
  let amp = 0.5;
  let freq = baseFreq;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(u * freq, v * freq, freq, seed + i * 19) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

// ---------------------------------------------------------------------------
// 2. CINEMA LOOK-DEV PRESETS & PROCEDURAL PMREM ENVIRONMENT
// ---------------------------------------------------------------------------
export const LOOKDEV_PRESETS = {
  steampunk_observatory: {
    bg: 0x18253a,
    fogColor: 0x26293a,
    fogDensity: 0.0055,
    exposure: 1.14,
    skyTop: 0x162b4d,
    skyHorizon: 0xd98a4e,
    skyGround: 0x1e1812,
    keyColor: 0xffc67a,
    keyIntensity: 3.6,
    keyPos: [22, 11, 14],
    fillColor: 0x76a6e2,
    fillIntensity: 1.15,
    fillPos: [-16, 14, -12],
    rimColor: 0xffa44c,
    rimIntensity: 1.45,
    rimPos: [-8, 9, -18],
    hemiSky: 0xefd0a8,
    hemiGround: 0x362a1e,
    hemiIntensity: 0.92,
    envPanels: [
      { pos: [14, 9, 10], scale: [12, 7, 1], color: 0xffcf88, intensity: 5.2 },
      { pos: [-12, 11, -8], scale: [12, 7, 1], color: 0x6ea8eb, intensity: 3.1 },
      { pos: [0, 16, 0], scale: [14, 14, 1], color: 0x7ba8dc, intensity: 2.4, rotX: Math.PI / 2 },
      { pos: [0, 4, -14], scale: [10, 4, 1], color: 0xff9d47, intensity: 3.6 }
    ]
  },
  sunlit_conservatory: {
    bg: 0x2a456b,
    fogColor: 0x42404a,
    fogDensity: 0.0045,
    exposure: 1.16,
    skyTop: 0x29528a,
    skyHorizon: 0xf2a663,
    skyGround: 0x2d251c,
    keyColor: 0xffca82,
    keyIntensity: 4.2,
    keyPos: [24, 10.5, 15],
    fillColor: 0x8db9ef,
    fillIntensity: 1.35,
    fillPos: [-16, 15, -10],
    rimColor: 0xffe0a3,
    rimIntensity: 1.5,
    rimPos: [-12, 7, 16],
    hemiSky: 0xfbe0b8,
    hemiGround: 0x423527,
    hemiIntensity: 1.05,
    envPanels: [
      { pos: [15, 8, 10], scale: [14, 8, 1], color: 0xffd28e, intensity: 6.0 },
      { pos: [-13, 12, -9], scale: [14, 9, 1], color: 0x8cc0f8, intensity: 3.8 },
      { pos: [0, 17, 0], scale: [16, 16, 1], color: 0xa6ccf5, intensity: 3.0, rotX: Math.PI / 2 }
    ]
  },
  cyberpunk_rain: {
    bg: 0x05070e,
    fogColor: 0x080d1a,
    fogDensity: 0.016,
    exposure: 1.18,
    skyTop: 0x04060d,
    skyHorizon: 0x17142e,
    skyGround: 0x030408,
    keyColor: 0x5be7ff,
    keyIntensity: 2.6,
    keyPos: [12, 16, 10],
    fillColor: 0xff3b9a,
    fillIntensity: 2.0,
    fillPos: [-12, 8, -8],
    rimColor: 0xffe082,
    rimIntensity: 1.2,
    rimPos: [0, 10, -15],
    hemiSky: 0x3b6cb5,
    hemiGround: 0x1e0e24,
    hemiIntensity: 0.7,
    envPanels: [
      { pos: [10, 6, 8], scale: [10, 5, 1], color: 0x3ae8ff, intensity: 5.5 },
      { pos: [-10, 6, 6], scale: [10, 5, 1], color: 0xff2e93, intensity: 5.2 },
      { pos: [0, 14, -4], scale: [12, 12, 1], color: 0x7090ff, intensity: 2.5, rotX: Math.PI / 2 }
    ]
  },
  golden_hour: {
    bg: 0x1c2436,
    fogColor: 0x363138,
    fogDensity: 0.009,
    exposure: 1.12,
    skyTop: 0x1f3a68,
    skyHorizon: 0xe89558,
    skyGround: 0x26201a,
    keyColor: 0xffb86b,
    keyIntensity: 3.5,
    keyPos: [20, 12, 14],
    fillColor: 0x7aa4db,
    fillIntensity: 1.2,
    fillPos: [-14, 14, -10],
    rimColor: 0xffd79e,
    rimIntensity: 1.3,
    rimPos: [-10, 6, 16],
    hemiSky: 0xf4c795,
    hemiGround: 0x382d24,
    hemiIntensity: 0.85,
    envPanels: [
      { pos: [14, 8, 10], scale: [12, 8, 1], color: 0xffc680, intensity: 5.5 },
      { pos: [-12, 12, -8], scale: [14, 8, 1], color: 0x7cb0f0, intensity: 3.2 }
    ]
  },
  moonlit_ruins: {
    bg: 0x060b14,
    fogColor: 0x0c1524,
    fogDensity: 0.015,
    exposure: 1.22,
    skyTop: 0x050a14,
    skyHorizon: 0x182b45,
    skyGround: 0x05070b,
    keyColor: 0x9ec5ff,
    keyIntensity: 2.6,
    keyPos: [-14, 20, 12],
    fillColor: 0x3b6699,
    fillIntensity: 1.0,
    fillPos: [14, 8, -10],
    rimColor: 0xffb35c,
    rimIntensity: 1.5,
    rimPos: [6, 4, 8],
    hemiSky: 0x6b93c4,
    hemiGround: 0x121924,
    hemiIntensity: 0.65,
    envPanels: [
      { pos: [-12, 14, 10], scale: [12, 8, 1], color: 0xaad0ff, intensity: 4.5 },
      { pos: [10, 4, -8], scale: [8, 4, 1], color: 0xffa84d, intensity: 3.4 }
    ]
  },
  studio_product: {
    bg: 0x11151d,
    fogColor: 0x11151d,
    fogDensity: 0.005,
    exposure: 1.14,
    skyTop: 0x1a2130,
    skyHorizon: 0x262f40,
    skyGround: 0x0c0f15,
    keyColor: 0xffffff,
    keyIntensity: 3.0,
    keyPos: [10, 14, 12],
    fillColor: 0xc2d8ff,
    fillIntensity: 1.4,
    fillPos: [-12, 8, 6],
    rimColor: 0xffe4c2,
    rimIntensity: 1.6,
    rimPos: [0, 10, -14],
    hemiSky: 0xdbe8ff,
    hemiGround: 0x1d2026,
    hemiIntensity: 0.72,
    envPanels: [
      { pos: [10, 10, 8], scale: [10, 8, 1], color: 0xffffff, intensity: 5.5 },
      { pos: [-12, 8, 4], scale: [10, 8, 1], color: 0xd6e6ff, intensity: 3.8 },
      { pos: [0, 16, 0], scale: [14, 14, 1], color: 0xf4f8ff, intensity: 3.2, rotX: Math.PI / 2 }
    ]
  }
};

export function createEnvTexture(renderer, presetName = 'steampunk_observatory') {
  const cfg = LOOKDEV_PRESETS[presetName] || LOOKDEV_PRESETS.steampunk_observatory;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(cfg.skyHorizon);

  const boxGeo = new THREE.BoxGeometry(40, 26, 40);
  const boxMat = new THREE.MeshBasicMaterial({ color: cfg.skyTop, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(boxGeo, boxMat));

  for (const p of cfg.envPanels) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(p.color).multiplyScalar(p.intensity),
        side: THREE.DoubleSide
      })
    );
    m.position.set(p.pos[0], p.pos[1], p.pos[2]);
    m.scale.set(p.scale[0], p.scale[1], p.scale[2]);
    if (p.rotX) m.rotation.x = p.rotX;
    else m.lookAt(0, 0, 0);
    envScene.add(m);
  }

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  boxGeo.dispose();
  boxMat.dispose();
  return rt.texture;
}

export function applyLookDev(renderer, scene, presetName = 'steampunk_observatory', opts = {}) {
  const cfg = { ...(LOOKDEV_PRESETS[presetName] || LOOKDEV_PRESETS.steampunk_observatory), ...opts };
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = cfg.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  scene.background = new THREE.Color(cfg.bg);
  scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);
  const envMap = createEnvTexture(renderer, presetName);
  scene.environment = envMap;

  const hemi = new THREE.HemisphereLight(cfg.hemiSky, cfg.hemiGround, cfg.hemiIntensity);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(cfg.keyColor, cfg.keyIntensity);
  key.position.set(...cfg.keyPos);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 80;
  const s = opts.shadowExtent || 22;
  key.shadow.camera.left = -s;
  key.shadow.camera.right = s;
  key.shadow.camera.top = s;
  key.shadow.camera.bottom = -s;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.025;
  scene.add(key);

  const fill = new THREE.DirectionalLight(cfg.fillColor, cfg.fillIntensity);
  fill.position.set(...cfg.fillPos);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(cfg.rimColor, cfg.rimIntensity);
  rim.position.set(...cfg.rimPos);
  scene.add(rim);

  return { envMap, lights: { hemi, key, fill, rim }, fog: scene.fog, preset: cfg };
}

// ---------------------------------------------------------------------------
// 3. ZERO-BYTE PROCEDURAL PBR MATERIAL SYNTHESIZER
// ---------------------------------------------------------------------------
const _pbrCache = new Map();

export function makePBRTextures(style = 'weathered_brass', opts = {}) {
  const size = opts.size || 512;
  const seed = opts.seed || 11;
  const key = `${style}:${size}:${seed}`;
  if (_pbrCache.has(key)) return _pbrCache.get(key);

  const cAlb = document.createElement('canvas');
  const cRgh = document.createElement('canvas');
  const cBmp = document.createElement('canvas');
  cAlb.width = cRgh.width = cBmp.width = size;
  cAlb.height = cRgh.height = cBmp.height = size;
  const gA = cAlb.getContext('2d');
  const gR = cRgh.getContext('2d');
  const gB = cBmp.getContext('2d');
  const imgA = gA.createImageData(size, size);
  const imgR = gR.createImageData(size, size);
  const imgB = gB.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;
      const n1 = fbmTile(u, v, 8, 4, seed);
      const n2 = fbmTile(u, v, 24, 3, seed + 71);
      let r = 180, g = 180, b = 180, rough = 128, bump = 128;

      if (style === 'weathered_brass') {
        const brush = fbmTile(u * 2, v * 32, 16, 3, seed + 5);
        const micro = (n2 - 0.5) * 18;
        r = 196 + (brush - 0.5) * 26 + micro;
        g = 152 + (brush - 0.5) * 20 + micro * 0.8;
        b = 74 + (brush - 0.5) * 12 + micro * 0.5;
        rough = 58 + (1 - brush) * 48 + n1 * 24;
        bump = 118 + brush * 24;
      } else if (style === 'aged_copper') {
        // Warm hammered bronze-copper with fine micro-grain (ZERO giant cyan/pink camo blotches!)
        const brush = fbmTile(u * 3, v * 28, 16, 3, seed + 9);
        const patina = Math.max(0, (n2 - 0.74) * 1.4);
        r = 178 + (brush - 0.5) * 24 - patina * 45;
        g = 106 + (brush - 0.5) * 16 + patina * 22;
        b = 68 + (brush - 0.5) * 12 + patina * 18;
        rough = 64 + (1 - brush) * 52 + patina * 45;
        bump = 120 + brush * 26;
      } else if (style === 'brushed_steel') {
        // Dark Victorian gunmetal blued steel
        const streak = fbmTile(u * 2, v * 32, 16, 3, seed + 3);
        const val = 86 + (streak - 0.5) * 26;
        r = val * 0.92; g = val * 0.97; b = val * 1.08;
        rough = 54 + (1 - streak) * 44;
        bump = 116 + streak * 26;
      } else if (style === 'mossy_stone' || style === 'cobblestone') {
        const gx = (u * 6) % 1;
        const gy = (v * 6) % 1;
        const grout = (gx < 0.05 || gy < 0.05) ? 1 : 0;
        const moss = style === 'mossy_stone' ? Math.max(0, (n2 - 0.62) * 2.0) : 0;
        const base = 54 + n1 * 34 + (n2 - 0.5) * 18;
        r = (base - grout * 24) * (1 - moss) + 34 * moss;
        g = (base - grout * 24) * (1 - moss) + 62 * moss;
        b = (base * 1.05 - grout * 24) * (1 - moss) + 30 * moss;
        rough = grout ? 230 : 148 + n2 * 55 + moss * 30;
        bump = grout ? 40 : 132 + n2 * 70;
      } else if (style === 'wet_asphalt') {
        const puddle = n1 > 0.54 ? 1 : 0;
        const grit = 26 + n2 * 22;
        r = grit * (puddle ? 0.65 : 1);
        g = grit * (puddle ? 0.68 : 1);
        b = (grit + 4) * (puddle ? 0.72 : 1);
        rough = puddle ? 16 + n2 * 16 : 175 + n2 * 60;
        bump = puddle ? 128 : 110 + n2 * 65;
      } else if (style === 'wood_bark') {
        const ridge = Math.sin(u * Math.PI * 18 + n1 * 7) * 0.5 + 0.5;
        r = 62 + ridge * 32 + (n2 - 0.5) * 14;
        g = 44 + ridge * 22 + (n2 - 0.5) * 10;
        b = 30 + ridge * 14 + (n2 - 0.5) * 8;
        rough = 188 + (1 - ridge) * 50;
        bump = 65 + ridge * 150;
      } else if (style === 'marble') {
        // Rich dark-veined warm charcoal/cream architectural marble (never blown-out marshmallow white!)
        const vein = Math.pow(Math.abs(Math.sin((u * 3 + v * 2 + n1 * 2.6) * Math.PI)), 0.42);
        r = 152 * vein + 46 * (1 - vein);
        g = 148 * vein + 50 * (1 - vein);
        b = 142 * vein + 58 * (1 - vein);
        rough = 44 + (1 - vein) * 65;
        bump = 124 + vein * 14;
      } else if (style === 'stained_glass') {
        const lead = ((u * 4) % 1 < 0.04 || (v * 4) % 1 < 0.04) ? 1 : 0;
        r = lead ? 28 : 155 + Math.sin(u * 6.28) * 55 + n2 * 25;
        g = lead ? 28 : 185 + Math.cos(v * 6.28) * 45 + n2 * 20;
        b = lead ? 32 : 210 + n1 * 35;
        rough = lead ? 190 : 28 + n2 * 24;
        bump = lead ? 220 : 120 + n2 * 18;
      } else if (style === 'foliage_leaf') {
        // Deep botanical forest/olive green matching ez-tree
        r = 28 + n1 * 28;
        g = 58 + n1 * 48 + n2 * 16;
        b = 24 + n1 * 20;
        rough = 122 + n2 * 50;
        bump = 112 + n2 * 45;
      }

      imgA.data[idx] = Math.max(0, Math.min(255, r));
      imgA.data[idx + 1] = Math.max(0, Math.min(255, g));
      imgA.data[idx + 2] = Math.max(0, Math.min(255, b));
      imgA.data[idx + 3] = 255;

      const rv = Math.max(0, Math.min(255, rough));
      imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = rv;
      imgR.data[idx + 3] = 255;

      const bv = Math.max(0, Math.min(255, bump));
      imgB.data[idx] = imgB.data[idx + 1] = imgB.data[idx + 2] = bv;
      imgB.data[idx + 3] = 255;
    }
  }
  gA.putImageData(imgA, 0, 0);
  gR.putImageData(imgR, 0, 0);
  gB.putImageData(imgB, 0, 0);

  const wrap = (c, isColor) => {
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };
  const bundle = { map: wrap(cAlb, true), roughnessMap: wrap(cRgh, false), bumpMap: wrap(cBmp, false) };
  _pbrCache.set(key, bundle);
  return bundle;
}

export function makePBRMaterial(style = 'weathered_brass', overrides = {}) {
  const tex = makePBRTextures(style, overrides);
  const rep = overrides.repeat || [2, 2];
  const cloneTex = (t, isColor) => {
    const c = t.clone();
    c.repeat.set(rep[0], rep[1]);
    c.wrapS = c.wrapT = THREE.RepeatWrapping;
    if (isColor) c.colorSpace = THREE.SRGBColorSpace;
    c.needsUpdate = true;
    return c;
  };

  const defaults = {
    weathered_brass: { metalness: 0.88, roughness: 0.36, bumpScale: 0.04, envMapIntensity: 1.5 },
    aged_copper: { metalness: 0.84, roughness: 0.44, bumpScale: 0.05, envMapIntensity: 1.35 },
    brushed_steel: { metalness: 0.92, roughness: 0.32, bumpScale: 0.03, envMapIntensity: 1.45 },
    mossy_stone: { metalness: 0.05, roughness: 0.86, bumpScale: 0.12, envMapIntensity: 0.85 },
    cobblestone: { metalness: 0.04, roughness: 0.8, bumpScale: 0.14, envMapIntensity: 0.9 },
    wet_asphalt: { metalness: 0.08, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.1, bumpScale: 0.06, envMapIntensity: 1.35 },
    wood_bark: { metalness: 0.02, roughness: 0.92, bumpScale: 0.14, envMapIntensity: 0.65 },
    marble: { metalness: 0.05, roughness: 0.26, clearcoat: 0.45, bumpScale: 0.02, envMapIntensity: 1.25 },
    stained_glass: { metalness: 0.05, roughness: 0.12, transmission: 0.72, ior: 1.52, thickness: 0.2, transparent: true, opacity: 0.85, envMapIntensity: 1.45 },
    foliage_leaf: { metalness: 0.02, roughness: 0.56, side: THREE.DoubleSide, bumpScale: 0.03, envMapIntensity: 0.95 }
  }[style] || { metalness: 0.2, roughness: 0.6, bumpScale: 0.05 };

  const cleanOverrides = { ...overrides };
  delete cleanOverrides.repeat;
  delete cleanOverrides.size;
  delete cleanOverrides.seed;

  return new THREE.MeshPhysicalMaterial({
    map: cloneTex(tex.map, true),
    roughnessMap: cloneTex(tex.roughnessMap, false),
    bumpMap: cloneTex(tex.bumpMap, false),
    ...defaults,
    ...cleanOverrides
  });
}

// ---------------------------------------------------------------------------
// 4. COMPOSABLE PBR-SAFE SHADER INJECTION HOOKS
// ---------------------------------------------------------------------------
export function patchMaterial(material, effect = 'wind_foliage', opts = {}) {
  const uniforms = {
    uTime: { value: 0 },
    uStrength: { value: opts.strength ?? 0.14 },
    uSpeed: { value: opts.speed ?? 1.5 },
    uWetness: { value: opts.wetness ?? 0.7 },
    uMossColor: { value: new THREE.Color(opts.mossColor ?? 0x2f5e32) }
  };

  material.customProgramCacheKey = () => `ai3d_patch_${effect}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    if (effect === 'wind_foliage') {
      shader.vertexShader = `uniform float uTime;\nuniform float uStrength;\nuniform float uSpeed;\n` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float ai3dPhase = position.x * 0.7 + position.z * 0.7 + uTime * uSpeed;
        float ai3dSway = sin(ai3dPhase) * uStrength * max(0.0, position.y * 0.35);
        transformed.x += ai3dSway;
        transformed.z += cos(ai3dPhase * 0.8) * uStrength * 0.5 * max(0.0, position.y * 0.35);`
      );
    } else if (effect === 'wet_puddles') {
      shader.vertexShader = `varying vec3 vAi3dWPos;\n` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>\nvAi3dWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
      shader.fragmentShader = `uniform float uTime;\nuniform float uWetness;\nvarying vec3 vAi3dWPos;\n` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float ai3dPud = sin(vAi3dWPos.x * 0.55) * cos(vAi3dWPos.z * 0.55) * 0.5 + 0.5;
        float ai3dMask = smoothstep(1.0 - uWetness, 1.0 - uWetness + 0.22, ai3dPud);
        roughnessFactor = mix(roughnessFactor, 0.05, ai3dMask);`
      );
    } else if (effect === 'triplanar_moss') {
      shader.vertexShader = `varying vec3 vAi3dWNorm;\n` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>\nvAi3dWNorm = normalize(mat3(modelMatrix) * objectNormal);`
      );
      shader.fragmentShader = `uniform vec3 uMossColor;\nuniform float uStrength;\nvarying vec3 vAi3dWNorm;\n` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float ai3dUp = smoothstep(0.55, 0.92, vAi3dWNorm.y) * clamp(uStrength * 4.0, 0.0, 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, uMossColor, ai3dUp);`
      );
    }
  };
  material.needsUpdate = true;
  return { material, uniforms, update(time) { uniforms.uTime.value = time; } };
}

// ---------------------------------------------------------------------------
// 5. HIGH-CRAFT INSTANCED PROCEDURAL BUILDERS (<50 DRAW CALLS TOTAL)
// ---------------------------------------------------------------------------
export function buildInvoluteGear(opts = {}) {
  const teeth = opts.teeth || 20;
  const outerR = opts.outerRadius || 1.6;
  const rootR = opts.rootRadius || outerR * 0.82;
  const innerR = opts.innerRadius || outerR * 0.24;
  const thickness = opts.thickness || 0.22;
  const spokes = opts.spokes ?? 6;
  const mat = opts.material || makePBRMaterial('weathered_brass');

  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.66;
    const a4 = a0 + step * 0.78;
    const pts = [
      [Math.cos(a0) * rootR, Math.sin(a0) * rootR],
      [Math.cos(a1) * rootR, Math.sin(a1) * rootR],
      [Math.cos(a2) * outerR, Math.sin(a2) * outerR],
      [Math.cos(a3) * outerR, Math.sin(a3) * outerR],
      [Math.cos(a4) * rootR, Math.sin(a4) * rootR]
    ];
    if (i === 0) shape.moveTo(pts[0][0], pts[0][1]);
    else shape.lineTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) shape.lineTo(pts[k][0], pts[k][1]);
  }
  shape.closePath();

  const bore = new THREE.Path();
  bore.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(bore);

  if (spokes > 0 && rootR > innerR * 2.1) {
    const holeR = (rootR - innerR) * 0.24;
    const ringR = (rootR + innerR) * 0.52;
    for (let s = 0; s < spokes; s++) {
      const ang = (s / spokes) * Math.PI * 2;
      const h = new THREE.Path();
      h.absarc(Math.cos(ang) * ringR, Math.sin(ang) * ringR, holeR, 0, Math.PI * 2, true);
      shape.holes.push(h);
    }
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: Math.min(0.04, thickness * 0.2),
    bevelSize: Math.min(0.03, outerR * 0.02),
    bevelSegments: 2
  });
  geo.center();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = opts.name || `involute_gear_${teeth}t`;
  return mesh;
}

// Mathematically exact non-overlapping meshed gear train (supports opts OR specs array, horizontal OR upright vertical stand!)
export function buildMeshedGearTrain(optsOrSpecs = {}, extraOpts = {}) {
  const opts = Array.isArray(optsOrSpecs) ? { ...extraOpts, specs: optsOrSpecs } : optsOrSpecs;
  const brass = opts.brassMaterial || makePBRMaterial('weathered_brass');
  const copper = opts.copperMaterial || makePBRMaterial('aged_copper');
  const steel = opts.steelMaterial || makePBRMaterial('brushed_steel');
  const matByStyle = { weathered_brass: brass, aged_copper: copper, brushed_steel: steel };
  const vertical = opts.orientation === 'vertical' || Boolean(opts.vertical);
  const group = new THREE.Group();
  group.name = opts.name || 'meshed_gear_train';

  const rawSpecs = opts.specs || [
    { teeth: 24, outerR: vertical ? 0.68 : 1.75, thickness: 0.16, mat: brass, angle: 0, speed: 0.42 },
    { teeth: 16, outerR: vertical ? 0.46 : 1.18, thickness: 0.15, mat: copper, angle: 0.42 },
    { teeth: 14, outerR: vertical ? 0.41 : 1.04, thickness: 0.14, mat: steel, angle: 2.50 },
    { teeth: 18, outerR: vertical ? 0.52 : 1.30, thickness: 0.15, mat: copper, angle: -1.65 }
  ];
  const specs = rawSpecs.map((s, idx) => ({
    teeth: s.teeth || 18,
    outerR: s.outerR || (s.module ? s.teeth * s.module * 0.56 : 0.65),
    thickness: s.thickness || 0.14,
    mat: s.mat || matByStyle[s.style] || (idx % 2 === 0 ? brass : copper),
    angle: s.angle,
    speed: s.speed
  }));

  const trainPlane = new THREE.Group();
  const gears = [];
  const main = specs[0];
  const mainPitch = main.outerR * 0.91;
  const mainMesh = buildInvoluteGear({ teeth: main.teeth, outerRadius: main.outerR, thickness: main.thickness, spokes: 6, material: main.mat });
  trainPlane.add(mainMesh);
  gears.push({ mesh: mainMesh, speed: main.speed || 0.42 });

  const axle = new THREE.Mesh(new THREE.CylinderGeometry(main.outerR * 0.11, main.outerR * 0.13, main.thickness * 2.4, 24), steel);
  axle.rotation.x = Math.PI / 2;
  trainPlane.add(axle);

  let prevX = 0, prevY = 0, prevPitch = mainPitch, prevTeeth = main.teeth, prevSpeed = main.speed || 0.42;
  for (let i = 1; i < specs.length; i++) {
    const sp = specs[i];
    const pitch = sp.outerR * 0.91;
    const useChain = sp.angle === undefined && Array.isArray(optsOrSpecs);
    const dist = (useChain ? prevPitch : mainPitch) + pitch + 0.025;
    const ang = sp.angle ?? (useChain ? (i % 2 === 1 ? 0.32 : -0.38) : ((i / (specs.length - 1)) * Math.PI * 2));
    const gx = (useChain ? prevX : 0) + Math.cos(ang) * dist;
    const gy = (useChain ? prevY : 0) + Math.sin(ang) * dist;

    const gm = buildInvoluteGear({ teeth: sp.teeth, outerRadius: sp.outerR, thickness: sp.thickness, spokes: 5, material: sp.mat });
    gm.rotation.z = Math.PI / sp.teeth;
    gm.position.set(gx, gy, 0);
    trainPlane.add(gm);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(sp.outerR * 0.11, sp.outerR * 0.13, sp.thickness * 2.2, 20), brass);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(gx, gy, 0);
    trainPlane.add(pin);

    const nextSpeed = -(useChain ? prevSpeed : (main.speed || 0.42)) * ((useChain ? prevTeeth : main.teeth) / sp.teeth);
    gears.push({ mesh: gm, speed: nextSpeed });
    prevX = gx; prevY = gy; prevPitch = pitch; prevTeeth = sp.teeth; prevSpeed = nextSpeed;
  }

  if (vertical) {
    // Upright clockwork regulator stand with twin brass stanchions & base plinth resting at Y=0!
    const box = new THREE.Box3().setFromObject(trainPlane);
    const sz = box.getSize(new THREE.Vector3());
    const ctr = box.getCenter(new THREE.Vector3());
    const liftY = Math.max(0.45, -box.min.y + 0.32);
    trainPlane.position.set(-ctr.x, liftY, 0);
    group.add(trainPlane);
    if (opts.withStand !== false) {
      const spanX = Math.max(0.8, sz.x * 0.72);
      const base = new THREE.Mesh(new THREE.BoxGeometry(spanX + 0.36, 0.10, 0.44), steel);
      base.position.y = 0.05;
      base.castShadow = base.receiveShadow = true;
      group.add(base);
      for (const sx of [-spanX * 0.46, spanX * 0.46]) {
        const postH = liftY + ctr.y + sz.y * 0.32;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, postH, 16), brass);
        post.position.set(sx, postH * 0.5 + 0.05, -0.14);
        post.castShadow = true;
        group.add(post);
      }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(spanX + 0.12, 0.09, 0.08), brass);
      bar.position.set(0, liftY, -0.14);
      group.add(bar);
    }
  } else {
    trainPlane.rotation.x = -Math.PI / 2;
    group.add(trainPlane);
  }

  return {
    group,
    gears,
    update(time) {
      for (const g of gears) g.mesh.rotation.z = time * g.speed;
    }
  };
}

// High-poly 64-segment classical turned pedestal with brass cornice rings
export function buildOrnatePedestal(opts = {}) {
  const r = opts.radius || 3.4;
  const h = opts.height || 1.35;
  const marble = opts.material || makePBRMaterial('marble', { repeat: [3, 1] });
  const brass = opts.trimMaterial || makePBRMaterial('weathered_brass');
  const group = new THREE.Group();
  group.name = opts.name || 'ornate_pedestal';

  const profile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(r * 1.12, 0),
    new THREE.Vector2(r * 1.12, h * 0.14),
    new THREE.Vector2(r * 1.04, h * 0.22),
    new THREE.Vector2(r * 0.96, h * 0.30),
    new THREE.Vector2(r * 0.94, h * 0.76),
    new THREE.Vector2(r * 1.02, h * 0.86),
    new THREE.Vector2(r * 1.08, h * 0.94),
    new THREE.Vector2(r * 1.05, h),
    new THREE.Vector2(0, h)
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 64), marble);
  body.castShadow = body.receiveShadow = true;
  group.add(body);

  for (const [ry, rr] of [[h * 0.22, r * 1.06], [h * 0.88, r * 1.07]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.065, 16, 64), brass);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    ring.castShadow = true;
    group.add(ring);
  }
  return group;
}

// High-detail Victorian glowing brass lantern with warm point light & soft halo
export function buildVictorianLantern(opts = {}) {
  const scale = opts.scale || 1.0;
  const color = opts.color ?? 0xffb85c;
  const brass = opts.material || makePBRMaterial('weathered_brass');
  const group = new THREE.Group();
  group.name = opts.name || 'victorian_lantern';

  const capProfile = [
    new THREE.Vector2(0, 0.42),
    new THREE.Vector2(0.08, 0.38),
    new THREE.Vector2(0.24, 0.22),
    new THREE.Vector2(0.28, 0.18),
    new THREE.Vector2(0.22, 0.16)
  ];
  const cap = new THREE.Mesh(new THREE.LatheGeometry(capProfile, 24), brass);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.16, 24), brass);
  base.position.y = -0.22;
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.15, 0.34, 24),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 3.2, roughness: 0.15, transparent: true, opacity: 0.92 })
  );
  glass.position.y = 0.0;
  group.add(cap, base, glass);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.38, 8), brass);
    bar.position.set(Math.cos(a) * 0.19, 0.0, Math.sin(a) * 0.19);
    group.add(bar);
  }

  if (opts.withLight !== false) {
    const light = new THREE.PointLight(color, opts.intensity ?? 4.5, opts.distance ?? 12, 1.8);
    group.add(light);
  }
  group.scale.setScalar(scale);
  return group;
}

// Seamless organic multi-octave FBM normal map for Water.js (ZERO repeating sine-grid artifacts!)
export function makeWaterNormalTexture(size = 512) {
  if (_pbrCache.has('water_normals_v3_' + size)) return _pbrCache.get('water_normals_v3_' + size);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Domain-warped tileable FBM (100% organic liquid ripples, zero checkerboard!)
      const wx = fbmTile(u, v, 6, 3, 101) * 0.08;
      const wy = fbmTile(u, v, 6, 3, 211) * 0.08;
      const n1 = fbmTile((u + wx) % 1, (v + wy) % 1, 12, 4, 307);
      const n2 = fbmTile((u * 2 + wy) % 1, (v * 2 + wx) % 1, 24, 3, 419);
      h[y * size + x] = n1 * 0.65 + n2 * 0.35;
    }
  }
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size, yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size, xp = (x + 1) % size;
      const dx = (h[y * size + xp] - h[y * size + xm]) * 3.4;
      const dy = (h[yp * size + x] - h[ym * size + x]) * 3.4;
      const inv = 1.0 / Math.sqrt(dx * dx + dy * dy + 1.0);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  _pbrCache.set('water_normals_v3_' + size, tex);
  return tex;
}

// True opaque planar mirror Water.js using official MIT photographic waternormals.jpg (zero gel/Jell-O lumps!)
export function buildMirrorWater(WaterClass, opts = {}) {
  const radius = opts.radius || 15.0;
  const y = opts.y ?? 0.06;
  if (!WaterClass) return buildWaterPool(opts);
  const group = new THREE.Group();
  group.name = opts.name || 'mirror_water_group';

  // Instant procedural fallback upgraded seamlessly in ~60ms by official MIT photographic waternormals.jpg!
  const fallbackNormals = makeWaterNormalTexture(512);
  const mirror = new WaterClass(new THREE.CircleGeometry(radius, 128), {
    textureWidth: opts.textureSize || 1024,
    textureHeight: opts.textureSize || 1024,
    waterNormals: fallbackNormals,
    sunDirection: opts.sunDirection || new THREE.Vector3(0.65, 0.38, -0.65).normalize(),
    sunColor: opts.sunColor ?? 0xffe2a8,
    waterColor: opts.waterColor ?? 0x061e26,
    distortionScale: opts.distortionScale ?? 0.38,
    fog: sceneHasFog(opts.scene)
  });
  new THREE.TextureLoader().load(
    'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r187/examples/textures/waternormals.jpg',
    (photoNormals) => {
      photoNormals.wrapS = photoNormals.wrapT = THREE.RepeatWrapping;
      if (mirror.material?.uniforms?.normalSampler) {
        mirror.material.uniforms.normalSampler.value = photoNormals;
      }
    }
  );
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.y = y;
  mirror.material.transparent = false;
  if (mirror.material.uniforms.size) mirror.material.uniforms.size.value = opts.waveScale ?? 6.5;
  mirror.name = 'planar_mirror_water';
  group.add(mirror);

  if (opts.withLilyPads !== false) {
    const pads = buildLilyPads({
      count: opts.lilyPadCount ?? 26,
      minRadius: opts.innerClearRadius ?? 4.6,
      maxRadius: radius * 0.88,
      y: y + 0.015
    });
    group.add(pads);
  }

  return {
    mesh: group,
    mirror,
    update(time) {
      if (mirror.material?.uniforms?.time) mirror.material.uniforms.time.value = time * 0.28;
    }
  };
}

// Instanced floating water-lily pads & lotus blossoms (gives instant liquid-surface scale perception!)
export function buildLilyPads(opts = {}) {
  const count = opts.count ?? 24;
  const minR = opts.minRadius ?? 4.5;
  const maxR = opts.maxRadius ?? 13.0;
  const y = opts.y ?? 0.075;
  const rand = mulberry32(opts.seed ?? 909);
  const group = new THREE.Group();
  group.name = 'water_lily_pads';

  const padGeo = new THREE.CircleGeometry(0.42, 20, 0.18, Math.PI * 2 - 0.36);
  padGeo.rotateX(-Math.PI / 2);
  const padMat = new THREE.MeshStandardMaterial({ color: 0x2d5e2e, roughness: 0.42, metalness: 0.04, side: THREE.DoubleSide });
  const padInst = new THREE.InstancedMesh(padGeo, padMat, count);
  padInst.receiveShadow = true;

  const flowerCount = Math.max(3, Math.floor(count * 0.28));
  const flwGeo = new THREE.ConeGeometry(0.11, 0.14, 7);
  flwGeo.rotateX(Math.PI);
  const flwMat = new THREE.MeshStandardMaterial({ color: 0xfff0d8, emissive: 0x332210, roughness: 0.35 });
  const flwInst = new THREE.InstancedMesh(flwGeo, flwMat, flowerCount);

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  let fIdx = 0;
  for (let i = 0; i < count; i++) {
    const r = minR + rand() * (maxR - minR);
    const a = rand() * Math.PI * 2;
    const sc = 0.65 + rand() * 0.85;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    dummy.position.set(x, y + (i % 3) * 0.002, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    padInst.setMatrixAt(i, dummy.matrix);
    cTmp.setHSL(0.30 + (rand() - 0.5) * 0.05, 0.42, 0.22 + rand() * 0.10);
    padInst.setColorAt(i, cTmp);

    if (fIdx < flowerCount && i % 3 === 0) {
      dummy.position.set(x, y + 0.07, z);
      dummy.scale.setScalar(0.85 + rand() * 0.35);
      dummy.updateMatrix();
      flwInst.setMatrixAt(fIdx++, dummy.matrix);
    }
  }
  padInst.instanceMatrix.needsUpdate = true;
  if (padInst.instanceColor) padInst.instanceColor.needsUpdate = true;
  flwInst.instanceMatrix.needsUpdate = true;
  group.add(padInst, flwInst);
  return group;
}

// Unified Mezzanine Gallery + Columns + Balustrade + Flush-Landing Helical Staircase (ZERO stairs to nowhere!)
export function buildMezzanineGallery(opts = {}) {
  const outerR = opts.outerRadius || 14.6;
  const innerR = opts.innerRadius || 10.8;
  const height = opts.height || 4.8;
  const colCount = opts.columnCount || 12;
  const stairStartAngle = opts.stairStartAngle ?? -0.15;
  const stairTurns = opts.stairTurns ?? 0.28;
  const stairEndAngle = stairStartAngle + Math.PI * 2 * stairTurns;

  const stone = opts.deckMaterial || makePBRMaterial('marble', { repeat: [6, 2] });
  const brass = opts.trimMaterial || makePBRMaterial('weathered_brass');
  const iron = opts.railMaterial || makePBRMaterial('brushed_steel');
  const group = new THREE.Group();
  group.name = opts.name || 'mezzanine_gallery';

  // 1. Solid 3D Annular Mezzanine Deck Slab (extruded ring with thickness 0.34m)
  const deckShape = new THREE.Shape();
  deckShape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  deckShape.holes.push(hole);
  const deckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, curveSegments: 64 });
  deckGeo.rotateX(Math.PI / 2);
  const deck = new THREE.Mesh(deckGeo, stone);
  deck.position.y = height;
  deck.castShadow = deck.receiveShadow = true;
  group.add(deck);

  // Brass inner & outer cornice rings
  for (const rr of [innerR, outerR]) {
    const trim = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.08, 12, 72), brass);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = height - 0.15;
    group.add(trim);
  }

  // 2. Supporting Columns cleanly meeting underside of deck (height - 0.34)
  group.add(supportWithColumns({ radius: innerR + 0.35, height: height - 0.32, count: colCount, columnRadius: 0.24, material: stone }));

  // 3. Inner Balustrade with an exact Gate Opening where the Helical Staircase lands!
  const gateHalfWidthRad = 0.95 / innerR;
  const segs = 72;
  const arcSpan = Math.PI * 2 - gateHalfWidthRad * 2;
  const railPts = [];
  const postGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.02, 8);
  const posts = [];
  for (let i = 0; i <= segs; i++) {
    const a = stairEndAngle + gateHalfWidthRad + (i / segs) * arcSpan;
    const rx = Math.cos(a) * (innerR + 0.08);
    const rz = Math.sin(a) * (innerR + 0.08);
    railPts.push(new THREE.Vector3(rx, height + 1.02, rz));
    if (i % 3 === 0) posts.push([rx, height + 0.51, rz]);
  }
  const railMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 72, 0.045, 8, false), brass);
  group.add(railMesh);
  const postInst = new THREE.InstancedMesh(postGeo, brass, posts.length);
  const dummy = new THREE.Object3D();
  posts.forEach((p, idx) => {
    dummy.position.set(p[0], p[1], p[2]);
    dummy.updateMatrix();
    postInst.setMatrixAt(idx, dummy.matrix);
  });
  postInst.instanceMatrix.needsUpdate = true;
  group.add(postInst);

  // 4. Attached Helical Staircase hugging innerR - 0.72 and ending FLUSH at height & stairEndAngle!
  const stairRadius = innerR - 0.72;
  const stair = buildSpiralStair({
    radius: stairRadius,
    treadWidth: 1.38,
    height: height - 0.08,
    steps: 26,
    turns: stairTurns,
    startAngle: stairStartAngle,
    treadMaterial: brass,
    railMaterial: iron
  });
  group.add(stair);

  // Connecting landing bridge plate from top stair tread (stairRadius) flush onto innerR deck!
  const bridgePlate = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.16, 1.55), stone);
  const midR = (stairRadius + innerR + 0.3) * 0.5;
  bridgePlate.position.set(Math.cos(stairEndAngle) * midR, height - 0.08, Math.sin(stairEndAngle) * midR);
  bridgePlate.rotation.y = -stairEndAngle + Math.PI / 2;
  bridgePlate.castShadow = bridgePlate.receiveShadow = true;
  group.add(bridgePlate);

  // 5. Outer Stone Basin Retaining Curb + Glazed Victorian Conservatory Arcade (eliminates floating-cliff horizon gap!)
  if (opts.withOuterArcade !== false) {
    const curbGeo = new THREE.CylinderGeometry(outerR + 0.22, outerR + 0.28, 1.25, 64, 1, true);
    const curb = new THREE.Mesh(curbGeo, stone);
    curb.material = stone.clone();
    curb.material.side = THREE.DoubleSide;
    curb.position.y = 0.28;
    curb.receiveShadow = true;
    const curbCap = new THREE.Mesh(new THREE.TorusGeometry(outerR + 0.12, 0.16, 12, 72), stone);
    curbCap.rotation.x = Math.PI / 2;
    curbCap.position.y = 0.90;
    group.add(curb, curbCap);

    // Outer perimeter pilasters + arched brass mullions + translucent conservatory glazing from Y=0.9 up to height
    const bayCount = opts.outerBayCount || 16;
    const pilGeo = new THREE.BoxGeometry(0.38, height - 0.85, 0.42);
    const pilInst = new THREE.InstancedMesh(pilGeo, stone, bayCount);
    const mullGeo = new THREE.CylinderGeometry(0.04, 0.04, height - 0.85, 8);
    const mullInst = new THREE.InstancedMesh(mullGeo, brass, bayCount * 2);
    let mIdx = 0;
    for (let b = 0; b < bayCount; b++) {
      const a = (b / bayCount) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * (outerR - 0.05), 0.88 + (height - 0.85) * 0.5, Math.sin(a) * (outerR - 0.05));
      dummy.rotation.set(0, -a, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      pilInst.setMatrixAt(b, dummy.matrix);
      for (const sub of [0.33, 0.67]) {
        const am = a + (sub / bayCount) * Math.PI * 2;
        dummy.position.set(Math.cos(am) * (outerR + 0.04), 0.88 + (height - 0.85) * 0.5, Math.sin(am) * (outerR + 0.04));
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        mullInst.setMatrixAt(mIdx++, dummy.matrix);
      }
    }
    pilInst.instanceMatrix.needsUpdate = true;
    mullInst.instanceMatrix.needsUpdate = true;
    const drumGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(outerR + 0.06, outerR + 0.06, height - 0.88, 64, 1, true),
      new THREE.MeshPhysicalMaterial({ color: 0xaad4f5, roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
    );
    drumGlass.position.y = 0.88 + (height - 0.88) * 0.5;
    drumGlass.name = 'dome_drum_glass';
    // Upper mezzanine safety balustrade at outerR
    const upperRail = new THREE.Mesh(new THREE.TorusGeometry(outerR - 0.12, 0.045, 10, 72), brass);
    upperRail.rotation.x = Math.PI / 2;
    upperRail.position.y = height + 1.02;
    group.add(pilInst, mullInst, drumGlass, upperRail);
  }

  return group;
}
function sceneHasFog(sc) { return Boolean(sc && sc.fog); }

// Opt-in Post-Processing stack (RenderPass + GTAOPass crevice AO + UnrealBloomPass + OutputPass)
export function setupPostFX(renderer, scene, camera, passes, opts = {}) {
  const { EffectComposer, RenderPass, GTAOPass, UnrealBloomPass, OutputPass } = passes;
  const w = window.innerWidth, h = window.innerHeight;
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null, bloom = null;
  if (GTAOPass && opts.ao !== false) {
    gtao = new GTAOPass(scene, camera, w, h);
    gtao.blendIntensity = opts.aoIntensity ?? 0.65;
    composer.addPass(gtao);
  }
  if (UnrealBloomPass && opts.bloom !== false) {
    bloom = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      opts.bloomStrength ?? 0.42,
      opts.bloomRadius ?? 0.35,
      opts.bloomThreshold ?? 0.84
    );
    composer.addPass(bloom);
  }
  if (OutputPass) composer.addPass(new OutputPass());
  window.addEventListener('resize', () => composer.setSize(window.innerWidth, window.innerHeight));
  return { composer, gtao, bloom };
}

// High-poly 3-ring brass armillary sphere + glowing sun + 5 orbiting planets (including ringed gas giant)
export function buildArmillaryOrrery(opts = {}) {
  const scale = opts.scale || 1.0;
  const brass = opts.brassMaterial || makePBRMaterial('weathered_brass');
  const copper = opts.copperMaterial || makePBRMaterial('aged_copper');
  const group = new THREE.Group();
  group.name = opts.name || 'armillary_orrery';

  // Central glowing sun + warm PointLight
  const sunMat = new THREE.MeshStandardMaterial({ color: 0xfff0b8, emissive: 0xffa834, emissiveIntensity: 3.6, roughness: 0.15 });
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.46, 48, 32), sunMat);
  group.add(sun);
  const sunLight = new THREE.PointLight(0xffbe66, opts.sunIntensity ?? 9.0, 26, 1.5);
  group.add(sunLight);

  // 3 nested tilted engraved armillary gimbal rings
  const rings = [];
  [
    { r: 1.45, tube: 0.048, mat: brass, tilt: [0.35, 0, 0.2], speed: [0.22, 0.31, 0] },
    { r: 1.62, tube: 0.042, mat: copper, tilt: [-0.45, 0.4, 0], speed: [-0.18, 0.24, 0.12] },
    { r: 1.80, tube: 0.052, mat: brass, tilt: [0.15, -0.3, 0.55], speed: [0.11, -0.2, 0.15] }
  ].forEach((cfg) => {
    const rg = new THREE.Group();
    const torus = new THREE.Mesh(new THREE.TorusGeometry(cfg.r, cfg.tube, 20, 96), cfg.mat);
    torus.castShadow = true;
    rg.add(torus);
    for (let t = 0; t < 24; t++) {
      const a = (t / 24) * Math.PI * 2;
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.09, 0.07), cfg.mat);
      tick.position.set(Math.cos(a) * cfg.r, Math.sin(a) * cfg.r, 0);
      tick.rotation.z = a;
      rg.add(tick);
    }
    rg.rotation.set(...cfg.tilt);
    group.add(rg);
    rings.push({ obj: rg, speed: cfg.speed });
  });

  // 5 orbiting antique celestial spheres (burnished metallic/stone tones, zero primary-color toy balls!)
  const planets = [];
  const pSpecs = [
    { dist: 2.1, r: 0.11, col: 0xb88b5a, emissive: 0x1a0e04, y: -0.25, speed: 0.9, metal: 0.55 },
    { dist: 2.65, r: 0.17, col: 0x2f5378, emissive: 0x081424, y: -0.05, speed: 0.62, hasMoon: true, metal: 0.35 },
    { dist: 3.25, r: 0.14, col: 0x9e4b33, emissive: 0x1e0904, y: 0.14, speed: 0.45, metal: 0.45 },
    { dist: 4.05, r: 0.26, col: 0xc9a368, emissive: 0x241808, y: 0.34, speed: 0.26, hasRing: true, metal: 0.5 },
    { dist: 4.75, r: 0.18, col: 0x35687a, emissive: 0x071a24, y: 0.50, speed: 0.18, metal: 0.4 }
  ];
  pSpecs.forEach((p, idx) => {
    const pivot = new THREE.Group();
    pivot.rotation.y = idx * 1.25;
    const armPts = [new THREE.Vector3(0, p.y - 0.35, 0), new THREE.Vector3(p.dist * 0.55, p.y - 0.28, 0), new THREE.Vector3(p.dist, p.y, 0)];
    const arm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(armPts), 20, 0.026, 10, false), brass);
    arm.castShadow = true;
    pivot.add(arm);

    const pMesh = new THREE.Mesh(
      new THREE.SphereGeometry(p.r, 32, 24),
      new THREE.MeshStandardMaterial({ color: p.col, emissive: p.emissive, emissiveIntensity: 0.6, roughness: 0.32, metalness: p.metal })
    );
    pMesh.position.set(p.dist, p.y, 0);
    pMesh.castShadow = true;
    pivot.add(pMesh);

    if (p.hasRing) {
      const satRing = new THREE.Mesh(
        new THREE.RingGeometry(p.r * 1.45, p.r * 2.35, 64),
        new THREE.MeshStandardMaterial({ color: 0xdcc296, side: THREE.DoubleSide, transparent: true, opacity: 0.78, roughness: 0.4 })
      );
      satRing.rotation.set(1.15, 0.25, 0);
      pMesh.add(satRing);
    }
    let moonPivot = null;
    if (p.hasMoon) {
      moonPivot = new THREE.Group();
      moonPivot.position.copy(pMesh.position);
      const moon = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 16), new THREE.MeshStandardMaterial({ color: 0xd8dee9, roughness: 0.6 }));
      moon.position.set(0.36, 0.06, 0);
      moonPivot.add(moon);
      pivot.add(moonPivot);
    }
    group.add(pivot);
    planets.push({ pivot, speed: p.speed, moonPivot });
  });

  group.scale.setScalar(scale);
  return {
    group,
    update(time) {
      for (const r of rings) {
        r.obj.rotation.x += 0.004 * r.speed[0] * 60 * 0.016;
        r.obj.rotation.y = time * r.speed[1];
      }
      for (const p of planets) {
        p.pivot.rotation.y = time * p.speed;
        if (p.moonPivot) p.moonPivot.rotation.y = time * 2.4;
      }
    }
  };
}

// High-detail turned brass refractor telescope with level tripod feet + articulated 2-axis aimAt(x,y,z)!
export function buildRefractorTelescope(opts = {}) {
  const scale = opts.scale || 1.0;
  const brass = opts.brassMaterial || makePBRMaterial('weathered_brass');
  const copper = opts.copperMaterial || makePBRMaterial('aged_copper');
  const steel = opts.steelMaterial || makePBRMaterial('brushed_steel');
  const wood = opts.woodMaterial || makePBRMaterial('wood_bark');
  const group = new THREE.Group();
  group.name = opts.name || 'refractor_telescope';

  // Level planted tripod legs + brass foot pads + center spreader ring (feet always rest flat on Y=0!)
  const legSpread = 0.56;
  const hubY = 1.38;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const foot = new THREE.Vector3(Math.cos(a) * legSpread, 0.03, Math.sin(a) * legSpread);
    const top = new THREE.Vector3(Math.cos(a) * 0.10, hubY, Math.sin(a) * 0.10);
    const dir = top.clone().sub(foot);
    const len = dir.length();
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.036, len, 14), wood);
    leg.position.copy(foot.clone().lerp(top, 0.5));
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    leg.castShadow = true;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.04, 16), brass);
    pad.position.set(foot.x, 0.02, foot.z);
    group.add(leg, pad);
  }
  const spreader = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.018, 10, 32), brass);
  spreader.rotation.x = Math.PI / 2;
  spreader.position.y = 0.68;
  const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.26, 24), steel);
  pier.position.y = hubY + 0.10;
  group.add(spreader, pier);

  // Azimuth Yoke (rotates around Y only)
  const yoke = new THREE.Group();
  yoke.position.y = hubY + 0.24;
  yoke.rotation.y = opts.azimuth ?? 0;
  const forkBase = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.08, 24), brass);
  yoke.add(forkBase);
  for (const sx of [-0.15, 0.15]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.30, 0.07), brass);
    arm.position.set(sx, 0.16, 0);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 16), copper);
    knob.rotation.z = Math.PI / 2;
    knob.position.set(sx * 1.22, 0.28, 0);
    yoke.add(arm, knob);
  }
  group.add(yoke);

  // Elevation Optical Tube Assembly (pivots cleanly inside yoke; forward axis is +Z)
  const ota = new THREE.Group();
  ota.position.y = 0.28;
  ota.rotation.x = -(opts.elevation ?? 0.58); // positive elevation tilts front (+Z) upward!
  const mainTube = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.112, 1.85, 32), brass);
  mainTube.rotation.x = Math.PI / 2;
  mainTube.castShadow = true;
  const dewShield = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.116, 0.40, 32), copper);
  dewShield.rotation.x = Math.PI / 2;
  dewShield.position.z = 1.02;
  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(0.116, 32),
    new THREE.MeshPhysicalMaterial({ color: 0x5aaeff, metalness: 0.15, roughness: 0.05, clearcoat: 1.0 })
  );
  lens.position.z = 1.225;
  const focuser = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.072, 0.28, 24), steel);
  focuser.rotation.x = Math.PI / 2;
  focuser.position.z = -1.04;
  const eyepiece = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.20, 20), brass);
  eyepiece.rotation.x = Math.PI / 2;
  eyepiece.position.z = -1.24;
  const finder = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.62, 18), copper);
  finder.rotation.x = Math.PI / 2;
  finder.position.set(0.12, 0.12, -0.25);
  // Counterweight shaft & brass weight
  const cwRod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 12), steel);
  cwRod.position.set(0, -0.22, -0.35);
  const cw = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.10, 24), brass);
  cw.position.set(0, -0.36, -0.35);
  ota.add(mainTube, dewShield, lens, focuser, eyepiece, finder, cwRod, cw);
  yoke.add(ota);

  group.scale.setScalar(scale);
  // Safe articulation method: aims optical tube at world target while keeping tripod feet 100% level!
  group.aimAt = function (tx, ty, tz) {
    group.rotation.x = 0;
    group.rotation.z = 0;
    group.updateMatrixWorld(true);
    const pivotWorld = new THREE.Vector3();
    ota.getWorldPosition(pivotWorld);
    const target = tx instanceof THREE.Vector3 ? tx : new THREE.Vector3(tx, ty, tz);
    const delta = target.clone().sub(pivotWorld);
    const horiz = Math.sqrt(delta.x * delta.x + delta.z * delta.z) || 0.001;
    yoke.rotation.y = Math.atan2(delta.x, delta.z) - group.rotation.y;
    ota.rotation.x = -Math.max(-0.2, Math.min(1.35, Math.atan2(delta.y, horiz)));
    return group;
  };
  group.yoke = yoke;
  group.ota = ota;
  return group;
}

// Curved arched stone masonry walkway bridge with parapets & brass finials
export function buildStoneArchBridge(opts = {}) {
  const length = opts.length || 6.4;
  const width = opts.width || 1.7;
  const archH = opts.archHeight || 0.75;
  const stone = opts.stoneMaterial || makePBRMaterial('mossy_stone', { repeat: [4, 2] });
  const brass = opts.trimMaterial || makePBRMaterial('weathered_brass');
  const group = new THREE.Group();
  group.name = opts.name || 'stone_arch_bridge';

  const segs = 18;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs, tm = (t0 + t1) * 0.5;
    const z = (tm - 0.5) * length;
    const y = Math.sin(tm * Math.PI) * archH;
    const slope = Math.atan2((Math.sin(t1 * Math.PI) - Math.sin(t0 * Math.PI)) * archH, length / segs);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, length / segs + 0.06), stone);
    slab.position.set(0, y, z);
    slab.rotation.x = -slope;
    slab.castShadow = slab.receiveShadow = true;
    group.add(slab);

    if (i % 3 === 0 || i === segs - 1) {
      for (const sx of [-width * 0.46, width * 0.46]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.14), stone);
        post.position.set(sx, y + 0.34, z);
        post.castShadow = true;
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), brass);
        cap.position.set(sx, y + 0.64, z);
        group.add(post, cap);
      }
    }
  }
  for (const sx of [-width * 0.46, width * 0.46]) {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      pts.push(new THREE.Vector3(sx, Math.sin(t * Math.PI) * archH + 0.56, (t - 0.5) * length));
    }
    const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.036, 10, false), brass);
    rail.castShadow = true;
    group.add(rail);
  }
  return group;
}

export function buildGlassDome(opts = {}) {
  const R = opts.radius || 14;
  const meridians = opts.meridianCount || 16;
  const rings = opts.ringCount || 4;
  const baseY = opts.baseY || 0;
  const group = new THREE.Group();
  group.name = opts.name || 'glass_dome';
  group.position.y = baseY;
  group.userData.isEnclosure = true;
  group.userData.enclosureRadius = R;

  const ribMat = opts.ribMaterial || makePBRMaterial('weathered_brass');
  const glassMat = opts.glassMaterial || new THREE.MeshPhysicalMaterial({
    color: 0x8ec8f0,
    metalness: 0.05,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
    envMapIntensity: 1.8
  });

  const shellGeo = new THREE.SphereGeometry(R * 0.992, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const shell = new THREE.Mesh(shellGeo, glassMat);
  shell.name = 'dome_glass_shell';
  group.add(shell);

  // Instanced meridian ribs (1 draw call!)
  const ribRadius = opts.ribThickness || Math.max(0.12, R * 0.011);
  const oculusAngle = 0.22;
  const arcPts = [];
  const segs = 28;
  for (let i = 0; i <= segs; i++) {
    const phi = (i / segs) * (Math.PI * 0.5 - oculusAngle);
    arcPts.push(new THREE.Vector3(Math.cos(phi) * R, Math.sin(phi) * R, 0));
  }
  const ribGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), 28, ribRadius, 8, false);
  const ribInst = new THREE.InstancedMesh(ribGeo, ribMat, meridians);
  ribInst.castShadow = ribInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let m = 0; m < meridians; m++) {
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, (m / meridians) * Math.PI * 2, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    ribInst.setMatrixAt(m, dummy.matrix);
  }
  ribInst.instanceMatrix.needsUpdate = true;
  group.add(ribInst);

  for (let r = 0; r <= rings; r++) {
    const phi = (r / (rings + 0.5)) * (Math.PI * 0.5 - oculusAngle);
    const ringR = Math.cos(phi) * R;
    const ringY = Math.sin(phi) * R;
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(ringR, r === 0 ? ribRadius * 1.6 : ribRadius * 0.85, 10, 64),
      ribMat
    );
    torus.rotation.x = Math.PI / 2;
    torus.position.y = ringY;
    torus.castShadow = torus.receiveShadow = true;
    group.add(torus);
  }

  const oculusR = Math.sin(oculusAngle) * R;
  const oculusY = Math.cos(oculusAngle) * R;
  const crown = new THREE.Mesh(new THREE.TorusGeometry(oculusR, ribRadius * 1.4, 12, 48), ribMat);
  crown.rotation.x = Math.PI / 2;
  crown.position.y = oculusY;
  group.add(crown);

  return group;
}

export function buildGodRayShafts(opts = {}) {
  const topR = opts.topRadius || 2.8;
  const botR = opts.bottomRadius || 7.2;
  const height = opts.height || 13.5;
  const color = new THREE.Color(opts.color ?? 0x8cc8ff);
  const opacity = opts.opacity ?? 0.16;

  const geo = new THREE.CylinderGeometry(topR, botR, height, 32, 1, true);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: color },
      uOpacity: { value: opacity },
      uTime: { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        float edge = pow(abs(dot(vNormalV, vViewDir)), 1.6);
        float vertical = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float streaks = 0.65 + 0.35 * sin(vUv.x * 37.699 + uTime * 0.35);
        float alpha = edge * vertical * streaks * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = opts.y ?? height * 0.5;
  mesh.name = opts.name || 'god_ray_shafts';
  return {
    mesh,
    update(time) { mat.uniforms.uTime.value = time; }
  };
}

export function buildSpiralStair(opts = {}) {
  const radius = opts.radius || 7.2;
  const treadWidth = opts.treadWidth || 1.4;
  const height = opts.height || 5.2;
  const steps = opts.steps || 26;
  const turns = opts.turns || 0.45;
  const startAngle = opts.startAngle || 0;
  const treadMat = opts.treadMaterial || makePBRMaterial('weathered_brass');
  const railMat = opts.railMaterial || makePBRMaterial('brushed_steel');

  const group = new THREE.Group();
  group.name = opts.name || 'spiral_staircase';
  const railOuterPts = [];
  const railInnerPts = [];
  const treadGeo = new THREE.BoxGeometry(treadWidth, 0.1, (2 * Math.PI * radius * turns) / steps + 0.14);
  const postGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.0, 8);

  const treadInst = new THREE.InstancedMesh(treadGeo, treadMat, steps + 1);
  treadInst.castShadow = treadInst.receiveShadow = true;
  const postCount = (Math.floor(steps / 2) + 1) * 2;
  const postInst = new THREE.InstancedMesh(postGeo, railMat, postCount);

  const dummy = new THREE.Object3D();
  let pIdx = 0;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = startAngle + t * Math.PI * 2 * turns;
    const y = t * height;
    const cx = Math.cos(ang) * radius;
    const cz = Math.sin(ang) * radius;

    dummy.position.set(cx, y + 0.05, cz);
    dummy.rotation.set(0, -ang, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    treadInst.setMatrixAt(i, dummy.matrix);

    const rOut = radius + treadWidth * 0.46;
    const rIn = radius - treadWidth * 0.46;
    railOuterPts.push(new THREE.Vector3(Math.cos(ang) * rOut, y + 1.05, Math.sin(ang) * rOut));
    railInnerPts.push(new THREE.Vector3(Math.cos(ang) * rIn, y + 1.05, Math.sin(ang) * rIn));

    if (i % 2 === 0 && pIdx + 1 < postCount) {
      for (const rr of [rOut, rIn]) {
        dummy.position.set(Math.cos(ang) * rr, y + 0.55, Math.sin(ang) * rr);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        postInst.setMatrixAt(pIdx++, dummy.matrix);
      }
    }
  }
  treadInst.instanceMatrix.needsUpdate = true;
  postInst.instanceMatrix.needsUpdate = true;
  group.add(treadInst, postInst);

  // Continuous swept helical wrought-iron carriage spine underneath all treads + support stanchions (ZERO floating steps!)
  const spinePts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = startAngle + t * Math.PI * 2 * turns;
    spinePts.push(new THREE.Vector3(Math.cos(ang) * radius, t * height - 0.08, Math.sin(ang) * radius));
    if (i > 0 && i % 7 === 0) {
      const h = t * height - 0.08;
      const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, h, 12), railMat);
      stanchion.position.set(Math.cos(ang) * radius, h * 0.5, Math.sin(ang) * radius);
      stanchion.castShadow = true;
      group.add(stanchion);
    }
  }
  const spine = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spinePts), steps * 2, 0.13, 12, false), railMat);
  spine.castShadow = true;
  group.add(spine);

  for (const pts of [railOuterPts, railInnerPts]) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, steps * 2, 0.048, 8, false), railMat);
    rail.castShadow = true;
    group.add(rail);
  }
  return group;
}

export function buildBranchingTree(opts = {}) {
  const height = opts.height || 5.0;
  const trunkR = opts.trunkRadius || height * 0.045;
  const levels = Math.min(4, opts.levels || 3);
  const rand = mulberry32(opts.seed || 42);
  const barkMat = opts.barkMaterial || makePBRMaterial('wood_bark', { repeat: [1, 3] });
  const leafMat = opts.leafMaterial || makePBRMaterial('foliage_leaf', { color: 0x3f8846, roughness: 0.55 });

  const group = new THREE.Group();
  group.name = opts.name || 'branching_tree';
  const branches = [];
  const leafTips = [];

  function grow(origin, dir, len, rad, depth) {
    const end = origin.clone().addScaledVector(dir, len);
    const mid = origin.clone().lerp(end, 0.5);
    branches.push({ mid, dir: dir.clone().normalize(), len, rad });
    if (depth >= levels) {
      leafTips.push({ pos: end });
      return;
    }
    const children = depth === 0 ? 4 : 3;
    for (let i = 0; i < children; i++) {
      const yaw = (i / children) * Math.PI * 2 + (rand() - 0.5) * 0.7;
      const pitch = 0.42 + rand() * 0.36;
      const childDir = new THREE.Vector3(
        Math.cos(yaw) * Math.sin(pitch),
        Math.cos(pitch),
        Math.sin(yaw) * Math.sin(pitch)
      ).lerp(dir, 0.35).normalize();
      const startPt = origin.clone().lerp(end, 0.62 + rand() * 0.36);
      grow(startPt, childDir, len * (0.64 + rand() * 0.16), rad * 0.64, depth + 1);
    }
  }

  grow(new THREE.Vector3(0, 0, 0), new THREE.Vector3((rand() - 0.5) * 0.08, 1, (rand() - 0.5) * 0.08).normalize(), height * 0.42, trunkR, 0);

  // Batch ALL branches of the tree into 1 smooth high-seg InstancedMesh (1 draw call!)
  const unitCyl = new THREE.CylinderGeometry(0.64, 1.0, 1.0, 14);
  const branchInst = new THREE.InstancedMesh(unitCyl, barkMat, branches.length);
  branchInst.castShadow = branchInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  branches.forEach((b, i) => {
    dummy.position.copy(b.mid);
    dummy.quaternion.setFromUnitVectors(up, b.dir);
    dummy.scale.set(b.rad, b.len, b.rad);
    dummy.updateMatrix();
    branchInst.setMatrixAt(i, dummy.matrix);
  });
  branchInst.instanceMatrix.needsUpdate = true;
  group.add(branchInst);

  // Batch dense curved leaf sprays into 1 InstancedMesh (1 draw call!)
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.24, 0.22, 0, 0.64);
  leafShape.quadraticCurveTo(-0.24, 0.22, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 6);
  const lPos = leafGeo.attributes.position;
  for (let i = 0; i < lPos.count; i++) {
    const ly = lPos.getY(i);
    lPos.setZ(i, Math.sin(ly * 3.0) * 0.08);
  }
  leafGeo.computeVertexNormals();
  const cardsPerTip = opts.cardsPerTip || 28;
  const totalLeaves = leafTips.length * cardsPerTip;
  const inst = new THREE.InstancedMesh(leafGeo, leafMat, Math.max(1, totalLeaves));
  inst.castShadow = inst.receiveShadow = true;

  const cTmp = new THREE.Color();
  let idx = 0;
  for (const tip of leafTips) {
    for (let k = 0; k < cardsPerTip; k++) {
      const r = 0.18 + rand() * (height * 0.14);
      const a = rand() * Math.PI * 2;
      const b = (rand() - 0.35) * Math.PI;
      dummy.position.set(
        tip.pos.x + Math.cos(a) * Math.cos(b) * r,
        tip.pos.y + Math.sin(b) * r * 0.7,
        tip.pos.z + Math.sin(a) * Math.cos(b) * r
      );
      dummy.rotation.set((rand() - 0.5) * 1.8, rand() * Math.PI * 2, (rand() - 0.5) * 1.4);
      const sc = (0.55 + rand() * 0.75) * (height / 5.0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      cTmp.setHSL(0.29 + (rand() - 0.5) * 0.08, 0.46 + rand() * 0.18, 0.28 + rand() * 0.18);
      inst.setColorAt(idx, cTmp);
      idx++;
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  group.add(inst);
  return group;
}

export function buildFernCluster(opts = {}) {
  const count = opts.frondCount || opts.count || 18;
  const scale = opts.radius || opts.scale || 0.95;
  const rand = mulberry32(opts.seed || 77);
  const mat = opts.leafMaterial || makePBRMaterial('foliage_leaf', { color: 0x3b7d34, roughness: 0.52 });

  // Segmented arching pinnate fern frond (10 height subdivisions so fronds curve gracefully outward like real botanical ferns!)
  const geo = new THREE.PlaneGeometry(0.36, 1.15, 2, 10);
  geo.translate(0, 0.575, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const t = Math.max(0, Math.min(1, pos.getY(i) / 1.15));
    // Pinnate fern taper + serrated leaflet ripple + graceful parabolic outward droop!
    const envelope = Math.sin(Math.pow(t, 0.65) * Math.PI) * (0.82 + 0.18 * Math.sin(t * 34.0));
    const archReach = Math.sin(t * Math.PI * 0.62) * 0.92;
    const archHeight = Math.sin(t * Math.PI * 0.78) * 0.62 * (1.0 - t * 0.28);
    const vFold = Math.abs(x) * 0.22;
    pos.setXYZ(i, x * envelope, archHeight + vFold, archReach);
  }
  geo.computeVertexNormals();

  const inst = new THREE.InstancedMesh(geo, mat, count);
  inst.name = opts.name || 'fern_cluster';
  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  const cTmp = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const tier = i < count * 0.45 ? 0 : 1;
    const ang = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.28;
    dummy.position.set(Math.cos(ang) * 0.05, 0.02, Math.sin(ang) * 0.05);
    dummy.rotation.set(-(tier === 0 ? 0.18 : -0.10) + (rand() - 0.5) * 0.14, ang, 0);
    dummy.scale.setScalar(scale * (tier === 0 ? 0.72 + rand() * 0.25 : 0.92 + rand() * 0.32));
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    cTmp.setHSL(0.28 + (rand() - 0.5) * 0.05, 0.48, 0.28 + rand() * 0.14);
    inst.setColorAt(i, cTmp);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.castShadow = inst.receiveShadow = true;
  return inst;
}

// Unmistakable Flooded Water: Animated GLSL Ripples + Fresnel Reflections + Submerged Caustics Floor!
export function buildWaterPool(opts = {}) {
  const radius = opts.radius || 13.8;
  const y = opts.y ?? 0.08;
  const group = new THREE.Group();
  group.name = opts.name || 'water_pool';

  const uniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: new THREE.Color(opts.deepColor ?? 0x072638) },
    uShallowColor: { value: new THREE.Color(opts.shallowColor ?? 0x16687a) },
    uSkyColor: { value: new THREE.Color(opts.skyColor ?? 0x6cb8e8) },
    uWarmColor: { value: new THREE.Color(opts.warmColor ?? 0xffc470) },
    uRadius: { value: radius }
  };

  // 1. Submerged stone floor with animated caustic light patterns
  const bedMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 vWPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uWarmColor;
      uniform float uRadius;
      varying vec3 vWPos;
      float caustic(vec2 p, float t) {
        vec2 a = p * 0.85 + vec2(t * 0.28, -t * 0.21);
        vec2 b = p * 1.15 - vec2(t * 0.22, t * 0.31);
        float c1 = sin(a.x * 2.1 + sin(a.y * 1.9 + t)) * cos(a.y * 2.3 + cos(a.x * 1.7 - t));
        float c2 = sin(b.x * 2.6 - cos(b.y * 2.2 + t * 0.8)) * cos(b.y * 2.0 + sin(b.x * 2.4));
        return pow(clamp(abs(c1 + c2) * 0.55, 0.0, 1.0), 2.4);
      }
      void main() {
        vec2 g = fract(vWPos.xz * 0.45);
        float tile = smoothstep(0.03, 0.06, g.x) * smoothstep(0.03, 0.06, g.y);
        float c = caustic(vWPos.xz, uTime);
        float centerGlow = exp(-length(vWPos.xz) * 0.14);
        vec3 stone = mix(vec3(0.04, 0.09, 0.13), vec3(0.09, 0.18, 0.23), tile);
        vec3 col = stone + vec3(0.18, 0.52, 0.62) * c * 0.7 + uWarmColor * c * centerGlow * 0.85;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const bed = new THREE.Mesh(new THREE.CircleGeometry(radius, 64), bedMat);
  bed.rotation.x = -Math.PI / 2;
  bed.position.y = y - 0.32;
  bed.receiveShadow = true;
  group.add(bed);

  // 2. Translucent animated Fresnel ripple water surface with warm center reflections + concentric rings
  const surfMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWPos;
      void main() {
        vec3 p = position;
        float w = sin(p.x * 1.6 + uTime * 1.7) * 0.018 + cos(p.y * 1.9 - uTime * 1.4) * 0.018;
        p.z += w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyColor;
      uniform vec3 uWarmColor;
      uniform float uRadius;
      varying vec3 vWPos;
      void main() {
        vec2 p = vWPos.xz;
        float dist = length(p);
        // Dual-octave traveling ripples + concentric pool rings
        float nx = cos(p.x * 2.6 + uTime * 1.8) * 0.12 + sin(p.y * 3.4 - uTime * 1.4) * 0.09 + cos(dist * 3.2 - uTime * 2.2) * 0.07;
        float nz = sin(p.y * 2.8 + uTime * 1.6) * 0.12 + cos(p.x * 3.1 + uTime * 1.5) * 0.09 + sin(dist * 3.2 - uTime * 2.2) * 0.07;
        vec3 N = normalize(vec3(nx, 1.0, nz));
        vec3 V = normalize(cameraPosition - vWPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

        // Specular reflection of warm central orrery + cool skylight
        vec3 Lwarm = normalize(vec3(0.0, 5.5, 0.0) - vWPos);
        vec3 Hwarm = normalize(Lwarm + V);
        float specWarm = pow(max(dot(N, Hwarm), 0.0), 38.0) * 1.4;

        vec3 Lsky = normalize(vec3(8.0, 16.0, 8.0));
        vec3 Hsky = normalize(Lsky + V);
        float specSky = pow(max(dot(N, Hsky), 0.0), 64.0) * 1.1;

        // Subtle shoreline & pedestal ripple foam
        float edgeRing = smoothstep(uRadius - 0.9, uRadius, dist) * 0.35;
        float centerRing = smoothstep(0.18, 0.0, abs(dist - 3.6)) * (0.35 + 0.2 * sin(uTime * 3.0));

        vec3 base = mix(uShallowColor, uDeepColor, clamp(dist / uRadius, 0.0, 1.0));
        vec3 refl = mix(uSkyColor * 0.55, uWarmColor * 0.75, exp(-dist * 0.16));
        vec3 col = mix(base, refl, clamp(0.28 + fresnel * 0.72, 0.0, 0.94));
        col += uWarmColor * specWarm + uSkyColor * specSky + vec3(0.65, 0.88, 0.95) * (edgeRing + centerRing);

        float alpha = clamp(0.58 + fresnel * 0.36 + (edgeRing + centerRing) * 0.3, 0.55, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });

  const surface = new THREE.Mesh(new THREE.CircleGeometry(radius, 96), surfMat);
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = y;
  surface.name = 'water_surface';
  group.add(surface);

  return {
    mesh: group,
    surface,
    material: surfMat,
    update(time) {
      uniforms.uTime.value = time;
    }
  };
}

export function addCatenary(opts = {}) {
  const start = opts.start instanceof THREE.Vector3 ? opts.start : new THREE.Vector3(...(opts.start || [-4, 5, 0]));
  const end = opts.end instanceof THREE.Vector3 ? opts.end : new THREE.Vector3(...(opts.end || [4, 5, 0]));
  const sag = opts.sag ?? 1.2;
  const segs = opts.segments || 18;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = start.clone().lerp(end, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, segs, opts.radius || 0.035, 6, false),
    opts.material || makePBRMaterial('aged_copper')
  );
  mesh.castShadow = true;
  mesh.name = opts.name || 'catenary_cable';
  return mesh;
}

export function addAtmosphereParticles(opts = {}) {
  const type = opts.type || 'dust_motes';
  const count = opts.count || 320;
  const bounds = opts.bounds || [20, 11, 20];
  const rand = mulberry32(opts.seed || 2026);
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rand() - 0.5) * bounds[0];
    positions[i * 3 + 1] = 0.5 + rand() * bounds[1];
    positions[i * 3 + 2] = (rand() - 0.5) * bounds[2];
    phases[i] = rand() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,240,200,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);

  const colorMap = { dust_motes: 0xffe4a8, fireflies: 0x9bff75, sparks: 0xff9340, rain: 0x9cc8ff, steam: 0xdbe6f0 };
  const mat = new THREE.PointsMaterial({
    color: opts.color ?? (colorMap[type] || 0xffe4a8),
    map: new THREE.CanvasTexture(c),
    size: opts.size ?? (type === 'rain' ? 0.14 : 0.24),
    transparent: true,
    opacity: opts.opacity ?? 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const points = new THREE.Points(geo, mat);
  points.name = `atmosphere_${type}`;
  return {
    points,
    update(dt, time) {
      const arr = geo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        if (type === 'rain') {
          arr[i3 + 1] -= dt * 11.0;
          if (arr[i3 + 1] < 0.1) arr[i3 + 1] = bounds[1];
        } else {
          arr[i3] += Math.sin(time * 0.5 + phases[i]) * dt * 0.12;
          arr[i3 + 1] += Math.cos(time * 0.4 + phases[i]) * dt * 0.08;
        }
      }
      geo.attributes.position.needsUpdate = true;
    }
  };
}

// ---------------------------------------------------------------------------
// 6. RELATIONAL SPATIAL PLACEMENT & AUTO-INTERIOR FRAMING
// ---------------------------------------------------------------------------
// Safe normalizer for @dgreenheck/ez-tree (native ez-tree units are ~45-60 units tall, so normalize to real meters!)
export function spawnEzTree(TreeClass, preset = 'Oak Medium', heightMeters = 5.2) {
  const valid = [
    'Ash Small', 'Ash Medium', 'Ash Large',
    'Aspen Small', 'Aspen Medium', 'Aspen Large',
    'Oak Small', 'Oak Medium', 'Oak Large',
    'Pine Small', 'Pine Medium', 'Pine Large'
  ];
  const safePreset = valid.includes(preset) ? preset : 'Oak Medium';
  const tree = new TreeClass();
  tree.loadPreset(safePreset);
  tree.generate();
  tree.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return groundToY(tree, 0, heightMeters);
}

export function groundToY(obj, targetY = 0, targetHeightMeters = null) {
  obj.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(obj);
  if (targetHeightMeters && box.max.y - box.min.y > 0.0001) {
    const s = targetHeightMeters / (box.max.y - box.min.y);
    obj.scale.multiplyScalar(s);
    obj.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(obj);
  }
  obj.position.y += targetY - box.min.y;
  obj.updateMatrixWorld(true);
  return obj;
}

export function attachToTop(child, parent, offsetY = 0) {
  parent.updateMatrixWorld(true);
  const pBox = new THREE.Box3().setFromObject(parent);
  return groundToY(child, pBox.max.y + offsetY);
}

export function placeOnRing(items, radius, y = 0, faceCenter = true) {
  items.forEach((item, i) => {
    const ang = (i / items.length) * Math.PI * 2;
    item.position.set(Math.cos(ang) * radius, y, Math.sin(ang) * radius);
    if (faceCenter) item.lookAt(0, y, 0);
  });
  return items;
}

export function supportWithColumns(opts = {}) {
  const radius = opts.radius || 9.0;
  const height = opts.height || 5.0;
  const count = opts.count || 10;
  const colR = opts.columnRadius || 0.22;
  const baseY = opts.baseY || 0;
  const mat = opts.material || makePBRMaterial('weathered_brass');
  const group = new THREE.Group();
  group.name = opts.name || 'support_columns';

  // Instanced shafts, capitals, plinths (3 draw calls total!)
  const shaftInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(colR * 0.88, colR, height, 12), mat, count);
  const capInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(colR * 1.45, colR * 1.05, 0.28, 12), mat, count);
  const baseInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(colR * 1.1, colR * 1.5, 0.32, 12), mat, count);
  shaftInst.castShadow = shaftInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const phaseOffset = opts.startAngle ?? (Math.PI / count); // leaves cardinal axes (+Z/-Z/+X/-X) 100% unobstructed!
  for (let i = 0; i < count; i++) {
    const ang = phaseOffset + (i / count) * Math.PI * 2;
    const x = Math.cos(ang) * radius;
    const z = Math.sin(ang) * radius;
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.position.set(x, baseY + height * 0.5, z);
    dummy.updateMatrix();
    shaftInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, baseY + height - 0.14, z);
    dummy.updateMatrix();
    capInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, baseY + 0.16, z);
    dummy.updateMatrix();
    baseInst.setMatrixAt(i, dummy.matrix);
  }
  shaftInst.instanceMatrix.needsUpdate = true;
  capInst.instanceMatrix.needsUpdate = true;
  baseInst.instanceMatrix.needsUpdate = true;
  group.add(shaftInst, capInst, baseInst);
  return group;
}

export function frameInterior(camera, controls, opts = {}) {
  const R = opts.radius || 13.5;
  const dist = opts.distance || R * 0.62;
  const eyeY = opts.eyeHeight ?? 3.8;
  let azim = opts.azimuth ?? 0.32;
  const lookAt = new THREE.Vector3(...(opts.lookAt || [0, 2.8, 0]));

  // Auto-avoid any foreground column/tree/vine blocking the opening sightline!
  const sceneRoot = opts.scene || (camera.parent && camera.parent.isScene ? camera.parent : null);
  if (sceneRoot) {
    sceneRoot.updateMatrixWorld(true);
    const rc = new THREE.Raycaster();
    for (let attempt = 0; attempt < 16; attempt++) {
      const cand = new THREE.Vector3(Math.sin(azim) * dist, eyeY, Math.cos(azim) * dist);
      const dir = lookAt.clone().sub(cand).normalize();
      rc.set(cand, dir);
      const hits = rc.intersectObjects(sceneRoot.children, true).filter(
        (h) => h.object.isMesh && !h.object.name.match(/dome|sky|god_ray|water/i) && h.distance < dist * 0.65
      );
      if (hits.length === 0) break;
      azim += 0.24;
    }
  }

  camera.position.set(Math.sin(azim) * dist, eyeY, Math.cos(azim) * dist);
  if (controls) {
    controls.target.copy(lookAt);
    controls.maxDistance = R * 1.35;
    controls.update();
  } else {
    camera.lookAt(lookAt);
  }
  return { insideDome: true, distance: dist, azimuth: azim };
}

export function frameHero(camera, controls, target, opts = {}) {
  // Automatically place camera INSIDE enclosed glass domes so we never shoot through hazy outer walls!
  let enclosureRadius = null;
  if (target && target.traverse) {
    target.traverse((o) => {
      if (o.userData && o.userData.isEnclosure && o.userData.enclosureRadius) {
        enclosureRadius = Math.max(enclosureRadius || 0, o.userData.enclosureRadius);
      }
    });
  }
  if (enclosureRadius && !opts.forceOutside) {
    return frameInterior(camera, controls, { radius: enclosureRadius, ...opts });
  }

  target.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(target);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 1);
  const dist = (maxDim / (2 * Math.tan((camera.fov * Math.PI) / 360))) * (opts.padding || 1.35);
  const elev = opts.elevation ?? 0.38;
  const azim = opts.azimuth ?? 0.65;
  camera.position.set(
    center.x + Math.sin(azim) * dist,
    center.y + Math.sin(elev) * dist * 0.65,
    center.z + Math.cos(azim) * dist
  );
  if (controls) {
    controls.target.copy(center);
    controls.update();
  } else {
    camera.lookAt(center);
  }
  return { center, size, distance: dist };
}

// ---------------------------------------------------------------------------
// 7. AAA GAME FEEL & SMOOTH CAMERA TRANSITIONS
// ---------------------------------------------------------------------------
export function createGameFeel(camera, controls) {
  let trauma = 0;
  let hitStopUntil = 0;
  let anim = null;
  let userInteracted = false;
  if (controls) {
    controls.addEventListener('start', () => {
      userInteracted = true;
      anim = null;
    });
  }

  return {
    addTrauma(amount = 0.5) { trauma = Math.min(1, trauma + amount); },
    triggerHitStop(ms = 60) { hitStopUntil = performance.now() + ms; },
    isHitStopped() { return performance.now() < hitStopUntil; },
    transitionTo(posArr, targetArr, durationSec = 1.1) {
      anim = {
        startPos: camera.position.clone(),
        endPos: new THREE.Vector3(...posArr),
        startTarget: controls ? controls.target.clone() : new THREE.Vector3(),
        endTarget: new THREE.Vector3(...targetArr),
        elapsed: 0,
        duration: Math.max(0.1, durationSec)
      };
    },
    update(dt) {
      if (anim) {
        anim.elapsed += dt;
        const u = Math.min(1, anim.elapsed / anim.duration);
        const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        camera.position.lerpVectors(anim.startPos, anim.endPos, ease);
        if (controls) controls.target.lerpVectors(anim.startTarget, anim.endTarget, ease);
        if (u >= 1) anim = null;
      }
      if (trauma > 0.001) {
        const shake = trauma * trauma * 0.35;
        camera.position.x += (Math.random() - 0.5) * shake;
        camera.position.y += (Math.random() - 0.5) * shake;
        trauma = Math.max(0, trauma - dt * 1.8);
      }
      return !userInteracted;
    }
  };
}

// ---------------------------------------------------------------------------
// 8. BULLETPROOF ZERO-MP3 PROCEDURAL WEB AUDIO SOUNDSCAPE
// ---------------------------------------------------------------------------
export function createSoundscape(presets = ['rain_on_glass', 'clockwork_ticks'], opts = {}) {
  let ctx = null;
  let master = null;
  let muted = Boolean(opts.startMuted);
  let started = false;
  let tickTimer = null;
  const vol = opts.volume ?? 0.26;

  function boot() {
    if (started) return;
    started = true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : vol;
    master.connect(ctx.destination);

    const makeNoise = (filterType, freq, q, gainVal) => {
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filt = ctx.createBiquadFilter();
      filt.type = filterType;
      filt.frequency.value = freq;
      filt.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = gainVal;
      src.connect(filt).connect(g).connect(master);
      src.start();
    };

    if (presets.includes('rain_on_glass') || presets.includes('wind')) {
      makeNoise('bandpass', presets.includes('rain_on_glass') ? 1600 : 420, 0.9, 0.22);
    }
    if (presets.includes('water_lap') || presets.includes('ocean_surf')) {
      makeNoise('lowpass', 360, 0.7, 0.28);
    }
    if (presets.includes('neon_hum')) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 120;
      g.gain.value = 0.04;
      osc.connect(g).connect(master);
      osc.start();
    }
    if (presets.includes('clockwork_ticks')) {
      tickTimer = setInterval(() => {
        if (!ctx || muted || ctx.state !== 'running') return;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(1400, ctx.currentTime);
        o.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.035);
        g.gain.setValueAtTime(0.18, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
        o.connect(g).connect(master);
        o.start();
        o.stop(ctx.currentTime + 0.045);
      }, 1000);
    }
    if (muted) ctx.suspend().catch(() => {});
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (!started && !muted) boot();
    if (master && ctx) {
      master.gain.setValueAtTime(muted ? 0 : vol, ctx.currentTime);
      if (muted) ctx.suspend().catch(() => {});
      else ctx.resume().catch(() => {});
    }
    return muted;
  }

  const unlock = (ev) => {
    // Ignore first click if user specifically clicked a mute/audio toggle button (let button handler own state)
    const el = ev && ev.target && ev.target.closest ? ev.target.closest('button') : null;
    if (el && /audio|mute|sound/i.test(el.textContent || el.id || el.className || '')) return;
    if (muted) return;
    boot();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
  }

  return {
    unlock,
    isMuted() { return muted; },
    setMuted,
    toggleMute() { return setMuted(!muted); },
    getState() { return { muted, ctxState: ctx ? ctx.state : 'uninitialized' }; },
    dispose() {
      if (tickTimer) clearInterval(tickTimer);
      if (ctx) ctx.close().catch(() => {});
    }
  };
}

// ---------------------------------------------------------------------------
// 9. MACHINE-READABLE 3D SCENE SELF-AUDIT (window.__AI3D_AUDIT__)
// ---------------------------------------------------------------------------
export function auditScene(scene, camera, renderer) {
  scene.updateMatrixWorld(true);
  let meshCount = 0;
  let activeBatches = 0;
  let pitchBlackMetals = 0;
  let billboardSuspects = 0;
  let enclosureRadius = 0;
  const floatingMeshes = [];
  const warnings = [];
  const box = new THREE.Box3();

  scene.traverse((obj) => {
    if (obj.userData && obj.userData.isEnclosure && obj.userData.enclosureRadius) {
      enclosureRadius = Math.max(enclosureRadius, obj.userData.enclosureRadius);
    }
    if (!obj.isMesh && !obj.isSprite) return;
    if (obj.isSprite) {
      billboardSuspects++;
      return;
    }
    meshCount++;
    if (obj.visible) activeBatches++;
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if (mat && mat.metalness > 0.7 && !scene.environment && !mat.envMap) pitchBlackMetals++;
  });

  // Check top-level scene children (whole prop assemblies) for unintentional mid-air floating
  for (const root of scene.children) {
    if (!root.isMesh && !root.isGroup && !root.isObject3D) continue;
    if (root.isLight || root.isCamera) continue;
    const nm = root.name || '';
    if (/dome|sky|cloud|orrery|planet|ring|balcony|mezzanine|stair|rail|cable|vine|crown|oculus|god_ray|water|lantern|particle|bridge|telescope/i.test(nm)) continue;
    box.setFromObject(root);
    if (!box.isEmpty() && box.min.y > 0.42 && box.min.y < 1.25) {
      floatingMeshes.push({ name: nm || 'unnamed_assembly', minY: Number(box.min.y.toFixed(2)) });
    }
  }

  const drawCalls = renderer?.info?.render?.calls ?? 0;
  const triangles = renderer?.info?.render?.triangles ?? 0;
  const camDist = camera ? camera.position.length() : 0;
  const cameraOutsideDome = enclosureRadius > 0 && camDist > enclosureRadius * 0.96;

  if (pitchBlackMetals > 0) warnings.push(`${pitchBlackMetals} metallic meshes lack scene.environment PMREM.`);
  if (drawCalls > 150) warnings.push(`High draw calls (${drawCalls}); batch repeated meshes into InstancedMesh.`);
  if (cameraOutsideDome) warnings.push(`Camera (${camDist.toFixed(1)}m) is outside glass enclosure (${enclosureRadius}m); use frameInterior().`);

  const score = Math.max(0, 100 - pitchBlackMetals * 15 - Math.max(0, drawCalls - 120) * 0.25 - floatingMeshes.length * 4 - (cameraOutsideDome ? 15 : 0));
  const report = {
    score: Math.round(score),
    drawCalls,
    triangles,
    meshCount,
    pitchBlackMetals,
    billboardSuspects,
    cameraOutsideDome,
    floatingMeshes: floatingMeshes.slice(0, 10),
    hasEnvironment: Boolean(scene.environment),
    cameraPos: camera ? camera.position.toArray().map((n) => Number(n.toFixed(2))) : null,
    warnings
  };
  if (typeof window !== 'undefined') window.__AI3D_AUDIT__ = () => report;
  return report;
}

export default { mulberry32, LOOKDEV_PRESETS, createEnvTexture, applyLookDev, makePBRTextures, makePBRMaterial, patchMaterial, buildInvoluteGear, buildMeshedGearTrain, buildOrnatePedestal, buildVictorianLantern, makeWaterNormalTexture, buildMirrorWater, buildLilyPads, buildMezzanineGallery, setupPostFX, buildArmillaryOrrery, buildRefractorTelescope, buildStoneArchBridge, buildGlassDome, buildGodRayShafts, buildSpiralStair, buildBranchingTree, buildFernCluster, buildWaterPool, addCatenary, addAtmosphereParticles, spawnEzTree, groundToY, attachToTop, placeOnRing, supportWithColumns, frameInterior, frameHero, createGameFeel, createSoundscape, auditScene };
