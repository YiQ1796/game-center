import { paint, rect, dot, path, line, grad } from './drawing.mjs?v=015';
import { rideProfile, rideTop } from './rides.mjs?v=015';
import { drawRunner } from './runner.mjs?v=015';
import {
  RACE,
  TRACK_SCALE,
  TRACK_W,
  TRACK_H,
  HALF_ROAD,
  circuit,
  approaching,
  onGravel,
  roadPoint,
  formatTime,
} from './circuit.mjs?v=015';
import {
  CARS,
  MAPS,
  W,
  H,
  COLORS,
  barriers,
  hazards,
  clamp,
  angle,
  STOPS,
  POINT_GOAL,
  CHANCES,
  inside,
  dist,
  fits,
} from './core.mjs?v=015';
import { edgeMarker } from './mobile.mjs?v=015';
const dark = '#101b2b',
  cream = '#fff8da',
  pi = Math.PI;
const rnd = (seed) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  dot(c, x, y, r, g);
}
function text(c, label, x, y, size, color = cream, stroke = '', max = 220) {
  c.font = '1000 ' + size + 'px "Noto Sans TC","Microsoft JhengHei",sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = size * 0.21;
    c.strokeText(label, x, y, max);
  }
  c.fillStyle = color;
  c.fillText(label, x, y, max);
}
function shade(hex, delta) {
  return (
    '#' +
    [1, 3, 5]
      .map((i) =>
        clamp(parseInt(hex.slice(i, i + 2), 16) + delta, 0, 255)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
}
function mirror(c, draw) {
  for (const d of [1, -1]) {
    c.save();
    c.scale(d, 1);
    draw();
    c.restore();
  }
}
export function fitCanvas(
  el,
  w = el.clientWidth,
  h = el.clientHeight,
  ratio = Math.min(devicePixelRatio || 1, 2)
) {
  const wide = Math.round(w * ratio),
    high = Math.round(h * ratio);
  if (el.width !== wide || el.height !== high) {
    el.width = wide;
    el.height = high;
  }
  const c = el.getContext('2d');
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  return c;
}
function tire(c, x, y, w, h) {
  rect(c, x - w / 2, y - h / 2, w, h, 5, '#192334', '#070e18', 3);
  for (let dy = 6; dy < h - 1; dy += 6)
    line(c, x - w / 2 + 2, y - h / 2 + dy, x + w / 2 - 2, y - h / 2 + dy - 3, '#364356', 2);
}
function cargo(c, i, t) {
  c.save();
  c.translate(0, 123);
  c.rotate(Math.sin(t * 7) * 0.032);
  rect(c, -45, -46, 90, 94, 6, '#513e35', dark, 3);
  rect(c, -40, -41, 80, 83, 3, '#876848', '#b4845c');
  for (let k = 0; k < 7; k++) line(c, -34 + 11 * k, -38, -34 + 11 * k, 38, '#46352d', 3);
  if (i === 9) {
    path(c, 'M-36 -38L35 -34 39 32 -34 38Z', '#2672b3', dark, 2);
    for (let x = -27; x < 35; x += 13) line(c, x, -31, x - 3, 33, '#69b2d5', 3);
    line(c, -39, -34, 38, 32, '#f1c46b', 4);
    line(c, -36, 35, 39, -36, '#f1c46b', 4);
  } else if (i === 12) {
    for (const d of [-1, 1])
      for (const k of [-1, 1]) {
        c.save();
        c.translate(d * 18, k * 18);
        c.rotate(k * d * 0.09);
        rect(c, -17, -16, 34, 34, 4, '#eef7ed', '#76929d', 2);
        rect(c, -13, -12, 26, 26, 2, '#daebe7', '#fff', 2);
        path(c, 'M-11 0Q-3 -11 5 -3L11 -7V7L5 3Q-3 11 -11 0', '#3b8caa');
        dot(c, -6, 0, 1.7, dark);
        c.restore();
      }
  } else if (i === 13) {
    rect(c, -41, -43, 82, 88, 6, '#ffe6ac', dark);
    for (let k = 0; k < 7; k++) rect(c, -39 + 11 * k, -26, 11, 61, 3, k % 2 ? '#fef4ca' : '#df4c35');
    rect(c, -30, -38, 60, 22, 4, '#6b707b', dark);
    for (let x of [-16, 16]) dot(c, x, -27, 8, '#adbfc2', dark);
    text(c, '串', 0, 6, 27, cream, '#942820');
  } else {
    const random = rnd(i * 102);
    for (let n = 0; n < 28; n++)
      dot(
        c,
        random() * 55 - 28,
        random() * 58 - 30,
        6 + random() * 5,
        ['#b89b80', '#776551', '#e0bf8d', '#776f68'][n % 4],
        '#5b4941',
        1
      );
    for (const y of [-41, 39]) rect(c, -42, y, 84, 7, 2, '#d2913a', dark, 1);
    if (i === 10)
      for (let k = 0; k < 3; k++) {
        rect(c, -37 + k * 11, -35, 9, 69, 3, '#ccc1a0', dark, 2);
        line(c, -34 + k * 11, -32, -34 + k * 11, 28, '#fff0c4');
      }
  }
  c.restore();
}
function tractor(c, t) {
  mirror(c, () => {
    tire(c, 36, 36, 26, 45);
    tire(c, 34, 128, 37, 74);
    rect(c, 18, 97, 15, 61, 4, '#8daf41', dark, 3);
  });
  rect(c, -25, 9, 50, 118, 12, '#75982c', dark, 4);
  rect(c, -18, 12, 36, 50, 8, '#b7da64', '#465628', 3);
  for (let i = 0; i < 4; i++) line(c, -10, 25 + i * 7, 10, 25 + i * 7, '#557429', 4);
  rect(c, -42, 67, 84, 55, 9, '#365063', dark, 3);
  rect(c, -37, 82, 74, 48, 7, '#f9c552', dark, 4);
  rect(c, -28, 88, 56, 35, 5, '#ffdb79', '#ecc05c');
  dot(c, 22 + Math.sin(t * 11) * 1.5, 57, 6, '#574d40', dark);
  rect(c, -20, 137, 40, 31, 4, '#74523a', dark);
}
const sports =
  'M0 2 Q31 2 40 12 Q49 25 48 53 L45 72 L43 110 Q51 129 48 158 Q47 173 33 174 Q0 179 -33 174 Q-47 173 -48 158 Q-51 129 -43 110 L-45 72 -48 53 Q-49 25 -40 12 Q-31 2 0 2Z';
const coupe =
  'M0 2 Q25 1 40 18 Q50 37 45 79 L48 148 Q43 177 0 177 Q-43 177 -48 148 L-45 79 Q-50 37 -40 18 Q-25 1 0 2Z';
export function car(c, i, x, y, len, rotation = 0, t = 0, lights = false, braking = false, power = 0) {
  const v = CARS[i],
    body = v.color,
    hi = shade(body, 36),
    low = shade(body, -62);
  const sport = [0, 1, 4].includes(i),
    truck = i >= 9 && i !== 11;
  c.save();
  c.translate(x, y);
  c.rotate(rotation);
  c.scale((len * v.w) / v.len / 100, len / 180);
  c.translate(0, -90);
  if (v.ride) {
    rideTop(c, v, t, power, braking);
    c.restore();
    return;
  }
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (lights) {
    const g = grad(c, 0, 8, 0, -120, '#fff4b3a6', '#fff1b621', '#fff1b600');
    mirror(c, () => path(c, 'M24 11L42 11 73 -115 -15 -115Z', g));
  }
  c.save();
  c.shadowColor = '#030c1add';
  c.shadowBlur = Math.min(28, len * 0.07);
  c.shadowOffsetY = len * 0.032;
  rect(c, -48, 3, 96, 175, 22, '#0b1627d4');
  c.restore();
  if (i === 14) {
    tractor(c, t);
    c.restore();
    return;
  }
  mirror(c, () => {
    tire(c, 44, 39, 16, 38);
    tire(c, 44, 140, 17, 42);
  });
  const coat = grad(c, -48, 0, 48, 0, low, hi, body, body, low);
  const glass = grad(c, -28, 45, 21, 91, '#6590a4', '#2f526c', '#162841', '#101c30');
  if (truck) {
    rect(c, -45, 6, 90, 162, 8, low, dark, 4);
    cargo(c, i, t);
    rect(c, -48, 2, 96, 84, 12, coat, dark, 4);
    rect(c, -40, 21, 80, 43, 5, glass, dark, 3);
    rect(c, -40, 46, 80, 32, 6, body, dark, 3);
    line(c, -33, 49, 32, 49, hi, 3);
    path(c, 'M-35 23H-10L-23 41H-37Z', '#a6d4dd77');
    rect(c, -44, 82, 88, 4, 1, '#2a3845');
    rect(c, -48, 167, 96, 8, 2, '#a89a80', dark, 2);
    rect(c, -19, 6, 38, 8, 3, '#393a3e');
    line(c, -17, 9, 17, 9, '#999787');
    mirror(c, () => rect(c, 44, 30, 12, 12, 3, '#a18565', dark, 3));
  } else {
    if (sport) path(c, i === 1 ? coupe : sports, coat, dark, 4);
    else rect(c, -47, 3, 94, 173, i === 5 ? 34 : i === 8 || i === 3 ? 13 : 23, coat, dark, 4);
    const stripe = i === 0 || i === 5 || i === 6;
    if (stripe) mirror(c, () => rect(c, 3, 4, 8.5, 169, 1, i === 0 ? '#ffcb47' : '#fff4cb'));
    mirror(c, () => {
      path(c, 'M15 16 L31 29 L32 46 L21 40 Z', low + '88');
      line(c, 22, 21, 31, 35, hi, 2.4);
      path(c, 'M36 35L42 26 43 61 40 71 35 61Z', '#ffffff55');
      if (sport) path(c, 'M43 93 L33 115 L42 126Z', dark);
      rect(c, 43, 65, 12, 9, 3, body, dark, 3);
    });
    path(c, 'M-38 55Q0 30 38 55L40 122Q34 153 0 153Q-34 153 -40 122Z', glass, dark, 3.8);
    path(c, 'M-34 55Q-20 45 -4 46L-24 80H-33ZM4 46L12 47 -8 79 -17 79Z', '#b4e3f044');
    path(c, 'M-34 54 Q0 37 34 54', null, '#a4d6eb', 2.5);
    const roof = i === 8 ? '#ffedc9' : i === 2 ? '#d8c8ae' : body;
    const end = sport ? 113 : i === 8 ? 139 : 123;
    rect(
      c,
      -30,
      77,
      60,
      end - 77,
      10,
      grad(c, -28, 0, 28, 0, shade(roof, -30), shade(roof, 25), roof, shade(roof, -20)),
      dark,
      2.6
    );
    if (stripe) mirror(c, () => rect(c, 3, 78, 8.5, end - 79, 0, i === 0 ? '#ffcb47' : '#fff4cb'));
    mirror(c, () => {
      line(c, 29, 81, 39, 60, body, 3);
      line(c, 28, end - 6, 37, 129, body, 4);
      line(c, 32, 101, 39, 101, dark, 3);
      if (i === 8 || i === 3) rect(c, 30, 60, 6, 80, 1, '#adbdbe', dark, 2);
    });
    if (i === 3 || i === 8) {
      for (const y of [79, 119]) rect(c, -34, y, 68, 5, 2, '#435061', dark);
      if (i === 8) {
        rect(c, -25, 88, 36, 28, 4, '#bb6b3b', dark);
        line(c, -17, 89, -17, 114, '#f5c56d', 4);
        rect(c, 12, 81, 10, 43, 5, '#e55136', dark);
      } else {
        dot(c, 0, 143, 18, '#222b36', dark, 3);
        dot(c, 0, 143, 11, '#999993', dark, 2);
      }
    } else if (!stripe && i !== 11) rect(c, -22, 83, 44, end - 90, 6, glass, dark, 2.2);
    if (i === 0 || i === 1)
      for (let n = 0; n < 4; n++) line(c, -21, 121 + 6 * n, 21, 121 + 6 * n, '#718288', 2.6);
    if (sport) {
      rect(c, -46, 151, 92, 12, 4, '#293344', dark, 3);
      line(c, -41, 153, 41, 153, hi, 3);
    }
    if (i === 4) path(c, 'M-7 85 L10 85 2 96 11 96 -8 110 -1 98 -12 98Z', '#a5fff4');
    rect(c, -20, 6, 40, 6, 3, dark);
    line(c, -13, 9, 13, 9, '#5a6670', 1.8);
  }
  mirror(c, () => {
    if (sport) {
      path(c, 'M20 10Q36 9 41 18L42 31 31 22Z', '#e8ffff', dark, 2.7);
      path(c, 'M24 13L37 17 38 23Z', '#67deff');
    } else if (i === 5 || i === 11) dot(c, 28, 18, 8, '#fff7bf', dark, 3);
    else rect(c, 24, 8, 16, 8, 3, '#fffbcb', dark, 2.5);
    rect(c, 21, truck ? 165 : 164, 17, 7, 3, braking ? '#ffdd85' : '#ff3639', dark, 2);
    if (braking) glow(c, 31, 170, 26, '#ff3300ee');
    if (lights) glow(c, 31, 11, 24, '#f2ffff99');
  });
  if (i >= 9) {
    const rand = rnd(91 * i);
    for (let j = 0; j < 21; j++)
      dot(c, (rand() - 0.5) * 82, rand() * (truck ? 74 : 156) + 8, rand() * 3.6 + 0.6, '#86411dab');
    if (i === 11) {
      path(c, 'M-44 130L37 146 36 156 -44 139Z', '#bfc2b4');
      path(c, 'M17 2L23 2 18 30 12 30Z', '#d0cabb');
    }
    c.translate(0, Math.sin(t * 7) * 2);
    c.rotate(Math.sin(t * 5) * 0.029);
    rect(c, -33, 169, 68, 7, 2, '#a59a8d', dark, 1.5);
  }
  rect(c, -10, 168, 20, 6, 1.5, '#ffefbc', dark, 1.3);
  c.restore();
}
export function preview(el, id, rot = -0.57) {
  const w = el.clientWidth,
    h = el.clientHeight;
  if (!w || !h) return;
  const c = fitCanvas(el);
  c.clearRect(0, 0, w, h);
  if (CARS[id].ride) return rideProfile(c, CARS[id], w / 2, h / 2, w * 0.97, h * 0.98);
  car(c, id, w / 2, h / 2, Math.min(w * 0.92, h * 0.92), rot);
}
function cone(c, x, y, r) {
  c.save();
  c.translate(x, y);
  c.rotate(0.23);
  rect(c, -r, -r, r * 2, r * 2, 3, '#25303c');
  dot(c, 0, 0, r * 0.95, '#fd6827');
  dot(c, -1, -1, r * 0.64, '#ffffdf');
  dot(c, -2, -2, r * 0.42, '#ff6b2e');
  c.restore();
}
function warning(c, x, y, w, h) {
  c.save();
  rect(c, x, y, w, h, 3, '#fac34c', '#1d2637', 2);
  c.clip();
  for (let j = 0; j < w + h; j += h * 1.6) line(c, x + j, y - 2, x + j - h, y + h + 2, '#273448', h * 0.55);
  c.restore();
}
function asphalt(c, width, height, road) {
  c.fillStyle = road;
  c.fillRect(0, 0, width, height);
  const random = rnd(135);
  for (let i = 0; i < (width * height) / 95; i++) {
    c.fillStyle = i % 2 ? '#00000013' : '#ffffff11';
    c.fillRect(random() * width, random() * height, random() * 3 + 1, random() * 2 + 1);
  }
  for (let i = 0; i < 30; i++) {
    c.save();
    c.translate(random() * width, random() * height);
    c.rotate(random() * pi);
    rect(c, -36, 0, 72, 5, 1, '#080e2214');
    rect(c, -36, 20, 72, 5, 1, '#080e2214');
    c.restore();
  }
}
export function backdrop(el) {
  const w = el.clientWidth,
    h = el.clientHeight,
    c = fitCanvas(el, w, h, 1);
  asphalt(c, w, h, '#253449');
  c.save();
  c.translate(w * 0.5, h * 0.46);
  c.rotate(-0.28);
  const scale = Math.max(0.68, Math.min(w / 1260, h / 780));
  c.scale(scale, scale);
  for (const d of [-1, 1]) {
    c.save();
    c.scale(d, d);
    for (let n = -12; n < 13; n++) rect(c, n * 135, 450, 80, 8, 0, '#ebce85a8');
    for (let n = -4; n < 5; n++) {
      rect(c, 593, n * 188, 330, 5, 0, '#c8e3eb57');
      rect(c, 909, n * 188 + 14, 9, 148, 2, '#e8b4548a');
      if (n % 3 !== 0) car(c, ((n + 7) * 3 + d + 14) % 16, 776, n * 188 + 91, 217, d > 0 ? pi / 2 : -pi / 2);
    }
    for (let j = 0; j < 7; j++) rect(c, 440 + j * 32, -205, 17, 410, 1, '#b9d1dd40');
    warning(c, 132, 328, 199, 15);
    cone(c, 385, 328, 27);
    cone(c, 466, 329, 23);
    c.restore();
  }
  c.restore();
  c.fillStyle = grad(c, 0, 0, w, h, '#0a17267d', '#111b2b4d', '#10182d83');
  c.fillRect(0, 0, w, h);
  glow(c, w * 0.29, h * 0.52, w * 0.43, '#167a8b70');
}
export function showroom(el, id, t) {
  const w = el.clientWidth,
    h = el.clientHeight,
    c = fitCanvas(el, w, h);
  c.clearRect(0, 0, w, h);
  c.save();
  c.translate(w * 0.49, h * 0.5);
  const z = Math.min(w / 490, h / 321);
  c.scale(z, z);
  c.rotate(-0.27);
  glow(c, 0, 0, 217, '#37eaca64');
  rect(c, -169, -108, 338, 216, 10, '#41d6c22c', '#79ebd6', 4.6);
  rect(c, -179, -120, 358, 240, 14, null, '#5fe6ce4d', 2);
  for (const d of [-1, 1]) {
    c.save();
    c.scale(d, d);
    warning(c, -148, 86, 64, 10);
    warning(c, 84, 86, 64, 10);
    for (let j = 0; j < 7; j++) rect(c, -146 + j * 45, 186, 22, 6, 1, '#a5c6c974');
    cone(c, 191, 90, 16);
    c.restore();
  }
  if (CARS[id].ride) rideProfile(c, CARS[id], 0, -2, 324, 198, t);
  else car(c, id, 0, 0, (266 * CARS[id].len) / 70, pi / 2 + 0.04, t, true);
  c.restore();
}

function prop(c, b, map, t = 0) {
  const { x, y, w, h, kind } = b;
  c.save();
  c.translate(x, y);
  if (['mud', 'wet', 'ice'].includes(kind)) {
    const base = { mud: '#ba7842', wet: '#3cb9ff', ice: '#c8f2fc' }[kind];
    c.save();
    c.scale(w / 2, h / 2);
    dot(c, 0, 0, 1, base + '55', base + '85', 0.03);
    c.restore();
    for (let i = -1; i <= 1; i++) line(c, -30, -17 + i * 23, 31, -25 + i * 25, base + 'af', 5);
    if (kind === 'wet')
      for (let i = 0; i < 8; i++) dot(c, Math.cos(t * 3 + i) * 49, Math.sin(t * 3 + i) * 45, 3, '#dffaff');
    c.restore();
    return;
  }
  if (kind === 'gate') {
    warning(c, -w / 2, -h / 2, w, h > 40 ? 14 : h);
    for (let k = -h / 2 + 12; k < h / 2; k += 17)
      rect(c, -w / 2, k, w, 17, 1, Math.round((k + h / 2) / 17) % 2 ? '#eb5348' : cream, dark, 1);
    dot(c, 0, -h / 2, 9, '#ff4b35', dark, 3);
    glow(c, 0, -h / 2, 21, '#ff491fce');
    c.restore();
    return;
  }
  rect(c, -w / 2 + 3, -h / 2 + 7, w, h, 7, '#0c172b78');
  rect(c, -w / 2, -h / 2, w, h, 8, '#7d8b93', dark, 3);
  rect(c, -w / 2 + 3, -h / 2 + 2, w - 6, h - 6, 6, '#c6c7c0');
  if (kind === 'booth') {
    for (let i = 0; i < 3; i++) {
      rect(c, -w / 2, -h / 2 + i * 50, w, 49, 5, ['#168b88', '#de6148', '#e39a49'][i], dark);
      for (let n = 0; n < 4; n++) rect(c, -w / 2 + n * 21, -h / 2 + i * 50, 10, 46, 2, '#fff5c4a1');
      rect(c, -29, -h / 2 + i * 50 + 12, 58, 26, 4, dark);
      text(c, ['地瓜', '炸雞', '紅茶'][i], 0, -h / 2 + i * 50 + 25, 16);
    }
  } else if (kind === 'hedge') {
    rect(c, -w / 2, -h / 2, w, h, 10, '#537339', '#dabb72', 5);
    for (const dy of [-48, 0, 48]) {
      dot(c, 0, dy, 24, '#294941');
      dot(c, -2, dy - 4, 18, '#74ac58');
      dot(c, -5, dy - 9, 7, '#f6ca71');
    }
  } else if (kind === 'excavate') {
    rect(c, -w / 2, -h / 2, w, h, 7, '#533729', dark, 3);
    warning(c, -w / 2, -h / 2, w, 11);
    warning(c, -w / 2, h / 2 - 11, w, 11);
    for (const d of [-1, 1]) cone(c, d * 25, -5, 13);
  } else if (['tree', 'flower', 'fir'].includes(kind)) {
    rect(c, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 5, '#456850');
    for (let j = -1; j <= 1; j++) {
      const sx = w >= h ? (j * w) / 3 : 0,
        sy = h > w ? (j * h) / 3 : 0;
      dot(c, sx, sy, 24, '#204342');
      for (let k = 0; k < 6; k++)
        dot(c, sx + Math.cos(k) * 12, sy + Math.sin(k) * 13, 12, kind === 'fir' ? '#95c8c1' : '#478759');
      dot(c, sx - 4, sy - 6, 16, kind === 'fir' ? '#e5fcff' : '#83be66');
      if (kind === 'flower')
        for (let k = 0; k < 6; k++)
          dot(c, sx + Math.cos(k) * 13, sy + Math.sin(k) * 16, 5, k % 2 ? '#ff897f' : '#ffee8e');
    }
  } else if (kind === 'cart') {
    if (map === 3) {
      warning(c, -24, -16, 48, 12);
      rect(c, -22, -4, 44, 20, 2, '#9c6f44', dark);
      line(c, -17, 3, 17, 3, '#feb86b');
    } else if (map === 1) {
      rect(c, -25, -17, 50, 34, 4, '#ed7150', dark, 3);
      text(c, '串燒', 0, 0, 17);
    } else {
      for (let k = -1; k <= 1; k++) line(c, k * 12, -13, k * 12, 13, '#536778', 3);
      line(c, -25, 0, 25, 0, '#556c80', 3);
      line(c, -27, 14, 27, 14, '#ec7253', 4);
    }
  } else if (kind === 'crate' || kind === 'stall') {
    for (let i = 0; i < 9; i++)
      rect(
        c,
        -w / 2 + (i * w) / 9,
        -h / 2,
        w / 9,
        h,
        2,
        kind === 'crate' ? (i % 2 ? '#af432a' : '#d35b38') : i % 2 ? '#fdf1b9' : '#c33b5d',
        dark,
        1
      );
    if (kind === 'stall') {
      rect(c, -38, -15, 76, 30, 3, '#813347', dark);
      text(c, b.sign || (x > 560 ? '雞排' : '珍奶'), 0, 0, 19);
    } else line(c, -w * 0.4, -h * 0.39, w * 0.4, -h * 0.39, '#ec9770', 3);
  } else if (kind === 'cone') {
    rect(c, -w / 2 + 2, -h / 2 + 4, w - 4, h - 9, 3, '#ba7846');
    for (let j = -1; j <= 1; j++) cone(c, j * w * 0.3, 0, 15);
  } else if (kind === 'park') {
    rect(c, -w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 3, '#28394b');
    const n = Math.max(1, Math.floor(w / 70));
    for (let j = 0; j < n; j++)
      car(
        c,
        (j + Math.round(x)) % 9,
        ((j + 0.5) * w) / n - w / 2,
        0,
        Math.min(w / n - 7, 78, h * 1.45),
        pi / 2
      );
  } else {
    rect(c, -w / 2 + 6, -h / 2 + 5, w - 12, h - 14, 3, '#7a828b');
    warning(c, -w / 2 + 3, h / 2 - 16, w - 6, 13);
    if (kind === 'pillar') text(c, 'B2', 0, -5, 20);
  }
  c.restore();
}
// Permanent details follow the lot theme and stay in the cached ground layer.
function landmark(c, s) {
  const rand = rnd(73 + s.map);
  if (s.map === 1) {
    for (let x = 50; x < W; x += 33)
      for (const y of [39, 581]) {
        const color = ['#ffc358', '#fb6a73', '#ffae6f'][Math.floor(rand() * 3)];
        glow(c, x, y, 38, color + '85');
        dot(c, x, y, 6, color, '#794942', 1.4);
      }
  }
  if (s.map === 2) {
    for (const x of [136, 984]) for (let y = 33; y < 592; y += 43) rect(c, x, y, 4, 24, 0, '#eece7e91');
    for (let i = 0; i < 70; i++) dot(c, rand() * W, rand() * H, 2 + rand() * 3, '#c1cf704e');
    for (const x of [306, 814])
      for (const y of [80, 540]) {
        dot(c, x, y, 13, '#43525f', '#a4b2a14d');
        for (let dx = -7; dx <= 7; dx += 5) line(c, x + dx, y - 7, x + dx, y + 7, '#7f8e9f');
      }
  }
  if (s.map === 3) {
    for (const x of [33, W - 41])
      for (let i = 0; i < 14; i++) {
        rect(c, x, 42 * i + 25, 9, 32, 2, '#a9896a', '#4a4640');
        if (i % 3 === 0) dot(c, x + 6, 42 * i + 41, 14, '#27303a', '#495663', 3);
      }
    for (const y of [85, 535]) {
      line(c, 60, y, W - 60, y, '#252f3988', 6);
      line(c, 60, y + 9, W - 60, y + 9, '#93afa57a', 3);
    }
    for (const y of [196, 424]) for (let x = 428; x < 730; x += 45) line(c, x, y, x + 19, y, '#fce27584', 4);
  }
  if (s.map === 4) {
    for (let i = 25; i < H; i += 39) line(c, 30, i, 1090, i, '#f8c99812');
    for (let i = 25; i < W; i += 39) line(c, i, 30, i, 590, '#f8c99812');
    for (const y of [42, 578]) {
      rect(c, 345, y - 12, 430, 24, 0, '#a42d43');
      line(c, 345, y + 9, 775, y + 9, '#e7be63');
      line(c, 345, y - 9, 775, y - 9, '#e7be63');
    }
    for (let r = 110; r < 160; r += 16) dot(c, 560, 310, r, null, '#efd29332', 3);
  }
  if (s.map === 5) {
    for (let i = 0; i < 290; i++) dot(c, rand() * W, rand() * H, rand() * 7 + 1, '#e7bb7919');
    for (const side of [-1, 1]) {
      c.save();
      c.translate(560, 310);
      c.rotate(0.45 * side);
      for (let j = -35; j <= 35; j++) {
        for (const y of [-72, 72]) line(c, j * 14 - 4, y - 9, j * 14 + 3, y + 9, '#271b1945', 6);
      }
      c.restore();
    }
  }
  if (s.map === 6) {
    for (let i = 0; i < 120; i++) {
      const x = rand() * W,
        r = rand() * 17 + 7;
      for (const y of [19, H - 19]) dot(c, x, y, r, '#e5fbffab');
    }
    for (let i = 0; i < 400; i++) dot(c, rand() * W, rand() * H, rand() * 1.6 + 0.5, '#f4ffff95');
    for (let i = 0; i < 9; i++) {
      c.save();
      c.translate(130 + rand() * 850, 120 + rand() * 370);
      c.rotate(rand() * pi);
      path(c, 'M-69 -8L-30 16 -13 6 10 17 21 3 51 40M-13 6L-2 -20 18 -26', null, '#d6fbff59', 2);
      c.restore();
    }
  }
  if (s.map === 7) {
    for (const x of [36, 1084])
      for (let y = 58; y < H; y += 74) {
        glow(c, x, y, 48, '#eb60f693');
        rect(c, x - 4, y - 16, 8, 32, 4, '#f2baff');
      }
    for (const x of [218, 902]) {
      dot(c, x, 310, 78, null, '#f8e29e47', 6);
      text(c, 'P', x, 310, 72, '#ffeda44d');
    }
  }
}

function surface(c, s) {
  const m = MAPS[s.map];
  asphalt(c, W, H, m.road);
  for (const edge of [0, 1]) {
    c.save();
    if (edge) {
      c.translate(W, H);
      c.rotate(pi);
    }
    rect(c, 0, 0, W, 25, 0, '#141e2c');
    rect(c, 0, 10, 24, H, 0, '#141e2c');
    for (let x = 8; x < W; x += 62) rect(c, x, 4, 57, 16, 3, (x - 8) % 124 === 0 ? m.accent : '#515a62');
    for (let y = 32; y < H - 30; y += 61) rect(c, 4, y, 15, 56, 4, '#718084');
    for (let j = 0; j < 7; j++) rect(c, 53 + j * 42, 30, 21, 72, 1, '#e8f0eb24');
    for (let j = 0; j < 8; j++) rect(c, 76 + j * 137, 301, 58, 6, 1, '#ffe9c124');
    for (let n = 0; n < 4; n++) {
      const x = 119 + n * 290;
      glow(c, x, 14, 143, m.accent + '49');
      rect(c, x - 19, 11, 38, 6, 3, '#fffde1');
      if (s.map === 1) {
        for (let j = -1; j <= 1; j++) {
          dot(c, x + j * 30, 25, 12, '#ff6136', dark, 1.5);
          dot(c, x + j * 30 - 2, 22, 6, '#ffb346');
        }
      }
    }
    c.restore();
  }
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 7; i++) {
      const x = 164 + 130 * i,
        y = j ? H - 140 : 43;
      rect(c, x, y, 113, 99, 2, null, '#e5f1f339', 3);
      rect(c, x + 31, j ? y + 88 : y + 4, 50, 5, 2, '#e3cf9180');
    }
  landmark(c, s);
  text(c, m.name, 560, 310, 64, '#eef2ff11', null, 530);
  if (s.mode === 1) {
    c.save();
    if (s.layout & 1) {
      c.translate(W, 0);
      c.scale(-1, 1);
    }
    if (s.layout & 2) {
      c.translate(0, H);
      c.scale(1, -1);
    }
    c.beginPath();
    c.moveTo(100, 310);
    c.bezierCurveTo(160, 310, 168, 117, 300, 117);
    c.bezierCurveTo(545, 117, 377, 503, 623, 503);
    c.bezierCurveTo(825, 503, 684, 310, 930, 310);
    c.setLineDash([10, 18]);
    paint(c, null, '#f8dc8c7c', 6);
    c.restore();
  }
  for (const b of barriers(s)) prop(c, b, s.map);
  if (!s.mode) {
    for (const [x, y, a] of [
      [98, 195, 0],
      [1020, 425, pi],
    ]) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      path(c, 'M-36 -7L0 -7 0 -23 30 0 0 23 0 7 -36 7Z', '#eee9cb50');
      c.restore();
    }
  }
}
let floor, cacheKey;
export function scenery(c, s) {
  const key = [s.map, s.mode, s.layout].join('/');
  if (cacheKey !== key) {
    floor = document.createElement('canvas');
    floor.width = W * 1.5;
    floor.height = H * 1.5;
    const ctx = floor.getContext('2d');
    ctx.scale(1.5, 1.5);
    ctx.lineJoin = 'round';
    surface(ctx, s);
    cacheKey = key;
  }
  c.drawImage(floor, 0, 0, W, H);
}
function target(c, b, t, color, caption, dim) {
  const { x, y, w, h } = b;
  c.save();
  c.translate(x, y);
  if (dim) c.globalAlpha = 0.42;
  c.shadowBlur = 14;
  c.shadowColor = color;
  rect(c, -w / 2, -h / 2, w, h, 7, color + '41', color, 5);
  c.shadowBlur = 0;
  c.setLineDash([12, 7]);
  c.lineDashOffset = -t * 18;
  rect(c, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 4, null, '#fff6cbaf', 2);
  c.setLineDash([]);
  text(c, caption, 0, 0, caption.length > 2 ? 19 : 36, color, dark, w - 6);
  c.restore();
}
// Static course details are painted once per track. The active race only
// composites this layer, the cars and the driver's display each frame.
function ribbon(c, road, width, color, dashes = [], offset = 0) {
  c.beginPath();
  for (const [i, p] of road.nodes.entries()) {
    const x = p.x - p.ty * offset,
      y = p.y + p.tx * offset;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  c.setLineDash(dashes);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
  c.setLineDash([]);
}
function trackArrows(c, road, d, color, size = 1) {
  const p = roadPoint(road, d);
  c.save();
  c.translate(p.x, p.y);
  c.rotate(p.a);
  c.scale(size, size);
  for (const dx of [-12, 3]) {
    c.translate(dx, 0);
    path(c, 'M-5 -15L7 0L-5 15L-14 15L-2 0L-14 -15Z', color);
    c.translate(-dx, 0);
  }
  c.restore();
}
function finishStripe(c, road) {
  const p = roadPoint(road, 0);
  c.save();
  c.translate(p.x, p.y);
  c.rotate(p.a);
  rect(c, -17, -HALF_ROAD, 34, HALF_ROAD * 2, 1, '#f9f7e8', '#141c24', 3);
  for (let j = 0; j < 24; j++) {
    c.fillStyle = '#182535';
    c.fillRect(j % 2 ? 0 : -16, -HALF_ROAD + j * 11.5, 16, 11.5);
  }
  c.restore();
}
const surroundings = ['#354554', '#3b2c48', '#4e7b5f', '#225466', '#47775e', '#996541', '#b6d4df', '#364462'];
export function coursePreview(c, s) {
  const road = circuit(s),
    accent = MAPS[s.map].accent;
  c.save();
  c.scale(1 / TRACK_SCALE, 1 / TRACK_SCALE);
  c.fillStyle = surroundings[s.map];
  c.fillRect(0, 0, TRACK_W, TRACK_H);
  c.lineJoin = 'round';
  ribbon(c, road, 318, dark);
  ribbon(c, road, 296, cream);
  ribbon(c, road, 297, '#e35147', [65, 65]);
  ribbon(c, road, 245, '#283343');
  for (let d = 260; d < road.length - 250; d += 635) trackArrows(c, road, d, accent, 3.45);
  for (const sign of road.signs) {
    if (!sign.hairpin) continue;
    const p = roadPoint(road, (sign.d + sign.end) / 2);
    dot(c, p.x, p.y, 49, '#ffb73c', '#1e2d3b', 12);
  }
  finishStripe(c, road);
  const flag = roadPoint(road, 0);
  dot(c, flag.x, flag.y, 47, cream, dark, 14);
  dot(c, flag.x, flag.y, 28, '#ffbc34');
  c.restore();
}

function stands(c, random) {
  rect(c, -98, -39, 196, 84, 8, '#0d1e3299');
  rect(c, -102, -44, 196, 82, 7, '#2a3544', '#9daebb', 5);
  for (let row = 0; row < 3; row++) {
    const y = -31 + row * 22;
    line(c, -97, y + 8, 89, y + 8, '#111b2a', 9);
    for (let n = 0; n < 12; n++) {
      const x = n * 15 - 86;
      if (random() < 0.12) continue;
      dot(c, x, y + 3, 7, ['#3985b1', '#ffe399', '#eb6544', '#60c6ac', '#eaa0c4'][Math.floor(random() * 5)]);
      dot(c, x, y, 5, random() > 0.5 ? '#553e39' : '#f6ba83');
      dot(c, x - 1, y - 2, 2, '#ffffff77');
    }
  }
  rect(c, -105, 25, 203, 15, 3, '#7288a1', dark);
  line(c, -97, 28, 94, 28, '#d5e5ec', 3);
}
function gravel(c, road, random) {
  for (const patch of road.bumps) {
    const p = roadPoint(road, patch.d);
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.a);
    rect(c, 0, -119, patch.len, 238, 3, '#85552edb');
    for (let x = 12; x < patch.len; x += 27) {
      line(c, x, -115, x, 115, '#553b2cb0', 10);
      line(c, x + 6, -115, x + 6, 115, '#eeaf65b0', 5);
    }
    for (let i = 0; i < 210; i++) {
      const x = random() * patch.len,
        y = random() * 232 - 116;
      dot(c, x, y, random() * 3 + 1, i % 2 ? '#ffde9f88' : '#4026129e');
    }
    for (const side of [-1, 1]) {
      rect(c, -19, side * 86 - 13, patch.len + 40, 26, 3, '#2d2218ad');
      for (let i = -14; i < patch.len + 20; i += 24)
        line(c, i, side * 86 + 8, i + 10, side * 86 - 8, '#ffca5a', 7);
    }
    c.restore();
  }
}
function raceGround(c, s) {
  const road = circuit(s),
    random = rnd(s.map * 77 + s.layout + 221),
    accent = MAPS[s.map].accent;
  const base = surroundings[s.map];
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'butt';
  c.fillStyle = base;
  c.fillRect(0, 0, TRACK_W, TRACK_H);
  for (let x = -700; x < TRACK_W; x += 129) line(c, x, 0, x + 700, TRACK_H, '#ffffff08', 65);
  for (let y = 66; y < TRACK_H; y += 168) {
    for (let x = 88; x < TRACK_W; x += 214) {
      const px = x + (random() - 0.5) * 40,
        py = y + (random() - 0.5) * 32;
      const distance = Math.min(...road.nodes.map((p) => Math.hypot(p.x - px, p.y - py)));
      if (distance < HALF_ROAD + 104 || random() < 0.18) continue;
      if (random() < 0.22) {
        c.save();
        c.translate(px, py);
        stands(c, random);
        c.restore();
      } else {
        const h = 54 + random() * 23;
        const sign = ['珍奶', '雞排', '串燒', '涼麵', '豆花', '地瓜', '烤玉米', '鹽酥雞'][
          Math.floor(8 * random())
        ];
        const kind = MAPS[s.map].prop;
        prop(c, { kind, sign, x: px, y: py, w: h * 1.88, h }, s.map);
      }
    }
  }
  ribbon(c, road, 361, '#08142648');
  ribbon(c, road, 341, '#132534');
  ribbon(c, road, 332, '#94a5aa');
  ribbon(c, road, 322, '#263446');
  ribbon(c, road, 314, accent, [28, 30]);
  ribbon(c, road, 304, '#101a27');
  ribbon(c, road, 2 * HALF_ROAD + 14, cream);
  ribbon(c, road, 2 * HALF_ROAD + 14, '#e3483f', [37, 37]);
  ribbon(c, road, 2 * HALF_ROAD - 18, '#121e2d');
  ribbon(c, road, 2 * HALF_ROAD - 24, '#f8eedd');
  const surface = grad(c, 0, 0, TRACK_W, TRACK_H, '#384658', '#455163', '#343f50');
  ribbon(c, road, 2 * HALF_ROAD - 31, surface);
  for (const side of [-1, 1]) {
    ribbon(c, road, 24, '#07142618', [], side * 108);
    ribbon(c, road, 4, '#f3edd670', [38, 50], side * 49);
    for (const gap of [-13, 13]) ribbon(c, road, 7, '#0a18221c', [180, 76, 124, 220], side * 62 + gap);
  }
  for (let i = 0; i < 42000; i++) {
    c.fillStyle = i % 2 ? '#00000014' : '#ffffff15';
    c.fillRect(random() * TRACK_W, random() * TRACK_H, random() * 4 + 0.5, random() * 2 + 0.6);
  }
  gravel(c, road, random);
  // Three narrowing marks precede a sharp bend. These always use the same
  // turn records as the warning in the HUD, including mirrored tracks.
  for (const sign of road.signs) {
    if (!sign.hard) continue;
    for (let i = 0; i < 3; i++) {
      const d = sign.d - 124 + i * 37;
      if (d < 130 || onGravel(road, d)) continue;
      const p = roadPoint(road, d);
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.a);
      for (const side of [-1, 1]) line(c, 0, side * 111, 0, side * (59 - i * 8), '#ffc95ab3', 7);
      c.restore();
    }
  }
  for (let d = 160; d < road.length - 260; d += 202) {
    trackArrows(c, road, d, '#fff5cf99', 1.32);
    const p = roadPoint(road, d),
      q = roadPoint(road, d + 112);
    const turn = angle(q.a - p.a);
    if (Math.abs(turn) < 0.22) continue;
    const flag = roadPoint(road, d, -Math.sign(turn) * 176);
    c.save();
    c.translate(flag.x, flag.y);
    c.rotate(flag.a);
    rect(c, -43, -12, 86, 24, 4, '#182337', '#0e1625', 3);
    for (let k = -2; k <= 2; k++) {
      c.translate(k * 15, 0);
      path(c, 'M-6 -9L1 0L-6 9L0 9L7 0L0 -9Z', '#ffcf38');
      c.translate(-k * 15, 0);
    }
    c.restore();
  }
  const start = roadPoint(road, 0);
  c.save();
  c.translate(start.x, start.y);
  c.rotate(start.a);
  for (const side of [-1, 1]) {
    for (const row of [0, 1]) {
      const x = -64 - row * 106,
        y = 56 * side;
      rect(c, x - 45, y - 26, 90, 52, 1, null, '#fff8d5a6', 3);
      line(c, x + 45, y - 26, x + 45, y + 26, '#ffce46', 6);
    }
    c.save();
    c.translate(-86, side * 212);
    stands(c, random);
    c.restore();
    c.save();
    c.translate(133, side * 198);
    if (Math.cos(start.a) < 0) c.rotate(pi);
    rect(c, -96, -25, 192, 50, 6, dark, '#8593a5', 3);
    text(c, 'FINISH', 0, 0, 28, '#ffda58');
    for (const x of [-76, 76]) {
      dot(c, x, 0, 8, '#7fffd9');
      glow(c, x, 0, 24, '#39efc58c');
    }
    c.restore();
  }
  c.restore();
  finishStripe(c, road);
  c.restore();
}

