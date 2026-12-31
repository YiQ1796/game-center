// The host sends only the map, layout and each car's distance along the road.
// Clients reconstruct exactly the same course without transmitting vertices.
export const RACE = 3;
export const LAP_CHOICES = [2, 3, 5];
export const TRACK_SCALE = 2.4,
  TRACK_W = 1120 * TRACK_SCALE,
  TRACK_H = 620 * TRACK_SCALE;
export const HALF_ROAD = 138,
  SECTORS = 8,
  FINISH_WINDOW = 20;
export const CIRCUITS = [
  [
    '地下環線',
    '雙直道',
    [
      [866, 102],
      [978, 156],
      [1010, 298],
      [964, 441],
      [824, 518],
      [575, 518],
      [355, 518],
      [173, 483],
      [107, 363],
      [114, 215],
      [188, 124],
    ],
  ],
  [
    '夜市霓虹',
    '連續彎',
    [
      [860, 104],
      [981, 175],
      [976, 303],
      [873, 349],
      [805, 456],
      [700, 513],
      [557, 468],
      [464, 394],
      [339, 418],
      [213, 487],
      [113, 425],
      [121, 262],
      [205, 133],
    ],
  ],
  [
    '巷弄飛梭',
    '雙髮夾',
    [
      [850, 103],
      [978, 172],
      [1001, 299],
      [965, 455],
      [846, 512],
      [752, 438],
      [682, 318],
      [558, 281],
      [443, 343],
      [358, 478],
      [196, 504],
      [107, 389],
      [132, 211],
      [211, 125],
    ],
  ],
  [
    '貨櫃快線',
    '港灣彎',
    [
      [875, 101],
      [998, 181],
      [992, 315],
      [889, 462],
      [740, 516],
      [549, 518],
      [434, 456],
      [375, 333],
      [275, 293],
      [151, 317],
      [102, 222],
      [179, 123],
    ],
  ],
  [
    '皇家大道',
    '高速彎',
    [
      [871, 133],
      [982, 247],
      [969, 385],
      [835, 482],
      [685, 460],
      [562, 412],
      [431, 463],
      [274, 508],
      [136, 431],
      [112, 268],
      [204, 152],
    ],
  ],
  [
    '砂石拉力',
    '複合彎',
    [
      [820, 168],
      [887, 264],
      [987, 317],
      [1002, 443],
      [872, 517],
      [675, 506],
      [551, 408],
      [456, 418],
      [329, 509],
      [169, 486],
      [110, 336],
      [200, 254],
      [224, 142],
    ],
  ],
  [
    '雪峰環道',
    '山形彎',
    [
      [853, 142],
      [964, 266],
      [1001, 426],
      [896, 511],
      [779, 441],
      [677, 378],
      [532, 453],
      [427, 522],
      [273, 476],
      [157, 365],
      [106, 216],
      [185, 121],
    ],
  ],
  [
    '天際賽道',
    '起伏彎',
    [
      [867, 100],
      [989, 175],
      [982, 296],
      [871, 346],
      [791, 468],
      [675, 514],
      [488, 514],
      [353, 448],
      [248, 395],
      [143, 410],
      [94, 292],
      [153, 155],
    ],
  ],
];
const wrap = (x, length) => ((x % length) + length) % length;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const routes = new Map();

// Closed cubic B-spline around each set of course landmarks. Distances below
// are measured in arc length rather than spline parameters, even at a hairpin.
function spline(a, b, c, d, t) {
  return (a + 4 * b + c + t * (3 * (c - a) + t * (3 * (a - 2 * b + c) + t * (-a + 3 * b - 3 * c + d)))) / 6;
}
export function circuit(s) {
  const key = s.map * 16 + s.layout;
  if (routes.has(key)) return routes.get(key);
  const bend = [0, 12, -11, 6][s.layout >> 2];
  const anchors = [
    [560, 102],
    [690, 102],
    ...CIRCUITS[s.map][2].map(([x, y], i) => [
      x,
      y > 260 && x > 290 && x < 850 ? y + (i % 2 ? bend : -bend) : y,
    ]),
    [332, 102],
    [445, 102],
  ];
  const nodes = [];
  const at = (i) => anchors[wrap(i, anchors.length)];
  for (let i = 0; i < anchors.length; i++) {
    for (let j = 0; j < 14; j++) {
      let [x, y] = [0, 1].map((k) => spline(at(i - 1)[k], at(i)[k], at(i + 1)[k], at(i + 2)[k], j / 14));
      if (s.layout & 1) x = 1120 - x;
      if (s.layout & 2) y = 620 - y;
      nodes.push({ x: x * TRACK_SCALE, y: y * TRACK_SCALE });
    }
  }
  let length = 0;
  for (const [i, p] of nodes.entries()) {
    const q = nodes[(i + 1) % nodes.length];
    p.d = length;
    p.len = Math.hypot(q.x - p.x, q.y - p.y);
    p.tx = (q.x - p.x) / p.len;
    p.ty = (q.y - p.y) / p.len;
    length += p.len;
  }
  const road = { nodes, length };
  routes.set(key, road);
  return road;
}
export function roadPoint(road, d, lane = 0) {
  const { nodes, length } = road;
  const along = wrap(d, length);
  let lo = 0,
    hi = nodes.length;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (nodes[mid].d <= along) lo = mid;
    else hi = mid;
  }
  const p = nodes[lo],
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
  for (const p of nodes) {
    const base = p.d + Math.round((hint - p.d) / length) * length;
    if (Math.abs(base - hint) > 320) continue;
    const dx = car.x - p.x,
      dy = car.y - p.y;
    const step = clamp(dx * p.tx + dy * p.ty, 0, p.len);
    const x = dx - step * p.tx,
      y = dy - step * p.ty,
      d2 = x * x + y * y;
    if (d2 >= best) continue;
    best = d2;
    nearest = { d: base + step, offset: x * -p.ty + y * p.tx, tx: p.tx, ty: p.ty };
  }
  return nearest;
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
    Object.assign(c, p, { vx: 0, vy: 0, slip: 0, reset: 3, stuck: 0, wrong: false });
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
  const target = clamp(276 + (vehicle.speed - 207) * 0.31 - 110 * bend - 58 * Math.abs(yaw), 115, 300);
  c.stuck = speed < 34 ? c.stuck + dt : 0;
  if (c.stuck > 1.7) placeOnRoad(s, c);
  let use = straight;
  if (['siren', 'shove', 'shield', 'camp'].includes(vehicle.skill)) use = near;
  if (['splash', 'smoke', 'harvest'].includes(vehicle.skill)) use = chased;
  if (['brake', 'glue', 'pivot'].includes(vehicle.skill)) use = bend > 0.14;
  const boost =
    c.power && straight && ['turbo', 'surge', 'ram', 'dash', 'heavy', 'reverse'].includes(vehicle.skill);
  return {
    turn: clamp(yaw * 2.25, -1, 1),
    gas: boost || speed < target,
    brake: speed > target + 44,
    skill: !c.cool && s.game.time > 1.3 + index * 0.17 && use,
  };
}
