// Dotted globe, Canvas 2D, no dependencies.
//
// Two classes of dot sit on the same equal-area lattice: the ones that fall on
// land and the ones that fall on water. They are coloured separately, from the
// CSS custom properties --globe-land / --globe-sea, so the whole thing restyles
// itself when the theme changes.
//
// Two modes:
//   'globe' — spins forever
//   'morph' — spins until told to flatten, then unwraps into the world map
//             with pins on the live regions
//
// Positions come from assets/js/world-dots.js, generated ahead of time. Nothing
// is decoded at runtime, so this also works straight off the filesystem.

import { LAND, SEA } from './world-dots.js?v=ca26d54a';

const RADIUS = 1;
const CAMERA_Z = 3.1;
const FOV = 52;
const MAP_W = 3.5;
const MAP_H = 1.75;

const REGIONS = [
  { code: 'BOM', lat: 19.07, lng: 72.87 },
  { code: 'DEL', lat: 28.61, lng: 77.21 },
];

const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const easeInOut = (t) => t * t * (3 - 2 * t);

const toSphere = (lat, lng, r = RADIUS) => {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  return {
    x: -r * Math.sin(phi) * Math.cos(theta),
    y: r * Math.cos(phi),
    z: r * Math.sin(phi) * Math.sin(theta),
  };
};

const toPlane = (lat, lng) => ({
  x: ((lng + 180) / 360 - 0.5) * MAP_W,
  y: (lat / 90) * (MAP_H / 2),
  z: 0,
});

function readColors(el) {
  const cs = getComputedStyle(el);
  return {
    land: cs.getPropertyValue('--globe-land').trim() || '#fff',
    sea: cs.getPropertyValue('--globe-sea').trim() || '#333',
    pin: cs.getPropertyValue('--lime').trim() || '#7c3',
  };
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ mode?: 'globe'|'morph', tilt?: number, spin?: number, density?: number }} opts
 */