let circuitLayer, circuitKey;
function drawCourse(c, s) {
  const key = s.map * 16 + s.layout;
  if (key !== circuitKey) {
    circuitLayer ??= document.createElement('canvas');
    // Cap the single cached surface on phones even as the courses grow.
    circuitLayer.width = 3024;
    circuitLayer.height = 1674;
    const ctx = circuitLayer.getContext('2d');
    ctx.scale(circuitLayer.width / TRACK_W, circuitLayer.height / TRACK_H);
    raceGround(ctx, s);
    circuitKey = key;
  }
  c.drawImage(circuitLayer, 0, 0, TRACK_W, TRACK_H);
}

function courseRadar(c, s, me, positions) {
  const road = circuit(s);
  c.save();
  c.scale(1 / TRACK_SCALE, 1 / TRACK_SCALE);
  c.lineJoin = 'round';
  ribbon(c, road, 154, '#8296ab');
  const flag = roadPoint(road, 0);
  rect(c, flag.x - 48, flag.y - 144, 96, 288, 2, '#ffe991');
  for (const car of [...s.game.cars].sort((a, b) => Number(a.id === me) - Number(b.id === me))) {
    if (car.locked) continue;
    const p = positions.get(car.id) || car;
    const color = COLORS[s.players.findIndex((o) => o.id === car.id)];
    dot(c, p.x, p.y, car.id === me ? 137 : 103, color, car.id === me ? '#ffffff' : dark, 30);
  }
  c.restore();
}

