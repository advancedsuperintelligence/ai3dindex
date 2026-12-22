// SPDX-License-Identifier: 0BSD
// Permission to use, copy, modify, and/or distribute this software for any
// purpose with or without fee is hereby granted.

export const IMPACT_MATERIALS = Object.freeze({
  steel: Object.freeze({
    baseHzAtHalfMeter: 410,
    ratios: Object.freeze([1.0, 2.14, 3.61, 5.4, 7.58]),
    baseTauSec: 0.34,
    dampingAlpha: 0.82,
    spectralSlope: 1.15
  }),
  brass: Object.freeze({
    baseHzAtHalfMeter: 310,
    ratios: Object.freeze([1.0, 1.59, 2.32, 3.18, 4.26]),
    baseTauSec: 0.44,
    dampingAlpha: 0.76,
    spectralSlope: 1.05
  }),
  aluminum: Object.freeze({
    baseHzAtHalfMeter: 435,
    ratios: Object.freeze([1.0, 1.87, 3.04, 4.55, 6.32]),
    baseTauSec: 0.19,
    dampingAlpha: 0.9,
    spectralSlope: 1.2
  }),
  stone: Object.freeze({
    baseHzAtHalfMeter: 185,
    ratios: Object.freeze([1.0, 1.38, 1.91, 2.54, 3.29]),
    baseTauSec: 0.055,
    dampingAlpha: 1.15,
    spectralSlope: 1.65
  })
});

function cleanZero(x) {
  return x === 0 ? 0 : x;
}

function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

function assertFiniteNumber(val, name) {
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    throw new RangeError(`${name} must be a finite number, got ${String(val)}`);
  }
}

export function computeMotorHarmonics(rpm01, load01 = 0.5, options = {}) {
  assertFiniteNumber(rpm01, 'rpm01');
  assertFiniteNumber(load01, 'load01');
  if (options === null || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('options must be a plain object');
  }

  const {
    idleHz = 32,
    maxHz = 220,
    subHarmonicRatio = 0.5,
    gearRatio = 3.5,
    fmRatio = 1.5
  } = options;

  assertFiniteNumber(idleHz, 'options.idleHz');
  assertFiniteNumber(maxHz, 'options.maxHz');
  assertFiniteNumber(subHarmonicRatio, 'options.subHarmonicRatio');
  assertFiniteNumber(gearRatio, 'options.gearRatio');
  assertFiniteNumber(fmRatio, 'options.fmRatio');

  if (idleHz <= 0 || maxHz <= idleHz) {
    throw new RangeError('options.idleHz must be > 0 and less than options.maxHz');
  }
  if (subHarmonicRatio <= 0 || gearRatio <= 0 || fmRatio <= 0) {
    throw new RangeError('harmonic and FM ratios must be > 0');
  }

  const r = cleanZero(clamp(rpm01, 0, 1));
  const l = cleanZero(clamp(load01, 0, 1));

  // Convex monotonic curve: df0/dr = (maxHz - idleHz) * (0.8 + 0.4*r) > 0 on [0, 1].
  const fundamentalHz = cleanZero(idleHz + (maxHz - idleHz) * r * (0.8 + 0.2 * r));
  const subHarmonicHz = cleanZero(fundamentalHz * subHarmonicRatio);
  const gearHarmonicHz = cleanZero(fundamentalHz * gearRatio);
  const modulatorHz = cleanZero(fundamentalHz * fmRatio);

  // Torque load deepens combustion/rotor sidebands; fmDeviationHz scales Web Audio modGain in Hz.
  const fmIndex = cleanZero((0.35 + 2.45 * l) * (1 - 0.25 * r));
  const fmDeviationHz = cleanZero(fmIndex * modulatorHz);

  const lowpassHz = cleanZero(240 + 2200 * r + 1400 * l + 560 * r * l);
  const lowpassQ = cleanZero(0.55 + 0.45 * l);

  const carrierGain = cleanZero(0.11 + 0.1 * l + 0.04 * r);
  const subGain = cleanZero(0.06 + 0.07 * l * (1 - 0.35 * r));
  const gearGain = cleanZero(0.015 + 0.05 * r * (0.4 + 0.6 * l));

  const tauSec = Object.freeze({
    pitch: cleanZero(0.016 + 0.014 * (1 - l)),
    filter: 0.032,
    gain: 0.02,
    mute: 0.015
  });

  return {
    rpm01: r,
    load01: l,
    fundamentalHz,
    subHarmonicRatio: cleanZero(subHarmonicRatio),
    subHarmonicHz,
    gearRatio: cleanZero(gearRatio),
    gearHarmonicHz,
    fmRatio: cleanZero(fmRatio),
    modulatorHz,
    fmIndex,
    fmDeviationHz,
    lowpassHz,
    lowpassQ,
    carrierGain,
    subGain,
    gearGain,
    tauSec
  };
}

