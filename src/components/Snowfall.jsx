import { useEffect, useRef } from 'react';
import { useLenis } from 'lenis/react';
import { whenHeroReady } from '../lib/heroReady';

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

// clientWidth leaves out the page scrollbar, which the fixed canvas doesn't cover.
const viewportWidth = () => document.documentElement.clientWidth || window.innerWidth;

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
// Rounded boxes in the page (Tailwind rounded-* or the shared .card-base), plus the footer: its top edge is a long, flat
// "ground" for snow to pile on and snowballs to land on.
const LEDGE_SELECTOR = 'main [class*="rounded-"], main .card-base, body footer';
const MAX_LEDGES = 80;

// --- Snowballs -----------------------------------------------------------

const GRAVITY = 0.35; // px / frame²
const BALL_MIN_R = 5; // smaller than this just crumbles on release
const BALL_MAX_R = 26;
const SPLAT_SPEED = 7; // impacts faster than this burst the ball
const MAX_THROW = 38; // px / frame
const GRAB_PILE = 1.2; // px of snow needed under the cursor to start a ball

// --- Snowmen -------------------------------------------------------------
// A ball that comes to rest on a box stays there as a base. Dropping a
// ball (not much bigger) onto the top of a stack adds it: 2 balls get a face,
// 3 get arms and a hat. A hard throw knocks parts off.

const MAX_STACKS = 3;
const STACK_DELAY = 20; // frames a ball must rest on a box before it stays
const MAX_PARTS = 3;
// With a mouse, a small finished snowman shows up on its own a while after the
// snow starts, as a hint of what the snow can do (no instructions on screen).
const DEMO_DELAY = 9000; // ms after the snow starts
const DEMO_PARTS = [11, 8.5, 6.5]; // radii, bottom to top
const COAL = '#1c1917';
const CARROT = '#f97316';
const STICK = '#7c5a3a';

