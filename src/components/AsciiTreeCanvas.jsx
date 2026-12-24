import { useEffect, useRef } from 'react';
import { FireworkSoundEngine } from '../utils/fireworkAudio';

const ASCII_RAMP = ' .:-=+*#%W@';

const PALETTES = [
  ['#fde047', '#f59e0b', '#fffbeb'],
  ['#4ade80', '#22c55e', '#fef08a'],
  ['#fb7185', '#f43f5e', '#fde047'],
  ['#7dd3fc', '#fde047', '#ffffff'],
];

// Pre-render soft radial glow sprites once so canvas never runs expensive shadowBlur per frame
function createGlowSpriteMap() {
  const colors = [
    '#fde047',
    '#f59e0b',
    '#fffbeb',
    '#4ade80',
    '#22c55e',
    '#fef08a',
    '#fb7185',
    '#f43f5e',
    '#7dd3fc',
    '#ffffff',
  ];
  const map = {};
  const size = 32;
  const half = size / 2;

  for (const hex of colors) {
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');

    const grad = octx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.25, hex);
    grad.addColorStop(0.6, `${hex}66`);
    grad.addColorStop(1, `${hex}00`);

    octx.fillStyle = grad;
    octx.fillRect(0, 0, size, size);
    map[hex] = off;
  }
  return map;
}

function buildTreePointCloud() {
  const points = [];

  // 1. Tiered 3D Pine Cone
  const branchCount = 3100;
  for (let i = 0; i < branchCount; i++) {
    const normY = Math.pow(Math.random(), 0.88);
    const y = -1.12 + normY * 2.02;
    const tierWave = (normY * 7.5) % 1;
    const tierEnvelope = 0.68 + 0.32 * Math.pow(tierWave, 0.75);
    const maxR = (0.04 + normY * 0.86) * tierEnvelope;

    const theta = Math.random() * Math.PI * 2;
    const shellBias = 0.45 + 0.55 * Math.pow(Math.random(), 0.45);
    const r = maxR * shellBias;

    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;

    const spiralA = Math.sin(theta * 2 + normY * 19);
    const spiralB = Math.sin(theta * 2 + normY * 19 + Math.PI);
    let kind = 'pine';
    if (shellBias > 0.86 && spiralA > 0.91) kind = 'garland_red';
    else if (shellBias > 0.86 && spiralB > 0.92) kind = 'garland_gold';

    points.push({ x, y, z, kind, phase: Math.random() * Math.PI * 2 });
  }

  // 2. Ornament Lights
  const lightCount = 88;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < lightCount; i++) {
    const normY = 0.08 + (i / lightCount) * 0.88;
    const y = -1.12 + normY * 2.02;
    const tierWave = (normY * 7.5) % 1;
    const tierEnvelope = 0.7 + 0.3 * Math.pow(tierWave, 0.75);
    const r = (0.06 + normY * 0.88) * tierEnvelope;
    const theta = i * goldenAngle;

    points.push({
      x: Math.cos(theta) * r,
      y,
      z: Math.sin(theta) * r,
      kind: i % 3 === 0 ? 'light_red' : 'light_warm',
      phase: i * 0.7,
    });
  }

  // 3. Star Topper
  for (let i = 0; i < 105; i++) {
    const a = (i / 105) * Math.PI * 2;
    const spike = i % 2 === 0 ? 0.15 : 0.06;
    points.push({
      x: Math.cos(a) * spike,
      y: -1.24 + Math.sin(a) * spike,
      z: (Math.random() - 0.5) * 0.05,
      kind: 'star',
      phase: i * 0.2,
    });
  }

  // 4. Wrapped Gift Boxes at the Base
  const boxes = [
    { cx: -0.42, cz: 0.28, w: 0.26, h: 0.22, d: 0.26, box: 'gift_red', rib: 'gift_gold' },
    { cx: 0.38, cz: 0.32, w: 0.28, h: 0.24, d: 0.24, box: 'gift_green', rib: 'gift_red' },
    { cx: 0.04, cz: 0.48, w: 0.24, h: 0.18, d: 0.22, box: 'gift_gold', rib: 'gift_red' },
    { cx: -0.18, cz: -0.36, w: 0.25, h: 0.2, d: 0.25, box: 'gift_red', rib: 'gift_gold' },
    { cx: 0.32, cz: -0.3, w: 0.22, h: 0.19, d: 0.22, box: 'gift_green', rib: 'gift_gold' },
  ];

  for (const b of boxes) {
    for (let i = 0; i < 90; i++) {
      const face = i % 5;
      const u = (Math.random() - 0.5) * b.w;
      const v = (Math.random() - 0.5) * b.h;
      const w = (Math.random() - 0.5) * b.d;
      let lx = u;
      let ly = v;
      let lz = w;
      if (face === 0) ly = -b.h * 0.5;
      else if (face === 1) lz = b.d * 0.5;
      else if (face === 2) lz = -b.d * 0.5;
      else if (face === 3) lx = b.w * 0.5;
      else lx = -b.w * 0.5;

      const isRibbon = Math.abs(lx) < 0.032 || Math.abs(lz) < 0.032;
      points.push({
        x: b.cx + lx,
        y: 1.03 + ly,
        z: b.cz + lz,
        kind: isRibbon ? b.rib : b.box,
        phase: i * 0.1,
      });
    }
  }

  return points;
}

