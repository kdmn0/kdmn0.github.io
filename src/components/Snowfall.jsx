import { useEffect, useRef } from 'react';
import { useLenis } from 'lenis/react';

// Snow season: 1 December – 15 January (local time).
function isSnowSeason(date = new Date()) {
  const month = date.getMonth(); // 0 = January
  const day = date.getDate();
  return month === 11 || (month === 0 && day <= 15);
}

// Flakes are drawn in a few opacity layers, one fill() per layer.
const ALPHA_LAYERS = 4;
const layerAlpha = (layer) => 0.25 + ((layer + 0.5) / ALPHA_LAYERS) * 0.55;

// top: first visible row (flakes start just above it), bottom: viewport height.
function createFlake(width, top, bottom, randomY = true) {
  // depth: 0 = far (small, slow, faint), 1 = near (big, fast, bright)
  const depth = Math.random();
  return {
    x: Math.random() * width,
    y: randomY ? top + Math.random() * (bottom - top) : top - 10,
    depth,
    r: 0.6 + depth * 2.2,
    speed: 0.25 + depth * 0.9,
    drift: (Math.random() - 0.5) * 0.3,
    sway: 0.4 + Math.random() * 0.8,
    phase: Math.random() * Math.PI * 2,
    layer: Math.min(ALPHA_LAYERS - 1, Math.floor(depth * ALPHA_LAYERS)),
  };
}

// The sticky navbar blurs what's behind it (backdrop-filter). Keeping snow out
// from under it saves the browser re-blurring the navbar on every frame.
function headerBottom() {
  const header = document.querySelector('header');
  if (!header) return 0;
  const pos = getComputedStyle(header).position;
  if (pos !== 'sticky' && pos !== 'fixed') return 0;
  const r = header.getBoundingClientRect();
  return r.top <= 0 ? Math.max(0, Math.round(r.bottom)) : 0;
}

// --- Snow piles on boxes -------------------------------------------------

const BIN_W = 3; // px per height-map column
const MAX_PILE = 7; // px, tallest a pile can grow
const LAND_DEPTH = 0.35; // flakes "behind" this depth fall past boxes
const LEDGE_SELECTOR = 'main [class*="rounded-"]';
const MAX_LEDGES = 80;

// --- Snowballs -----------------------------------------------------------

const GRAVITY = 0.35; // px / frame²
const BALL_MIN_R = 5; // smaller than this just crumbles on release
const BALL_MAX_R = 26;
const SPLAT_SPEED = 7; // impacts faster than this burst the ball
const MAX_THROW = 38; // px / frame
const GRAB_PILE = 1.2; // px of snow needed under the cursor to start a ball

// No WebGL, or WebGL on a software rasteriser, means the browser composites
// without the GPU: a full-screen animated canvas is expensive there.
function isLowPowerGraphics() {
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return true;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|software|basic render/i.test(renderer);
  } catch {
    return true;
  }
}

function hasSurface(el) {
  const s = getComputedStyle(el);
  if (s.position === 'fixed' || s.visibility === 'hidden' || s.pointerEvents === 'none') return false;
  if (parseFloat(s.borderTopWidth) > 0) return true;
  const bg = s.backgroundColor;
  return bg && bg !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(bg);
}

// Outermost visible "boxes": rounded elements with a border or a background.
function findLedges() {
  const found = [];
  for (const el of document.querySelectorAll(LEDGE_SELECTOR)) {
    if (found.length >= MAX_LEDGES) break;
    if (el.closest('canvas, [aria-hidden="true"]')) continue;
    if (found.some((other) => other.contains(el))) continue;
    const { width, height } = el.getBoundingClientRect();
    if (width < 60 || height < 28) continue;
    if (!hasSurface(el)) continue;
    found.push(el);
  }
  return found;
}

function radiusOf(el) {
  return Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, 24);
}

function shake(el, nx, ny, strength) {
  const d = Math.min(6, 1.5 + strength * 0.25);
  el.animate?.(
    [
      { transform: 'translate(0, 0)' },
      { transform: `translate(${nx * d}px, ${ny * d}px)` },
      { transform: `translate(${-nx * d * 0.4}px, ${-ny * d * 0.4}px)` },
      { transform: 'translate(0, 0)' },
    ],
    { duration: 260, easing: 'ease-out', composite: 'add' },
  );
}

