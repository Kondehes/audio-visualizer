import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

/* ==========================================================================
   1. Theme Definitions (Canlı Tema Değiştirici)
   ========================================================================== */

const THEMES = {
  cyberpunk: {
    id: "cyberpunk",
    label: "Cyberpunk Neon",
    bg: 0x05020d,
    fog: 0x05020d,
    fogDensity: 0.02,
    colorA: 0xff1f8f, // Fuşya
    colorB: 0x00e8ff, // Camgöbeği
    colorCore: 0xff3fb0,
    wireColor: 0x00f0ff,
    gridColorA: 0xff1f8f,
    gridColorB: 0x00e5ff,
    gridOpacity: 0.72,
    metallic: 0.38,
    fresnelPower: 2.6,
    bloomStrength: 0.24,
    bloomRadius: 0.32,
    bloomThreshold: 0.88,
    starBrightness: 0.72,
    exposure: 0.96,
  },
  gold: {
    id: "gold",
    label: "Sıvı Altın",
    bg: 0x070503,
    fog: 0x070503,
    fogDensity: 0.019,
    colorA: 0xb45309, // Kehribar / bronz
    colorB: 0xffd166, // Parlak altın
    colorCore: 0xf59e0b,
    wireColor: 0xfde68a,
    gridColorA: 0xd97706,
    gridColorB: 0xffd166,
    gridOpacity: 0.14,
    metallic: 0.96,
    fresnelPower: 2.4,
    bloomStrength: 0.2,
    bloomRadius: 0.28,
    bloomThreshold: 0.92,
    starBrightness: 0.62,
    exposure: 0.98,
  },
  galaxy: {
    id: "galaxy",
    label: "Derin Galaksi",
    bg: 0x020410,
    fog: 0x020410,
    fogDensity: 0.015,
    colorA: 0x7c3aed, // Kozmik mor
    colorB: 0x38bdf8, // Elektrik mavisi
    colorCore: 0xa855f7,
    wireColor: 0x7dd3fc,
    gridColorA: 0x6d28d9,
    gridColorB: 0x38bdf8,
    gridOpacity: 0.0,
    metallic: 0.45,
    fresnelPower: 2.7,
    bloomStrength: 0.28,
    bloomRadius: 0.36,
    bloomThreshold: 0.84,
    starBrightness: 0.88,
    exposure: 0.96,
  },
};

/* ==========================================================================
   2. Procedural Demo Beat Synth (Web Audio API)
   ========================================================================== */

class DemoSynth {
  constructor(audioCtx, outputNode) {
    this.ctx = audioCtx;
    this.output = outputNode;
    this.bpm = 124;
    this.isRunning = false;
    this.stepIndex = 0;
    this.nextNoteTime = 0;
    this.timerId = null;
    this.lookahead = 25; // ms
    this.scheduleAhead = 0.12; // s
    this.noiseBuffer = this.createNoiseBuffer();

    // Dark electronic minor progression (Hz)
    this.bassNotes = [
      55.0, 55.0, 65.41, 55.0, 55.0, 55.0, 73.42, 65.41,
      43.65, 43.65, 55.0, 43.65, 49.0, 49.0, 65.41, 41.2,
    ];
    this.arpNotes = [
      220.0, 261.63, 329.63, 440.0, 329.63, 261.63, 392.0, 329.63,
      174.61, 220.0, 261.63, 349.23, 196.0, 246.94, 293.66, 392.0,
    ];
  }

