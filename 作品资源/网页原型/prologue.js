// 画中墨粒：流动画卷 → 景物化字 → 旋涡凝墨 → 坠落震印。首页保留交互墨迹。
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
  const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOutExpo = t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const makeRng = seed => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  const FONT = 'YibiKai,KaiTi,STKaiti,FangSong,serif';
  const INK_COLOR = '#19221e';
  const RED_COLOR = '#a33324';

  // Monumental cinnabar seal: 「一笔之间」 (traditional right-to-left, top-to-bottom)
  let sealStampCanvas = null;
  function getSealStamp() {
    if (sealStampCanvas) return sealStampCanvas;
    const size = 320;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const rng = makeRng(88421);

    g.fillStyle = '#a33324';
    g.beginPath();
    g.roundRect(14, 14, size - 28, size - 28, 12);
    g.fill();

    g.strokeStyle = '#f7efe1';
    g.lineWidth = 6;
    g.strokeRect(28, 28, size - 56, size - 56);

    g.strokeStyle = 'rgba(247,239,225,0.32)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(size / 2, 34);
    g.lineTo(size / 2, size - 34);
    g.moveTo(34, size / 2);
    g.lineTo(size - 34, size / 2);
    g.stroke();

    g.fillStyle = '#f8f0e2';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 94px ' + FONT;
    const cells = [
      ['一', size * 0.69, size * 0.32],
      ['笔', size * 0.69, size * 0.69],
      ['之', size * 0.31, size * 0.32],
      ['间', size * 0.31, size * 0.69]
    ];
    for (const [ch, x, y] of cells) {
      g.save();
      g.translate(x, y);
      g.scale(0.92, 1.06);
      g.fillText(ch, 0, 2);
      g.restore();
    }

    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 48; i++) {
      const side = i % 4;
      let x = 0, y = 0;
      if (side === 0) { x = 14 + rng() * (size - 28); y = 14 + rng() * 6; }
      else if (side === 1) { x = 14 + rng() * (size - 28); y = size - 14 - rng() * 6; }
      else if (side === 2) { x = 14 + rng() * 6; y = 14 + rng() * (size - 28); }
      else { x = size - 14 - rng() * 6; y = 14 + rng() * (size - 28); }
      g.beginPath();
      g.ellipse(x, y, 2 + rng() * 6, 1.5 + rng() * 3.5, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }

    for (let i = 0; i < 520; i++) {
      const x = 18 + rng() * (size - 36);
      const y = 18 + rng() * (size - 36);
      g.globalAlpha = 0.14 + rng() * 0.42;
      g.beginPath();
      g.arc(x, y, 0.5 + rng() * 1.9, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;

    sealStampCanvas = c;
    return c;
  }

  // Four scenery-to-character groups with staggered depth, floating cadence, and gentle 3D tilt.
  const GLYPH_GROUPS = [
    { ch: '山', ox: 36, oy: -82, size: 192, depthZ: 0.78, inkMul: 0.88, floatAmp: 7, rotAmp: 0.048, yawAmp: 0.15, phase: 0.3, morphStart: 0.285, morphDur: 0.145 },
    { ch: '木', ox: -255, oy: -18, size: 164, depthZ: 1.08, inkMul: 1.00, floatAmp: 10, rotAmp: 0.068, yawAmp: 0.22, phase: 1.8, morphStart: 0.305, morphDur: 0.145 },
    { ch: '川', ox: -38, oy: 118, size: 156, depthZ: 0.92, inkMul: 0.93, floatAmp: 8, rotAmp: 0.056, yawAmp: 0.18, phase: 3.2, morphStart: 0.325, morphDur: 0.145 },
    { ch: '舟', ox: 242, oy: 74, size: 138, depthZ: 1.02, inkMul: 0.98, floatAmp: 11, rotAmp: 0.082, yawAmp: 0.25, phase: 4.7, morphStart: 0.342, morphDur: 0.140 }
  ];

  // Sample crisp calligraphic glyph coordinates from the loaded YibiKai font.
  function sampleGlyphTargets(ch, count, rng) {
    const dim = 160;
    const off = document.createElement('canvas');
    off.width = dim;
    off.height = dim;
    const g = off.getContext('2d');
    g.clearRect(0, 0, dim, dim);
    g.fillStyle = '#000';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `500 124px ${FONT}`;
    g.fillText(ch, dim / 2, dim / 2 + 4);
    const data = g.getImageData(0, 0, dim, dim).data;
    const pool = [];
    let minX = dim, maxX = 0, minY = dim, maxY = 0;
    for (let y = 0; y < dim; y++) {
      for (let x = 0; x < dim; x++) {
        const a = data[(y * dim + x) * 4 + 3];
        if (a > 38) {
          pool.push({ x, y, a: a / 255 });
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (!pool.length) {
      return Array.from({ length: count }, () => ({ gx: (rng() - 0.5) * 0.5, gy: (rng() - 0.5) * 0.5, ga: 0.8 }));
    }
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const span = Math.max(1, Math.max(maxX - minX, maxY - minY));
    const sampled = [];
    for (let i = 0; i < count; i++) {
      const idx = Math.floor((i / count) * pool.length + rng() * Math.max(1, pool.length / count)) % pool.length;
      const pt = pool[idx];
      sampled.push({
        gx: (pt.x - cx + (rng() - 0.5) * 0.85) / span,
        gy: (pt.y - cy + (rng() - 0.5) * 0.85) / span,
        ga: pt.a
      });
    }
    // Sort in vertical ribbons (left→right, top→bottom) so contours map naturally without chaotic crossings.
    sampled.sort((a, b) => {
      const ba = Math.floor((a.gx + 0.55) * 14);
      const bb = Math.floor((b.gx + 0.55) * 14);
      return ba !== bb ? ba - bb : a.gy - b.gy;
    });
    return sampled;
  }

  // Build scenery ink grains grouped by element (山/木/川/舟) and paired along contours to their target characters.
  function buildOpeningScene() {
    const raw = window.YibiOpeningInk || [];
    const rng = makeRng(9147);
    const mobile = innerWidth < 620;
    const skipStep = mobile ? 3 : 2;
    const buckets = [[], [], [], []]; // 0:山(d=0,1), 1:木(d=3), 2:川(d=2), 3:舟(d=4)
    const counters = [0, 0, 0, 0];

    for (let i = 0; i < raw.length; i += 4) {
      const x = raw[i], y = raw[i + 1], rawTone = raw[i + 2], depth = raw[i + 3];
      const group = depth <= 1 ? 0 : depth === 3 ? 1 : depth === 2 ? 2 : 3;
      const idx = counters[group]++;
      // Keep boat (group 3) dense so 「舟」 is crisp and legible on all viewports.
      if (group !== 3 && idx % skipStep !== 0) continue;

      const tone = Math.pow(rawTone / 255, 0.66);
      const copies = group === 3 ? (mobile ? 1 : 2) : 1;
      for (let c = 0; c < copies; c++) {
        const jx = c === 0 ? 0 : (rng() - 0.5) * 2.4;
        const jy = c === 0 ? 0 : (rng() - 0.5) * 2.4;
        buckets[group].push({
          x: x + jx,
          y: y + jy,
          tone,
          depth,
          group,
          r: (0.28 + 0.78 * Math.pow(tone, 1.12)) * (0.72 + rng() * 0.52),
          phase: rng() * Math.PI * 2,
          delay: rng() * 0.085,
          spread: rng(),
          level: Math.min(11, Math.floor(tone * 12)),
          gx: 0,
          gy: 0,
          gLevel: 9,
          arcSign: rng() < 0.5 ? -1 : 1,
          arcBow: 18 + rng() * 54,
          peelDelay: 0,
          pullDelay: 0
        });
      }
    }

    const dots = [];
    for (let g = 0; g < 4; g++) {
      const list = buckets[g];
      if (!list.length) continue;
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      for (const p of list) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      const spanX = Math.max(1, maxX - minX);
      const spanY = Math.max(1, maxY - minY);
      const gcx = (minX + maxX) * 0.5;
      const gcy = (minY + maxY) * 0.5;

      // Sort scenery particles by the same ribbon order as the target character so particles peel along contours.
      list.sort((a, b) => {
        const ba = Math.floor(((a.x - minX) / spanX) * 14);
        const bb = Math.floor(((b.x - minX) / spanX) * 14);
        return ba !== bb ? ba - bb : a.y - b.y;
      });

      const targets = sampleGlyphTargets(GLYPH_GROUPS[g].ch, list.length, rng);
      const maxDist = Math.hypot(spanX * 0.5, spanY * 0.5) || 1;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        const tgt = targets[i];
        p.gx = tgt.gx;
        p.gy = tgt.gy;
        const gTone = clamp(0.55 + tgt.ga * 0.45 * GLYPH_GROUPS[g].inkMul, 0.25, 1);
        p.gLevel = Math.min(11, Math.floor(gTone * 12));
        // Outer contour grains detach first so the glyph visibly grows from the scenery silhouette.
        const edgeDist = clamp(Math.hypot(p.x - gcx, p.y - gcy) / maxDist, 0, 1);
        p.peelDelay = clamp((1 - edgeDist) * 0.24 + rng() * 0.08, 0, 0.32);
        // Outer glyph edges get tugged toward the center first during Act 3.
        const glyphDist = clamp(Math.hypot(p.gx, p.gy) * 1.45, 0, 1);
        p.pullDelay = clamp((1 - glyphDist) * 0.22 + rng() * 0.08, 0, 0.3);
        dots.push(p);
      }
    }

    // Ambient stray ink grains drifting outside/around the painting to give space and momentum.
    const strayCount = mobile ? 180 : 360;
    const strays = Array.from({ length: strayCount }, () => {
      const near = rng() > 0.52;
      const tone = near ? 0.38 + rng() * 0.52 : 0.14 + rng() * 0.30;
      return {
        nx: rng() * 1.24 - 0.12,
        ny: rng() * 1.16 - 0.08,
        vx: (near ? 0.055 : 0.018) * (0.65 + rng() * 0.8),
        vy: (rng() - 0.5) * 0.025,
        r: (near ? 0.55 + rng() * 1.15 : 0.3 + rng() * 0.65),
        phase: rng() * Math.PI * 2,
        level: Math.min(11, Math.floor(tone * 12)),
        spread: rng(),
        pullDelay: rng() * 0.18
      };
    });

    return { dots, strays };
  }

  // Draw a dense, weighty black ink drop (capable of sagging under tension or elongating while falling).
  function drawInkDrop(ctx, x, y, rx, ry, tailLen, alpha) {
    if (alpha <= 0.005 || rx <= 0.2 || ry <= 0.2) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;

    // Tight elliptical wet-ink aura around the drop belly (never balloons into a gray circle when stretched)
    const haloR = rx * 1.95;
    const halo = ctx.createRadialGradient(0, ry * 0.22, rx * 0.2, 0, ry * 0.22, haloR);
    halo.addColorStop(0, 'rgba(18,24,21,0.18)');
    halo.addColorStop(1, 'rgba(18,24,21,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, ry * 0.22, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Teardrop / falling-drop silhouette
    ctx.beginPath();
    ctx.moveTo(0, -ry - tailLen);
    ctx.bezierCurveTo(rx * 0.42, -ry * 0.55 - tailLen * 0.35, rx * 1.05, -ry * 0.05, rx, ry * 0.28);
    ctx.bezierCurveTo(rx * 0.96, ry * 0.92, rx * 0.48, ry * 1.06, 0, ry * 1.06);
    ctx.bezierCurveTo(-rx * 0.48, ry * 1.06, -rx * 0.96, ry * 0.92, -rx, ry * 0.28);
    ctx.bezierCurveTo(-rx * 1.05, -ry * 0.05, -rx * 0.42, -ry * 0.55 - tailLen * 0.35, 0, -ry - tailLen);
    ctx.closePath();

    const bodyGrad = ctx.createRadialGradient(-rx * 0.24, -ry * 0.12, rx * 0.08, 0, ry * 0.2, Math.max(rx, ry) * 1.15);
    bodyGrad.addColorStop(0, '#2a342f');
    bodyGrad.addColorStop(0.45, '#141b18');
    bodyGrad.addColorStop(1, '#0b0f0d');
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.restore();
  }

  const prologueEl = $('prologue');
  const pCanvas = $('prologueCanvas');
  const pCtx = pCanvas ? pCanvas.getContext('2d') : null;
  const pLine = $('prologueLine');
  const pSub = $('prologueSub');
  const skipBtn = $('skipPrologue');
  let prologueRaf = 0;
  let prologueActive = false;
  let openingRun = 0;

  function triggerHomeEntrance() {
    const home = $('home');
    if (!home) return;
    home.classList.remove('home-entering');
    void home.offsetWidth;
    home.classList.add('home-entering');
    startHomeInkField();
  }

  function endPrologue() {
    openingRun++;
    prologueActive = false;
    cancelAnimationFrame(prologueRaf);
    if (prologueEl) {
      prologueEl.classList.add('done');
      prologueEl.style.opacity = '';
      prologueEl.style.clipPath = '';
    }
    triggerHomeEntrance();
  }

  async function runPrologue(force = false) {
    if (!prologueEl || !pCtx) return;
    cancelAnimationFrame(prologueRaf);
    const run = ++openingRun;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      endPrologue();
      return;
    }
    prologueActive = true;
    prologueEl.classList.remove('done');
    prologueEl.style.opacity = '';
    if (skipBtn) { skipBtn.style.opacity = ''; skipBtn.style.pointerEvents = ''; }
    pLine?.classList.remove('show');
    pSub?.classList.remove('show');

    // Wait for the local calligraphy font before sampling glyphs & caching the seal.
    await Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 650))]);
    if (run !== openingRun) return;

    sealStampCanvas = null;
    const stamp = getSealStamp();
    const { dots, strays } = buildOpeningScene();
    const rng = makeRng(719);

    // Red + black pigment grains bursting from the seal perimeter on impact.
    const dustCount = innerWidth < 620 ? 1100 : 2000;
    const dust = Array.from({ length: dustCount }, () => {
      const red = rng() > 0.30; // ~70% cinnabar red, ~30% deep ink black
      const coarse = rng() > 0.88;
      return {
        a: rng() * Math.PI * 2,
        speed: (coarse ? 0.08 + rng() * 0.24 : 0.14 + rng() * 0.62),
        r: coarse ? (0.85 + rng() * 1.1) : (0.24 + rng() * 0.68),
        level: Math.floor(rng() * 10),
        red,
        streak: rng() > 0.72,
        gravity: 10 + rng() * 22
      };
    });

    // Tiny droplets shed behind the plunging ink drop.
    const wakeDrops = Array.from({ length: 14 }, (_, i) => ({
      offset: (i + 1) / 14,
      jx: (rng() - 0.5) * 8,
      r: 0.9 + rng() * 2.1
    }));

    let w = 0, h = 0, dpr = 1;
    const total = 7400; // 7.4s cinematic 4-act sequence
    const IMPACT_T = 0.834;
    let start = performance.now(), last = start;

    function frame(now) {
      if (!prologueActive || run !== openingRun) return;
      if (document.hidden) {
        start += now - last;
        last = now;
        prologueRaf = requestAnimationFrame(frame);
        return;
      }
      last = now;

      if (w !== innerWidth || h !== innerHeight) {
        w = innerWidth;
        h = innerHeight;
        dpr = Math.min(2, devicePixelRatio || 1);
        pCanvas.width = Math.round(w * dpr);
        pCanvas.height = Math.round(h * dpr);
        pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      const t = clamp((now - start) / total, 0, 1);
      const cx = w * 0.5;
      const cy = h * 0.48;
      const sceneScale = Math.min(w / 1020, h / 690);
      const dropY0 = cy - clamp(h * 0.20, 92, 160);
      const hit = (t - IMPACT_T) * total;

      pCtx.clearRect(0, 0, w, h);
      pCtx.save();

      // Act 4 impact shake: sharp snap on hit, damps dryly and quickly (~180ms).
      if (hit >= 0 && hit < 190) {
        const env = Math.exp(-hit / 34) * Math.min(w, h) * 0.022;
        pCtx.translate(Math.cos(hit * 0.19) * env, Math.sin(hit * 0.24) * env * 0.78);
      }

      // ---------------------------------------------------------------------
      // ACT 1 (0.00–0.30): Flowing Ink Landscape (画在流动)
      // ACT 2 (0.285–0.58): Scenery Morphs into 山/木/川/舟 (景物各自化成字)
      // ACT 3 (0.58–0.732): Swirling Pull with Ink Tails into Center (吸向一处)
      // ---------------------------------------------------------------------
      if (t < 0.742) {
        const buckets = Array.from({ length: 12 }, () => new Path2D());
        const tailPath = new Path2D();
        const flowTime = t * total * 0.001;
        const rushProgress = easeInOutCubic(clamp(t / 0.34, 0, 1));
        const pullGlobal = clamp((t - 0.58) / 0.148, 0, 1);
        const particleFade = 1 - clamp((t - 0.715) / 0.027, 0, 1);

        // Precompute each character's floating 3D pose for Act 2.
        const groupPoses = GLYPH_GROUPS.map(g => {
          const floatAge = Math.max(0, t - g.morphStart);
          const floatBlend = easeOutCubic(clamp(floatAge / 0.18, 0, 1));
          const bobY = Math.sin(flowTime * 1.45 + g.phase) * g.floatAmp * floatBlend;
          const bobX = Math.cos(flowTime * 0.95 + g.phase) * (g.floatAmp * 0.45) * floatBlend;
          const rotZ = Math.sin(flowTime * 1.15 + g.phase) * g.rotAmp * floatBlend;
          const yaw = Math.sin(flowTime * 0.85 + g.phase * 1.3) * g.yawAmp * floatBlend;
          return {
            cx: cx + g.ox * sceneScale + bobX,
            cy: cy + g.oy * sceneScale + bobY,
            size: g.size * sceneScale * g.depthZ,
            cosZ: Math.cos(rotZ),
            sinZ: Math.sin(rotZ),
            scaleX: Math.cos(yaw),
            morphStart: g.morphStart,
            morphDur: g.morphDur
          };
        });

        for (let i = 0; i < dots.length; i++) {
          const p = dots[i];
          const pose = groupPoses[p.group];

          // 1) Act 1: Unfurling & parallax flow
          const arrival = easeOutCubic(clamp((t - p.delay) / 0.16, 0, 1));
          const sweep = 1 - arrival;

          // Far mountains (depth 0,1) drift slowly; foreground tree (3), river (2), boat (4) rush forward.
          let driftX = 0, driftY = 0, layerZoom = 1;
          if (p.depth <= 1) {
            // 远山缓缓漂移
            driftX = (p.depth === 0 ? -18 : -28) * rushProgress * sceneScale;
            driftY = Math.sin(flowTime * 0.8 + p.phase) * 1.8 * arrival;
            layerZoom = 1 + rushProgress * (p.depth === 0 ? 0.04 : 0.08);
          } else if (p.depth === 2) {
            // 流水向前掠过 + 细微波纹流动
            driftX = 48 * rushProgress * sceneScale + Math.sin(flowTime * 3.2 + p.y * 0.08) * 4.5 * arrival;
            driftY = 16 * rushProgress * sceneScale + Math.cos(flowTime * 2.4 + p.x * 0.05) * 2.2 * arrival;
            layerZoom = 1 + rushProgress * 0.22;
          } else if (p.depth === 3) {
            // 近树向前掠过
            driftX = -56 * rushProgress * sceneScale;
            driftY = 10 * rushProgress * sceneScale + Math.sin(flowTime * 1.8 + p.phase) * 2.0 * arrival;
            layerZoom = 1 + rushProgress * 0.30;
          } else {
            // 轻舟顺水轻掠
            driftX = 34 * rushProgress * sceneScale;
            driftY = 12 * rushProgress * sceneScale + Math.sin(flowTime * 2.6 + p.phase) * 3.0 * arrival;
            layerZoom = 1 + rushProgress * 0.26;
          }

          let sx = cx + (p.x - 500) * sceneScale * layerZoom + driftX;
          let sy = cy + (p.y - 325) * sceneScale * layerZoom + driftY;

          // Initial ink-spread unfurling across the paper
          if (sweep > 0.001) {
            sx -= sweep * w * (0.28 + p.spread * 0.32);
            sy += sweep * h * (0.06 + (p.spread - 0.5) * 0.14) + Math.sin(p.phase + t * 18) * sweep * 16;
          }

          let x = sx, y = sy;
          let lv = p.level;
          let r = p.r * (1 + rushProgress * (p.depth >= 2 ? 0.14 : 0.04));

          // 2) Act 2: Contour-peeling morph from scenery into 「山」「木」「川」「舟」
          const rawMorph = clamp((t - pose.morphStart - p.peelDelay * pose.morphDur) / (pose.morphDur * 0.74), 0, 1);
          if (rawMorph > 0) {
            const m = easeInOutCubic(rawMorph);
            // Local glyph point with gentle 3D foreshortening & Z rotation
            const lx = p.gx * pose.size * pose.scaleX;
            const ly = p.gy * pose.size;
            const gx = pose.cx + lx * pose.cosZ - ly * pose.sinZ;
            const gy = pose.cy + lx * pose.sinZ + ly * pose.cosZ;

            // Curved contour arc during the mid-flight transition
            const mid = Math.sin(m * Math.PI);
            const dx = gx - sx, dy = gy - sy;
            const dist = Math.hypot(dx, dy) || 1;
            const nx = -dy / dist, ny = dx / dist;
            const bow = mid * p.arcSign * p.arcBow * sceneScale;

            x = lerp(sx, gx, m) + nx * bow;
            y = lerp(sy, gy, m) + ny * bow;
            lv = Math.round(lerp(p.level, p.gLevel, m));
            r = lerp(r, Math.max(0.52, p.r * 1.08), m);
          }

          // 3) Act 3: Slow gravitational tug -> sudden accelerating spiral into (cx, dropY0) with ink tails
          if (pullGlobal > 0) {
            const lu = clamp((pullGlobal - p.pullDelay) / (1 - p.pullDelay), 0, 1);
            if (lu > 0) {
              // Slow eerie pull for first 38%, then explosive acceleration
              const pull = lu < 0.38
                ? 0.09 * Math.pow(lu / 0.38, 2.3)
                : 0.09 + 0.91 * Math.pow((lu - 0.38) / 0.62, 2.55);

              const dx = x - cx;
              const dy = y - dropY0;
              const turn = pull * (2.85 + p.spread * 1.15);
              const cosT = Math.cos(turn);
              const sinT = Math.sin(turn);
              const radScale = Math.pow(1 - pull, 1.18);

              const curX = cx + (dx * cosT - dy * sinT) * radScale;
              const curY = dropY0 + (dx * sinT + dy * cosT) * radScale;

              // Draw curved swirling ink tails (墨尾) as particles accelerate inward
              if (pull > 0.16 && pull < 0.985 && p.spread > 0.60) {
                const midPull = Math.max(0, pull - 0.022);
                const prevPull = Math.max(0, pull - 0.044);
                const turnSpan = 2.85 + p.spread * 1.15;
                const mt = midPull * turnSpan, ms = Math.pow(1 - midPull, 1.18);
                const pt = prevPull * turnSpan, ps = Math.pow(1 - prevPull, 1.18);
                const mx = cx + (dx * Math.cos(mt) - dy * Math.sin(mt)) * ms;
                const my = dropY0 + (dx * Math.sin(mt) + dy * Math.cos(mt)) * ms;
                const px = cx + (dx * Math.cos(pt) - dy * Math.sin(pt)) * ps;
                const py = dropY0 + (dx * Math.sin(pt) + dy * Math.cos(pt)) * ps;
                tailPath.moveTo(curX, curY);
                tailPath.quadraticCurveTo(mx, my, px, py);
              }

              x = curX;
              y = curY;
              lv = Math.min(11, Math.round(lerp(lv, 11, pull * 0.85)));
              r = r * lerp(1, 0.72, pull);
            }
          }

          const path = buckets[lv];
          path.moveTo(x + r, y);
          path.arc(x, y, r, 0, Math.PI * 2);
        }

        // Ambient stray ink grains drifting around the painting (and pulled into the vortex in Act 3)
        for (let i = 0; i < strays.length; i++) {
          const s = strays[i];
          let x = ((s.nx + s.vx * flowTime) % 1.24 + 1.24) % 1.24 - 0.12;
          let y = s.ny + s.vy * flowTime + Math.sin(flowTime * 1.3 + s.phase) * 0.015;
          x *= w;
          y *= h;

          if (pullGlobal > 0) {
            const lu = clamp((pullGlobal - s.pullDelay) / (1 - s.pullDelay), 0, 1);
            const pull = lu < 0.35
              ? 0.10 * Math.pow(lu / 0.35, 2.2)
              : 0.10 + 0.90 * Math.pow((lu - 0.35) / 0.65, 2.4);
            const dx = x - cx, dy = y - dropY0;
            const turn = pull * (3.1 + s.spread * 1.2);
            const radScale = Math.pow(1 - pull, 1.15);
            const curX = cx + (dx * Math.cos(turn) - dy * Math.sin(turn)) * radScale;
            const curY = dropY0 + (dx * Math.sin(turn) + dy * Math.cos(turn)) * radScale;
            if (pull > 0.18 && pull < 0.98 && s.spread > 0.35) {
              const mp = Math.max(0, pull - 0.022);
              const pp = Math.max(0, pull - 0.044);
              const ts = 3.1 + s.spread * 1.2;
              const mt = mp * ts, ms = Math.pow(1 - mp, 1.15);
              const pt = pp * ts, ps = Math.pow(1 - pp, 1.15);
              tailPath.moveTo(curX, curY);
              tailPath.quadraticCurveTo(
                cx + (dx * Math.cos(mt) - dy * Math.sin(mt)) * ms,
                dropY0 + (dx * Math.sin(mt) + dy * Math.cos(mt)) * ms,
                cx + (dx * Math.cos(pt) - dy * Math.sin(pt)) * ps,
                dropY0 + (dx * Math.sin(pt) + dy * Math.cos(pt)) * ps
              );
            }
            x = curX;
            y = curY;
          }

          const path = buckets[s.level];
          path.moveTo(x + s.r, y);
          path.arc(x, y, s.r, 0, Math.PI * 2);
        }

        // Render curved swirling ink tails softly behind the grains
        if (pullGlobal > 0.12) {
          pCtx.strokeStyle = INK_COLOR;
          pCtx.lineWidth = 0.8;
          pCtx.lineCap = 'round';
          pCtx.globalAlpha = 0.24 * particleFade;
          pCtx.stroke(tailPath);
        }

        pCtx.fillStyle = INK_COLOR;
        for (let i = 0; i < 12; i++) {
          pCtx.globalAlpha = ((i + 0.55) / 12) * particleFade;
          pCtx.fill(buckets[i]);
        }
        pCtx.globalAlpha = 1;
      }

      // ---------------------------------------------------------------------
      // ACT 3 END → ACT 4 PRE-IMPACT (0.708–0.834):
      // Compress into a dense black ink drop -> heavy pause -> brief lift -> accelerating plunge & stretch
      // ---------------------------------------------------------------------
      if (t >= 0.708 && t < IMPACT_T) {
        const baseR = clamp(Math.min(w, h) * 0.028, 13, 23);
        let dropY = dropY0;
        let rx = baseR, ry = baseR, tailLen = 0, alpha = 1;

        if (t < 0.732) {
          // Condensing into the dense black ink drop
          const c = easeOutCubic((t - 0.708) / 0.024);
          rx = baseR * (0.28 + 0.72 * c);
          ry = baseR * (0.28 + 0.76 * c);
          alpha = c;
        } else if (t < 0.768) {
          // Heavy beat/pause: holding weight with subtle downward surface-tension sag
          const p = (t - 0.728) / 0.040;
          const sag = easeInOutCubic(p);
          rx = baseR * (1.02 - sag * 0.04);
          ry = baseR * (1.04 + sag * 0.18);
          dropY = dropY0 + sag * 3.5;
          tailLen = sag * 3;
        } else if (t < 0.794) {
          // Brief anticipation lift before the plunge
          const l = easeOutCubic((t - 0.768) / 0.026);
          const liftDist = clamp(h * 0.032, 16, 28);
          dropY = dropY0 + 3.5 - l * liftDist;
          rx = baseR * lerp(0.98, 0.92, l);
          ry = baseR * lerp(1.22, 1.08, l);
          tailLen = lerp(3, 1.5, l);
        } else {
          // Accelerating fall & dramatic vertical elongation
          const f = clamp((t - 0.794) / (IMPACT_T - 0.794), 0, 1);
          const fallEase = Math.pow(f, 2.75);
          const startY = dropY0 + 3.5 - clamp(h * 0.032, 16, 28);
          dropY = lerp(startY, cy, fallEase);
          rx = baseR * lerp(0.92, 0.46, Math.pow(f, 1.5));
          ry = baseR * lerp(1.08, 2.55, Math.pow(f, 1.7));
          tailLen = baseR * 2.8 * Math.pow(f, 1.85);

          // Tiny ink droplets trailing behind the falling streak
          pCtx.fillStyle = INK_COLOR;
          for (const wd of wakeDrops) {
            const wy = dropY - ry - tailLen * (0.35 + wd.offset * 1.15);
            if (wy < startY) continue;
            pCtx.globalAlpha = (1 - wd.offset) * 0.72 * f;
            pCtx.beginPath();
            pCtx.arc(cx + wd.jx * (1 - f * 0.4), wy, wd.r * (0.6 + 0.4 * f), 0, Math.PI * 2);
            pCtx.fill();
          }
          pCtx.globalAlpha = 1;
        }

        drawInkDrop(pCtx, cx, dropY, rx, ry, tailLen, alpha);
      }

      // ---------------------------------------------------------------------
      // ACT 4 IMPACT (0.834–1.00):
      // Instant "啪" cinnabar seal press, compressed core, red & black burst, steady seal -> home
      // ---------------------------------------------------------------------
      if (hit >= 0) {
        const fade = 1 - easeInOutCubic(clamp((t - 0.942) / 0.058, 0, 1));
        const size = clamp(Math.min(w, h) * 0.29, 114, 240);

        // Organic cinnabar-ink impact mist blooming briefly right behind the stamped seal
        if (hit < 220) {
          const mistAge = hit / 220;
          const mistR = size * (0.58 + easeOutExpo(mistAge) * 0.52);
          const mist = pCtx.createRadialGradient(cx, cy, size * 0.25, cx, cy, mistR);
          const ma = (1 - mistAge) * 0.16 * fade;
          mist.addColorStop(0, `rgba(163,51,36,${ma.toFixed(3)})`);
          mist.addColorStop(0.65, `rgba(163,51,36,${(ma * 0.45).toFixed(3)})`);
          mist.addColorStop(1, 'rgba(163,51,36,0)');
          pCtx.fillStyle = mist;
          pCtx.beginPath();
          pCtx.arc(cx, cy, mistR, 0, Math.PI * 2);
          pCtx.fill();
        }

        // Red & black fine particles bursting outward from the square seal edges
        const burstAge = clamp(hit / 780, 0, 1);
        const travel = easeOutExpo(burstAge);
        const paths = Array.from({ length: 20 }, () => new Path2D());
        const sparkRed = new Path2D();
        const sparkInk = new Path2D();
        const showSparks = hit < 165;

        for (let i = 0; i < dust.length; i++) {
          const p = dust[i];
          const edge = (size * 0.475) / Math.max(Math.abs(Math.cos(p.a)), Math.abs(Math.sin(p.a)));
          const distance = edge + travel * Math.min(w, h) * p.speed;
          const x = cx + Math.cos(p.a) * distance;
          const y = cy + Math.sin(p.a) * distance * 0.88 + burstAge * burstAge * p.gravity;
          const path = paths[p.level + (p.red ? 10 : 0)];
          path.moveTo(x + p.r, y);
          path.arc(x, y, p.r, 0, Math.PI * 2);

          if (showSparks && p.streak) {
            const backDist = Math.max(edge, distance - (1 - hit / 165) * 18 * p.speed);
            const bx = cx + Math.cos(p.a) * backDist;
            const by = cy + Math.sin(p.a) * backDist * 0.88;
            const sp = p.red ? sparkRed : sparkInk;
            sp.moveTo(x, y);
            sp.lineTo(bx, by);
          }
        }

        if (showSparks) {
          const sa = (1 - hit / 165) * 0.55 * fade;
          pCtx.lineWidth = 0.9;
          pCtx.lineCap = 'round';
          pCtx.strokeStyle = RED_COLOR;
          pCtx.globalAlpha = sa;
          pCtx.stroke(sparkRed);
          pCtx.strokeStyle = INK_COLOR;
          pCtx.globalAlpha = sa * 0.85;
          pCtx.stroke(sparkInk);
        }

        // Keep a light dry-pigment residue settled around the seal while outer dust fades
        const dustAlpha = lerp(1, 0.20, Math.pow(burstAge, 0.72)) * fade;
        for (let i = 0; i < 20; i++) {
          pCtx.fillStyle = i < 10 ? INK_COLOR : RED_COLOR;
          pCtx.globalAlpha = ((i % 10 + 0.5) / 10) * dustAlpha;
          pCtx.fill(paths[i]);
        }

        // Compressed, authoritative seal stamp (snaps 1.14 -> 0.95 -> 1.00 and locks)
        const scale = 1 + 0.14 * Math.exp(-hit / 28) * Math.cos(hit * 0.068);
        pCtx.save();
        pCtx.translate(cx, cy);
        pCtx.rotate(-0.032);
        pCtx.scale(scale, scale);
        pCtx.globalAlpha = fade;
        pCtx.drawImage(stamp, -size / 2, -size / 2, size, size);
        pCtx.restore();

        // Subtle title beneath the resting seal
        if (hit > 130) {
          const reveal = easeOutCubic(clamp((hit - 130) / 340, 0, 1));
          pCtx.fillStyle = INK_COLOR;
          pCtx.globalAlpha = reveal * fade;
          pCtx.font = `${clamp(w * 0.034, 26, 44)}px ${FONT}`;
          pCtx.textAlign = 'center';
          pCtx.textBaseline = 'middle';
          pCtx.fillText('一笔之间', cx, cy + size * 0.76 + (1 - reveal) * 8);
        }
      }

      pCtx.restore();
      pCtx.globalAlpha = 1;

      if (pLine && pSub) {
        const showCopy = t > 0.35 && t < 0.565;
        pLine.classList.toggle('show', showCopy);
        pLine.textContent = '山川木舟 · 化象为字';
        pSub.classList.remove('show');
      }

      if (skipBtn) {
        const skipFade = 1 - clamp((t - 0.84) / 0.05, 0, 1);
        skipBtn.style.opacity = skipFade < 1 ? String(skipFade) : '';
        skipBtn.style.pointerEvents = skipFade < 0.05 ? 'none' : '';
      }

      prologueEl.style.opacity = t > 0.942 ? String(1 - easeInOutCubic((t - 0.942) / 0.058)) : '';
      if (t >= 1) {
        endPrologue();
        return;
      }
      prologueRaf = requestAnimationFrame(frame);
    }

    prologueRaf = requestAnimationFrame(frame);
  }
  window.YibiPrologue = { run: runPrologue, end: endPrologue };

  // =========================================================================
  // 5. Homepage Live Tonal Ink-Wash Field & 3D Parallax (首页水墨浓淡流场)
  // =========================================================================
  let homeRaf = 0;
  let homeFieldInited = false;
  let homeInkCanvas = null;
  let homeInkCtx = null;

  const ribbon = [];
  const trailGrains = []; // Fine tonal micro-grains shed by the moving cursor brush
  const ripples = [];
  let pointer = { x: -999, y: -999, vx: 0, vy: 0, active: false };
  let smoothParallax = { x: 0, y: 0 };

  function spawnRipple(x, y, color = 'ink', maxR = 135) {
    const rng = makeRng((x * 13 + y * 31 + performance.now()) | 0 || 12345);
    const grains = [];
    // Each ink bloom ripple carries 180 fine tonal grains (焦→淡→清) expanding organically
    for (let i = 0; i < 180; i++) {
      const a = rng() * Math.PI * 2;
      const tone = 0.18 + rng() * 0.78;
      grains.push({
        a,
        distScale: Math.pow(rng(), .65) * ( .65 + .2 * Math.sin(a * 3)),
        r: (.22 + .5 * Math.pow(tone, 1.2)),
        tone
      });
    }
    ripples.push({
      x, y,
      maxR,
      born: performance.now(),
      life: 1150,
      color,
      grains
    });
    if (ripples.length > 14) ripples.shift();
  }

  function initHomeInkField() {
    if (homeFieldInited) return;
    const home = $('home');
    if (!home) return;

    homeInkCanvas = $('homeInkCanvas');
    if (!homeInkCanvas) {
      homeInkCanvas = document.createElement('canvas');
      homeInkCanvas.id = 'homeInkCanvas';
      homeInkCanvas.className = 'home-ink-canvas';
      homeInkCanvas.setAttribute('aria-hidden', 'true');
      home.prepend(homeInkCanvas);
    }
    homeInkCtx = homeInkCanvas.getContext('2d');
    homeFieldInited = true;

    const dpr = Math.min(2, devicePixelRatio || 1);

    function resizeHome() {
      const rect = home.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      homeInkCanvas.width = Math.round(w * dpr);
      homeInkCanvas.height = Math.round(h * dpr);
      homeInkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    }
    resizeHome();
    new ResizeObserver(resizeHome).observe(home);

    const trailRng = makeRng(7719);

    home.addEventListener('pointermove', e => {
      const rect = home.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const dx = pointer.active ? x - pointer.x : 0;
      const dy = pointer.active ? y - pointer.y : 0;
      pointer.vx = lerp(pointer.vx, dx, 0.45);
      pointer.vy = lerp(pointer.vy, dy, 0.45);
      pointer.x = x;
      pointer.y = y;
      pointer.active = true;

      const speed = Math.hypot(dx, dy);
      if (speed > 1.5) {
        const now = performance.now();
        const width = clamp(6 - speed * .08, 1.4, 5);
        ribbon.push({ x, y, w: width, born: now });
        if (ribbon.length > 56) ribbon.shift();

        // Shed organic tonal ink micro-grains along the brushstroke (焦浓重淡清飞墨)
        const emitCount = clamp(Math.floor(speed * 1.4), 8, 48);
        for (let k = 0; k < emitCount; k++) {
          const scatter = (trailRng() - 0.5) * (width * 1.6 + speed * 0.35);
          const along = trailRng();
          const gx = x - dx * along + scatter;
          const gy = y - dy * along + (trailRng() - 0.5) * (width * 1.6 + speed * 0.35);
          const edgeRatio = clamp(Math.abs(scatter) / Math.max(4, width * 1.2), 0, 1);
          const tone = clamp((1 - edgeRatio * 0.72) * (0.35 + trailRng() * 0.65), 0.08, 0.92);
          trailGrains.push({
            x: gx,
            y: gy,
            vx: dx * 0.015 + (trailRng() - 0.5) * 0.22,
            vy: dy * 0.015 + (trailRng() - 0.5) * 0.22,
            r: (.2 + .5 * Math.pow(tone, 1.18)) * (0.75 + trailRng() * 0.5),
            tone,
            level: Math.min(7, Math.floor(tone * 8)),
            born: now,
            life: 1600 + trailRng() * 1100
          });
        }
        if (trailGrains.length > 1600) trailGrains.splice(0, trailGrains.length - 1600);
      }
    });

    home.addEventListener('pointerleave', () => {
      pointer.active = false;
      pointer.vx = 0;
      pointer.vy = 0;
    });

    home.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      const rect = home.getBoundingClientRect();
      spawnRipple(e.clientX - rect.left, e.clientY - rect.top, 'ink', 155);
    });

    const matrix = $('matrix');
    if (matrix) {
      matrix.addEventListener('pointerenter', e => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const hRect = home.getBoundingClientRect();
        const bRect = btn.getBoundingClientRect();
        spawnRipple(
          bRect.left - hRect.left + bRect.width / 2,
          bRect.top - hRect.top + bRect.height / 2,
          'red',
          122
        );
      }, true);
    }

    const intro = home.querySelector('.intro');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    function tickHome(now) {
      homeRaf = requestAnimationFrame(tickHome);
      if (home.hidden || document.hidden || reduced) return;

      const w = home.clientWidth;
      const h = home.clientHeight;
      if (!w || !h) return;

      homeInkCtx.clearRect(0, 0, w, h);

      const targetPx = pointer.active ? (pointer.x / w - 0.5) * 2 : 0;
      const targetPy = pointer.active ? (pointer.y / h - 0.5) * 2 : 0;
      smoothParallax.x = lerp(smoothParallax.x, targetPx, 0.06);
      smoothParallax.y = lerp(smoothParallax.y, targetPy, 0.06);
      if (intro) {
        intro.style.transform = `translate3d(${(-smoothParallax.x * 6).toFixed(2)}px, ${(-smoothParallax.y * 4).toFixed(2)}px, 0)`;
      }
      if (matrix) {
        matrix.style.transform = `translate3d(${(smoothParallax.x * 4).toFixed(2)}px, ${(smoothParallax.y * 3).toFixed(2)}px, 0)`;
      }

      // 2. Expanding wet-ink & micro-grain bloom ripples (墨晕涟漪)
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        const age = (now - rp.born) / rp.life;
        if (age >= 1) { ripples.splice(i, 1); continue; }
        const ease = easeOutCubic(age);
        const rad = lerp(12, rp.maxR, ease);
        const alpha = (1 - age) * (rp.color === 'red' ? 0.018 : 0.012);

        const grad = homeInkCtx.createRadialGradient(rp.x, rp.y, rad * 0.25, rp.x, rp.y, rad);
        if (rp.color === 'red') {
          grad.addColorStop(0, `rgba(150, 53, 38, ${(alpha * 0.45).toFixed(3)})`);
          grad.addColorStop(0.72, `rgba(150, 53, 38, ${(alpha * 0.85).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(150, 53, 38, 0)');
        } else {
          grad.addColorStop(0, `rgba(25, 34, 30, ${(alpha * 0.40).toFixed(3)})`);
          grad.addColorStop(0.75, `rgba(25, 34, 30, ${(alpha * 0.85).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(25, 34, 30, 0)');
        }
        homeInkCtx.fillStyle = grad;
        homeInkCtx.beginPath();
        homeInkCtx.arc(rp.x, rp.y, rad, 0, Math.PI * 2);
        homeInkCtx.fill();

        // Fine tonal ink grains expanding on the capillary edge
        homeInkCtx.fillStyle = rp.color === 'red' ? RED_COLOR : INK_COLOR;
        for (let k = 0; k < rp.grains.length; k++) {
          const gr = rp.grains[k];
          const gx = rp.x + Math.cos(gr.a) * rad * gr.distScale;
          const gy = rp.y + Math.sin(gr.a) * rad * gr.distScale;
          homeInkCtx.globalAlpha = (1 - age) * gr.tone * 0.45;
          homeInkCtx.beginPath();
          homeInkCtx.arc(gx, gy, gr.r, 0, Math.PI * 2);
          homeInkCtx.fill();
        }
        homeInkCtx.globalAlpha = 1;
      }

      // 3. Calligraphic wet-ink cursor ribbon + tonal trailing ink grains
      const maxLife = 2400;
      while (ribbon.length && now - ribbon[0].born > maxLife) ribbon.shift();
      if (ribbon.length > 2) {
        homeInkCtx.lineCap = 'round';
        homeInkCtx.lineJoin = 'round';
        for (let i = 1; i < ribbon.length - 1; i++) {
          const p0 = ribbon[i - 1];
          const p1 = ribbon[i];
          const p2 = ribbon[i + 1];
          if (Math.hypot(p1.x - p0.x, p1.y - p0.y) > 140 || Math.hypot(p2.x - p1.x, p2.y - p1.y) > 140) continue;
          const mx0 = (p0.x + p1.x) * 0.5;
          const my0 = (p0.y + p1.y) * 0.5;
          const mx1 = (p1.x + p2.x) * 0.5;
          const my1 = (p1.y + p2.y) * 0.5;
          const age = (now - p1.born) / maxLife;
          const fade = Math.pow(1 - age, 1.55);

          homeInkCtx.strokeStyle = `rgba(34, 44, 38, ${(0.012 * fade).toFixed(3)})`;
          homeInkCtx.lineWidth = p1.w * (2.4 + age * 1.5);
          homeInkCtx.beginPath();
          homeInkCtx.moveTo(mx0, my0);
          homeInkCtx.quadraticCurveTo(p1.x, p1.y, mx1, my1);
          homeInkCtx.stroke();

          homeInkCtx.strokeStyle = `rgba(25, 34, 30, ${(0.025 * fade).toFixed(3)})`;
          homeInkCtx.lineWidth = Math.max(.4, p1.w * 0.28 * (1 - age * 0.35));
          homeInkCtx.beginPath();
          homeInkCtx.moveTo(mx0, my0);
          homeInkCtx.quadraticCurveTo(p1.x, p1.y, mx1, my1);
          homeInkCtx.stroke();
        }
      }

      // Batched tonal ink grains shed along the cursor brushstroke
      if (trailGrains.length) {
        const tBuckets = Array.from({ length: 8 }, () => new Path2D());
        for (let i = trailGrains.length - 1; i >= 0; i--) {
          const g = trailGrains[i];
          const age = (now - g.born) / g.life;
          if (age >= 1) { trailGrains.splice(i, 1); continue; }
          g.x += g.vx;
          g.y += g.vy;
          g.vx *= 0.96;
          g.vy *= 0.96;
          const fadeLevel = Math.max(0, Math.min(7, Math.floor(g.tone * (1 - age) * 8)));
          tBuckets[fadeLevel].moveTo(g.x + g.r, g.y);
          tBuckets[fadeLevel].arc(g.x, g.y, g.r, 0, Math.PI * 2);
        }
        homeInkCtx.fillStyle = INK_COLOR;
        for (let lv = 0; lv < 8; lv++) {
          homeInkCtx.globalAlpha = ((lv + 0.45) / 8) * 0.72;
          homeInkCtx.fill(tBuckets[lv]);
        }
        homeInkCtx.globalAlpha = 1;
      }
    }

    homeRaf = requestAnimationFrame(tickHome);
  }

  function startHomeInkField() {
    initHomeInkField();
  }

  window.YibiHomeField = {
    start: startHomeInkField,
    ripple: spawnRipple
  };
})();
