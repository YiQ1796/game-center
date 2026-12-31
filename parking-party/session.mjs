import { RACE, LAP_CHOICES } from './circuit.mjs?v=015';
import { nonce, seatId, Wire } from './wire.mjs';
import {
  ROOM_VERSION,
  allowsBots,
  MODES,
  RULES,
  KEY_MASK,
  INPUT_MASK,
  seat,
  room,
  home,
  start,
  step,
  special,
  resetCar,
  CARS,
  MAPS,
} from './core.mjs?v=015';

const slot = 'parking-party:v1:resume';
const clean = (v, n = 10) =>
  [
    ...String(v ?? '')
      .replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, '')
      .trim(),
  ]
    .slice(0, n)
    .join('');
const validCar = (v) => Number.isInteger(v) && !!CARS[v];
const code = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
const now = () => performance.now();
const profiles = ['小錐手', '阿福', '豆花', '阿吉'];
export class Session {
  constructor(ui) {
    this.ui = ui;
    this.clear();
    setInterval(() => this.pump(), 50);
    window.addEventListener('pagehide', () => {
      this.persist();
      this.wire?.close();
    });
    window.addEventListener('pageshow', (e) => {
      if (e.persisted && this.s && !this.local) this.connect();
    });
  }
  get owns() {
    return this.s?.host === this.id;
  }
  get me() {
    return this.s?.players.find((p) => p.id === this.id);
  }
  clear() {
    clearTimeout(this.pendingInput);
    this.inputSentAt = -Infinity;
    this.wire?.close();
    this.wire = null;
    this.s = null;
    this.id = null;
    this.key = null;
    this.code = '';
    this.joining = false;
    this.local = false;
    this.arrivals = {};
    this.inputs = {};
    this.speech = {};
    this.pressed = 0;
    this.routes = new Set();
    this.seq = 0;
    this.lastRx = -1;
    this.since = now();
    this.lastBeat = 0;
    this.links = new Map();
    this.retryAt = 0;
    this.imageAt = 0;
    this.epoch = nonce();
  }
  async create(name, car, practice = false) {
    this.clear();
    this.local = practice;
    this.key = nonce();
    this.id = await seatId(this.key);
    this.code = practice ? '' : code();
    this.s = room(seat(this.id, clean(name) || '車手', car), this.code);
    if (practice) this.addBot();
    else this.connect();
    this.change();
  }
  async join(name, car, invite) {
    this.clear();
    this.key = nonce();
    this.id = await seatId(this.key);
    this.code = invite;
    this.name = clean(name) || '車手';
    this.car = car;
    this.joining = true;
    this.ui.status('正在尋找房主…');
    this.connect();
  }
  async restore(invite) {
    try {
      const data = JSON.parse(sessionStorage.getItem(slot));
      if (
        !data ||
        (data.build !== ROOM_VERSION &&
          data.build !== 'PP-0.1.4' &&
          !(['PP-0.1.1', 'PP-0.1.3'].includes(data.build) && data.s.mode < RACE)) ||
        Date.now() - data.at > 240000 ||
        (invite && invite !== data.s.code)
      )
        return false;
      if (performance.getEntriesByType('navigation')[0]?.type !== 'reload') return false;
      this.key = data.key;
      this.id = await seatId(data.key);
      this.s = data.s;
      this.s.laps ??= 3;
      this.code = this.s.code;
      this.local = !this.code;
      if (!this.me) throw Error();
      if (this.owns) {
        this.markMissing();
      }
      this.change();
      if (!this.local) this.connect();
      return true;
    } catch {
      this.clear();
      return false;
    }
  }
  persist() {
    if (!this.s || !this.me) return;
    try {
      sessionStorage.setItem(
        slot,
        JSON.stringify({ build: ROOM_VERSION, key: this.key, s: this.s, at: Date.now() })
      );
    } catch {}
  }
  connect() {
    this.wire?.close();
    this.links.clear();
    this.routes.clear();
    this.retryAt = 0;
    this.lastRx = -1;
    this.connectedAt = now();
    this.epoch = nonce();
    this.seq = 0;
    this.remoteEpoch = null;
    const host = this.owns;
    this.ui.status(host ? '正在開通連線…' : '連接房主中…');
    this.wire = new Wire(this.code, host, {
      ready: (kind) => {
        this.routes.add(kind);
        this.ui.status('已開房 · ' + [...this.routes].join(' / '));
      },
      conflict: () => {
        this.ui.status('直連房號忙碌，改走中繼');
      },
      open: (kind) => {
        this.ui.status('已連上' + kind + '，確認座位中');
        this.wire.send({
          type: 'hello',
          build: ROOM_VERSION,
          key: this.key,
          name: this.me?.name || this.name,
          car: this.me?.car ?? this.car,
        });
      },
      packet: (msg, c) => (host ? this.fromPlayer(msg, c) : this.fromHost(msg, c)),
      dropped: (c) => {
        if (host && c.id && this.links.get(c.id) === c) {
          this.links.delete(c.id);
          this.inputs[c.id] = 0;
          const p = this.s?.players.find((p) => p.id === c.id);
          if (p) {
            p.online = false;
            this.arrivals[c.id] = now();
            this.change();
          }
        } else if (!host) this.retry();
      },
    });
  }
  retry() {
    if (this.retryAt) return;
    this.ui.status('連線中斷，正在重連…');
    this.retryAt = now() + 1150;
  }
  async admit(msg, conn) {
    if (conn.pending || conn.id || !/^[a-f0-9]{32}$/.test(msg.key)) return;
    conn.pending = true;
    const id = await seatId(msg.key),
      s = this.s;
    if (!this.owns || !this.wire?.links.has(conn) || !conn.open) return;
    const reject = (reason) => {
      this.wire.send({ type: 'reject', reason }, conn);
      setTimeout(() => conn.close(), 700);
    };
    if (msg.build !== ROOM_VERSION) return reject('版本不同，請重新整理');
    if (id === s.host) return reject('目前已是房主');
    let p = s.players.find((p) => p.id === id);
    if (!p) {
      if (s.phase !== 'lobby') return reject('這局已開始，請等房主回到房間');
      if (s.players.length >= 4) return reject('房間已滿，請房主先移除電腦車手');
      const name = clean(msg.name) || '新車手';
      p = seat(id, name, validCar(msg.car) ? msg.car : 0);
      s.players.push(p);
    }
    p.online = true;
    conn.id = id;
    this.arrivals[id] = now();
    const old = this.links.get(id);
    this.links.set(id, conn);
    if (old && old !== conn) old.close();
    this.wire.send({ type: 'welcome', epoch: this.epoch, room: s }, conn);
    this.change();
  }
  fromPlayer(m, c) {
    if (!this.owns) return;
    if (m.type === 'hello') {
      void this.admit(m, c);
      return;
    }
    if (!c.id || this.links.get(c.id) !== c || m.epoch !== this.epoch) return;
    if (m.type === 'bye') {
      this.remove(c.id);
      return;
    }
    if (m.type === 'keys' && Number.isInteger(m.mask)) {
      this.inputs[c.id] = m.mask & INPUT_MASK;
      this.arrivals[c.id] = now();
    }
    if (m.type === 'action') this.act(c.id, m.kind, m.value);
  }
  fromHost(m, c) {
    if (this.owns || c !== this.wire.pipe) return;
    if (m.type === 'reject') {
      this.fallBack(clean(m.reason, 50));
      return;
    }
    if (m.type === 'transfer' && this.s && m.epoch === this.remoteEpoch) {
      this.takeover(this.s.host);
      return;
    }
    if (m.type === 'talk' && this.s && m.epoch === this.remoteEpoch) {
      this.ui.speak(m.id, clean(m.value, 22));
      return;
    }
    if (!['state', 'welcome'].includes(m.type)) return;
    if (
      m.type === 'state' &&
      (this.remoteEpoch !== m.epoch || !Number.isInteger(m.seq) || m.seq <= this.lastRx)
    )
      return;
    const s = m.room;
    if (
      !s ||
      s.code !== this.code ||
      !Array.isArray(s.players) ||
      s.players.length > 4 ||
      !s.players.some((p) => p.id === this.id) ||
      !s.players.every(
        (p) =>
          p &&
          validCar(p.car) &&
          typeof p.name === 'string' &&
          p.name.length <= 20 &&
          /^(?:[a-f0-9]{20}|bot[0-3])$/.test(p.id) &&
          [p.wins, p.hits, p.bill].every(Number.isFinite)
      ) ||
      !Number.isInteger(s.mode) ||
      !MODES[s.mode] ||
      (s.mode === RACE && !LAP_CHOICES.includes(s.laps)) ||
      !Number.isInteger(s.map) ||
      !MAPS[s.map] ||
      !Number.isInteger(s.layout) ||
      s.layout < 0 ||
      s.layout > 15 ||
      !Array.isArray(s.played) ||
      !Array.isArray(s.lastOpening) ||
      !['lobby', 'race', 'end'].includes(s.phase)
    )
      return;
    if (m.type === 'welcome') {
      this.remoteEpoch = m.epoch;
      this.ui.status('已連線 · ' + (c.kind || '直連'));
      this.joining = false;
    }
    if (s.phase !== 'lobby') {
      const g = s.game;
      if (
        !g ||
        ![g.cars, g.targets, g.clouds, g.crates, g.results, g.out, g.checks].every(Array.isArray) ||
        !g.pad ||
        !g.lives ||
        g.checks.length !== 2 ||
        g.cars.length > 4 ||
        (s.mode === RACE &&
          (g.laps !== s.laps ||
            g.cars.length !== s.players.length ||
            !g.cars.every(
              (c, i) =>
                c.id === s.players[i].id &&
                [c.progress, c.score, c.sector, c.bestLap, c.lapStart].every(Number.isFinite) &&
                (c.finished === null || Number.isFinite(c.finished))
            ))) ||
        !g.cars.every(
          (c) =>
            s.players.some((p) => p.id === c.id && c.car === p.car) && [c.x, c.y, c.a].every(Number.isFinite)
        )
      )
        return;
      if (
        s.phase === 'end' &&
        (!Array.isArray(g.winners) ||
          !s.players.every((p) =>
            g.results.some((r) => r.id === p.id && [r.hit, r.score, r.fee].every(Number.isFinite))
          ))
      )
        return;
    }
    this.s = s;
    this.lastRx = m.seq ?? -1;
    this.since = now();
    this.retryAt = 0;
    this.ui.render();
  }
  markMissing() {
    for (const p of this.s.players)
      if (!p.bot && p.id !== this.id) {
        p.online = false;
        this.arrivals[p.id] = now();
      }
  }
  takeOverCandidate() {
    return this.s?.players.find((p) => !p.bot && p.online && p.id !== this.s.host);
  }
  takeover(old) {
    const next = this.takeOverCandidate();
    if (!next) {
      this.fallBack('房主已離開');
      return;
    }
    this.s.host = next.id;
    this.s.players = this.s.players.filter((p) => p.id !== old);
    home(this.s);
    if (this.owns) this.markMissing();
    this.since = now();
    this.ui.notify(next.name + ' 接手房間，回到準備區');
    this.connect();
    this.change();
  }
  fallBack(why) {
    this.clear();
    try {
      sessionStorage.removeItem(slot);
    } catch {}
    this.ui.exit();
    if (why) this.ui.notify(why);
  }
  leave() {
    if (this.wire) {
      if (this.owns) this.wire.broadcast({ type: 'transfer', epoch: this.epoch });
      else this.wire.send({ type: 'bye', epoch: this.remoteEpoch });
    }
    const wire = this.wire;
    this.wire = null;
    if (wire) {
      wire.h = { ready() {}, dropped() {}, packet() {}, open() {} };
      setTimeout(() => wire.close(), 240);
    }
    this.fallBack();
  }
  remove(id) {
    if (!this.owns || id === this.id) return;
    const c = this.links.get(id);
    this.links.delete(id);
    if (c) {
      this.wire.send({ type: 'reject', reason: '已退出房間' }, c);
      setTimeout(() => c.close(), 450);
    }
    if (this.s.phase !== 'lobby') home(this.s);
    this.s.players = this.s.players.filter((p) => p.id !== id);
    delete this.inputs[id];
    delete this.arrivals[id];
    this.change();
  }
  addBot() {
    const s = this.s;
    if (!this.owns || !allowsBots(s.mode) || s.players.length >= 4 || s.phase !== 'lobby') return;
    const n = [0, 1, 2, 3].find((i) => !s.players.some((p) => p.id === 'bot' + i));
    const roster = s.mode === RACE ? [9, 18, 19, 17] : [9, 5, 3, 10];
    s.players.push(seat('bot' + n, '電腦' + profiles[n], roster[n], true));
    this.change();
  }
  command(kind, value) {
    if (this.owns) this.act(this.id, kind, value);
    else if (!this.wire?.send({ type: 'action', epoch: this.remoteEpoch, kind, value }))
      this.ui.notify('正在重新連線');
  }
  act(id, kind, v) {
    const s = this.s,
      p = s.players.find((p) => p.id === id);
    if (!p) return;
    if (kind === 'speak') {
      if (this.speech[id] && now() - this.speech[id] < 1050) return;
      const msg = clean(v, 22);
      if (!msg) return;
      this.speech[id] = now();
      this.ui.speak(id, msg);
      this.wire?.broadcast({ type: 'talk', epoch: this.epoch, id, value: msg });
      return;
    }
    // Ignore duplicate taps, out-of-phase requests and non-host round changes.
    const launch = (kind === 'start' && s.phase === 'lobby') || (kind === 'again' && s.phase === 'end');
    const configure = (kind === 'stop' && s.phase === 'race') || (kind === 'changeMode' && s.phase === 'end');
    if (id === s.host && (launch || configure)) {
      if (configure) home(s);
      else if (!start(s)) {
        this.ui.notify(s.phase === 'end' ? '請等離線車手重新連線' : '至少兩名車手，全員上線並準備才能出發');
        return;
      }
      this.inputs = {};
      this.pressed = 0;
      this.change();
      return;
    }
    if (s.phase === 'race') {
      if (kind === 'skill') special(s, id, this.inputs[id]);
      if (kind === 'reset') resetCar(s, id);
      return;
    }
    if (s.phase !== 'lobby') return;
    if (kind === 'car' && validCar(v)) {
      p.car = v;
      p.ready = false;
    } else if (kind === 'ready' && s.host !== id) p.ready = !!v;
    else if (id !== s.host) return;
    else if (kind === 'remove') {
      this.remove(v);
      return;
    } else if (
      Number.isInteger(v) &&
      v >= 0 &&
      ((kind === 'map' && v < MAPS.length) ||
        (kind === 'mode' && v < MODES.length) ||
        (kind === 'rule' && v < RULES.length) ||
        (kind === 'laps' && s.mode === RACE && LAP_CHOICES.includes(v)))
    ) {
      if (s[kind] === v) return;
      if (kind === 'mode' && this.local && !allowsBots(v)) {
        // Practice has no room number. Enable invites in place for human-only modes.
        this.local = false;
        this.code = s.code = code();
        this.connect();
      }
      s[kind] = v;
      if (!allowsBots(s.mode)) s.players = s.players.filter((p) => !p.bot);
      for (const q of s.players) q.ready = q.bot;
    } else return;
    this.change();
  }
  change() {
    this.ui.render();
    this.persist();
    if (this.owns) this.sync();
  }
  sync() {
    if (!this.wire || !this.links.size) return;
    // Round only snapshots sent across the network. Host physics retains full precision.
    const room = JSON.parse(
      JSON.stringify(this.s, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v))
    );
    this.wire.broadcast({ type: 'state', epoch: this.epoch, seq: ++this.seq, room });
  }
  keys(mask) {
    const previous = this.pressed;
    this.pressed = mask;
    clearTimeout(this.pendingInput);
    if (!this.s) return;
    if (this.owns) {
      this.inputs[this.id] = mask;
      return;
    }
    // Coalesce rapid thumb movement without ever delaying pedal edges,
    // direction changes or release. The heartbeat still repeats held keys.
    const delay = 25 - (now() - this.inputSentAt);
    if (delay > 0 && !((previous ^ mask) & KEY_MASK) && mask !== previous) {
      this.pendingInput = setTimeout(() => this.keys(this.pressed), delay);
      return;
    }
    this.inputSentAt = now();
    this.wire?.send({ type: 'keys', mask, epoch: this.remoteEpoch });
  }
  tick() {
    if (!this.owns || this.s.phase !== 'race') return;
    const phase = this.s.phase;
    step(this.s, this.inputs);
    if (phase !== this.s.phase) this.change();
  }
  pump() {
    const t = now();
    if (!this.s && !this.joining) return;
    if (t - this.imageAt > 850) {
      this.persist();
      this.imageAt = t;
    }
    if (this.local) return;
    const driving = this.s?.phase === 'race';
    if (this.owns) {
      if (!this.routes.size && t - this.connectedAt > 15000) this.ui.status('未連上外網 · 點此重試');
      for (const c of this.wire.links) {
        if (t - c.seen > 9500) c.close();
        else if (t - this.arrivals[c.id] > 650) this.inputs[c.id] = 0;
      }
      for (const p of [...this.s.players])
        if (!p.online && !p.bot && t - this.arrivals[p.id] > 30000) this.remove(p.id);
      if (t - this.lastBeat >= (driving ? 62 : 800)) {
        this.lastBeat = t;
        this.sync();
      }
    } else {
      if (!this.joining && t - this.since > 14000) {
        this.takeover(this.s.host);
        return;
      }
      if (this.joining && t - this.since > 25000) {
        this.fallBack('找不到房間，請檢查房號或房主網路');
        return;
      }
      if (this.retryAt && t >= this.retryAt) {
        this.connect();
        return;
      }
      if (!this.retryAt && t - this.wire.last > (this.remoteEpoch ? 4800 : 11000)) this.retry();
      if (this.remoteEpoch && t - this.lastBeat >= (driving ? 175 : 1200)) {
        this.lastBeat = t;
        this.keys(this.pressed);
      }
    }
  }
}
