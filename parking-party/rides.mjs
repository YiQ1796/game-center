// The garage shows each ride side-on so even the two narrow frames are
// easy to identify. The game camera looks down onto the same equipment.
import { rect, dot, path, line, grad } from './drawing.mjs?v=015';
import { RIDES } from './core.mjs?v=015';
import { runnerProfile } from './runner.mjs?v=015';
const ink = '#101b2b',
  white = '#fff8dc',
  rim = '#bacfd5',
  rubber = '#293347',
  pi = Math.PI;

function tube(c, x1, y1, x2, y2, color, width = 6) {
  line(c, x1, y1, x2, y2, ink, width + 3);
  line(c, x1, y1, x2, y2, color, width);
}
function wheel(c, x, y, r, phase = 0) {
  dot(c, x, y, r, rubber, ink, 2.5);
  dot(c, x, y, r * 0.78, '#23394a', rim, 2.6);
  if (r > 17) {
    for (let i = 0; i < 6; i++) {
      const a = phase + (pi * i) / 6,
        dx = Math.cos(a) * r * 0.75,
        dy = Math.sin(a) * r * 0.75;
      line(c, x - dx, y - dy, x + dx, y + dy, '#a5c6d3', 1.35);
    }
  }
  dot(c, x, y, Math.max(2, r * 0.16), white, ink, 1.4);
}
function produce(c, x, y, size, t) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.rotate(Math.sin(8 * t) * 0.042);
  rect(c, -17, -28, 21, 40, 4, white, ink, 2);
  path(c, 'M-17 -28l6 -9H4v12Z', '#65bafa', ink, 2);
  rect(c, -15, -21, 15, 11, 2, '#3297e3');
  c.save();
  c.translate(23, -18);
  c.rotate(0.38);
  rect(c, -8, -28, 16, 56, 8, '#ed9940', ink, 2.7);
  for (let j = -21; j < 21; j += 10) line(c, -4, j + 3, 3, j, '#ffdc87', 3.7);
  c.restore();
  for (const [cx, cy] of [
    [-39, -23],
    [-32, -39],
    [-22, -23],
  ]) {
    tube(c, -19, 10, cx, cy, '#70b34c', 7);
    line(c, -19, 7, cx + 2, cy + 6, '#c1f879', 2.5);
  }
  for (const [cx, cy, color] of [
    [20, -4, '#83c440'],
    [-5, -4, '#ef4345'],
    [9, 6, '#ffad2e'],
    [-24, 3, '#65c34e'],
  ]) {
    dot(c, cx, cy, 11, color, ink, 2);
    dot(c, cx - 3, cy - 4, 3, '#fff6bdad');
    line(c, cx, cy - 9, cx + 4, cy - 13, '#3e8336', 3);
  }
  c.restore();
}
function bicycle(c, v, t) {
  wheel(c, -55, 25, 30, 2 * t);
  wheel(c, 53, 25, 30, 2 * t);
  const frame = v.color;
  for (const [a, b, x, y] of [
    [-55, 25, -25, -16],
    [-55, 25, -6, 26],
    [-6, 26, -25, -16],
    [-6, 26, 27, -14],
    [-25, -16, 27, -14],
    [53, 25, 26, -22],
  ]) {
    tube(c, a, b, x, y, frame, 6);
  }
  tube(c, -25, -16, -29, -27, rim, 5);
  rect(c, -42, -32, 31, 9, 4, '#994532', ink, 2.5);
  line(c, -39, -30, -16, -30, '#ffba5b', 2);
  tube(c, 29, -16, 20, -43, rim, 5);
  tube(c, 20, -43, 8, -43, '#e4673b', 5);
  dot(c, -6, 26, 10, white, ink, 2);
  c.save();
  c.translate(-6, 26);
  c.rotate(t * 3 - 0.45);
  tube(c, 0, -13, 0, 13, frame, 3);
  for (const y of [-13, 13]) rect(c, -6, y - 3, 12, 6, 2, ink);
  c.restore();
  produce(c, 49, -23, 0.53, t);
  path(c, 'M31 -26L69 -26L63 -5H36Z', '#e09749', ink, 2.5);
  for (let j = 38; j < 66; j += 7) line(c, j, -23, j - 1, -9, '#ffcf7a', 2.5);
  line(c, 31, -26, 69, -26, '#ffda78', 4);
}
function scooter(c, v, t) {
  wheel(c, -60, 37, 15, 2 * t);
  wheel(c, 58, 37, 15, 2 * t);
  tube(c, -59, 32, -44, 37, rim, 6);
  tube(c, 25, 37, 48, 9, v.color, 10);
  tube(c, 58, 36, 32, -47, v.color, 9);
  line(c, 41, 4, 31, -43, white, 3);
  rect(c, -49, 30, 83, 13, 5, v.color, ink, 3);
  rect(c, -42, 30, 63, 5, 2, '#465671');
  for (let k = -35; k <= 15; k += 9) line(c, k, 31, k - 2, 34, '#ffec9c', 2);
  tube(c, 16, -45, 47, -45, rim, 6);
  for (const x of [17, 46]) rect(c, x - 9, -51, 18, 11, 5, '#f85144', ink, 2);
  path(c, 'M-78 32Q-72 11-47 20L-43 28Q-62 19-78 32Z', v.color, ink, 2);
  dot(c, 48, 9, 6, '#ffd346', ink, 2);
  path(c, 'M15 -42L-18 -32L-5 -29L-22 -16L19 -33Z', '#ffcb3e', ink, 2);
}
function shopping(c, v, t) {
  for (const x of [-37, 45]) wheel(c, x, 44, 10, t);
  tube(c, -43, 32, 51, 32, rim, 6);
  tube(c, -34, 32, -61, -33, rim, 7);
  tube(c, -76, -34, -58, -34, v.color, 8);
  produce(c, 8, -2, 1.18, t);
  path(c, 'M-53 -15H68L54 19L-39 23Z', '#9eadba66', ink, 4);
  for (let j = 0; j < 8; j++) line(c, -47 + j * 15, -13, -36 + j * 12, 20, '#b2cbd6', 3);
  for (let j = 0; j < 3; j++) line(c, -48 + j * 4, -4 + j * 11, 62 - j * 4, -5 + j * 11, rim, 3);
  tube(c, -53, -16, 67, -16, v.color, 5);
  rect(c, -14, -6, 33, 22, 4, '#ed5345', '#8e2932', 2);
  path(c, 'M4 -4L-5 6H1L-1 14L10 2H4Z', white);
}
function chair(c, v, t) {
  const purple = grad(c, -45, -40, 29, 18, '#c2abff', v.color, '#7145b4');
  for (const x of [-46, 2, 46]) {
    tube(c, 1, 32, x, 41, rim, 6);
    wheel(c, x, 46, 9, t);
  }
  tube(c, 0, 7, 0, 33, rubber, 13);
  tube(c, 0, 21, 0, 32, rim, 7);
  c.save();
  c.rotate(Math.sin(t * 2.8) * 0.045);
  path(c, 'M-30 9Q-44 -8-52 -42Q-51 -54-29 -53L-21 -5Z', purple, ink, 4);
  rect(c, -55, -55, 29, 12, 5, '#6045ab', ink, 3);
  line(c, -47, -35, -40, -17, '#ebdbff', 4);
  rect(c, -41, -1, 89, 23, 11, purple, ink, 4);
  line(c, -30, 4, 37, 4, '#eedcff', 3);
  tube(c, -2, 4, -8, -15, rubber, 7);
  rect(c, -25, -22, 47, 10, 4, rubber, ink, 3);
  line(c, -20, -19, 15, -19, '#9abac5', 2);
  tube(c, 26, 20, 36, 24, rubber, 3);
  dot(c, 37, 24, 4, '#ffa343', ink, 1.7);
  c.restore();
}
const profiles = { pedal: bicycle, kick: scooter, bargain: shopping, spin: chair, ballet: runnerProfile };
export function rideProfile(c, v, x, y, w, h, t = 0) {
  const scale = Math.min(w / 182, h / 122);
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.fillStyle = '#07111f66';
  c.beginPath();
  c.ellipse(0, 51, 73, 8, 0, 0, pi * 2);
  c.fill();
  profiles[v.skill](c, v, t);
  c.restore();
}

