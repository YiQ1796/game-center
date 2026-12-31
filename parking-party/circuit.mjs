// The host sends only the map, layout and each car's distance along the road.
// Clients reconstruct exactly the same course without transmitting vertices.
export const RACE = 3;
export const LAP_CHOICES = [2, 3, 5];
export const TRACK_SCALE = 3.75,
  TRACK_W = 1120 * TRACK_SCALE,
  TRACK_H = 620 * TRACK_SCALE;
export const HALF_ROAD = 138,
  SECTORS = 8,
  FINISH_WINDOW = 20;
// Each landmark is the intersection of two straights, with a turn radius
// in map units. Tangent arcs preserve the shape of hairpins at racing speed.
export const CIRCUITS = [
  [
    '地下環線',
    '入門 · 寬彎練習',
    [
      [880, 64, 133],
      [1056, 228, 147],
      [1056, 555, 146],
      [743, 555, 119],
      [609, 375, 107],
      [406, 375, 112],
      [253, 555, 96],
      [64, 555, 90],
      [64, 249, 126],
      [258, 64, 128],
    ],
  ],
  [
    '夜市霓虹',
    '進階 · 連續 S 彎',
    [
      [748, 64, 92],
      [865, 217, 83],
      [1055, 217, 78],
      [1055, 555, 87],
      [870, 555, 74],
      [730, 354, 75],
      [583, 555, 70],
      [435, 350, 67],
      [292, 555, 74],
      [65, 555, 103],
      [65, 280, 80],
      [256, 280, 71],
      [256, 64, 72],
    ],
  ],
  [
    '巷弄飛梭',
    '高難 · 雙向折返',
    [
      [1056, 64, 69],
      [1056, 204, 69],
      [542, 204, 64],
      [542, 341, 64],
      [923, 341, 70],
      [923, 556, 85],
      [365, 556, 81],
      [365, 206, 66],
      [211, 206, 66],
      [211, 556, 70],
      [64, 556, 70],
      [64, 64, 94],
    ],
  ],
  [
    '貨櫃快線',
    '進階 · 港灣急彎',
    [
      [700, 64, 82],
      [700, 317, 65],
      [877, 317, 67],
      [930, 64, 64],
      [1056, 64, 61],
      [1056, 556, 81],
      [723, 556, 95],
      [554, 386, 67],
      [319, 386, 72],
      [319, 556, 70],
      [64, 556, 76],
      [64, 322, 66],
      [244, 238, 74],
      [244, 64, 69],
    ],
  ],
  [
    '皇家大道',
    '進階 · 高速蛇行',
    [
      [904, 64, 108],
      [1053, 211, 78],
      [817, 211, 69],
      [704, 349, 68],
      [1053, 349, 73],
      [1053, 556, 86],
      [809, 556, 114],
      [563, 284, 92],
      [292, 556, 101],
      [65, 556, 90],
      [65, 400, 75],
      [345, 198, 57],
      [65, 198, 60],
      [65, 64, 61],
    ],
  ],
  [
    '砂石拉力',
    '高難 · 顛簸路段',
    [
      [648, 64, 58],
      [833, 225, 61],
      [1056, 225, 72],
      [1056, 556, 72],
      [899, 556, 68],
      [899, 365, 61],
      [734, 365, 65],
      [664, 556, 64],
      [485, 556, 64],
      [525, 218, 68],
      [365, 218, 64],
      [296, 556, 58],
      [65, 556, 62],
      [65, 419, 64],
      [212, 419, 60],
      [212, 253, 64],
      [65, 253, 69],
      [65, 64, 65],
    ],
  ],
  [
    '雪峰環道',
    '極限 · 山道髮夾彎',
    [
      [1053, 64, 58],
      [1053, 185, 58],
      [367, 185, 59],
      [367, 308, 59],
      [1053, 308, 86],
      [1053, 556, 61],
      [921, 556, 59],
      [921, 430, 56],
      [562, 430, 65],
      [364, 556, 76],
      [65, 556, 60],
      [65, 427, 60],
      [224, 427, 60],
      [224, 64, 64],
    ],
  ],
  [
    '天際賽道',
    '極限 · 連環回頭彎',
    [
      [689, 64, 61],
      [689, 341, 54],
      [808, 341, 54],
      [808, 64, 58],
      [1055, 64, 57],
      [1055, 209, 57],
      [938, 209, 57],
      [938, 556, 75],
      [552, 556, 85],
      [552, 205, 57],
      [413, 205, 57],
      [413, 429, 54],
      [262, 429, 53],
      [262, 556, 54],
      [65, 556, 69],
      [65, 303, 59],
      [277, 303, 60],
      [277, 64, 56],
    ],
  ],
];
const wrap = (x, length) => ((x % length) + length) % length;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const routes = new Map();
const heading = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const move = (p, a, d) => ({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d });
const distance = (p, q) => Math.hypot(q.x - p.x, q.y - p.y);
const STRAIGHT_STEP = 28;

