/**
 * Small-Craft 4-Point Kinematic Wave Buoyancy (Dependency-Free ES Module, 0BSD)
 *
 * Coordinate & Unit Contract (Three.js Compatible):
 * - Units: meters (m), radians (rad), seconds (s).
 * - World & Local Axes: +Y up, local forward (bow) = -Z, local aft (stern) = +Z,
 *   local starboard (right) = +X, local port (left) = -X.
 * - Euler Order: 'YXZ' -> R = R_y(yaw) * R_x(pitch) * R_z(roll), heading `yaw` about +Y.
 *   - Under R_x(pitch), local bow (0, 0, -L) maps to y = +L * sin(pitch):
 *     water rising toward bow => pitch > 0.
 *   - Under R_z(roll), local starboard (+B, 0, 0) maps to y = +B * sin(roll):
 *     water rising toward starboard => roll > 0.
 * - Zero import-time side effects: call `selfTest()` explicitly to verify invariants.
 *
 * Physical Limitations:
 * 1. Kinematic surface-follower, not coupled rigid-body hydrostatics: does not integrate
 *    submerged volume (Archimedes force/torque), inertia tensors, slamming, or airborne free-fall.
 * 2. Assumes dominant wavelength >= ~2x hull length (4 corner samples alias short chop).
 * 3. Evaluates vertical heightfield y = h(x, z, t) without horizontal Gerstner trochoid drift
 *    or overturning/breaking crests.
 */

export const DEFAULT_WAVE_LOBES = Object.freeze([
  Object.freeze({ dx: 0.82, dz: 0.57, amp: 0.45, wavelength: 28.0, speed: 1.35, phase: 0.0 }),
  Object.freeze({ dx: -0.45, dz: 0.89, amp: 0.28, wavelength: 17.0, speed: 1.75, phase: 1.1 }),
  Object.freeze({ dx: 0.28, dz: -0.96, amp: 0.16, wavelength: 10.5, speed: 2.20, phase: 2.4 }),
  Object.freeze({ dx: -0.91, dz: -0.41, amp: 0.09, wavelength: 6.5, speed: 2.85, phase: 0.7 })
]);

export const DEFAULT_HULL_OPTIONS = Object.freeze({
  length: 8.0,         // m (fore-aft sample span between bow and stern pontoons)
  beam: 3.0,           // m (port-starboard sample span)
  draftOffset: -0.18,  // m (vertical hull origin offset relative to mean waterline)
  heaveResponse: 7.5,  // 1/s exponential smoothing rate for vertical heave
  tiltResponse: 8.5,   // 1/s exponential smoothing rate for pitch and roll
  maxTiltRad: 0.65     // rad (~37.2 deg) safety clamp on pitch/roll targets
});

const TWO_PI = Math.PI * 2;

/**
 * Shared deterministic wave height function h(x, z, time) in meters (+Y up).
 * Used identically by visible water mesh vertex updates and 4-point hull sampling.
 */
export function createWaveHeightField({
  lobes = DEFAULT_WAVE_LOBES,
  waveScale = 1.0
} = {}) {
  const normLobes = lobes.map((w) => {
    const len = Math.hypot(w.dx, w.dz) || 1;
    const k = TWO_PI / Math.max(0.25, w.wavelength);
    return {
      dx: w.dx / len,
      dz: w.dz / len,
      amp: w.amp,
      k,
      speed: w.speed,
      phase: w.phase || 0
    };
  });

  let scale = waveScale;

  function getWaveY(x, z, time = 0) {
    if (scale === 0) return 0;
    let y = 0;
    for (let i = 0; i < normLobes.length; i++) {
      const w = normLobes[i];
      y += Math.sin((x * w.dx + z * w.dz) * w.k + time * w.speed + w.phase) * w.amp;
    }
    return y * scale;
  }

  function getWaveNormal(x, z, time = 0, out = { x: 0, y: 1, z: 0 }) {
    let dhdx = 0;
    let dhdz = 0;
    if (scale !== 0) {
      for (let i = 0; i < normLobes.length; i++) {
        const w = normLobes[i];
        const d = Math.cos((x * w.dx + z * w.dz) * w.k + time * w.speed + w.phase) * w.amp * w.k * scale;
        dhdx += d * w.dx;
        dhdz += d * w.dz;
      }
    }
    const inv = 1 / Math.hypot(dhdx, 1, dhdz);
    out.x = (-dhdx * inv) || 0;
    out.y = inv;
    out.z = (-dhdz * inv) || 0;
    return out;
  }

  /**
   * Displaces any Three.js BufferGeometry rotated into the XZ plane (position.array stride 3)
   * using the exact same getWaveY() function sampled by the hull pontoons.
   */
  function updateWaterGeometry(geometry, time = 0, recomputeNormals = true) {
    const pos = geometry?.attributes?.position;
    if (!pos) throw new Error("updateWaterGeometry requires geometry.attributes.position.");
    const arr = pos.array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] = getWaveY(arr[i], arr[i + 2], time);
    }
    pos.needsUpdate = true;
    if (recomputeNormals && typeof geometry.computeVertexNormals === "function") {
      geometry.computeVertexNormals();
    }
    return geometry;
  }

  return {
    getWaveY,
    getWaveNormal,
    updateWaterGeometry,
    setWaveScale(nextScale) {
      scale = Number(nextScale);
    },
    getWaveScale() {
      return scale;
    }
  };
}

