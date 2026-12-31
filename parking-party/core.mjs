import {
  RACE,
  LAP_CHOICES,
  HALF_ROAD,
  circuit,
  roadPoint,
  onGravel,
  project,
  raceStarts,
  placeOnRoad,
  standings,
  registerProgress,
  pilot,
} from './circuit.mjs?v=015';
// The host owns the clock, controls, collision impulses, and scoring.
// Race state needs the upgraded client on every seat.
export const ROOM_VERSION = 'PP-0.1.5',
  W = 1120,
  H = 620,
  STEP = 1 / 60;
export const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const COLORS = ['#50f3ca', '#ffba49', '#89c6ff', '#fa91da'];
export const MODES = ['搶車位', '技術停車', '合作闖關', '競速賽'];
export const POINT_GOAL = 5,
  CHANCES = 5,
  HEAT_SECONDS = 30,
  STOPS = 3,
  TURN_SECONDS = 100;
export const RULES = [`先搶 ${POINT_GOAL} 分`, '限時 2 分鐘', '大風吹'];
// Non-motorized choices share controls and cooldowns across modes.
export const BALLET_RADIUS = 116;
export const RIDES = {
  pedal: ['瘋狂抽車', '跟著車頭連踩三下', 6, 1.05],
  kick: ['蹬地切線', '側滑切線，直行往右', 4, 0.36],
  bargain: ['限時搶購', '衝刺並加強推力', 7, 1.8],
  spin: ['下班旋風', '旋轉加速，震開對手', 7, 0.72],
  ballet: ['芭蕾迴旋', '轉一圈，撞開對手', 7, 0.8],
};
export const SKILLS = {
  ...RIDES,
  dash: ['極速短衝', '朝車頭瞬間加速', 5],
  surge: ['彈射起步', '短衝並免疫濕滑 2 秒', 7],
  shield: ['穩如泰山', '3 秒內難以撞動', 7],
  shove: ['開路震波', '推開附近的車', 8],
  pivot: ['靈巧急轉', '短時間原地快速轉向', 4],
  brake: ['精準急停', '立即停車並對正最近的車格方向', 5],
  turbo: ['渦輪增壓', '3 秒內提高加速與極速', 7],
  smoke: ['烏煙瘴氣', '車尾噴煙，讓對手減速打滑', 6],
  glue: ['強力抓地', '4 秒內防滑，煞車更俐落', 6],
  siren: ['大聲公', '讓附近對手短暫減速', 7],
  camp: ['駐車支架', '立即煞停並增加 2 秒抗撞力', 6],
  ram: ['鏟斗開路', '往前衝，短暫提高撞擊力', 7],
  reverse: ['倒車暴衝', '往車尾方向快速脫身', 5],
  splash: ['海水潑灑', '在車尾留下一攤濕滑水漬', 6],
  harvest: ['田野旋風', '噴出兩團泥煙並加強抓地', 8],
  heavy: ['重裝衝鋒', '3 秒內增加推力、加速與極速', 9],
};
export const CARS = [
  ['緋焰 X9', '低趴超跑', '#fb453c', 254, 3.26, 0.95, 'dash', 68, 38, 3800],
  ['晴空 GT', '流線跑車', '#30c6f1', 246, 3.5, 1, 'turbo', 66, 37, 2600],
  ['黑曜典藏', '雙色豪華轎車', '#4f4769', 203, 2.95, 1.52, 'shield', 80, 40, 4500],
  ['金剛 VX', '豪華越野車', '#f6ad2a', 204, 3.12, 1.75, 'shove', 73, 42, 1800],
  ['極光 E1', '電動超跑', '#b8f5ed', 244, 3.4, 1, 'surge', 65, 37, 5200],
  ['柚子糖', '迷你小車', '#ffcd37', 195, 4.35, 0.75, 'pivot', 51, 34, 45],
  ['青蘋果', '都會掀背車', '#8dd758', 212, 3.92, 0.9, 'brake', 58, 36, 68],
  ['莓果號', '家庭轎車', '#f46ca9', 215, 3.58, 1.2, 'glue', 67, 37, 85],
  ['薄荷旅人', '露營休旅車', '#40cba9', 191, 3.22, 1.41, 'camp', 74, 39, 120],
  ['阿伯的發財車', '鏽蝕小貨車', '#378ae1', 190, 3.44, 1.57, 'smoke', 69, 38, 3],
  ['工地戰神', '老工程車', '#ef9539', 179, 2.92, 2.05, 'ram', 76, 42, 5],
  ['報廢邊緣', '膠帶拼裝車', '#b69a7a', 216, 3.64, 1.15, 'reverse', 61, 36, 0.8],
  ['海產快遞', '保麗龍箱貨車', '#5abfce', 191, 3.18, 1.51, 'splash', 72, 40, 2],
  ['夜市霸王', '流動餐車', '#e96445', 187, 3.1, 1.63, 'siren', 74, 39, 6],
  ['阿公的農用車', '老式曳引機', '#9bbe51', 171, 3.6, 1.77, 'harvest', 66, 42, 1],
  ['最後一趟', '砂石重卡', '#b05f37', 173, 2.72, 2.3, 'heavy', 82, 44, 15],
  ['菜籃腳踏車', '市場買菜號', '#20cfb6', 182, 4.08, 0.72, 'pedal', 59, 29, 0.4],
  ['一腳滑板車', '巷口小旋風', '#fa7952', 194, 4.42, 0.64, 'kick', 51, 29, 0.2],
  ['暴走購物車', '生鮮滿載', '#ed5147', 191, 3.3, 1.23, 'bargain', 63, 39, 0.6],
  ['加班辦公椅', '五輪人體工學椅', '#9e79ef', 185, 4.58, 0.87, 'spin', 49, 43, 0.5],
  ['徒步佔位王', '跑進格就躺平', '#ff6242', 178, 4.66, 0.78, 'ballet', 64, 46, 0.1],
].map(([name, type, color, speed, turn, mass, skill, len, w, price], id) => ({
  id,
  name,
  type,
  ride: Object.hasOwn(RIDES, skill),
  runner: skill === 'ballet',
  color,
  speed,
  turn,
  mass,
  skill,
  len,
  w,
  price,
}));
export const MAPS = [
  ['百貨地下室', '升降柵欄', '#313d53', '#56d6c6', 'gate', 'pillar'],
  ['夜市', '穿梭餐車', '#493449', '#ff9256', 'cart', 'stall'],
  ['住宅巷弄', '路邊灑水', '#53646b', '#a7d878', 'wet', 'tree'],
  ['貨櫃碼頭', '移動貨板', '#344955', '#ffbd53', 'cart', 'crate'],
  ['五星飯店', '門僮柵欄', '#574c54', '#ffd887', 'gate', 'flower'],
  ['泥濘工地', '減速泥坑', '#71554b', '#ffb352', 'mud', 'cone'],
  ['冰雪山區', '冰面打滑', '#658498', '#afe8ff', 'ice', 'fir'],
  ['購物中心頂樓', '失控購物車', '#424562', '#f594dc', 'cart', 'park'],
].map(([name, hint, road, accent, hazard, prop], id) => ({
  id,
  name,
  hint,
  road,
  accent,
  hazard,
  prop,
  mission: id % 2 ? '救援推車' : '雙人機關',
}));
// Short race effects reward timing. Speed and handling stay close enough
// that even a heavy truck can win without removing its mass advantage.
export const RACE_SKILLS = {
  ...RIDES,
  dash: ['直線短衝', '瞬間向前衝刺，適合出彎', 6, 0.55],
  turbo: ['渦輪增壓', '2 秒內提升極速', 8, 2],
  shield: ['防撞護盾', '3 秒內抵抗碰撞與路面干擾', 8, 3],
  shove: ['開路震波', '把緊貼車身的對手推遠', 7, 0.45],
  surge: ['電能彈射', '向前加速，2 秒內防滑', 7, 2],
  pivot: ['靈巧過彎', '1.6 秒內加快轉向並提高抓地力', 5, 1.6],
  brake: ['彎道校正', '車頭對準賽道並穩定出彎', 6, 1.1],
  glue: ['強力抓地', '3 秒內防滑，減少入彎甩尾', 6, 3],
  camp: ['穩定底盤', '2.5 秒內提升推力和抗撞力', 7, 2.5],
  smoke: ['烏煙瘴氣', '車尾放煙，追車經過會減速', 6, 1.1],
  ram: ['鏟斗突進', '短距離衝刺並增加撞擊力', 7, 1.4],
  reverse: ['回火加速', '爆發加速，落後時衝得更遠', 6, 0.7],
  splash: ['海水潑灑', '灑下水漬，讓後車打滑', 7, 0.65],
  siren: ['大聲公', '讓附近對手短暫減速', 8, 0.7],
  harvest: ['田野旋風', '向後撒出兩團泥煙，自己暫時防滑', 8, 2],
  heavy: ['重裝衝鋒', '2.5 秒內提升極速和推力', 7, 2.5],
};
export const skillFor = (mode, car) => (mode === RACE ? RACE_SKILLS : SKILLS)[CARS[car].skill];
export const allowsBots = (mode) => mode === 0 || mode === RACE;

