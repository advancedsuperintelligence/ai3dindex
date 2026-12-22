/**
 * AI3DIndex v2.1 Procedural Terrain & Biome Scatterer (/kit/world.js)
 * License: 0BSD (@advancedsuperintelligence)
 *
 * Seeded FBM heightmap terrain with triplanar slope/altitude vertex colors
 * and exact getGroundY(x, z) height snapping for characters and foliage.
 */
import * as THREE from 'three';

function hash2(x, z, seed) {
  const n = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2(x, z, seed) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi, seed), b = hash2(xi + 1, zi, seed);
  const c = hash2(xi, zi + 1, seed), d = hash2(xi + 1, zi + 1, seed);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

export function createHeightField(opts = {}) {
  const seed = opts.seed ?? 42;
  const scale = opts.scale ?? 0.025;
  const amplitude = opts.amplitude ?? 9.0;
  const octaves = opts.octaves ?? 4;
  return function getGroundY(x, z) {
    let sum = 0, amp = 1, freq = scale, norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += (noise2(x * freq, z * freq, seed + i * 31) * 2 - 1) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.05;
    }
    return (sum / norm) * amplitude;
  };
}

export function buildProceduralTerrain(opts = {}) {
  const size = opts.size ?? 160;
  const segments = opts.segments ?? 96;
  const getGroundY = opts.getGroundY || createHeightField(opts);
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cSand = new THREE.Color(opts.sandColor ?? 0x8f8265);
  const cGrass = new THREE.Color(opts.grassColor ?? 0x3b693c);
  const cRock = new THREE.Color(opts.rockColor ?? 0x565960);
  const cSnow = new THREE.Color(opts.snowColor ?? 0xdde6f0);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = getGroundY(x, z);
    pos.setY(i, y);
  }
  geo.computeVertexNormals();
  const norm = geo.attributes.normal;

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const ny = norm.getY(i);
    if (ny < 0.72) tmp.copy(cRock);
    else if (y < -1.2) tmp.copy(cSand);
    else if (y > 5.5) tmp.copy(cSnow);
    else tmp.copy(cGrass);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.04 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = opts.name || 'procedural_terrain';
  return { mesh, getGroundY };
}

export default { createHeightField, buildProceduralTerrain };