  createNoiseBuffer() {
    const length = this.ctx.sampleRate * 0.4;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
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
    const secondsPerBeat = 60 / this.bpm;
    const stepDuration = secondsPerBeat * 0.25; // 16th note

    while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAhead) {
      this.triggerStep(this.stepIndex, this.nextNoteTime, stepDuration);
      this.nextNoteTime += stepDuration;
      this.stepIndex = (this.stepIndex + 1) % 64;
    }
  }

  triggerStep(step, time, stepDur) {
    const s16 = step % 16;
    const bar = Math.floor(step / 16);

    // 4-on-the-floor punchy kick (Bas / Low)
    if (s16 % 4 === 0) {
      this.playKick(time);
    }
    // Syncopated ghost kick at bar turnaround
    if (bar % 2 === 1 && s16 === 14) {
      this.playKick(time, 0.45);
    }

    // Clap / Snare on 2 and 4 (Orta / Mid)
    if (s16 === 4 || s16 === 12) {
      this.playSnare(time);
    }

    // Driving Hi-Hats (Tiz / High)
    if (s16 % 2 === 1) {
      this.playHat(time, s16 === 11 || s16 === 15 ? 0.14 : 0.055, s16 === 15 ? 0.34 : 0.2);
    } else if (s16 % 4 === 2) {
      this.playHat(time, 0.095, 0.28);
    }

    // Acid/Analog Bassline (Low + Mid growl)
    const bassFreq = this.bassNotes[Math.floor(step / 4) % this.bassNotes.length];
    if (s16 % 4 !== 0) {
      this.playBass(time, bassFreq * (s16 % 8 === 7 ? 2 : 1), stepDur * 1.15, s16 % 2 === 0 ? 0.28 : 0.2);
    } else if (s16 === 0) {
      this.playBass(time, bassFreq, stepDur * 1.4, 0.22);
    }

    // Shimmering Arpeggio (Mid + High)
    if (bar >= 0 && (s16 % 2 === 0 || s16 === 7 || s16 === 15)) {
      const arpFreq = this.arpNotes[(step + bar) % this.arpNotes.length];
      this.playArp(time, arpFreq * (bar === 3 ? 2 : 1), stepDur * 2.1);
    }

    // Wide chord swell every bar start
    if (s16 === 0) {
      const root = bar === 0 ? 220 : bar === 1 ? 174.61 : bar === 2 ? 196.0 : 164.81;
      this.playPadChord(time, [root, root * 1.189, root * 1.498], stepDur * 15);
    }
  }

  playKick(time, gainScale = 1.0) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(160, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.095);
    osc.frequency.exponentialRampToValueAtTime(28, time + 0.34);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.95 * gainScale, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.36);

    osc.connect(gain);
    gain.connect(this.output);
    osc.start(time);
    osc.stop(time + 0.38);
  }

  playSnare(time) {
    // Noise burst
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1850, time);
    filter.Q.setValueAtTime(1.1, time);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.42, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.output);
    noise.start(time);
    noise.stop(time + 0.18);

    // Subtle body tone
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(210, time);
    osc.frequency.exponentialRampToValueAtTime(95, time + 0.08);
    oGain.gain.setValueAtTime(0.24, time);
    oGain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);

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
    hp.frequency.setValueAtTime(7600, time);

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
    filter.Q.setValueAtTime(5.2, time);
    filter.frequency.setValueAtTime(freq * 7.5, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(110, freq * 1.9), time + duration * 0.9);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.output);
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  playArp(time, freq, duration) {
    const osc = this.ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, time);

    const bp = this.ctx.createBiquadFilter();
    bp.type = "lowpass";
    bp.frequency.setValueAtTime(freq * 4.5, time);
    bp.frequency.exponentialRampToValueAtTime(freq * 1.2, time + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.11, time + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(bp);
    bp.connect(gain);
    gain.connect(this.output);
    osc.start(time);
    osc.stop(time + duration + 0.04);
  }

  playPadChord(time, freqs, duration) {
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(620, time);
    filter.frequency.linearRampToValueAtTime(1450, time + duration * 0.5);
    filter.frequency.linearRampToValueAtTime(520, time + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.085, time + 0.35);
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
   3. Audio Engine (File / Mic / Demo + Real-Time Frequency Bands)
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

    this.activeSource = "none"; // "none" | "file" | "mic" | "demo"
    this.isPlaying = false;
    this.sensitivity = 1.2;

    this.freqData = null;
    this.low = 0;
    this.mid = 0;
    this.high = 0;
    this.energy = 0;
    this.prevLow = 0;
    this.bassPeak = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.76;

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

      // Mikrofon hoparlöre bağlanmaz (feedback önleme), sadece analiz ve kayda gider.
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

    if (this.fileObjectUrl) {
      URL.revokeObjectURL(this.fileObjectUrl);
    }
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
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
    this.micStream = stream;
    this.micSource = this.ctx.createMediaStreamSource(stream);
    this.micSource.connect(this.micGain);
    this.activeSource = "mic";
    this.isPlaying = true;
    return true;
  }

  async togglePlayPause() {
    if (this.activeSource === "none") {
      return this.toggleDemo();
    }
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
    if (!this.recordDest) return [];
    return this.recordDest.stream.getAudioTracks();
  }

  sample(dt, elapsed) {
    // Ses yokken hafif canlı nefes alma animasyonu
    if (!this.analyser || !this.isPlaying) {
      const idleLow = 0.08 + 0.045 * Math.sin(elapsed * 1.45);
      const idleMid = 0.06 + 0.03 * Math.sin(elapsed * 0.9 + 1.1);
      const idleHigh = 0.04 + 0.025 * Math.sin(elapsed * 2.1 + 2.3);
      const lerpIdle = Math.min(1, dt * 4.5);
      this.low += (idleLow - this.low) * lerpIdle;
      this.mid += (idleMid - this.mid) * lerpIdle;
      this.high += (idleHigh - this.high) * lerpIdle;
      this.energy = (this.low + this.mid + this.high) / 3;
      this.bassPeak *= Math.pow(0.08, dt);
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

    const rawLow = avgBand(22, 175) * this.sensitivity * 0.78;
    const rawMid = avgBand(180, 2200) * this.sensitivity * 1.05;
    const rawHigh = avgBand(2250, 12000) * this.sensitivity * 1.32;

    const clampedLow = Math.min(1.0, rawLow);
    const clampedMid = Math.min(1.0, rawMid);
    const clampedHigh = Math.min(1.0, rawHigh);

    // Hızlı çıkış (attack), akıcı düşüş (release)
    const smooth = (curr, target, attack, release) => {
      const rate = target > curr ? attack : release;
      return curr + (target - curr) * Math.min(1, dt * rate);
    };

    this.prevLow = this.low;
    this.low = smooth(this.low, clampedLow, 22, 7.5);
    this.mid = smooth(this.mid, clampedMid, 16, 6.2);
    this.high = smooth(this.high, clampedHigh, 20, 8.8);
    this.energy = (this.low * 0.45 + this.mid * 0.35 + this.high * 0.2);

    // Ani bas vuruşu (kick transient) algılama
    const deltaLow = Math.max(0, this.low - this.prevLow);
    if (deltaLow > 0.045) {
      this.bassPeak = Math.min(1.0, this.bassPeak + deltaLow * 3.4);
    }
    this.bassPeak *= Math.pow(0.035, dt);
  }
}

/* ==========================================================================
   4. Custom GLSL Shaders (3D Simplex Noise, Liquid Shell, Wireframe, Stars, Grid)
   ========================================================================== */

const NOISE_GLSL = /* glsl */ `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(
              i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  float morphDisplacement(vec3 n, float t, float low, float mid, float peak) {
    float n1 = snoise(n * 1.45 + vec3(t * 0.42, t * 0.28, -t * 0.35));
    float n2 = snoise(n * 3.10 + vec3(-t * 0.55, t * 0.65, t * 0.4));
    float ridge = pow(max(0.0, 0.5 + 0.5 * n2), 2.2);
    float baseWave = n1 * (0.22 + low * 0.44 + mid * 0.16);
    float spikeWave = ridge * (0.12 + low * 0.58 + peak * 0.46);
    float pulse = low * 0.28 + peak * 0.18;
    return baseWave + spikeWave + pulse;
  }
`;