export function computeImpactPartials(params = {}) {
  if (params === null || typeof params !== 'object' || Array.isArray(params)) {
    throw new TypeError('params must be a plain object');
  }

  const {
    material = 'steel',
    impulse = 0.8,
    sizeMeters = 0.5,
    maxGain = 0.75
  } = params;

  if (typeof material !== 'string' || !Object.hasOwn(IMPACT_MATERIALS, material)) {
    throw new RangeError(
      `Unsupported material "${String(material)}"; expected steel | brass | aluminum | stone`
    );
  }
  assertFiniteNumber(impulse, 'impulse');
  assertFiniteNumber(sizeMeters, 'sizeMeters');
  assertFiniteNumber(maxGain, 'maxGain');

  if (impulse < 0) {
    throw new RangeError(`impulse must be >= 0, got ${impulse}`);
  }
  if (sizeMeters <= 0) {
    throw new RangeError(`sizeMeters must be > 0, got ${sizeMeters}`);
  }
  if (maxGain <= 0) {
    throw new RangeError(`maxGain must be > 0, got ${maxGain}`);
  }

  const mat = IMPACT_MATERIALS[material];
  const sizeScale = clamp(sizeMeters / 0.5, 0.05, 20);
  const fundamentalHz = cleanZero(
    clamp(mat.baseHzAtHalfMeter / Math.pow(sizeScale, 0.85), 35, 1400)
  );
  const decaySizeFactor = Math.pow(sizeScale, 0.45);

  const hardness = impulse / (1 + impulse);
  const effectiveSlope = Math.max(0.35, mat.spectralSlope - 0.55 * hardness);
  const count = mat.ratios.length;
  const rawWeights = new Array(count);
  let weightSum = 0;

  for (let k = 0; k < count; k++) {
    const w = Math.pow(mat.ratios[k], -effectiveSlope);
    rawWeights[k] = w;
    weightSum += w;
  }

  const envelopePeak = impulse === 0 ? 0 : maxGain * (impulse / (0.35 + impulse));
  const gains = new Array(count);
  let totalGain = 0;

  for (let k = 0; k < count; k++) {
    const g = envelopePeak === 0 ? 0 : cleanZero(envelopePeak * (rawWeights[k] / weightSum));
    gains[k] = g;
    totalGain += g;
  }

  // Bit-exact IEEE-754 ceiling guard so sum(gains) never exceeds maxGain by 1 ULP.
  if (totalGain > maxGain) {
    const scale = (maxGain * (1 - 1e-12)) / totalGain;
    totalGain = 0;
    for (let k = 0; k < count; k++) {
      gains[k] = cleanZero(gains[k] * scale);
      totalGain += gains[k];
    }
  }
  totalGain = cleanZero(totalGain);

  const partials = new Array(count);
  for (let k = 0; k < count; k++) {
    const ratio = mat.ratios[k];
    const tauSec = cleanZero(
      (mat.baseTauSec * decaySizeFactor) / (1 + mat.dampingAlpha * Math.pow(ratio - 1, 1.15))
    );
    partials[k] = {
      mode: k,
      ratio: cleanZero(ratio),
      freqHz: cleanZero(fundamentalHz * ratio),
      gain: gains[k],
      tauSec
    };
  }

  return {
    material,
    fundamentalHz,
    maxGain: cleanZero(maxGain),
    totalGain,
    partials
  };
}

