import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

/* ==========================================================================
   1. Themes & Scene Metadata
   ========================================================================== */

const IS_MOBILE = window.matchMedia("(max-width: 768px)").matches || /Mobi|Android/i.test(navigator.userAgent);

const THEMES = {
  cyberpunk: {
    id: "cyberpunk",
    label: "Cyberpunk Neon",
    bg: 0x05020d,
    fog: 0x05020d,
    fogDensity: 0.017,
    colorA: 0xff1f8f, // Fuşya
    colorB: 0x00e8ff, // Camgöbeği
    colorCore: 0xff52c1,
    gridOpacity: 0.72,
    bloomStrength: 0.3,
    bloomRadius: 0.38,
    bloomThreshold: 0.82,
    exposure: 0.98,
    starBrightness: 0.8,
  },
  gold: {
    id: "gold",
    label: "Sıvı Altın",
    bg: 0x070503,
    fog: 0x070503,
    fogDensity: 0.016,
    colorA: 0xb45309, // Kehribar
    colorB: 0xffd166, // Altın
    colorCore: 0xfff0b3,
    gridOpacity: 0.22,
    bloomStrength: 0.26,
    bloomRadius: 0.34,
    bloomThreshold: 0.85,
    exposure: 1.0,
    starBrightness: 0.7,
  },
  galaxy: {
    id: "galaxy",
    label: "Derin Galaksi",
    bg: 0x020410,
    fog: 0x020410,
    fogDensity: 0.013,
    colorA: 0x7c3aed, // Kozmik mor
    colorB: 0x38bdf8, // Elektrik mavisi
    colorCore: 0xc084fc,
    gridOpacity: 0.0,
    bloomStrength: 0.34,
    bloomRadius: 0.42,
    bloomThreshold: 0.78,
    exposure: 0.98,
    starBrightness: 1.0,
  },
};

const SCENE_META = {
  blackhole: {
    id: "blackhole",
    label: "Kara Delik",
    subtitle: "Kara Delik · 3D Motor",
    camPos: [0, 2.7, 11.4],
    camPosPortrait: [0, 3.0, 14.2],
    target: [0, 0, 0],
    gridScale: 1.0,
    autoRotate: 0.45,
  },
  tunnel: {
    id: "tunnel",
    label: "Hiper Tünel",
    subtitle: "Hiper Tünel · 3D Motor",
    camPos: [0, 0.1, 8.6],
    camPosPortrait: [0, 0.1, 9.8],
    target: [0, 0, -14],
    gridScale: 0.0,
    autoRotate: 0.0,
  },
  dna: {
    id: "dna",
    label: "DNA Sarmalı",
    subtitle: "DNA Sarmalı · 3D Motor",
    camPos: [0, -0.3, 17.2],
    camPosPortrait: [0, 0.0, 18.6],
    target: [0, -0.6, 0],
    gridScale: 0.16,
    autoRotate: 0.55,
  },
  crystal: {
    id: "crystal",
    label: "Kırık Kristal",
    subtitle: "Kırık Kristal · 3D Motor",
    camPos: [0, 1.8, 12.2],
    camPosPortrait: [0, 2.0, 14.4],
    target: [0, -0.2, 0],
    gridScale: 0.9,
    autoRotate: 0.6,
  },
};

/* ==========================================================================
   2. Procedural Demo Beat Synth (8-Bar Groove + Buildup + Drop!)
   ========================================================================== */

class DemoSynth {
  constructor(audioCtx, outputNode) {
    this.ctx = audioCtx;
    this.output = outputNode;
    this.bpm = 128;
    this.isRunning = false;
    this.stepIndex = 0;
    this.nextNoteTime = 0;
    this.timerId = null;
    this.lookahead = 25;
    this.scheduleAhead = 0.12;
    this.noiseBuffer = this.createNoiseBuffer();

    this.bassNotes = [
      55.0, 55.0, 65.41, 55.0,
      43.65, 43.65, 55.0, 49.0,
    ];
    this.arpNotes = [
      220.0, 261.63, 329.63, 440.0, 329.63, 261.63, 392.0, 329.63,
      174.61, 220.0, 261.63, 349.23, 196.0, 246.94, 293.66, 392.0,
    ];
  }

  createNoiseBuffer() {
    const length = Math.floor(this.ctx.sampleRate * 0.45);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.nextNoteTime = this.ctx.currentTime + 0.04;
    this.timerId = window.setInterval(() => this.scheduler(), this.lookahead);
  }

  stop() {
    if (!this.isRunning) return;
    this.isRunning = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  scheduler() {
    if (!this.isRunning) return;
    const stepDuration = (60 / this.bpm) * 0.25;
    while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAhead) {
      this.triggerStep(this.stepIndex, this.nextNoteTime, stepDuration);
      this.nextNoteTime += stepDuration;
      this.stepIndex = (this.stepIndex + 1) % 128; // 8 bars
    }
  }

  triggerStep(step, time, stepDur) {
    const s16 = step % 16;
    const bar = Math.floor(step / 16) % 8;
    const isBuildup = bar === 3;
    const isDrop = bar >= 4;

    if (isBuildup) {
      // Gerilim yükselişi (riser snare + hızlı hi-hat)
      if (s16 < 8 && s16 % 4 === 0) this.playSnare(time, 0.32);
      if (s16 >= 8 && s16 < 12 && s16 % 2 === 0) this.playSnare(time, 0.38);
      if (s16 >= 12) this.playSnare(time, 0.44);
      if (s16 % 2 === 0) this.playHat(time, 0.055, 0.19);
      this.playArp(time, this.arpNotes[s16] * (s16 >= 8 ? 2 : 1), stepDur * 1.4, 0.13);
      return;
    }

    // 4-on-the-floor kick (Drop'ta ekstra güçlü)
    if (s16 % 4 === 0) {
      this.playKick(time, isDrop ? 1.18 : 0.92);
    }
    if (isDrop && s16 === 14) {
      this.playKick(time, 0.65);
    }

    // Snare / clap
    if (s16 === 4 || s16 === 12) {
      this.playSnare(time, isDrop ? 0.5 : 0.36);
    }

    // Crisp Hi-Hats (Tiz kıvılcımları tetikler)
    if (s16 % 2 === 1) {
      this.playHat(time, s16 === 15 ? 0.16 : 0.05, isDrop ? 0.28 : 0.18);
    } else if (isDrop && s16 % 4 === 2) {
      this.playHat(time, 0.11, 0.32);
    }

    // Acid/Analog Bassline
    const bassFreq = this.bassNotes[bar % this.bassNotes.length];
    if (s16 % 4 !== 0 || (isDrop && s16 === 0)) {
      this.playBass(
        time,
        bassFreq * (isDrop && s16 % 8 === 7 ? 2 : 1),
        stepDur * (isDrop ? 1.25 : 1.05),
        isDrop ? 0.34 : 0.22
      );
    }

    // Melodik Arpej (Mid renk kayması ve dalgalanma)
    if (s16 % 2 === 0 || (isDrop && s16 % 3 === 0)) {
      const arpFreq = this.arpNotes[(step + bar) % this.arpNotes.length];
      this.playArp(time, arpFreq * (isDrop && bar % 2 === 1 ? 2 : 1), stepDur * 2.0, isDrop ? 0.14 : 0.1);
    }

    if (s16 === 0) {
      const root = bar % 4 === 0 ? 220 : bar % 4 === 1 ? 174.61 : bar % 4 === 2 ? 196.0 : 164.81;
      this.playPadChord(time, [root, root * 1.189, root * 1.498], stepDur * 15, isDrop ? 0.11 : 0.075);
    }
  }

  playKick(time, gainScale = 1.0) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(170, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.09);
    osc.frequency.exponentialRampToValueAtTime(28, time + 0.35);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(Math.min(1.0, 0.85 * gainScale), time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.36);

    osc.connect(gain);
    gain.connect(this.output);
    osc.start(time);
    osc.stop(time + 0.38);
  }

  playSnare(time, vol = 0.4) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1950, time);
    filter.Q.setValueAtTime(1.1, time);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(vol, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.output);
    noise.start(time);
    noise.stop(time + 0.18);

    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(215, time);
    osc.frequency.exponentialRampToValueAtTime(95, time + 0.08);
    oGain.gain.setValueAtTime(vol * 0.52, time);
    oGain.gain.exponentialRampToValueAtTime(0.001, time + 0.095);

    osc.connect(oGain);
    oGain.connect(this.output);
    osc.start(time);
    osc.stop(time + 0.12);
  }

  playHat(time, duration, volume) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(7800, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.output);
    noise.start(time);
    noise.stop(time + duration + 0.02);
  }

  playBass(time, freq, duration, volume) {
    const osc = this.ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.setValueAtTime(5.4, time);
    filter.frequency.setValueAtTime(freq * 7.5, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(115, freq * 1.9), time + duration * 0.9);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.output);
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  playArp(time, freq, duration, volume = 0.11) {
    const osc = this.ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, time);

    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(freq * 4.5, time);
    lp.frequency.exponentialRampToValueAtTime(freq * 1.25, time + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.output);
    osc.start(time);
    osc.stop(time + duration + 0.04);
  }

  playPadChord(time, freqs, duration, volume = 0.08) {
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(600, time);
    filter.frequency.linearRampToValueAtTime(1500, time + duration * 0.5);
    filter.frequency.linearRampToValueAtTime(520, time + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    filter.connect(gain);
    gain.connect(this.output);

    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx === 1 ? "triangle" : "sawtooth";
      osc.detune.setValueAtTime((idx - 1) * 7, time);
      osc.frequency.setValueAtTime(f, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + duration + 0.05);
    });
  }
}

/* ==========================================================================
   3. Audio Engine (Multi-Band + Transient + Drop Detector)
   ========================================================================== */

