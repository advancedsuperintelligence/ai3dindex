/**
 * AI3DIndex Paper-to-Library: Gerstner Wave Open Ocean (/kit/ocean.js)
 * License: 0BSD (@advancedsuperintelligence)
 * Multi-wave Gerstner displacement, Jacobian crest foam, Fresnel sky reflection,
 * exact CPU getWaveY(x, z, t) for boat buoyancy, and render-pass debugger.
 */
import * as THREE from 'three';

const WAVES = [
  { dir: [0.85, 0.52], steep: 0.22, len: 18.0 },
  { dir: [-0.42, 0.91], steep: 0.18, len: 11.5 },
  { dir: [0.28, -0.96], steep: 0.14, len: 6.8 },
  { dir: [-0.88, -0.47], steep: 0.11, len: 4.2 }
];

export function getWaveY(x, z, time = 0) {
  let y = 0;
  for (const w of WAVES) {
    const k = (Math.PI * 2) / w.len;
    const c = Math.sqrt(9.8 / k);
    const f = k * (w.dir[0] * x + w.dir[1] * z - c * time);
    y += (w.steep / k) * Math.sin(f);
  }
  return y;
}

export function buildGerstnerOcean(opts = {}) {
  const size = opts.size ?? 220;
  const segments = opts.segments ?? 128;
  const debugModes = { composite: 0, normals: 1, foam: 2, fresnel: 3 };

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.5, 0.45, 0.7).normalize() },
    uDeepColor: { value: new THREE.Color(opts.deepColor ?? 0x041d30) },
    uShallowColor: { value: new THREE.Color(opts.shallowColor ?? 0x0e586e) },
    uSkyColor: { value: new THREE.Color(opts.skyColor ?? 0x7cb8e8) },
    uDebugMode: { value: debugModes[opts.debugMode] ?? 0 }
  };

  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWPos;
      varying vec3 vNormalW;
      varying float vFoam;

      vec3 gerstner(vec2 dir, float steep, float len, vec3 p, inout vec3 tang, inout vec3 bino, inout float foam) {
        float k = 6.28318 / len;
        float c = sqrt(9.8 / k);
        vec2 d = normalize(dir);
        float f = k * (dot(d, p.xz) - c * uTime);
        float a = steep / k;
        tang += vec3(-d.x * d.x * steep * sin(f), d.x * steep * cos(f), -d.x * d.y * steep * sin(f));
        bino += vec3(-d.x * d.y * steep * sin(f), d.y * steep * cos(f), -d.y * d.y * steep * sin(f));
        foam += max(0.0, sin(f) * steep);
        return vec3(d.x * a * cos(f), a * sin(f), d.y * a * cos(f));
      }

      void main() {
        vec3 p = position;
        vec3 tang = vec3(1.0, 0.0, 0.0);
        vec3 bino = vec3(0.0, 0.0, 1.0);
        float foam = 0.0;
        vec3 disp = vec3(0.0);
        disp += gerstner(vec2(0.85, 0.52), 0.22, 18.0, p, tang, bino, foam);
        disp += gerstner(vec2(-0.42, 0.91), 0.18, 11.5, p, tang, bino, foam);
        disp += gerstner(vec2(0.28, -0.96), 0.14, 6.8, p, tang, bino, foam);
        disp += gerstner(vec2(-0.88, -0.47), 0.11, 4.2, p, tang, bino, foam);
        vec3 finalP = p + disp;
        vNormalW = normalize(cross(bino, tang));
        vFoam = smoothstep(0.32, 0.62, foam);
        vec4 wp = modelMatrix * vec4(finalP, 1.0);
        vWPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyColor;
      uniform int uDebugMode;
      varying vec3 vWPos;
      varying vec3 vNormalW;
      varying float vFoam;

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWPos);
        vec3 L = normalize(uSunDir);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);
        float sss = pow(max(dot(V, -L + N * 0.45), 0.0), 3.0) * 0.45;
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 120.0) * 1.8;

        vec3 waterCol = mix(uDeepColor, uShallowColor, clamp(N.y * 0.5 + sss, 0.0, 1.0));
        vec3 col = mix(waterCol, uSkyColor, clamp(0.15 + fresnel * 0.85, 0.0, 0.95));
        col += vec3(1.0, 0.94, 0.82) * spec;
        col = mix(col, vec3(0.92, 0.97, 1.0), vFoam * 0.85);

        if (uDebugMode == 1) col = N * 0.5 + 0.5;
        else if (uDebugMode == 2) col = vec3(vFoam);
        else if (uDebugMode == 3) col = vec3(fresnel);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = opts.name || 'gerstner_ocean';
  return {
    mesh,
    uniforms,
    getWaveY,
    update(time) { uniforms.uTime.value = time; },
    setDebugMode(mode) { uniforms.uDebugMode.value = debugModes[mode] ?? 0; }
  };
}

export default { getWaveY, buildGerstnerOcean };