export function bindWebAudio(ctx, options = {}) {
  if (
    !ctx ||
    typeof ctx !== 'object' ||
    typeof ctx.createOscillator !== 'function' ||
    typeof ctx.createGain !== 'function' ||
    typeof ctx.createBiquadFilter !== 'function'
  ) {
    throw new TypeError(
      'bindWebAudio requires an AudioContext-like object with createOscillator, createGain, and createBiquadFilter'
    );
  }
  if (options === null || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('options must be a plain object');
  }

  const masterLevel = options.masterGain ?? 0.85;
  const impactMaxGain = options.impactMaxGain ?? 0.75;
  const muteTauSec = options.muteTauSec ?? 0.015;
  assertFiniteNumber(masterLevel, 'options.masterGain');
  assertFiniteNumber(impactMaxGain, 'options.impactMaxGain');
  assertFiniteNumber(muteTauSec, 'options.muteTauSec');

  if (masterLevel <= 0 || masterLevel > 1) {
    throw new RangeError('options.masterGain must be in (0, 1]');
  }
  if (impactMaxGain <= 0 || impactMaxGain > 1) {
    throw new RangeError('options.impactMaxGain must be in (0, 1]');
  }
  if (muteTauSec <= 0) {
    throw new RangeError('options.muteTauSec must be > 0');
  }

  let isMuted = Boolean(options.muted);
  let motorStarted = false;
  let disposed = false;
  let activeImpactEnergy = 0;
  let maxActiveTauSec = 0.12;
  let lastImpactTime = 0;

  function now() {
    const t = Number(ctx.currentTime);
    return Number.isFinite(t) && t > 0 ? t : 0;
  }

  function setTarget(param, target, time, tau) {
    const v = cleanZero(target);
    if (typeof param.cancelAndHoldAtTime === 'function') {
      param.cancelAndHoldAtTime(time);
    } else if (typeof param.cancelScheduledValues === 'function') {
      param.cancelScheduledValues(time);
      param.setValueAtTime(param.value, time);
    }
    param.setTargetAtTime(v, time, tau);
  }

  const t0 = now();
  const idleSpec = computeMotorHarmonics(0, 0.3);
  const destination = options.destination !== undefined ? options.destination : ctx.destination;

  const master = ctx.createGain();
  const motorBus = ctx.createGain();
  const impactBus = ctx.createGain();
  const motorFilter = ctx.createBiquadFilter();

  const carrierOsc = ctx.createOscillator();
  const carrierGain = ctx.createGain();
  const subOsc = ctx.createOscillator();
  const subGain = ctx.createGain();
  const gearOsc = ctx.createOscillator();
  const gearGain = ctx.createGain();
  const modOsc = ctx.createOscillator();
  const modGain = ctx.createGain();

  motorFilter.type = 'lowpass';
  motorFilter.frequency.setValueAtTime(idleSpec.lowpassHz, t0);
  motorFilter.Q.setValueAtTime(idleSpec.lowpassQ, t0);

  carrierOsc.type = 'sawtooth';
  carrierOsc.frequency.setValueAtTime(idleSpec.fundamentalHz, t0);
  carrierGain.gain.setValueAtTime(idleSpec.carrierGain, t0);

  subOsc.type = 'triangle';
  subOsc.frequency.setValueAtTime(idleSpec.subHarmonicHz, t0);
  subGain.gain.setValueAtTime(idleSpec.subGain, t0);

  gearOsc.type = 'sine';
  gearOsc.frequency.setValueAtTime(idleSpec.gearHarmonicHz, t0);
  gearGain.gain.setValueAtTime(idleSpec.gearGain, t0);

  modOsc.type = 'sine';
  modOsc.frequency.setValueAtTime(idleSpec.modulatorHz, t0);
  modGain.gain.setValueAtTime(idleSpec.fmDeviationHz, t0);

  motorBus.gain.setValueAtTime(0, t0);
  impactBus.gain.setValueAtTime(1, t0);
  master.gain.setValueAtTime(isMuted ? 0 : masterLevel, t0);

  modOsc.connect(modGain);
  modGain.connect(carrierOsc.frequency);

  carrierOsc.connect(carrierGain);
  carrierGain.connect(motorFilter);
  subOsc.connect(subGain);
  subGain.connect(motorFilter);
  gearOsc.connect(gearGain);
  gearGain.connect(motorFilter);

  motorFilter.connect(motorBus);
  motorBus.connect(master);
  impactBus.connect(master);
  if (destination) {
    master.connect(destination);
  }

  function ensureMotorStarted(startTime) {
    if (motorStarted || disposed) return;
    carrierOsc.start(startTime);
    subOsc.start(startTime);
    gearOsc.start(startTime);
    modOsc.start(startTime);
    motorStarted = true;
  }

  return {
    nodes: Object.freeze({
      master,
      motorBus,
      impactBus,
      motorFilter,
      carrierOsc,
      subOsc,
      gearOsc,
      modOsc,
      modGain
    }),

    async resume() {
      if (disposed || ctx.state === 'closed') return false;
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        try {
          await ctx.resume();
        } catch {
          return false;
        }
      }
      return ctx.state === 'running';
    },

    setMuted(bool) {
      isMuted = Boolean(bool);
      const t = now();
      const target = isMuted ? 0 : cleanZero(masterLevel);
      setTarget(master.gain, target, t, muteTauSec);
      return { muted: isMuted, target, tauSec: muteTauSec };
    },

    isMuted() {
      return isMuted;
    },

    setMotor(rpm01, load01 = 0.5, motorOptions) {
      if (disposed) return null;
      const h = computeMotorHarmonics(rpm01, load01, motorOptions);
      const t = now();
      ensureMotorStarted(t);

      setTarget(carrierOsc.frequency, h.fundamentalHz, t, h.tauSec.pitch);
      setTarget(subOsc.frequency, h.subHarmonicHz, t, h.tauSec.pitch);
      setTarget(gearOsc.frequency, h.gearHarmonicHz, t, h.tauSec.pitch);
      setTarget(modOsc.frequency, h.modulatorHz, t, h.tauSec.pitch);
      setTarget(modGain.gain, h.fmDeviationHz, t, h.tauSec.pitch);

      setTarget(motorFilter.frequency, h.lowpassHz, t, h.tauSec.filter);
      setTarget(motorFilter.Q, h.lowpassQ, t, h.tauSec.filter);

      setTarget(carrierGain.gain, h.carrierGain, t, h.tauSec.gain);
      setTarget(subGain.gain, h.subGain, t, h.tauSec.gain);
      setTarget(gearGain.gain, h.gearGain, t, h.tauSec.gain);
      setTarget(motorBus.gain, 0.55, t, h.tauSec.gain);
      return h;
    },

    stopMotor() {
      if (disposed) return;
      setTarget(motorBus.gain, 0, now(), idleSpec.tauSec.gain);
    },

    triggerImpact(impactParams = {}) {
      const spec = computeImpactPartials({
        maxGain: impactMaxGain,
        ...impactParams
      });
      if (disposed || ctx.state === 'closed' || spec.totalGain <= 0) {
        return { ...spec, busScale: 1, estimatedBusPeak: 0 };
      }

      const t = now();
      const dt = Math.max(0, t - lastImpactTime);
      lastImpactTime = t;

      activeImpactEnergy *= Math.exp(-dt / maxActiveTauSec);
      activeImpactEnergy = cleanZero(activeImpactEnergy + spec.totalGain);
      maxActiveTauSec = Math.max(maxActiveTauSec * Math.exp(-dt / maxActiveTauSec), spec.partials[0].tauSec);

      // Dynamic polyphonic bus ceiling: b(t)*E(t) <= maxGain for all t >= 0.
      let busScale = 1;
      const attackSec = 0.0015;
      if (activeImpactEnergy > spec.maxGain) {
        busScale = cleanZero((spec.maxGain * (1 - 1e-12)) / activeImpactEnergy);
        const tauRecover = maxActiveTauSec * (activeImpactEnergy / spec.maxGain);
        if (typeof impactBus.gain.cancelScheduledValues === 'function') {
          impactBus.gain.cancelScheduledValues(t);
        }
        impactBus.gain.setValueAtTime(busScale, t);
        impactBus.gain.setTargetAtTime(1, t + attackSec, tauRecover);
      }

      for (let k = 0; k < spec.partials.length; k++) {
        const p = spec.partials[k];
        if (p.gain <= 0) continue;
        const osc = ctx.createOscillator();
        const env = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.freqHz, t);
        env.gain.setValueAtTime(0, t);

        if (typeof env.gain.linearRampToValueAtTime === 'function') {
          env.gain.linearRampToValueAtTime(p.gain, t + attackSec);
          env.gain.setTargetAtTime(0, t + attackSec, p.tauSec);
        } else {
          env.gain.setValueAtTime(p.gain, t);
          env.gain.setTargetAtTime(0, t, p.tauSec);
        }

        osc.connect(env);
        env.connect(impactBus);
        osc.onended = () => {
          try {
            osc.disconnect();
            env.disconnect();
          } catch {
            // Safe cleanup if AudioContext already closed.
          }
        };
        osc.start(t);
        osc.stop(t + attackSec + 6 * p.tauSec);
      }

      return {
        ...spec,
        busScale,
        estimatedBusPeak: cleanZero(activeImpactEnergy * busScale)
      };
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      const t = now();
      if (motorStarted) {
        for (const osc of [carrierOsc, subOsc, gearOsc, modOsc]) {
          try {
            osc.stop(t);
          } catch {
            // Ignore already-stopped oscillators.
          }
        }
      }
      for (const node of [
        modOsc,
        modGain,
        carrierOsc,
        carrierGain,
        subOsc,
        subGain,
        gearOsc,
        gearGain,
        motorFilter,
        motorBus,
        impactBus,
        master
      ]) {
        try {
          node.disconnect();
        } catch {
          // Ignore disconnect errors.
        }
      }
    }
  };
}

