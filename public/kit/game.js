/**
 * AI3DIndex v2.1 Composable 3D Game Module (/kit/game.js)
 * License: 0BSD (@advancedsuperintelligence)
 *
 * Character controller (WASD + sprint + jump + coyote time + input buffer + spring-arm),
 * Finite State Machine (Idle/Patrol/Chase/Attack/Stagger), and SpatialHashGrid.
 */
import * as THREE from 'three';

export function createCharacterController(playerObj, camera, opts = {}) {
  const speed = opts.speed ?? 6.5;
  const sprintMult = opts.sprintMult ?? 1.65;
  const jumpSpeed = opts.jumpSpeed ?? 7.8;
  const gravity = opts.gravity ?? -20.0;
  const coyoteSec = opts.coyoteSec ?? 0.14;
  const bufferSec = opts.bufferSec ?? 0.14;
  const getGroundY = opts.getGroundY || (() => 0);
  const camOffset = new THREE.Vector3(...(opts.cameraOffset || [0, 3.2, 7.5]));

  const keys = new Set();
  let vy = 0;
  let grounded = true;
  let coyoteTimer = 0;
  let jumpBuffer = 0;
  let yaw = 0;
  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();
  const move = new THREE.Vector3();
  const desiredCam = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (e) => {
      keys.add(e.code);
      if (e.code === 'Space') jumpBuffer = bufferSec;
    });
    window.addEventListener('keyup', (e) => keys.delete(e.code));
  }

  return {
    keys,
    setYaw(rad) { yaw = rad; },
    update(dt) {
      const clampedDt = Math.min(dt, 0.05);
      fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      move.set(0, 0, 0);
      if (keys.has('KeyW') || keys.has('ArrowUp')) move.add(fwd);
      if (keys.has('KeyS') || keys.has('ArrowDown')) move.sub(fwd);
      if (keys.has('KeyD') || keys.has('ArrowRight')) move.add(right);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) move.sub(right);

      const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
      if (move.lengthSq() > 0.001) {
        move.normalize().multiplyScalar(speed * (sprinting ? sprintMult : 1));
        playerObj.position.x += move.x * clampedDt;
        playerObj.position.z += move.z * clampedDt;
        playerObj.rotation.y = Math.atan2(move.x, move.z);
      }

      coyoteTimer = grounded ? coyoteSec : Math.max(0, coyoteTimer - clampedDt);
      jumpBuffer = Math.max(0, jumpBuffer - clampedDt);
      if (jumpBuffer > 0 && coyoteTimer > 0) {
        vy = jumpSpeed;
        grounded = false;
        coyoteTimer = 0;
        jumpBuffer = 0;
      }

      vy += gravity * clampedDt;
      playerObj.position.y += vy * clampedDt;
      const floorY = getGroundY(playerObj.position.x, playerObj.position.z);
      if (playerObj.position.y <= floorY) {
        playerObj.position.y = floorY;
        vy = 0;
        grounded = true;
      }

      if (camera && opts.followCamera !== false) {
        desiredCam.copy(camOffset).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(playerObj.position);
        camera.position.lerp(desiredCam, 1 - Math.exp(-8 * clampedDt));
        lookTarget.set(playerObj.position.x, playerObj.position.y + 1.5, playerObj.position.z);
        camera.lookAt(lookTarget);
      }
      return { grounded, speed: move.length(), vy };
    }
  };
}

export function createFSM(initialState = 'idle', states = {}) {
  let current = initialState;
  let elapsed = 0;
  return {
    get state() { return current; },
    get elapsed() { return elapsed; },
    transition(next, ctx) {
      if (next === current) return;
      if (states[current]?.onExit) states[current].onExit(ctx);
      current = next;
      elapsed = 0;
      if (states[current]?.onEnter) states[current].onEnter(ctx);
    },
    update(dt, ctx) {
      elapsed += dt;
      if (states[current]?.onUpdate) states[current].onUpdate(dt, ctx, this);
    }
  };
}

export class SpatialHashGrid {
  constructor(cellSize = 4) {
    this.cellSize = cellSize;
    this.cells = new Map();
  }
  _key(x, z) {
    return `${Math.floor(x / this.cellSize)},${Math.floor(z / this.cellSize)}`;
  }
  clear() { this.cells.clear(); }
  insert(obj, x, z) {
    const k = this._key(x, z);
    let bucket = this.cells.get(k);
    if (!bucket) { bucket = []; this.cells.set(k, bucket); }
    bucket.push({ obj, x, z });
  }
  queryRadius(x, z, radius) {
    const rCells = Math.ceil(radius / this.cellSize);
    const cx = Math.floor(x / this.cellSize);
    const cz = Math.floor(z / this.cellSize);
    const r2 = radius * radius;
    const out = [];
    for (let dx = -rCells; dx <= rCells; dx++) {
      for (let dz = -rCells; dz <= rCells; dz++) {
        const bucket = this.cells.get(`${cx + dx},${cz + dz}`);
        if (!bucket) continue;
        for (const item of bucket) {
          const d2 = (item.x - x) ** 2 + (item.z - z) ** 2;
          if (d2 <= r2) out.push(item.obj);
        }
      }
    }
    return out;
  }
}

export default { createCharacterController, createFSM, SpatialHashGrid };