function handlebarRide(c, v, t, power, parked) {
  const bicycle = v.skill === 'pedal';
  const step = parked ? 0 : Math.sin(t * (power ? 25 : 12));
  const helmet = bicycle ? '#ffca31' : '#ff6538';
  for (const y of [26, 153]) {
    rect(c, -10, y - 23, 20, 46, 8, rubber, ink, 3);
    line(c, -3, y - 17, -3, y + 16, '#7589a1', 4);
  }
  if (bicycle) {
    tube(c, 0, 24, 0, 148, v.color, 14);
    rect(c, -15, 118, 30, 24, 10, '#9a4829', ink, 3);
    rect(c, -30, 16, 60, 32, 4, '#eea44b', ink, 4);
    line(c, -24, 24, 24, 24, '#ffe69d', 5);
    dot(c, -13, 29, 10, '#ef5447', ink, 2);
    dot(c, 8, 25, 12, '#93d74f', ink, 2);
  } else {
    rect(c, -15, 35, 30, 123, 9, v.color, ink, 4);
    rect(c, -10, 64, 20, 83, 7, '#385267');
    for (let j = 95; j <= 145; j += 12) line(c, -9, j, 9, j - 8, '#b4cfd9', 4);
    rect(c, -17, 131, 34, 25, 9, v.color, ink, 3);
  }
  for (const side of [-1, 1]) {
    const y = bicycle ? 112 + side * step * 20 : side < 0 ? 115 : 134 + step * 22;
    const x = bicycle ? side * 20 : side < 0 ? -1 : 30;
    tube(c, side * 7, 98, x, y, '#384b73', 14);
    rect(c, x - 9, y - 11, 18, 29, 8, white, ink, 3);
  }
  rect(c, -26, 70, 52, 48, 14, bicycle ? '#13bfb7' : '#fb7854', ink, 4);
  rect(c, -19, 94, 38, 14, 6, '#132c42');
  tube(c, -42, 54, 42, 54, rim, 8);
  for (const side of [-1, 1]) {
    tube(c, 16 * side, 81, 35 * side, 64, v.color, 15);
    rect(c, side * 36 - 10, 45, 20, 19, 8, white, ink, 3);
  }
  c.save();
  c.translate(step * 3, 79);
  dot(c, 0, 0, 26, helmet, ink, 4);
  path(c, 'M-25 -10Q0 -30 25 -10L18 -23Q0 -38 -18 -23Z', '#19354a', ink, 2);
  line(c, -8, -19, -8, 19, '#fff0a9', 7);
  line(c, 7, -19, 7, 19, '#2b4253', 5);
  dot(c, -14, -9, 5, '#ffffffbb');
  c.restore();
}
function loadedCart(c, v, t, power, parked) {
  const wiggle = parked ? 0 : Math.sin(t * (power ? 25 : 13)) * (power ? 6 : 2.5);
  for (const x of [-35, 35]) {
    rect(c, x - 8, 6, 16, 34, 6, rubber, ink, 2);
    rect(c, x - 8, 127, 16, 34, 6, rubber, ink, 2);
  }
  path(c, 'M-40 12H40L47 137H-47Z', rim, ink, 5);
  rect(c, -36, 23, 72, 99, 6, '#395669', ink, 2);
  for (let x = -25; x <= 25; x += 12) line(c, x, 26, x, 121, '#8094a7', 3);
  for (let y = 32; y <= 115; y += 15) line(c, -34, y, 34, y, '#8094a7', 3);
  produce(c, 0, 65 + wiggle, 0.95, t);
  for (const [x, y, color] of [
    [-18, 89, '#84cf53'],
    [19, 91, '#ffcb4c'],
    [1, 105, '#ee5237'],
  ]) {
    dot(c, x, y + wiggle, 16, color, ink, 3);
    dot(c, x - 5, y + wiggle - 5, 5, '#fffeb38c');
  }
  for (const side of [-1, 1]) tube(c, side * 40, 133, side * 32, 159, rim, 8);
  tube(c, -38, 158, 38, 158, v.color, 15);
  rect(c, -15, 151, 30, 9, 4, white);
  line(c, -35, 15, 35, 15, v.color, 9);
}
function swivelSeat(c, v, t, power) {
  // Only the chair above the caster base spins. Travel direction is retained.
  for (let i = 0; i < 5; i++) {
    const a = i * pi * 0.4,
      x = Math.sin(a) * 41,
      y = 92 + Math.cos(a) * 69;
    tube(c, 0, 92, x, y, rim, 7);
    rect(c, x - 6, y - 12, 12, 24, 5, rubber, ink, 2);
  }
  c.save();
  c.translate(0, 90);
  // Compensate for the top-down sprite's aspect ratio when rotating.
  const ratio = (v.w * 180) / (v.len * 100);
  c.scale(1 / ratio, 1);
  if (power) c.rotate(2 * pi * (1 - power / RIDES.spin[3]));
  rect(c, -58, -49, 116, 110, 20, v.color, ink, 7);
  for (const side of [-1, 1]) {
    tube(c, side * 16, -12, side * 20, -58, '#344863', 21);
    rect(c, side * 20 - 13, -73, 26, 29, 9, rubber, ink, 3);
    rect(c, side * 60 - 10, -34, 20, 80, 9, '#3a395b', ink, 5);
  }
  rect(c, -49, -31, 98, 61, 19, '#fef4db', ink, 4);
  path(c, 'M-10 -27L-5 -56L5 -68L12 -50L8 -28Z', '#fa542c', ink, 2);
  dot(c, 0, 1, 37, '#49342a', ink, 5);
  path(c, 'M-33 -4Q-8 -40 24 -25L37 -13L13 -11L21 -3L-3 -8L-22 7Z', '#875632');
  rect(c, -58, 35, 116, 32, 11, '#6c4a9b', ink, 5);
  line(c, -40, 44, 40, 44, '#c8a3ff', 6);
  c.restore();
}
export function rideTop(c, v, t, power, parked) {
  c.save();
  c.fillStyle = '#00061068';
  c.beginPath();
  c.ellipse(4, 98, 39, 78, 0, 0, pi * 2);
  c.fill();
  if (v.skill === 'bargain') loadedCart(c, v, t, power, parked);
  else if (v.skill === 'spin') swivelSeat(c, v, t, power);
  else handlebarRide(c, v, t, power, parked);
  c.restore();
}