function roundedCorners(s) {
  const variant = [0, 8, -6, 4][s.layout >> 2];
  const pts = [[560, 64, 0], ...CIRCUITS[s.map][2]].map(([x, y, r], i) => ({
    x: (s.layout & 1 ? 1120 - x : x) * TRACK_SCALE,
    y: (s.layout & 2 ? 620 - y : y) * TRACK_SCALE,
    radius: i ? Math.max(51, r + (i % 2 ? variant : -variant)) * TRACK_SCALE : 0,
  }));
  const corners = pts.map((p, i) => {
    const prev = pts[wrap(i - 1, pts.length)],
      next = pts[(i + 1) % pts.length];
    const a = heading(prev, p),
      b = heading(p, next),
      delta = b - a;
    const sweep = Math.atan2(Math.sin(delta), Math.cos(delta));
    const tangent = Math.tan(Math.abs(sweep) * 0.5);
    return { p, a, b, sweep, tangent, trim: p.radius * tangent };
  });
  // If two fillets compete for the same straight, reduce the two radii
  // proportionally. Never allow the exit tangent to overlap the next entry.
  for (const [i, from] of corners.entries()) {
    const to = corners[(i + 1) % corners.length];
    const available = distance(from.p, to.p);
    if (from.trim + to.trim > available) {
      const share = available / (from.trim + to.trim);
      from.trim *= share;
      to.trim *= share;
    }
  }
  return corners.map(({ p, a, b, sweep, tangent, trim }) => {
    const entry = move(p, a, -trim),
      exit = move(p, b, trim);
    const radius = tangent ? trim / tangent : 0;
    const normal = a + (Math.sign(sweep) * Math.PI) / 2;
    return { entry, exit, sweep, radius, center: move(entry, normal, radius), startAngle: normal + Math.PI };
  });
}
export function circuit(s) {
  const key = s.map * 16 + s.layout;
  if (routes.has(key)) return routes.get(key);
  const corners = roundedCorners(s);
  const nodes = [],
    turns = [];
  let length = 0;
  const add = (p) => {
    const last = nodes.at(-1);
    if (last) {
      const len = distance(last, p);
      if (len < 0.001) return;
      last.len = len;
      last.tx = (p.x - last.x) / len;
      last.ty = (p.y - last.y) / len;
      length += len;
    }
    nodes.push({ ...p, d: length });
  };
  add(corners[0].exit);
  for (let i = 1; i <= corners.length; i++) {
    const from = corners[i - 1].exit;
    const { entry, exit, radius, center, startAngle, sweep } = corners[i % corners.length];
    const span = distance(from, entry),
      a = heading(from, entry);
    const count = Math.ceil(span / STRAIGHT_STEP);
    for (let j = 1; j < count; j++) add(move(from, a, (span * j) / count));
    add(entry);
    if (!radius) continue;
    const d = length;
    const steps = Math.ceil((Math.abs(sweep) * radius) / 18);
    for (let j = 1; j < steps; j++) add(move(center, startAngle + (sweep * j) / steps, radius));
    add(exit);
    turns.push({ d, end: length, sweep, radius });
  }
  nodes.pop(); // closing duplicate at the finish line
  // Two tight corners going in the same direction form one hairpin.
  // Use their actual arc distances for both the approaching sign and assist.
  const signs = [];
  for (let i = 0; i < turns.length; i++) {
    const first = turns[i],
      next = turns[i + 1];
    const hairpin = next && next.d - first.end < 200 && Math.abs(first.sweep + next.sweep) > 2.52;
    const angle = Math.abs(first.sweep);
    if (!hairpin && angle < 0.85) continue;
    const hard = hairpin || first.radius < 265 || angle > 1.78;
    const right = first.sweep > 0;
    const label = (right ? '右' : '左') + (hairpin ? '髮夾彎' : hard ? '急彎' : '彎');
    signs.push({ d: first.d, end: hairpin ? next.end : first.end, label, right, hard, hairpin: !!hairpin });
    if (hairpin) i++;
  }
  // Mark long straights as washboard gravel in the construction rally.
  const bumps = [];
  if (s.map === 5) {
    for (let i = 1; i < turns.length; i++) {
      const end = turns[i - 1].end,
        span = turns[i].d - end;
      if (span > 435) bumps.push({ d: end + (span - 236) / 2, len: 236 });
    }
  }
  const road = { nodes, length, turns, signs, bumps };
  routes.set(key, road);
  return road;
}
function segmentAt(nodes, along) {
  let lo = 0,
    hi = nodes.length;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (nodes[mid].d <= along) lo = mid;
    else hi = mid;
  }
  return lo;
}
export function roadPoint(road, d, lane = 0) {
  const { nodes, length } = road;
  const along = wrap(d, length);
  const p = nodes[segmentAt(nodes, along)],
    delta = along - p.d;
  return {
    x: p.x + delta * p.tx - lane * p.ty,
    y: p.y + delta * p.ty + lane * p.tx,
    a: Math.atan2(p.ty, p.tx),
  };
}

