/**
 * AI3DIndex Paper-to-Library: Volumetric Fly-Through Clouds (/kit/clouds.js)
 * License: 0BSD (@advancedsuperintelligence)
 * Clean-room Henyey-Greenstein + Beer-Powder raymarched volumetric clouds
 * with live cross-section slicer (sectionZ) and render-pass debugger.
 */
import * as THREE from 'three';

export function buildVolumetricClouds(opts = {}) {
  const size = opts.size || [48, 12, 48];
  const debugModes = { composite: 0, density: 1, erosion: 2, scattering: 3, shadows: 4 };

  const halfSize = new THREE.Vector3(size[0] * 0.5, size[1] * 0.5, size[2] * 0.5);
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.6, 0.55, 0.58).normalize() },
    uBoxHalf: { value: halfSize },
    uSectionZ: { value: opts.sectionZ ?? 1.0 }, // -1..1 cross-section slice plane
    uCoverage: { value: opts.coverage ?? 0.52 },
    uDetail: { value: opts.detail ?? 0.45 },
    uDebugMode: { value: debugModes[opts.debugMode] ?? 0 }
  };

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    uniforms,
    vertexShader: `
      varying vec3 vLocalPos;
      varying vec3 vLocalCam;
      void main() {
        vLocalPos = position;
        vLocalCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uBoxHalf;
      uniform float uSectionZ;
      uniform float uCoverage;
      uniform float uDetail;
      uniform int uDebugMode;
      varying vec3 vLocalPos;
      varying vec3 vLocalCam;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float noise(vec3 x) {
        vec3 i = floor(x), f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i+vec3(0,0,0)), hash(i+vec3(1,0,0)), f.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z
        );
      }
      float fbm(vec3 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.02; a *= 0.5; }
        return v;
      }
      float hg(float cosT, float g) {
        float g2 = g * g;
        return (1.0 - g2) / (4.0 * 3.14159 * pow(max(0.05, 1.0 + g2 - 2.0 * g * cosT), 1.5));
      }

      float sampleCloud(vec3 p, out float erosionOut) {
        if (p.z > uSectionZ * uBoxHalf.z) { erosionOut = 0.0; return 0.0; }
        vec3 q = p * vec3(1.32 / uBoxHalf.x, 0.96 / uBoxHalf.y, 1.32 / uBoxHalf.z) + vec3(uTime * 0.025, 0.0, 0.0);
        float base = fbm(q * 2.2);
        float ny = p.y / uBoxHalf.y;
        float heightGrad = smoothstep(-1.0, -0.18, ny) * smoothstep(1.0, 0.15, ny);
        float radial = smoothstep(1.0, 0.35, length(p.xz / uBoxHalf.xz));
        float eros = fbm(q * 6.4 + 4.0);
        erosionOut = eros;
        float d = base * heightGrad * radial - (1.0 - uCoverage) * 0.58 - eros * uDetail * 0.26;
        return max(0.0, d * 2.8);
      }

      void main() {
        vec3 ro = vLocalCam;
        vec3 rd = normalize(vLocalPos - vLocalCam);
        vec3 bMin = -uBoxHalf;
        vec3 bMax = uBoxHalf;
        vec3 invD = 1.0 / (rd + vec3(1e-5));
        vec3 t0 = (bMin - ro) * invD;
        vec3 t1 = (bMax - ro) * invD;
        float tNear = max(max(min(t0.x, t1.x), min(t0.y, t1.y)), min(t0.z, t1.z));
        float tFar = min(min(max(t0.x, t1.x), max(t0.y, t1.y)), max(t0.z, t1.z));
        if (tFar < max(tNear, 0.0)) discard;

        float t = max(tNear, 0.0);
        float dt = (tFar - t) / 28.0;
        float trans = 1.0;
        vec3 lightAcc = vec3(0.0);
        float densAcc = 0.0, erosAcc = 0.0, shadAcc = 0.0;
        float cosT = dot(rd, normalize(uSunDir));
        float phase = mix(hg(cosT, 0.65), hg(cosT, -0.25), 0.3);

        for (int i = 0; i < 28; i++) {
          vec3 p = ro + rd * (t + dt * 0.5);
          float er;
          float d = sampleCloud(p, er);
          if (d > 0.005) {
            float dummy;
            float dSun = sampleCloud(p + normalize(uSunDir) * 2.5, dummy);
            float beer = exp(-dSun * 1.8);
            float powder = 1.0 - exp(-d * 3.0);
            float scatter = beer * mix(0.45, 1.4, powder) * (0.65 + phase * 1.6);
            vec3 sunCol = vec3(1.0, 0.9, 0.76) * scatter;
            vec3 ambCol = vec3(0.32, 0.46, 0.66) * (0.5 + 0.5 * (p.y + 6.0) / 12.0);
            lightAcc += trans * d * (sunCol + ambCol) * dt * 0.35;
            trans *= exp(-d * dt * 0.45);
            densAcc += d * dt * 0.1;
            erosAcc += er * d * dt * 0.1;
            shadAcc += beer * d * dt * 0.1;
            if (trans < 0.03) break;
          }
          t += dt;
        }
        float alpha = clamp(1.0 - trans, 0.0, 1.0);
        if (alpha < 0.01) discard;
        vec3 col = lightAcc / max(alpha, 0.001);
        if (uDebugMode == 1) col = vec3(clamp(densAcc, 0.0, 1.0));
        else if (uDebugMode == 2) col = vec3(clamp(erosAcc, 0.0, 1.0), 0.3, 0.8);
        else if (uDebugMode == 3) col = vec3(phase * 1.4, phase * 0.9, 0.4);
        else if (uDebugMode == 4) col = vec3(clamp(shadAcc, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `
  });

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat);
  mesh.position.y = opts.y ?? 24;
  mesh.name = opts.name || 'volumetric_clouds';
  return {
    mesh,
    uniforms,
    update(time) { uniforms.uTime.value = time; },
    setSectionZ(zNorm) { uniforms.uSectionZ.value = zNorm; },
    setSunDir(dir) { uniforms.uSunDir.value.copy(dir).normalize(); },
    setDebugMode(mode) { uniforms.uDebugMode.value = debugModes[mode] ?? 0; }
  };
}

export default { buildVolumetricClouds };