class AudioEngine {
  constructor(audioElement) {
    this.audioEl = audioElement;
    this.ctx = null;
    this.analyser = null;
    this.outputGain = null;
    this.recordDest = null;

    this.fileSource = null;
    this.fileGain = null;
    this.fileObjectUrl = null;
    this.fileName = "";

    this.micStream = null;
    this.micSource = null;
    this.micGain = null;

    this.demoSynth = null;
    this.demoGain = null;

    this.activeSource = "none";
    this.isPlaying = false;
    this.sensitivity = 1.2;

    this.freqData = null;
    this.low = 0;
    this.mid = 0;
    this.high = 0;
    this.energy = 0;
    this.prevLow = 0;
    this.prevHigh = 0;
    this.bassPeak = 0;
    this.highPeak = 0;

    // Drop algılama değişkenleri (kısa/uzun dönem enerji karşılaştırması)
    this.avgEnergy = 0.2;
    this.dropCooldown = 0;
    this.dropImpulse = 0;
    this.didDrop = false;
    this.hueDrift = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.75;

      this.outputGain = this.ctx.createGain();
      this.outputGain.gain.value = 0.88;
      this.outputGain.connect(this.ctx.destination);

      this.recordDest = this.ctx.createMediaStreamDestination();

      this.fileGain = this.ctx.createGain();
      this.fileGain.gain.value = 1.0;
      this.fileGain.connect(this.analyser);
      this.fileGain.connect(this.outputGain);
      this.fileGain.connect(this.recordDest);

      this.demoGain = this.ctx.createGain();
      this.demoGain.gain.value = 0.92;
      this.demoGain.connect(this.analyser);
      this.demoGain.connect(this.outputGain);
      this.demoGain.connect(this.recordDest);

      this.micGain = this.ctx.createGain();
      this.micGain.gain.value = 1.35;
      this.micGain.connect(this.analyser);
      this.micGain.connect(this.recordDest);

      this.demoSynth = new DemoSynth(this.ctx, this.demoGain);
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    }

    if (this.ctx.state === "suspended") {
      return this.ctx.resume();
    }
    return Promise.resolve();
  }

  stopMic() {
    if (this.micSource) {
      try { this.micSource.disconnect(); } catch {}
      this.micSource = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
  }

  stopAllSources() {
    if (this.demoSynth) this.demoSynth.stop();
    if (!this.audioEl.paused) this.audioEl.pause();
    this.stopMic();
    this.isPlaying = false;
  }

  async loadFile(file) {
    await this.ensureContext();
    this.stopAllSources();

    if (!this.fileSource) {
      this.fileSource = this.ctx.createMediaElementSource(this.audioEl);
      this.fileSource.connect(this.fileGain);
    }
    if (this.fileObjectUrl) URL.revokeObjectURL(this.fileObjectUrl);
    this.fileObjectUrl = URL.createObjectURL(file);
    this.fileName = file.name.replace(/\.[^.]+$/, "");
    this.audioEl.src = this.fileObjectUrl;
    this.audioEl.loop = false;
    this.activeSource = "file";

    await this.audioEl.play();
    this.isPlaying = true;
    return this.fileName;
  }

  async toggleDemo() {
    await this.ensureContext();
    if (this.activeSource === "demo" && this.isPlaying) {
      this.demoSynth.stop();
      this.isPlaying = false;
      return false;
    }
    this.stopAllSources();
    this.activeSource = "demo";
    this.demoSynth.start();
    this.isPlaying = true;
    return true;
  }

  async toggleMic() {
    await this.ensureContext();
    if (this.activeSource === "mic" && this.isPlaying) {
      this.stopMic();
      this.activeSource = "none";
      this.isPlaying = false;
      return false;
    }
    this.stopAllSources();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    this.micStream = stream;
    this.micSource = this.ctx.createMediaStreamSource(stream);
    this.micSource.connect(this.micGain);
    this.activeSource = "mic";
    this.isPlaying = true;
    return true;
  }

  async togglePlayPause() {
    if (this.activeSource === "none") return this.toggleDemo();
    await this.ensureContext();
    if (this.activeSource === "file") {
      if (this.audioEl.paused) {
        await this.audioEl.play();
        this.isPlaying = true;
      } else {
        this.audioEl.pause();
        this.isPlaying = false;
      }
      return this.isPlaying;
    }
    if (this.activeSource === "demo") {
      if (this.isPlaying) {
        this.demoSynth.stop();
        this.isPlaying = false;
      } else {
        this.demoSynth.start();
        this.isPlaying = true;
      }
      return this.isPlaying;
    }
    if (this.activeSource === "mic") {
      await this.toggleMic();
      return this.isPlaying;
    }
    return false;
  }

  getRecordAudioTracks() {
    return this.recordDest ? this.recordDest.stream.getAudioTracks() : [];
  }

  sample(dt, elapsed) {
    this.didDrop = false;
    if (this.dropCooldown > 0) this.dropCooldown -= dt;
    this.dropImpulse *= Math.pow(0.06, dt);

    if (!this.analyser || !this.isPlaying) {
      const idleLow = 0.09 + 0.05 * Math.sin(elapsed * 1.4);
      const idleMid = 0.08 + 0.04 * Math.sin(elapsed * 0.9 + 1.1);
      const idleHigh = 0.05 + 0.03 * Math.sin(elapsed * 2.0 + 2.3);
      const k = Math.min(1, dt * 4.5);
      this.low += (idleLow - this.low) * k;
      this.mid += (idleMid - this.mid) * k;
      this.high += (idleHigh - this.high) * k;
      this.energy = (this.low + this.mid + this.high) / 3;
      this.bassPeak *= Math.pow(0.06, dt);
      this.highPeak *= Math.pow(0.04, dt);
      this.hueDrift += (Math.sin(elapsed * 0.25) * 0.025 - this.hueDrift) * dt * 1.5;
      return;
    }

    this.analyser.getByteFrequencyData(this.freqData);
    const hzPerBin = this.ctx.sampleRate / this.analyser.fftSize;

    const avgBand = (minHz, maxHz) => {
      const start = Math.max(0, Math.floor(minHz / hzPerBin));
      const end = Math.min(this.freqData.length - 1, Math.ceil(maxHz / hzPerBin));
      if (end <= start) return 0;
      let sum = 0;
      for (let i = start; i <= end; i++) sum += this.freqData[i];
      return sum / ((end - start + 1) * 255);
    };

    const rawLow = Math.min(1.0, avgBand(22, 170) * this.sensitivity * 0.8);
    const rawMid = Math.min(1.0, avgBand(175, 2150) * this.sensitivity * 1.08);
    const rawHigh = Math.min(1.0, avgBand(2200, 12000) * this.sensitivity * 1.42);

    const smooth = (curr, target, atk, rel) => curr + (target - curr) * Math.min(1, dt * (target > curr ? atk : rel));

    this.prevLow = this.low;
    this.prevHigh = this.high;

    this.low = smooth(this.low, rawLow, 24, 7.2);
    this.mid = smooth(this.mid, rawMid, 16, 5.8);
    this.high = smooth(this.high, rawHigh, 26, 9.5);
    this.energy = this.low * 0.48 + this.mid * 0.3 + this.high * 0.22;

    // Vokal / Melodi ile yumuşak renk kayması (Hue drift)
    const targetHue = (this.mid - 0.35) * 0.14 + Math.sin(elapsed * 0.5) * 0.03;
    this.hueDrift += (targetHue - this.hueDrift) * Math.min(1, dt * 3.0);

    // Bas vuruşu (zoom-punch & kırılma)
    const dLow = Math.max(0, this.low - this.prevLow);
    if (dLow > 0.04) {
      this.bassPeak = Math.min(1.0, this.bassPeak + dLow * 3.8);
    }
    this.bassPeak *= Math.pow(0.035, dt);

    // Tiz / Hi-Hat ani parlama (kıvılcım & ışık çizgileri)
    const dHigh = Math.max(0, this.high - this.prevHigh);
    if (dHigh > 0.032 || this.high > 0.58) {
      this.highPeak = Math.min(1.0, this.highPeak + dHigh * 4.5 + (this.high > 0.62 ? 0.14 : 0));
    }
    this.highPeak *= Math.pow(0.025, dt);

    // Drop (Ani Enerji Zirvesi) tespiti
    const energyJump = this.energy - this.avgEnergy;
    const isBigHit = this.low > 0.62 && energyJump > 0.135;
    if (this.dropCooldown <= 0 && (isBigHit || (this.bassPeak > 0.78 && this.high > 0.42 && energyJump > 0.09))) {
      this.didDrop = true;
      this.dropImpulse = 1.0;
      this.dropCooldown = 2.6; // en az 2.6sn arayla vurucu kalsın
    }
    this.avgEnergy += (this.energy - this.avgEnergy) * Math.min(1, dt * 0.85);
  }
}

/* ==========================================================================
   4. Shared GLSL Shaders
   ========================================================================== */

const GRID_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uLow;
  uniform float uDrop;
  varying vec3 vWorldPos;
  varying float vWave;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    float dist = length(wp.xz);
    float ripple = sin(dist * 0.42 - uTime * 3.8) * exp(-dist * 0.04);
    float height = ripple * (0.25 + uLow * 1.65 + uDrop * 2.1);
    wp.y += height;
    vWave = clamp(0.5 + ripple * 0.5, 0.0, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const GRID_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uLow;
  uniform float uHigh;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  varying vec3 vWorldPos;
  varying float vWave;

  void main() {
    if (uOpacity < 0.01) discard;

    vec2 coord = vWorldPos.xz * 0.5;
    coord.y -= uTime * 1.15;

    float dist = length(vWorldPos.xz);
    float aa = 0.02 + dist * 0.002;
    vec2 cell = abs(fract(coord - 0.5) - 0.5);
    float line = 1.0 - smoothstep(aa * 0.4, aa * 1.6, min(cell.x, cell.y));

    vec2 mCoord = coord * 0.25;
    vec2 mCell = abs(fract(mCoord - 0.5) - 0.5);
    float mAA = aa * 0.44;
    float mLine = 1.0 - smoothstep(mAA * 0.35, mAA * 1.5, min(mCell.x, mCell.y));

    float fade = smoothstep(46.0, 5.0, dist);
    vec3 col = mix(uColorA, uColorB, vWave);
    float intensity = (line * 0.52 + mLine * 0.9) * (0.62 + uLow * 0.48 + uHigh * 0.32);
    float alpha = clamp(intensity * fade * uOpacity, 0.0, 0.7);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(col * (0.9 + uHigh * 0.25), alpha);
  }
`;

const GALAXY_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aRadius;
  attribute float aMix;

  uniform float uOrbitPhase;
  uniform float uWavePhase;
  uniform float uMid;
  uniform float uHigh;
  uniform float uLow;
  uniform float uPixelRatio;

  varying float vMix;
  varying float vTwinkle;

  void main() {
    vec3 p = position;
    float rNorm = clamp(aRadius / 44.0, 0.0, 1.0);
    float angle = uOrbitPhase * mix(1.0, 0.25, rNorm);
    float c = cos(angle);
    float s = sin(angle);
    vec2 rot = mat2(c, -s, s, c) * p.xz;
    p.x = rot.x;
    p.z = rot.y;

    p.y += sin(aRadius * 0.3 - uWavePhase * 2.0 + aPhase) * (0.28 + uMid * 1.85);
    p.xz *= 1.0 + uLow * 0.06;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float tw = 0.65 + 0.35 * sin(uWavePhase * 3.5 + aPhase * 6.2831);
    vTwinkle = tw * (0.7 + uHigh * 0.65);
    vMix = aMix;
    gl_PointSize = min(11.0 * uPixelRatio, aSize * (1.0 + uHigh * 0.3) * uPixelRatio * (105.0 / max(-mvPos.z, 3.0)));
  }
`;

const GALAXY_FRAGMENT = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uBrightness;

  varying float vMix;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float dist = length(uv);
    if (dist > 0.5) discard;
    float core = smoothstep(0.5, 0.04, dist);
    vec3 tint = mix(uColorA, uColorB, vMix);
    vec3 col = mix(tint, vec3(1.0), pow(core, 3.6) * 0.48) * vTwinkle * uBrightness;
    gl_FragColor = vec4(col, core * 0.7);
  }