export default function Snowfall() {
  const canvasRef = useRef(null);
  const redrawRef = useRef(null);

  const lenisRef = useRef(null);

  const lenis = useLenis(() => redrawRef.current?.());
  useEffect(() => {
    lenisRef.current = lenis;
  }, [lenis]);

  useEffect(() => {
    if (!isSnowSeason()) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return undefined;

    const lowPower = isLowPowerGraphics();
    let width = 0;
    let height = 0;
    let top = 0; // viewport y where the canvas starts (bottom of the sticky navbar)
    let flakes = [];
    let rafId = 0;
    let last = 0;

    let ledges = []; // elements
    const piles = new WeakMap(); // element -> { bins, radius }
    let lastVisible = [];

    // Snowball state
    const pointer = { x: -1, y: -1, history: [] }; // history: { x, y, t }
    let ball = null; // { x, y, vx, vy, r, held, rest }
    let bits = []; // splat particles { x, y, vx, vy, r, life }
    let cursorSet = '';
    let suppressClickUntil = 0;

    const pileFor = (el, w) => {
      let p = piles.get(el);
      const n = Math.max(2, Math.ceil(w / BIN_W));
      if (!p || p.bins.length !== n) {
        p = { bins: new Float32Array(n), radius: radiusOf(el) };
        piles.set(el, p);
      }
      return p;
    };

    // The canvas covers the viewport below the navbar. Drawing still uses
    // viewport coordinates: the transform shifts everything up by `top`.
    const layoutCanvas = () => {
      // Soft dots don't need retina sharpness; fewer pixels = cheaper full-screen repaints.
      const dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      top = Math.min(headerBottom(), height);
      canvas.style.top = `${top}px`;
      canvas.style.height = `${height - top}px`;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.max(1, Math.round((height - top) * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, -top * dpr);
    };

    const refreshLedges = () => {
      ledges = findLedges();
      // Navbar height can change (mobile menu, a page without the navbar).
      if (headerBottom() !== top) layoutCanvas();
    };

    const resize = () => {
      layoutCanvas();
      let target = Math.max(40, Math.min(180, Math.round((width * height) / 9500)));
      if (lowPower) target = Math.round(target * 0.5);
      if (flakes.length > target) flakes.length = target;
      while (flakes.length < target) flakes.push(createFlake(width, top, height));
      refreshLedges();
    };

    // Pile height cap shrinks towards the rounded corners.
    const capAt = (i, n, radius) => {
      const edge = Math.min(i, n - 1 - i) * BIN_W;
      const inset = Math.max(0, edge - radius * 0.4);
      return Math.min(MAX_PILE, inset * 0.45);
    };

    const deposit = (pile, x, amount, spread = 4) => {
      const { bins, radius } = pile;
      const n = bins.length;
      const c = Math.round(x / BIN_W);
      const s2 = spread * spread * 0.5;
      for (let k = -spread; k <= spread; k++) {
        const i = c + k;
        if (i < 0 || i >= n) continue;
        const add = amount * Math.exp(-(k * k) / s2);
        bins[i] = Math.min(capAt(i, n, radius), bins[i] + add);
      }
    };

    // Take snow out of a pile around x; returns the area removed (px²).
    const scoop = (pile, x, reach = 7, rate = 0.5) => {
      const { bins } = pile;
      const c = Math.round(x / BIN_W);
      let area = 0;
      for (let k = -reach; k <= reach; k++) {
        const i = c + k;
        if (i < 0 || i >= bins.length) continue;
        const take = Math.min(bins[i], rate * (1 - Math.abs(k) / (reach + 1)));
        bins[i] -= take;
        area += take * BIN_W;
      }
      return area;
    };

    const pileHeightAt = (entry, x) => entry.pile.bins[Math.floor((x - entry.rect.left) / BIN_W)] ?? 0;

    // The pile the cursor is on (just above a box's top edge), if any.
    const pileAt = (x, y, visible) => {
      for (const entry of visible) {
        const { rect } = entry;
        if (x < rect.left + 2 || x > rect.right - 2) continue;
        const h = pileHeightAt(entry, x);
        if (y >= rect.top - h - 10 && y <= rect.top + 6) return { entry, h };
      }
      return null;
    };

    // Let tall columns slide onto their neighbours so piles look soft.
    const settle = (bins, dt) => {
      for (let i = 1; i < bins.length; i++) {
        const diff = bins[i] - bins[i - 1];
        if (Math.abs(diff) > 0.8) {
          const move = diff * 0.25;
          bins[i] -= move;
          bins[i - 1] += move;
        }
      }
      for (let i = 0; i < bins.length; i++) {
        bins[i] = Math.max(0, bins[i] - 0.0006 * dt); // very slow melt
      }
    };

    const burst = (x, y, r, nx = 0, ny = -1) => {
      const count = Math.round(6 + r * 1.6);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 1 + Math.random() * (2 + r * 0.12);
        bits.push({
          x: x + Math.cos(a) * r * 0.5,
          y: y + Math.sin(a) * r * 0.5,
          vx: Math.cos(a) * s + nx * 2,
          vy: Math.sin(a) * s + ny * 2 - 1.5,
          r: 0.8 + Math.random() * 1.8,
          life: 1,
        });
      }
    };

    const setCursor = (value) => {
      if (cursorSet === value) return;
      cursorSet = value;
      document.documentElement.style.cursor = value;
    };

    // --- Snowball physics ---------------------------------------------------

    const updateBall = (visible, dt) => {
      if (!ball) return;

      if (ball.held) {
        ball.x = pointer.x;
        ball.y = pointer.y;
        // Dragging along a pile keeps rolling more snow into the ball.
        const hit = pileAt(pointer.x, pointer.y, visible);
        if (hit && ball.r < BALL_MAX_R) {
          const area = scoop(hit.entry.pile, pointer.x - hit.entry.rect.left, 7, 0.35 * dt);
          ball.r = Math.min(BALL_MAX_R, Math.sqrt(ball.r * ball.r + (area * 1.4) / Math.PI));
        }
        return;
      }

      ball.vy += GRAVITY * dt;
      ball.vx *= 0.998;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      // Window walls.
      if (ball.x - ball.r < 0 || ball.x + ball.r > width) {
        const speed = Math.abs(ball.vx);
        const nx = ball.x - ball.r < 0 ? 1 : -1;
        if (speed > SPLAT_SPEED * 1.4) {
          burst(ball.x, ball.y, ball.r, nx, 0);
          ball = null;
          return;
        }
        ball.x = nx > 0 ? ball.r : width - ball.r;
        ball.vx = -ball.vx * 0.45;
      }
      if (ball.y - ball.r > height + 40 || ball.y < -height) {
        ball = null;
        return;
      }

      // Boxes are solid.
      for (const { el, rect, pile } of visible) {
        const cx = Math.max(rect.left, Math.min(ball.x, rect.right));
        const cy = Math.max(rect.top, Math.min(ball.y, rect.bottom));
        const dx = ball.x - cx;
        const dy = ball.y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 >= ball.r * ball.r) continue;

        let nx;
        let ny;
        let depth;
        if (d2 > 0.0001) {
          const d = Math.sqrt(d2);
          nx = dx / d;
          ny = dy / d;
          depth = ball.r - d;
        } else {
          // Centre is inside the box: push out through the nearest side.
          const sides = [
            [ball.x - rect.left, -1, 0],
            [rect.right - ball.x, 1, 0],
            [ball.y - rect.top, 0, -1],
            [rect.bottom - ball.y, 0, 1],
          ].sort((a, b) => a[0] - b[0]);
          [, nx, ny] = sides[0];
          depth = sides[0][0] + ball.r;
        }

        const impact = -(ball.vx * nx + ball.vy * ny);
        if (impact <= 0) continue;

        if (impact > SPLAT_SPEED || ball.r < BALL_MIN_R) {
          shake(el, -nx, -ny, impact);
          if (ny < -0.5) deposit(pile, ball.x - rect.left, ball.r * 0.35, Math.round(ball.r / BIN_W) + 2);
          burst(ball.x, ball.y, ball.r, nx, ny);
          ball = null;
          return;
        }

        // Soft bounce.
        ball.x += nx * depth;
        ball.y += ny * depth;
        ball.vx += nx * impact * 1.4;
        ball.vy += ny * impact * 1.4;
        if (impact > 2.5) shake(el, -nx, -ny, impact * 0.5);

        // Resting on top of a box: after a moment it melts into the pile.
        if (ny < -0.7 && Math.abs(ball.vy) < 1.2) {
          ball.vx *= 0.9;
          ball.rest = (ball.rest || 0) + dt;
          if (ball.rest > 90) {
            deposit(pile, ball.x - rect.left, ball.r * 0.4, Math.round(ball.r / BIN_W) + 2);
            burst(ball.x, ball.y, ball.r * 0.4);
            ball = null;
            return;
          }
        }
      }
    };

    const updateBits = (visible, dt) => {
      if (!bits.length) return;
      const next = [];
      for (const b of bits) {
        b.vy += GRAVITY * 0.7 * dt;
        b.vx *= 0.99;
        const prevY = b.y;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= 0.006 * dt;

        let landed = false;
        if (b.vy > 0) {
          for (const entry of visible) {
            const { rect, pile } = entry;
            if (b.x < rect.left || b.x > rect.right) continue;
            const surface = rect.top - pileHeightAt(entry, b.x);
            if (prevY <= surface && b.y >= surface - 1) {
              deposit(pile, b.x - rect.left, b.r * 0.5, 2);
              landed = true;
              break;
            }
          }
        }
        if (!landed && b.life > 0 && b.y < height + 10) next.push(b);
      }
      bits = next;
    };

    // --- Drawing ------------------------------------------------------------

    // Boxes currently on screen, with fresh positions.
    const collectVisible = () => {
      const visible = [];
      for (const el of ledges) {
        if (!el.isConnected) continue;
        const rect = el.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > height || rect.width < 60) continue;
        visible.push({ el, rect, pile: pileFor(el, rect.width) });
      }
      return visible;
    };

    // Adds the pile's outline to the current path (all piles share one fill).
    const tracePile = (rect, pile) => {
      const { bins } = pile;
      let any = false;
      for (let i = 0; i < bins.length; i++) {
        if (bins[i] > 0.3) {
          any = true;
          break;
        }
      }
      if (!any) return;

      const base = rect.top + 0.5;
      ctx.moveTo(rect.left, base);
      for (let i = 0; i < bins.length; i++) {
        const x = Math.min(rect.left + i * BIN_W + BIN_W / 2, rect.right);
        ctx.lineTo(x, base - bins[i]);
      }
      ctx.lineTo(rect.right, base);
      ctx.closePath();
    };

    const drawBall = () => {
      if (!ball) return;
      const { x, y, r } = ball;
      // A soft offset disc instead of shadowBlur, which is expensive to raster.
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(x, y + 3, r * 1.08, 0, Math.PI * 2);
      ctx.fill();

      const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.7, '#eef2f8');
      g.addColorStop(1, '#c9d3e2');
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
    };

    const render = (visible) => {
      ctx.clearRect(0, top, width, height - top);
      ctx.fillStyle = '#ffffff';

      // One path + fill per opacity layer instead of one per flake.
      for (let layer = 0; layer < ALPHA_LAYERS; layer++) {
        ctx.globalAlpha = layerAlpha(layer);
        ctx.beginPath();
        for (const f of flakes) {
          if (f.layer !== layer) continue;
          ctx.moveTo(f.x + f.r, f.y);
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        }
        ctx.fill();
      }

      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      for (const { rect, pile } of visible) tracePile(rect, pile);
      ctx.fill();

      if (bits.length) {
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        for (const b of bits) {
          // Fade out by shrinking, so all bits can share a single fill.
          const r = b.r * Math.max(0, Math.min(1, b.life * 1.5));
          ctx.moveTo(b.x + r, b.y);
          ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      drawBall();
      ctx.globalAlpha = 1;
    };

    const frame = (now) => {
      // Without GPU compositing every repaint is costly: settle for ~30fps.
      if (lowPower && last && now - last < 30) {
        rafId = requestAnimationFrame(frame);
        return;
      }
      // Normalise to ~60fps steps so speed is the same on 120Hz screens.
      const dt = last ? Math.min((now - last) / 16.67, 3) : 1;
      last = now;
      const t = now / 1000;

      const visible = collectVisible();
      lastVisible = visible;

      for (const f of flakes) {
        const prevY = f.y;
        f.y += f.speed * dt;
        f.x += (f.drift + Math.sin(t * f.sway + f.phase) * 0.35) * dt;

        let landed = false;
        if (f.depth >= LAND_DEPTH) {
          for (const entry of visible) {
            const { rect, pile } = entry;
            if (f.x < rect.left || f.x > rect.right) continue;
            const surface = rect.top - pileHeightAt(entry, f.x);
            if (prevY <= surface && f.y >= surface - 1) {
              deposit(pile, f.x - rect.left, f.r * 1.1);
              landed = true;
              break;
            }
          }
        }

        if (landed || f.y - f.r > height) Object.assign(f, createFlake(width, top, height, false));
        if (f.x < -5) f.x = width + 5;
        else if (f.x > width + 5) f.x = -5;
      }

      updateBall(visible, dt);
      updateBits(visible, dt);
      for (const { pile } of visible) settle(pile.bins, dt);

      if (ball?.held) setCursor('grabbing');
      else {
        const hit = pointer.x >= 0 && pileAt(pointer.x, pointer.y, visible);
        setCursor(hit && hit.h > GRAB_PILE ? 'grab' : '');
      }

      // During a Lenis smooth scroll its scroll event repaints this frame anyway.
      if (lenisRef.current?.isScrolling !== 'smooth') render(visible);
      rafId = requestAnimationFrame(frame);
    };

    // Lenis applies its smooth scroll in its own rAF, which can run after ours.
    // Redrawing on its scroll event keeps piles glued to their boxes.
    redrawRef.current = () => {
      if (rafId) render(collectVisible());
    };

    // --- Pointer input (mouse / pen; touch keeps scrolling the page) ---------

    const onPointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      const t = performance.now();
      pointer.history.push({ x: e.clientX, y: e.clientY, t });
      while (pointer.history.length && t - pointer.history[0].t > 90) pointer.history.shift();
    };

    const onPointerDown = (e) => {
      if (e.pointerType === 'touch' || e.button !== 0 || ball) return;
      const hit = pileAt(e.clientX, e.clientY, lastVisible);
      if (!hit || hit.h <= GRAB_PILE) return;
      e.preventDefault(); // no text selection / focus while packing snow
      onPointerMove(e);
      const area = scoop(hit.entry.pile, e.clientX - hit.entry.rect.left, 8, 3);
      ball = {
        x: e.clientX,
        y: e.clientY,
        vx: 0,
        vy: 0,
        r: Math.max(3, Math.sqrt((area * 1.4) / Math.PI)),
        held: true,
        rest: 0,
      };
    };

    const onPointerUp = (e) => {
      if (!ball?.held) return;
      onPointerMove(e);
      const h = pointer.history;
      let vx = 0;
      let vy = 0;
      if (h.length > 1) {
        const a = h[0];
        const b = h[h.length - 1];
        const frames = Math.max(1, (b.t - a.t) / 16.67);
        vx = (b.x - a.x) / frames;
        vy = (b.y - a.y) / frames;
      }
      const speed = Math.hypot(vx, vy);
      if (speed > MAX_THROW) {
        vx = (vx / speed) * MAX_THROW;
        vy = (vy / speed) * MAX_THROW;
      }

      suppressClickUntil = performance.now() + 120;
      if (ball.r < BALL_MIN_R) {
        burst(ball.x, ball.y, ball.r);
        ball = null;
        return;
      }
      Object.assign(ball, { held: false, vx, vy, rest: 0 });
    };

    const onClickCapture = (e) => {
      if (performance.now() < suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const start = () => {
      if (rafId) return;
      last = 0;
      rafId = requestAnimationFrame(frame);
    };
    const stop = () => {
      cancelAnimationFrame(rafId);
      rafId = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    resize();
    start();
    // Pages are lazy-loaded and change on navigation: look for boxes again now and then.
    const ledgeTimer = window.setInterval(refreshLedges, 1500);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('click', onClickCapture, true);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      redrawRef.current = null;
      stop();
      setCursor('');
      window.clearInterval(ledgeTimer);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('click', onClickCapture, true);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 h-full w-full"
    />
  );
}
