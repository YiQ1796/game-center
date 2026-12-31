import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from './session.mjs';
import {
  RACE,
  SECTORS,
  LAP_CHOICES,
  FINISH_WINDOW,
  HALF_ROAD,
  TRACK_W,
  TRACK_H,
  CIRCUITS,
  circuit,
  roadPoint,
  project,
  registerProgress,
  approaching,
  onGravel,
  standings,
  positionOf,
  formatTime,
} from './circuit.mjs';
import { directionAt, camera, waypoint, edgeMarker } from './mobile.mjs';
import {
  room,
  seat,
  home,
  start,
  step,
  K,
  steeringMask,
  steeringAmount,
  drive,
  STEP,
  KEY_MASK,
  CARS,
  MAPS,
  SKILLS,
  RACE_SKILLS,
  skillFor,
  BAYS,
  POINT_GOAL,
  CHANCES,
  STOPS,
  TURN_SECONDS,
  HEAT_SECONDS,
  W,
  H,
  resetCar,
  fits,
  special,
  barriers,
  inside,
} from './core.mjs';
function fresh(n = 2, mode = 0, map = 0, rule = 0, ai = false, seed = 21) {
  // Use a repeatable unmirrored course for coordinate-specific driving tests.
  const s = room(seat('self', 'T', 0), '123456', seed);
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
test('21 choices fit all nine bays; runners can arrive sideways but cannot overhang', () => {
  assert.equal(CARS.length, 21);
  assert.equal(new Set(CARS.map((c) => c.skill)).size, 21);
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
      assert.equal(fits(c, b), v.runner);
      park(c, b);
      c.y += b.h / 2 - 1;
      assert.ok(!fits(c, b));
    }
});
test('Hand brake, reverse, steering, all 21 skills and cooldowns', () => {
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
test('Score at 1.5s, play five distinct bays, retain totals and manually change the map', () => {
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
  const seen = new Set();
  assert.equal(POINT_GOAL, 5);
  for (let k = 1; k <= POINT_GOAL; k++) {
    assert.equal(s.phase, 'race');
    seen.add(g.lastBays[0]);
    park(c, g.targets[0]);
    run(s, 164);
    assert.equal(c.score, k);
  }
  assert.equal(seen.size, POINT_GOAL);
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
        const s = fresh(n, 0, map, rule, true, 339 * n + 57 * map + rule * 18);
        run(s, 60 * (rule === 2 ? 340 : 120));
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
  const initialBay = g.targets[0];
  for (const b of g.checks) {
    park(g.cars[0], b);
    step(s);
  }
  for (let j = 0; j < STOPS; j++) {
    assert.equal(g.turn, 0);
    assert.equal(g.stops, j);
    park(g.cars[0], g.targets[0]);
    run(s, 165);
  }
  assert.equal(g.turn, 1);
  assert.deepEqual(g.targets[0], initialBay);
  assert.equal(g.stops, 0);
  assert.equal(g.cars.length, 1);
  assert.equal(g.cars[0].id, 'p1');
  run(s, 60 * (TURN_SECONDS + 5));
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
      park(g.cars[0], g.pad);
      step(s);
      assert.equal(g.pressed, true);
      assert.equal(g.opened, false);
      g.cars[1].x = 680;
      step(s);
    }
    assert.equal(g.opened, true);
    for (let wave = 0; wave < STOPS; wave++) {
      assert.equal(g.stops, wave);
      for (const [i, b] of g.targets.entries()) {
        assert.equal(g.cars[i].id, b.owner);
        park(g.cars[i], b);
        assert.ok(!barriers(s).some((a) => inside(b, a, 32)));
      }
      g.cars[3].x += wave % 2 ? 100 : -140;
      run(s, 110);
      assert.equal(s.phase, 'race');
      assert.equal(g.stops, wave);
      park(g.cars[3], g.targets[3]);
      run(s, 175);
    }
    assert.equal(s.phase, 'end');
    assert.ok(g.results.every((r) => r.score === 3));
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
test('Two-player elimination takes at least five heats, rotates bays and counts each impact once', () => {
  const s = fresh(2, 0, 4, 2),
    g = s.game;
  assert.equal(CHANCES, 5);
  let previous;
  for (let i = 0; i < CHANCES; i++) {
    assert.equal(s.phase, 'race');
    assert.equal(g.lap, i);
    assert.equal(g.lives.p1, CHANCES - i);
    assert.notEqual(g.lastBays[0], previous);
    previous = g.lastBays[0];
    assert.equal(g.out.length, 0);
    const distances = g.cars.map((c) => Math.hypot(c.x - g.targets[0].x, c.y - g.targets[0].y));
    assert.equal(distances[0], distances[1]);
    while (g.wait) step(s);
    g.cars[0].fee = 120;
    g.cars[0].hit = 1;
    park(g.cars[0], g.targets[0]);
    run(s, 164);
    assert.equal(g.results[0].score, i + 1);
    assert.equal(s.players[0].bill, (i + 1) * 120);
    assert.equal(s.players[0].hits, i + 1);
  }
  assert.equal(s.phase, 'end');
  assert.deepEqual(g.winners, ['self']);
  assert.deepEqual(g.out, ['p1']);
  assert.equal(g.results[0].fee, CHANCES * 120);
  assert.equal(s.players[0].wins, 1);
});
test('Idle players cannot deadlock elimination or earn an empty win', () => {
  const s = fresh(4, 0, 2, 2);
  run(s, 60 * (HEAT_SECONDS + 4) * CHANCES);
  assert.equal(s.phase, 'end');
  assert.deepEqual(s.game.winners, []);
  assert.ok(s.players.every((p) => p.wins === 0));
});
test('A host rematch goes straight to countdown; settings keep the same room, scores and cars', () => {
  const s = fresh(2, 0, 3, 1);
  const changes = [],
    messages = [];
  const host = Object.assign(Object.create(Session.prototype), {
    id: s.host,
    s,
    local: false,
    inputs: { self: 7, p1: 4 },
    pressed: 7,
    change() {
      changes.push(s.phase);
    },
    ui: {
      notify(text) {
        messages.push(text);
      },
    },
  });
  const g = s.game;
  g.cars[0].score = 4;
  g.cars[0].fee = 175;
  g.cars[1].hit = 3;
  g.time = g.limit;
  run(s, 80);
  const before = structuredClone(s);
  assert.equal(s.phase, 'end');
  host.act('p1', 'again');
  host.act('p1', 'changeMode');
  assert.deepEqual(s, before);
  s.players[1].online = false;
  host.command('again');
  assert.equal(s.phase, 'end');
  assert.equal(messages.length, 1);
  s.players[1].online = true;
  host.command('again');
  host.command('again');
  host.command('changeMode');
  assert.deepEqual(changes, ['race']);
  assert.equal(s.game.wait, 3);
  assert.equal(s.round, 2);
  assert.equal(s.code, before.code);
  assert.equal(s.rule, before.rule);
  assert.equal(s.mode, before.mode);
  assert.notEqual(s.layout, before.layout);
  assert.notEqual(s.map, before.map);
  assert.deepEqual(s.players, before.players);
  assert.deepEqual(s.game.results, []);
  assert.deepEqual(host.inputs, {});
  assert.equal(host.pressed, 0);
  s.game.wait = 0;
  s.game.time = s.game.limit;
  run(s, 80);
  host.command('changeMode');
  assert.equal(s.phase, 'lobby');
  assert.equal(s.game, null);
  assert.equal(s.code, before.code);
  assert.equal(s.host, before.host);
  assert.deepEqual(
    s.players,
    before.players.map((p) => ({ ...p, ready: false }))
  );
  host.command('mode', 1);
  host.act('p1', 'ready', true);
  host.command('start');
  assert.equal(s.mode, 1);
  assert.equal(s.round, 3);
  assert.equal(s.game.cars.length, 1);
  assert.equal(s.players[0].wins, 1);
  assert.equal(s.players[1].hits, 3);
  assert.equal(s.players[0].bill, 175);
});
test('Random rotation covers all eight maps before repeating and persists after a reload', () => {
  for (const seed of [1, 4646, 73212, 4294967295]) {
    let s = room(seat('self', 'T', 0), '512643', seed);
    s.rule = 1;
    s.players.push(seat('bot0', 'Bot', 9, true));
    let prevMap, prevLayout, prevOpening;
    for (let cycle = 0; cycle < 3; cycle++) {
      const visited = new Set();
      for (let i = 0; i < MAPS.length; i++) {
        assert.ok(start(s));
        assert.equal(start(s), false);
        assert.notEqual(s.map, prevMap);
        assert.notEqual(s.layout & 3, prevLayout);
        assert.notEqual(s.lastOpening[0], prevOpening);
        visited.add(s.map);
        prevMap = s.map;
        prevLayout = s.layout & 3;
        prevOpening = s.lastOpening[0];
        s.game.time = 120;
        s.game.wait = 0;
        run(s, 80);
        assert.equal(s.phase, 'end');
        s = JSON.parse(JSON.stringify(s));
      }
      assert.equal(visited.size, 8);
    }
  }
});
test('All 128 map layouts keep every target clear and every spawn free of obstacles', () => {
  for (let map = 0; map < 8; map++)
    for (let layout = 0; layout < 16; layout++)
      for (let mode = 0; mode < 3; mode++) {
        const s = room(seat('self', 'T', 15), '', layout + map * 16);
        for (let j = 1; j < 4; j++) s.players.push({ ...seat('p' + j, 'T' + j, 15), ready: true });
        Object.assign(s, { map, layout, mode, rule: 2 });
        assert.ok(start(s));
        const walls = barriers(s);
        for (const c of s.game.cars)
          assert.ok(!walls.some((b) => inside(c, b, 41)), JSON.stringify({ map, layout, mode, c }));
        for (const z of mode === 0 ? BAYS : s.game.targets) {
          assert.ok(
            !walls.some(
              (b) => Math.abs(b.x - z.x) < (b.w + z.w) / 2 && Math.abs(b.y - z.y) < (b.h + z.h) / 2
            ),
            JSON.stringify({ map, layout, mode, z })
          );
        }
      }
});
test('An elimination timeout tie can only award drivers in the final heat', () => {
  const s = fresh(3, 0, 2, 2);
  const g = s.game;
  g.out = ['p2'];
  g.results = [{ id: 'p2', hit: 0, fee: 0, wall: 0, score: 9 }];
  g.cars = g.cars.slice(0, 2);
  g.cars[0].score = 3;
  g.cars[1].score = 1;
  g.lives = { p2: 0, p1: 1, self: 1 };
  g.time = g.limit;
  run(s, 80);
  assert.equal(s.phase, 'end');
  assert.deepEqual(g.winners, ['self']);
});
test('Digital left and right pads switch at the midpoint and release beyond the thumb area', () => {
  const area = { left: 30, right: 208, top: 555, bottom: 635 };
  assert.equal(directionAt(area, 41, 620), K.L);
  assert.equal(directionAt(area, 118, 588), K.L);
  assert.equal(directionAt(area, 120, 590), K.R);
  assert.equal(directionAt(area, 211, 641), K.R);
  assert.equal(directionAt(area, 235, 584), 0);
  assert.equal(directionAt(area, 84, 483), 0);
  assert.equal(steeringAmount(K.L | K.GO), -1);
  assert.equal(steeringAmount(K.R | K.BRAKE), 1);
  assert.equal(steeringAmount(K.L | K.R | K.GO), 0);
});
test('Analog steering coexists with pedals, legacy keyboards, and reversed steering in reverse', () => {
  assert.equal(steeringMask(0), 0);
  assert.equal(steeringAmount(K.L | K.GO), -1);
  assert.equal(steeringAmount(K.R), 1);
  assert.equal(steeringAmount(K.L | K.R), 0);
  for (let i = -31; i <= 31; i++) {
    const input = steeringMask(i / 31) | K.BACK | K.BRAKE;
    assert.equal(steeringAmount(input), i / 31);
    assert.equal(input & KEY_MASK, K.BACK | K.BRAKE | (i > 0 ? K.R : i < 0 ? K.L : 0));
  }
  const car = fresh().game.cars[0];
  const turn = (throttle, mask) => {
    const c = { ...car, a: 0, vx: throttle, vy: 0 };
    drive(c, mask, STEP);
    return c.a;
  };
  const half = turn(120, steeringMask(0.5));
  assert.ok(half > 0 && half < turn(120, K.R));
  assert.ok(Math.abs(half + turn(-120, steeringMask(0.5))) < 1e-9);
});
test('A remote turn keeps its magnitude and releasing cancels queued movement', async () => {
  const s = fresh();
  const conn = { id: 'p1' };
  const host = Object.assign(Object.create(Session.prototype), {
    id: s.host,
    s,
    links: new Map([[conn.id, conn]]),
    inputs: {},
    arrivals: {},
    epoch: 'epoch',
  });
  const guest = Object.assign(Object.create(Session.prototype), {
    id: conn.id,
    s,
    remoteEpoch: host.epoch,
    wire: { send: (packet) => host.fromPlayer(packet, conn) },
  });
  guest.keys(K.GO | steeringMask(-0.3));
  assert.equal(host.inputs.p1, K.GO | steeringMask(-0.3));
  guest.keys(K.GO | steeringMask(-0.61));
  guest.keys(K.GO);
  assert.equal(host.inputs.p1, K.GO);
  guest.keys(0);
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(host.inputs.p1, 0);
});
test('A phone view fills the frame without distortion and still allows a full-field view', () => {
  for (const [w, h] of [
    [381, 391],
    [381, 596],
    [441, 285],
    [544, 298],
    [328, 231],
    [756, 784],
  ]) {
    for (const x of [43, 560, W - 43])
      for (const y of [43, 310, H - 43]) {
        const view = camera(w, h, { x, y });
        assert.ok(
          view.x >= -1e-6 && view.y >= -1e-6 && view.x + view.w <= W + 1e-6 && view.y + view.h <= H + 1e-6
        );
        assert.ok(Math.abs(view.w / view.h - w / h) < 1e-6);
        assert.ok(
          view.x <= x - 42 && view.y <= y - 42 && view.x + view.w >= x + 42 && view.y + view.h >= y + 42
        );
        assert.ok(view.scale >= 0.67);
      }
    const full = camera(w, h, null);
    assert.ok(full.w >= W - 1e-6 && full.h >= H - 1e-6);
  }
});
test('Navigation only points to available targets and follows the current stage in all modes', () => {
  const s = fresh(4, 0, 3, 2),
    g = s.game;
  const c = g.cars[0];
  g.targets = [
    { x: 110, y: 310, owner: 'p1' },
    { x: 610, y: 310 },
    { x: 900, y: 200 },
  ];
  const focus = { x: 110, y: 310 };
  const view = camera(381, 391, focus);
  const goal = waypoint(s, { ...c, ...focus });
  assert.equal(goal.x, 610);
  assert.equal(edgeMarker(view, focus, focus), null);
  const marker = edgeMarker(view, goal, focus);
  assert.ok(Math.abs(marker.x - 358) < 0.01 && Math.abs(marker.bearing) < 1e-5);
  assert.equal(waypoint(s, null), null);
  const solo = fresh(2, 1),
    a = solo.game.cars[0];
  for (const [i, label] of ['1', '2', 'P'].entries()) {
    solo.game.passed = i;
    assert.equal(waypoint(solo, a).label, label);
  }
  const rescue = fresh(2, 2, 1);
  assert.equal(waypoint(rescue, rescue.game.cars[1]).label, '推');
  const team = fresh(2, 2, 0),
    driver = team.game.cars[1];
  assert.equal(waypoint(team, driver).label, '壓');
  team.game.pressed = true;
  assert.equal(waypoint(team, driver).label, '門');
  team.game.opened = true;
  assert.equal(waypoint(team, driver).owner, driver.id);
});

test('All race layouts close at the line, with safe margins and continuous road projection', () => {
  assert.equal(CIRCUITS.length, 8);
  for (const map of MAPS.keys()) {
    for (let layout = 0; layout < 16; layout++) {
      const road = circuit({ map, layout });
      assert.ok(road.length > 4000);
      assert.deepEqual(roadPoint(road, 0), roadPoint(road, road.length));
      for (const node of road.nodes) {
        assert.ok(Math.min(node.x, TRACK_W - node.x, node.y, TRACK_H - node.y) > HALF_ROAD);
        const car = roadPoint(road, node.d + 0.5);
        const p = project(road, { ...car, progress: node.d - 4 });
        assert.ok(Math.abs(p.d - node.d - 0.5) < 0.001);
      }
    }
  }
});
test('Race progress needs every sector, rejects rocking over the line and clears wrong-way on recovery', () => {
  const s = fresh(2, RACE),
    g = s.game,
    c = g.cars[0],
    r = circuit(s);
  function advanceTo(d) {
    const position = roadPoint(r, d);
    const dir = Math.sign(d - c.progress);
    Object.assign(c, position, {
      vx: 200 * dir * Math.cos(position.a),
      vy: 200 * dir * Math.sin(position.a),
    });
    g.time += STEP;
    registerProgress(g, c, r, project(r, c), STEP);
  }
  for (let i = 0; i < 3; i++) {
    advanceTo(7);
    assert.equal(c.wrong, false);
    advanceTo(-9);
    assert.equal(c.wrong, true);
    assert.equal(c.sector, 0);
  }
  for (let i = 1; i <= SECTORS * 2; i++) {
    const gate = (i * r.length) / SECTORS;
    for (let d = c.progress + 6; d < gate; d += 6) advanceTo(d);
    advanceTo(gate + 1);
    advanceTo(gate - 5);
    advanceTo(gate + 4);
    assert.equal(c.sector, i);
    assert.equal(c.score, Math.floor(i / SECTORS));
    const before = c.progress;
    c.reset = 0;
    resetCar(s, c.id);
    assert.equal(c.progress, before);
    assert.equal(c.sector, i);
    assert.ok(Math.abs(project(r, c).offset) < HALF_ROAD);
  }
  assert.ok(c.bestLap > 0 && c.bestLap <= c.lastLap);
  assert.equal(c.locked, false);
});
function nearFinish(s, distances) {
  const g = s.game,
    road = circuit(s);
  g.time = 42;
  for (const [i, gap] of distances.entries()) {
    const progress = road.length * g.laps - gap;
    const at = roadPoint(road, progress, i ? 56 : -56);
    Object.assign(g.cars[i], at, {
      progress,
      vx: 240 * Math.cos(at.a),
      vy: 240 * Math.sin(at.a),
      score: g.laps - 1,
      sector: SECTORS * g.laps - 1,
      lapStart: 26000,
    });
  }
}
test('Crossings in a single tick are timed independently, including an exact tie', () => {
  for (const tie of [true, false]) {
    const s = fresh(2, RACE),
      g = s.game;
    nearFinish(s, [tie ? 1 : 3, 1]);
    step(s);
    assert.equal(s.phase, 'end');
    const order = standings(g);
    assert.deepEqual(g.winners, tie ? ['self', 'p1'] : ['p1']);
    assert.equal(positionOf(order, g.cars[0]), tie ? 1 : 2);
    assert.equal(positionOf(order, g.cars[1]), 1);
    assert.ok(order[0].finished > 42000 && order[0].finished < 42017);
    assert.equal(order[0].lastLap, order[0].finished - 26000);
    assert.equal(s.players[0].wins, Number(tie));
    assert.equal(s.players[1].wins, 1);
    assert.equal(formatTime(68009), '1:08.009');
  }
});
test('Checkered flag starts a grace period. Idle rooms expire without a fabricated winner', () => {
  const s = fresh(2, RACE),
    g = s.game;
  nearFinish(s, [2]);
  step(s);
  const c = g.cars[0];
  assert.equal(s.phase, 'race');
  assert.equal(g.limit, c.finished / 1000 + FINISH_WINDOW);
  const snapshot = structuredClone(c);
  special(s, c.id);
  resetCar(s, c.id);
  run(s, FINISH_WINDOW * 60 - 1, { self: K.GO });
  assert.equal(s.phase, 'race');
  assert.deepEqual(c, snapshot);
  run(s, 2);
  assert.equal(s.phase, 'end');
  assert.deepEqual(g.winners, [c.id]);
  assert.equal(g.cars[1].finished, null);
  const idle = fresh(2, RACE);
  idle.game.time = idle.game.limit;
  step(idle);
  assert.equal(idle.phase, 'end');
  assert.deepEqual(idle.game.winners, []);
});
test('All 21 choices have distinct race abilities, countdown and cooldown locks; parking skills stay intact', () => {
  assert.equal(new Set(CARS.map((v) => skillFor(RACE, v.id)[0])).size, 21);
  for (const vehicle of CARS) {
    const s = fresh(2, RACE),
      g = s.game,
      c = g.cars[0];
    c.car = s.players[0].car = vehicle.id;
    g.wait = 1;
    special(s, c.id);
    assert.equal(c.cool, 0);
    g.wait = 0;
    special(s, c.id);
    assert.equal(c.cool, RACE_SKILLS[vehicle.skill][2]);
    assert.ok(c.power > 0);
    const snapshot = structuredClone(g);
    special(s, c.id);
    assert.deepEqual(g, snapshot);
    if (['dash', 'surge', 'ram', 'reverse'].includes(vehicle.skill)) assert.ok(c.vx * Math.cos(c.a) > 400);
    if (['smoke', 'splash', 'harvest'].includes(vehicle.skill))
      assert.equal(g.clouds.length, vehicle.skill === 'harvest' ? 2 : 1);
    run(s, Math.ceil(c.cool * 60) + 2, { self: K.GO });
    assert.equal(c.cool, 0);
    assert.ok(Number.isFinite(c.x + c.y + c.a + c.progress));
    assert.equal(skillFor(0, vehicle.id), SKILLS[vehicle.skill]);
  }
});
test('Host controls lap count, bot practice, rematch, random circuit and same-room mode switch', () => {
  const s = fresh(2);
  home(s);
  const host = Object.assign(Object.create(Session.prototype), { id: s.host, s, local: false, change() {} });
  host.act('p1', 'mode', RACE);
  assert.equal(s.mode, 0);
  host.act(s.host, 'mode', RACE);
  host.addBot();
  assert.equal(s.players.length, 3);
  assert.equal(s.laps, 3);
  for (const n of LAP_CHOICES) {
    host.act(s.host, 'laps', n);
    host.act(s.host, 'laps', 4);
    host.act('p1', 'laps', n === 2 ? 5 : 2);
    assert.equal(s.laps, n);
    host.act('p1', 'ready', true);
    host.act(s.host, 'start');
    assert.equal(s.game.laps, n);
    const previous = s.map;
    s.game.wait = 0;
    s.game.time = s.game.limit;
    step(s);
    host.act(s.host, 'again');
    assert.equal(s.game.laps, n);
    assert.notEqual(s.map, previous);
    host.act(s.host, 'stop');
    assert.equal(s.phase, 'lobby');
    assert.equal(s.code, '123456');
  }
  host.act(s.host, 'mode', 0);
  assert.equal(s.players.length, 3);
  host.act(s.host, 'mode', 1);
  assert.equal(s.players.length, 2);
});
test('Four AI drivers can finish a full race on each circuit using normal analog steering', () => {
  for (const map of MAPS.keys()) {
    const s = fresh(4, RACE, map, 0, true, 391 + map);
    s.players[0].bot = true;
    for (let i = 0; i < 360 * 60 && s.phase === 'race'; i++) step(s);
    assert.equal(s.phase, 'end');
    assert.ok(s.game.cars.every((c) => c.score === 3 && c.sector === 3 * SECTORS && c.finished > 0));
    assert.equal(s.game.results[0].id, s.game.winners[0]);
  }
});
test('Holding the accelerator into the guardrail cannot steer or complete laps', () => {
  for (const map of MAPS.keys()) {
    const s = fresh(2, RACE, map);
    run(s, 60 * 38, { self: K.GO });
    const c = s.game.cars[0];
    assert.equal(c.score, 0);
    assert.ok(c.wall > 0);
    const before = c.a;
    run(s, 18, { self: K.R | K.GO });
    assert.ok(Math.abs(c.a - before) > 0.25);
  }
});
test('The leader gets a complete finish window even if they cross at the room time cap', () => {
  const s = fresh(2, RACE);
  const g = s.game;
  nearFinish(s, [1]);
  g.time = g.limit - STEP;
  const cap = g.limit;
  step(s);
  assert.equal(s.phase, 'race');
  assert.ok(g.limit > cap + FINISH_WINDOW - STEP);
  assert.equal(g.limit, g.cars[0].finished / 1000 + FINISH_WINDOW);
});

test('Mirrored courses swap left and right warnings. Every hairpin has clearance for a heavy truck', () => {
  for (let map = 0; map < 8; map++) {
    for (let variant = 0; variant < 16; variant += 4) {
      const road = circuit({ map, layout: variant });
      const mirrored = circuit({ map, layout: variant + 1 });
      assert.ok(road.turns.length >= 10);
      assert.ok(road.turns.every((turn) => turn.radius > HALF_ROAD + 44));
      assert.ok(road.turns.some((t) => t.sweep < 0) && road.turns.some((t) => t.sweep > 0));
      if ([2, 5, 6, 7].includes(map)) assert.ok(road.signs.filter((b) => b.hairpin).length >= 3);
      for (const [i, sign] of road.signs.entries()) {
        assert.equal(sign.right, !mirrored.signs[i].right);
        assert.equal(approaching(road, sign.d - 20, 300), sign);
      }
      // Non-adjacent stretches must not touch, even at a tight return bend.
      for (let i = 0; i < road.nodes.length; i += 4) {
        const p = road.nodes[i];
        for (let j = i + 4; j < road.nodes.length; j += 4) {
          const q = road.nodes[j],
            arc = q.d - p.d;
          if (Math.min(arc, road.length - arc) < 590) continue;
          assert.ok(Math.hypot(q.x - p.x, q.y - p.y) > 2 * (HALF_ROAD + 40));
        }
      }
    }
  }
});
test('Gravel is tied to the actual rally strips. At speed it loosens grip, unless a grip skill is active', () => {
  const s = fresh(2, RACE, 5),
    road = circuit(s);
  assert.ok(road.bumps.length >= 2);
  assert.equal(circuit({ map: 0, layout: 0 }).bumps.length, 0);
  const progress = road.bumps[0].d + 15;
  assert.ok(onGravel(road, progress + road.length));
  assert.ok(!onGravel(road, progress - 20));
  const at = roadPoint(road, progress);
  const c = s.game.cars[0];
  Object.assign(c, at, { progress, car: 7, vx: Math.cos(at.a) * 331, vy: Math.sin(at.a) * 331 });
  step(s, { self: K.GO });
  assert.ok(c.gravel && c.slip > 0);
  const slower = Math.hypot(c.vx, c.vy);
  Object.assign(c, at, { progress, slip: 0, vx: Math.cos(at.a) * 331, vy: Math.sin(at.a) * 331 });
  special(s, c.id);
  step(s, { self: K.GO });
  assert.ok(c.gravel && c.slip === 0 && Math.hypot(c.vx, c.vy) > slower);
});
test('Scooter shifts a lane to the requested side in small steps and does not jump past the rail', () => {
  for (const sign of [-1, 1]) {
    const s = fresh(2, RACE),
      r = circuit(s),
      c = s.game.cars[0];
    Object.assign(c, roadPoint(r, 0), { car: 17, progress: 0 });
    special(s, c.id, steeringMask(sign * 0.45));
    let prev = 0;
    for (let k = 0; k < 25; k++) {
      step(s);
      const offset = sign * project(r, c).offset;
      assert.ok(offset >= prev - 0.001 && offset - prev < 5);
      prev = offset;
    }
    assert.ok(Math.abs(prev - 68) < 0.01);
    Object.assign(c, roadPoint(r, 0, sign * 115), { cool: 0 });
    special(s, c.id, steeringMask(sign));
    run(s, 26);
    assert.ok(Math.abs(project(r, c).offset) <= HALF_ROAD - CARS[c.car].w / 2 + 0.01);
  }
});
test('Pedals fire three strokes and braking cancels the rest. Shopping cart boosts. Chair spares teammates', () => {
  const s = fresh(2),
    c = s.game.cars[0];
  Object.assign(c, { car: 16, a: 0, vx: 0, vy: 0 });
  special(s, c.id);
  let peaks = 1;
  for (let j = 0; j < 75; j++) {
    const speed = c.vx;
    drive(c, 0, STEP);
    if (c.vx > speed + 5) peaks++;
  }
  assert.equal(peaks, 3);
  c.cool = 0;
  special(s, c.id);
  drive(c, K.BRAKE, STEP);
  assert.equal(c.power, 0);
  c.cool = 0;
  c.car = 18;
  c.vx = 0;
  special(s, c.id);
  assert.ok(c.vx > 285 && c.power > 1);
  for (const mode of [0, 2, RACE]) {
    const q = fresh(2, mode),
      [chair, other] = q.game.cars;
    Object.assign(chair, { car: 19, x: 100, y: 100, a: 0 });
    Object.assign(other, { x: 180, y: 100, vx: 0, vy: 0 });
    special(q, chair.id);
    assert.equal(other.vx > 0, mode !== 2);
    assert.ok(chair.vx > 0 && chair.power > 0);
  }
});
test('All four novelty rides can finish the mountain switchbacks and the rooftop together', () => {
  for (const map of [6, 7]) {
    const s = fresh(4, RACE, map, 0, true, 9);
    for (const [i, p] of s.players.entries()) {
      p.bot = true;
      p.car = s.game.cars[i].car = 16 + i;
    }
    run(s, 60 * 260);
    assert.equal(s.phase, 'end');
    assert.ok(s.game.cars.every((c) => c.finished && c.score === s.game.laps));
  }
});

function withRunner(s) {
  const c = s.game.cars[0];
  c.car = s.players[0].car = CARS.find((v) => v.runner).id;
  return c;
}

test('A runner stops sideways, lies along the bay, gets up on input and scores after a fresh hold', () => {
  const s = fresh(2, 0, 2);
  const g = s.game,
    runner = withRunner(s);
  const b = BAYS[0];
  g.targets = [{ ...b }];
  park(runner, b);
  runner.a = Math.PI / 2;
  run(s, 65);
  assert.equal(runner.restAngle, b.a);
  assert.ok(runner.hold > 1);
  step(s, { self: K.GO });
  assert.equal(runner.hold, 0);
  assert.ok(runner.vy > 0);
  run(s, 89, { self: K.BRAKE });
  assert.equal(runner.score, 0);
  step(s);
  assert.equal(runner.score, 1);
  assert.ok(g.message.includes('躺贏'));
  run(s, 70);
  assert.equal(runner.hold, 0);
  assert.ok(!g.stop);
  assert.equal(runner.a, Math.PI / 2);
});

test('A truck can dislodge a resting runner before the bay is awarded', () => {
  const s = fresh(2, 0, 2),
    g = s.game,
    runner = withRunner(s);
  g.targets = [{ ...BAYS[0] }];
  park(runner, BAYS[0]);
  run(s, 76);
  const truck = g.cars[1];
  Object.assign(truck, { x: 485, y: 310, a: 0, vx: 180, vy: 0 });
  run(s, 20, { p1: K.GO });
  assert.equal(runner.score, 0);
  assert.equal(runner.hold, 0);
  assert.ok(runner.x > 600);
  assert.ok(truck.hit > 0);
});

test('Pirouette clears parking, pushes close or incoming opponents once and respects the cooldown', () => {
  const s = fresh(4, 0, 2),
    g = s.game,
    runner = withRunner(s);
  const [, left, right, late] = g.cars;
  g.targets = [{ ...BAYS[0] }];
  park(runner, BAYS[0]);
  run(s, 52);
  assert.ok(runner.hold > 0);
  park(left, { x: 478, y: 310 });
  park(right, { x: 641, y: 310 });
  park(late, { x: 560, y: 462 });
  special(s, runner.id);
  assert.equal(runner.hold, 0);
  assert.equal(runner.vx, 0);
  assert.ok(left.vx < -200 && right.vx > 200 && late.vy === 0);
  assert.equal(runner.hit, 2);
  run(s, 14, { self: K.GO | K.R });
  assert.equal(runner.x, 560);
  assert.equal(runner.a, 0);
  assert.equal(runner.hold, 0);
  park(late, { x: 560, y: 409 });
  step(s);
  assert.ok(late.vy > 200);
  assert.equal(runner.hit, 3);
  const restored = JSON.parse(JSON.stringify(s));
  const copy = restored.game.cars[0];
  special(restored, copy.id);
  run(restored, 28);
  assert.equal(copy.hit, 3);
  assert.equal(copy.hold, 0);
  assert.ok(copy.power > 0);
  run(restored, 8);
  assert.ok(copy.hold > 0 && !copy.power && copy.cool > 0);
  resetCar(restored, copy.id);
  assert.equal(copy.hold, 0);
});

test('Ballet respects locked bays, defensive shields, obstacles and the countdown', () => {
  const s = fresh(4),
    g = s.game,
    runner = withRunner(s);
  const [, shielded, locked, behind] = g.cars;
  const pillar = barriers(s).find((b) => b.kind === 'pillar');
  park(runner, { x: pillar.x - 55, y: pillar.y });
  park(behind, { x: pillar.x + 55, y: pillar.y });
  park(locked, { x: runner.x, y: runner.y + 78 });
  park(shielded, { x: runner.x, y: runner.y - 78 });
  shielded.car = 2;
  shielded.power = 2;
  locked.locked = true;
  g.wait = 1;
  special(s, runner.id);
  assert.equal(runner.cool, 0);
  g.wait = 0;
  special(s, runner.id);
  assert.equal(runner.hit, 0);
  assert.ok([locked, shielded, behind].every((a) => !a.vx && !a.vy));
});

test('The runner must pass checkpoints, open the co-op gate and lie only in the assigned bay', () => {
  const challenge = fresh(2, 1),
    solo = withRunner(challenge),
    goal = challenge.game.targets[0];
  park(solo, goal);
  run(challenge, 100);
  assert.equal(solo.hold, 0);
  for (const check of challenge.game.checks) {
    park(solo, check);
    step(challenge);
  }
  park(solo, goal);
  solo.a = goal.a + Math.PI / 2;
  run(challenge, 165);
  assert.equal(challenge.game.stops, 1);
  assert.equal(solo.hold, 0);
  const team = fresh(2, 2, 1),
    g = team.game,
    runner = withRunner(team);
  park(runner, g.targets[0]);
  run(team, 31);
  assert.equal(runner.hold, 0);
  park(runner, { x: 478, y: 310 });
  const friend = g.cars[1];
  park(friend, { x: 398, y: 310 });
  special(team, runner.id);
  assert.ok(g.crates[0].vx > 200 && !friend.vx && !friend.vy && !runner.hit);
  run(team, 60);
  g.opened = true;
  park(runner, g.targets[1]);
  run(team, 100);
  assert.equal(runner.hold, 0);
  park(runner, g.targets[0]);
  run(team, 93);
  assert.equal(runner.locked, true);
  special(team, runner.id);
  assert.equal(runner.power, 0);
  assert.ok(runner.hold >= 1.5);
});
test('Race pirouette keeps momentum without awarding a parking hold or affecting finishers', () => {
  const s = fresh(3, RACE),
    g = s.game,
    runner = withRunner(s);
  const [, rival, finished] = g.cars;
  runner.vx = 200;
  rival.x = runner.x + 89;
  rival.y = runner.y;
  finished.x = runner.x - 80;
  finished.y = runner.y;
  finished.locked = true;
  special(s, runner.id);
  assert.ok(rival.vx > 0 && runner.vx === 200 && finished.vx === 0);
  assert.equal(runner.hold, 0);
  assert.equal(runner.hit, 1);
});