const HINTS = {
  stack: { tr: 'Üstüne bir kartopu daha bırak ☃', en: 'Drop another snowball on top ☃' },
  third: { tr: 'Bir tane daha: kollar ve şapka 🎩', en: 'One more for arms and a hat 🎩' },
  grab: { tr: 'tut · sürükle · fırlat', en: 'hold · drag · throw' },
};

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
  // Page-wide surfaces (the footer) stay put: a whole band wobbling looks broken.
  if (el.getBoundingClientRect().width > window.innerWidth * 0.7) return;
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
    const fixedCtx = canvas?.getContext('2d');
    if (!fixedCtx) return undefined;

    // Piles and snowmen sit on boxes, so they live on a second canvas that is
    // positioned in page coordinates and scrolls with the page. A fixed canvas
    // can't follow scrolling done off the main thread (touch scrolling on phones),
    // so piles drawn on it trail behind their boxes.
    const pileLayer = document.createElement('div');
    pileLayer.setAttribute('aria-hidden', 'true');
    pileLayer.style.cssText =
      'position:absolute;left:0;top:0;width:100%;height:0;overflow:hidden;pointer-events:none;z-index:40;contain:layout paint';
    const pileCanvas = document.createElement('canvas');
    pileCanvas.style.cssText = 'position:absolute;left:0;top:0;will-change:transform';
    pileLayer.appendChild(pileCanvas);
    document.body.appendChild(pileLayer);
    const pileCtx = pileCanvas.getContext('2d');
    // The draw helpers below paint on `ctx`; render switches it between canvases.
    let ctx = fixedCtx;

    const lowPower = isLowPowerGraphics();
    let dpr = 1;
    let width = 0;
    let height = 0;
    let allocHeight = 0; // canvas height in px; only grows, so the mobile URL bar doesn't reallocate it
    let top = 0; // viewport y where the canvas starts (bottom of the sticky navbar)
    let flakes = [];
    let rafId = 0;
    let last = 0;
    let fadeStart = 0; // the snow fades in when it starts

    // Pile canvas placement, in page coordinates: it spans the viewport plus
    // `pileBuffer` above and below, and is moved when scrolling nears its edge.
    let pileBuffer = 0;
    let pileTop = 0;
    let pileHeight = 0;
    let pageHeight = -1;
    let pilesChanged = true; // snow added or moved since the last pile draw
    let pilesDrawnAt = 0;
    let drawnBoxes = []; // [el, left, pageTop, width] per box at the last pile draw

    let ledges = []; // elements
    const piles = new WeakMap(); // element -> { bins, radius }
    let lastVisible = [];

    // Snowball state
    const pointer = { x: -1, y: -1, history: [] }; // history: { x, y, t }
    let ball = null; // { x, y, vx, vy, r, held, rest }
    let bits = []; // splat particles { x, y, vx, vy, r, life }
    let stacks = []; // snowmen { el, ox, parts: [{ r, pop }] } — ox is x within the box
    let props = []; // flying coal / carrot / hat / sticks { kind, x, y, vx, vy, rot, vr, s, life }
    let hint = null; // { text, stack, life }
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
      const nextDpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.5);
      const nextWidth = viewportWidth();
      const nextTop = Math.min(headerBottom(), window.innerHeight);
      height = window.innerHeight;
      // Phones resize the viewport as the URL bar slides in and out while
      // scrolling. Reallocating (and so clearing) the canvases each time
      // flickers, so a shorter viewport just leaves the bottom unused.
      const sameWidth = nextWidth === width && nextDpr === dpr;
      if (sameWidth && nextTop === top && height <= allocHeight) return;
      // A new width (rotation, desktop resize) starts over at the current height.
      allocHeight = sameWidth ? Math.max(height, allocHeight) : height;
      dpr = nextDpr;
      width = nextWidth;
      top = nextTop;
      canvas.style.top = `${top}px`;
      canvas.style.height = `${allocHeight - top}px`;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.max(1, Math.round((allocHeight - top) * dpr));
      fixedCtx.setTransform(dpr, 0, 0, dpr, 0, -top * dpr);

      pileBuffer = Math.round(allocHeight * 0.75);
      pileHeight = allocHeight + pileBuffer * 2;
      pileCanvas.width = Math.round(width * dpr);
      pileCanvas.height = Math.round(pileHeight * dpr);
      pileCanvas.style.width = `${width}px`;
      pileCanvas.style.height = `${pileHeight}px`;
      pileTop = Number.NaN; // forces a reposition and redraw
    };

    const refreshLedges = () => {
      ledges = findLedges();
      // Navbar height can change (mobile menu, a page without the navbar).
      // The scrollbar can appear or go away without a resize event (page height
      // changes on navigation), which changes the visible width.
      if (viewportWidth() !== width) resize();
      else if (headerBottom() !== top) layoutCanvas();
    };

    const resize = () => {
      layoutCanvas();
      let target = Math.max(40, Math.min(180, Math.round((width * allocHeight) / 9500)));
      if (lowPower) target = Math.round(target * 0.5);
      if (flakes.length > target) flakes.length = target;
      while (flakes.length < target) flakes.push(createFlake(width, top, height));
      refreshLedges();
    };

    // Pile height cap shrinks towards the rounded corners.
    const capAt = (i, n, radius) => {
      const edge = Math.min(i, n - 1 - i) * BIN_W;
      // Snow thins out over the rounded corner (it follows the curve, see cornerDrop).
      const inset = Math.max(0, edge - radius * 0.2);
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
      pilesChanged = true;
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

    // How far the box's rounded top edge dips below rect.top at x: 0 along the
    // flat middle, up to the corner radius at the very ends.
    const cornerDrop = (rect, radius, x) => {
      const r = Math.min(radius, rect.height / 2, rect.width / 2);
      if (r <= 0) return 0;
      const d = Math.max(rect.left + r - x, x - (rect.right - r), 0);
      if (d <= 0) return 0;
      const k = Math.min(d, r);
      return r - Math.sqrt(r * r - k * k);
    };

    // y of the top of the snow (or of the box itself where there's none) at x.
    const surfaceAt = (entry, x) =>
      entry.rect.top + cornerDrop(entry.rect, entry.pile.radius, x) - pileHeightAt(entry, x);

    // The pile the cursor is on (just above a box's top edge), if any.
    const pileAt = (x, y, visible) => {
      for (const entry of visible) {
        const { rect } = entry;
        if (x < rect.left + 2 || x > rect.right - 2) continue;
        const h = pileHeightAt(entry, x);
        const surface = surfaceAt(entry, x);
        if (y >= surface - 10 && y <= surface + h + 6) return { entry, h };
      }
      return null;
    };

    // Let tall columns slide onto their neighbours so piles look soft.
    const settle = (bins, dt) => {
      for (let i = 1; i < bins.length; i++) {
        const diff = bins[i] - bins[i - 1];
        if (Math.abs(diff) > 0.8) {
          pilesChanged = true;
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

    // --- Snowmen -------------------------------------------------------------

    // Part centres in viewport coordinates, bottom to top.
    const stackGeometry = (stack, rect) => {
      const base = stack.parts[0].r;
      const x = Math.max(rect.left + base, Math.min(rect.left + stack.ox, rect.right - base));
      const geo = [];
      let prev = null;
      for (const p of stack.parts) {
        // The base sinks a little into the snow; each ball nestles into the one below.
        const y = prev
          ? prev.y - (prev.r + p.r) * 0.78
          : rect.top + cornerDrop(rect, piles.get(stack.el)?.radius ?? 0, x) - p.r * 0.85;
        prev = { x, y, r: p.r };
        geo.push(prev);
      }
      return geo;
    };

    // True the first time a hint is asked for (remembered across visits).
    const firstTime = (key) => {
      try {
        if (localStorage.getItem(`snow-hint-${key}`)) return false;
        localStorage.setItem(`snow-hint-${key}`, '1');
      } catch {
        // Storage blocked: still show it, just not remembered.
      }
      return true;
    };
    const hintText = (key) => HINTS[key][document.documentElement.lang?.startsWith('en') ? 'en' : 'tr'];

    const showHint = (key, stack) => {
      if (firstTime(key)) hint = { text: hintText(key), stack, life: 330 };
    };

    // --- Demo snowman and the grab hint (mouse / trackpad only) -----------

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    let demoPlaced = !finePointer;
    const demoTimers = [];
    let grabHover = 0; // frames the cursor has rested on grabbable snow
    let grabHinted = !finePointer;
    let cursorHint = null; // { text, life }

    const placeDemo = (visible, now) => {
      if (demoPlaced || !fadeStart || now - fadeStart < DEMO_DELAY || ball || stacks.length) return;
      for (const { el, rect } of visible) {
        if (rect.width < 110 || rect.top < top + 70 || rect.top > height - 30) continue;
        for (const ox of [rect.width - 26, 26]) {
          const x = rect.left + ox;
          // Only where nothing but background is above the box, so no text gets covered.
          const clear = [8, 26, 46].every((dy) => {
            const hit = document.elementFromPoint(x, rect.top - dy);
            return hit && hit !== el && hit.contains(el);
          });
          if (!clear) continue;
          demoPlaced = true;
          const stack = { el, ox, parts: [{ r: DEMO_PARTS[0], pop: 12 }] };
          stacks.push(stack);
          // Built up one ball at a time.
          for (let i = 1; i < DEMO_PARTS.length; i++) {
            demoTimers.push(
              window.setTimeout(() => {
                if (stacks.includes(stack) && stack.parts.length === i) stack.parts.push({ r: DEMO_PARTS[i], pop: 12 });
              }, i * 300),
            );
          }
          return;
        }
      }
    };

    const addStack = (el, rect, b) => {
      if (stacks.length >= MAX_STACKS) {
        // Make room by melting the oldest lone base; finished snowmen stay.
        const i = stacks.findIndex((s) => s.parts.length < 2);
        if (i === -1) return false;
        const old = stacks[i];
        const oldRect = old.el.isConnected ? old.el.getBoundingClientRect() : null;
        if (oldRect) for (const g of stackGeometry(old, oldRect)) burst(g.x, g.y, g.r * 0.6);
        stacks.splice(i, 1);
      }
      const stack = { el, ox: b.x - rect.left, parts: [{ r: b.r, pop: 10 }] };
      stacks.push(stack);
      showHint('stack', stack);
      return true;
    };

    const spawnProps = (head, mid, dirx, withHat) => {
      const fling = (kind, x, y, s) =>
        props.push({
          kind,
          x,
          y,
          s,
          vx: dirx * (2 + Math.random() * 2) + (Math.random() - 0.5) * 2,
          vy: -2 - Math.random() * 3,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.4,
          life: 1,
        });
      fling('coal', head.x - head.r * 0.33, head.y - head.r * 0.15, head.r);
      fling('coal', head.x + head.r * 0.33, head.y - head.r * 0.15, head.r);
      fling('carrot', head.x, head.y, head.r);
      if (withHat) {
        fling('hat', head.x, head.y - head.r, head.r);
        fling('stick', mid.x - mid.r, mid.y, mid.r);
        fling('stick', mid.x + mid.r, mid.y, mid.r);
      }
    };

    // Knock off part `index` and everything above it.
    const knock = (stack, rect, index, dirx, diry, impact) => {
      const geo = stackGeometry(stack, rect);
      const count = stack.parts.length;
      for (let i = index; i < geo.length; i++) burst(geo[i].x, geo[i].y, geo[i].r, dirx, diry);
      if (count >= 2) spawnProps(geo[count - 1], geo[1], dirx, count >= 3);
      stack.parts.length = index;
      if (!index) stacks = stacks.filter((s) => s !== stack);
      if (hint?.stack === stack) hint = null;
      shake(stack.el, dirx, diry, impact);
    };

    // A flying ball meeting a snowman: stack onto it, knock it, or bounce off.
    // Returns true when the ball is used up.
    const collideStacks = (byEl) => {
      for (const stack of stacks) {
        const entry = byEl.get(stack.el);
        if (!entry) continue;
        const geo = stackGeometry(stack, entry.rect);
        for (let i = geo.length - 1; i >= 0; i--) {
          const p = geo[i];
          const dx = ball.x - p.x;
          const dy = ball.y - p.y;
          const sum = ball.r + p.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= sum * sum) continue;

          const d = Math.sqrt(d2) || 0.001;
          const nx = dx / d;
          const ny = dy / d;
          const impact = -(ball.vx * nx + ball.vy * ny);
          const onTop = i === geo.length - 1 && ny < -0.45;

          // Anything not much bigger than the top ball is accepted and packed
          // down to a nice proportion, so you don't need pixel-perfect sizes.
          if (onTop && stack.parts.length < MAX_PARTS && impact < SPLAT_SPEED && ball.r <= p.r * 1.25) {
            stack.parts.push({ r: Math.max(4, Math.min(ball.r, p.r * 0.8)), pop: 12 });
            burst(p.x, p.y - p.r, ball.r * 0.35);
            if (stack.parts.length === 2) showHint('third', stack);
            else if (hint?.stack === stack) hint = null;
            if (stack.parts.length === MAX_PARTS) burst(p.x, p.y - p.r - ball.r * 2, ball.r * 1.2);
            ball = null;
            return true;
          }

          if (impact > SPLAT_SPEED * 0.8) {
            knock(stack, entry.rect, i, -nx, -ny, impact);
            burst(ball.x, ball.y, ball.r, nx, ny);
            ball = null;
            return true;
          }

          if (impact > 0) {
            ball.x = p.x + nx * sum;
            ball.y = p.y + ny * sum;
            ball.vx += nx * impact * 1.4;
            ball.vy += ny * impact * 1.4;
          }
          // Too big (or the snowman is finished): roll off instead of balancing.
          if (onTop) ball.vx += (dx === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(dx)) * 0.6;
          return false;
        }
      }
      return false;
    };

    const updateProps = (dt) => {
      if (!props.length) return;
      for (const p of props) {
        p.vy += GRAVITY * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.life -= 0.012 * dt;
      }
      props = props.filter((p) => p.life > 0 && p.y < height + 30);
    };

    // --- Snowball physics ---------------------------------------------------

    const updateBall = (visible, byEl, dt) => {
      if (!ball) return;

      if (ball.held) {
        ball.x = pointer.x;
        ball.y = pointer.y;
        // Dragging along a pile keeps rolling more snow into the ball.
        const hit = pileAt(pointer.x, pointer.y, visible);
        if (hit && ball.r < BALL_MAX_R) {
          const area = scoop(hit.entry.pile, pointer.x - hit.entry.rect.left, 7, 0.35 * dt);
          ball.r = Math.min(BALL_MAX_R, Math.sqrt(ball.r * ball.r + (area * 2.4) / Math.PI));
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

      if (collideStacks(byEl)) return;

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

        // Resting on top of a box: it stays as a snowman base, or (when there
        // are already enough snowmen) melts into the pile after a moment.
        if (ny < -0.7 && Math.abs(ball.vy) < 1.2) {
          ball.vx *= 0.9;
          ball.rest = (ball.rest || 0) + dt;
          if (ball.rest > STACK_DELAY && Math.abs(ball.vx) < 0.6 && addStack(el, rect, ball)) {
            ball = null;
            return;
          }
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
            const surface = surfaceAt(entry, b.x);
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
    // Boxes on screen or close to it (the pile canvas reaches past the viewport).
    let visibleScrollY = 0; // window.scrollY when these rects were read
    const collectVisible = () => {
      const visible = [];
      visibleScrollY = window.scrollY;
      for (const el of ledges) {
        if (!el.isConnected) continue;
        const rect = el.getBoundingClientRect();
        if (rect.bottom < -height || rect.top > height * 2 || rect.width < 60) continue;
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

      // Top of the snow, left to right, then back along the box's rounded top
      // edge, so snow hugs the corners instead of hanging past them.
      const n = bins.length;
      const xs = (i) => Math.min(rect.left + i * BIN_W + BIN_W / 2, rect.right);
      const edge = (x) => rect.top + 0.5 + cornerDrop(rect, pile.radius, x);
      ctx.moveTo(rect.left, edge(rect.left));
      for (let i = 0; i < n; i++) ctx.lineTo(xs(i), edge(xs(i)) - bins[i]);
      ctx.lineTo(rect.right, edge(rect.right));
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(xs(i), edge(xs(i)));
      ctx.closePath();
    };

    const drawSnowball = (x, y, r, shadow = true) => {
      if (shadow) {
        // A soft offset disc instead of shadowBlur, which is expensive to raster.
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(x, y + 3, r * 1.08, 0, Math.PI * 2);
        ctx.fill();
      }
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

    const drawBall = () => {
      if (ball) drawSnowball(ball.x, ball.y, ball.r);
    };

    const dot = (x, y, r) => {
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    };

    const drawCarrot = (x, y, r) => {
      ctx.fillStyle = CARROT;
      ctx.beginPath();
      ctx.moveTo(x, y - r * 0.1);
      ctx.lineTo(x + r * 0.75, y + r * 0.02);
      ctx.lineTo(x, y + r * 0.13);
      ctx.closePath();
      ctx.fill();
    };

    const drawHat = (x, y, r) => {
      // (x, y) is the middle of the brim.
      ctx.fillStyle = COAL;
      ctx.fillRect(x - r * 0.78, y - r * 0.08, r * 1.56, Math.max(2, r * 0.16));
      ctx.fillRect(x - r * 0.5, y - r * 0.9, r * 1.0, r * 0.84);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x - r * 0.5, y - r * 0.24, r * 1.0, r * 0.16);
    };

    const drawStick = (x0, y0, x1, y1, w) => {
      ctx.strokeStyle = STICK;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      // A little twig near the hand.
      const tx = x0 + (x1 - x0) * 0.72;
      const ty = y0 + (y1 - y0) * 0.72;
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + (x1 - x0) * 0.12, ty - Math.abs(x1 - x0) * 0.22);
      ctx.stroke();
    };

    const drawSnowman = (stack, rect) => {
      const geo = stackGeometry(stack, rect);
      const n = geo.length;
      const base = geo[0];

      // Contact shadow on the box.
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.ellipse(base.x, rect.top + 1, base.r * 0.95, Math.max(1.5, base.r * 0.18), 0, 0, Math.PI * 2);
      ctx.fill();

      // Arms go behind the body.
      if (n >= 3) {
        const m = geo[1];
        const w = Math.max(1.5, m.r * 0.12);
        ctx.globalAlpha = 1;
        for (const side of [-1, 1]) {
          drawStick(m.x + side * m.r * 0.6, m.y - m.r * 0.1, m.x + side * m.r * 1.9, m.y - m.r * 0.95, w);
        }
      }

      stack.parts.forEach((part, i) => {
        // Freshly added balls squash-bounce for a moment.
        const s = 1 + 0.012 * Math.max(0, part.pop);
        drawSnowball(geo[i].x, geo[i].y, geo[i].r * s, i === 0);
      });

      if (n < 2) return;
      const head = geo[n - 1];
      const body = geo[n >= 3 ? 1 : 0];

      ctx.globalAlpha = 1;
      ctx.fillStyle = COAL;
      ctx.beginPath();
      // Buttons.
      const br = Math.max(1, body.r * 0.08);
      for (const k of [-0.32, 0, 0.32]) dot(body.x, body.y + body.r * k, br);
      // Eyes and smile.
      const er = Math.max(1.1, head.r * 0.1);
      dot(head.x - head.r * 0.33, head.y - head.r * 0.18, er);
      dot(head.x + head.r * 0.33, head.y - head.r * 0.18, er);
      const mr = Math.max(0.8, head.r * 0.06);
      for (let k = -2; k <= 2; k++) {
        const a = Math.PI / 2 + k * 0.32;
        dot(head.x + Math.cos(a) * head.r * 0.5, head.y + Math.sin(a) * head.r * 0.5 - head.r * 0.05, mr);
      }
      ctx.fill();
      drawCarrot(head.x, head.y + head.r * 0.02, head.r);

      if (n >= 3) {
        ctx.save();
        ctx.translate(head.x, head.y);
        ctx.rotate(-0.12);
        drawHat(0, -head.r * 0.72, head.r);
        ctx.restore();
      }
      ctx.fillStyle = '#ffffff';
    };

    const drawProps = () => {
      for (const p of props) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, p.life * 2);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (p.kind === 'coal') {
          ctx.fillStyle = COAL;
          ctx.beginPath();
          dot(0, 0, Math.max(1.1, p.s * 0.1));
          ctx.fill();
        } else if (p.kind === 'carrot') {
          drawCarrot(-p.s * 0.35, 0, p.s);
        } else if (p.kind === 'hat') {
          drawHat(0, p.s * 0.4, p.s);
        } else {
          drawStick(-p.s * 0.65, p.s * 0.4, p.s * 0.65, -p.s * 0.4, Math.max(1.5, p.s * 0.12));
        }
        ctx.restore();
      }
      ctx.fillStyle = '#ffffff';
    };

    // A small dark pill with text; (x, y) is its centre, or its left middle when left.
    const drawPill = (text, x, y, alpha, left = false, size = 12) => {
      ctx.font = `600 ${size}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const w = ctx.measureText(text).width + size * 1.5;
      const h = size * 2;
      const cx = left ? x + w / 2 : x;
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(cx - w / 2, y - h / 2, w, h, h / 2);
      else ctx.rect(cx - w / 2, y - h / 2, w, h);
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#fafafa';
      ctx.fillText(text, cx, y + 0.5);
      ctx.fillStyle = '#ffffff';
    };

    const drawHint = (byEl) => {
      if (!hint) return;
      const entry = byEl.get(hint.stack.el);
      if (!entry || !hint.stack.parts.length) return;
      const geo = stackGeometry(hint.stack, entry.rect);
      const head = geo[geo.length - 1];
      const y = head.y - head.r - (geo.length >= 3 ? head.r * 1.1 : 0) - 16;
      drawPill(hint.text, head.x, y, Math.min(1, hint.life / 30, (330 - hint.life) / 15));
    };

    // Small and soft, just above-right of the cursor: snow sits on top of a box,
    // so above is open space while below is the box and its label.
    const drawCursorHint = () => {
      if (!cursorHint || pointer.x < 0) return;
      const alpha = Math.min(1, cursorHint.life / 20, (220 - cursorHint.life) / 12) * 0.9;
      drawPill(cursorHint.text, pointer.x + 10, pointer.y - 24, alpha, true, 11);
    };

    // Flakes, the ball in hand or in flight, splats and flying props: these
    // move in screen space, on the fixed canvas.
    const render = (visible, now = performance.now()) => {
      // Clear in device pixels: width * dpr is rarely whole (e.g. 1018px at 125%),
      // and a cleared-by-half last column collects streaks of passing flakes.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, -top * dpr);
      ctx.fillStyle = '#ffffff';
      const fade = Math.min(1, (now - fadeStart) / 1500);

      // One path + fill per opacity layer instead of one per flake.
      for (let layer = 0; layer < ALPHA_LAYERS; layer++) {
        ctx.globalAlpha = layerAlpha(layer) * fade;
        ctx.beginPath();
        for (const f of flakes) {
          if (f.layer !== layer) continue;
          ctx.moveTo(f.x + f.r, f.y);
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        }
        ctx.fill();
      }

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

      if (props.length) drawProps();
      drawBall();
      drawCursorHint();
      ctx.globalAlpha = 1;
    };

    const root = document.getElementById('root');

    // Piles, snowmen and hints on the page-positioned canvas. Redrawn only when
    // something changed: not on every scroll frame, since the canvas scrolls
    // along with the boxes by itself.
    const renderPiles = (visible, now) => {
      const sy = visibleScrollY;

      // As tall as the page and no taller, so it never adds scroll room.
      const page = root ? Math.ceil(root.getBoundingClientRect().bottom + sy) : 0;
      if (page !== pageHeight) {
        pageHeight = page;
        pileLayer.style.height = `${page}px`;
      }

      let redraw = false;
      const roomAbove = sy - pileTop;
      const roomBelow = pileTop + pileHeight - (sy + height);
      if (!(roomAbove > pileBuffer * 0.3 && roomBelow > pileBuffer * 0.3)) {
        pileTop = Math.round(sy - pileBuffer);
        pileCanvas.style.transform = `translate3d(0, ${pileTop}px, 0)`;
        redraw = true;
      }
      // Something animating on the piles (a ball, a snowman popping in, a hint).
      if (ball || hint || stacks.some((st) => st.parts.some((p) => p.pop > 0))) redraw = true;
      // New snow shows up a few times a second; it builds up slowly anyway.
      if (pilesChanged && now - pilesDrawnAt > 80) redraw = true;
      // A box moved on the page (layout change, hover lift, shake) or came and went.
      if (!redraw) {
        if (visible.length !== drawnBoxes.length) redraw = true;
        else {
          for (let i = 0; i < visible.length; i++) {
            const d = drawnBoxes[i];
            const { el, rect } = visible[i];
            if (
              d[0] !== el ||
              Math.abs(d[1] - rect.left) > 0.25 ||
              Math.abs(d[2] - (rect.top + sy)) > 0.25 ||
              Math.abs(d[3] - rect.width) > 0.25
            ) {
              redraw = true;
              break;
            }
          }
        }
      }
      if (!redraw) return;

      pilesChanged = false;
      pilesDrawnAt = now;
      drawnBoxes = visible.map(({ el, rect }) => [el, rect.left, rect.top + sy, rect.width]);

      ctx = pileCtx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, pileCanvas.width, pileCanvas.height);
      // Viewport y (as read with the rects) to canvas y.
      ctx.setTransform(dpr, 0, 0, dpr, 0, (sy - pileTop) * dpr);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      for (const { rect, pile } of visible) tracePile(rect, pile);
      ctx.fill();

      if (stacks.length || hint) {
        const byEl = new Map(visible.map((v) => [v.el, v]));
        for (const stack of stacks) {
          const entry = byEl.get(stack.el);
          if (entry) drawSnowman(stack, entry.rect);
        }
        drawHint(byEl);
      }
      ctx.globalAlpha = 1;
      ctx = fixedCtx;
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
            const surface = surfaceAt(entry, f.x);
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

      // Snowmen live on their box; a box that left the page (navigation) takes them along.
      if (stacks.length) {
        stacks = stacks.filter((s) => s.el.isConnected);
        for (const s of stacks) for (const p of s.parts) if (p.pop > 0) p.pop -= dt;
      }
      if (hint && (hint.life -= dt) <= 0) hint = null;

      const byEl = ball && stacks.length ? new Map(visible.map((v) => [v.el, v])) : null;
      updateBall(visible, byEl, dt);
      updateBits(visible, dt);
      updateProps(dt);
      for (const { pile } of visible) settle(pile.bins, dt);

      if (ball?.held) {
        setCursor('grabbing');
        if (cursorHint) cursorHint.life = Math.min(cursorHint.life, 12); // got it: fade out
      } else {
        const hit = pointer.x >= 0 && pileAt(pointer.x, pointer.y, visible);
        const grabbable = hit && hit.h > GRAB_PILE;
        setCursor(grabbable ? 'grab' : '');
        // Resting on snow for a moment (the first time ever): say what it does.
        if (!grabHinted) {
          grabHover = grabbable ? grabHover + dt : 0;
          if (grabHover > 27) {
            grabHinted = true;
            if (firstTime('grab')) cursorHint = { text: hintText('grab'), life: 220 };
          }
        }
      }
      if (cursorHint && (cursorHint.life -= dt) <= 0) cursorHint = null;

      renderPiles(visible, now);
      // During a Lenis smooth scroll its scroll event repaints this frame anyway.
      if (lenisRef.current?.isScrolling !== 'smooth') render(visible, now);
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
        r: Math.max(3, Math.sqrt((area * 2.4) / Math.PI)),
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
    const onVisibility = () => {
      if (document.hidden) stop();
      else if (begun) start();
    };

    // Start once the page has settled: the 3D lanyard's setup blocks the main
    // thread for a moment, and falling snow would visibly freeze through it.
    let begun = false;
    let cancelHeroWait = () => {};
    const begin = () => {
      if (begun) return;
      begun = true;
      window.clearTimeout(beginTimer);
      cancelHeroWait();
      fadeStart = performance.now();
      resize();
      start();
    };
    const beginTimer = window.setTimeout(begin, 5000); // never wait forever
    const hasIdle = typeof window.requestIdleCallback === 'function';
    const idle = (fn, opts) => (hasIdle ? window.requestIdleCallback(fn, opts) : window.setTimeout(fn, 200));
    const cancelIdle = (id) => (hasIdle ? window.cancelIdleCallback(id) : window.clearTimeout(id));
    // By the time the browser is idle, the home page has said whether it is loading the 3D card.
    const idleHandle = idle(() => {
      cancelHeroWait = whenHeroReady(begin);
    }, { timeout: 1500 });
    // Pages are lazy-loaded and change on navigation: look for boxes again now and then.
    const ledgeTimer = window.setInterval(() => {
      if (!begun) return;
      refreshLedges();
      placeDemo(lastVisible, performance.now());
    }, 1500);
    const onResize = () => begun && resize();
    window.addEventListener('resize', onResize);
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
      demoTimers.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(beginTimer);
      cancelIdle(idleHandle);
      cancelHeroWait();
      pileLayer.remove();
      window.removeEventListener('resize', onResize);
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
