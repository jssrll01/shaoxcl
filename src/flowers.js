export function startFlowers(view) {
  const ctx = view.getContext("2d", { alpha: false });

  const sceneCanvas = document.createElement("canvas");
  const sctx = sceneCanvas.getContext("2d", { willReadFrequently: true });
  const bloomCanvas = document.createElement("canvas");
  const bctx = bloomCanvas.getContext("2d");

  const WORD = "shaomie";

  const VIRT_W = 736;
  const VIRT_H = 1280;
  const FLOWERS = [
    { x: 500, y: 288, r: 192, phase: 0.4, speed: 0.95, hueShift: 0 },
    { x: 207, y: 556, r: 176, phase: 2.1, speed: 1.05, hueShift: 18 },
    { x: 528, y: 792, r: 202, phase: 3.8, speed: 0.90, hueShift: -16 }
  ];

  const STEMS = [
    [[300, 1320], [295, 1060], [360, 820], [455, 560], [496, 305]],
    [[262, 1320], [285, 1060], [305, 860], [245, 680], [212, 575]],
    [[318, 1320], [322, 1060], [400, 930], [480, 840], [525, 800]]
  ];

  const LEAVES = [
    { base: [345, 1000], tip: [268, 1196], w: 22, phase: 0.5 },
    { base: [350, 1010], tip: [158, 912],  w: 28, phase: 1.8 },
    { base: [330, 1190], tip: [478, 1080], w: 22, phase: 3.1 }
  ];

  function mulberry32(seed) {
    return function() {
      let t = (seed += 0x6D2B79F5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rng = mulberry32(23);

  const THREADS = [];
  FLOWERS.forEach((fl, fi) => {
    for (let i = 0; i < 16; i++) {
      const a0 = (Math.PI * 2 * i) / 16 + rng() * 0.4;
      const dir = rng() > 0.5 ? 1 : -1;
      const len = fl.r * (0.75 + rng() * 0.85);
      const bend = (1.3 + rng() * 2.1) * dir;
      const cool = rng() < 0.36;
      const strands = 4 + Math.floor(rng() * 4);
      const spread = 12 + rng() * 18;
      const waveOffset = rng() * Math.PI * 2;
      THREADS.push({ fi, a0, len, bend, cool, strands, spread, waveOffset });
    }
  });

  const SPARKLES = Array.from({ length: 65 }, () => {
    const fi = Math.floor(rng() * FLOWERS.length);
    const fl = FLOWERS[fi];
    const a = rng() * Math.PI * 2;
    const dist = fl.r * (0.4 + rng() * 1.15);
    return {
      fi,
      ox: Math.cos(a) * dist,
      oy: Math.sin(a) * dist * 0.9,
      size: 8 + rng() * 14,
      phase: rng() * Math.PI * 2,
      rate: 1.4 + rng() * 2.0
    };
  });

  let W = 0, H = 0, COLS = 0, ROWS = 0;
  let CELL_W = 7, CELL_H = 10, FONT_PX = 10;
  let pointer = { x: -999, y: -999, active: false };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const aspect = 9 / 16;
    let cssW = view.parentElement.clientWidth;
    let cssH = view.parentElement.clientHeight;
    if (cssW / cssH > aspect) cssW = cssH * aspect;
    else cssH = cssW / aspect;

    view.style.width = `${Math.floor(cssW)}px`;
    view.style.height = `${Math.floor(cssH)}px`;
    W = view.width = Math.floor(cssW * dpr);
    H = view.height = Math.floor(cssH * dpr);

    FONT_PX = Math.max(8, Math.round(W / 76));
    CELL_W = Math.max(5, Math.round(FONT_PX * 0.62));
    CELL_H = Math.max(7, Math.round(FONT_PX * 0.92));
    COLS = Math.floor(W / CELL_W);
    ROWS = Math.floor(H / CELL_H);

    sceneCanvas.width = COLS;
    sceneCanvas.height = ROWS;
    bloomCanvas.width = Math.max(1, Math.floor(COLS / 2));
    bloomCanvas.height = Math.max(1, Math.floor(ROWS / 2));
  }

  window.addEventListener("resize", resize);
  resize();

  function updatePointer(e) {
    const rect = view.getBoundingClientRect();
    const touch = e.touches ? e.touches[0] : e;
    if (!touch) return;
    pointer.x = ((touch.clientX - rect.left) / rect.width) * VIRT_W;
    pointer.y = ((touch.clientY - rect.top) / rect.height) * VIRT_H;
    pointer.active = true;
  }
  window.addEventListener("pointermove", updatePointer);
  window.addEventListener("pointerdown", updatePointer);
  const release = () => { pointer.active = false; };
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);

  // Saturate RGB slightly so drifting color waves stay rich instead of turning chalky
  function boostSaturation(r, g, b, amount) {
    const avg = (r + g + b) / 3;
    return [
      Math.max(0, Math.min(255, avg + (r - avg) * amount)),
      Math.max(0, Math.min(255, avg + (g - avg) * amount)),
      Math.max(0, Math.min(255, avg + (b - avg) * amount))
    ];
  }

  // Rotate hue in degrees around a magenta/rose/peach palette for floating color shifts
  function shiftHue(rgb, deg) {
    const rad = (deg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const [r, g, b] = rgb;
    const nr = r * (0.213 + cos * 0.787 - sin * 0.213) + g * (0.715 - cos * 0.715 - sin * 0.715) + b * (0.072 - cos * 0.072 + sin * 0.928);
    const ng = r * (0.213 - cos * 0.213 + sin * 0.143) + g * (0.715 + cos * 0.285 + sin * 0.140) + b * (0.072 - cos * 0.072 - sin * 0.283);
    const nb = r * (0.213 - cos * 0.213 - sin * 0.787) + g * (0.715 - cos * 0.715 + sin * 0.715) + b * (0.072 + cos * 0.928 + sin * 0.072);
    return [
      Math.max(0, Math.min(255, nr)),
      Math.max(0, Math.min(255, ng)),
      Math.max(0, Math.min(255, nb))
    ];
  }

  function drawScene(t) {
    const sx = COLS / VIRT_W;
    const sy = ROWS / VIRT_H;

    sctx.save();
    sctx.globalCompositeOperation = "source-over";
    sctx.fillStyle = "#000";
    sctx.fillRect(0, 0, COLS, ROWS);
    sctx.scale(sx, sy);

    const poses = FLOWERS.map((fl, i) => {
      let swayX = Math.sin(t * fl.speed + fl.phase) * 9 + Math.sin(t * 0.45 + i) * 4;
      let swayY = Math.cos(t * fl.speed * 0.85 + fl.phase) * 6;
      if (pointer.active) {
        const dx = fl.x - pointer.x;
        const dy = fl.y - pointer.y;
        const d = Math.hypot(dx, dy) + 1;
        if (d < 260) {
          const push = (1 - d / 260) * 26;
          swayX += (dx / d) * push;
          swayY += (dy / d) * push;
        }
      }
      return {
        x: fl.x + swayX,
        y: fl.y + swayY,
        swayX,
        swayY,
        rot: Math.sin(t * 0.7 + fl.phase) * 0.08,
        hue: fl.hueShift + Math.sin(t * 0.55 + fl.phase) * 24
      };
    });

    // Subtle colored aura (kept low so it never washes out dark gaps)
    sctx.globalCompositeOperation = "lighter";
    FLOWERS.forEach((fl, i) => {
      const p = poses[i];
      const driftX = Math.sin(t * 0.5 + i * 2.1) * 18;
      const driftY = Math.cos(t * 0.4 + i * 1.7) * 14;
      const cAura = shiftHue([190, 26, 98], p.hue);
      const grad = sctx.createRadialGradient(
        p.x + driftX, p.y + driftY, fl.r * 0.1,
        p.x + driftX, p.y + driftY, fl.r * 1.65
      );
      grad.addColorStop(0, `rgba(${cAura[0] | 0}, ${cAura[1] | 0}, ${cAura[2] | 0}, 0.18)`);
      grad.addColorStop(0.6, `rgba(${cAura[0] | 0}, ${cAura[1] | 0}, ${cAura[2] | 0}, 0.06)`);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      sctx.fillStyle = grad;
      sctx.beginPath();
      sctx.arc(p.x + driftX, p.y + driftY, fl.r * 1.65, 0, Math.PI * 2);
      sctx.fill();
    });

    // Stems & leaves
    sctx.lineCap = "round";
    STEMS.forEach((pts, i) => {
      const topPose = poses[i];
      sctx.beginPath();
      sctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) {
        const u = k / (pts.length - 1);
        const bend = u * u;
        sctx.lineTo(pts[k][0] + topPose.swayX * bend, pts[k][1] + topPose.swayY * bend);
      }
      sctx.strokeStyle = "rgba(62, 168, 72, 0.92)";
      sctx.lineWidth = 8.5;
      sctx.stroke();
    });

    LEAVES.forEach((lf) => {
      const p = poses[2];
      const bx = lf.base[0] + p.swayX * 0.25;
      const by = lf.base[1] + p.swayY * 0.25;
      const tx = lf.tip[0] + p.swayX * 0.45 + Math.sin(t * 1.1 + lf.phase) * 5;
      const ty = lf.tip[1] + p.swayY * 0.45 + Math.cos(t * 0.9 + lf.phase) * 4;
      const mx = (bx + tx) * 0.5 - (ty - by) * 0.15;
      const my = (by + ty) * 0.5 + (tx - bx) * 0.15;

      sctx.beginPath();
      sctx.moveTo(bx, by);
      sctx.quadraticCurveTo(mx - lf.w, my - lf.w * 0.4, tx, ty);
      sctx.quadraticCurveTo(mx + lf.w, my + lf.w * 0.4, bx, by);
      sctx.fillStyle = "rgba(44, 152, 86, 0.88)";
      sctx.fill();
    });

    // Silk threads
    THREADS.forEach((th) => {
      const fl = FLOWERS[th.fi];
      const p = poses[th.fi];
      for (let s = 0; s < th.strands; s++) {
        const frac = (s / (th.strands - 1 || 1)) - 0.5;
        sctx.beginPath();
        let angle = th.a0 + frac * 0.18 + Math.sin(t * 0.8 + th.waveOffset) * 0.08;
        let x = p.x + Math.cos(angle) * fl.r * 0.72;
        let y = p.y + Math.sin(angle) * fl.r * 0.65;
        sctx.moveTo(x, y);

        const steps = 10;
        for (let k = 1; k <= steps; k++) {
          const u = k / steps;
          angle += (th.bend / steps) * (0.5 + u) + 0.14 * Math.sin(t * 1.8 - u * 4 + th.waveOffset);
          const fan = frac * th.spread * u;
          x += Math.cos(angle) * (th.len / steps) - Math.sin(angle) * fan * 0.25;
          y += Math.sin(angle) * (th.len / steps) + Math.cos(angle) * fan * 0.25;
          sctx.lineTo(x, y);
        }

        const pulse = 0.5 + 0.5 * Math.pow(0.5 + 0.5 * Math.cos(t * 2.4 - th.waveOffset - s * 0.7), 2);
        const col = th.cool ? shiftHue([178, 130, 245], p.hue * 0.4) : shiftHue([255, 42, 148], p.hue);
        sctx.strokeStyle = `rgba(${col[0] | 0}, ${col[1] | 0}, ${col[2] | 0}, ${0.52 * pulse})`;
        sctx.lineWidth = s === 0 ? 2.6 : 1.5;
        sctx.stroke();
      }
    });

    // Layered peony petals with floating hue drift
    sctx.globalCompositeOperation = "source-over";
    FLOWERS.forEach((fl, fi) => {
      const p = poses[fi];
      const layers = [
        { scale: 1.00, count: 7, deep: [86, 6, 48],   mid: [224, 24, 108], rim: [255, 118, 186] },
        { scale: 0.84, count: 7, deep: [112, 10, 62],  mid: [242, 42, 124], rim: [255, 144, 198] },
        { scale: 0.68, count: 8, deep: [138, 18, 72],  mid: [255, 68, 126], rim: [255, 174, 184] },
        { scale: 0.52, count: 7, deep: [168, 32, 74],  mid: [255, 104, 96], rim: [255, 198, 152] },
        { scale: 0.36, count: 6, deep: [198, 54, 68],  mid: [255, 142, 72], rim: [255, 218, 140] },
        { scale: 0.21, count: 5, deep: [224, 88, 52],  mid: [255, 178, 86], rim: [255, 236, 172] }
      ];

      layers.forEach((ly, li) => {
        const radius = fl.r * ly.scale;
        const layerHue = p.hue + Math.sin(t * 0.85 + li * 0.7) * 14;
        const cDeep = shiftHue(ly.deep, layerHue);
        const cMid = shiftHue(ly.mid, layerHue);
        const cRim = shiftHue(ly.rim, layerHue);

        for (let k = 0; k < ly.count; k++) {
          const baseA = (Math.PI * 2 * (k + 0.5 * (li % 2))) / ly.count + li * 0.45 + p.rot;
          const breathe = 1 + 0.045 * Math.sin(t * 1.5 + fl.phase - li * 0.6 + k);
          const ruffle = Math.sin(t * 1.9 + k * 2.1 + li) * 0.07;
          const a = baseA + ruffle;
          const len = radius * breathe;
          const wid = len * (0.58 - li * 0.02);

          sctx.save();
          sctx.translate(p.x, p.y);
          sctx.rotate(a);

          sctx.beginPath();
          sctx.moveTo(0, 0);
          sctx.bezierCurveTo(len * 0.35, -wid * 0.85, len * 0.82, -wid * 0.72, len, -wid * 0.18);
          sctx.quadraticCurveTo(len * 1.05, 0, len, wid * 0.18);
          sctx.bezierCurveTo(len * 0.82, wid * 0.72, len * 0.35, wid * 0.85, 0, 0);

          const grad = sctx.createLinearGradient(0, 0, len, 0);
          grad.addColorStop(0.0, `rgb(${cDeep[0] | 0}, ${cDeep[1] | 0}, ${cDeep[2] | 0})`);
          grad.addColorStop(0.65, `rgb(${cMid[0] | 0}, ${cMid[1] | 0}, ${cMid[2] | 0})`);
          grad.addColorStop(1.0, `rgb(${cRim[0] | 0}, ${cRim[1] | 0}, ${cRim[2] | 0})`);

          sctx.fillStyle = grad;
          sctx.fill();

          sctx.strokeStyle = `rgba(${cRim[0] | 0}, ${cRim[1] | 0}, ${cRim[2] | 0}, 0.82)`;
          sctx.lineWidth = 2.0;
          sctx.stroke();
          sctx.restore();
        }
      });

      sctx.save();
      sctx.globalCompositeOperation = "lighter";
      const coreGrad = sctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, fl.r * 0.34);
      const pulse = 0.75 + 0.25 * Math.sin(t * 2.0 + fl.phase);
      coreGrad.addColorStop(0, `rgba(255, 168, 72, ${0.42 * pulse})`);
      coreGrad.addColorStop(1, "rgba(255, 96, 48, 0)");
      sctx.fillStyle = coreGrad;
      sctx.beginPath();
      sctx.arc(p.x, p.y, fl.r * 0.34, 0, Math.PI * 2);
      sctx.fill();
      sctx.restore();
    });

    // Sparkles
    sctx.globalCompositeOperation = "lighter";
    SPARKLES.forEach((sp) => {
      const p = poses[sp.fi];
      const twinkle = Math.pow(0.5 + 0.5 * Math.cos(t * sp.rate + sp.phase), 6);
      if (twinkle < 0.08) return;
      const x = p.x + sp.ox;
      const y = p.y + sp.oy;
      const arm = sp.size * (0.5 + 0.6 * twinkle);

      sctx.strokeStyle = `rgba(255, 220, 240, ${twinkle})`;
      sctx.lineWidth = 2.2;
      sctx.beginPath();
      sctx.moveTo(x - arm, y);
      sctx.lineTo(x + arm, y);
      sctx.moveTo(x, y - arm);
      sctx.lineTo(x, y + arm);
      sctx.stroke();
    });

    sctx.restore();
  }

  function renderAscii(t) {
    drawScene(t);

    const img = sctx.getImageData(0, 0, COLS, ROWS).data;
    const luma = new Float32Array(COLS * ROWS);

    for (let i = 0, p = 0; i < luma.length; i++, p += 4) {
      luma[i] = (0.30 * img[p] + 0.59 * img[p + 1] + 0.11 * img[p + 2]) / 255;
    }

    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);

    ctx.font = `bold ${FONT_PX}px Consolas, "JetBrains Mono", "DejaVu Sans Mono", Menlo, monospace`;
    ctx.textBaseline = "top";

    for (let r = 0; r < ROWS; r++) {
      const y = r * CELL_H;
      for (let c = 0; c < COLS; c++) {
        const idx = r * COLS + c;
        const l = luma[idx];
        if (l < 0.035) continue;

        const p = idx * 4;
        const lL = c > 0 ? luma[idx - 1] : l;
        const lR = c < COLS - 1 ? luma[idx + 1] : l;
        const lU = r > 0 ? luma[idx - COLS] : l;
        const lD = r < ROWS - 1 ? luma[idx + COLS] : l;
        const edge = Math.hypot(lR - lL, lD - lU);

        const ch = WORD[(c + r) % WORD.length];

        const boost = 1.24 + edge * 0.25;
        let [R, G, B] = boostSaturation(img[p] * boost, img[p + 1] * boost, img[p + 2] * boost, 1.38);

        ctx.fillStyle = `rgb(${R | 0},${G | 0},${B | 0})`;
        ctx.fillText(ch, c * CELL_W, y);
      }
    }

    // Controlled bloom so colors stay rich without blowing out to white
    bctx.clearRect(0, 0, bloomCanvas.width, bloomCanvas.height);
    bctx.drawImage(view, 0, 0, bloomCanvas.width, bloomCanvas.height);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.filter = `blur(${Math.max(4, Math.round(W * 0.01))}px)`;
    ctx.globalAlpha = 0.22;
    ctx.drawImage(bloomCanvas, 0, 0, W, H);
    ctx.filter = `blur(${Math.max(12, Math.round(W * 0.028))}px)`;
    ctx.globalAlpha = 0.14;
    ctx.drawImage(bloomCanvas, 0, 0, W, H);
    ctx.restore();
  }

  let raf;
  function loop(now) {
    renderAscii(now * 0.001);
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", resize);
    window.removeEventListener("pointermove", updatePointer);
    window.removeEventListener("pointerdown", updatePointer);
    window.removeEventListener("pointerup", release);
    window.removeEventListener("pointercancel", release);
  };
}