/**
 * Maps a hull-local point (lx, ly, lz) into world coordinates under Three.js 'YXZ' Euler angles.
 */
export function hullLocalToWorld(lx, ly, lz, pose) {
  const { x = 0, y = 0, z = 0, yaw = 0, pitch = 0, roll = 0 } = pose;
  // 1. R_z(roll)
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const x1 = lx * cr - ly * sr;
  const y1 = lx * sr + ly * cr;
  const z1 = lz;
  // 2. R_x(pitch)
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const x2 = x1;
  const y2 = y1 * cp - z1 * sp;
  const z2 = y1 * sp + z1 * cp;
  // 3. R_y(yaw)
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  return {
    x: x + x2 * cy + z2 * sy,
    y: y + y2,
    z: z - x2 * sy + z2 * cy
  };
}

/**
 * Creates a stateful 4-pontoon small-craft wave buoyancy solver.
 * @param {(x: number, z: number, time: number) => number} getWaveY - Shared wave height function.
 * @param {Partial<typeof DEFAULT_HULL_OPTIONS>} options - Metric hull dimensions & damping rates.
 */
export function createSmallCraftBuoyancy(getWaveY, options = {}) {
  if (typeof getWaveY !== "function") {
    throw new TypeError("createSmallCraftBuoyancy requires a getWaveY(x, z, time) function.");
  }
  const cfg = { ...DEFAULT_HULL_OPTIONS, ...options };
  if (!(cfg.length > 0) || !(cfg.beam > 0)) {
    throw new RangeError("Hull length and beam must be positive meter values.");
  }

  const halfL = cfg.length * 0.5;
  const halfB = cfg.beam * 0.5;
  let initialized = false;

  const state = {
    x: 0,
    y: cfg.draftOffset,
    z: 0,
    yaw: 0,
    pitch: 0,
    roll: 0,
    samples: { bowPort: 0, bowStarboard: 0, sternPort: 0, sternStarboard: 0 }
  };

  function computeTargets(x, z, yaw, time) {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);

    // Local forward (bow) = (0, -halfL); local starboard = (+halfB, 0)
    // World XZ via R_y(yaw): wx = x + lx*cos(yaw) + lz*sin(yaw), wz = z - lx*sin(yaw) + lz*cos(yaw)
    const bowCenterX = x - halfL * sy;
    const bowCenterZ = z - halfL * cy;
    const sternCenterX = x + halfL * sy;
    const sternCenterZ = z + halfL * cy;

    const stbdOffsetX = halfB * cy;
    const stbdOffsetZ = -halfB * sy;

    const bowPort = getWaveY(bowCenterX - stbdOffsetX, bowCenterZ - stbdOffsetZ, time);
    const bowStarboard = getWaveY(bowCenterX + stbdOffsetX, bowCenterZ + stbdOffsetZ, time);
    const sternPort = getWaveY(sternCenterX - stbdOffsetX, sternCenterZ - stbdOffsetZ, time);
    const sternStarboard = getWaveY(sternCenterX + stbdOffsetX, sternCenterZ + stbdOffsetZ, time);

    const bowMean = (bowPort + bowStarboard) * 0.5;
    const sternMean = (sternPort + sternStarboard) * 0.5;
    const portMean = (bowPort + sternPort) * 0.5;
    const starboardMean = (bowStarboard + sternStarboard) * 0.5;

    const targetY = (bowMean + sternMean) * 0.5 + cfg.draftOffset;
    const rawPitch = Math.atan2(bowMean - sternMean, cfg.length);
    const rawRoll = Math.atan2(starboardMean - portMean, cfg.beam);
    const clamp = (v) => Math.max(-cfg.maxTiltRad, Math.min(cfg.maxTiltRad, v));

    return {
      targetY,
      targetPitch: clamp(rawPitch),
      targetRoll: clamp(rawRoll),
      samples: { bowPort, bowStarboard, sternPort, sternStarboard }
    };
  }

  /**
   * Advances hull heave, pitch, and roll with frame-rate-independent exponential damping.
   * Pass dt <= 0 (or snap = true) on spawn to lock immediately onto the wave surface.
   */
  function update({ x = state.x, z = state.z, yaw = state.yaw, dt = 1 / 60, time = 0, snap = false } = {}) {
    state.x = x;
    state.z = z;
    state.yaw = yaw;

    const { targetY, targetPitch, targetRoll, samples } = computeTargets(x, z, yaw, time);
    state.samples = samples;

    if (!initialized || snap || !(dt > 0)) {
      state.y = targetY;
      state.pitch = targetPitch;
      state.roll = targetRoll;
      initialized = true;
      return { ...state };
    }

    // Frame-rate-independent exact first-order exponential decay: (e^(-k*dt))^N === e^(-k*N*dt)
    const alphaHeave = 1 - Math.exp(-cfg.heaveResponse * dt);
    const alphaTilt = 1 - Math.exp(-cfg.tiltResponse * dt);

    state.y += (targetY - state.y) * alphaHeave;
    state.pitch += (targetPitch - state.pitch) * alphaTilt;
    state.roll += (targetRoll - state.roll) * alphaTilt;

    return { ...state };
  }

  /**
   * Applies the solved pose directly to a Three.js Object3D root (`rotation.order = 'YXZ'`).
   */
  function applyToObject3D(object3d) {
    if (!object3d?.position || !object3d?.rotation) return object3d;
    object3d.position.set(state.x, state.y, state.z);
    object3d.rotation.order = "YXZ";
    object3d.rotation.set(state.pitch, state.yaw, state.roll);
    return object3d;
  }

  return {
    update,
    applyToObject3D,
    getState: () => ({ ...state })
  };
}