export const K = { L: 1, R: 2, GO: 4, BACK: 8, BRAKE: 16 };
// The low five bits still work with keyboard-only hosts. Bits 5–9 carry
// analog steering for AI. Direction buttons always turn at full lock.
export const KEY_MASK = 31,
  INPUT_MASK = 1023;
const LEVELS = 31;
export function steeringMask(value) {
  const level = Math.round(clamp(Math.abs(value), 0, 1) * LEVELS);
  return level ? (value < 0 ? K.L : K.R) | (level << 5) : 0;
}
export function steeringAmount(mask) {
  const sign = Number(!!(mask & K.R)) - Number(!!(mask & K.L));
  return (sign * ((mask >>> 5) & LEVELS || LEVELS)) / LEVELS;
}
const PI = Math.PI;
export const box = (x, y, w, h, kind) => ({ x, y, w, h, kind });
const bay = (x, y, vertical = false) => ({
  ...box(x, y, vertical ? 94 : 132, vertical ? 132 : 94, 'bay'),
  a: vertical ? PI / 2 : 0,
});
export const BAYS = [
  bay(560, 310),
  bay(222, 121, true),
  bay(900, 493, true),
  bay(892, 121, true),
  bay(222, 493, true),
  bay(560, 112),
  bay(560, 508),
  bay(208, 310, true),
  bay(912, 310, true),
];
export const SWITCH = { x: 365, y: 130 },
  EXIT = { x: 714, y: 310 };
const starts = [
  [110, 310, 0],
  [1010, 310, PI],
  [560, 75, PI / 2],
  [560, 545, -PI / 2],
];
const sideBySide = [
  [96, 265, 0],
  [W - 96, H - 265, PI],
  [96, H - 265, 0],
  [W - 96, 265, PI],
];
// Only the host draws a new course. The deck and seed survive a reconnect.
function pick(s, list) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return list[Math.floor((s.seed / 4294967296) * list.length)];
}
export function nextMap(s) {
  const pool = MAPS.map((m) => m.id).filter((id) => id !== s.map);
  const fresh = pool.filter((id) => !s.played.includes(id));
  return pick(s, fresh.length ? fresh : pool);
}
function rollCourse(s) {
  s.map = nextMap(s);
  const orientation = pick(
    s,
    [0, 1, 2, 3].filter((v) => s.layout < 0 || v !== (s.layout & 3))
  );
  s.layout = orientation + pick(s, [0, 4, 8, 12]);
}
// Reflect the actual geometry, including the checkpoints, gate switch and car headings.
export function onCourse(s, p) {
  return { ...p, x: s.layout & 1 ? W - p.x : p.x, y: s.layout & 2 ? H - p.y : p.y };
}
export function spawns(s) {
  let grid;
  if (s.mode === 2) grid = [140, 265, 385, 495].map((y) => [115, y, 0]);
  else if (s.mode === 1) grid = [[112, 310, 0]];
  else {
    const crowded = s.players.length - (s.game?.out.length || 0) > 2;
    grid = crowded ? sideBySide : starts;
    if (s.game?.swapGrid) grid = [...grid.slice(2), ...grid.slice(0, 2)];
  }
  return grid.map(([x, y, a]) => {
    const p = onCourse(s, { x, y });
    if (s.layout & 1) a = PI - a;
    if (s.layout & 2) a = -a;
    return [p.x, p.y, a];
  });
}
function baseBarriers(s) {
  const m = MAPS[s.map];
  if (s.mode === 2)
    return [
      box(560, 111, 40, 222, 'wall'),
      box(560, 509, 40, 222, 'wall'),
      box(272, 220, 80, 48, m.prop),
      box(315, 442, 94, 44, m.prop),
    ];
  if (s.mode === 1)
    return [
      box(296, 402, 75, 380, m.prop),
      box(628, 209, 75, 374, m.prop),
      box(919, 174, 266, 45, 'park'),
      box(919, 454, 266, 45, 'park'),
    ];
  const two = (x, y, w, h, kind) => [box(x, y, w, h, kind), box(W - x, H - y, w, h, kind)];
  const corners = (x, y, w, h, kind) => two(x, y, w, h, kind).concat(two(x, H - y, w, h, kind));
  switch (s.map) {
    case 0:
      return corners(360, 160, 70, 92, 'pillar').concat(
        two(86, 89, 99, 53, 'park'),
        two(86, 520, 75, 48, 'park')
      );
    case 1:
      return two(392, 167, 133, 57, 'stall').concat(
        two(395, 462, 142, 54, 'stall'),
        corners(82, 125, 82, 152, 'booth')
      );
    case 2:
      return corners(354, 155, 52, 149, 'tree').concat(two(748, 48, 145, 42, 'park'));
    case 3:
      return two(379, 126, 160, 65, 'crate').concat(
        two(443, 454, 90, 99, 'crate'),
        two(84, 519, 86, 126, 'crate')
      );
    case 4:
      return corners(355, 161, 108, 72, 'flower').concat(two(78, 138, 62, 161, 'hedge'));
    case 5:
      return two(373, 190, 124, 61, 'cone').concat(
        two(381, 518, 101, 88, 'excavate'),
        two(93, 483, 102, 83, 'excavate')
      );
    case 6:
      return two(329, 176, 65, 107, 'fir').concat(
        two(402, 467, 140, 56, 'fir'),
        two(83, 115, 76, 128, 'fir')
      );
    default:
      return two(371, 135, 146, 47, 'park').concat(
        two(389, 454, 150, 50, 'park'),
        corners(73, 127, 42, 93, 'pillar')
      );
  }
}
const obstacleCache = new WeakMap();
export function barriers(s) {
  if (s.game && obstacleCache.has(s.game)) return obstacleCache.get(s.game);
  const offset = [0, 34, -36, 18][s.layout >> 2];
  const obstacles = baseBarriers(s).map((b) => {
    if (s.mode === 0 && b.x > 200 && b.x < W - 200) {
      // Keep the central lane and the parking bays clear.
      const left = b.x < W / 2,
        top = b.y < H / 2;
      const x = clamp(Math.min(b.x, W - b.x) + offset, 276 + b.w / 2, 487 - b.w / 2);
      const y = clamp(Math.min(b.y, H - b.y) - offset / 2, 29 + b.h / 2, 250 - b.h / 2);
      b.x = left ? x : W - x;
      b.y = top ? y : H - y;
    } else if (s.mode === 1 && b.kind !== 'park') {
      b.x += offset;
    } else if (s.mode === 2 && b.kind !== 'wall') {
      b.x += offset;
    }
    return onCourse(s, b);
  });
  if (s.game) obstacleCache.set(s.game, obstacles);
  return obstacles;
}
export function hazards(s) {
  const type = MAPS[s.map].hazard,
    t = (s.game?.time || 0) + (s.layout || 0) * 0.7;
  if (s.mode === 2)
    return !s.game?.opened && !s.game?.pressed && !(s.map % 2) ? [box(560, 310, 39, 180, 'gate')] : [];
  if (s.mode === 1) return [];
  if (type === 'gate')
    return [-1, 1].map((d, i) =>
      box(560 + d * 204, 310 + d * (48 + 45 * Math.sin(t * 1.3 + i * 2)), 22, 90, 'gate')
    );
  if (type === 'cart')
    return [-1, 1].map((d) => box(560 + 160 * d, 310 + d * 103 * Math.sin(t * 1.25), 50, 35, 'cart'));
  return [-1, 1].map((d) => box(560 + d * 206, 310, 144, 124, type));
}
export const solid = (b) => !['mud', 'wet', 'ice'].includes(b.kind);
export const inside = (p, b, extra = 0) =>
  Math.abs(p.x - b.x) < b.w / 2 + extra && Math.abs(p.y - b.y) < b.h / 2 + extra;
