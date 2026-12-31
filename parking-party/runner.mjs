// Runner animation is driven by the same host timers as scoring and knockback.
import { BALLET_RADIUS, RIDES, clamp } from './core.mjs?v=015';
import { rect, dot, path, line, grad } from './drawing.mjs?v=015';

const ink = '#16182b',
  skin = '#ffc386',
  white = '#fffbee',
  red = '#ff5337',
  teal = '#14cfb2',
  pink = '#ff68b6',
  gold = '#ffdc55',
  tau = Math.PI * 2;

function limb(c, x, y, u, v, color, size) {
  line(c, x, y, u, v, ink, size + 2.5);
  line(c, x, y, u, v, color, size);
}
function head(c, asleep) {
  for (const d of [-1, 1]) dot(c, d * 24, 6, 6, skin, ink, 2.7);
  dot(c, 0, -2, 28, ink, ink, 2);
  rect(c, -24, -13, 48, 38, 17, grad(c, 0, 0, 0, 24, '#ffd9a6', skin, '#ef955c'), ink, 2.5);
  path(
    c,
    'M-25 -5 Q-29 -30 -9 -29 L-11 -34 Q0 -34 6 -30 L13 -34 L13 -29 Q30 -26 26 -5 L22 4 L18 -9 L2 -5 L6 -12 L-14 -7 L-17 -12 L-21 4Z',
    '#473044',
    ink,
    2.2
  );
  path(c, 'M-19 -21 Q-11 -29 2 -26 L-4 -23 L5 -23 Q-2 -17 -19 -18Z', '#845769');
  path(c, 'M-26 -17 Q-3 -21 26 -15 L25 -7 Q-1 -13 -26 -8Z', gold, ink, 2.3);
  line(c, -21, -14, -10, -15, white, 2.4);
  for (const d of [-1, 1]) {
    c.save();
    c.scale(d, 1);
    line(c, 14, 12, 19, 12, '#f47d65', 4.2);
    if (asleep) path(c, 'M5 5 Q10 11 16 5', null, ink, 3.5);
    else {
      rect(c, 9, 0, 6.6, 10, 3, ink);
      dot(c, 11, 2.6, 1.5, white);
      line(c, 6, 0, 16, -3, ink, 2.9);
    }
    c.restore();
  }
  if (asleep) path(c, 'M-5 14 Q0 20 5 14', null, ink, 2.7);
  else {
    path(c, 'M-6 12 Q0 14 7 10 Q9 22 0 20 Q-5 20 -6 12Z', '#922d39', ink, 2.1);
    line(c, -1, 17, 4, 16, '#ff94a2', 2.5);
  }
}
function shoe(c, x, y, angle) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  path(c, 'M-8 -5 Q-4 -7 0 -5 L9 -2 Q14 0 12 6 H-9 Z', teal, ink, 2.5);
  line(c, -7, 4, 10, 4, white, 3);
  line(c, 0, -4, -2, 0, white, 2.5);
  c.restore();
}
function jersey(c) {
  rect(c, -14, -17, 28, 34, 9, red, ink, 3);
  line(c, -10, -10, -10, 9, '#ff9a51', 3);
  rect(c, -7, -7, 17, 17, 3, white);
  path(c, 'M-3 6V-4H2Q9 -4 6 2Q5 4 0 3V6ZM0 -1V1H3V-1Z', ink);
}
// A side-on running cycle in the car picker. The planted foot and the
// opposite arm move together. The yellow scarf follows the head bounce.
export function runnerProfile(c, v, t) {
  const stride = Math.cos(t * 10),
    bounce = 3 * (1 - Math.abs(stride));
  c.save();
  c.translate(0, bounce);
  for (let i = 0; i < 3; i++) {
    const x = -70 + 6 * Math.sin(t * 10 + i);
    line(c, x, 5 + 11 * i, x + 19 + (i % 2) * 9, 5 + 11 * i, i === 1 ? white : teal, 3.4);
  }
  const leg = (side) => {
    const step = side * stride;
    const x = -8 + step * 22,
      y = 33 + 5 * (1 - Math.abs(stride));
    const footX = x - 10 + 8 * step,
      footY = 40 + 6 * step;
    limb(c, -9 + side * 5, 21, x, y, '#273950', 12);
    limb(c, x, y, footX, footY, skin, 8);
    shoe(c, footX, footY, step > 0 ? -0.2 : 0.64);
  };
  leg(1);
  leg(-1);
  const arm = (side) => {
    const x = -2 + side * 17 - side * stride * 9,
      y = 10 + side * stride * 4;
    limb(c, 0, -4, x, y, red, 10);
    const handX = x + side * 9,
      handY = y - 11 + side * stride * 5;
    limb(c, x, y, handX, handY, skin, 8);
    dot(c, handX, handY, 6.2, skin, ink, 2);
  };
  arm(1);
  c.save();
  c.translate(-4, 7);
  c.rotate(0.27);
  jersey(c);
  c.restore();
  arm(-1);
  c.save();
  c.translate(12, -23);
  c.rotate(0.1);
  c.rotate(0.11 * Math.sin(t * 10));
  path(c, 'M-21 -16 Q-47 -16 -68 1 L-54 0 L-56 8 Q-37 -9 -21 -7Z', gold, ink, 2.4);
  path(c, 'M-22 -12 Q-42 -21 -62 -12 L-51 -10 L-54 -5 L-26 -7Z', '#ffb032', ink, 2.4);
  head(c, false);
  c.restore();
  path(c, 'M48 -26 Q62 -36 60 -25 Q60 -20 48 -26Z', '#6bdeff', ink, 2);
  line(c, 46, -36, 52, -42, gold, 3.2);
  c.restore();
}
function shadow(c, x, y, rx, ry) {
  c.fillStyle = '#070d215e';
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, tau);
  c.fill();
}
function overheadHead(c, bob, wave) {
  c.save();
  c.translate(bob, -5);
  path(c, 'M-11 -7 Q-21 -1 -15 18 L-10 10 L-5 14 L-8 -8Z', gold, ink, 1.5);
  c.save();
  c.rotate(wave * 0.2);
  path(c, 'M-8 -5 L-23 6 L-17 6 L-18 10 L-7 1Z', '#ffb72b', ink, 1.4);
  c.restore();
  dot(c, 0, 0, 13.1, '#503046', ink, 2.1);
  path(c, 'M-11 -2 Q-7 -14 7 -8 L2 -5 L8 -5 Q5 -2 -1 -2 L-7 2Z', '#865264');
  path(c, 'M-14 -6 Q-1 -17 14 -6 L12 -11 Q-1 -22 -12 -11Z', gold, ink, 1.4);
  line(c, -6, -12, 2, -13, white, 1.8);
  c.restore();
}
function running(c, t, speed) {
  const strength = clamp(speed / 86, 0, 1);
  const stride = Math.sin(t * 15) * strength;
  shadow(c, 1, 5, 21, 18);
  for (const d of [-1, 1]) {
    const step = d * stride,
      x = d * (7 + Math.abs(step) * 2),
      y = 18 + 10 * step;
    if (strength > 0.45) {
      const age = (t * 4 + (d + 1) / 4) % 1;
      c.save();
      c.globalAlpha = (1 - age) * 0.52 * strength;
      rect(c, d * 9 - 2, 30 + age * 23, 4, 9, 2, white);
      dot(c, d * 9, 43 + age * 23, 2, white);
      c.restore();
    }
    limb(c, d * 5, 7, x, y, '#183950', 8);
    c.save();
    c.translate(x, y);
    c.rotate(-1.57 + step * 0.21);
    c.scale(0.68, 0.71);
    shoe(c, 0, 0, 0);
    c.restore();
    const handY = -3 - step * 16,
      elbow = handY + 7;
    limb(c, d * 10, 0, d * 17, elbow, red, 7);
    limb(c, d * 17, elbow, d * 19, handY, skin, 5.5);
    dot(c, d * 19, handY, 4.2, skin, ink, 1.5);
  }
  rect(c, -12, -5, 24, 21, 6, red, ink, 1.8);
  line(c, -8, 12, 8, 12, white, 2.5);
  c.translate(0, -5);
  overheadHead(c, stride * 1.7, stride);
}
// Settle onto the long axis of the actual target, not the approach heading.
function lyingDown(c, a, t, age) {
  const drop = 1 - Math.pow(1 - clamp((a.hold + age) / 0.24, 0, 1), 3);
  const breath = Math.sin(t * 3.8) * 0.55;
  c.save();
  if (!a.restAngle) c.rotate(-Math.PI / 2);
  c.scale(1, 0.69 + 0.31 * drop);
  shadow(c, 1, 2, 15, 30);
  for (const d of [-1, 1]) {
    const x = d * (7 + drop * 4);
    limb(c, 4 * d, 9, x, 25, skin, 6.5);
    limb(c, 4 * d, 10, x * 0.8, 16, '#1f384b', 8.5);
    c.save();
    c.translate(x, 27);
    c.scale(d * 0.54, 0.59);
    shoe(c, 0, 0, -0.14);
    c.restore();
    const hand = d * (12 + drop * 8);
    limb(c, 5 * d, 0, hand, 4 - 8 * drop, skin, 6.2);
    dot(c, hand, 4 - 8 * drop, 3.8, skin, ink, 1.4);
  }
  c.save();
  c.translate(0, 5);
  c.scale(0.62, 0.6);
  jersey(c);
  c.restore();
  c.save();
  c.translate(0, -15 + breath);
  c.scale(0.5, 0.49);
  head(c, true);
  c.restore();
  c.restore();
  // The snores stay upright on horizontal bays.
  for (let j = 0; j < 2; j++) {
    const age = (t * 0.78 + j / 2) % 1,
      scale = 0.72 + 0.5 * age;
    c.save();
    c.translate((a.restAngle ? 14 : -35) + age * 13, -19 - age * 16);
    c.scale(scale, scale);
    c.globalAlpha = drop * Math.min(1, (1 - age) * 5);
    const z = 'M0 0H7L0 7H7';
    path(c, z, null, ink, 4.5);
    path(c, z, null, white, 2.4);
    c.restore();
  }
}
function pirouette(c, progress) {
  const twist = progress * progress * (3 - 2 * progress) * tau;
  shadow(c, 0, 3, 21, 21);
  c.save();
  c.rotate(twist);
  const open = Math.sin(Math.PI * progress);
  // Sweeping ribbons and sparks mark the actual reach, outside the tutu.
  c.save();
  c.globalAlpha = Math.min(1, open * 4);
  for (let i = 0; i < 3; i++) {
    c.rotate(tau / 3);
    for (const [r, width, color] of [
      [BALLET_RADIUS, 2.2, '#ffd6f4'],
      [66, 4, pink],
      [46, 2.4, white],
    ]) {
      c.beginPath();
      c.arc(0, 0, r, 0.25, 1.7);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }
    c.save();
    c.translate(0, 65 + 20 * open);
    c.rotate(-twist);
    path(c, 'M0 -8L2 -2L7 0L2 2L0 9L-2 2L-7 0L-2 -2Z', gold, white, 1.3);
    c.restore();
  }
  c.restore();
  limb(c, 0, 0, 1, 16, '#243957', 7);
  limb(c, 3, 2, 17 + 10 * open, 18, skin, 6);
  c.save();
  c.translate(17 + 10 * open, 18);
  c.scale(0.65, 0.62);
  shoe(c, 0, 0, 0.5);
  c.restore();
  for (let i = 0; i < 12; i++) {
    c.rotate(tau / 12);
    path(c, 'M0 5L-7 19Q0 28 7 19L0 5Z', i % 2 ? pink : '#ffbada', '#fff0fb', 1.3);
  }
  dot(c, 0, 0, 13, red, ink, 1.5);
  for (const d of [-1, 1]) {
    const x = (24 + 9 * open) * d;
    limb(c, d * 6, 0, x, -6, skin, 6);
    limb(c, d * 7, 0, d * 15, -2, red, 8);
    dot(c, x, -6, 3.9, skin, ink, 1.5);
  }
  overheadHead(c, 0, open);
  c.restore();
}
export function drawRunner(c, a, heading, t, age = 0) {
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (a.hold > 0 || (a.locked && a.progress == null)) lyingDown(c, a, t, age);
  else {
    c.rotate(heading + Math.PI / 2);
    if (a.power > 0) pirouette(c, clamp(1 - (a.power - age) / RIDES.ballet[3], 0, 1));
    else running(c, t, Math.hypot(a.vx, a.vy));
  }
  c.restore();
}