/**
 * Pure math verification suite (zero DOM/WebGL/Three dependencies).
 */
export function selfTest() {
  const near = (a, b, tol = 1e-9, label = "") => {
    if (!(Math.abs(a - b) <= tol)) {
      throw new Error(`Assertion failed (${label}): expected ${a} ~= ${b} (+-${tol})`);
    }
  };
  const assertTrue = (cond, label) => {
    if (!cond) throw new Error(`Assertion failed: ${label}`);
  };

  // 1. Flat water: heave equals draftOffset, pitch === 0, roll === 0
  {
    const hull = createSmallCraftBuoyancy(() => 1.25, { length: 8, beam: 3, draftOffset: -0.2 });
    const pose = hull.update({ x: 4, z: -9, yaw: 0.7, time: 3.0, snap: true });
    near(pose.y, 1.05, 1e-12, "flat_water_heave");
    near(pose.pitch, 0, 1e-12, "flat_water_pitch");
    near(pose.roll, 0, 1e-12, "flat_water_roll");
  }

  // 2. Water rising toward bow (-Z at yaw = 0): pitch > 0 and world bow Y > world stern Y
  {
    const slope = 0.15; // h increases by +0.15m per meter toward -Z
    const hull = createSmallCraftBuoyancy((_x, z) => -slope * z, { length: 8, beam: 3, draftOffset: 0 });
    const pose = hull.update({ x: 0, z: 0, yaw: 0, snap: true });
    assertTrue(pose.pitch > 0, "rising_toward_bow_positive_pitch");
    near(pose.pitch, Math.atan(slope), 1e-12, "rising_toward_bow_exact_atan");
    near(pose.roll, 0, 1e-12, "rising_toward_bow_zero_roll");
    const bowWorld = hullLocalToWorld(0, 0, -4, pose);
    const sternWorld = hullLocalToWorld(0, 0, 4, pose);
    assertTrue(bowWorld.y > sternWorld.y, "rising_toward_bow_3d_bow_above_stern");
  }

  // 3. Water rising toward starboard (+X at yaw = 0): roll > 0 and world starboard Y > world port Y
  {
    const slope = 0.2; // h increases by +0.2m per meter toward +X
    const hull = createSmallCraftBuoyancy((x, _z) => slope * x, { length: 8, beam: 3, draftOffset: 0 });
    const pose = hull.update({ x: 0, z: 0, yaw: 0, snap: true });
    assertTrue(pose.roll > 0, "rising_toward_starboard_positive_roll");
    near(pose.roll, Math.atan(slope), 1e-12, "rising_toward_starboard_exact_atan");
    near(pose.pitch, 0, 1e-12, "rising_toward_starboard_zero_pitch");
    const stbdWorld = hullLocalToWorld(1.5, 0, 0, pose);
    const portWorld = hullLocalToWorld(-1.5, 0, 0, pose);
    assertTrue(stbdWorld.y > portWorld.y, "rising_toward_starboard_3d_stbd_above_port");
  }

  // 4. Yaw +90 deg (+PI/2 about +Y): local bow (-Z) now points -X, local starboard (+X) now points -Z
  {
    // Same +X water ramp (higher at +X = aft, lower at -X = bow): rotated craft must pitch DOWN (pitch < 0, roll = 0)
    const slope = 0.18;
    const hull = createSmallCraftBuoyancy((x, _z) => slope * x, { length: 8, beam: 3, draftOffset: 0 });
    const pose = hull.update({ x: 0, z: 0, yaw: Math.PI / 2, snap: true });
    near(pose.pitch, -Math.atan(slope), 1e-12, "yaw_90_east_ramp_becomes_negative_pitch");
    near(pose.roll, 0, 1e-12, "yaw_90_east_ramp_zero_roll");

    // Water rising toward -Z (now starboard!): rotated craft must roll positive (roll > 0, pitch = 0)
    const hullStbd = createSmallCraftBuoyancy((_x, z) => -slope * z, { length: 8, beam: 3, draftOffset: 0 });
    const poseStbd = hullStbd.update({ x: 0, z: 0, yaw: Math.PI / 2, snap: true });
    near(poseStbd.roll, Math.atan(slope), 1e-12, "yaw_90_north_ramp_becomes_positive_roll");
    near(poseStbd.pitch, 0, 1e-12, "yaw_90_north_ramp_zero_pitch");
  }

  // 5. Time-step subdivision invariance (stationary target exactness + live moving swell convergence)
  {
    const stationaryWave = (x, z) => 0.4 + 0.08 * x - 0.12 * z;
    const oneStepHull = createSmallCraftBuoyancy(stationaryWave, { draftOffset: -0.15 });
    const subStepHull = createSmallCraftBuoyancy(stationaryWave, { draftOffset: -0.15 });

    // Start both from identical flat initial state at origin, then jump to (10, -6) over T = 0.6s
    oneStepHull.update({ x: 0, z: 0, yaw: 0, snap: true });
    subStepHull.update({ x: 0, z: 0, yaw: 0, snap: true });

    const pOne = oneStepHull.update({ x: 10, z: -6, yaw: 0.4, dt: 0.6, time: 0 });
    let pSub = null;
    for (let i = 0; i < 60; i++) {
      pSub = subStepHull.update({ x: 10, z: -6, yaw: 0.4, dt: 0.01, time: 0 });
    }
    near(pOne.y, pSub.y, 1e-12, "subdivision_exact_heave");
    near(pOne.pitch, pSub.pitch, 1e-12, "subdivision_exact_pitch");
    near(pOne.roll, pSub.roll, 1e-12, "subdivision_exact_roll");

    // Dynamic moving 4-lobe swell + shared water geometry vertex check (30 Hz vs 240 Hz over 2.0s)
    const field = createWaveHeightField();
    const hull30 = createSmallCraftBuoyancy(field.getWaveY);
    const hull240 = createSmallCraftBuoyancy(field.getWaveY);
    hull30.update({ x: 3, z: -5, yaw: 0.5, time: 0, snap: true });
    hull240.update({ x: 3, z: -5, yaw: 0.5, time: 0, snap: true });

    let s30 = null;
    let s240 = null;
    for (let i = 1; i <= 60; i++) s30 = hull30.update({ x: 3, z: -5, yaw: 0.5, dt: 1 / 30, time: i / 30 });
    for (let i = 1; i <= 480; i++) s240 = hull240.update({ x: 3, z: -5, yaw: 0.5, dt: 1 / 240, time: i / 240 });
    near(s30.y, s240.y, 0.015, "dynamic_swell_30hz_vs_240hz_heave");
    near(s30.pitch, s240.pitch, 0.008, "dynamic_swell_30hz_vs_240hz_pitch");
    near(s30.roll, s240.roll, 0.008, "dynamic_swell_30hz_vs_240hz_roll");

    // Shared heightfield mesh vertex parity check
    const mockGeo = {
      attributes: { position: { array: new Float32Array([-2, 0, 4, 5, 0, -3]), needsUpdate: false } }
    };
    field.updateWaterGeometry(mockGeo, 1.5, false);
    near(mockGeo.attributes.position.array[1], field.getWaveY(-2, 4, 1.5), 1e-6, "mesh_vertex_shares_wave_fn");
  }

  return { ok: true, tests_passed: 5 };
}