export function seat(id, name, car, bot = false) {
  return { id, name, car, bot, ready: bot, online: true, wins: 0, hits: 0, bill: 0 };
}
export function room(p, code = '', seed = Math.floor(Math.random() * 4294967296)) {
  const s = {
    code,
    host: p.id,
    players: [p],
    mode: 0,
    laps: 3,
    rule: 0,
    map: -1,
    phase: 'lobby',
    game: null,
    round: 0,
    seed,
    layout: -1,
    played: [],
    lastOpening: [],
  };
  rollCourse(s);
  return s;
}
function spawn(s, p, i) {
  const [x, y, a] = spawns(s)[i];
  return {
    id: p.id,
    car: p.car,
    x,
    y,
    a,
    vx: 0,
    vy: 0,
    cool: 0,
    power: 0,
    slip: 0,
    impact: 0,
    hold: 0,
    hit: 0,
    wall: 0,
    fee: 0,
    score: 0,
    stuck: 0,
    reset: 0,
  };
}
export function canStart(s) {
  // A rematch keeps the seated roster. Only returning to settings requires readying again.
  return (
    (s.phase === 'lobby' || s.phase === 'end') &&
    s.players.length >= 2 &&
    s.players.length <= 4 &&
    s.players.every(
      (p) => p.online && (!p.bot || allowsBots(s.mode)) && (s.phase === 'end' || p.ready || p.id === s.host)
    )
  );
}
export function start(s) {
  if (!canStart(s)) return false;
  if (s.phase === 'end') rollCourse(s);
  if (!s.played.includes(s.map)) s.played.push(s.map);
  if (s.played.length === MAPS.length) s.played = [];
  s.round++;
  s.phase = 'race';
  s.game = {
    time: 0,
    wait: 3,
    turn: 0,
    lap: 0,
    stop: 0,
    passed: 0,
    limit: s.mode === 1 ? TURN_SECONDS : s.mode === 2 ? 180 : s.rule === 1 ? 120 : 0,
    stops: 0,
    bayPool: [],
    lastBays: [],
    lives: Object.fromEntries(s.players.map((p) => [p.id, CHANCES])),
    checks: CHECKS.map((p) => onCourse(s, p)),
    pad: onCourse(s, SWITCH),
    clouds: [],
    results: [],
    out: [],
    seq: 0,
    opened: false,
    pressed: false,
    crates: s.mode === 2 && s.map % 2 ? [{ x: 560, y: 311, vx: 0, vy: 0, r: 44 }] : [],
  };
  if (s.mode === RACE) startRace(s);
  else setup(s);
  return true;
}
// Draw without replacement. Prefer bays clear of the starting grid, rotate
// the first target between games, and never reuse a space from the previous heat.
function drawBays(s, count, onGrid) {
  const g = s.game;
  const selected = [];
  while (selected.length < count) {
    let candidates = BAYS.map((_, i) => i).filter((i) => !selected.includes(i) && !g.lastBays.includes(i));
    if (onGrid && g.cars.length === 2) {
      // In a duel the first bay must be equidistant, regardless of the starting axis.
      const fair = candidates.filter(
        (i) => Math.abs(dist(g.cars[0], BAYS[i]) - dist(g.cars[1], BAYS[i])) < 1
      );
      if (fair.length) candidates = fair;
    } else if (onGrid) {
      const clear = candidates.filter((i) => g.cars.every((c) => dist(c, BAYS[i]) >= 155));
      if (clear.length) candidates = clear;
    }
    if (!g.lap) {
      const different = candidates.filter((i) => !s.lastOpening.includes(i));
      if (different.length) candidates = different;
    }
    if (!candidates.some((i) => g.bayPool.includes(i))) g.bayPool = BAYS.map((_, i) => i);
    const id = pick(
      s,
      candidates.filter((i) => g.bayPool.includes(i))
    );
    selected.push(id);
    g.bayPool = g.bayPool.filter((i) => i !== id);
  }
  if (!g.lap) s.lastOpening = selected;
  g.lastBays = selected;
  return selected.map((i) => ({ ...BAYS[i] }));
}
function nextStops(s) {
  const g = s.game;
  if (s.mode === 1) {
    const bays = [bay(932, 310), bay(465, 310, true), bay(134, 473)];
    g.targets = [onCourse(s, bays[g.stops])];
  } else {
    const lanes = [112, 245, 377, 510];
    g.targets = s.players.map((p, i) => ({
      ...onCourse(s, bay(g.stops % 2 ? 112 : 929, lanes[(i + g.stops) % lanes.length])),
      owner: p.id,
    }));
  }
  for (const c of g.cars) {
    c.hold = 0;
    c.locked = false;
    c.vx = c.vy = 0;
  }
  g.message = '';
  g.seq++;
}
function setup(s) {
  const g = s.game,
    players = s.players.filter((p) => !g.out.includes(p.id));
  if (s.mode === 1) {
    g.cars = [spawn(s, s.players[g.turn], 0)];
    g.passed = 0;
    g.limit = g.time + TURN_SECONDS;
    g.stops = 0;
    nextStops(s);
  } else {
    if (!s.mode) {
      g.swapGrid = pick(s, [false, true]);
      // When several drivers time out at once, leave at least one fair bay for the duel.
      if (players.length === 2 && g.lastBays.length >= 3) {
        const fairAxis = g.swapGrid ? 'y' : 'x';
        if (BAYS.every((b, i) => b[fairAxis] !== (fairAxis === 'y' ? H : W) / 2 || g.lastBays.includes(i)))
          g.swapGrid = !g.swapGrid;
      }
    }
    g.cars = players.map((p, i) => spawn(s, p, i));
    if (s.mode === 2) nextStops(s);
    else {
      if (s.rule === 2) {
        g.limit = g.time + HEAT_SECONDS;
        for (const c of g.cars) c.score = g.results.find((r) => r.id === c.id)?.score || 0;
      }
      g.targets = drawBays(s, s.rule === 2 ? players.length - 1 : 1, true);
      g.seq++;
    }
  }
  g.since = g.time;
  g.wait = g.lap || g.turn ? 2.4 : 3;
  g.stop = 0;
  g.message = '';
}
export function home(s) {
  if (s.game) rollCourse(s);
  s.game = null;
  s.phase = 'lobby';
  for (const p of s.players) p.ready = p.bot;
}
export function active(s, id) {
  return s.phase === 'race' && s.game.cars.find((c) => c.id === id && !c.locked);
}
export const CHECKS = [
  { x: 300, y: 117 },
  { x: 623, y: 503 },
];
export function fits(c, b) {
  const v = CARS[c.car];
  // Test the entire resting pose along the long side, independent of approach.
  // Turning to lie down must not change where a runner will go on getting up.
  if (v.runner && c.power > 0) return false;
  const heading = v.runner ? b.a : c.a,
    cos = Math.abs(Math.cos(heading)),
    sin = Math.abs(Math.sin(heading));
  return (
    Math.abs(c.x - b.x) + (v.len * cos + v.w * sin) / 2 <= b.w / 2 + 2 &&
    Math.abs(c.y - b.y) + (v.w * cos + v.len * sin) / 2 <= b.h / 2 + 2 &&
    Math.abs(Math.sin(heading - b.a)) < 0.48 &&
    Math.hypot(c.vx, c.vy) < 31
  );
}
function holdBay(c, bay, keys, dt) {
  const runner = CARS[c.car].runner;
  const running = keys & (K.GO | K.BACK) && !(keys & K.BRAKE);
  if (!bay || (runner && running)) {
    c.hold = 0;
    return false;
  }
  if (runner) {
    c.restAngle = bay.a;
    c.vx = c.vy = 0;
  }
  // At 60 Hz the 90th step can be just below 1.5 due to floating point addition.
  c.hold += dt;
  if (c.hold < 1.5 - 1e-9) return false;
  c.hold = 1.5;
  return true;
}

