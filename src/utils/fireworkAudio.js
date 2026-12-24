export class FireworkSoundEngine {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.masterGain = null;
  }

  init(audioContext) {
    if (!audioContext) return;
    if (this.ctx === audioContext && this.masterGain) return;

    this.ctx = audioContext;
    this.masterGain = this.ctx.createGain();
    // Kept intentionally faint so it blends gently behind the music
    this.masterGain.gain.value = 0.14;
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate 2 seconds of soft noise buffer for reuse (zero runtime allocation)
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Gentle pink-ish smoothing for a warm, non-harsh texture
      data[i] = (lastOut + 0.08 * white) / 1.08;
      lastOut = data[i];
      data[i] *= 2.4;
    }
    this.noiseBuffer = buffer;
  }

  createPanner(panValue = 0) {
    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.85, Math.min(0.85, panValue));
      panner.connect(this.masterGain);
      return panner;
    }
    return this.masterGain;
  }

  // Soft rising air-whoosh as the shell climbs toward the sky
  playLaunch(durationSec = 1.0, pan = 0) {
    if (!this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const dest = this.createPanner(pan);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(980, now + durationSec * 0.85);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + durationSec * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    src.start(now, Math.random() * 0.5, durationSec);
  }

  // Warm, muted distant pop + delicate shimmer crackle at the apex
  playPop(pan = 0) {
    if (!this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const dest = this.createPanner(pan);

    // 1. Soft low-end pressure thump
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.24);

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.45, now + 0.014);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(subGain);
    subGain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.3);

    // 2. Muffled air-burst pop
    const burst = this.ctx.createBufferSource();
    burst.buffer = this.noiseBuffer;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(920, now);
    lp.frequency.exponentialRampToValueAtTime(240, now + 0.45);

    const burstGain = this.ctx.createGain();
    burstGain.gain.setValueAtTime(0.001, now);
    burstGain.gain.linearRampToValueAtTime(0.55, now + 0.018);
    burstGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);

    burst.connect(lp);
    lp.connect(burstGain);
    burstGain.connect(dest);
    burst.start(now, Math.random() * 0.4, 0.55);

    // 3. Faint distant sparkle crackles after the pop
    for (let i = 0; i < 4; i++) {
      const delay = 0.14 + i * 0.09 + Math.random() * 0.06;
      const crackle = this.ctx.createBufferSource();
      crackle.buffer = this.noiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1800 + Math.random() * 1400;
      bp.Q.value = 4.5;

      const cGain = this.ctx.createGain();
      cGain.gain.setValueAtTime(0.0001, now + delay);
      cGain.gain.linearRampToValueAtTime(0.11, now + delay + 0.01);
      cGain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.08);

      crackle.connect(bp);
      bp.connect(cGain);
      cGain.connect(dest);
      crackle.start(now + delay, Math.random(), 0.09);
    }
  }
}