`;

/* Kara Delik Shader'ları */
const EVENT_HORIZON_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const EVENT_HORIZON_FRAGMENT = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorCore;
  uniform float uLow;
  uniform float uHigh;
  uniform float uDrop;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float ndotv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
    // İnce keskin foton halkası (içi zifiri kara delik)
    float ring = pow(1.0 - ndotv, 5.2);
    float thin = smoothstep(0.18, 0.45, 1.0 - ndotv) * pow(1.0 - ndotv, 2.8);
    vec3 rimCol = mix(uColorA, uColorB, ndotv * 1.4);
    rimCol = mix(rimCol, uColorCore, pow(1.0 - ndotv, 7.0) * 0.65);
    vec3 col = rimCol * (ring * (1.7 + uLow * 0.9 + uHigh * 0.8 + uDrop * 1.2) + thin * 0.35);
    col = col / (1.0 + col * 0.45);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const ACCRETION_VERTEX = /* glsl */ `
  attribute float aRadius;
  attribute float aAngle;
  attribute float aSpeed;
  attribute float aSize;
  attribute float aHeight;
  attribute float aMix;

  uniform float uSpin;
  uniform float uLow;
  uniform float uMid;
  uniform float uHigh;
  uniform float uDrop;
  uniform float uPixelRatio;

  varying float vHeat;
  varying float vMix;

  void main() {
    float ang = aAngle + uSpin * aSpeed;
    float rNorm = clamp((aRadius - 2.15) / 4.8, 0.0, 1.0);
    float expand = 1.0 + uLow * 0.16 * (0.4 + rNorm) + uDrop * 0.25;
    float r = aRadius * expand;

    // Keplerian disk dalgalanması
    float wave = sin(ang * 3.0 + uSpin * 1.4) * (0.08 + uMid * 0.42) * rNorm;
    vec3 p = vec3(cos(ang) * r, aHeight * (1.0 + uLow * 0.4) + wave, sin(ang) * r);

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;

    vHeat = (1.0 - rNorm) * (0.95 + uHigh * 0.55 + uDrop * 0.45);
    vMix = aMix;
    gl_PointSize = min(13.0 * uPixelRatio, aSize * (1.0 + uHigh * 0.35) * uPixelRatio * (105.0 / max(-mvPos.z, 2.5)));
  }
`;

const ACCRETION_FRAGMENT = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorCore;

  varying float vHeat;
  varying float vMix;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float soft = smoothstep(0.5, 0.02, d);
    vec3 outer = mix(uColorA, uColorB, vMix);
    vec3 col = mix(outer, uColorCore, clamp(vHeat * 0.72, 0.0, 0.85));
    col = col / (1.0 + col * 0.38);
    gl_FragColor = vec4(col * (0.72 + vHeat * 0.55), soft * (0.58 + vHeat * 0.28));
  }
`;

/* DNA Sarmalı Shader'ları */
const DNA_VERTEX = /* glsl */ `
  attribute float aPhase;
  attribute float aStrand;
  attribute float aSize;

  uniform float uTime;
  uniform float uLow;
  uniform float uMid;
  uniform float uHigh;
  uniform float uDrop;
  uniform float uPixelRatio;

  varying float vStrand;
  varying float vPulse;

  void main() {
    vec3 p = position;
    float yNorm = (p.y + 8.25) / 16.5;

    // Dönen ve nefes alan çift sarmal
    float pulseWave = sin(yNorm * 10.0 - uTime * 3.8);
    float radialBreath = 1.0 + uLow * 0.28 + pulseWave * (0.06 + uLow * 0.16) + uDrop * 0.35;
    float twist = yNorm * 14.0 + uTime * (0.9 + uMid * 1.4) + aStrand * 3.14159;

    float radius = (2.05 + sin(yNorm * 3.14159) * 0.45) * radialBreath;
    p.x = cos(twist) * radius + p.x * 0.12;
    p.z = sin(twist) * radius + p.z * 0.12;

    // Vokal / Melodi ile zarif S eğrisi bükülmesi
    p.x += sin(yNorm * 6.2831 + uTime * 1.6) * (0.12 + uMid * 0.65);

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;

    vStrand = aStrand;
    vPulse = 0.55 + 0.45 * pulseWave + uHigh * 0.55 + uDrop * 0.4;
    gl_PointSize = min(14.0 * uPixelRatio, aSize * (1.0 + uHigh * 0.35) * uPixelRatio * (115.0 / max(-mvPos.z, 2.5)));
  }
`;

const DNA_FRAGMENT = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorCore;

  varying float vStrand;
  varying float vPulse;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = smoothstep(0.5, 0.04, d);
    vec3 base = mix(uColorA, uColorB, vStrand);
    vec3 col = mix(base, uColorCore, pow(glow, 3.0) * 0.52) * clamp(vPulse, 0.5, 1.35);
    col = col / (1.0 + col * 0.38);
    gl_FragColor = vec4(col, glow * 0.85);
  }