// Resolve each contact once per turn, even when a rival enters mid-spin.
// Keep hit IDs with the host snapshot so a reconnect cannot hit someone twice.
function balletSweep(s, c, obstacles) {
  const racing = s.mode === RACE;
  if (s.mode === 1) return;
  const targets = s.mode === 2 ? s.game.crates : s.game.cars;
  for (const other of targets) {
    const key = other.id ?? 'wreck';
    if (other === c || other.locked || c.swept.includes(key)) continue;
    if (other.power && CARS[other.car].skill === 'shield') continue;
    const gap = dist(c, other);
    if (gap > BALLET_RADIUS || (!racing && !clearLine(c, other, obstacles, 0))) continue;
    c.swept.push(key);
    const nx = gap ? (other.x - c.x) / gap : Math.cos(c.a);
    const ny = gap ? (other.y - c.y) / gap : Math.sin(c.a);
    const push = (racing ? 175 : 295) + Math.max(0, -other.vx * nx - other.vy * ny);
    other.vx += nx * push;
    other.vy += ny * push;
    if (other.r) continue;
    other.hold = 0;
    other.slip = Math.max(other.slip, racing ? 0.16 : 0.42);
    c.hit++;
    bill(other);
  }
}

function sweepActiveRunners(s, moving, obstacles) {
  for (const c of moving) if (c.power > 0 && CARS[c.car].runner) balletSweep(s, c, obstacles);
}
function pushForward(c, speed) {
  const cos = Math.cos(c.a),
    sin = Math.sin(c.a);
  const amount = Math.max(0, speed - c.vx * cos - c.vy * sin);
  c.vx += cos * amount;
  c.vy += sin * amount;
}
function rideSkill(s, c, k, keys) {
  const racing = s.mode === RACE;
  c.cool = RIDES[k][2];
  c.power = RIDES[k][3];
  if (k === 'ballet') {
    c.hold = 0;
    c.swept = [];
    if (!racing) c.vx = c.vy = 0;
    balletSweep(s, c, racing ? [] : barriers(s).concat(hazards(s).filter(solid)));
  }
  if (k === 'pedal') pushForward(c, racing ? 412 : 272);
  if (k === 'kick') {
    c.kick = Math.sign(steeringAmount(keys)) || 1;
    c.slip = 0;
  }
  if (k === 'bargain') pushForward(c, racing ? 421 : 294);
  if (k === 'spin') {
    pushForward(c, racing ? 383 : 245);
    if (s.mode !== 0 && !racing) return;
    for (const other of s.game.cars) {
      if (other === c || other.locked || (other.power && CARS[other.car].skill === 'shield')) continue;
      const gap = dist(c, other);
      if (gap > 142) continue;
      const force = (racing ? 191 : 229) / Math.max(1, gap);
      other.vx += (other.x - c.x) * force;
      other.vy += (other.y - c.y) * force;
    }
  }
}
export function special(s, id, keys = 0) {
  const g = s.game,
    c = active(s, id);
  if (!c || c.cool > 0 || g.stop || g.wait) return;
  const k = CARS[c.car].skill;
  if (CARS[c.car].ride) return rideSkill(s, c, k, keys);
  if (s.mode === RACE) return raceSkill(s, c, k);
  c.cool = SKILLS[k][2];
  c.power = {
    dash: 0.44,
    surge: 2,
    shield: 3,
    shove: 0.4,
    pivot: 1.8,
    brake: 0.42,
    turbo: 3,
    smoke: 1.1,
    glue: 4,
    siren: 0.7,
    camp: 2,
    ram: 0.85,
    reverse: 0.44,
    splash: 0.6,
    harvest: 2,
    heavy: 3,
  }[k];
  if (['dash', 'surge', 'ram', 'reverse'].includes(k)) {
    const speed = k === 'reverse' ? -285 : k === 'ram' ? 310 : 385;
    c.vx = Math.cos(c.a) * speed;
    c.vy = Math.sin(c.a) * speed;
  } else if (k === 'camp') {
    c.vx = c.vy = 0;
  } else if (k === 'brake') {
    c.vx = c.vy = 0;
    c.a = (Math.round(c.a / (PI / 2)) * PI) / 2;
  } else if (['smoke', 'splash', 'harvest'].includes(k)) {
    for (const side of k === 'harvest' ? [-39, 39] : [0])
      g.clouds.push({
        id,
        x: c.x - Math.cos(c.a) * 41 + Math.sin(c.a) * side,
        y: c.y - Math.sin(c.a) * 41 - Math.cos(c.a) * side,
        life: k === 'splash' ? 4 : 3,
        kind: k,
      });
  } else if (k === 'shove' || k === 'siren') {
    for (const other of g.cars)
      if (other !== c && !other.locked && dist(other, c) < 160 && s.mode === 0) {
        if (k === 'shove') {
          const f = 238 / (dist(other, c) || 1);
          other.vx += (other.x - c.x) * f;
          other.vy += (other.y - c.y) * f;
        } else {
          other.vx *= 0.3;
          other.vy *= 0.3;
          other.slip = 1.1;
        }
      }
  }
}
export function resetCar(s, id) {
  const g = s.game,
    c = active(s, id);
  if (!c || c.reset > 0 || g.stop || g.wait) return;
  if (s.mode === RACE) return placeOnRoad(s, c);
  const i = g.cars.indexOf(c),
    all = spawns(s);
  const ordered = all.slice(i).concat(all.slice(0, i));
  const [x, y, a] =
    ordered.find(([x, y]) => g.cars.every((o) => o === c || dist({ x, y }, o) > 93)) || all[i];
  Object.assign(c, { x, y, a, vx: 0, vy: 0, hold: 0, reset: 4, slip: 0, power: 0 });
  if (s.mode === 1) {
    if (!g.stops) g.passed = 0;
    c.wall++;
  }
}
function bill(c) {
  if (c.impact > 0) return;
  c.impact = 0.65;
  c.fee += Math.round(CARS[c.car].price * 30 + 30);
}
function wallImpact(c) {
  if (!c.impact) c.wall++;
  bill(c);
}
// Three overlapping discs approximate a rounded car body. Resolve penetration on the closest face.
function points(c) {
  const v = CARS[c.car];
  if (v.runner && !c.hold) return [{ x: c.x, y: c.y, r: v.w / 2 }];
  const heading = v.runner ? (c.restAngle ?? c.a) : c.a,
    d = (v.len - v.w) / 2,
    dx = Math.cos(heading) * d,
    dy = Math.sin(heading) * d;
  return [-1, 0, 1].map((n) => ({ x: c.x + n * dx, y: c.y + n * dy, r: v.w / 2 }));
}
function touchBox(c, p, b) {
  const dx = p.x - b.x,
    dy = p.y - b.y;
  const x = dx - clamp(dx, -b.w / 2, b.w / 2),
    y = dy - clamp(dy, -b.h / 2, b.h / 2);
  let d = Math.hypot(x, y);
  if (d >= p.r) return;
  let nx = x / (d || 1),
    ny = y / (d || 1);
  if (d === 0) {
    if (b.w / 2 - Math.abs(dx) < b.h / 2 - Math.abs(dy)) {
      nx = Math.sign(dx) || 1;
      d = Math.abs(dx) - b.w / 2;
    } else {
      ny = Math.sign(dy) || 1;
      d = Math.abs(dy) - b.h / 2;
    }
  }
  c.x += nx * (p.r - d);
  c.y += ny * (p.r - d);
  const speed = c.vx * nx + c.vy * ny;
  if (speed < 0) {
    c.vx -= nx * speed * 1.22;
    c.vy -= ny * speed * 1.22;
    if (speed < -50 && c.car != null) wallImpact(c);
  }
}
const edges = [
  box(0, 310, 50, H, 'wall'),
  box(W, 310, 50, H, 'wall'),
  box(560, 0, W, 50, 'wall'),
  box(560, H, W, 50, 'wall'),
];
function walls(c, obstacles) {
  for (const b of obstacles) {
    if (!inside(c, b, 55)) continue;
    const list = c.r ? [c] : points(c);
    for (const p of list)
      if (inside(p, b, p.r)) {
        touchBox(c, p, b);
        break;
      }
  }
}
function mass(c) {
  if (c.r) return 1.05;
  const v = CARS[c.car],
    multipliers = { shield: 6, camp: 4, ram: 2.7, heavy: 2, bargain: 3.4 };
  return v.mass * ((c.power && multipliers[v.skill]) || 1);
}
function crash(a, b) {
  if (dist(a, b) > 94) return;
  let hit = null;
  for (const p of points(a))
    for (const q of b.r ? [b] : points(b)) {
      const gap = dist(p, q),
        deep = p.r + q.r - gap;
      if (deep > 0 && (!hit || deep > hit.deep))
        hit = { deep, nx: gap ? (p.x - q.x) / gap : 1, ny: gap ? (p.y - q.y) / gap : 0 };
    }
  if (!hit) return;
  const { deep, nx, ny } = hit,
    ratio = mass(b) / (mass(a) + mass(b));
  a.x += nx * deep * ratio;
  a.y += ny * deep * ratio;
  b.x -= nx * deep * (1 - ratio);
  b.y -= ny * deep * (1 - ratio);
  const av = a.vx * nx + a.vy * ny,
    bv = b.vx * nx + b.vy * ny;
  const impulse = Math.max(0, bv - av) * (b.r ? 1.04 : 1.57);
  a.vx += nx * impulse * ratio;
  a.vy += ny * impulse * ratio;
  b.vx -= nx * impulse * (1 - ratio);
  b.vy -= ny * impulse * (1 - ratio);
  if (!b.r && impulse > 91) {
    const hitter = -av > bv ? a : b;
    if (!hitter.impact) hitter.hit++;
    bill(a);
    bill(b);
    a.slip = b.slip = 0.28;
  }
}
export function drive(c, keys, dt, hazards = [], clouds = []) {
  const v = CARS[c.car],
    k = v.skill;
  const before = c.power;
  for (const f of ['power', 'cool', 'impact', 'slip', 'reset']) c[f] = Math.max(0, c[f] - dt);
  const turf = hazards.find((b) => inside(c, b))?.kind;
  const racing = c.progress != null;
  // Plant one foot for the pirouette. On the circuit keep running with the pack.
  if (v.runner && !racing && before > 0) keys = K.BRAKE;
  const grip =
      c.power &&
      (['glue', 'surge', 'harvest', 'kick'].includes(k) ||
        (racing && ['pivot', 'brake', 'shield'].includes(k))),
    smoked = clouds.some((b) => b.id !== c.id && dist(b, c) < 69);
  const ice = !grip && (c.slip || smoked || ['wet', 'ice'].includes(turf));
  const brake = keys & K.BRAKE,
    thrust = Number(!!(keys & K.GO)) - Number(!!(keys & K.BACK));
  // The next two pedal strokes follow the new heading, so a rider can
  // accelerate around a bend. Braking cancels any remaining strokes.
  if (k === 'pedal' && before > 0) {
    if (brake || thrust < 0) c.power = 0;
    else if ((before > 0.7 && c.power <= 0.7) || (before > 0.35 && c.power <= 0.35))
      pushForward(c, racing ? 412 : 272);
  }
  const turn = steeringAmount(keys);
  let fwd = Math.cos(c.a) * c.vx + Math.sin(c.a) * c.vy;
  const pivot = c.power && k === 'pivot';
  const handling = racing ? (pivot ? 1.3 : 1) * clamp(v.turn * 0.94, 2.86, 3.52) : v.turn;
  c.a = angle(
    c.a +
      turn *
        handling *
        dt *
        (racing
          ? clamp(0.54 + Math.abs(fwd) / 210, 0.54, 1)
          : v.runner
            ? 0.95
            : pivot
              ? 1.85
              : clamp(0.29 + Math.abs(fwd) / 95, 0.29, 1)) *
        (fwd < -8 ? -1 : 1) *
        (brake ? 1.28 : 1)
  );
  const cos = Math.cos(c.a),
    sin = Math.sin(c.a);
  fwd = cos * c.vx + sin * c.vy;
  let side = (-sin * c.vx + cos * c.vy) * Math.exp(-dt * (grip ? 17 : ice ? 1.7 : brake ? 3 : 11));
  if (racing) {
    const base = 305 + (v.speed - 170) * 0.48;
    const boost = c.power
      ? {
          turbo: 1.23,
          heavy: 1.21,
          pedal: 1.18,
          bargain: 1.16,
          spin: 1.09,
          camp: 1.12,
          dash: 1.3,
          surge: 1.07,
          reverse: 1.21,
          ram: 1.15,
        }[k] || 1
      : 1;
    // Corrugated gravel slows a fast approach and loosens the rear axle.
    const rough = c.gravel && !grip;
    const max = base * boost * (smoked && !grip ? 0.65 : rough ? 0.68 : 1);
    if (rough && Math.abs(fwd) > 230) {
      c.slip = Math.max(c.slip, 0.23);
      fwd *= Math.exp(-dt * 2.3);
    }
    if (thrust && !brake) {
      fwd += thrust * dt * (fwd * thrust < 0 ? 640 : 350 + v.speed * 0.68);
      const limit = clamp(fwd, -max * 0.5, max);
      fwd = limit + (fwd - limit) * Math.exp(-dt * 6);
    } else fwd *= Math.exp(-dt * (brake ? 3.6 : 1.05));
    if (!ice) side *= Math.exp(-dt * (grip ? 14 : 4));
  } else {
    const max =
      v.speed *
      (c.power && k === 'turbo'
        ? 1.42
        : c.power && k === 'heavy'
          ? 1.32
          : c.power && k === 'bargain'
            ? 1.24
            : 1) *
      (smoked ? 0.53 : turf === 'mud' && !grip ? 0.55 : 1);
    if (thrust && !brake) {
      fwd += thrust * dt * (fwd * thrust < 0 ? 434 : max * (v.runner ? 2.65 : 1.7));
      const clipped = clamp(fwd, -max * 0.64, max);
      fwd = clipped + (fwd - clipped) * Math.exp(-dt * 4);
    } else fwd *= Math.exp(-dt * (brake ? 10 : ice ? 1.25 : v.runner ? 7.8 : 3.1));
    if (brake) side *= Math.exp(-dt * 4);
  }
  c.vx = cos * fwd - sin * side;
  c.vy = sin * fwd + cos * side;
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  // Integrate a short sidestep through ordinary collision checks. There is
  // no teleport through a parked car or the inside wall of a hairpin.
  if (k === 'kick' && before > 0) {
    const duration = RIDES.kick[3];
    const travel =
      c.kick *
      (racing ? 68 : 46) *
      0.5 *
      (Math.cos((PI * c.power) / duration) - Math.cos((PI * before) / duration));
    c.x -= sin * travel;
    c.y += cos * travel;
  }
}

