/**
 * AI3DIndex Paper-to-Library: Poisson-Disk Ecosystems & GPU Wind Grass (/kit/ecosystems.js)
 * License: 0BSD (@advancedsuperintelligence)
 * Bridson fast Poisson-disk sampling + 1-draw-call instanced swaying grass field.
 */
import * as THREE from 'three';

export function poissonDiskSample(opts = {}) {
  const width = opts.width ?? 60;
  const height = opts.height ?? 60;
  const minDist = opts.minDist ?? 3.5;
  const maxPoints = opts.maxPoints ?? 120;
  let s = (opts.seed ?? 1337) >>> 0;
  const rand = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const cellSize = minDist / Math.SQRT2;
  const cols = Math.ceil(width / cellSize);
  const rows = Math.ceil(height / cellSize);
  const grid = new Int32Array(cols * rows).fill(-1);
  const pts = [];
  const active = [];

  function addPt(x, z) {
    const idx = pts.length;
    pts.push({ x: x - width * 0.5, z: z - height * 0.5 });
    active.push([x, z]);
    grid[Math.floor(z / cellSize) * cols + Math.floor(x / cellSize)] = idx;
  }

  addPt(rand() * width, rand() * height);
  while (active.length > 0 && pts.length < maxPoints) {
    const pick = Math.floor(rand() * active.length);
    const [ax, az] = active[pick];
    let found = false;
    for (let k = 0; k < 24; k++) {
      const ang = rand() * Math.PI * 2;
      const rad = minDist * (1 + rand());
      const nx = ax + Math.cos(ang) * rad;
      const nz = az + Math.sin(ang) * rad;
      if (nx < 0 || nx >= width || nz < 0 || nz >= height) continue;
      const gx = Math.floor(nx / cellSize);
      const gz = Math.floor(nz / cellSize);
      let ok = true;
      for (let dz = -2; dz <= 2 && ok; dz++) {
        for (let dx = -2; dx <= 2 && ok; dx++) {
          const cx = gx + dx, cz = gz + dz;
          if (cx < 0 || cx >= cols || cz < 0 || cz >= rows) continue;
          const idx = grid[cz * cols + cx];
          if (idx !== -1) {
            const p = pts[idx];
            const px = p.x + width * 0.5, pz = p.z + height * 0.5;
            if ((px - nx) ** 2 + (pz - nz) ** 2 < minDist * minDist) ok = false;
          }
        }
      }
      if (ok) { addPt(nx, nz); found = true; break; }
    }
    if (!found) active.splice(pick, 1);
  }
  return pts;
}

export function buildWindGrassField(opts = {}) {
  const count = opts.count ?? 8000;
  const radius = opts.radius ?? 30;
  const getGroundY = opts.getGroundY || (() => 0);
  const uniforms = { uTime: { value: 0 }, uWindStrength: { value: opts.windStrength ?? 0.25 } };

  // Tapered curved grass blade geometry
  const geo = new THREE.PlaneGeometry(0.09, 0.72, 1, 3);
  geo.translate(0, 0.36, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 0.72;
    pos.setX(i, pos.getX(i) * (1.0 - y * 0.85));
    pos.setZ(i, y * y * 0.14);
  }
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: opts.color ?? 0x4b8a3b,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide
  });
  mat.customProgramCacheKey = () => 'ai3d_wind_grass';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;
    shader.vertexShader = `uniform float uTime;\nuniform float uWindStrength;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec4 ai3dInst = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float ai3dTip = clamp(position.y / 0.72, 0.0, 1.0);
      float ai3dWave = sin(ai3dInst.x * 0.25 + ai3dInst.z * 0.18 + uTime * 2.2) * uWindStrength * ai3dTip * ai3dTip;
      transformed.x += ai3dWave;`
    );
  };

  const inst = new THREE.InstancedMesh(geo, mat, count);
  inst.receiveShadow = true;
  inst.name = opts.name || 'wind_grass_field';
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(Math.random()) * radius;
    const a = Math.random() * Math.PI * 2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    dummy.position.set(x, getGroundY(x, z), z);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    dummy.scale.set(0.8 + Math.random() * 0.5, 0.65 + Math.random() * 0.85, 1);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    cTmp.setHSL(0.27 + (Math.random() - 0.5) * 0.06, 0.45, 0.26 + Math.random() * 0.16);
    inst.setColorAt(i, cTmp);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  return {
    mesh: inst,
    update(time) { uniforms.uTime.value = time; }
  };
}

export default { poissonDiskSample, buildWindGrassField };