// Draw race information in viewport pixels, independent of the zoom level.
export function instruments(c, s, me, width, height, phone, mini) {
  const g = s.game,
    driver = g.cars.find((a) => a.id === me);
  if (!driver) return;
  const unit = phone ? 1 : 1.36;
  c.save();
  c.scale(unit, unit);
  const w = width / unit,
    h = height / unit;
  if (!phone) {
    rect(c, w - 148, 10, 137, 79, 9, '#102036da', '#7b94aa', 1.5);
    c.drawImage(mini, w - 144, 14, 129, 71);
  }
  const speed = Math.round(Math.hypot(driver.vx, driver.vy) * 0.39);
  const lapTime = Math.max(0, g.time * 1000 - driver.lapStart);
  const lastLap = driver.lastLap && lapTime < 2300;
  const clock = driver.locked
    ? '完賽 ' + formatTime(driver.finished)
    : lastLap
      ? '單圈 ' + formatTime(driver.lastLap)
      : '圈速 ' + formatTime(lapTime).slice(0, -2);
  rect(c, 8, h - 32, 110, 25, 7, '#0b1b2de8', '#acc2cd77', 1.2);
  text(c, clock, 63, h - 20, 12, lastLap || driver.locked ? '#75fadc' : cream, '', 102);
  rect(c, w - 96, h - 32, 88, 25, 7, '#0b1b2de8', '#acc2cd77', 1.2);
  text(c, speed + ' km/h', w - 52, h - 20, 13, '#ffe283');
  if (g.wait > 0 || g.time < 0.85) {
    const left = Math.ceil(g.wait);
    rect(c, w / 2 - 74, 7, 148, 39, 12, '#0d1929ee', '#aabbd1', 2);
    for (let i = 0; i < 3; i++) {
      const x = w / 2 - 52 + i * 27;
      const color = left === 0 ? '#54f5bc' : i <= 3 - left ? '#ff5c4c' : '#455368';
      dot(c, x, 26, 10, color, dark, 2);
      glow(c, x, 26, 16, color + '95');
    }
    text(c, left || 'GO!', w / 2 + 39, 26, 21, left ? '#ffdd78' : '#5dffd6');
  } else if (driver.wrong || driver.locked || g.cars.some((a) => a.locked)) {
    const msg = driver.locked
      ? '已完賽 · 觀戰中'
      : driver.wrong
        ? '逆向！跟著箭頭轉向'
        : '最後 ' + Math.ceil(g.limit - g.time) + ' 秒';
    rect(c, w / 2 - 77, 7, 154, 28, 9, '#142338ef', driver.wrong ? '#ff8173' : '#ffdd78', 1.5);
    text(c, msg, w / 2, 21, 14, driver.wrong ? '#ff9784' : '#ffdf83');
  } else {
    const road = circuit(s);
    const sign = approaching(road, driver.progress, Math.hypot(driver.vx, driver.vy));
    const rough = driver.gravel || onGravel(road, driver.progress + 170);
    if (rough || sign?.hard) {
      const warning = rough ? '砂石路 · 減速' : sign.label;
      const tint = rough ? '#ffe178' : sign.hairpin ? '#ff9664' : '#ffca56';
      const span = rough ? 122 : sign.hairpin ? 108 : 91;
      c.save();
      c.translate(w / 2, 20);
      rect(c, -span / 2, -13, span, 27, 7, '#151f30f0', tint, 1.6);
      text(c, warning, rough ? 0 : 12, 0, 14, tint);
      if (!rough) {
        c.translate(-span / 2 + 18, 0);
        c.scale(sign.right ? 1 : -1, 1);
        path(
          c,
          sign.hairpin
            ? 'M-9 8V-2A8 8 0 0 1 7 -2V1H10L5 8L0 1H3V-2A4 4 0 0 0 -5 -2V8Z'
            : 'M-8 8V-3Q-8 -6 -5 -6H2V-10L10 -4L2 3V-2H-4V8Z',
          tint
        );
      }
      c.restore();
    }
  }
  c.restore();
}