export default function AsciiTreeCanvas({
  audioCtxRef,
  analyserRef,
  isPlaying,
  hasAudio,
  buildProgress,
  fireworksActive,
  restartSignal,
  vocalEnergyRef,
  heroRef,
}) {
  const canvasRef = useRef(null);
  const progressRef = useRef(buildProgress);
  const fireworksActiveRef = useRef(fireworksActive);
  const isPlayingRef = useRef(isPlaying);
  const hasAudioRef = useRef(hasAudio);

  progressRef.current = buildProgress;
  fireworksActiveRef.current = fireworksActive;
  isPlayingRef.current = isPlaying;
  hasAudioRef.current = hasAudio;

  const shellsRef = useRef([]);
  const sparksRef = useRef([]);
  const nextLaunchAtRef = useRef(0);
  const volleyIndexRef = useRef(0);
  const soundEngineRef = useRef(null);

  if (!soundEngineRef.current) {
    soundEngineRef.current = new FireworkSoundEngine();
  }

  // Clear shells & sparks cleanly when song restarts
  useEffect(() => {
    shellsRef.current = [];
    sparksRef.current = [];
    nextLaunchAtRef.current = 0;
    volleyIndexRef.current = 0;
  }, [restartSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { alpha: false });
    let animId;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const glowSprites = createGlowSpriteMap();
    const treePoints = buildTreePointCloud();

    const stars = Array.from({ length: 140 }, () => ({
      x: Math.random(),
      y: Math.random(),
      char: Math.random() > 0.42 ? '+' : '.',
      phase: Math.random() * Math.PI * 2,
      speed: 0.001 + Math.random() * 0.002,
    }));

    // Launch a graceful rising firework shell that arcs smoothly to an apex and pops
    const launchShell = (w, h) => {
      const targets = [
        { tx: 0.28, ty: 0.24 },
        { tx: 0.72, ty: 0.22 },
        { tx: 0.50, ty: 0.18 },
        { tx: 0.22, ty: 0.31 },
        { tx: 0.78, ty: 0.29 },
        { tx: 0.38, ty: 0.21 },
        { tx: 0.62, ty: 0.25 },
      ];
      const spot = targets[volleyIndexRef.current % targets.length];
      const palette = PALETTES[volleyIndexRef.current % PALETTES.length];
      volleyIndexRef.current += 1;

      const targetX = w * (spot.tx + (Math.random() - 0.5) * 0.04);
      const targetY = h * (spot.ty + (Math.random() - 0.5) * 0.04);
      const startX = targetX + (Math.random() - 0.5) * 90;
      const startY = h * 0.84;
      const flightDuration = 0.92; // Smooth ~0.92s climb before pop

      const pan = (targetX / w) * 2 - 1;
      if (audioCtxRef.current) {
        soundEngineRef.current.init(audioCtxRef.current);
        soundEngineRef.current.playLaunch(flightDuration, pan);
      }

      shellsRef.current.push({
        startX,
        startY,
        targetX,
        targetY,
        x: startX,
        y: startY,
        prevX: startX,
        prevY: startY,
        elapsed: 0,
        duration: flightDuration,
        palette,
        pan,
      });
    };

    // Pop the shell into a silky radial burst of glowing sparks
    const popShell = (shell) => {
      if (audioCtxRef.current) {
        soundEngineRef.current.init(audioCtxRef.current);
        soundEngineRef.current.playPop(shell.pan);
      }

      // Central flash spark
      sparksRef.current.push({
        x: shell.targetX,
        y: shell.targetY,
        prevX: shell.targetX,
        prevY: shell.targetY,
        vx: 0,
        vy: 0,
        age: 0,
        maxAge: 0.28,
        size: 36,
        color: '#fffbeb',
        isFlash: true,
      });

      // Outer symmetric chrysanthemum ring + inner gold core ring
      const outerCount = 56;
      for (let i = 0; i < outerCount; i++) {
        const angle = (Math.PI * 2 * i) / outerCount + (Math.random() - 0.5) * 0.05;
        const speed = 155 + (Math.random() - 0.5) * 28;
        sparksRef.current.push({
          x: shell.targetX,
          y: shell.targetY,
          prevX: shell.targetX,
          prevY: shell.targetY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          age: 0,
          maxAge: 1.65 + Math.random() * 0.45,
          size: 11 + Math.random() * 4,
          color: shell.palette[i % shell.palette.length],
          isFlash: false,
        });
      }

      const innerCount = 24;
      for (let i = 0; i < innerCount; i++) {
        const angle = (Math.PI * 2 * i) / innerCount;
        const speed = 78 + (Math.random() - 0.5) * 16;
        sparksRef.current.push({
          x: shell.targetX,
          y: shell.targetY,
          prevX: shell.targetX,
          prevY: shell.targetY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          age: 0,
          maxAge: 1.35 + Math.random() * 0.35,
          size: 9 + Math.random() * 3,
          color: '#fef08a',
          isFlash: false,
        });
      }
    };

    const freqData = new Uint8Array(128);
    let rotation = 0;
    let smoothBass = 0;
    let smoothMid = 0;
    let smoothHigh = 0;
    let lastFrameTime = performance.now();

    const render = (now) => {
      animId = requestAnimationFrame(render);

      // Clamped delta-time (in seconds) for rock-solid smooth motion at any refresh rate
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      let rawBass = 0;
      let rawMid = 0;
      let rawHigh = 0;
      if (analyserRef.current && isPlayingRef.current) {
        analyserRef.current.getByteFrequencyData(freqData);
        for (let i = 0; i < 12; i++) rawBass += freqData[i];
        for (let i = 12; i < 40; i++) rawMid += freqData[i];
        for (let i = 40; i < 88; i++) rawHigh += freqData[i];
        rawBass /= 12 * 255;
        rawMid /= 28 * 255;
        rawHigh /= 48 * 255;
      } else {
        rawBass = (Math.sin(now * 0.0018) + 1) * 0.04;
        rawHigh = (Math.cos(now * 0.0022) + 1) * 0.04;
      }

      const blend = 1 - Math.exp(-dt * 12);
      smoothBass += (rawBass - smoothBass) * blend;
      smoothMid += (rawMid - smoothMid) * blend;
      smoothHigh += (rawHigh - smoothHigh) * blend;

      if (vocalEnergyRef) {
        vocalEnergyRef.current = smoothMid;
      }

      // Direct lightweight DOM glow update on MERRY CHRISTMAS (no React re-render)
      if (heroRef?.current && progressRef.current >= 0.95) {
        const glow = Math.round(14 + smoothBass * 24);
        heroRef.current.style.textShadow = `0 0 ${glow}px rgba(253, 224, 71, ${(0.32 + smoothBass * 0.48).toFixed(2)}), 0 0 ${glow * 1.7}px rgba(34, 197, 94, 0.28)`;
      }

      // Smooth frame-rate-independent 3D rotation
      rotation += dt * (0.24 + smoothBass * 0.28);

      // Schedule smooth, steady firework launches once the tree has finished climbing
      if (fireworksActiveRef.current && isPlayingRef.current) {
        if (nextLaunchAtRef.current === 0) {
          nextLaunchAtRef.current = now;
        }
        if (now >= nextLaunchAtRef.current) {
          launchShell(width, height);
          nextLaunchAtRef.current = now + 1750;
        }
      }

      // Clear deep night sky
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#030507';
      ctx.fillRect(0, 0, width, height);

      // Soft ambient glow behind tree
      const centerX = width * 0.5;
      const centerY = height * 0.46;
      const aura = ctx.createRadialGradient(
        centerX,
        centerY,
        15,
        centerX,
        centerY,
        Math.min(width, height) * (0.36 + smoothBass * 0.11)
      );
      aura.addColorStop(0, `rgba(34, 197, 94, ${(0.07 + smoothBass * 0.09).toFixed(3)})`);
      aura.addColorStop(0.55, `rgba(245, 158, 11, ${(0.04 + smoothHigh * 0.06).toFixed(3)})`);
      aura.addColorStop(1, 'rgba(3, 5, 7, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, width, height);

      // Twinkling '+' and '.' starfield
      ctx.font = '600 11px "JetBrains Mono", monospace';
      for (const s of stars) {
        const twinkle = 0.2 + 0.8 * ((Math.sin(now * s.speed + s.phase) + 1) * 0.5);
        ctx.fillStyle = `rgba(203, 213, 225, ${(twinkle * (0.42 + smoothHigh * 0.35)).toFixed(2)})`;
        ctx.fillText(s.char, s.x * width, s.y * height);
      }

      // Bottom-to-top tree generation frontier
      const prog = hasAudioRef.current
        ? Math.min(1, Math.max(0, progressRef.current))
        : 0.14;
      const minY = -1.38;
      const maxY = 1.18;
      const frontierY = maxY - prog * (maxY - minY);

      const cellW = 7;
      const cellH = 11;
      const cols = Math.floor(width / cellW);
      const rows = Math.floor(height / cellH);
      const totalCells = cols * rows;

      const zBuf = new Float32Array(totalCells);
      zBuf.fill(999);
      const charBuf = new Array(totalCells);
      const colorBuf = new Array(totalCells);

      const cosA = Math.cos(rotation);
      const sinA = Math.sin(rotation);
      const scaleBase = Math.min(width * 0.41, height * 0.31) * (1 + smoothBass * 0.035);

      for (let i = 0; i < treePoints.length; i++) {
        const p = treePoints[i];
        if (p.y < frontierY) continue;

        const rx = p.x * cosA - p.z * sinA;
        const rz = p.x * sinA + p.z * cosA;

        const perspective = 3.1 / (3.1 + rz + 1.8);
        const sx = centerX + rx * perspective * scaleBase;
        const sy = centerY + p.y * perspective * scaleBase;

        const col = Math.floor(sx / cellW);
        const row = Math.floor(sy / cellH);
        if (col < 0 || col >= cols || row < 0 || row >= rows) continue;

        const idx = row * cols + col;
        if (rz >= zBuf[idx]) continue;
        zBuf[idx] = rz;

        const depthNorm = Math.min(1, Math.max(0, (1.1 - rz) / 2.2));
        const rampIdx = Math.min(
          ASCII_RAMP.length - 1,
          Math.max(1, Math.floor(depthNorm * (ASCII_RAMP.length - 1)))
        );

        let ch = ASCII_RAMP[rampIdx];
        let color = '#22c55e';

        const distFromFrontier = p.y - frontierY;
        if (hasAudioRef.current && prog < 0.995 && distFromFrontier < 0.13) {
          ch = distFromFrontier < 0.055 ? '✦' : '*';
          color = '#fef08a';
        } else if (p.kind === 'pine') {
          color =
            depthNorm > 0.68
              ? '#4ade80'
              : depthNorm > 0.38
              ? '#22c55e'
              : '#15803d';
        } else if (p.kind === 'garland_red') {
          ch = '@';
          color = '#ef4444';
        } else if (p.kind === 'garland_gold') {
          ch = '%';
          color = '#fbbf24';
        } else if (p.kind === 'light_warm' || p.kind === 'light_red') {
          const pulse = (Math.sin(now * 0.0045 + p.phase) + 1) * 0.5 + smoothBass * 0.6;
          ch = pulse > 0.85 ? '@' : '0';
          color = p.kind === 'light_red' ? '#ff4d6d' : '#fef08a';
        } else if (p.kind === 'star') {
          ch = '*';
          color = '#fde047';
        } else if (p.kind === 'gift_red') {
          ch = '#';
          color = '#ef4444';
        } else if (p.kind === 'gift_green') {
          ch = 'W';
          color = '#10b981';
        } else if (p.kind === 'gift_gold') {
          ch = '+';
          color = '#facc15';
        }

        charBuf[idx] = ch;
        colorBuf[idx] = color;
      }

      // Fast single-pass ASCII character draw (zero shadowBlur overhead)
      ctx.font = '700 11px "JetBrains Mono", monospace';
      for (let r = 0; r < rows; r++) {
        const yPos = r * cellH + 9;
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          const ch = charBuf[idx];
          if (!ch) continue;
          ctx.fillStyle = colorBuf[idx];
          ctx.fillText(ch, c * cellW, yPos);
        }
      }

      // Render smooth additive fireworks (rising shells + radial pop bursts)
      ctx.globalCompositeOperation = 'lighter';

      // 1. Rising shells decelerating smoothly toward their apex
      let writeShell = 0;
      for (let i = 0; i < shellsRef.current.length; i++) {
        const sh = shellsRef.current[i];
        sh.elapsed += dt;
        const t = Math.min(1, sh.elapsed / sh.duration);
        // Cubic ease-out so the shell glides smoothly and slows down right before popping
        const ease = 1 - Math.pow(1 - t, 3);

        sh.prevX = sh.x;
        sh.prevY = sh.y;
        sh.x = sh.startX + (sh.targetX - sh.startX) * ease;
        sh.y = sh.startY + (sh.targetY - sh.startY) * ease;

        // Rising golden tail
        ctx.globalAlpha = 0.75 * (1 - t * 0.3);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sh.prevX, sh.prevY);
        ctx.lineTo(sh.x, sh.y);
        ctx.stroke();

        const sprite = glowSprites['#fffbeb'];
        if (sprite) {
          ctx.drawImage(sprite, sh.x - 7, sh.y - 7, 14, 14);
        }

        if (t >= 1) {
          popShell(sh);
        } else {
          shellsRef.current[writeShell++] = sh;
        }
      }
      shellsRef.current.length = writeShell;

      // 2. Radial pop sparks with exponential air drag & smooth fade
      const drag = Math.pow(0.24, dt);
      let writeSpark = 0;
      for (let i = 0; i < sparksRef.current.length; i++) {
        const sp = sparksRef.current[i];
        sp.age += dt;
        if (sp.age >= sp.maxAge) continue;

        sp.prevX = sp.x;
        sp.prevY = sp.y;

        if (!sp.isFlash) {
          sp.vx *= drag;
          sp.vy = sp.vy * drag + 26 * dt; // Soft willow drift
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
        }

        const lifeRatio = sp.age / sp.maxAge;
        // Smooth fade-out curve (holds bright briefly after pop, then dissolves cleanly)
        const alpha = Math.pow(1 - lifeRatio, 1.65);

        if (!sp.isFlash) {
          ctx.globalAlpha = alpha * 0.55;
          ctx.strokeStyle = sp.color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(sp.prevX, sp.prevY);
          ctx.lineTo(sp.x, sp.y);
          ctx.stroke();
        }

        const sprite = glowSprites[sp.color] || glowSprites['#fde047'];
        const drawSize = sp.isFlash
          ? sp.size * (1 + lifeRatio * 1.6)
          : sp.size * (1 - lifeRatio * 0.35);

        ctx.globalAlpha = alpha;
        ctx.drawImage(
          sprite,
          sp.x - drawSize * 0.5,
          sp.y - drawSize * 0.5,
          drawSize,
          drawSize
        );

        sparksRef.current[writeSpark++] = sp;
      }
      sparksRef.current.length = writeSpark;

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
    };
  }, [analyserRef, audioCtxRef, heroRef, vocalEnergyRef]);

  return <canvas ref={canvasRef} className="ascii-canvas" />;
}