const CORE_SHELL_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uLow;
  uniform float uMid;
  uniform float uHigh;
  uniform float uPeak;

  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  varying float vDisp;
  varying vec3 vWorldPos;

  ${NOISE_GLSL}

  void main() {
    vec3 n = normalize(position);
    float eps = 0.035;
    vec3 up = abs(n.y) > 0.96 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 tangent = normalize(cross(up, n));
    vec3 bitangent = normalize(cross(n, tangent));

    float d0 = morphDisplacement(n, uTime, uLow, uMid, uPeak);
    vec3 p0 = n * (2.05 + d0);

    vec3 nT = normalize(n + tangent * eps);
    vec3 nB = normalize(n + bitangent * eps);
    vec3 pT = nT * (2.05 + morphDisplacement(nT, uTime, uLow, uMid, uPeak));
    vec3 pB = nB * (2.05 + morphDisplacement(nB, uTime, uLow, uMid, uPeak));

    vec3 displacedNormal = normalize(cross(pB - p0, pT - p0));
    if (dot(displacedNormal, n) < 0.0) displacedNormal = -displacedNormal;

    vec4 worldPosition = modelMatrix * vec4(p0, 1.0);
    vWorldPos = worldPosition.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * displacedNormal);
    vViewDir = normalize(cameraPosition - worldPosition.xyz);
    vDisp = d0;

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const CORE_SHELL_FRAGMENT = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorCore;
  uniform float uMetallic;
  uniform float uFresnelPower;
  uniform float uLow;
  uniform float uHigh;
  uniform float uPeak;
  uniform float uTime;

  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  varying float vDisp;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(vViewDir);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, uFresnelPower);

    // 3 hareketli sanal ışık kaynağı (metalik ve parlak yansımalar için)
    vec3 L1 = normalize(vec3(cos(uTime * 0.6) * 5.0, 4.5, sin(uTime * 0.6) * 5.0));
    vec3 L2 = normalize(vec3(-sin(uTime * 0.45) * 6.0, -2.5, cos(uTime * 0.45) * 6.0));
    vec3 L3 = normalize(vec3(0.0, 6.0, 4.0));

    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);
    vec3 H3 = normalize(L3 + V);

    float diff1 = max(dot(N, L1), 0.0);
    float diff2 = max(dot(N, L2), 0.0);

    float specPow = mix(34.0, 88.0, uMetallic);
    float spec1 = pow(max(dot(N, H1), 0.0), specPow);
    float spec2 = pow(max(dot(N, H2), 0.0), specPow * 0.8);
    float spec3 = pow(max(dot(N, H3), 0.0), 22.0);

    float dispMix = smoothstep(-0.14, 0.68, vDisp);
    vec3 baseGrad = mix(uColorA, uColorB, dispMix);

    // Derin koyu çekirdek vadileri + zengin doygun yüzey geçişi
    vec3 darkBase = mix(uColorA * 0.08, vec3(0.015, 0.01, 0.008), 0.55 + uMetallic * 0.35);
    vec3 bodyColor = mix(darkBase, baseGrad * 0.42, pow(diff1, 1.4) * 0.65 + diff2 * 0.25 + 0.08);

    // Keskin metalik + tiz yansımalar (beyaz yerine tema rengiyle doygun)
    vec3 specular = (uColorB * spec1 * (0.42 + uHigh * 0.55))
                  + (uColorA * spec2 * (0.38 + uHigh * 0.45))
                  + (mix(uColorB, vec3(1.0), 0.35) * spec3 * (0.08 + uHigh * 0.16));

    // Kenar parlaması (Fresnel rim glow)
    vec3 rimColor = mix(uColorA, uColorB, fresnel) * fresnel * (0.85 + uHigh * 0.62 + uPeak * 0.25);

    // Tepe noktalarında doygun enerji damarları
    vec3 ridgeGlow = mix(uColorA, uColorCore, 0.6) * smoothstep(0.32, 0.85, vDisp) * (0.24 + uLow * 0.38 + uHigh * 0.28);

    vec3 color = bodyColor + specular + rimColor + ridgeGlow;
    color = color / (1.0 + color * 0.55);
    gl_FragColor = vec4(color, mix(0.88, 0.96, uMetallic));
  }
`;

const WIRE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uLow;
  uniform float uMid;
  uniform float uPeak;

  varying float vDisp;
  varying float vDepth;

  ${NOISE_GLSL}

  void main() {
    vec3 n = normalize(position);
    float d = morphDisplacement(n, uTime * 1.02, uLow, uMid, uPeak);
    vec3 p = n * (2.42 + d * 1.18 + uLow * 0.14);
    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    vDisp = d;
    vDepth = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const WIRE_FRAGMENT = /* glsl */ `
  uniform vec3 uWireColor;
  uniform vec3 uColorA;
  uniform float uHigh;
  uniform float uLow;

  varying float vDisp;
  varying float vDepth;

  void main() {
    float mixVal = smoothstep(-0.1, 0.75, vDisp);
    vec3 col = mix(uColorA, uWireColor, mixVal);
    float pulse = 0.28 + uHigh * 0.28 + uLow * 0.18 + mixVal * 0.16;
    gl_FragColor = vec4(col * (0.82 + uHigh * 0.42), clamp(pulse, 0.18, 0.68));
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
    float radiusNorm = clamp(aRadius / 42.0, 0.0, 1.0);

    // Orta frekanslarla hızlanan spiral dönüş
    float angularSpeed = mix(1.25, 0.28, radiusNorm);
    float angle = uOrbitPhase * angularSpeed;
    float c = cos(angle);
    float s = sin(angle);
    vec2 rotXZ = mat2(c, -s, s, c) * p.xz;
    p.x = rotXZ.x;
    p.z = rotXZ.y;

    // Orta frekanslarla dalgalanan dikey galaksi akışı
    float waveAmp = 0.35 + uMid * 2.15;
    p.y += sin(aRadius * 0.34 - uWavePhase * 2.1 + aPhase) * waveAmp * (1.0 - radiusNorm * 0.35);

    // Hafif bas genişlemesi
    float radialScale = 1.0 + uLow * 0.075 * (1.0 - radiusNorm * 0.5);
    p.xz *= radialScale;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float twinkle = 0.65 + 0.35 * sin(uWavePhase * 3.4 + aPhase * 6.2831);
    vTwinkle = twinkle * (0.72 + uHigh * 0.52);
    vMix = aMix;

    float sizeScale = 1.0 + uHigh * 0.28 + uMid * 0.14;
    gl_PointSize = min(14.0 * uPixelRatio, aSize * sizeScale * uPixelRatio * (115.0 / max(-mvPos.z, 3.0)));
  }
