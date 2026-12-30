import test from 'node:test';
import assert from 'node:assert/strict';
import {
  room,
  seat,
  home,
  start,
  step,
  K,
  CARS,
  MAPS,
  SKILLS,
  BAYS,
  CHECKS,
  W,
  H,
  SWITCH,
  drive,
  resetCar,
  fits,
  special,
  barriers,
  inside,
} from './core.mjs';
function fresh(n = 2, mode = 0, map = 0, rule = 0, ai = false) {
  const s = room(seat('self', 'T', 0));
  for (let j = 1; j < n; j++) {
    const p = seat('p' + j, 'T' + j, [0, 9, 5, 3][j], ai);
    p.ready = true;
    s.players.push(p);
  }
  Object.assign(s, { mode, map, rule });
  assert.equal(start(s), true);
  s.game.wait = 0;
  return s;
}
function run(s, n, keys = {}) {
  for (let i = 0; i < n; i++) step(s, keys);
}
function park(c, b) {
  Object.assign(c, { x: b.x, y: b.y, a: b.a || 0, vx: 0, vy: 0 });
}
test('Start rejects single, fifth, offline, unready and AI in human-only modes', () => {
  const s = room(seat('self', 'T', 0));
  assert.equal(start(s), false);
  const p = seat('guest', 'G', 4);
  s.players.push(p);
  assert.equal(start(s), false);
  p.ready = true;
  p.online = false;
  assert.equal(start(s), false);
  p.online = true;
  p.bot = true;
  s.mode = 1;
  assert.equal(start(s), false);
  s.mode = 2;
  assert.equal(start(s), false);
  s.mode = 0;
  for (let i = 0; i < 3; i++) s.players.push(seat('b' + i, 'bot', 1, true));
  assert.equal(start(s), false);
});
test('16 classes fit all seven bays in either direction; speed, angle and overhang reject parking', () => {
  assert.equal(CARS.length, 16);
  assert.equal(new Set(CARS.map((c) => c.skill)).size, 16);
  assert.equal(MAPS.length, 8);
  for (const v of CARS)
    for (const b of BAYS) {
      const c = { car: v.id };
      park(c, b);
      assert.ok(fits(c, b));
      c.a += Math.PI;
      assert.ok(fits(c, b));
      c.vy = 45;
      assert.ok(!fits(c, b));
      c.vy = 0;
      c.a += Math.PI / 2;
      assert.ok(!fits(c, b));
      park(c, b);
      c.y += b.h / 2 - 1;
      assert.ok(!fits(c, b));
    }
});
test('Hand brake, reverse, steering, all 16 skills and cooldowns', () => {
  for (const v of CARS) {
    const s = fresh(),
      c = s.game.cars[0];
    c.car = v.id;
    run(s, 20, { self: K.GO });
    assert.ok(c.x > 110);
    run(s, 32, { self: K.BRAKE });
    assert.ok(c.vx < 1);
    run(s, 12, { self: K.BACK | K.R });
    assert.ok(c.vx < 0 && c.a < 0);
    special(s, 'self');
    assert.equal(c.cool, SKILLS[v.skill][2]);
    step(s);
    special(s, 'self');
    assert.ok(c.cool < SKILLS[v.skill][2]);
    resetCar(s, 'self');
    assert.equal(c.reset, 4);
  }
});
test('Score at 1.5s, first to three, rematch retains cumulative figures', () => {
  const s = fresh(),
    g = s.game,
    c = g.cars[0];
  park(c, g.targets[0]);
  run(s, 80);
  assert.equal(c.score, 0);
  c.vx = 69;
  step(s);
  assert.equal(c.hold, 0);
  c.hit = 3;
  c.fee = 123;
  for (let k = 1; k <= 3; k++) {
    park(c, g.targets[0]);
    run(s, 164);
    assert.equal(c.score, k);
  }
  assert.equal(s.phase, 'end');
  assert.equal(s.players[0].wins, 1);
  home(s);
  s.players[1].ready = true;
  s.map = 7;
  s.players[0].car = 14;
  assert.ok(start(s));
  assert.equal(s.players[0].hits, 3);
  assert.equal(s.players[0].bill, 123);
  assert.equal(s.game.cars[0].score, 0);
});
test('Timed contest finishes after 120 simulated seconds including ties', () => {
  const s = fresh(2, 0, 1, 1);
  s.game.cars.forEach((p) => (p.score = 2));
  run(s, 7199);
  assert.equal(s.phase, 'race');
  run(s, 78);
  assert.equal(s.phase, 'end');
  assert.equal(s.game.winners.length, 2);
});
test('Crowded contests complete on every map; elimination cannot leave a bay occupied in another match', () => {
  for (const n of [2, 3, 4])
    for (const rule of [2, 0])
      for (let map = 0; map < 8; map++) {
        const s = fresh(n, 0, map, rule, true);
        run(s, 60 * 110);
        assert.equal(s.phase, 'end', 'map ' + map + ' players ' + n + ' rule ' + rule);
        assert.equal(s.game.winners.length, 1);
        assert.equal(s.game.results.length, n);
        assert.ok(BAYS.every((b) => !b.owner));
      }
});
test('Technical challenge uses ordered checkpoints, one active car, identical track and a bounded timeout', () => {
  const s = fresh(2, 1),
    g = s.game;
  park(g.cars[0], g.targets[0]);
  run(s, 100);
  assert.equal(g.passed, 0);
  for (const b of CHECKS) {
    park(g.cars[0], b);
    step(s);
  }
  park(g.cars[0], g.targets[0]);
  run(s, 165);
  assert.equal(g.turn, 1);
  assert.equal(g.cars.length, 1);
  assert.equal(g.cars[0].id, 'p1');
  run(s, 4300);
  assert.equal(s.phase, 'end');
  assert.equal(g.winners[0], 'self');
  assert.equal(g.results[1].score, 0);
});
test('All four players must park in their own bay after the gate or rescue, on all 8 maps', () => {
  for (let map = 0; map < 8; map++) {
    const s = fresh(4, 2, map),
      g = s.game;
    if (map % 2) {
      const c = g.cars[0];
      Object.assign(c, { x: 460, y: 310, vx: 170 });
      run(s, 90, { self: K.GO });
      assert.ok(g.crates[0].x > 669);
    } else {
      park(g.cars[0], SWITCH);
      step(s);
      assert.equal(g.pressed, true);
      assert.equal(g.opened, false);
      g.cars[1].x = 680;
      step(s);
    }
    assert.equal(g.opened, true);
    for (const [i, b] of g.targets.entries()) {
      park(g.cars[i], b);
      assert.ok(!barriers(s).some((a) => inside(b, a, 32)));
    }
    g.cars[3].x -= 140;
    run(s, 110);
    assert.equal(s.phase, 'race');
    park(g.cars[3], g.targets[3]);
    run(s, 175);
    assert.equal(s.phase, 'end');
    assert.equal(g.winners.length, 4);
  }
});
test('Collision displaces both cars and charges cosmetic bills only', () => {
  const s = fresh();
  const [a, b] = s.game.cars;
  Object.assign(a, { x: 465, y: 310, vx: 200 });
  Object.assign(b, { x: 531, y: 310 });
  step(s);
  assert.ok(b.vx > 0 && b.x > 531);
  assert.equal(a.hit, 1);
  assert.ok(a.fee > b.fee);
  for (let i = 0; i < 600; i++) step(s, { self: K.GO, p1: K.BACK });
  for (const c of [a, b]) assert.ok(c.x > 0 && c.x < W && c.y > 0 && c.y < H);
});