export function scene(c, s, me, t, chat, positions, following) {
  const racing = s.mode === RACE;
  if (racing) drawCourse(c, s);
  else scenery(c, s);
  const g = s.game;
  const color = (id) => COLORS[s.players.findIndex((p) => p.id === id)];
  if (!racing) for (const b of hazards(s)) prop(c, b, s.map, t);
  if (s.mode === 1) {
    g.checks.forEach((p, i) => {
      dot(c, p.x, p.y, 43, i < g.passed ? '#27bd8b56' : '#f5e47339', i < g.passed ? '#51ebbb' : '#ffda54', 4);
      text(c, i < g.passed ? '通過' : i + 1, p.x, p.y, 26, cream, dark);
    });
  } else if (s.mode === 2) {
    if (!(s.map % 2)) {
      dot(c, g.pad.x, g.pad.y, 53, g.pressed ? '#39c79b' : '#b96022', cream, 4);
      text(c, g.opened ? '已解鎖' : g.pressed ? '壓住！' : '壓機關', g.pad.x, g.pad.y, 20, cream, dark);
    }
    for (const b of g.crates) {
      dot(c, b.x, b.y, b.r, '#18233885');
      car(c, 11, b.x, b.y, 81, 0.14, t);
      text(c, '推開', b.x, b.y, 22, '#ffdb55', dark);
    }
  }
  for (const b of g.targets) {
    const locked = g.cars.some((c) => c.locked && c.id === b.owner);
    const blocked = (s.mode === 2 && !g.opened) || (s.mode === 1 && g.passed < 2);
    target(
      c,
      b,
      t,
      b.owner ? color(b.owner) : '#ffdc55',
      b.owner ? 'P' + (1 + s.players.findIndex((p) => p.id === b.owner)) : 'P',
      blocked || locked
    );
  }
  for (const a of g.cars) {
    if (racing && a.locked) continue;
    const v = CARS[a.car],
      p = positions.get(a.id) || a;
    c.save();
    c.translate(p.x, p.y);
    if (racing && !following) {
      dot(c, 0, 0, a.id === me ? 46 : 39, color(a.id) + 'bb', a.id === me ? '#ffffff' : dark, 6);
    }
    if (v.runner) {
      if (racing && following) dot(c, 0, 0, 31, null, color(a.id), a.id === me ? 3 : 2);
      drawRunner(c, a, p.a, t, p.poseAge);
      if (a.id === me && !a.hold) {
        c.rotate(p.a + pi / 2);
        path(c, 'M-7 -34L0 -43L7 -34Z', '#fff8cf', dark, 1.8);
      }
      c.restore();
      continue;
    }
    c.rotate(p.a + pi / 2);
    if (a.gravel && Math.hypot(a.vx, a.vy) > 144) c.translate(Math.sin(t * 39) * 1.8, 2 * Math.sin(t * 48));
    if (racing) {
      rect(c, -v.w / 2 - 4, -v.len / 2 - 3, v.w + 8, v.len + 6, 13, null, color(a.id), a.id === me ? 4 : 2.5);
      if (Math.hypot(a.vx, a.vy) > 270)
        mirror(c, () => {
          const length = 30 + 14 * Math.sin(25 * t);
          line(c, v.w / 2 + 8, 8, v.w / 2 + 8, 8 + length, '#daf9ff55', 2);
          line(c, v.w / 2 + 12, 24, v.w / 2 + 12, 48 + length, '#daf9ff44', 1.6);
        });
    }
    if (a.slip || a.impact > 0 || (!racing && Math.hypot(a.vx, a.vy) > 230)) {
      mirror(c, () => {
        rect(c, v.w * 0.3, 17, 6, 50, 3, '#07142650');
        for (let i = 0; i < 4; i++)
          dot(
            c,
            v.w * 0.33 + Math.sin(t * 15 + i) * 4,
            26 + (i + ((t * 4) % 1)) * 11,
            6 + i * 2,
            '#dde8e949'
          );
      });
    }
    if (a.power) {
      dot(
        c,
        0,
        0,
        ['shove', 'siren', 'spin'].includes(v.skill) ? ((t * 145) % 130) + 29 : 45,
        '#5ee4fc37',
        '#e3fcffa0',
        3
      );
      if (['turbo', 'dash', 'surge', 'ram', 'heavy'].includes(v.skill) || (racing && v.skill === 'reverse'))
        mirror(c, () => path(c, 'M5 28 L10 56 17 29Z', '#ffb231'));
    }
    if (a.impact > 0.05) {
      for (let j = 0; j < 6; j++) {
        const d = (0.68 - a.impact) * 70;
        dot(c, Math.cos(j) * d, -34 + Math.sin(j) * d, 3, j % 2 ? '#ffc942' : '#fffbd7');
        rect(c, Math.cos(j) * d * 1.28, Math.sin(j) * d * 1.2, 5, 4, 1, '#242c38');
      }
    }
    car(c, a.car, 0, 0, v.len, 0, t, true, Math.hypot(a.vx, a.vy) < 30, a.power);
    if (a.id === me) path(c, 'M-7 ' + (-v.len / 2 - 13) + 'l7 -8 7 8Z', '#fff8cf', dark, 1.8);
    c.restore();
  }
  for (const f of g.clouds)
    for (let j = 0; j < 8; j++)
      dot(
        c,
        f.x + Math.cos(j * 3 + t) * 26,
        f.y + Math.sin(j * 3 + t) * 21,
        26,
        f.kind === 'splash' ? '#32bafa65' : f.kind === 'harvest' ? '#ab723d85' : '#2025337e'
      );
  for (const a of g.cars) {
    if (racing && a.locked) continue;
    const p = positions.get(a.id) || a,
      player = s.players.find((q) => q.id === a.id);
    const talk = chat.get(a.id),
      saying = talk?.until > performance.now();
    let caption = saying
      ? talk.text
      : CARS[a.car].runner && a.hold > 0 && a.id === me
        ? a.locked
          ? '已佔位'
          : '躺平中'
        : a.locked
          ? '已停妥'
          : !player.online
            ? '重連中'
            : following && a.id === me
              ? '你'
              : (a.id === me ? '你 · ' : '') + player.name;
    if (following && !saying && [...caption].length > 5) caption = [...caption].slice(0, 4).join('') + '…';
    const label = clamp([...caption].length * 17 + 22, 50, 181);
    const x = clamp(p.x, label / 2 + 5, (racing ? TRACK_W : W) - label / 2 - 5);
    let y = p.y > 92 ? p.y - 60 : p.y + 60;
    // In a tight pack, move the nameplate away from other vehicles so a
    // neighbouring truck's name never hides the driver's car.
    if (following) {
      const obstructs = (cy) =>
        cy < 16 ||
        cy > (racing ? TRACK_H : H) - 26 ||
        g.cars.some((other) => {
          if (other === a) return false;
          const at = positions.get(other.id) || other;
          if (other.id === me && CARS[other.car].runner) {
            const nameY = at.y > 92 ? at.y - 60 : at.y + 60;
            if (Math.abs(at.x - x) < label / 2 + 42 && Math.abs(nameY - cy) < 39) return true;
          }
          return Math.abs(at.x - x) < label / 2 + 40 && Math.abs(at.y - cy) < 56;
        });
      if (obstructs(y)) {
        const opposite = 2 * p.y - y;
        if (!obstructs(opposite)) y = opposite;
        else if (a.id !== me && !saying) continue;
      }
    }
    rect(c, x - label / 2, y - 14, label, 28, 9, saying ? cream : '#0d182be6', color(a.id), 2.3);
    text(c, caption, x, y, 17, saying ? dark : color(a.id), '', label - 10);
    if (a.hold > 0 && !a.locked) {
      rect(c, x - 38, y + 17, 76, 8, 4, dark);
      rect(c, x - 37, y + 18, (74 * a.hold) / 1.5, 6, 3, '#5ef8bc');
    }
  }
  const driver = g.cars.find((p) => p.id === me && !p.locked);
  if (driver) {
    const close = g.targets.find((b) => (!b.owner || b.owner === me) && inside(driver, b, 2));
    if (close && !fits(driver, close) && !(s.mode === 1 && g.passed < 2)) {
      const fast = Math.hypot(driver.vx, driver.vy) >= 31;
      const note = CARS[driver.car].runner
        ? driver.power
          ? '芭蕾迴旋！'
          : fast
            ? '放開快跑'
            : '往格內靠'
        : fast
          ? '踩煞車'
          : Math.abs(Math.sin(driver.a - close.a)) >= 0.48
            ? '對正車身'
            : '往格內靠';
      text(c, note, driver.x, driver.y < 95 ? driver.y - 41 : driver.y + 42, 19, cream, dark);
    }
  }
}

