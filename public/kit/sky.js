/**
 * AI3DIndex Paper-to-Library: Physical Atmospheric Sky (/kit/sky.js)
 * License: 0BSD (@advancedsuperintelligence)
 * Clean-room Rayleigh + Mie scattering dome with live render-pass debugger.
 */
import * as THREE from 'three';

export function buildPhysicalSky(opts = {}) {
  const radius = opts.radius ?? 220;
  const sunElev = opts.sunElevation ?? 0.16; // radians (0.04 twilight, 0.18 golden hour, 0.7 noon)
  const sunAzim = opts.sunAzimuth ?? 0.6;
  const debugModes = { composite: 0, rayleigh: 1, mie: 2, sun_disk: 3 };

  const uniforms = {
    uSunDir: { value: new THREE.Vector3() },
    uTurbidity: { value: opts.turbidity ?? 2.4 },
    uExposure: { value: opts.exposure ?? 1.15 },
    uDebugMode: { value: debugModes[opts.debugMode] ?? 0 }
  };

  function setSun(elevation, azimuth) {
    const phi = Math.PI * 0.5 - elevation;
    uniforms.uSunDir.value.setFromSphericalCoords(1, phi, azimuth).normalize();
  }
  setSun(sunElev, sunAzim);

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform float uTurbidity;
      uniform float uExposure;
      uniform int uDebugMode;
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float y = max(dir.y, 0.001);
        float cosTheta = dot(dir, normalize(uSunDir));
        float sunH = clamp(uSunDir.y, -0.2, 1.0);

        // Rayleigh atmospheric scattering (deep twilight at low sunH <= 0.06; rich golden-hour sunset at sunH 0.14..0.38; crisp blue day > 0.45)
        float rayleighPhase = 0.75 * (1.0 + cosTheta * cosTheta);
        float yPos = clamp(dir.y, 0.0, 1.0);
        float horizon = pow(1.0 - yPos, 3.8);
        vec3 zenithCol = mix(vec3(0.010, 0.024, 0.068), vec3(0.11, 0.27, 0.58), smoothstep(-0.06, 0.36, sunH));
        float goldenWindow = smoothstep(0.05, 0.20, sunH) * (1.0 - smoothstep(0.32, 0.68, sunH));
        vec3 warmGlow = mix(vec3(0.24, 0.22, 0.30), vec3(0.92, 0.52, 0.22), pow(max(cosTheta * 0.5 + 0.5, 0.0), 2.2));
        vec3 duskBand = mix(vec3(0.026, 0.058, 0.125), warmGlow, goldenWindow);
        vec3 horizCol = mix(duskBand, vec3(0.46, 0.66, 0.88), smoothstep(0.38, 0.82, sunH));
        vec3 rayleigh = mix(zenithCol, horizCol, horizon) * (0.78 + 0.22 * rayleighPhase);
        if (dir.y < 0.0) {
          rayleigh = mix(horizCol * 0.42, vec3(0.010, 0.020, 0.042), clamp(-dir.y * 4.0, 0.0, 1.0));
        }

        // Subtle Mie solar glow around sun direction only (never floods opposite horizon)
        float g = 0.82;
        float miePhase = (1.0 - g * g) / (4.0 * 3.14159 * pow(max(0.06, 1.0 + g * g - 2.0 * g * cosTheta), 1.5));
        vec3 sunTint = mix(vec3(0.95, 0.52, 0.20), vec3(1.0, 0.94, 0.84), smoothstep(0.0, 0.45, sunH));
        vec3 mie = sunTint * clamp(miePhase * 0.07 * uTurbidity, 0.0, 1.4) * smoothstep(-0.12, 0.12, sunH);

        // Crisp solar disk
        float disk = smoothstep(0.9992, 0.99985, cosTheta) * smoothstep(-0.05, 0.05, sunH);
        vec3 sunDisk = sunTint * disk * 6.0;

        vec3 col = (rayleigh + mie + sunDisk) * uExposure;
        if (uDebugMode == 1) col = rayleigh;
        else if (uDebugMode == 2) col = mie;
        else if (uDebugMode == 3) col = sunDisk;

        // Subtle starfield when sun is low
        if (uDebugMode == 0 && sunH < 0.12 && dir.y > 0.05) {
          vec2 st = floor(dir.xz / max(0.2, dir.y) * 95.0);
          float h = fract(sin(dot(st, vec2(127.1, 311.7))) * 43758.5453);
          float star = step(0.996, h) * smoothstep(0.12, -0.08, sunH) * smoothstep(0.05, 0.35, dir.y);
          col += vec3(0.85, 0.92, 1.0) * star;
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), mat);
  mesh.name = opts.name || 'physical_sky';
  return {
    mesh,
    uniforms,
    setSun,
    setDebugMode(mode) { uniforms.uDebugMode.value = debugModes[mode] ?? 0; }
  };
}

export default { buildPhysicalSky };