function createMockAudioContext(rejectResume = false) {
  function makeParam(initial = 0) {
    const events = [];
    return {
      value: initial,
      events,
      setValueAtTime(v, t) {
        this.value = v;
        events.push({ op: 'setValueAtTime', value: v, time: t });
      },
      linearRampToValueAtTime(v, t) {
        this.value = v;
        events.push({ op: 'linearRampToValueAtTime', value: v, time: t });
      },
      setTargetAtTime(v, t, tau) {
        if (!(tau > 0)) throw new RangeError('tau must be > 0');
        this.value = v;
        events.push({ op: 'setTargetAtTime', target: v, time: t, tau });
      },
      cancelScheduledValues(t) {
        events.push({ op: 'cancelScheduledValues', time: t });
      }
    };
  }

  const createdOscillators = [];
  const createdGains = [];

  return {
    state: 'suspended',
    currentTime: 0.25,
    destination: { kind: 'destination' },
    resumeCalls: 0,
    createdOscillators,
    createdGains,
    resume() {
      this.resumeCalls += 1;
      if (rejectResume) return Promise.reject(new Error('NotAllowedError'));
      this.state = 'running';
      return Promise.resolve();
    },
    createGain() {
      const node = {
        gain: makeParam(1),
        connected: [],
        connect(dest) {
          this.connected.push(dest);
          return dest;
        },
        disconnect() {
          this.connected.length = 0;
        }
      };
      createdGains.push(node);
      return node;
    },
    createOscillator() {
      const node = {
        type: 'sine',
        frequency: makeParam(440),
        starts: 0,
        stops: 0,
        onended: null,
        connect(dest) {
          return dest;
        },
        disconnect() {},
        start() {
          if (this.starts > 0) throw new Error('InvalidStateError: double start');
          this.starts += 1;
        },
        stop() {
          this.stops += 1;
        }
      };
      createdOscillators.push(node);
      return node;
    },
    createBiquadFilter() {
      return {
        type: 'lowpass',
        frequency: makeParam(350),
        Q: makeParam(1),
        connect(dest) {
          return dest;
        },
        disconnect() {}
      };
    }
  };
}