`;

const GALAXY_FRAGMENT = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uBrightness;

  varying float vMix;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv);
    if (dist > 0.5) discard;

    float core = smoothstep(0.5, 0.04, dist);
    float hot = pow(core, 3.8);
    vec3 tint = mix(uColorA, uColorB, vMix);
    vec3 col = mix(tint, vec3(1.0), hot * 0.45) * vTwinkle * uBrightness;

    gl_FragColor = vec4(col, core * 0.72);
  }
`;

const GRID_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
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

  void main() {
    if (uOpacity < 0.01) discard;

    vec2 coord = vWorldPos.xz * 0.52;
    coord.y -= uTime * 0.85;

    float dist = length(vWorldPos.xz);
    float aa = 0.018 + dist * 0.0018;
    vec2 cell = abs(fract(coord - 0.5) - 0.5);
    float line = 1.0 - smoothstep(aa * 0.4, aa * 1.6, min(cell.x, cell.y));

    // Ana siber çizgiler (her 4 karede bir parlak)
    vec2 majorCoord = coord * 0.25;
    vec2 majorCell = abs(fract(majorCoord - 0.5) - 0.5);
    float majorAA = aa * 0.42;
    float majorLine = 1.0 - smoothstep(majorAA * 0.35, majorAA * 1.5, min(majorCell.x, majorCell.y));

    float fade = smoothstep(42.0, 5.5, dist);
    float colorMix = clamp(0.5 + 0.5 * sin(dist * 0.28 - uTime * 1.1), 0.0, 1.0);

    vec3 col = mix(uColorA, uColorB, colorMix);
    float intensity = (line * 0.52 + majorLine * 0.85) * (0.65 + uLow * 0.35 + uHigh * 0.25);
    float alpha = clamp(intensity * fade * uOpacity, 0.0, 0.66);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(col * (0.85 + uHigh * 0.28), alpha);
  }