export function createGlobe(canvas, opts = {}) {
  const mode = opts.mode || 'globe';
  const tilt = opts.tilt ?? -0.28;
  const spinRate = opts.spin ?? 0.0022;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = window.innerWidth < 760;
  // Thin the lattice on small screens — every Nth dot, so coverage stays even.
  const stride = opts.density === 'full' ? 1 : narrow ? 2 : 1;

  const ctx = canvas.getContext('2d');
  const points = [];

  const push = (arr, isLand) => {
    for (let i = 0, n = 0; i < arr.length; i += 2, n += 1) {
      if (n % stride) continue;
      const lat = arr[i] / 10;
      const lng = arr[i + 1] / 10;
      points.push({ sphere: toSphere(lat, lng), plane: toPlane(lat, lng), land: isLand });
    }
  };
  push(SEA, false);
  push(LAND, true);

  const pins = REGIONS.map((r) => ({
    sphere: toSphere(r.lat, r.lng, RADIUS * 1.012),
    plane: toPlane(r.lat, r.lng),
  }));

  // The lattice stops short of the poles and the source map crops Antarctica,
  // so the plane's used area is shorter than its nominal height. Measure it and
  // recentre, otherwise the flat map floats in a band of empty frame.
  const bounds = points.reduce((b, p) => ({
    minY: Math.min(b.minY, p.plane.y),
    maxY: Math.max(b.maxY, p.plane.y),
    minX: Math.min(b.minX, p.plane.x),
    maxX: Math.max(b.maxX, p.plane.x),
  }), { minY: Infinity, maxY: -Infinity, minX: Infinity, maxX: -Infinity });

  const planeW = bounds.maxX - bounds.minX;
  const planeH = bounds.maxY - bounds.minY;
  const planeMidY = (bounds.minY + bounds.maxY) / 2;
  const planeMidX = (bounds.minX + bounds.maxX) / 2;
  points.forEach((p) => { p.plane.x -= planeMidX; p.plane.y -= planeMidY; });
  pins.forEach((p) => { p.plane.x -= planeMidX; p.plane.y -= planeMidY; });

  let colors = readColors(canvas);
  let width = 0;
  let height = 0;
  let dpr = 1;
  let raf = 0;
  let disposed = false;
  // The animation only runs while the canvas is on screen and the tab is
  // visible; the spin, morph and flat progress live in state, so a paused
  // globe resumes exactly where it stopped.
  let ready = false;
  let onScreen = !('IntersectionObserver' in window);
  let pageVisible = !document.hidden;

  const state = {
    spin: 0.6,
    time: 0,
    target: mode === 'morph' ? 0 : 0,
    progress: 0,
    // Pointer interaction (globe mode): drag spins it, the cursor tilts it.
    velocity: 0,   // yaw per frame left over from a drag, decays to 0
    auto: 1,       // 0 while held, eases back to 1 so the idle spin resumes smoothly
    pitch: 0,      // extra tilt from dragging up or down, eases back to 0
    hover: 0,      // extra tilt from where the cursor sits over the globe
    hoverTarget: 0,
  };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(rect.width, 1);
    height = Math.max(rect.height, 1);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    draw();
  }

  function draw() {
    const progress = easeInOut(clamp01(state.progress));
    const flat = progress;
    const round = 1 - progress;

    // The globe fills its box; the flat map is wider than it is tall, so the
    // projection zooms out as it unwraps.
    const fit = Math.min(width, height);
    const focal = (fit / 2) / Math.tan((FOV * Math.PI) / 360);
    const mapZoom = Math.min(width / planeW, height / planeH) * 0.92;

    const yaw = state.spin * round;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const pitch = (tilt + state.pitch + state.hover) * round;
    const cosX = Math.cos(pitch);
    const sinX = Math.sin(pitch);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;
    const baseDot = Math.max(fit / 300, 1.1);

    // Project once, collect, then paint in two passes so land always sits on
    // top of sea without per-dot fillStyle churn.
    const seaDots = [];
    const landDots = [];

    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      let x = p.sphere.x * round + p.plane.x * flat;
      let y = p.sphere.y * round + p.plane.y * flat;
      let z = p.sphere.z * round + p.plane.z * flat;

      const rx = x * cosY + z * sinY;
      const rz = -x * sinY + z * cosY;
      x = rx;
      const ry = y * cosX - rz * sinX;
      z = y * sinX + rz * cosX;
      y = ry;

      let sx;
      let sy;
      let size = baseDot;
      let alpha = 1;

      if (flat > 0.999) {
        sx = cx + x * mapZoom;
        sy = cy - y * mapZoom;
        size = baseDot * 1.15;
      } else {
        const depth = CAMERA_Z - z;
        if (depth < 0.25) continue;
        const scale = focal / depth;
        // blend the perspective scale toward the flat-map scale
        const s = scale * round + mapZoom * flat;
        sx = cx + x * s;
        sy = cy - y * s;
        size = baseDot * (0.72 + (scale / focal) * 0.85);
        // dots on the far side fade out; that depth cue is what makes the
        // point cloud read as a sphere rather than a disc
        alpha = clamp01((z + RADIUS) / (RADIUS * 1.7)) * 0.85 + 0.15;
        alpha = alpha * round + flat;
      }

      if (p.land) landDots.push(sx, sy, size * 1.3, alpha);
      else seaDots.push(sx, sy, size, alpha);
    }

    paint(seaDots, colors.sea, 0.62);
    paint(landDots, colors.land, 1);

    if (flat > 0.05) drawPins(cx, cy, focal, mapZoom, flat, round, cosY, sinY, cosX, sinX);
  }

  function paint(list, color, alphaScale) {
    ctx.fillStyle = color;
    let current = -1;
    for (let i = 0; i < list.length; i += 4) {
      const a = Math.round(list[i + 3] * alphaScale * 20) / 20;
      if (a !== current) { ctx.globalAlpha = a; current = a; }
      const size = list[i + 2];
      ctx.fillRect(list[i] - size / 2, list[i + 1] - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }

  function drawPins(cx, cy, focal, mapZoom, flat, round, cosY, sinY, cosX, sinX) {
    const pulse = 0.5 + Math.sin(state.time * 3.4) * 0.5;
    ctx.fillStyle = colors.pin;
    ctx.strokeStyle = colors.pin;

    pins.forEach((pin, i) => {
      let x = pin.sphere.x * round + pin.plane.x * flat;
      let y = pin.sphere.y * round + pin.plane.y * flat;
      let z = pin.sphere.z * round + pin.plane.z * flat;

      const rx = x * cosY + z * sinY;
      const rz = -x * sinY + z * cosY;
      x = rx;
      const ry = y * cosX - rz * sinX;
      z = y * sinX + rz * cosX;
      y = ry;

      const depth = CAMERA_Z - z;
      if (depth < 0.25) return;
      const s = (focal / depth) * round + mapZoom * flat;
      const sx = cx + x * s;
      const sy = cy - y * s;
      const beat = 0.5 + Math.sin(state.time * 3.4 + i * 1.3) * 0.5;

      ctx.globalAlpha = flat;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(s * 0.016, 2.4), 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = flat * (0.42 - beat * 0.3);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(s * 0.016, 2.4) + 4 + beat * 14, 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.globalAlpha = 1;
    void pulse;
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    state.time += 0.016;
    const globeness = 1 - easeInOut(clamp01(state.progress));
    if (!drag.active) {
      state.auto += (1 - state.auto) * 0.02;
      state.velocity *= 0.94;
      state.pitch *= 0.985;
    }
    state.hover += (state.hoverTarget - state.hover) * 0.06;
    state.spin += (spinRate * state.auto + state.velocity) * globeness;
    state.progress += (state.target - state.progress) * 0.04;
    draw();
  }

  /* ---- pointer interaction ------------------------------------------------
     Drag (mouse, pen or a sideways swipe) turns the globe and lets it coast
     when released; hovering tilts it a little toward the cursor. When left
     alone it goes back to its slow spin. touch-action: pan-y keeps vertical
     swipes scrolling the page on a phone. */
  const drag = { active: false, id: 0, x: 0, y: 0, t: 0 };
  const MAX_PITCH = 0.7;
  const onDown = (e) => {
    if (state.progress > 0.5 || (e.pointerType === 'mouse' && e.button !== 0)) return;
    drag.active = true; drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp;
    state.auto = 0; state.velocity = 0;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
    canvas.classList.add('is-dragging');
  };
  const onMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    if (!drag.active) {
      if (e.pointerType === 'mouse') state.hoverTarget = ((e.clientY - rect.top) / rect.height - 0.5) * -0.22;
      return;
    }
    if (e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    const dt = Math.max(e.timeStamp - drag.t, 1);
    drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp;
    // A full-width drag is a half turn.
    const turn = (dx / Math.max(rect.width, 1)) * Math.PI;
    state.spin += turn;
    state.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, state.pitch - (dy / Math.max(rect.height, 1)) * Math.PI * 0.6));
    // Per-frame (≈16 ms) speed of the last movement, for the coast after release.
    state.velocity = reduced ? 0 : Math.max(-0.12, Math.min(0.12, turn * (16 / dt)));
    if (reduced) draw();
  };
  const onUp = (e) => {
    if (!drag.active || e.pointerId !== drag.id) return;
    drag.active = false;
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* never captured */ }
    canvas.classList.remove('is-dragging');
  };
  const onLeave = () => { state.hoverTarget = 0; };
  if (mode === 'globe') {
    canvas.classList.add('is-interactive');
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('pointerleave', onLeave);
  }

  const onResize = () => resize();
  window.addEventListener('resize', onResize);

  // Restyle when the theme flips.
  const onTheme = () => { colors = readColors(canvas); draw(); };
  window.addEventListener('themechange', onTheme);
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener?.('change', onTheme);

  const start = () => {
    if (!raf && ready && onScreen && pageVisible && !disposed && !reduced) raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };
  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) start(); else stop();
    });
    io.observe(canvas);
  }
  const onVisibility = () => {
    pageVisible = !document.hidden;
    if (pageVisible) start(); else stop();
  };
  document.addEventListener('visibilitychange', onVisibility);

  resize();
  if (reduced) {
    state.progress = state.target;
    draw();
  } else {
    // The first frame is already drawn by resize(); the loop starts once the
    // main thread is idle, so it never competes with first paint.
    const kick = () => { ready = true; start(); };
    if ('requestIdleCallback' in window) window.requestIdleCallback(kick, { timeout: 700 });
    else setTimeout(kick, 200);
  }

  return {
    /** Flatten into the map (true) or wrap back into the globe (false). */
    setFlat(on) {
      state.target = on ? 1 : 0;
      if (reduced) { state.progress = state.target; draw(); }
    },
    destroy() {
      disposed = true;
      stop();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('themechange', onTheme);
      media.removeEventListener?.('change', onTheme);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
      void disposed;
    },
  };
}