function startRace(s) {
  const g = s.game;
  g.laps = LAP_CHOICES.includes(s.laps) ? s.laps : 3;
  g.limit = Math.max(60, Math.ceil(circuit(s).length / 162)) * g.laps + 30;
  g.targets = [];
  g.message = '';
  g.seq++;
  const grid = raceStarts(s);
  g.cars = s.players.map((p, i) => ({
    ...spawn(s, p, i),
    ...grid[i],
    locked: false,
    sector: 0,
    lapStart: 0,
    lastLap: 0,
    bestLap: 0,
    finished: null,
    wrong: false,
  }));
}

function raceSkill(s, c, k) {
  const g = s.game;
  const [, , cool, duration] = RACE_SKILLS[k];
  c.cool = cool;
  c.power = duration;
  if (k === 'brake') {
    const p = roadPoint(circuit(s), c.progress + 35);
    c.a = p.a;
    c.slip = 0;
    const speed = clamp(Math.hypot(c.vx, c.vy), 160, 310);
    c.vx = speed * Math.cos(p.a);
    c.vy = speed * Math.sin(p.a);
  } else if (['dash', 'surge', 'ram', 'reverse'].includes(k)) {
    const behind = g.cars.some((other) => other.progress > c.progress + 150);
    const speed = { dash: 480, surge: 452, ram: 430, reverse: behind ? 488 : 407 }[k];
    c.vx = speed * Math.cos(c.a);
    c.vy = speed * Math.sin(c.a);
  } else if (['smoke', 'splash', 'harvest'].includes(k)) {
    for (const side of k === 'harvest' ? [-47, 47] : [0]) {
      g.clouds.push({
        id: c.id,
        kind: k,
        life: k === 'splash' ? 3.5 : 2.7,
        x: c.x - 47 * Math.cos(c.a) + side * Math.sin(c.a),
        y: c.y - 47 * Math.sin(c.a) - side * Math.cos(c.a),
      });
    }
  } else if (k === 'shove' || k === 'siren') {
    for (const other of g.cars) {
      const gap = dist(c, other);
      if (other === c || other.locked || gap > 165 || (other.power && CARS[other.car].skill === 'shield'))
        continue;
      if (k === 'shove') {
        const force = 178 / Math.max(1, gap);
        other.vx += (other.x - c.x) * force;
        other.vy += (other.y - c.y) * force;
      } else {
        other.vx *= 0.52;
        other.vy *= 0.52;
      }
    }
  }
}