`;

/* ==========================================================================
   5. 3D Visualizer Scene (Three.js + OrbitControls + UnrealBloomPass)
   ========================================================================== */

class VisualizerScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.currentTheme = THEMES.cyberpunk;
    this.targetTheme = THEMES.cyberpunk;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.currentTheme.exposure;

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.currentTheme.bg);
    this.scene.fog = new THREE.FogExp2(this.currentTheme.fog, this.currentTheme.fogDensity);

    this.camera = new THREE.PerspectiveCamera(
      52,
      window.innerWidth / window.innerHeight,
      0.1,
      160
    );
    this.camera.position.set(0, 2.2, 12.6);

    // OrbitControls (Mouse & Touch)
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 4.6;
    this.controls.maxDistance = 24.0;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.42;

    // Post-processing (Selective Bloom)
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      this.currentTheme.bloomStrength,
      this.currentTheme.bloomRadius,
      this.currentTheme.bloomThreshold
    );
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    // Theme-interpolatable colors
    this.lerpState = {
      bg: new THREE.Color(this.currentTheme.bg),
      colorA: new THREE.Color(this.currentTheme.colorA),
      colorB: new THREE.Color(this.currentTheme.colorB),
      colorCore: new THREE.Color(this.currentTheme.colorCore),
      wireColor: new THREE.Color(this.currentTheme.wireColor),
      gridColorA: new THREE.Color(this.currentTheme.gridColorA),
      gridColorB: new THREE.Color(this.currentTheme.gridColorB),
      gridOpacity: this.currentTheme.gridOpacity,
      metallic: this.currentTheme.metallic,
      fresnelPower: this.currentTheme.fresnelPower,
      starBrightness: this.currentTheme.starBrightness,
    };

    this.orbitPhase = 0;
    this.wavePhase = 0;
    this.shakeOffset = new THREE.Vector3();

    this.buildLights();
    this.buildCenterpiece();
    this.buildGalaxy(3600);
    this.buildGridFloor();
    this.bindResize();
  }

  buildLights() {
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.32);
    this.scene.add(this.ambientLight);

    this.lightA = new THREE.PointLight(this.currentTheme.colorA, 18, 45, 1.4);
    this.lightA.position.set(6, 4, 5);
    this.scene.add(this.lightA);

    this.lightB = new THREE.PointLight(this.currentTheme.colorB, 22, 45, 1.4);
    this.lightB.position.set(-6, -3, 5);
    this.scene.add(this.lightB);

    this.lightTop = new THREE.PointLight(0xffffff, 8, 36, 1.5);
    this.lightTop.position.set(0, 8, 2);
    this.scene.add(this.lightTop);
  }

  createGlowSpriteTexture() {
    const size = 256;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, "rgba(255,255,255,1)");
    grad.addColorStop(0.18, "rgba(255,255,255,0.68)");
    grad.addColorStop(0.45, "rgba(255,255,255,0.2)");
    grad.addColorStop(1.0, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  buildCenterpiece() {
    this.centerGroup = new THREE.Group();
    this.scene.add(this.centerGroup);

    // 1. Organik şekil değiştiren dış kabuk (Icosahedron + custom GLSL)
    const shellGeo = new THREE.IcosahedronGeometry(2.05, 16);
    this.shellUniforms = {
      uTime: { value: 0 },
      uLow: { value: 0.08 },
      uMid: { value: 0.06 },
      uHigh: { value: 0.05 },
      uPeak: { value: 0.0 },
      uColorA: { value: this.lerpState.colorA.clone() },
      uColorB: { value: this.lerpState.colorB.clone() },
      uColorCore: { value: this.lerpState.colorCore.clone() },
      uMetallic: { value: this.lerpState.metallic },
      uFresnelPower: { value: this.lerpState.fresnelPower },
    };
    const shellMat = new THREE.ShaderMaterial({
      vertexShader: CORE_SHELL_VERTEX,
      fragmentShader: CORE_SHELL_FRAGMENT,
      uniforms: this.shellUniforms,
      transparent: true,
    });
    this.shellMesh = new THREE.Mesh(shellGeo, shellMat);
    this.centerGroup.add(this.shellMesh);

    // 2. Eşzamanlı nefes alan parlak tel kafes (Wireframe cage)
    const wireGeo = new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(2.38, 3));
    this.wireUniforms = {
      uTime: { value: 0 },
      uLow: { value: 0.08 },
      uMid: { value: 0.06 },
      uPeak: { value: 0.0 },
      uHigh: { value: 0.05 },
      uWireColor: { value: this.lerpState.wireColor.clone() },
      uColorA: { value: this.lerpState.colorA.clone() },
    };
    const wireMat = new THREE.ShaderMaterial({
      vertexShader: WIRE_VERTEX,
      fragmentShader: WIRE_FRAGMENT,
      uniforms: this.wireUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.wireMesh = new THREE.LineSegments(wireGeo, wireMat);
    this.centerGroup.add(this.wireMesh);

    // 3. Parlayan iç çekirdek
    const coreGeo = new THREE.IcosahedronGeometry(0.92, 4);
    this.coreMat = new THREE.MeshStandardMaterial({
      color: this.currentTheme.colorCore,
      emissive: this.currentTheme.colorCore,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.6,
    });
    this.coreMesh = new THREE.Mesh(coreGeo, this.coreMat);
    this.centerGroup.add(this.coreMesh);

    // Çekirdek halo ışıması
    const spriteMat = new THREE.SpriteMaterial({
      map: this.createGlowSpriteTexture(),
      color: this.currentTheme.colorB,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.coreHalo = new THREE.Sprite(spriteMat);
    this.coreHalo.scale.set(6.4, 6.4, 1);
    this.centerGroup.add(this.coreHalo);

    // 4. Yörüngede dönen iki ince harmonik halka
    const ringGeo1 = new THREE.TorusGeometry(3.45, 0.015, 12, 160);
    this.ringMat1 = new THREE.MeshBasicMaterial({
      color: this.currentTheme.colorB,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ring1 = new THREE.Mesh(ringGeo1, this.ringMat1);
    this.ring1.rotation.x = Math.PI * 0.42;
    this.centerGroup.add(this.ring1);

    const ringGeo2 = new THREE.TorusGeometry(4.15, 0.01, 12, 180);
    this.ringMat2 = new THREE.MeshBasicMaterial({
      color: this.currentTheme.colorA,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ring2 = new THREE.Mesh(ringGeo2, this.ringMat2);
    this.ring2.rotation.x = -Math.PI * 0.34;
    this.ring2.rotation.y = Math.PI * 0.2;
    this.centerGroup.add(this.ring2);
  }

  buildGalaxy(count) {
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const radii = new Float32Array(count);
    const mixes = new Float32Array(count);

    const branches = 3;
    const maxRadius = 40;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const isSpiral = i < count * 0.68;

      if (isSpiral) {
        const r = 4.2 + Math.pow(Math.random(), 1.35) * (maxRadius - 4.2);
        const branchAngle = ((i % branches) / branches) * Math.PI * 2;
        const spinAngle = r * 0.24;
        const spread = (Math.random() - 0.5) * (1.2 + r * 0.12);
        const ySpread = (Math.random() - 0.5) * (0.8 + r * 0.08) * (Math.random() * 1.15);

        positions[i3] = Math.cos(branchAngle + spinAngle) * r + spread;
        positions[i3 + 1] = ySpread;
        positions[i3 + 2] = Math.sin(branchAngle + spinAngle) * r + spread;

        sizes[i] = 0.65 + Math.random() * 1.85;
        radii[i] = r;
        mixes[i] = Math.min(1, Math.max(0, r / maxRadius + (Math.random() - 0.5) * 0.35));
      } else {
        // Küresel dış yıldız alanı
        const r = 9.0 + Math.random() * 52.0;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);

        positions[i3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i3 + 1] = r * Math.cos(phi);
        positions[i3 + 2] = r * Math.sin(phi) * Math.sin(theta);

        sizes[i] = 0.5 + Math.random() * 1.65;
        radii[i] = Math.min(42, r);
        mixes[i] = Math.random();
      }

      phases[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    geo.setAttribute("aRadius", new THREE.BufferAttribute(radii, 1));
    geo.setAttribute("aMix", new THREE.BufferAttribute(mixes, 1));

    this.galaxyUniforms = {
      uOrbitPhase: { value: 0 },
      uWavePhase: { value: 0 },
      uLow: { value: 0 },
      uMid: { value: 0 },
      uHigh: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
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
    this.galaxy.rotation.x = 0.16;
    this.galaxy.rotation.z = -0.09;
    this.scene.add(this.galaxy);
  }

  buildGridFloor() {
    const geo = new THREE.PlaneGeometry(96, 96, 1, 1);
    this.gridUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: this.lerpState.gridOpacity },
      uLow: { value: 0 },
      uHigh: { value: 0 },
      uColorA: { value: this.lerpState.gridColorA.clone() },
      uColorB: { value: this.lerpState.gridColorB.clone() },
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

  setTheme(themeId) {
    const next = THEMES[themeId];
    if (!next) return;
    this.targetTheme = next;
    this.targetColors = {
      bg: new THREE.Color(next.bg),
      colorA: new THREE.Color(next.colorA),
      colorB: new THREE.Color(next.colorB),
      colorCore: new THREE.Color(next.colorCore),
      wireColor: new THREE.Color(next.wireColor),
      gridColorA: new THREE.Color(next.gridColorA),
      gridColorB: new THREE.Color(next.gridColorB),
    };
    document.documentElement.setAttribute("data-theme", themeId);
  }

  bindResize() {
    this.onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const pr = Math.min(window.devicePixelRatio, 2);

      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();

      this.renderer.setPixelRatio(pr);
      this.renderer.setSize(w, h, false);
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
      this.bloomPass.resolution.set(w, h);
      this.galaxyUniforms.uPixelRatio.value = pr;
    };
    window.addEventListener("resize", this.onResize);
  }

  updateAndRender(dt, elapsed, audio) {
    if (!this.targetColors) {
      this.setTheme(this.targetTheme.id);
    }
    // 1. Akıcı tema renk geçişi
    const k = Math.min(1, dt * 3.8);
    const t = this.targetTheme;
    const tc = this.targetColors;
    const s = this.lerpState;

    s.bg.lerp(tc.bg, k);
    s.colorA.lerp(tc.colorA, k);
    s.colorB.lerp(tc.colorB, k);
    s.colorCore.lerp(tc.colorCore, k);
    s.wireColor.lerp(tc.wireColor, k);
    s.gridColorA.lerp(tc.gridColorA, k);
    s.gridColorB.lerp(tc.gridColorB, k);

    s.gridOpacity += (t.gridOpacity - s.gridOpacity) * k;
    s.metallic += (t.metallic - s.metallic) * k;
    s.fresnelPower += (t.fresnelPower - s.fresnelPower) * k;
    s.starBrightness += (t.starBrightness - s.starBrightness) * k;

    this.scene.background.copy(s.bg);
    this.scene.fog.color.copy(s.bg);
    this.scene.fog.density += (t.fogDensity - this.scene.fog.density) * k;

    this.bloomPass.strength += (t.bloomStrength + audio.high * 0.1 - this.bloomPass.strength) * Math.min(1, dt * 10);
    this.bloomPass.radius += (t.bloomRadius - this.bloomPass.radius) * k;
    this.bloomPass.threshold += (t.bloomThreshold - this.bloomPass.threshold) * k;
    this.renderer.toneMappingExposure += (t.exposure + audio.high * 0.04 - this.renderer.toneMappingExposure) * Math.min(1, dt * 8);

    // 2. Frekans uniform güncellemeleri
    this.shellUniforms.uTime.value = elapsed;
    this.shellUniforms.uLow.value = audio.low;
    this.shellUniforms.uMid.value = audio.mid;
    this.shellUniforms.uHigh.value = audio.high;
    this.shellUniforms.uPeak.value = audio.bassPeak;
    this.shellUniforms.uColorA.value.copy(s.colorA);
    this.shellUniforms.uColorB.value.copy(s.colorB);
    this.shellUniforms.uColorCore.value.copy(s.colorCore);
    this.shellUniforms.uMetallic.value = s.metallic;
    this.shellUniforms.uFresnelPower.value = s.fresnelPower;

    this.wireUniforms.uTime.value = elapsed;
    this.wireUniforms.uLow.value = audio.low;
    this.wireUniforms.uMid.value = audio.mid;
    this.wireUniforms.uHigh.value = audio.high;
    this.wireUniforms.uPeak.value = audio.bassPeak;
    this.wireUniforms.uWireColor.value.copy(s.wireColor);
    this.wireUniforms.uColorA.value.copy(s.colorA);

    // Merkez grubu nabız (Bas) ve zarif dönüş
    const centerScale = 1.0 + audio.low * 0.14 + audio.bassPeak * 0.08;
    this.centerGroup.scale.setScalar(centerScale);
    this.shellMesh.rotation.y += dt * (0.14 + audio.mid * 0.25);
    this.shellMesh.rotation.x += dt * 0.07;
    this.wireMesh.rotation.y -= dt * (0.12 + audio.mid * 0.34);
    this.wireMesh.rotation.z += dt * 0.05;

    // İç çekirdek & halo (zarif aura, patlama yapmadan)
    this.coreMat.color.copy(s.colorCore);
    this.coreMat.emissive.copy(s.colorCore);
    this.coreMat.emissiveIntensity = 0.65 + audio.low * 0.45 + audio.high * 0.5;
    this.coreMesh.scale.setScalar(0.85 + audio.low * 0.36 + audio.bassPeak * 0.18);

    this.coreHalo.material.color.copy(s.colorB);
    this.coreHalo.material.opacity = 0.12 + audio.high * 0.1 + audio.low * 0.06;
    const haloScale = 4.4 + audio.low * 1.4 + audio.high * 0.9;
    this.coreHalo.scale.set(haloScale, haloScale, 1);

    // Harmonik halkalar
    this.ringMat1.color.copy(s.colorB);
    this.ringMat1.opacity = 0.28 + audio.high * 0.32;
    this.ring1.rotation.z += dt * (0.28 + audio.mid * 0.9);
    this.ring1.rotation.y = Math.sin(elapsed * 0.45) * 0.32 + audio.mid * 0.25;
    this.ring1.scale.setScalar(1.0 + audio.low * 0.14);

    this.ringMat2.color.copy(s.colorA);
    this.ringMat2.opacity = 0.22 + audio.high * 0.28;
    this.ring2.rotation.z -= dt * (0.2 + audio.mid * 0.65);
    this.ring2.rotation.x = -Math.PI * 0.34 + Math.cos(elapsed * 0.38) * 0.22;
    this.ring2.scale.setScalar(1.0 + audio.mid * 0.1 + audio.bassPeak * 0.08);

    // 3. Galaksi parçacıkları (Orta seslerle hız ve dalgalanma)
    this.orbitPhase += dt * (0.045 + audio.mid * 0.38);
    this.wavePhase += dt * (0.75 + audio.mid * 2.2);
    this.galaxyUniforms.uOrbitPhase.value = this.orbitPhase;
    this.galaxyUniforms.uWavePhase.value = this.wavePhase;
    this.galaxyUniforms.uLow.value = audio.low;
    this.galaxyUniforms.uMid.value = audio.mid;
    this.galaxyUniforms.uHigh.value = audio.high;
    this.galaxyUniforms.uColorA.value.copy(s.colorA);
    this.galaxyUniforms.uColorB.value.copy(s.colorB);
    this.galaxyUniforms.uBrightness.value = s.starBrightness;

    // 4. Siber grid
    this.gridUniforms.uTime.value = elapsed;
    this.gridUniforms.uOpacity.value = s.gridOpacity;
    this.gridUniforms.uLow.value = audio.low;
    this.gridUniforms.uHigh.value = audio.high;
    this.gridUniforms.uColorA.value.copy(s.gridColorA);
    this.gridUniforms.uColorB.value.copy(s.gridColorB);

    // 5. Dinamik ışıklar (Tizlerle yoğunluk ve parlama)
    this.lightA.color.copy(s.colorA);
    this.lightB.color.copy(s.colorB);
    this.lightA.intensity = 10 + audio.high * 18 + audio.bassPeak * 6;
    this.lightB.intensity = 11 + audio.high * 20;
    this.lightTop.intensity = 4 + audio.high * 10;

    this.lightA.position.set(Math.cos(elapsed * 0.55) * 7.5, 3.8 + Math.sin(elapsed * 0.8) * 1.6, Math.sin(elapsed * 0.55) * 7.5);
    this.lightB.position.set(Math.cos(elapsed * 0.42 + Math.PI) * 8.0, -2.5 + Math.cos(elapsed * 0.7) * 1.5, Math.sin(elapsed * 0.42 + Math.PI) * 8.0);

    // 6. OrbitControls + Bas kaynaklı mikro kamera titremesi (OrbitControls'ü bozmadan)
    this.controls.autoRotateSpeed = 0.34 + audio.mid * 0.9;
    this.controls.update();

    const shakeAmp = Math.max(0, audio.bassPeak * 0.17 + Math.max(0, audio.low - 0.55) * 0.08);
    if (shakeAmp > 0.002) {
      this.shakeOffset.set(
        (Math.sin(elapsed * 58.0) + Math.cos(elapsed * 89.0)) * 0.5 * shakeAmp,
        (Math.cos(elapsed * 64.0) + Math.sin(elapsed * 97.0)) * 0.5 * shakeAmp,
        Math.sin(elapsed * 47.0) * 0.35 * shakeAmp
      );
      this.camera.position.add(this.shakeOffset);
    } else {
      this.shakeOffset.set(0, 0, 0);
    }

    this.composer.render();

    if (shakeAmp > 0.002) {
      this.camera.position.sub(this.shakeOffset);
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

  start(themeId) {
    if (this.isRecording) return;
    if (!window.MediaRecorder || !this.canvas.captureStream) {
      throw new Error("Bu tarayıcı WebM video kaydını desteklemiyor.");
    }

    const canvasStream = this.canvas.captureStream(60);
    const audioTracks = this.audioEngine.getRecordAudioTracks();
    const combinedTracks = [...canvasStream.getVideoTracks(), ...audioTracks];
    const combinedStream = new MediaStream(combinedTracks);

    const mimeType = this.pickMimeType();
    const options = mimeType
      ? { mimeType, videoBitsPerSecond: 6_000_000 }
      : { videoBitsPerSecond: 6_000_000 };

    this.chunks = [];
    this.mediaRecorder = new MediaRecorder(combinedStream, options);

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.chunks.push(event.data);
      }
    };

    this.mediaRecorder.onstop = () => {
      const blob = new Blob(this.chunks, { type: mimeType || "video/webm" });
      this.chunks = [];
      canvasStream.getTracks().forEach((t) => t.stop());

      const sizeMb = (blob.size / (1024 * 1024)).toFixed(1);
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
      const filename = `sonic-aura-${themeId}-${stamp}.webm`;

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
  sourceStatus: document.getElementById("source-status"),
  sourceStatusLabel: document.getElementById("source-status-label"),
  meterLow: document.getElementById("meter-low"),
  meterMid: document.getElementById("meter-mid"),
  meterHigh: document.getElementById("meter-high"),
  progressRow: document.getElementById("progress-row"),
  trackName: document.getElementById("track-name"),
  timeCurrent: document.getElementById("time-current"),
  timeDuration: document.getElementById("time-duration"),
  seekSlider: document.getElementById("seek-slider"),
  btnUpload: document.getElementById("btn-upload"),
  btnMic: document.getElementById("btn-mic"),
  btnDemo: document.getElementById("btn-demo"),
  btnPlay: document.getElementById("btn-play"),
  iconPlay: document.getElementById("icon-play"),
  iconPause: document.getElementById("icon-pause"),
  sensitivitySlider: document.getElementById("sensitivity-slider"),
  sensitivityValue: document.getElementById("sensitivity-value"),
  themeButtons: Array.from(document.querySelectorAll("[data-theme-btn]")),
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
function showToast(message, duration = 3000) {
  el.toast.textContent = message;
  el.toast.hidden = false;
  if (toastTimeoutId !== null) window.clearTimeout(toastTimeoutId);
  toastTimeoutId = window.setTimeout(() => {
    el.toast.hidden = true;
  }, duration);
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
    el.sourceStatusLabel.textContent = "Demo Ritim · 124 BPM";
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
  if (activeSource === "file") {
    el.trackName.textContent = fileName || "Ses Dosyası";
  }

  if (isPlaying) {
    el.welcomeHint.classList.add("is-dismissed");
  }
}

const recorder = new VideoRecorder(el.canvas, audioEngine, ({ isRecording, elapsed, savedMessage }) => {
  el.btnRecord.classList.toggle("is-recording", isRecording);
  el.btnRecord.setAttribute("aria-pressed", String(isRecording));
  el.recordingIndicator.hidden = !isRecording;
  el.recordingTimer.textContent = elapsed;
  el.recordLabel.textContent = isRecording ? `Durdur (${elapsed})` : "Video Kaydet";
  if (savedMessage) showToast(savedMessage, 4200);
});

// Theme Switcher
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

// File Upload & Drag-Drop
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
  const file = e.dataTransfer?.files?.[0];
  handleAudioFile(file);
});

// Audio Element Progress & End
el.audio.addEventListener("timeupdate", () => {
  if (audioEngine.activeSource !== "file") return;
  const dur = el.audio.duration || 0;
  const cur = el.audio.currentTime || 0;
  el.timeCurrent.textContent = formatTime(cur);
  el.timeDuration.textContent = formatTime(dur);
  if (dur > 0) {
    el.seekSlider.value = String((cur / dur) * 100);
  }
});

el.audio.addEventListener("ended", () => {
  audioEngine.isPlaying = false;
  updateUIState();
});

el.seekSlider.addEventListener("input", () => {
  const dur = el.audio.duration || 0;
  if (dur > 0) {
    el.audio.currentTime = (Number(el.seekSlider.value) / 100) * dur;
  }
});

// Demo Beat Button
el.btnDemo.addEventListener("click", async () => {
  try {
    const active = await audioEngine.toggleDemo();
    updateUIState();
    showToast(active ? "Demo Ritim başlatıldı (124 BPM)." : "Demo Ritim duraklatıldı.");
  } catch (err) {
    console.error(err);
    showToast("Ses motoru başlatılamadı.");
  }
});

// Microphone Button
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

// Play / Pause Button
el.btnPlay.addEventListener("click", async () => {
  try {
    await audioEngine.togglePlayPause();
    updateUIState();
  } catch (err) {
    console.error(err);
    showToast("Oynatma başlatılamadı.");
  }
});

// Sensitivity Slider
el.sensitivitySlider.addEventListener("input", () => {
  const val = Number(el.sensitivitySlider.value);
  audioEngine.sensitivity = val;
  el.sensitivityValue.textContent = `${val.toFixed(1)}×`;
});

// Video Recording (WebM)
el.btnRecord.addEventListener("click", async () => {
  try {
    if (recorder.isRecording) {
      recorder.stop();
    } else {
      await audioEngine.ensureContext().catch(() => {});
      recorder.start(visualizer.targetTheme.id);
      showToast("WebM video kaydı başladı…");
    }
  } catch (err) {
    console.error(err);
    showToast(err.message || "Video kaydı başlatılamadı.", 3800);
  }
});

// Fullscreen
function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {
      showToast("Tam ekran modu engellendi.");
    });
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

// Hide / Show HUD
function toggleHud(forceHidden) {
  const hidden = typeof forceHidden === "boolean"
    ? forceHidden
    : !document.body.classList.contains("hud-hidden");
  document.body.classList.toggle("hud-hidden", hidden);
}

el.btnHideHud.addEventListener("click", () => toggleHud(true));
el.btnShowHud.addEventListener("click", () => toggleHud(false));

// Keyboard Shortcuts
window.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement && e.target.type !== "range") return;

  if (e.code === "Space") {
    e.preventDefault();
    el.btnPlay.click();
  } else if (e.key === "h" || e.key === "H") {
    toggleHud();
  } else if (e.key === "f" || e.key === "F") {
    toggleFullscreen();
  } else if (e.key === "1") {
    selectTheme("cyberpunk");
  } else if (e.key === "2") {
    selectTheme("gold");
  } else if (e.key === "3") {
    selectTheme("galaxy");
  }
});

/* ==========================================================================
   8. Main Animation Loop (60+ FPS)
   ========================================================================== */

let lastTime = performance.now();
let elapsed = 0;

function animate(now) {
  requestAnimationFrame(animate);

  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  elapsed += dt;

  audioEngine.sample(dt, elapsed);
  visualizer.updateAndRender(dt, elapsed, audioEngine);

  // Canlı mini frekans göstergeleri (BAS / ORTA / TİZ)
  el.meterLow.style.height = `${Math.max(8, Math.min(100, audioEngine.low * 92))}%`;
  el.meterMid.style.height = `${Math.max(8, Math.min(100, audioEngine.mid * 92))}%`;
  el.meterHigh.style.height = `${Math.max(8, Math.min(100, audioEngine.high * 92))}%`;
}

updateUIState();
requestAnimationFrame(animate);