// Draw announcements in screen space so that a car at the far end of
// the map still sees the start count and results of each heat.
export function announcement(c, s, width, height) {
  const g = s.game;
  if (g.wait > 0 || g.stop) {
    const scale = Math.min(width / 437, height / 180, Math.max(0.78, width / W));
    c.save();
    c.translate(width / 2, height / 2);
    c.scale(scale, scale);
    c.translate(-W / 2, -H / 2);
    const str = g.stop ? g.message : Math.ceil(g.wait);
    rect(c, 370, 226, 380, 137, 24, '#102036e8', '#ffdf81', 3);
    text(c, str, 560, 285, g.stop ? 36 : 65, '#ffdd61', dark, 335);
    text(
      c,
      g.stop
        ? '這格我的！'
        : s.mode === 2
          ? `全員各停 ${STOPS} 格`
          : s.mode === 1
            ? `過 1、2 號點，再停 ${STOPS} 格`
            : s.rule === 2
              ? `大風吹 · 漏停 ${CHANCES} 次出局`
              : s.rule === 0
                ? `停穩 1.5 秒，先搶 ${POINT_GOAL} 分`
                : '停穩 1.5 秒，拿下車位',
      560,
      337,
      21,
      cream,
      '',
      335
    );
    c.restore();
  }
}