function raceWall(c, road, dt) {
  const p = project(road, c);
  const v = CARS[c.car],
    sign = Math.sign(p.offset);
  // Resolve the rounded body along the track normal. A single hard impact
  // deflects the nose. While scraping, scrub speed without steering for the driver.
  const relative = angle(c.a - Math.atan2(p.ty, p.tx));
  const clearance = v.w / 2 + ((v.len - v.w) / 2) * Math.abs(Math.sin(relative));
  const overlap = Math.abs(p.offset) + clearance - HALF_ROAD;
  if (overlap <= 0) return p;
  const nx = -p.ty * sign,
    ny = p.tx * sign;
  c.x -= nx * overlap;
  c.y -= ny * overlap;
  const speed = c.vx * nx + c.vy * ny;
  if (speed > 0) {
    if (speed > 85 && !c.impact) {
      wallImpact(c);
      c.a = angle(c.a - clamp(relative, -0.14, 0.14));
    }
    const friction = Math.exp(-4.8 * dt);
    c.vx = (c.vx - nx * speed * 1.22) * friction;
    c.vy = (c.vy - ny * speed * 1.22) * friction;
  }
  return p;
}

function raceStep(s, keys, dt) {
  const g = s.game,
    road = circuit(s);
  const moving = g.cars.filter((c) => !c.locked);
  for (const [i, c] of g.cars.entries()) {
    if (c.locked) continue;
    let mask = keys[c.id] || 0;
    if (s.players[i].bot) {
      const bot = pilot(s, c, i, dt, CARS[c.car]);
      mask = steeringMask(bot.turn) | (bot.gas ? K.GO : bot.brake ? K.BRAKE : 0);
      if (bot.skill) special(s, c.id, mask);
    }
    c.gravel = onGravel(road, c.progress);
    drive(c, mask, dt, [], g.clouds);
  }
  sweepActiveRunners(s, moving, []);
  for (let i = 0; i < moving.length; i++) {
    for (let j = i + 1; j < moving.length; j++) crash(moving[i], moving[j]);
  }
  for (const c of moving) {
    const p = raceWall(c, road, dt);
    registerProgress(g, c, road, p, dt);
  }
  if (g.time < g.limit && g.cars.some((c) => !c.locked)) return;
  const order = standings(g);
  for (const c of order) tally(s, c);
  const winners = order.filter((c) => c.locked && c.finished === order[0].finished).map((c) => c.id);
  finish(s, winners, winners.length ? '衝線！' : '時間到，無人完賽');
}

