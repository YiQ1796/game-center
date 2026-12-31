import { TRACK_W, TRACK_H } from './circuit.mjs?v=014';
// Phone-specific input and camera geometry. The world and the simulation stay
// in the same units on every device, including the host of an online room.
import { W, H, angle, clamp, dist, steeringMask } from './core.mjs?v=014';

const LOCK = Math.PI / 2;
const DEAD_ZONE = 0.045;

// The rim behaves like a wheel. A thumb placed on the hub can also slide
// sideways: angular motion near the axis would otherwise amplify tiny slips.
export function beginTurn(x, y) {
  return { x, y, rotation: 0, sliding: Math.hypot(x, y) < 0.56 };
}
export function turnTo(grip, x, y) {
  if (Math.hypot(x, y) < 0.26) grip.sliding = true;
  const delta = grip.sliding
    ? ((x - grip.x) * LOCK) / 0.82
    : angle(Math.atan2(y, x) - Math.atan2(grip.y, grip.x));
  grip.x = x;
  grip.y = y;
  grip.rotation = clamp(grip.rotation + delta, -LOCK, LOCK);
  const value = grip.rotation / LOCK;
  if (Math.abs(value) <= DEAD_ZONE) return 0;
  return (Math.sign(value) * (Math.abs(value) - DEAD_ZONE)) / (1 - DEAD_ZONE);
}

export function bindWheel(wheel, onTurn) {
  let grip = null;
  const rotor = wheel.querySelector('svg');
  function render(value) {
    rotor.style.transform = 'rotate(' + value * 90 + 'deg)';
    wheel.setAttribute('aria-valuenow', Math.round(value * 100));
    onTurn(steeringMask(value));
  }
  function reset() {
    if (!grip) return;
    const { id } = grip;
    grip = null;
    if (wheel.hasPointerCapture(id)) wheel.releasePointerCapture(id);
    wheel.classList.remove('turning');
    render(0);
  }
  wheel.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (grip || event.button !== 0) return;
    const bounds = wheel.getBoundingClientRect();
    const r = bounds.width / 2;
    const cx = bounds.left + r,
      cy = bounds.top + r;
    wheel.setPointerCapture(event.pointerId);
    grip = {
      id: event.pointerId,
      cx,
      cy,
      r,
      ...beginTurn((event.clientX - cx) / r, (event.clientY - cy) / r),
    };
    wheel.classList.add('turning');
    render(0);
  });
  wheel.addEventListener('pointermove', (event) => {
    if (event.pointerId !== grip?.id) return;
    const { cx, cy, r } = grip;
    render(turnTo(grip, (event.clientX - cx) / r, (event.clientY - cy) / r));
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    wheel.addEventListener(type, (event) => {
      if (event.pointerId === grip?.id) reset();
    });
  }
  return reset;
}

export function camera(width, height, focus) {
  // A single scale keeps the parking rectangles, turning radius and car
  // proportions identical in both orientations. Overview can letterbox.
  const scale = focus
    ? Math.max(width / W, height / H, clamp(Math.min(width / 440, height / 340), 0.67, 0.95))
    : Math.min(width / W, height / H);
  const w = width / scale,
    h = height / scale;
  const x = focus ? clamp(focus.x - w / 2, 0, W - w) : (W - w) / 2;
  const y = focus ? clamp(focus.y - h / 2, 0, H - h) : (H - h) / 2;
  return { x, y, w, h, scale };
}

export function waypoint(s, driver) {
  const g = s.game;
  if (!driver) return null;
  if (s.mode === 1 && g.passed < g.checks.length) {
    return { ...g.checks[g.passed], label: String(g.passed + 1) };
  }
  if (s.mode === 2 && !g.opened) {
    if (s.map % 2) return { ...g.crates[0], label: '推' };
    if (!g.pressed || dist(driver, g.pad) < 56) return { ...g.pad, label: '壓' };
    return { x: 560, y: 310, label: '門' };
  }
  let best = null;
  for (const target of g.targets) {
    if (target.owner && target.owner !== driver.id) continue;
    if (!best || dist(target, driver) < dist(best, driver)) best = target;
  }
  return best && { ...best, label: 'P' };
}

// Intersect the bearing to the destination with the inset screen edge.
export function edgeMarker(view, goal, focus) {
  if (!goal) return null;
  const width = view.w * view.scale,
    height = view.h * view.scale;
  const tx = (goal.x - view.x) * view.scale,
    ty = (goal.y - view.y) * view.scale;
  if (tx >= 0 && tx <= width && ty >= 0 && ty <= height) return null;
  const pad = 23;
  const x = clamp((focus.x - view.x) * view.scale, pad, width - pad);
  const y = clamp((focus.y - view.y) * view.scale, pad, height - pad);
  const dx = tx - x,
    dy = ty - y;
  const fx = dx ? ((dx > 0 ? width - pad : pad) - x) / dx : Infinity;
  const fy = dy ? ((dy > 0 ? height - pad : pad) - y) / dy : Infinity;
  const factor = Math.min(fx, fy);
  return { x: x + dx * factor, y: y + dy * factor, bearing: Math.atan2(dy, dx) };
}

// Look a little ahead of the moving car, with a bounded lead on narrow
// screens. Damp sudden impacts so that they do not jerk the entire view.
export function raceCamera(width, height, p, car, phone, previous, dt) {
  const scale = p
    ? phone
      ? clamp(Math.min(width / 600, height / 440), 0.53, 0.88)
      : 0.87
    : Math.min(width / TRACK_W, height / TRACK_H);
  const w = width / scale,
    h = height / scale;
  if (!p) return { x: (TRACK_W - w) / 2, y: (TRACK_H - h) / 2, w, h, scale };
  const tx = p.x + clamp(car.vx * 0.38, -w * 0.23, w * 0.23);
  const ty = p.y + clamp(car.vy * 0.38, -h * 0.23, h * 0.23);
  const smooth = previous?.id === car.id && Math.hypot(tx - previous.cx, ty - previous.cy) < 275;
  const blend = 1 - Math.exp(-10 * dt);
  const cx = smooth ? previous.cx + (tx - previous.cx) * blend : tx;
  const cy = smooth ? previous.cy + (ty - previous.cy) * blend : ty;
  return {
    x: clamp(cx - w / 2, 0, TRACK_W - w),
    y: clamp(cy - h / 2, 0, TRACK_H - h),
    w,
    h,
    scale,
    id: car.id,
    cx,
    cy,
  };
}