// Search locally in arc length, so clipping a hairpin can never jump to
// another part of the lap. Unwrap the start seam relative to the last step.
export function project(road, car) {
  const { nodes, length } = road;
  let best = Infinity,
    nearest;
  const hint = car.progress;
  // Only visit nearby segments, even on a long switchback course. The
  // modular index handles both forward and reverse crossings of the seam.
  const low = hint - 320;
  const first = segmentAt(nodes, wrap(low, length));
  let base = low - wrap(low, length) + nodes[first].d;
  for (let i = first; base <= hint + 320; i++) {
    const p = nodes[i % nodes.length];
    const start = base;
    base += p.len;
    const dx = car.x - p.x,
      dy = car.y - p.y;
    const step = clamp(dx * p.tx + dy * p.ty, 0, p.len);
    const x = dx - step * p.tx,
      y = dy - step * p.ty,
      d2 = x * x + y * y;
    if (d2 >= best) continue;
    best = d2;
    nearest = { d: start + step, offset: x * -p.ty + y * p.tx, tx: p.tx, ty: p.ty };
  }
  return nearest;
}

export function onGravel(road, progress) {
  if (!road.bumps.length) return false;
  const d = wrap(progress, road.length);
  return road.bumps.some((b) => d >= b.d && d < b.d + b.len);
}
export function approaching(road, progress, speed) {
  const lead = clamp(speed * 1.45, 280, 625);
  const d = wrap(progress, road.length);
  for (const bend of road.signs) {
    const ahead = wrap(bend.d - d, road.length);
    if (ahead <= lead || (d >= bend.d && d < bend.d + Math.min(150, (bend.end - bend.d) * 0.55))) return bend;
  }
  return null;
}

export function raceStarts(s) {
  const road = circuit(s),
    count = s.players.length;
  return s.players.map((p, i) => {
    const lane = (i % 2 ? 1 : -1) * (count === 3 && i === 2 ? 0 : 56);
    const progress = -64 - 106 * Math.floor(i / 2);
    return { ...roadPoint(road, progress, lane), progress };
  });
}
export function placeOnRoad(s, c) {
  const road = circuit(s);
  // A recovery restores the direction, never a later section of the track.
  for (const lane of [0, 78, -78]) {
    const p = roadPoint(road, c.progress, lane);
    if (
      s.game.cars.some(
        (other) => other !== c && !other.locked && Math.hypot(other.x - p.x, other.y - p.y) < 86
      )
    )
      continue;
    Object.assign(c, p, { vx: 0, vy: 0, slip: 0, power: 0, reset: 3, stuck: 0, wrong: false });
    return;
  }
}
export function standings(g) {
  return [...g.cars].sort(
    (a, b) => (a.finished ?? Infinity) - (b.finished ?? Infinity) || b.progress - a.progress
  );
}
export function positionOf(order, car) {
  // An exact tie at the line shares the place, including on the live HUD.
  return 1 + (car.locked ? order.findIndex((c) => c.finished === car.finished) : order.indexOf(car));
}
export function formatTime(ms) {
  const n = Math.max(0, Math.round(ms));
  return (
    Math.floor(n / 60000) +
    ':' +
    String(Math.floor(n / 1000) % 60).padStart(2, '0') +
    '.' +
    String(n % 1000).padStart(3, '0')
  );
}
export function registerProgress(g, c, road, position, dt) {
  const old = c.progress;
  c.progress = position.d;
  const forward = c.vx * position.tx + c.vy * position.ty;
  // Hysteresis prevents flicker while drifting sideways through a hairpin.
  c.wrong = forward < -38 || (c.wrong && forward < -8);
  // Advance at most one ordered sector. Re-crossing a line after reversing
  // cannot award a second sector. Sector 8 ends the lap.
  const gate = (road.length * (c.sector + 1)) / SECTORS;
  if (old >= gate || position.d < gate) return;
  c.sector++;
  if (c.sector % SECTORS) return;
  // Sub-tick time resolves two cars crossing in the same simulation frame.
  const ms = Math.round((g.time - (dt * (position.d - gate)) / (position.d - old)) * 1000);
  if (ms > Math.round(g.limit * 1000)) {
    c.sector--;
    return;
  }
  c.lastLap = ms - c.lapStart;
  c.bestLap = Math.min(c.bestLap || Infinity, c.lastLap);
  c.lapStart = ms;
  c.score++;
  if (c.score < g.laps) return;
  c.finished = ms;
  c.locked = true;
  c.vx = c.vy = c.power = 0;
  // The first finisher starts a full grace period, even near the idle cap.
  const deadline = ms / 1000 + FINISH_WINDOW;
  g.limit = g.cars.some((other) => other !== c && other.locked) ? Math.min(g.limit, deadline) : deadline;
}