export function selfTest() {
  let checks = 0;
  function check(cond, msg) {
    if (!cond) throw new Error(`procedural_foley_motor selfTest failed: ${msg}`);
    checks += 1;
  }

  // 1. Motor RPM & load monotonicity + -0 sanitization.
  for (const load of [0, 0.5, 1]) {
    let prev = null;
    for (let i = 0; i <= 20; i++) {
      const rpm = i / 20;
      const cur = computeMotorHarmonics(rpm === 0 ? -0 : rpm, load === 0 ? -0 : load);
      check(!Object.is(cur.rpm01, -0) && !Object.is(cur.load01, -0), 'no -0 on normalized state');
      check(
        cur.tauSec.pitch > 0 && cur.tauSec.filter > 0 && cur.tauSec.gain > 0 && cur.tauSec.mute > 0,
        'all motor setTargetAtTime constants strictly positive'
      );
      if (prev) {
        check(cur.fundamentalHz > prev.fundamentalHz, 'fundamentalHz strictly monotonic with RPM');
        check(cur.subHarmonicHz > prev.subHarmonicHz, 'subHarmonicHz strictly monotonic with RPM');
        check(cur.gearHarmonicHz > prev.gearHarmonicHz, 'gearHarmonicHz strictly monotonic with RPM');
        check(cur.fmDeviationHz > prev.fmDeviationHz, 'fmDeviationHz strictly monotonic with RPM');
        check(cur.lowpassHz > prev.lowpassHz, 'lowpassHz strictly monotonic with RPM');
      }
      prev = cur;
    }
  }
  const lowLoad = computeMotorHarmonics(0.5, 0.1);
  const highLoad = computeMotorHarmonics(0.5, 0.9);
  check(highLoad.fmIndex > lowLoad.fmIndex, 'fmIndex increases with load01');
  check(highLoad.lowpassHz > lowLoad.lowpassHz, 'lowpassHz increases with load01');
  check(
    computeMotorHarmonics(-0.25, 0.5).fundamentalHz === computeMotorHarmonics(0, 0.5).fundamentalHz &&
      computeMotorHarmonics(1.25, 0.5).fundamentalHz === computeMotorHarmonics(1, 0.5).fundamentalHz,
    'finite RPM overshoot clamps cleanly to [0, 1]'
  );

  // 2. Impact modal ratios, faster high-mode decay (tau[k+1] < tau[k]), and sum(gains) <= maxGain.
  const materials = ['steel', 'brass', 'aluminum', 'stone'];
  for (const material of materials) {
    for (const sizeMeters of [0.02, 0.1, 0.5, 2.0, 8.0]) {
      for (const impulse of [0, 0.05, 0.8, 2.5, 50]) {
        for (const maxGain of [0.25, 0.75, 1.0]) {
          const res = computeImpactPartials({ material, impulse, sizeMeters, maxGain });
          check(res.partials.length === 5, 'expected 5 modal partials');
          let sum = 0;
          for (let k = 0; k < res.partials.length; k++) {
            const p = res.partials[k];
            check(!Object.is(p.gain, -0) && p.gain >= 0, 'non-negative clean partial gain');
            check(p.freqHz > 0 && p.freqHz < 12000, 'audible non-aliasing partial frequency');
            sum += p.gain;
            if (k + 1 < res.partials.length) {
              const next = res.partials[k + 1];
              check(next.freqHz > p.freqHz, 'partial frequencies strictly ascending');
              check(next.tauSec < p.tauSec, `tau[${k + 1}] < tau[${k}] for ${material}`);
            }
          }
          check(sum <= maxGain, `modal gain sum ${sum} <= maxGain ${maxGain}`);
          if (impulse === 0) check(sum === 0, 'zero impulse yields zero gain');
        }
      }
    }
  }
  const brassTau0 = computeImpactPartials({ material: 'brass' }).partials[0].tauSec;
  const steelTau0 = computeImpactPartials({ material: 'steel' }).partials[0].tauSec;
  const alumTau0 = computeImpactPartials({ material: 'aluminum' }).partials[0].tauSec;
  const stoneTau0 = computeImpactPartials({ material: 'stone' }).partials[0].tauSec;
  check(
    brassTau0 > steelTau0 && steelTau0 > alumTau0 && alumTau0 > stoneTau0,
    'physical material damping hierarchy brass > steel > aluminum > stone'
  );

  // 3. Web Audio binding: click-free mute target === 0, single-start motor, polyphonic collision ceiling.
  const mockCtx = createMockAudioContext(false);
  const sfx = bindWebAudio(mockCtx, { masterGain: 0.85, impactMaxGain: 0.75 });
  const muteOut = sfx.setMuted(true);
  const masterEvents = sfx.nodes.master.gain.events;
  const lastMuteEvent = masterEvents[masterEvents.length - 1];
  check(muteOut.target === 0 && Object.is(muteOut.target, 0), 'setMuted(true) return target === 0');
  check(
    lastMuteEvent.op === 'setTargetAtTime' &&
      lastMuteEvent.target === 0 &&
      lastMuteEvent.time === mockCtx.currentTime &&
      lastMuteEvent.tau > 0,
    'master.gain.setTargetAtTime(0, ctx.currentTime, tau) invoked cleanly'
  );

  const unmuteOut = sfx.setMuted(false);
  check(unmuteOut.target === 0.85, 'setMuted(false) restores masterGain');

  sfx.setMotor(0.4, 0.7);
  sfx.setMotor(0.8, 0.9);
  check(sfx.nodes.carrierOsc.starts === 1, 'oscillators start exactly once across repeated setMotor calls');

  for (let burst = 0; burst < 8; burst++) {
    const hit = sfx.triggerImpact({ material: 'steel', impulse: 1.0, sizeMeters: 0.5 });
    check(hit.estimatedBusPeak <= 0.75, 'rapid simultaneous impacts never exceed impactMaxGain');
  }

  sfx.resume();
  check(mockCtx.resumeCalls === 1 && mockCtx.state === 'running', 'gesture-safe resume transitions state');
  const blockedCtx = createMockAudioContext(true);
  const blockedSfx = bindWebAudio(blockedCtx);
  blockedSfx.resume();
  check(blockedCtx.resumeCalls === 1, 'rejected autoplay resume caught without throwing');
  sfx.dispose();

  // 4. Deterministic input validation in pure Node.
  const badCalls = [
    () => computeMotorHarmonics(NaN),
    () => computeMotorHarmonics(Infinity),
    () => computeMotorHarmonics('0.5'),
    () => computeMotorHarmonics(0.5, NaN),
    () => computeMotorHarmonics(0.5, 0.5, { idleHz: 250, maxHz: 200 }),
    () => computeImpactPartials(null),
    () => computeImpactPartials({ material: 'wood' }),
    () => computeImpactPartials({ impulse: -0.1 }),
    () => computeImpactPartials({ impulse: NaN }),
    () => computeImpactPartials({ sizeMeters: 0 }),
    () => computeImpactPartials({ sizeMeters: -1 }),
    () => computeImpactPartials({ maxGain: 0 }),
    () => bindWebAudio(null),
    () => bindWebAudio({})
  ];
  for (const fn of badCalls) {
    let threw = false;
    try {
      fn();
    } catch (err) {
      threw = err instanceof RangeError || err instanceof TypeError;
    }
    check(threw, 'invalid input must throw RangeError or TypeError');
  }

  return { ok: true, checks };
}