`;

/* ==========================================================================
   5. 3D Visualizer Scene (4 Modes + Multi-Layered Reactive FX)
   ========================================================================== */

class VisualizerScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.activeSceneId = "blackhole";
    this.targetTheme = THEMES.cyberpunk;
    this.pixelRatio = Math.min(window.devicePixelRatio, IS_MOBILE ? 1.75 : 2);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !IS_MOBILE,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.targetTheme.exposure;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.targetTheme.bg);
    this.scene.fog = new THREE.FogExp2(this.targetTheme.fog, this.targetTheme.fogDensity);

    this.camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 180);
    this.camera.position.set(0, 2.7, 11.4);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 26.0;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.45;

    // Post-processing
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      this.targetTheme.bloomStrength,
      this.targetTheme.bloomRadius,
      this.targetTheme.bloomThreshold
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Pre-allocated color helpers (Zero GC in render loop!)
    this.lerpState = {
      bg: new THREE.Color(this.targetTheme.bg),
      colorA: new THREE.Color(this.targetTheme.colorA),
      colorB: new THREE.Color(this.targetTheme.colorB),
      colorCore: new THREE.Color(this.targetTheme.colorCore),
      gridOpacity: this.targetTheme.gridOpacity,
      starBrightness: this.targetTheme.starBrightness,
    };
    this.targetColors = {};
    this.shiftedA = new THREE.Color();
    this.shiftedB = new THREE.Color();
    this.shiftedCore = new THREE.Color();
    this.hslScratch = { h: 0, s: 0, l: 0 };
    this.tmpVec = new THREE.Vector3();
    this.tmpVec2 = new THREE.Vector3();
    this.tmpQuat = new THREE.Quaternion();
    this.tmpMat = new THREE.Matrix4();
    this.tmpScale = new THREE.Vector3();
    this.camOffset = new THREE.Vector3();
    this.camGoalPos = new THREE.Vector3();
    this.camGoalTarget = new THREE.Vector3();
    this.camTransition = 0;

    this.orbitPhase = 0;
    this.wavePhase = 0;
    this.bhSpin = 0;
    this.tunnelScroll = 0;
    this.dnaTime = 0;
    this.crystalBreak = 0;
    this.sparkTimer = 0;

    this.setTheme("cyberpunk");

    this.buildLights();
    this.buildBackgroundGalaxy(IS_MOBILE ? 1600 : 2800);
    this.buildGridFloor();
    this.buildBlackHoleScene();
    this.buildTunnelScene();
    this.buildDnaScene();
    this.buildCrystalScene();
    this.buildReactiveFX();
    this.setSceneMode("blackhole", true);
    this.bindResize();
  }

  buildLights() {
    this.ambient = new THREE.AmbientLight(0xffffff, 0.35);
    this.scene.add(this.ambient);

    this.lightA = new THREE.PointLight(0xff1f8f, 18, 45, 1.4);
    this.lightA.position.set(7, 5, 6);
    this.scene.add(this.lightA);

    this.lightB = new THREE.PointLight(0x00e8ff, 22, 45, 1.4);
    this.lightB.position.set(-7, -3, 6);
    this.scene.add(this.lightB);

    this.lightCore = new THREE.PointLight(0xffffff, 12, 24, 1.6);
    this.lightCore.position.set(0, 0, 0);
    this.scene.add(this.lightCore);
  }

  /* ---- Ortak Arka Plan Yıldız Galaksisi ---- */
  buildBackgroundGalaxy(count) {
    const pos = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const radii = new Float32Array(count);
    const mixes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const r = 10 + Math.random() * 52;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos[i3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i3 + 1] = r * Math.cos(phi);
      pos[i3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      sizes[i] = 0.55 + Math.random() * 1.6;
      phases[i] = Math.random() * Math.PI * 2;
      radii[i] = Math.min(44, r);
      mixes[i] = Math.random();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    geo.setAttribute("aRadius", new THREE.BufferAttribute(radii, 1));
    geo.setAttribute("aMix", new THREE.BufferAttribute(mixes, 1));

    this.galaxyUniforms = {
      uOrbitPhase: { value: 0 },
      uWavePhase: { value: 0 },
      uMid: { value: 0 },
      uHigh: { value: 0 },
      uLow: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uColorA: { value: this.lerpState.colorA.clone() },
      uColorB: { value: this.lerpState.colorB.clone() },
      uBrightness: { value: this.lerpState.starBrightness },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: GALAXY_VERTEX,
      fragmentShader: GALAXY_FRAGMENT,
      uniforms: this.galaxyUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.galaxy = new THREE.Points(geo, mat);
    this.scene.add(this.galaxy);
  }

  /* ---- Basla Dalgalanan 3D Siber Grid Zemin ---- */
  buildGridFloor() {
    const geo = new THREE.PlaneGeometry(100, 100, 42, 42);
    this.gridUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: this.lerpState.gridOpacity },
      uLow: { value: 0 },
      uHigh: { value: 0 },
      uDrop: { value: 0 },
      uColorA: { value: this.lerpState.colorA.clone() },
      uColorB: { value: this.lerpState.colorB.clone() },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: GRID_VERTEX,
      fragmentShader: GRID_FRAGMENT,
      uniforms: this.gridUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.gridFloor = new THREE.Mesh(geo, mat);
    this.gridFloor.rotation.x = -Math.PI / 2;
    this.gridFloor.position.y = -4.9;
    this.scene.add(this.gridFloor);
  }

  /* ======================================================================
     SCENE 1: Kara Delik (Event Horizon + Accretion Disk + Lensing Rings)
     ====================================================================== */
  buildBlackHoleScene() {
    this.blackholeGroup = new THREE.Group();
    this.scene.add(this.blackholeGroup);

    // Koyu olay ufku + keskin foton halkası
    const horizonGeo = new THREE.SphereGeometry(1.92, 48, 48);
    this.horizonUniforms = {
      uColorA: { value: new THREE.Color() },
      uColorB: { value: new THREE.Color() },
      uColorCore: { value: new THREE.Color() },
      uLow: { value: 0 },
      uHigh: { value: 0 },
      uDrop: { value: 0 },
    };
    const horizonMat = new THREE.ShaderMaterial({
      vertexShader: EVENT_HORIZON_VERTEX,
      fragmentShader: EVENT_HORIZON_FRAGMENT,
      uniforms: this.horizonUniforms,
    });
    this.eventHorizon = new THREE.Mesh(horizonGeo, horizonMat);
    this.blackholeGroup.add(this.eventHorizon);

    // Hızla dönen akresyon diski (parçacık halkası)
    const count = IS_MOBILE ? 2200 : 3600;
    const dummyPos = new Float32Array(count * 3);
    const aRadius = new Float32Array(count);
    const aAngle = new Float32Array(count);
    const aSpeed = new Float32Array(count);
    const aSize = new Float32Array(count);
    const aHeight = new Float32Array(count);
    const aMix = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = Math.pow(Math.random(), 1.45);
      const r = 2.18 + t * 5.0;
      aRadius[i] = r;
      aAngle[i] = Math.random() * Math.PI * 2;
      aSpeed[i] = (1.6 / Math.pow(r, 0.7)) * (0.85 + Math.random() * 0.35);
      aSize[i] = 0.7 + (1 - t) * 1.4 + Math.random() * 0.9;
      aHeight[i] = (Math.random() - 0.5) * (0.14 + t * 0.55);
      aMix[i] = Math.min(1, t + (Math.random() - 0.5) * 0.28);
    }

    const diskGeo = new THREE.BufferGeometry();
    diskGeo.setAttribute("position", new THREE.BufferAttribute(dummyPos, 3));
    diskGeo.setAttribute("aRadius", new THREE.BufferAttribute(aRadius, 1));
    diskGeo.setAttribute("aAngle", new THREE.BufferAttribute(aAngle, 1));
    diskGeo.setAttribute("aSpeed", new THREE.BufferAttribute(aSpeed, 1));
    diskGeo.setAttribute("aSize", new THREE.BufferAttribute(aSize, 1));
    diskGeo.setAttribute("aHeight", new THREE.BufferAttribute(aHeight, 1));
    diskGeo.setAttribute("aMix", new THREE.BufferAttribute(aMix, 1));

    this.accretionUniforms = {
      uSpin: { value: 0 },
      uLow: { value: 0 },
      uMid: { value: 0 },
      uHigh: { value: 0 },
      uDrop: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uColorA: { value: new THREE.Color() },
      uColorB: { value: new THREE.Color() },
      uColorCore: { value: new THREE.Color() },
    };

    const diskMat = new THREE.ShaderMaterial({
      vertexShader: ACCRETION_VERTEX,
      fragmentShader: ACCRETION_FRAGMENT,
      uniforms: this.accretionUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.accretionDisk = new THREE.Points(diskGeo, diskMat);
    this.accretionDisk.rotation.x = 0.26;
    this.accretionDisk.rotation.z = -0.18;
    this.blackholeGroup.add(this.accretionDisk);

    // Kütleçekimsel bükülen ışık halkaları (Gargantua halo)
    this.lensRingMat1 = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.lensRing1 = new THREE.Mesh(new THREE.TorusGeometry(2.26, 0.048, 12, 120), this.lensRingMat1);
    this.lensRing1.rotation.z = -0.18;
    this.blackholeGroup.add(this.lensRing1);

    this.lensRingMat2 = new THREE.MeshBasicMaterial({
      color: 0x00e8ff,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.lensRing2 = new THREE.Mesh(new THREE.TorusGeometry(2.58, 0.025, 10, 120), this.lensRingMat2);
    this.lensRing2.rotation.x = Math.PI * 0.44;
    this.lensRing2.rotation.y = 0.25;
    this.blackholeGroup.add(this.lensRing2);

    this.lensRing3 = new THREE.Mesh(new THREE.TorusGeometry(3.85, 0.016, 10, 120), this.lensRingMat1);
    this.lensRing3.rotation.x = Math.PI * 0.52;
    this.lensRing3.rotation.y = -0.22;
    this.blackholeGroup.add(this.lensRing3);
  }

  /* ======================================================================
     SCENE 2: Hiper Tünel (Endless Neon Geometric Warp Tunnel)
     ====================================================================== */
  buildTunnelScene() {
    this.tunnelGroup = new THREE.Group();
    this.scene.add(this.tunnelGroup);

    this.tunnelRings = [];
    this.tunnelSpacing = 2.6;
    this.tunnelCount = 26;
    this.tunnelDepth = this.tunnelSpacing * this.tunnelCount;

    const hexGeo = new THREE.EdgesGeometry(new THREE.CylinderGeometry(4.4, 4.4, 0.01, 6, 1, true));
    const octGeo = new THREE.EdgesGeometry(new THREE.CylinderGeometry(4.85, 4.85, 0.01, 8, 1, true));

    this.tunnelMatA = new THREE.LineBasicMaterial({
      color: 0xff1f8f,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    });
    this.tunnelMatB = new THREE.LineBasicMaterial({
      color: 0x00e8ff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    });

    for (let i = 0; i < this.tunnelCount; i++) {
      const geo = i % 2 === 0 ? hexGeo : octGeo;
      const mat = i % 2 === 0 ? this.tunnelMatA : this.tunnelMatB;
      const ring = new THREE.LineSegments(geo, mat);
      ring.rotation.x = Math.PI / 2;
      ring.userData.baseZ = -i * this.tunnelSpacing + 10;
      ring.userData.idx = i;
      ring.position.z = ring.userData.baseZ;
      this.tunnelGroup.add(ring);
      this.tunnelRings.push(ring);
    }

    // Uzunlamasına neon hız rayları
    const railCount = 12;
    const railPos = new Float32Array(railCount * 2 * 3);
    for (let i = 0; i < railCount; i++) {
      const a = (i / railCount) * Math.PI * 2;
      const x = Math.cos(a) * 4.55;
      const y = Math.sin(a) * 4.55;
      const idx = i * 6;
      railPos[idx] = x; railPos[idx + 1] = y; railPos[idx + 2] = 14;
      railPos[idx + 3] = x; railPos[idx + 4] = y; railPos[idx + 5] = -60;
    }
    const railGeo = new THREE.BufferGeometry();
    railGeo.setAttribute("position", new THREE.BufferAttribute(railPos, 3));
    this.tunnelRailsMat = new THREE.LineBasicMaterial({
      color: 0x00e8ff,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
    });
    this.tunnelRails = new THREE.LineSegments(railGeo, this.tunnelRailsMat);
    this.tunnelGroup.add(this.tunnelRails);
  }

  /* ======================================================================
     SCENE 3: DNA Sarmalı (9:16 Dikey Çift Sarmal + Enerji Bağları)
     ====================================================================== */
  buildDnaScene() {
    this.dnaGroup = new THREE.Group();
    this.scene.add(this.dnaGroup);

    const pCount = IS_MOBILE ? 1200 : 1900;
    const pos = new Float32Array(pCount * 3);
    const aPhase = new Float32Array(pCount);
    const aStrand = new Float32Array(pCount);
    const aSize = new Float32Array(pCount);

    const count = pCount;
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const y = (Math.random() - 0.5) * 16.5;
      pos[i3] = (Math.random() - 0.5) * 1.0;
      pos[i3 + 1] = y;
      pos[i3 + 2] = (Math.random() - 0.5) * 1.0;
      aPhase[i] = Math.random() * Math.PI * 2;
      aStrand[i] = i % 2 === 0 ? 0.0 : 1.0;
      aSize[i] = 1.0 + Math.random() * 1.55;
    }

    const dnaGeo = new THREE.BufferGeometry();
    dnaGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    dnaGeo.setAttribute("aPhase", new THREE.BufferAttribute(aPhase, 1));
    dnaGeo.setAttribute("aStrand", new THREE.BufferAttribute(aStrand, 1));
    dnaGeo.setAttribute("aSize", new THREE.BufferAttribute(aSize, 1));

    this.dnaUniforms = {
      uTime: { value: 0 },
      uLow: { value: 0 },
      uMid: { value: 0 },
      uHigh: { value: 0 },
      uDrop: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uColorA: { value: new THREE.Color() },
      uColorB: { value: new THREE.Color() },
      uColorCore: { value: new THREE.Color() },
    };

    const dnaMat = new THREE.ShaderMaterial({
      vertexShader: DNA_VERTEX,
      fragmentShader: DNA_FRAGMENT,
      uniforms: this.dnaUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dnaPoints = new THREE.Points(dnaGeo, dnaMat);
    this.dnaGroup.add(this.dnaPoints);

    // İki sarmal arasında parlayan baz çifti enerji bağları
    this.dnaRungCount = 32;
    this.dnaRungPositions = new Float32Array(this.dnaRungCount * 2 * 3);
    this.dnaRungGeo = new THREE.BufferGeometry();
    this.dnaRungGeo.setAttribute("position", new THREE.BufferAttribute(this.dnaRungPositions, 3));
    this.dnaRungMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
    });
    this.dnaRungs = new THREE.LineSegments(this.dnaRungGeo, this.dnaRungMat);
    this.dnaGroup.add(this.dnaRungs);
  }

  /* ======================================================================
     SCENE 4: Kırık Kristal (Single-Draw InstancedMesh Shattering Crystal)
     ====================================================================== */
  buildCrystalScene() {
    this.crystalGroup = new THREE.Group();
    this.scene.add(this.crystalGroup);

    // Parlayan iç kristal çekirdek (yüzey detaylarını korur, beyaza patlamaz)
    const coreGeo = new THREE.OctahedronGeometry(1.12, 0);
    this.crystalCoreMat = new THREE.MeshStandardMaterial({
      color: 0x1d1736,
      emissive: 0x00e8ff,
      emissiveIntensity: 0.62,
      roughness: 0.22,
      metalness: 0.72,
      flatShading: true,
    });
    this.crystalCore = new THREE.Mesh(coreGeo, this.crystalCoreMat);
    this.crystalGroup.add(this.crystalCore);

    // İç tel kafes aura
    this.crystalCageMat = new THREE.LineBasicMaterial({
      color: 0xff1f8f,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
    });
    this.crystalCage = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(2.65, 1)), this.crystalCageMat);
    this.crystalGroup.add(this.crystalCage);

    // 48 parçalı kristal (Tek draw call InstancedMesh -> mobilde 60 FPS!)
    const shardCount = 48;
    const shardGeo = new THREE.TetrahedronGeometry(0.68, 0);
    this.shardMat = new THREE.MeshStandardMaterial({
      color: 0x261d3a,
      emissive: 0xff1f8f,
      emissiveIntensity: 0.14,
      roughness: 0.24,
      metalness: 0.85,
      flatShading: true,
    });
    this.crystalShards = new THREE.InstancedMesh(shardGeo, this.shardMat, shardCount);
    this.crystalData = [];

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < shardCount; i++) {
      const y = 1 - (i / (shardCount - 1)) * 2;
      const rAtY = Math.sqrt(1 - y * y);
      const theta = goldenAngle * i;
      const dir = new THREE.Vector3(Math.cos(theta) * rAtY, y * 1.12, Math.sin(theta) * rAtY).normalize();
      const restDist = 1.62 + (i % 3) * 0.2;
      const restPos = dir.clone().multiplyScalar(restDist);
      const scale = new THREE.Vector3(
        0.52 + Math.random() * 0.5,
        0.82 + Math.random() * 0.85,
        0.52 + Math.random() * 0.42
      );
      const restQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const spinAxis = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      this.crystalData.push({
        dir,
        restPos,
        restQuat,
        scale,
        spinAxis,
        blastForce: 1.35 + Math.random() * 1.25,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.crystalGroup.add(this.crystalShards);
  }

  createGlowOrbTexture() {
    const size = 64;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0.0, "rgba(255,255,255,1)");
    g.addColorStop(0.28, "rgba(255,255,255,0.72)");
    g.addColorStop(0.65, "rgba(255,255,255,0.18)");
    g.addColorStop(1.0, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  /* ======================================================================
     Multi-Layered Reactive FX (Warp Streaks, Electric Sparks, Shockwaves, Drop Burst)
     ====================================================================== */
  buildReactiveFX() {
    // 1. Tiz / Hi-Hat ile ışık çizgisine dönüşen hız parçacıkları (Warp Streaks)
    this.streakCount = IS_MOBILE ? 120 : 210;
    this.streakPos = new Float32Array(this.streakCount * 2 * 3);
    this.streakMeta = [];
    for (let i = 0; i < this.streakCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 1.8 + Math.random() * 14.0;
      const z = (Math.random() - 0.5) * 65;
      this.streakMeta.push({ angle, radius, z, speed: 12 + Math.random() * 24 });
    }
    this.streakGeo = new THREE.BufferGeometry();
    this.streakGeo.setAttribute("position", new THREE.BufferAttribute(this.streakPos, 3));
    this.streakMat = new THREE.LineBasicMaterial({
      color: 0x00e8ff,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
    });
    this.streaks = new THREE.LineSegments(this.streakGeo, this.streakMat);
    this.scene.add(this.streaks);

    // 2. Tiz / Hi-Hat elektrik kıvılcımları / şimşek yayları
    this.boltCount = 10;
    this.boltSegs = 5;
    this.sparkPos = new Float32Array(this.boltCount * this.boltSegs * 2 * 3);
    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute("position", new THREE.BufferAttribute(this.sparkPos, 3));
    this.sparkMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
    });
    this.sparks = new THREE.LineSegments(this.sparkGeo, this.sparkMat);
    this.scene.add(this.sparks);

    // 3. Drop Şok Dalgaları (ince zarif ışık halkaları, kalın kesik bant olmaz)
    this.shockwaves = [];
    const swGeo = new THREE.TorusGeometry(1.0, 0.018, 10, 96);
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(swGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockwaves.push({ mesh, mat, life: 0, maxLife: 1.15 });
    }
    this.nextShockwaveIdx = 0;

    // 4. Drop Parçacık Patlaması havuzu (yumuşak yuvarlak parlayan kürecikler)
    this.burstCount = IS_MOBILE ? 180 : 300;
    this.burstPos = new Float32Array(this.burstCount * 3);
    this.burstVel = new Float32Array(this.burstCount * 3);
    this.burstLife = 0;
    this.burstGeo = new THREE.BufferGeometry();
    this.burstGeo.setAttribute("position", new THREE.BufferAttribute(this.burstPos, 3));
    this.burstMat = new THREE.PointsMaterial({
      color: 0x00e8ff,
      map: this.createGlowOrbTexture(),
      size: 0.52,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      alphaTest: 0.01,
    });
    this.burstPoints = new THREE.Points(this.burstGeo, this.burstMat);
    this.burstPoints.visible = false;
    this.scene.add(this.burstPoints);
  }

  triggerSparks(intensity = 1.0) {
    let offset = 0;
    const baseRadius = this.activeSceneId === "dna" ? 2.6 : 2.3;
    for (let b = 0; b < this.boltCount; b++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      let x = Math.sin(phi) * Math.cos(theta) * baseRadius;
      let y = Math.cos(phi) * (this.activeSceneId === "dna" ? 7.0 : baseRadius);
      let z = Math.sin(phi) * Math.sin(theta) * baseRadius;

      for (let s = 0; s < this.boltSegs; s++) {
        this.sparkPos[offset++] = x;
        this.sparkPos[offset++] = y;
        this.sparkPos[offset++] = z;

        const spread = (0.55 + intensity * 0.5);
        x += (Math.random() - 0.5) * spread + (x / (baseRadius + 0.1)) * 0.48;
        y += (Math.random() - 0.5) * spread + (y / (baseRadius + 0.1)) * 0.3;
        z += (Math.random() - 0.5) * spread + (z / (baseRadius + 0.1)) * 0.48;

        this.sparkPos[offset++] = x;
        this.sparkPos[offset++] = y;
        this.sparkPos[offset++] = z;
      }
    }
    this.sparkGeo.attributes.position.needsUpdate = true;
    this.sparkTimer = 0.08 + intensity * 0.07;
  }

  triggerDropBurst() {
    // 1. Genişleyen şok dalgası halkası
    const sw = this.shockwaves[this.nextShockwaveIdx];
    this.nextShockwaveIdx = (this.nextShockwaveIdx + 1) % this.shockwaves.length;
    sw.life = 0;
    sw.mesh.visible = true;
    sw.mesh.scale.setScalar(1.2);
    sw.mesh.quaternion.copy(this.camera.quaternion);
    sw.mat.color.copy(this.shiftedB);
    sw.mat.opacity = 0.92;

    // 2. Ekstra parçacık patlaması
    for (let i = 0; i < this.burstCount; i++) {
      const i3 = i * 3;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 7 + Math.random() * 14;
      this.burstPos[i3] = 0;
      this.burstPos[i3 + 1] = 0;
      this.burstPos[i3 + 2] = 0;
      this.burstVel[i3] = Math.sin(phi) * Math.cos(theta) * speed;
      this.burstVel[i3 + 1] = Math.cos(phi) * speed;
      this.burstVel[i3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;
    }
    this.burstLife = 1.0;
    this.burstPoints.visible = true;
    this.burstGeo.attributes.position.needsUpdate = true;
    this.burstMat.color.copy(this.shiftedCore);

    // 3. Kıvılcım yağmuru
    this.triggerSparks(1.6);
  }

  setTheme(themeId) {
    const next = THEMES[themeId];
    if (!next) return;
    this.targetTheme = next;
    this.targetColors = {
      bg: new THREE.Color(next.bg),
      colorA: new THREE.Color(next.colorA),
      colorB: new THREE.Color(next.colorB),
      colorCore: new THREE.Color(next.colorCore),
    };
    document.documentElement.setAttribute("data-theme", themeId);
  }

  setSceneMode(sceneId, immediate = false) {
    const meta = SCENE_META[sceneId];
    if (!meta) return;
    this.activeSceneId = sceneId;

    this.blackholeGroup.visible = sceneId === "blackhole";
    this.tunnelGroup.visible = sceneId === "tunnel";
    this.dnaGroup.visible = sceneId === "dna";
    this.crystalGroup.visible = sceneId === "crystal";

    const isPortrait = window.innerHeight > window.innerWidth;
    const pos = isPortrait ? meta.camPosPortrait : meta.camPos;
    this.camGoalPos.set(pos[0], pos[1], pos[2]);
    this.camGoalTarget.set(meta.target[0], meta.target[1], meta.target[2]);
    this.controls.autoRotate = meta.autoRotate > 0;
    this.controls.autoRotateSpeed = meta.autoRotate;

    if (immediate) {
      this.camera.position.copy(this.camGoalPos);
      this.controls.target.copy(this.camGoalTarget);
      this.camTransition = 0;
    } else {
      this.camTransition = 1.0;
    }
  }

  bindResize() {
    this.onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.pixelRatio = Math.min(window.devicePixelRatio, IS_MOBILE ? 1.75 : 2);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.setSize(w, h, false);
      this.composer.setPixelRatio(this.pixelRatio);
      this.composer.setSize(w, h);
      this.bloomPass.resolution.set(w, h);
      this.galaxyUniforms.uPixelRatio.value = this.pixelRatio;
      this.accretionUniforms.uPixelRatio.value = this.pixelRatio;
      this.dnaUniforms.uPixelRatio.value = this.pixelRatio;
    };
    window.addEventListener("resize", this.onResize);
  }

  shiftColor(base, out, hueOffset) {
    out.copy(base);
    out.getHSL(this.hslScratch);
    out.setHSL((this.hslScratch.h + hueOffset + 1.0) % 1.0, this.hslScratch.s, this.hslScratch.l);
  }

  updateAndRender(dt, elapsed, audio) {
    const k = Math.min(1, dt * 4.0);
    const t = this.targetTheme;
    const tc = this.targetColors;
    const s = this.lerpState;
    const meta = SCENE_META[this.activeSceneId];

    // 1. Tema renk geçişi + Vokal/Melodi (Mid) kaynaklı yumuşak hue kayması
    s.bg.lerp(tc.bg, k);
    s.colorA.lerp(tc.colorA, k);
    s.colorB.lerp(tc.colorB, k);
    s.colorCore.lerp(tc.colorCore, k);
    s.gridOpacity += (t.gridOpacity * meta.gridScale - s.gridOpacity) * k;
    s.starBrightness += (t.starBrightness - s.starBrightness) * k;

    this.shiftColor(s.colorA, this.shiftedA, audio.hueDrift);
    this.shiftColor(s.colorB, this.shiftedB, audio.hueDrift * 0.8);
    this.shiftColor(s.colorCore, this.shiftedCore, audio.hueDrift * 0.5);

    this.scene.background.copy(s.bg);
    this.scene.fog.color.copy(s.bg);
    this.scene.fog.density += (t.fogDensity - this.scene.fog.density) * k;

    // Tiz + Drop ile kontrollü UnrealBloomPass parlaması
    const bloomTarget = t.bloomStrength + audio.highPeak * 0.22 + audio.dropImpulse * 0.28;
    this.bloomPass.strength += (bloomTarget - this.bloomPass.strength) * Math.min(1, dt * 12);
    this.bloomPass.radius += (t.bloomRadius - this.bloomPass.radius) * k;
    this.bloomPass.threshold += (t.bloomThreshold - this.bloomPass.threshold) * k;
    this.renderer.toneMappingExposure += (t.exposure + audio.high * 0.05 + audio.dropImpulse * 0.1 - this.renderer.toneMappingExposure) * Math.min(1, dt * 9);

    // 2. Drop tetikleme
    if (audio.didDrop) {
      this.triggerDropBurst();
    } else if (audio.highPeak > 0.68 && this.sparkTimer <= 0 && Math.random() < 0.35) {
      this.triggerSparks(audio.highPeak);
    }

    // 3. Arka plan galaksi & dalgalanan grid
    this.orbitPhase += dt * (0.04 + audio.mid * 0.32);
    this.wavePhase += dt * (0.7 + audio.mid * 2.1);
    this.galaxyUniforms.uOrbitPhase.value = this.orbitPhase;
    this.galaxyUniforms.uWavePhase.value = this.wavePhase;
    this.galaxyUniforms.uLow.value = audio.low;
    this.galaxyUniforms.uMid.value = audio.mid;
    this.galaxyUniforms.uHigh.value = audio.high;
    this.galaxyUniforms.uColorA.value.copy(this.shiftedA);
    this.galaxyUniforms.uColorB.value.copy(this.shiftedB);
    this.galaxyUniforms.uBrightness.value = s.starBrightness * (this.activeSceneId === "tunnel" ? 0.38 : 1.0);

    this.gridUniforms.uTime.value = elapsed;
    this.gridUniforms.uOpacity.value = s.gridOpacity;
    this.gridUniforms.uLow.value = audio.low;
    this.gridUniforms.uHigh.value = audio.high;
    this.gridUniforms.uDrop.value = audio.dropImpulse;
    this.gridUniforms.uColorA.value.copy(this.shiftedA);
    this.gridUniforms.uColorB.value.copy(this.shiftedB);

    // 4. Aktif Sahne Güncellemesi
    if (this.activeSceneId === "blackhole") {
      this.bhSpin += dt * (0.95 + audio.mid * 2.1 + audio.low * 1.4 + audio.dropImpulse * 3.0);
      this.horizonUniforms.uColorA.value.copy(this.shiftedA);
      this.horizonUniforms.uColorB.value.copy(this.shiftedB);
      this.horizonUniforms.uColorCore.value.copy(this.shiftedCore);
      this.horizonUniforms.uLow.value = audio.low;
      this.horizonUniforms.uHigh.value = audio.high;
      this.horizonUniforms.uDrop.value = audio.dropImpulse;

      const bhScale = 1.0 + audio.low * 0.14 + audio.bassPeak * 0.08 + audio.dropImpulse * 0.12;
      this.eventHorizon.scale.setScalar(bhScale);

      this.accretionUniforms.uSpin.value = this.bhSpin;
      this.accretionUniforms.uLow.value = audio.low;
      this.accretionUniforms.uMid.value = audio.mid;
      this.accretionUniforms.uHigh.value = audio.high;
      this.accretionUniforms.uDrop.value = audio.dropImpulse;
      this.accretionUniforms.uColorA.value.copy(this.shiftedA);
      this.accretionUniforms.uColorB.value.copy(this.shiftedB);
      this.accretionUniforms.uColorCore.value.copy(this.shiftedCore);

      this.lensRingMat1.color.copy(this.shiftedB);
      this.lensRingMat1.opacity = 0.52 + audio.high * 0.36 + audio.dropImpulse * 0.22;
      this.lensRingMat2.color.copy(this.shiftedA);
      this.lensRingMat2.opacity = 0.38 + audio.mid * 0.32 + audio.high * 0.25;

      this.lensRing1.scale.setScalar(bhScale * (1.0 + audio.mid * 0.04));
      this.lensRing1.quaternion.copy(this.camera.quaternion);
      this.accretionDisk.rotation.x = 0.26 + Math.sin(elapsed * 0.35) * 0.07 + audio.mid * 0.1;
      this.lensRing2.rotation.set(Math.PI * 0.5 + this.accretionDisk.rotation.x, 0, this.accretionDisk.rotation.z);
      this.lensRing3.rotation.set(Math.PI * 0.5 + this.accretionDisk.rotation.x, 0, this.accretionDisk.rotation.z);
      this.lensRing2.scale.setScalar(bhScale * 1.12);
      this.lensRing3.scale.setScalar(bhScale * 1.08);
    } else if (this.activeSceneId === "tunnel") {
      const speed = 11.5 + audio.low * 18.0 + audio.high * 12.0 + audio.dropImpulse * 28.0;
      this.tunnelScroll += dt * speed;
      this.tunnelMatA.color.copy(this.shiftedA);
      this.tunnelMatB.color.copy(this.shiftedB);
      this.tunnelMatA.opacity = 0.58 + audio.high * 0.38;
      this.tunnelMatB.opacity = 0.52 + audio.low * 0.38;
      this.tunnelRailsMat.color.copy(this.shiftedB);
      this.tunnelRailsMat.opacity = 0.18 + audio.high * 0.36;

      for (let i = 0; i < this.tunnelCount; i++) {
        const ring = this.tunnelRings[i];
        let z = ((ring.userData.baseZ + this.tunnelScroll + 56) % this.tunnelDepth) - 56;
        ring.position.z = z;
        const depthFactor = 1 - Math.abs(z) / 56;
        // Basla daralıp genişleme + Orta frekansla kıvrılma
        const pulse = 1.0 - audio.low * 0.22 * Math.sin(i * 0.8 + elapsed * 6.0) + audio.bassPeak * 0.14;
        ring.scale.setScalar(Math.max(0.62, pulse));
        ring.position.x = Math.sin(z * 0.075 + elapsed * 1.2) * (0.65 + audio.mid * 2.1);
        ring.position.y = Math.cos(z * 0.065 + elapsed * 0.9) * (0.45 + audio.mid * 1.4);
        ring.rotation.y = elapsed * (0.35 + audio.mid * 0.4) + i * 0.14 + depthFactor * 0.2;
      }
      this.tunnelRails.rotation.z += dt * (0.28 + audio.mid * 0.65);
    } else if (this.activeSceneId === "dna") {
      this.dnaTime += dt * (0.95 + audio.mid * 1.35 + audio.low * 0.5);
      this.dnaUniforms.uTime.value = this.dnaTime;
      this.dnaUniforms.uLow.value = audio.low;
      this.dnaUniforms.uMid.value = audio.mid;
      this.dnaUniforms.uHigh.value = audio.high;
      this.dnaUniforms.uDrop.value = audio.dropImpulse;
      this.dnaUniforms.uColorA.value.copy(this.shiftedA);
      this.dnaUniforms.uColorB.value.copy(this.shiftedB);
      this.dnaUniforms.uColorCore.value.copy(this.shiftedCore);

      // Baz çifti enerji bağlarını canlı güncelle
      let ptr = 0;
      for (let i = 0; i < this.dnaRungCount; i++) {
        const yNorm = i / (this.dnaRungCount - 1);
        const y = yNorm * 16.5 - 8.25;
        const pulseWave = Math.sin(yNorm * 10.0 - this.dnaTime * 3.8);
        const radialBreath = 1.0 + audio.low * 0.28 + pulseWave * (0.06 + audio.low * 0.16) + audio.dropImpulse * 0.35;
        const radius = (2.05 + Math.sin(yNorm * Math.PI) * 0.45) * radialBreath;
        const twist = yNorm * 14.0 + this.dnaTime * (0.9 + audio.mid * 1.4);
        const swayX = Math.sin(yNorm * 6.2831 + this.dnaTime * 1.6) * (0.12 + audio.mid * 0.65);

        this.dnaRungPositions[ptr++] = Math.cos(twist) * radius + swayX;
        this.dnaRungPositions[ptr++] = y;
        this.dnaRungPositions[ptr++] = Math.sin(twist) * radius;
        this.dnaRungPositions[ptr++] = Math.cos(twist + Math.PI) * radius + swayX;
        this.dnaRungPositions[ptr++] = y;
        this.dnaRungPositions[ptr++] = Math.sin(twist + Math.PI) * radius;
      }
      this.dnaRungGeo.attributes.position.needsUpdate = true;
      this.dnaRungMat.color.copy(this.shiftedCore);
      this.dnaRungMat.opacity = 0.28 + audio.high * 0.55 + audio.low * 0.2;
      this.dnaGroup.rotation.z = Math.sin(elapsed * 0.45) * 0.18;
    } else if (this.activeSceneId === "crystal") {
      // Basla parçalara ayrılıp genişleyen, sakinleşince merkezde birleşen kristal
      const targetBreak = Math.min(1.25, audio.low * 1.0 + audio.bassPeak * 0.8 + audio.dropImpulse * 1.0);
      this.crystalBreak += (targetBreak - this.crystalBreak) * Math.min(1, dt * (targetBreak > this.crystalBreak ? 15 : 5.0));

      this.shardMat.color.copy(this.shiftedA).multiplyScalar(0.32);
      this.shardMat.emissive.copy(this.shiftedA);
      this.shardMat.emissiveIntensity = 0.12 + audio.mid * 0.22 + audio.high * 0.24;
      this.crystalCoreMat.color.copy(this.shiftedB).multiplyScalar(0.35);
      this.crystalCoreMat.emissive.copy(this.shiftedB);
      this.crystalCoreMat.emissiveIntensity = 0.42 + audio.low * 0.48 + audio.high * 0.42;
      this.crystalCore.scale.setScalar(0.84 + audio.low * 0.38 + audio.dropImpulse * 0.26);
      this.crystalCore.rotation.y += dt * (0.9 + audio.mid * 2.0);
      this.crystalCore.rotation.x += dt * 0.5;

      this.crystalCageMat.color.copy(this.shiftedB);
      this.crystalCageMat.opacity = 0.26 + audio.high * 0.42;
      this.crystalCage.scale.setScalar(1.0 + this.crystalBreak * 0.38);
      this.crystalCage.rotation.y -= dt * (0.35 + audio.mid * 0.8);

      for (let i = 0; i < this.crystalData.length; i++) {
        const d = this.crystalData[i];
        const blast = this.crystalBreak * d.blastForce + Math.sin(elapsed * 2.0 + d.phase) * 0.06;
        this.tmpVec.copy(d.restPos).addScaledVector(d.dir, blast);
        this.tmpQuat.setFromAxisAngle(d.spinAxis, this.crystalBreak * 1.7 + elapsed * 0.25 + d.phase * 0.2);
        this.tmpQuat.multiply(d.restQuat);
        this.tmpScale.copy(d.scale).multiplyScalar(1.0 + audio.high * 0.12);
        this.tmpMat.compose(this.tmpVec, this.tmpQuat, this.tmpScale);
        this.crystalShards.setMatrixAt(i, this.tmpMat);
      }
      this.crystalShards.instanceMatrix.needsUpdate = true;
      this.crystalGroup.rotation.y += dt * (0.28 + audio.mid * 0.55);
    }

    // 5. Warp Çizgileri (Tiz / Hi-Hat ile ışık çizgisine dönüşüm)
    const streakSpeed = (this.activeSceneId === "tunnel" ? 2.1 : 1.0) * (0.55 + audio.high * 2.4 + audio.dropImpulse * 3.0);
    const streakLen = 0.5 + audio.highPeak * 3.8 + audio.dropImpulse * 4.5 + (this.activeSceneId === "tunnel" ? 1.8 : 0.0);
    let sp = 0;
    for (let i = 0; i < this.streakCount; i++) {
      const m = this.streakMeta[i];
      m.z += m.speed * streakSpeed * dt;
      if (m.z > 20) m.z = -45;
      const x = Math.cos(m.angle) * m.radius;
      const y = Math.sin(m.angle) * m.radius;
      this.streakPos[sp++] = x;
      this.streakPos[sp++] = y;
      this.streakPos[sp++] = m.z;
      this.streakPos[sp++] = x;
      this.streakPos[sp++] = y;
      this.streakPos[sp++] = m.z - streakLen;
    }
    this.streakGeo.attributes.position.needsUpdate = true;
    this.streakMat.color.copy(this.shiftedB);
    this.streakMat.opacity = Math.min(0.88, 0.08 + audio.highPeak * 0.65 + audio.dropImpulse * 0.5 + (this.activeSceneId === "tunnel" ? 0.22 : 0));

    // 6. Elektrik Kıvılcımları
    if (this.sparkTimer > 0) {
      this.sparkTimer -= dt;
      this.sparkMat.color.copy(this.shiftedCore);
      this.sparkMat.opacity = Math.max(0, Math.min(1, this.sparkTimer * 9.0));
    } else {
      this.sparkMat.opacity = 0;
    }

    // 7. Drop Şok Dalgaları (ince zarif halka)
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      if (!sw.mesh.visible) continue;
      sw.life += dt;
      const p = sw.life / sw.maxLife;
      if (p >= 1) {
        sw.mesh.visible = false;
      } else {
        sw.mesh.scale.setScalar(1.3 + p * 11.5);
        sw.mesh.quaternion.copy(this.camera.quaternion);
        sw.mat.opacity = Math.pow(1 - p, 2.2) * 0.72;
      }
    }

    // 8. Drop Parçacık Patlaması
    if (this.burstLife > 0) {
      this.burstLife -= dt * 0.9;
      if (this.burstLife <= 0) {
        this.burstPoints.visible = false;
      } else {
        const drag = Math.pow(0.18, dt);
        for (let i = 0; i < this.burstCount; i++) {
          const i3 = i * 3;
          this.burstPos[i3] += this.burstVel[i3] * dt;
          this.burstPos[i3 + 1] += this.burstVel[i3 + 1] * dt;
          this.burstPos[i3 + 2] += this.burstVel[i3 + 2] * dt;
          this.burstVel[i3] *= drag;
          this.burstVel[i3 + 1] *= drag;
          this.burstVel[i3 + 2] *= drag;
        }
        this.burstGeo.attributes.position.needsUpdate = true;
        this.burstMat.opacity = this.burstLife * 0.9;
      }
    }

    // 9. Dinamik Işıklar
    this.lightA.color.copy(this.shiftedA);
    this.lightB.color.copy(this.shiftedB);
    this.lightCore.color.copy(this.shiftedCore);
    this.lightA.intensity = 12 + audio.high * 22 + audio.dropImpulse * 16;
    this.lightB.intensity = 14 + audio.high * 24 + audio.dropImpulse * 18;
    this.lightCore.intensity = 8 + audio.low * 14 + audio.dropImpulse * 20;

    // 10. Sinematik Kamera Geçişi + Yörünge + Bas "Zoom-Punch"
    if (this.camTransition > 0) {
      this.camTransition = Math.max(0, this.camTransition - dt * 2.2);
      this.camera.position.lerp(this.camGoalPos, Math.min(1, dt * 4.2));
      this.controls.target.lerp(this.camGoalTarget, Math.min(1, dt * 4.5));
    }
    this.controls.autoRotateSpeed = meta.autoRotate * (0.65 + audio.mid * 1.45);
    this.controls.update();

    // Zoom-punch + mikro sarsıntı (OrbitControls'ü bozmamak için render sonrası geri alınır)
    this.tmpVec.subVectors(this.camera.position, this.controls.target);
    const punchAmt = audio.bassPeak * 0.72 + audio.dropImpulse * 1.15;
    if (punchAmt > 0.01 && this.tmpVec.lengthSq() > 0.01) {
      this.camOffset.copy(this.tmpVec).normalize().multiplyScalar(-punchAmt);
      this.camOffset.x += Math.sin(elapsed * 55.0) * audio.bassPeak * 0.14;
      this.camOffset.y += Math.cos(elapsed * 62.0) * audio.bassPeak * 0.12;
      this.camera.position.add(this.camOffset);
    } else {
      this.camOffset.set(0, 0, 0);
    }

    this.composer.render();

    if (punchAmt > 0.01) {
      this.camera.position.sub(this.camOffset);
    }
  }
}

/* ==========================================================================
   6. MediaRecorder Video Capture (Canvas + Audio -> WebM)
   ========================================================================== */

class VideoRecorder {
  constructor(canvas, audioEngine, onStateChange) {
    this.canvas = canvas;
    this.audioEngine = audioEngine;
    this.onStateChange = onStateChange;
    this.mediaRecorder = null;
    this.chunks = [];
    this.isRecording = false;
    this.startedAt = 0;
    this.timerId = null;
  }

  pickMimeType() {
    const candidates = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm;codecs=vp9",
      "video/webm;codecs=vp8",
      "video/webm",
    ];
    return candidates.find((type) => window.MediaRecorder?.isTypeSupported?.(type)) || "";
  }

  start(sceneId, themeId) {
    if (this.isRecording) return;
    if (!window.MediaRecorder || !this.canvas.captureStream) {
      throw new Error("Bu tarayıcı WebM video kaydını desteklemiyor.");
    }

    const canvasStream = this.canvas.captureStream(60);
    const audioTracks = this.audioEngine.getRecordAudioTracks();
    const combinedStream = new MediaStream([...canvasStream.getVideoTracks(), ...audioTracks]);

    const mimeType = this.pickMimeType();
    const options = mimeType
      ? { mimeType, videoBitsPerSecond: 6_500_000 }
      : { videoBitsPerSecond: 6_500_000 };

    this.chunks = [];
    this.mediaRecorder = new MediaRecorder(combinedStream, options);

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) this.chunks.push(event.data);
    };

    this.mediaRecorder.onstop = () => {
      const blob = new Blob(this.chunks, { type: mimeType || "video/webm" });
      this.chunks = [];
      canvasStream.getTracks().forEach((t) => t.stop());

      const sizeMb = (blob.size / (1024 * 1024)).toFixed(1);
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
      const filename = `sonic-aura-${sceneId}-${themeId}-${stamp}.webm`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);

      this.onStateChange({ isRecording: false, elapsed: "00:00", savedMessage: `Video indirildi: ${filename} (${sizeMb} MB)` });
    };

    this.mediaRecorder.start(250);
    this.isRecording = true;
    this.startedAt = performance.now();
    this.onStateChange({ isRecording: true, elapsed: "00:00" });

    this.timerId = window.setInterval(() => {
      const sec = Math.floor((performance.now() - this.startedAt) / 1000);
      const mm = String(Math.floor(sec / 60)).padStart(2, "0");
      const ss = String(sec % 60).padStart(2, "0");
      this.onStateChange({ isRecording: true, elapsed: `${mm}:${ss}` });
    }, 500);
  }

  stop() {
    if (!this.isRecording) return;
    this.isRecording = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") {
      this.mediaRecorder.stop();
    }
  }
}

/* ==========================================================================
   7. App Controller & UI Bindings
   ========================================================================== */

const el = {
  canvas: document.getElementById("visualizer-canvas"),
  audio: document.getElementById("audio-element"),
  fileInput: document.getElementById("audio-file-input"),
  dropOverlay: document.getElementById("drop-overlay"),
  welcomeHint: document.getElementById("welcome-hint"),
  sceneSubtitle: document.getElementById("active-scene-subtitle"),
  sourceStatus: document.getElementById("source-status"),
  sourceStatusLabel: document.getElementById("source-status-label"),
  dropBadge: document.getElementById("drop-badge"),
  meterLow: document.getElementById("meter-low"),
  meterMid: document.getElementById("meter-mid"),
  meterHigh: document.getElementById("meter-high"),
  progressRow: document.getElementById("progress-row"),
  trackName: document.getElementById("track-name"),
  timeCurrent: document.getElementById("time-current"),
  timeDuration: document.getElementById("time-duration"),
  seekSlider: document.getElementById("seek-slider"),
  sceneButtons: Array.from(document.querySelectorAll("[data-scene-btn]")),
  themeButtons: Array.from(document.querySelectorAll("[data-theme-btn]")),
  btnUpload: document.getElementById("btn-upload"),
  btnMic: document.getElementById("btn-mic"),
  btnDemo: document.getElementById("btn-demo"),
  btnPlay: document.getElementById("btn-play"),
  iconPlay: document.getElementById("icon-play"),
  iconPause: document.getElementById("icon-pause"),
  sensitivitySlider: document.getElementById("sensitivity-slider"),
  sensitivityValue: document.getElementById("sensitivity-value"),
  btnRecord: document.getElementById("btn-record"),
  recordLabel: document.getElementById("record-label"),
  recordingIndicator: document.getElementById("recording-indicator"),
  recordingTimer: document.getElementById("recording-timer"),
  btnFullscreen: document.getElementById("btn-fullscreen"),
  iconFsEnter: document.getElementById("icon-fs-enter"),
  iconFsExit: document.getElementById("icon-fs-exit"),
  btnHideHud: document.getElementById("btn-hide-hud"),
  btnShowHud: document.getElementById("btn-show-hud"),
  toast: document.getElementById("toast"),
};

const audioEngine = new AudioEngine(el.audio);
const visualizer = new VisualizerScene(el.canvas);

let toastTimeoutId = null;
function showToast(message, duration = 2800) {
  el.toast.textContent = message;
  el.toast.hidden = false;
  if (toastTimeoutId !== null) window.clearTimeout(toastTimeoutId);
  toastTimeoutId = window.setTimeout(() => {
    el.toast.hidden = true;
  }, duration);
}

let dropBadgeTimeout = null;
function flashDropBadge() {
  el.dropBadge.hidden = false;
  if (dropBadgeTimeout !== null) window.clearTimeout(dropBadgeTimeout);
  dropBadgeTimeout = window.setTimeout(() => {
    el.dropBadge.hidden = true;
  }, 900);
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function updateUIState() {
  const { activeSource, isPlaying, fileName } = audioEngine;
  el.btnDemo.setAttribute("aria-pressed", String(activeSource === "demo" && isPlaying));
  el.btnMic.setAttribute("aria-pressed", String(activeSource === "mic" && isPlaying));
  el.iconPlay.toggleAttribute("hidden", isPlaying);
  el.iconPause.toggleAttribute("hidden", !isPlaying);

  el.sourceStatus.classList.toggle("is-live", isPlaying);
  if (activeSource === "demo" && isPlaying) {
    el.sourceStatusLabel.textContent = "Demo Ritim · 128 BPM";
  } else if (activeSource === "mic" && isPlaying) {
    el.sourceStatusLabel.textContent = "Canlı Mikrofon";
  } else if (activeSource === "file" && isPlaying) {
    el.sourceStatusLabel.textContent = fileName ? `Çalıyor · ${fileName.slice(0, 26)}` : "Ses Dosyası Çalıyor";
  } else if (activeSource === "file" && !isPlaying) {
    el.sourceStatusLabel.textContent = "Duraklatıldı";
  } else {
    el.sourceStatusLabel.textContent = "Hazır · Bekleme Modu";
  }

  el.progressRow.hidden = activeSource !== "file";
  if (activeSource === "file") el.trackName.textContent = fileName || "Ses Dosyası";
  if (isPlaying) el.welcomeHint.classList.add("is-dismissed");
}

const recorder = new VideoRecorder(el.canvas, audioEngine, ({ isRecording, elapsed, savedMessage }) => {
  el.btnRecord.classList.toggle("is-recording", isRecording);
  el.btnRecord.setAttribute("aria-pressed", String(isRecording));
  el.recordingIndicator.hidden = !isRecording;
  el.recordingTimer.textContent = elapsed;
  el.recordLabel.textContent = isRecording ? `Durdur (${elapsed})` : "Video Kaydet";
  if (savedMessage) showToast(savedMessage, 4200);
});

// Sahne Seçici
function selectScene(sceneId) {
  const meta = SCENE_META[sceneId];
  if (!meta) return;
  visualizer.setSceneMode(sceneId);
  el.sceneSubtitle.textContent = meta.subtitle;
  el.sceneButtons.forEach((btn) => {
    const active = btn.dataset.sceneBtn === sceneId;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

el.sceneButtons.forEach((btn) => {
  btn.addEventListener("click", () => selectScene(btn.dataset.sceneBtn));
});

// Tema Seçici
function selectTheme(themeId) {
  visualizer.setTheme(themeId);
  el.themeButtons.forEach((btn) => {
    const active = btn.dataset.themeBtn === themeId;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

el.themeButtons.forEach((btn) => {
  btn.addEventListener("click", () => selectTheme(btn.dataset.themeBtn));
});

// Dosya Yükleme & Sürükle-Bırak
async function handleAudioFile(file) {
  if (!file) return;
  if (!file.type.startsWith("audio/") && !/\.(mp3|wav|ogg|m4a|flac)$/i.test(file.name)) {
    showToast("Lütfen geçerli bir ses dosyası (MP3/WAV) seçin.");
    return;
  }
  try {
    const name = await audioEngine.loadFile(file);
    updateUIState();
    showToast(`Yüklendi: ${name}`);
  } catch (err) {
    console.error(err);
    showToast("Ses dosyası oynatılamadı.");
  }
}

el.btnUpload.addEventListener("click", () => el.fileInput.click());
el.fileInput.addEventListener("change", (e) => {
  handleAudioFile(e.target.files?.[0]);
  el.fileInput.value = "";
});

let dragCounter = 0;
window.addEventListener("dragenter", (e) => {
  e.preventDefault();
  dragCounter++;
  el.dropOverlay.classList.add("is-visible");
});
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("dragleave", () => {
  dragCounter = Math.max(0, dragCounter - 1);
  if (dragCounter === 0) el.dropOverlay.classList.remove("is-visible");
});
window.addEventListener("drop", (e) => {
  e.preventDefault();
  dragCounter = 0;
  el.dropOverlay.classList.remove("is-visible");
  handleAudioFile(e.dataTransfer?.files?.[0]);
});

el.audio.addEventListener("timeupdate", () => {
  if (audioEngine.activeSource !== "file") return;
  const dur = el.audio.duration || 0;
  const cur = el.audio.currentTime || 0;
  el.timeCurrent.textContent = formatTime(cur);
  el.timeDuration.textContent = formatTime(dur);
  if (dur > 0) el.seekSlider.value = String((cur / dur) * 100);
});
el.audio.addEventListener("ended", () => {
  audioEngine.isPlaying = false;
  updateUIState();
});
el.seekSlider.addEventListener("input", () => {
  const dur = el.audio.duration || 0;
  if (dur > 0) el.audio.currentTime = (Number(el.seekSlider.value) / 100) * dur;
});

el.btnDemo.addEventListener("click", async () => {
  try {
    const active = await audioEngine.toggleDemo();
    updateUIState();
    showToast(active ? "Demo Ritim başlatıldı (128 BPM · Drop'lu)." : "Demo Ritim duraklatıldı.");
  } catch (err) {
    console.error(err);
    showToast("Ses motoru başlatılamadı.");
  }
});

el.btnMic.addEventListener("click", async () => {
  try {
    const active = await audioEngine.toggleMic();
    updateUIState();
    showToast(active ? "Canlı mikrofon aktif." : "Mikrofon kapatıldı.");
  } catch (err) {
    console.error(err);
    audioEngine.activeSource = "none";
    audioEngine.isPlaying = false;
    updateUIState();
    showToast("Mikrofon erişimi reddedildi veya kullanılamıyor.", 3800);
  }
});

el.btnPlay.addEventListener("click", async () => {
  try {
    await audioEngine.togglePlayPause();
    updateUIState();
  } catch (err) {
    console.error(err);
    showToast("Oynatma başlatılamadı.");
  }
});

el.sensitivitySlider.addEventListener("input", () => {
  const val = Number(el.sensitivitySlider.value);
  audioEngine.sensitivity = val;
  el.sensitivityValue.textContent = `${val.toFixed(1)}×`;
});

el.btnRecord.addEventListener("click", async () => {
  try {
    if (recorder.isRecording) {
      recorder.stop();
    } else {
      await audioEngine.ensureContext().catch(() => {});
      recorder.start(visualizer.activeSceneId, visualizer.targetTheme.id);
      showToast("WebM video kaydı başladı…");
    }
  } catch (err) {
    console.error(err);
    showToast(err.message || "Video kaydı başlatılamadı.", 3800);
  }
});

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => showToast("Tam ekran modu engellendi."));
  } else {
    document.exitFullscreen?.();
  }
}

el.btnFullscreen.addEventListener("click", toggleFullscreen);
document.addEventListener("fullscreenchange", () => {
  const isFs = Boolean(document.fullscreenElement);
  el.iconFsEnter.toggleAttribute("hidden", isFs);
  el.iconFsExit.toggleAttribute("hidden", !isFs);
});

function toggleHud(forceHidden) {
  const hidden = typeof forceHidden === "boolean" ? forceHidden : !document.body.classList.contains("hud-hidden");
  document.body.classList.toggle("hud-hidden", hidden);
}
el.btnHideHud.addEventListener("click", () => toggleHud(true));
el.btnShowHud.addEventListener("click", () => toggleHud(false));

// Klavye Kısayolları
window.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement && e.target.type !== "range") return;
  const k = e.key.toLowerCase();
  if (e.code === "Space") {
    e.preventDefault();
    el.btnPlay.click();
  } else if (k === "h") {
    toggleHud();
  } else if (k === "f") {
    toggleFullscreen();
  } else if (k === "1") {
    selectTheme("cyberpunk");
  } else if (k === "2") {
    selectTheme("gold");
  } else if (k === "3") {
    selectTheme("galaxy");
  } else if (k === "q") {
    selectScene("blackhole");
  } else if (k === "w") {
    selectScene("tunnel");
  } else if (k === "e") {
    selectScene("dna");
  } else if (k === "r") {
    selectScene("crystal");
  }
});

/* ==========================================================================
   8. Main Animation Loop (60 FPS Target)
   ========================================================================== */

let lastTime = performance.now();
let elapsed = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  elapsed += dt;

  audioEngine.sample(dt, elapsed);
  if (audioEngine.didDrop) flashDropBadge();
  visualizer.updateAndRender(dt, elapsed, audioEngine);

  el.meterLow.style.height = `${Math.max(8, Math.min(100, audioEngine.low * 92))}%`;
  el.meterMid.style.height = `${Math.max(8, Math.min(100, audioEngine.mid * 92))}%`;
  el.meterHigh.style.height = `${Math.max(8, Math.min(100, audioEngine.high * 92))}%`;
}

updateUIState();
requestAnimationFrame(animate);