// Steering is fed through the same analog controller and physics as a player.
// Bots look through corners, leave room to pass and ease off before sharp turns.
export function pilot(s, c, index, dt, vehicle) {
  const road = circuit(s),
    speed = Math.hypot(c.vx, c.vy);
  const here = roadPoint(road, c.progress);
  const far = roadPoint(road, c.progress + 235);
  const turn = Math.sin(far.a - here.a);
  const bend = 1 - Math.cos(far.a - here.a);
  const laneAt = (p) => (p.y - here.y) * Math.cos(here.a) - (p.x - here.x) * Math.sin(here.a);
  // Pick the inside of the coming turn. Vary lines slightly between drivers,
  // but do not give a fixed seat a higher top speed or a permanent inside line.
  const freeLane = 38 * turn + 14 * Math.sin(c.progress / 415 + index * 2 + s.layout);
  let lane = freeLane,
    gap = 165,
    near = false,
    chased = false;
  const current = laneAt(c);
  for (const other of s.game.cars) {
    if (other === c || other.locked) continue;
    const delta = other.progress - c.progress;
    if (Math.abs(delta) > 165) continue;
    const offset = laneAt(other);
    if (Math.hypot(c.x - other.x, c.y - other.y) < 155) near = true;
    if (delta < 0 && Math.abs(offset - current) < 68) chased = true;
    if (delta < -15 || delta >= gap || Math.abs(offset - freeLane) > 70) continue;
    const side = Math.abs(offset) > 46 ? -Math.sign(offset) : current < offset ? -1 : 1;
    lane = clamp(offset + side * 63, -81, 81);
    gap = delta;
  }
  const ahead = roadPoint(road, c.progress + clamp(speed * 0.41, 83, 148), lane);
  const err = Math.atan2(ahead.y - c.y, ahead.x - c.x) - c.a;
  const yaw = Math.atan2(Math.sin(err), Math.cos(err));
  const straight = Math.abs(yaw) < 0.3 && bend < 0.21;
  const target = clamp(259 + (vehicle.speed - 207) * 0.12 - 90 * bend - 50 * Math.abs(yaw), 132, 290);
  c.stuck = speed < 34 ? c.stuck + dt : 0;
  if (c.stuck > 1.7) placeOnRoad(s, c);
  let use = straight;
  if (['siren', 'shove', 'shield', 'camp', 'spin', 'ballet'].includes(vehicle.skill)) use = near;
  if (['splash', 'smoke', 'harvest'].includes(vehicle.skill)) use = chased;
  if (['brake', 'glue', 'pivot'].includes(vehicle.skill)) use = bend > 0.14;
  if (vehicle.skill === 'kick')
    use = straight && gap < 135 && Math.abs(lane - current) > 42 && Math.abs(current) < 48;
  const boost =
    c.power &&
    straight &&
    ['turbo', 'surge', 'ram', 'dash', 'heavy', 'reverse', 'pedal', 'bargain'].includes(vehicle.skill);
  return {
    turn: clamp(yaw * 2.25, -1, 1),
    gas: speed < target + (boost ? 45 : 0),
    brake: speed > target + 44,
    skill: !c.cool && s.game.time > 1.3 + index * 0.17 && use,
  };
}