export function drawMarker(c, view, goal, focus) {
  const marker = edgeMarker(view, goal, focus);
  if (!marker) return;
  c.save();
  c.translate(marker.x, marker.y);
  c.rotate(marker.bearing);
  path(c, 'M8 -10L21 0L8 10Z', '#ffdb55', dark, 2);
  c.rotate(-marker.bearing);
  dot(c, 0, 0, 13, dark, '#ffdb55', 2);
  text(c, goal.label, 0, 0, 15, '#ffdb55');
  c.restore();
}

export function radar(canvas, s, me, view, goal, positions) {
  const c = canvas.getContext('2d');
  c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  c.fillStyle = '#122235';
  c.fillRect(0, 0, W, H);
  if (s.mode === RACE) return courseRadar(c, s, me, positions);
  c.fillStyle = '#4b6076';
  for (const b of barriers(s)) c.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
  if (view.w < W || view.h < H) {
    c.fillStyle = '#c7e8ff18';
    c.fillRect(view.x, view.y, view.w, view.h);
    c.lineWidth = 14;
    c.strokeStyle = '#a5c5dbb0';
    c.strokeRect(view.x + 7, view.y + 7, view.w - 14, view.h - 14);
  }
  for (const b of s.game.targets) {
    if (b.owner && s.game.cars.some((a) => a.id === b.owner && a.locked)) continue;
    c.fillStyle = '#fada6e83';
    c.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
  }
  if (goal) {
    c.fillStyle = '#ffda4c';
    c.fillRect(goal.x - 57, goal.y - 57, 114, 114);
  }
  for (const car of s.game.cars) {
    const p = positions.get(car.id) || car;
    const color = COLORS[s.players.findIndex((q) => q.id === car.id)];
    dot(c, p.x, p.y, car.id === me ? 47 : 37, color, car.id === me ? '#ffffff' : dark, 14);
  }
}