function tally(s, c) {
  const p = s.players.find((p) => p.id === c.id);
  p.hits += c.hit;
  p.bill += c.fee;
  const record = s.game.results.find((r) => r.id === c.id);
  if (record) {
    record.hit += c.hit;
    record.fee += c.fee;
    record.score = c.score;
  } else s.game.results.push({ id: c.id, hit: c.hit, fee: c.fee, wall: c.wall, score: c.score });
}
function finish(s, winners, text) {
  const g = s.game;
  g.winners = winners;
  g.message = text;
  s.phase = 'end';
  for (const id of winners) s.players.find((p) => p.id === id).wins++;
}
function best(s, why, eligible = s.game.results) {
  const max = Math.max(...eligible.map((c) => c.score));
  const ids = eligible.filter((c) => c.score === max && max > 0).map((c) => c.id);
  finish(s, ids, ids.length > 1 ? '平手！' : ids.length ? why : '本局無人停妥');
}
function advance(s) {
  const g = s.game;
  if (g.nextStop) {
    g.nextStop = false;
    g.stops++;
    nextStops(s);
    return;
  }
  if (s.mode === 1) {
    if (++g.turn < s.players.length) setup(s);
    else best(s, '技術王出爐！');
  } else if (s.mode === 2) {
    g.cars.forEach((c) => {
      c.score = g.stops + Number(!!c.locked);
      tally(s, c);
    });
    const ok = g.cars.every((c) => c.score === STOPS);
    finish(s, ok ? s.players.map((p) => p.id) : [], ok ? '全員到位！' : '時間到，再合作一次吧');
  } else if (s.rule === 2) {
    for (const c of g.cars) {
      if (c.locked) c.score++;
      else if (--g.lives[c.id] === 0) g.out.push(c.id);
      tally(s, c);
    }
    const remaining = g.cars.filter((c) => g.lives[c.id] > 0);
    if (!remaining.length) best(s, '時間到，比停妥格數！', g.cars);
    else if (remaining.length === 1) finish(s, [remaining[0].id], '最後的車位！');
    else {
      g.lap++;
      setup(s);
    }
  } else {
    if ((!s.rule && g.cars.some((c) => c.score >= POINT_GOAL)) || (s.rule === 1 && g.time >= g.limit)) {
      g.cars.forEach((c) => tally(s, c));
      best(s, s.rule ? '時間到！' : RULES[0]);
      return;
    }
    g.since = g.time;
    g.lap++;
    g.targets = drawBays(s, 1, false);
    for (const c of g.cars) {
      c.hold = 0;
      c.vx = c.vy = 0;
    }
    g.message = '';
    g.seq++;
  }
}
function notice(g, text) {
  g.message = text;
  g.stop = 1.15;
}
function checkParking(s, dt, keys) {
  const g = s.game;
  if (s.mode === 1) {
    const c = g.cars[0],
      b = g.targets[0];
    if (g.passed < 2 && dist(c, g.checks[g.passed]) < 92) g.passed++;
    const parked = holdBay(c, g.passed === 2 && fits(c, b) ? b : null, keys[c.id], dt);
    if (parked || g.time >= g.limit) {
      if (parked) {
        const skew = CARS[c.car].runner ? 0 : Math.abs(Math.sin(c.a - b.a));
        c.precision = (c.precision || 0) + Math.max(0, 5 - dist(c, b) * 0.11 - skew * 5);
        if (g.stops + 1 < STOPS) {
          g.nextStop = true;
          notice(g, `第 ${g.stops + 1} 格停妥！`);
          return;
        }
      }
      const count = g.stops + Number(parked);
      const speed = parked ? (10 * Math.max(0, g.limit - g.time)) / TURN_SECONDS : 0;
      c.score = 25 * count + Math.max(0, Math.round((c.precision || 0) + speed - c.wall * 3));
      tally(s, c);
      notice(g, (parked ? '停妥！' : '時間到　') + c.score + ' 分');
    }
    return;
  }
  if (s.mode === 2) {
    if (s.map % 2) g.opened ||= dist(g.crates[0], { x: 560, y: 310 }) > 109;
    else {
      g.pressed = g.cars.some((c) => dist(c, g.pad) < 56);
      if (g.pressed && g.cars.some((c) => onCourse(s, c).x > 645)) g.opened = true;
    }
    if (g.time >= g.limit) {
      notice(g, '時間到');
      return;
    }
  } else if (g.limit && g.time >= g.limit) {
    notice(g, s.rule === 2 ? '時間到，漏停扣 1 次' : '時間到');
    return;
  }
  for (const c of g.cars) {
    if (c.locked) continue;
    const i = g.targets.findIndex((b) => (!b.owner || b.owner === c.id) && fits(c, b));
    const bay = s.mode === 2 && !g.opened ? null : g.targets[i];
    if (!holdBay(c, bay, keys[c.id], dt)) continue;
    const name = s.players.find((p) => p.id === c.id).name;
    if (s.mode === 2 || s.rule === 2) {
      c.locked = true;
      c.vx = c.vy = 0;
      g.targets[i].owner = c.id;
      const need = s.mode === 2 ? g.cars.length : g.cars.length - 1;
      if (g.cars.filter((c) => c.locked).length === need) {
        if (s.mode === 2) {
          g.nextStop = g.stops + 1 < STOPS;
          notice(g, g.nextStop ? `全員停妥第 ${g.stops + 1} 格！` : '合作成功');
        } else {
          const missed = g.cars.find((a) => !a.locked);
          const left = g.lives[missed.id] - 1;
          const who = s.players.find((p) => p.id === missed.id).name;
          notice(g, who + (left ? ` 剩 ${left} 次機會` : ' 出局'));
        }
        break;
      }
    } else {
      c.score++;
      notice(g, name + (CARS[c.car].runner ? ' 躺贏了！＋1' : '  ＋1'));
      break;
    }
  }
}
// Steering uses visible waypoints at inflated corners. Cars still obey contact and traction.
const nav = new WeakMap();
function clearLine(a, b, blocks, margin) {
  const count = Math.ceil(dist(a, b) / (margin ? 22 : 8));
  for (let n = 1; n < count; n++) {
    const p = { x: a.x + ((b.x - a.x) * n) / count, y: a.y + ((b.y - a.y) * n) / count };
    if (blocks.some((r) => inside(p, r, margin))) return false;
  }
  return true;
}
function nextPoint(from, to, blocks) {
  const clear = (a, b) => clearLine(a, b, blocks, 31);
  if (clear(from, to)) return to;
  const nodes = [from, to];
  for (const r of blocks)
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        const p = { x: r.x + x * (r.w / 2 + 48), y: r.y + y * (r.h / 2 + 48) };
        if (p.x > 50 && p.x < W - 50 && p.y > 50 && p.y < H - 50) nodes.push(p);
      }
  const costs = nodes.map(() => Infinity),
    prev = [],
    seen = new Set();
  costs[0] = 0;
  for (;;) {
    let i = -1;
    for (let j = 0; j < nodes.length; j++)
      if (!seen.has(j) && costs[j] < (i < 0 ? Infinity : costs[i])) i = j;
    if (i < 0 || i === 1) break;
    seen.add(i);
    for (let j = 1; j < nodes.length; j++) {
      const v = costs[i] + dist(nodes[i], nodes[j]);
      if (v < costs[j] && clear(nodes[i], nodes[j])) {
        costs[j] = v;
        prev[j] = i;
      }
    }
  }
  let j = 1;
  while (prev[j]) j = prev[j];
  return nodes[j];
}
function bot(s, c, dt, blocks) {
  const g = s.game,
    v = CARS[c.car],
    available = g.targets.filter((b) => !b.owner);
  const b = available.sort((a, b) => dist(c, a) - dist(c, b))[0];
  if (!b) return;
  let mem = nav.get(c);
  if (!mem || mem.b !== b || mem.at < g.time) {
    mem = { b, point: nextPoint(c, b, blocks), at: g.time + 0.36 };
    nav.set(c, mem);
  }
  const d = dist(c, b),
    p = mem.point;
  // Take turns backing out of jams after several seconds of contesting the same spot.
  const rivals = g.cars.filter((a) => !a.locked && s.players.find((q) => q.id === a.id).bot);
  const elapsed = g.time - g.since;
  if (elapsed < 0.65 + (c.car % 3) * 0.15) return;
  if (
    elapsed > 5 &&
    rivals.length > 1 &&
    d < 116 &&
    rivals[(Math.floor((elapsed - 5) / 5) + g.lap) % rivals.length] !== c
  ) {
    const dx = c.x - b.x,
      dy = c.y - b.y;
    const f = 85 / (d || 1);
    c.vx = dx * f;
    c.vy = dy * f;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.impact = Math.max(0, c.impact - dt);
    return;
  }
  let desired = Math.atan2(p.y - c.y, p.x - c.x),
    speed = Math.min(v.speed * 0.73, d * 2.1);
  if (d < 18) {
    desired = b.a;
    speed = 0;
  }
  if (Math.abs(angle(desired - c.a)) > PI / 2) {
    desired += PI;
    speed *= -0.84;
  }
  const diff = angle(desired - c.a);
  c.a += clamp(diff, -v.turn * dt, v.turn * dt);
  if (Math.abs(diff) > 0.55) speed *= 0.24;
  const f = Math.min(1, dt * (d < 50 ? 7 : 4.1));
  c.vx += (Math.cos(c.a) * speed - c.vx) * f;
  c.vy += (Math.sin(c.a) * speed - c.vy) * f;
  for (const k of ['impact', 'slip', 'power', 'cool', 'reset']) c[k] = Math.max(0, c[k] - dt);
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  if (d > 43 && Math.hypot(c.vx, c.vy) < 26) c.stuck += dt;
  else c.stuck = 0;
  if (c.stuck > 2.8) {
    resetCar(s, c.id);
    c.stuck = 0;
  }
}
export function step(s, keys = {}, dt = STEP) {
  if (s.phase !== 'race') return;
  const g = s.game;
  if (g.stop) {
    g.stop = Math.max(0, g.stop - dt);
    if (!g.stop) advance(s);
    return;
  }
  if (g.wait) {
    g.wait = Math.max(0, g.wait - dt);
    return;
  }
  g.time += dt;
  for (const cloud of g.clouds) cloud.life -= dt;
  g.clouds = g.clouds.filter((b) => b.life > 0);
  if (s.mode === RACE) return raceStep(s, keys, dt);
  const blocks = barriers(s),
    terrain = hazards(s),
    obstacles = edges.concat(blocks, terrain.filter(solid));
  const moving = g.cars.filter((c) => !c.locked);
  for (const c of moving) {
    const p = s.players.find((o) => o.id === c.id);
    if (p.bot) bot(s, c, dt, blocks);
    else drive(c, keys[c.id] || 0, dt, terrain, s.mode === 2 ? [] : g.clouds);
    walls(c, obstacles);
  }
  for (const b of g.crates) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vx *= 0.94;
    b.vy *= 0.94;
    walls(b, obstacles);
  }
  sweepActiveRunners(s, moving, obstacles);
  for (let i = 0; i < moving.length; i++) {
    const c = moving[i];
    for (let j = i + 1; j < moving.length; j++) crash(c, moving[j]);
    for (const b of g.crates) crash(c, b);
  }
  for (const c of moving) walls(c, obstacles);
  for (const b of g.crates) walls(b, obstacles);
  checkParking(s, dt, keys);
}
