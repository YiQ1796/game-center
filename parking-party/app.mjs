import {
  RACE,
  LAP_CHOICES,
  FINISH_WINDOW,
  CIRCUITS,
  TRACK_W,
  TRACK_H,
  standings,
  positionOf,
  formatTime,
} from './circuit.mjs?v=015';
import {
  CARS,
  COLORS,
  SKILLS,
  skillFor,
  allowsBots,
  MAPS,
  MODES,
  RULES,
  POINT_GOAL,
  CHANCES,
  STOPS,
  TURN_SECONDS,
  HEAT_SECONDS,
  K,
  W,
  H,
  STEP,
  angle,
  active,
  dist,
  canStart,
  nextMap,
} from './core.mjs?v=015';
import { directionAt, camera, raceCamera, waypoint } from './mobile.mjs?v=015';
import {
  backdrop,
  showroom,
  preview,
  scenery,
  scene,
  announcement,
  radar,
  drawMarker,
  coursePreview,
  instruments,
} from './art.mjs?v=015';
import { Session } from './session.mjs?v=015';

const $ = (id) => document.getElementById(id),
  qa = (q) => [...document.querySelectorAll(q)];
const icons = {
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  x: 'M6 6l12 12M6 18L18 6',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  menu: 'M3 6h18M3 12h18M3 18h18',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17h.1',
  driver: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2Z',
  team: 'M14 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M3 20c0-8 14-8 14 0M17 5q4 3 0 6M19 14q3 2 2 6',
  bot: 'M12 3v4M9 3h6M4 7h16v13H4zM8 12v1m8-1v1M10 17h4M2 12v3M22 12v3',
  chat: 'M4 4h16v13H9l-5 4zM8 9h8M8 13h4',
  copy: 'M9 9h11v12H9zM5 16H4V4h11v1',
  cars: 'M4 10l2-6h12l2 6M3 11h18v7H3zM6 14h2M16 14h2M5 19v2M19 19v2',
  dice: 'M4 4h16v16H4zM8 8h.3M16 16h.3M8 16h.3M16 8h.3M12 12h.3',
  sound: 'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 4q6 8 0 16',
  off: 'M3 9h4l5-4v14l-5-4H3zM16 10l5 5M16 15l5-5',
  horn: 'M3 10h6l9-5v14l-9-5H3zM6 14l2 6h3l-2-6M21 10v4',
};
const icon = (name) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[name] +
  '"/></svg>';
for (const node of qa('[data-icon]')) node.innerHTML = icon(node.dataset.icon);
const esc = (t) =>
  String(t ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]
  );
const money = (v) => '$' + Number(v).toLocaleString('en-US');
const pref = (k, f) => {
  try {
    return localStorage.getItem('pp1:' + k) ?? f;
  } catch {
    return f;
  }
};
function save(k, v) {
  try {
    localStorage.setItem('pp1:' + k, v);
  } catch {}
}
const pickName = () =>
  ['甩尾阿吉', '車神小麥', '豆花姐', '巷口老王', '火速阿柴', '甜甜圈', '銀河司機', '快樂小陳'][
    Math.floor(Math.random() * 8)
  ];
let myCar = Number(pref('car', 0)),
  volume = Number(pref('volume', 0.36)),
  silent = !!Number(pref('silent', 0)),
  sound;
if (!CARS[myCar]) myCar = 0;
$('nick').value = pref('name', pickName());
const params = new URLSearchParams(location.search);
let invitation = /^\d{6}$/.test(params.get('room')) ? params.get('room') : '';
const session = new Session({ status, notify, render, speak, exit: exitScreen });
const talk = new Map(),
  positions = new Map(),
  held = new Set(),
  fingers = new Map();
let lastScreen = '',
  lastLobby = '',
  lastKey = '',
  lastGoal = '',
  lastScore = '',
  lastCarTime = -2,
  lastHorn = 0,
  drawGarage = true,
  toastTimer,
  activeDialog = '',
  lastSound = '';
function status(t) {
  $('net').disabled = !t.includes('點此重試');
  $('net').textContent = t;
  if (activeDialog === 'connecting' && $('connectStatus')) $('connectStatus').textContent = t;
}
function notify(t) {
  clearTimeout(toastTimer);
  $('feedback').textContent = t;
  toastTimer = setTimeout(() => ($('feedback').textContent = ''), 3100);
}
function audioInit() {
  if (!silent && window.AudioContext) {
    try {
      sound ??= new AudioContext();
      if (sound.state === 'suspended') void sound.resume();
    } catch {}
  }
}
function beep(freq, duration = 0.17, type = 'sine', end = freq, amp = 0.17) {
  if (silent || !sound || !volume) return;
  const osc = sound.createOscillator(),
    gain = sound.createGain(),
    t = sound.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.linearRampToValueAtTime(end, t + duration);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(volume * amp, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain);
  gain.connect(sound.destination);
  osc.start();
  osc.stop(t + duration + 0.01);
}
// One quiet engine per local driver. Smooth speed changes between network
// snapshots and release the oscillator when the page or the race loses focus.
let engine;
function hushEngine() {
  if (!engine) return;
  const t = sound.currentTime;
  engine.level.gain.setTargetAtTime(0, t, 0.016);
  engine.motor.stop(t + 0.09);
  engine = null;
}
function engineSound(driver) {
  if (
    !driver ||
    CARS[driver.car].ride ||
    silent ||
    !volume ||
    sound?.state !== 'running' ||
    activeDialog ||
    document.hidden ||
    !document.hasFocus()
  )
    return hushEngine();
  const speed = Math.hypot(driver.vx, driver.vy);
  if (speed < 10) return hushEngine();
  const t = sound.currentTime;
  if (!engine) {
    const motor = sound.createOscillator(),
      level = sound.createGain(),
      filter = sound.createBiquadFilter();
    level.gain.value = 0;
    filter.type = 'lowpass';
    filter.Q.value = 0.45;
    motor.type = 'sawtooth';
    motor.connect(filter).connect(level).connect(sound.destination);
    motor.start();
    engine = { motor, level, filter, next: 0 };
  }
  if (t < engine.next) return;
  engine.next = t + 0.05;
  const rpm = 43 + speed * 0.37 - (speed > 143 ? 20 : 0) - (speed > 253 ? 27 : 0);
  const pitch = rpm / Math.sqrt(CARS[driver.car].mass);
  engine.motor.frequency.setTargetAtTime(pitch, t, 0.07);
  engine.filter.frequency.setTargetAtTime(pitch * 2.2, t, 0.08);
  engine.level.gain.setTargetAtTime(volume * Math.min(0.073, speed / 4800), t, 0.06);
}
function speak(id, words) {
  const p = session.s?.players.find((p) => p.id === id);
  if (!p) return;
  const horn = words === '!horn',
    line = horn ? (CARS[p.car].runner ? '嗶嗶！' : '叭叭！') : words;
  if (silent && id !== session.id) return;
  talk.set(id, { text: line, until: performance.now() + 2400 });
  if (!session.s?.game?.cars.some((c) => c.id === id) || session.s.phase !== 'race')
    notify(p.name + '　' + line);
  if (horn) {
    const soundId = CARS[p.car].skill;
    if (soundId === 'pedal') {
      // A bicycle bell has a bright attack and a longer, metallic decay.
      beep(1250, 0.42, 'sine', 1230, 0.14);
      beep(2832, 0.21, 'sine', 2810, 0.07);
      return;
    }
    if (soundId === 'kick') return beep(840, 0.22, 'triangle', 370, 0.16);
    if (soundId === 'bargain') return beep(992, 0.12, 'square', 1018, 0.11);
    if (soundId === 'spin') return beep(213, 0.33, 'triangle', 712, 0.21);
    if (soundId === 'ballet') return beep(1350, 0.24, 'sine', 1950, 0.11);
    const f = [315, 384, 250, 195, 472, 548, 434, 370, 245, 217, 169, 290, 298, 358, 184, 128][p.car];
    beep(f, 0.3, 'sawtooth', f * 0.93, 0.21);
    beep(f * 1.27, 0.34, 'square', f * 1.22, 0.11);
  } else beep(560, 0.1, 'sine', 750);
}
function setCar(id) {
  myCar = (id + CARS.length) % CARS.length;
  drawGarage = true;
  save('car', myCar);
  const v = CARS[myCar];
  $('model').textContent = v.name;
  $('spec').textContent = v.type + '　·　' + SKILLS[v.skill][0];
  if (session.s?.phase === 'lobby') session.command('car', myCar);
}
function setControlLabels(runner) {
  // Keep the same button nodes so pointer capture and keyboard bindings survive rematches.
  const pad = $('control');
  pad.querySelector('[data-key="4"]').textContent = runner ? '快跑' : '油門';
  pad.querySelector('[data-key="8"]').innerHTML = runner ? '後退' : '煞車<small>倒車</small>';
  pad.querySelector('[data-key="16"]').textContent = runner ? '急停' : '手煞車';
  const horn = runner ? '口哨' : '喇叭';
  pad.querySelector('[data-do="horn"]').innerHTML = '<i>' + icon('horn') + '</i>' + horn;
  $('keyboard').querySelector('[data-do="horn"]').innerHTML = '<kbd>H</kbd> ' + horn;
  const [move, brake] = $('keyboard').querySelectorAll('span');
  move.innerHTML = '<kbd>W A S D</kbd> 或方向鍵' + (runner ? '跑步' : '駕駛');
  brake.innerHTML = '<kbd>空白</kbd> ' + (runner ? '急停' : '手煞車');
}
function show(page) {
  if (document.body.dataset.page === page && lastScreen) return;
  lastScreen = page;
  document.body.dataset.page = page;
  for (const el of qa('main')) el.hidden = el.id !== page;
  window.scrollTo(0, 0);
  hide();
  clearControls();
  positions.clear();
  if (page === 'race') {
    setControlLabels(CARS[session.me.car].runner);
    lastRadar = -Infinity;
    raceCenter = null;
    const racing = session.s.mode === RACE;
    $('race').classList.toggle('circuit', racing);
    $('track').setAttribute('aria-label', racing ? '俯視競速賽道' : '俯視停車場');
    if (overview) toggleView();
    measureTrack();
  }
  lastSound = '';
  if (page !== 'race') {
    backdrop($('asphalt'));
    drawGarage = true;
  }
}
function exitScreen() {
  setCar(myCar);
  lastLobby = '';
  document.querySelector('[data-do=join]').innerHTML = icon('team') + '加入房間';
  talk.clear();
  show('entry');
  invitation = '';
  history.replaceState(null, '', location.pathname + '?v=015');
}
function hide() {
  activeDialog = '';
  if ($('dialog').open) $('dialog').close();
}
function modal(name, title, body, wide = false) {
  clearControls();
  activeDialog = name;
  $('dialog').classList.toggle('wide', wide);
  $('dialogTitle').textContent = title;
  $('dialogBody').innerHTML = body;
  if (!$('dialog').open) $('dialog').showModal();
  $('dialog').scrollTop = 0;
}
$('dialog').addEventListener('cancel', (e) => {
  e.preventDefault();
  closeDialog();
});
function closeDialog() {
  if (activeDialog === 'connecting') session.leave();
  hide();
}
$('dialog').addEventListener('click', (e) => {
  if (e.target === $('dialog') && e.clientX < $('dialog').getBoundingClientRect().left) closeDialog();
});
function showJoin(v = invitation) {
  modal(
    'join',
    '加入好友房間',
    '<p>輸入房主提供的 6 位數字。</p><div class="field"><input id="roomInput" maxlength="6" inputmode="numeric" autocomplete="off" aria-label="房間號碼" placeholder="6 位房號" value="' +
      esc(v) +
      '"></div><p id="joinError"></p><button class="primary" data-do="confirmJoin">加入房間</button>'
  );
  $('roomInput').focus();
}
// Keep permanent numeric IDs for saved cars and network seats. Only the
// presentation order changes when the newest character is featured.
const garageOrder = [
  ...CARS.filter((v) => v.runner),
  ...CARS.filter((v) => v.ride && !v.runner),
  ...CARS.filter((v) => !v.ride),
];
function paintGarage() {
  for (const el of qa('.tiles [data-do="pick"] canvas'))
    preview(el, Number(el.parentElement.dataset.v), -0.94);
}
function showGarage() {
  const mode = session.s?.mode;
  const cards = garageOrder.map((v) => {
    const [name, help, cool] = skillFor(mode, v.id);
    const detail = v.runner && mode !== RACE ? '入格躺平，轉圈撞車' : help;
    const desc = v.ride || mode === RACE ? '<small class="skillDetail">' + detail + '</small>' : '';
    return (
      '<button data-do="pick" data-v="' +
      v.id +
      '" class="' +
      (v.id === myCar ? 'selected ' : '') +
      (v.ride ? 'novelty' : '') +
      '" title="' +
      help +
      '"><canvas></canvas><span class="label">' +
      v.name +
      '</span><small>' +
      name +
      ' · ' +
      cool +
      ' 秒</small>' +
      desc +
      '</button>'
    );
  });
  modal(
    'cars',
    (mode === RACE ? '競速車庫' : '車庫') + ' · ' + CARS.length + ' 款',
    '<p>都能搶車位、跑競速，也能選同款。</p><div class="tiles">' + cards.join('') + '</div>',
    true
  );
  paintGarage();
}
function mapThumb(el, s) {
  el.width = 560;
  el.height = 310;
  const ctx = el.getContext('2d');
  ctx.scale(0.5, 0.5);
  if (s.mode === RACE) coursePreview(ctx, s);
  else scenery(ctx, s);
}
function maps() {
  const s = session.s;
  modal(
    'maps',
    s.mode === RACE ? '選擇賽道' : '選擇場地',
    (s.mode === RACE ? '<p class="trackHint">黃點標出髮夾彎，連續折返試試雪峰環道。</p>' : '') +
      '<div class="tiles">' +
      MAPS.map(
        (m) =>
          '<button class="maps ' +
          (s.mode === RACE ? 'course ' : '') +
          (s.map === m.id ? 'selected' : '') +
          '" data-do="pickMap" data-v="' +
          m.id +
          '"><canvas></canvas>' +
          (s.mode === RACE ? CIRCUITS[m.id][0] : m.name) +
          '<small>' +
          (s.mode === RACE
            ? CIRCUITS[m.id][1]
            : s.mode === 2
              ? m.mission
              : s.mode === 1
                ? '停車挑戰'
                : m.hint) +
          '</small></button>'
      ).join('') +
      '</div><button class="plain" data-do="randomMap">隨機選一張</button>',
    true
  );
  qa('.maps canvas').forEach((el, i) => mapThumb(el, { map: i, mode: s.mode, layout: s.layout }));
}
function pills(list, kind, sel, own) {
  return list
    .map(
      (label, i) =>
        '<button data-do="' +
        kind +
        '" data-v="' +
        (kind === 'laps' ? LAP_CHOICES[i] : i) +
        '" class="' +
        (i === sel ? 'selected' : '') +
        '" ' +
        (own ? '' : 'disabled') +
        '>' +
        label +
        '</button>'
    )
    .join('');
}
function instructions(s) {
  const m = MAPS[s.map];
  if (s.mode === RACE)
    return '沿箭頭跑滿 ' + s.laps + ' 圈，先衝線獲勝。首車完賽後還有 ' + FINISH_WINDOW + ' 秒。';
  if (s.mode === 1)
    return `每人 ${TURN_SECONDS} 秒。通過 1、2 號點，再依序停 ${STOPS} 格。停得快又準有加分，撞牆會扣分。`;
  if (s.mode === 2)
    return (
      (s.map % 2 ? '合力推開通道的故障車。' : '一人壓機關，另一人過門解鎖。') +
      `全員停妥才換格，3 分鐘內每人停 ${STOPS} 格。`
    );
  return (
    [
      `大家搶同一格，停穩 1.5 秒得分，先拿 ${POINT_GOAL} 分就贏。`,
      '每格停穩 1.5 秒得分，兩分鐘內得分最高的人贏。',
      `每輪 ${HEAT_SECONDS} 秒，車位比人少一個。停穩 1.5 秒鎖定，漏停 ${CHANCES} 次才出局。`,
    ][s.rule] +
    ' 小心' +
    m.hint +
    '！'
  );
}
function lobby(s) {
  const own = session.owns;
  $('roomType').textContent = session.local ? '電腦陪練' : '房號';
  $('code').textContent = s.code;
  if (session.local) $('net').disabled = true;
  $('net').textContent = session.local ? '單人練習 · 可增加至 3 名對手' : $('net').textContent;
  qa('[data-do=invite]')[0].hidden = session.local;
  $('count').textContent = '車手  ' + s.players.length + ' / 4';
  const plus = qa('[data-do=bot]')[0];
  plus.hidden = !own || !allowsBots(s.mode);
  plus.disabled = s.players.length === 4;
  $('slots').innerHTML = Array.from({ length: 4 }, (_, i) => {
    const p = s.players[i];
    if (!p) return '<div class="seat empty"><span>P' + (i + 1) + '</span>等待加入</div>';
    return (
      '<div class="seat" style="--player:' +
      COLORS[i] +
      '"><span>P' +
      (i + 1) +
      ' ' +
      (!p.online ? '離線' : p.id === s.host ? '房主' : p.bot ? '電腦' : p.ready ? '已準備' : '準備中') +
      '</span>' +
      (own && p.id !== s.host
        ? '<button data-do="remove" data-v="' +
          p.id +
          '" class="kick" aria-label="移除車手">' +
          icon('x') +
          '</button>'
        : '') +
      '<canvas></canvas><strong>' +
      esc(p.name) +
      (p.id === session.id ? '（你）' : '') +
      '</strong><small>' +
      CARS[p.car].name +
      ' · ' +
      p.wins +
      ' 勝</small></div>'
    );
  }).join('');
  qa('.seat canvas').forEach((el, i) => preview(el, s.players[i].car, -1.1));
  $('who').textContent = own ? '房主可調整' : '由房主設定';
  $('modeBtns').innerHTML = pills(MODES, 'mode', s.mode, own);
  const racing = s.mode === RACE;
  $('lobby').classList.toggle('circuit', racing);
  $('subBtns').innerHTML = racing
    ? pills(
        LAP_CHOICES.map((n) => n + ' 圈'),
        'laps',
        LAP_CHOICES.indexOf(s.laps),
        own
      )
    : pills(RULES, 'rule', s.rule, own);
  $('subBtns').hidden = !racing && !!s.mode;
  $('mapBtn').disabled = !own;
  $('mapText').innerHTML =
    (racing ? CIRCUITS[s.map][0] : MAPS[s.map].name) +
    '<small>' +
    (racing ? CIRCUITS[s.map][1] + (own ? ' · 換圖' : '') : own ? '點選換圖 · 每局隨機' : MAPS[s.map].hint) +
    '</small>';
  $('explain').textContent = instructions(s);
  const skill = skillFor(s.mode, session.me.car);
  const runner = CARS[session.me.car].runner;
  $('raceAbility').hidden = !racing && !runner;
  $('raceAbility').textContent =
    !racing && runner
      ? '跑進亮格後放開快跑，自動躺平 1.5 秒。' +
        (s.mode === 2
          ? '迴旋不會撞到隊友。'
          : s.mode === 1
            ? '不用對正方向。'
            : '芭蕾迴旋可撞開對手，佔位會重新計時。')
      : skill[0] + ' · 冷卻 ' + skill[2] + ' 秒　' + skill[1];
  mapThumb($('mini'), s);
  const ready = canStart(s);
  $('launch').textContent = own
    ? ready
      ? '開始遊戲'
      : s.players.length < 2
        ? !allowsBots(s.mode)
          ? '等待好友加入'
          : '等好友或加入電腦'
        : '等待車手準備'
    : session.me?.ready
      ? '取消準備'
      : '我準備好了';
  $('launch').disabled = own && !ready;
}
function results(s) {
  const g = s.game;
  $('end').classList.toggle('circuit', s.mode === RACE);
  $('round').textContent = '第 ' + s.round + ' 局';
  $('resultMode').textContent = [
    s.mode === RACE ? '競速賽 ' + g.laps + ' 圈' : s.mode ? MODES[s.mode] : RULES[s.rule],
    s.mode === RACE ? CIRCUITS[s.map][0] : MAPS[s.map].name,
    '下一局隨機換圖',
  ].join(' · ');
  const champs = s.players.filter((p) => g.winners.includes(p.id)).map((p) => p.name);
  $('verdict').textContent =
    s.mode === 2
      ? g.message
      : champs.length
        ? champs.join('、') + (champs.length > 1 ? ' 平手！' : ' 奪冠！')
        : g.message;
  const order = s.mode === RACE ? standings(g) : null;
  const list = order
    ? order.map((a) => s.players.find((p) => p.id === a.id))
    : [...s.players].sort((a, b) => Number(g.winners.includes(b.id)) - Number(g.winners.includes(a.id)));
  $('records').innerHTML = list
    .map((p, index) => {
      const car = order?.[index];
      const r = g.results.find((a) => a.id === p.id),
        score = car
          ? car.locked
            ? formatTime(car.finished)
            : '未完賽'
          : s.mode === 2
            ? `${r.score} / ${STOPS} 格`
            : s.mode === 0 && s.rule === 2
              ? '停妥 ' + r.score + ' 格'
              : r.score + ' 分';
      return (
        '<div class="record"><canvas></canvas><div><strong>' +
        (car ? '第 ' + positionOf(order, car) + ' 名　' : '') +
        esc(p.name) +
        '</strong>' +
        (car
          ? '<small>' +
            (car.bestLap ? '最佳單圈 ' + formatTime(car.bestLap) : '尚未完成一圈') +
            ' · ' +
            car.score +
            '/' +
            g.laps +
            ' 圈</small>'
          : '') +
        '<small>本局撞人 ' +
        r.hit +
        ' 次 · 維修 ' +
        money(r.fee) +
        '</small><small>本房累積 ' +
        p.wins +
        ' 勝 · 撞人 ' +
        p.hits +
        ' 次 · ' +
        money(p.bill) +
        '</small></div><b>' +
        score +
        '</b></div>'
      );
    })
    .join('');
  qa('.record canvas').forEach((el, i) => preview(el, list[i].car, -1));
  const high = (field) => g.results.reduce((a, b) => (a[field] >= b[field] ? a : b));
  const find = (r) => s.players.find((p) => p.id === r.id).name;
  const hitter = high('hit'),
    costly = high('fee');
  $('review').textContent = hitter.hit
    ? '鈑金殺手　' + find(hitter) + '　·　最高維修費　' + money(costly.fee)
    : costly.fee
      ? '最貴的擦傷　' + find(costly) + '　' + money(costly.fee)
      : '全員零事故！';
  $('changeMode').hidden = $('again').hidden = !session.owns;
  $('waitingHost').hidden = session.owns;
}
function render() {
  const s = session.s;
  if (!s) return;
  const switched = lastScreen !== s.phase;
  show(s.phase);
  if (s.phase === 'lobby') {
    const next = JSON.stringify(s);
    if (next !== lastLobby || switched) {
      lastLobby = next;
      lobby(s);
    }
    if (session.me && myCar !== session.me.car) {
      myCar = session.me.car;
      save('car', myCar);
    }
  } else if (s.phase === 'end') {
    if (switched) {
      results(s);
      beep(490, 0.43, 'triangle', 780);
    }
    if (session.owns) {
      $('again').disabled = !canStart(s);
      $('again').textContent = $('again').disabled ? '等候重連' : '再來一局';
    }
  }
  if (switched) {
    lastKey = '';
    lastScore = '';
    lastGoal = '';
    talk.clear();
  }
}
function openAudio() {
  modal(
    'sound',
    '聲音和互動',
    '<label for="vol">音效音量　<span id="level">' +
      Math.round(volume * 100) +
      '%</span></label><input id="vol" type="range" min="0" max="100" value="' +
      Math.round(volume * 100) +
      '"><button data-do="mute" class="plain">' +
      (silent ? '解除靜音' : '靜音並隱藏好友短句') +
      '</button>'
  );
  $('vol').oninput = (e) => {
    volume = e.target.value / 100;
    save('volume', volume);
    $('level').textContent = e.target.value + '%';
  };
}
function help() {
  const car = session.me?.car ?? myCar;
  const skill = skillFor(session.s?.mode, car);
  const runner = CARS[car].runner;
  const guide =
    '<p><b>徒步佔位王</b><br>按住快跑（W 或 ↑），用左右鍵轉向。跑進亮格後放開快跑，或按急停（空白鍵），停下就會自動躺平。躺滿 1.5 秒才算佔到，按快跑就能起身。按芭蕾迴旋（E）轉一圈撞開對手，佔位會重新計時。合作時不撞隊友，能推開故障車。競速時邊跑邊轉。</p>';
  modal(
    'help',
    runner ? '徒步小抄' : '開車小抄',
    (runner
      ? guide
      : '<p><b>怎麼停車？</b><br>整台車進入亮起的格子，對齊長邊，車頭朝哪邊都行。按住手煞車停穩 1.5 秒。</p>') +
      '<p><b>手機</b><br>左手按住左、右方向鍵，放開停止轉向，也能在兩鍵間滑動換邊。右手可同時按' +
      (runner ? '快跑、後退或急停。' : '油門、煞車或手煞車。長按煞車可倒車。') +
      '</p><p><b>電腦</b><br>方向鍵或 WASD 移動，空白鍵' +
      (runner ? '急停' : '手煞車') +
      '，E 放技能，H ' +
      (runner ? '吹口哨' : '按喇叭') +
      '，R 重置。</p>' +
      '<p><b>競速賽</b><br>跟著路面箭頭跑完指定圈數，越過黑白方格旗衝線。看到橘色急彎提示就減速，出彎再加速。砂石路段記得減速，否則容易打滑。卡住可按 R 或從選單重置位置，保留原本進度。</p>' +
      '<p><b>跟車視角</b><br>競速時看路面箭頭和小地圖預判彎道，停車時跟著黃色指標找目標。點「全場」看整張地圖，點「跟車」回到自己身旁。</p><p><b>' +
      CARS[car].name +
      ' · ' +
      skill[0] +
      '</b><br>' +
      skill[1] +
      '，冷卻 ' +
      skill[2] +
      ' 秒。</p><p>好友房以房主的裝置運算，對局時請留在前景。離線短暫保留座位。維修費只供娛樂。</p>'
  );
}
function interaction() {
  const runner = CARS[session.me?.car ?? myCar].runner;
  const phrases = runner
    ? [
        '我用兩隻腳！',
        '借過一下！',
        '轉一圈囉！',
        '下班用跑的！',
        session.s?.mode === RACE ? '終點見！' : '這格我先躺！',
        '漂亮！',
      ]
    : session.s?.mode === RACE
      ? ['終點見！', '借過一下！', '彎道見真章！', '快追上了！', '別吃我的尾氣！', '超得漂亮！']
      : ['這格我的！', '駕照雞腿換的？', '撞得起嗎？', '讓我一下！', '我來壓機關', '漂亮！'];
  modal(
    'talk',
    runner ? '跑道喊話' : '車窗喊話',
    '<div class="talkBtns">' +
      phrases.map((t) => '<button class="plain" data-do="say">' + t + '</button>').join('') +
      '</div><div class="field"><input aria-label="自訂短句" id="words" autocomplete="off" placeholder="自訂短句，最多 22 字" maxlength="22"></div><button class="primary" data-do="send">送出短句</button><button class="plain" data-do="horn">' +
      (runner ? '吹口哨' : '按喇叭') +
      '</button><button data-do="audio">聲音及靜音設定</button>'
  );
}
function menu() {
  modal(
    'menu',
    '對局選單',
    '<p>' +
      instructions(session.s) +
      '</p><p>' +
      esc($('net').textContent) +
      '</p><button class="primary" data-do="close">回到賽場</button><button class="plain" data-do="resetCar">卡住了？重置位置</button><div class="row"><button class="plain" data-do="help">操作</button><button class="plain" data-do="audio">音量</button><button class="plain" data-do="full">全螢幕</button></div>' +
      (session.owns ? '<button class="plain" data-do="stop">中止本局，回到房間</button>' : '') +
      '<button data-do="leave">離開房間</button>'
  );
}
async function handle(action, btn) {
  const s = session.s,
    val = btn?.dataset.v;
  const name = $('nick').value.trim() || pickName();
  switch (action) {
    case 'view':
      toggleView();
      break;
    case 'dice':
      $('nick').value = pickName();
      break;
    case 'retry':
      if (!session.local && session.owns) session.connect();
      break;
    case 'create':
    case 'practice':
      save('name', name);
      await session.create(name, myCar, action === 'practice');
      break;
    case 'join':
      showJoin();
      break;
    case 'confirmJoin': {
      const id = $('roomInput').value.trim();
      if (!/^\d{6}$/.test(id)) {
        $('joinError').textContent = '請輸入正確的 6 位房號';
        return;
      }
      save('name', name);
      modal(
        'connecting',
        '加入 ' + id,
        '<p id="connectStatus">尋找房主中…</p><button class="plain" data-do="close">取消</button>'
      );
      await session.join(name, myCar, id);
      break;
    }
    case 'invite': {
      const url = new URL(location.href);
      url.search = '?v=015&room=' + s.code;
      url.hash = '';
      try {
        await navigator.clipboard.writeText(url.href);
        notify('已複製邀請連結 · ' + s.code);
      } catch {
        modal(
          'share',
          '邀請好友',
          '<p>房號 ' +
            s.code +
            '</p><div class="field"><input id="share" readonly value="' +
            esc(url.href) +
            '"></div><p>請選取並複製連結給好友。</p>'
        );
        $('share').select();
      }
      break;
    }
    case 'garage':
      showGarage();
      break;
    case 'pick':
      setCar(+val);
      hide();
      break;
    case 'prev':
    case 'next':
      setCar(myCar + (action === 'next' ? 1 : -1));
      break;
    case 'mode':
      if (
        session.local &&
        !allowsBots(+val) &&
        !confirm(`${MODES[+val]}需要好友一起玩。要保留你的戰績並開啟好友連線嗎？電腦車手會離場。`)
      )
        return;
      session.command(action, +val);
      break;
    case 'laps':
    case 'rule':
      session.command(action, +val);
      break;
    case 'maps':
      maps();
      break;
    case 'pickMap':
    case 'randomMap':
      session.command('map', action === 'pickMap' ? +val : nextMap(s));
      hide();
      break;
    case 'bot':
      session.addBot();
      break;
    case 'remove':
      if (val.startsWith('bot') || confirm('將這名車手移出房間？')) session.command('remove', val);
      break;
    case 'launch':
      if (session.owns) session.command('start');
      else session.command('ready', !session.me.ready);
      break;
    case 'leave':
      if (s.phase === 'race' && !confirm('離開會讓這一局結束，確定離開？')) return;
      session.leave();
      break;
    case 'stop':
      if (!confirm('這局不計成績，讓所有人回到房間？')) return;
      session.command('stop');
      break;
    case 'changeMode':
    case 'again':
      session.command(action);
      break;
    case 'resetCar':
      session.command('reset');
      hide();
      break;
    case 'skill':
      session.command('skill');
      break;
    case 'talk':
      interaction();
      break;
    case 'horn':
      session.command('speak', '!horn');
      hide();
      break;
    case 'send':
    case 'say': {
      const words = action === 'send' ? $('words').value.trim() : btn.textContent;
      if (!words) return;
      session.command('speak', words);
      hide();
      break;
    }
    case 'audio':
      openAudio();
      break;
    case 'mute':
      silent = !silent;
      save('silent', Number(silent));
      qa('[data-do=audio]')[0].innerHTML = icon(silent ? 'off' : 'sound');
      hide();
      break;
    case 'help':
      help();
      break;
    case 'menu':
      menu();
      break;
    case 'close':
      closeDialog();
      break;
    case 'full':
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        if (activeDialog) hide();
        notify('瀏覽器不支援全螢幕，可橫放手機遊玩');
      }
      break;
  }
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-do]');
  if (!btn) return;
  audioInit();
  if (btn.dataset.do !== 'horn') beep(330, 0.066, 'triangle', 515, 0.11);
  handle(btn.dataset.do, btn).catch((err) => {
    console.error(err);
    notify('操作失敗，請確認連線再試一次');
  });
});

const keys = {
  ArrowUp: K.GO,
  KeyW: K.GO,
  ArrowDown: K.BACK,
  KeyS: K.BACK,
  ArrowLeft: K.L,
  KeyA: K.L,
  ArrowRight: K.R,
  KeyD: K.R,
  Space: K.BRAKE,
};
const driveButtons = qa('#control [data-key]');
const directions = $('directions');
function updateControls() {
  let mask = 0;
  for (const key of held) mask |= keys[key];
  for (const n of fingers.values()) mask |= n;
  for (const el of driveButtons) el.classList.toggle('down', !!(mask & Number(el.dataset.key)));
  if (mask !== session.pressed) session.keys(mask);
}
function clearControls() {
  hushEngine();
  held.clear();
  fingers.clear();
  updateControls();
}
window.addEventListener('blur', clearControls);
window.addEventListener('pagehide', clearControls);
window.addEventListener('orientationchange', clearControls);
window.matchMedia('(orientation: landscape)').addEventListener('change', clearControls);
document.addEventListener('visibilitychange', clearControls);
window.addEventListener('keydown', (e) => {
  if ($('dialog').open) {
    if (
      e.key === 'Enter' &&
      !e.isComposing &&
      e.target.tagName === 'INPUT' &&
      ['talk', 'join'].includes(activeDialog)
    ) {
      e.preventDefault();
      void handle(activeDialog === 'talk' ? 'send' : 'confirmJoin');
    }
    return;
  }
  if (lastScreen !== 'race' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code in keys) {
    e.preventDefault();
    held.add(e.code);
    updateControls();
  } else if (!e.repeat) {
    const action = { KeyR: 'resetCar', KeyH: 'horn', KeyE: 'skill', Escape: 'menu', KeyT: 'talk' }[e.code];
    if (action) {
      e.preventDefault();
      void handle(action);
    }
  }
});
window.addEventListener('keyup', (e) => {
  if (held.delete(e.code)) updateControls();
});
for (const el of driveButtons) {
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, +el.dataset.key);
    updateControls();
  });
  if (directions.contains(el)) {
    el.addEventListener('pointermove', (e) => {
      if (!fingers.has(e.pointerId)) return;
      const turn = directionAt(directions.getBoundingClientRect(), e.clientX, e.clientY);
      if (fingers.get(e.pointerId) === turn) return;
      fingers.set(e.pointerId, turn);
      updateControls();
    });
  }
  for (const type of ['pointercancel', 'lostpointercapture', 'pointerup'])
    el.addEventListener(type, (e) => {
      fingers.delete(e.pointerId);
      updateControls();
    });
}
$('race').addEventListener('contextmenu', (e) => e.preventDefault());
// A second finger (or a tap immediately after steering) may never generate
// a compatibility click. Handle a completed tap once, including on iOS.
for (const button of qa('#race button[data-do]')) {
  button.addEventListener(
    'touchend',
    (event) => {
      event.preventDefault();
      const touch = event.changedTouches[0];
      if (touch && button.contains(document.elementFromPoint(touch.clientX, touch.clientY))) button.click();
    },
    { passive: false }
  );
}
function raceHud(s) {
  const g = s.game,
    order = standings(g);
  const driver = order.find((a) => a.id === session.id);
  engineSound(driver.locked ? null : driver);
  const place = positionOf(order, driver);
  const lap = Math.min(g.laps, driver.score + 1);
  const objective = '競速賽 · ' + CIRCUITS[s.map][0];
  const goal = '第 ' + place + ' 名 · ' + (driver.locked ? '完賽' : lap + ' / ' + g.laps + ' 圈');
  if (lastGoal !== objective + goal) {
    $('objective').textContent = objective;
    $('goal').textContent = goal;
    lastGoal = objective + goal;
  }
  const left = Math.max(0, g.limit - g.time);
  const clock = left <= FINISH_WINDOW ? Math.ceil(left) + ' 秒' : formatTime(g.time * 1000).slice(0, -4);
  if ($('timer').textContent !== clock) $('timer').textContent = clock;
  const info = order
    .map((a) => {
      const k = s.players.findIndex((p) => p.id === a.id),
        p = s.players[k];
      const status = !p.online ? '離線' : a.locked ? '完賽' : Math.min(a.score + 1, g.laps) + '/' + g.laps;
      return (
        '<span style="color:' +
        COLORS[k] +
        '">#' +
        positionOf(order, a) +
        ' <b>' +
        esc(a.id === session.id ? '你' : p.name) +
        '</b> ' +
        status +
        '</span>'
      );
    })
    .join('');
  if (lastScore !== info) {
    $('score').classList.toggle('crowded', order.length > 2);
    $('score').innerHTML = info;
    lastScore = info;
  }
  const soundKey =
    'race-' +
    s.round +
    '-' +
    Math.ceil(g.wait) +
    '-' +
    driver.score +
    '-' +
    g.cars.filter((a) => a.locked).length;
  if (soundKey !== lastSound) {
    lastSound = soundKey;
    beep(g.wait ? 390 : 730, g.wait ? 0.15 : 0.35, 'triangle', g.wait ? 390 : 1020);
  }
  skillLabel(s, driver.locked ? null : driver);
}
function hud(s, t) {
  if (s.mode === RACE) return raceHud(s);
  const g = s.game,
    a = active(s, session.id),
    m = MAPS[s.map];
  const driver = s.players[g.turn];
  const waiting = g.wait ? Math.ceil(g.wait) : 0;
  const soundKey = s.round + '-' + g.seq + '-' + waiting + '-' + g.message;
  if (soundKey !== lastSound) {
    lastSound = soundKey;
    beep(waiting ? 350 : g.stop ? 615 : 710, 0.19, 'sine', waiting ? 340 : 900);
  }
  if (a?.impact > 0.5 && t - lastHorn > 0.38) {
    lastHorn = t;
    beep(147, 0.15, 'sawtooth', 33, 0.42);
  }
  let objective = MODES[s.mode] + ' · ' + m.name;
  let goal =
    s.mode === 0
      ? s.rule === 2
        ? '大風吹 · 第 ' + (g.lap + 1) + ' 輪'
        : RULES[s.rule] + ' · 停穩 1.5 秒'
      : '';
  if (s.mode === 1)
    goal =
      (a ? '換你開' : driver.name + ' 挑戰中') +
      ' · ' +
      (g.passed < 2 ? '通過 ' + (g.passed + 1) + ' 號點' : `停進黃格 ${g.stops + 1}/${STOPS}`);
  if (s.mode === 2)
    goal = g.opened
      ? `停進 P${s.players.indexOf(session.me) + 1} · 第 ${g.stops + 1}/${STOPS} 格`
      : s.map % 2
        ? '推開通道的故障車'
        : g.pressed
          ? '壓住機關，讓隊友過門'
          : '一人壓機關，一人過門';
  if (!a && s.mode !== 1) goal = g.out.includes(session.id) ? '已淘汰 · 觀戰中' : '已停妥 · 等待其他車手';
  if (touchLayout.matches) {
    objective = MODES[s.mode] + '·' + (m.name === '購物中心頂樓' ? '商場頂樓' : m.name);
    if (s.mode === 0 && a && s.rule !== 2) goal = RULES[s.rule].replaceAll(' ', '') + ' · 停穩1.5秒';
    if (s.mode === 1)
      goal =
        (a ? '換你' : 'P' + (g.turn + 1)) +
        (g.passed < 2 ? ' · 過 ' + (g.passed + 1) + ' 號點' : ' · 停黃格 ' + (g.stops + 1) + '/' + STOPS);
  }
  if (a && CARS[a.car].runner) {
    if (a.hold > 0) goal = '躺平佔位 · ' + (Math.floor(a.hold * 10) / 10).toFixed(1) + ' / 1.5 秒';
    else if (a.power > 0) goal = '芭蕾迴旋！';
    else if (s.mode === 0 && s.rule !== 2) goal = RULES[s.rule] + ' · 躺滿 1.5 秒';
    else if (s.mode === 1) goal = goal.replace('換你開', '換你跑');
  }
  if (lastGoal !== objective + goal) {
    $('objective').textContent = objective;
    $('goal').textContent = goal;
    lastGoal = objective + goal;
  }
  // Match snapshot precision before rounding up. A new heat can start at 30.000000000000004.
  const remainingMs = Math.max(0, Math.round(g.limit * 1000) - Math.round(g.time * 1000));
  const n = g.limit ? Math.ceil(remainingMs / 1000) : Math.floor(g.time);
  const clock = Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
  if ($('timer').textContent !== clock) $('timer').textContent = clock;
  const info = s.players
    .map((p, i) => {
      const q = g.cars.find((c) => c.id === p.id),
        r = g.results.find((c) => c.id === p.id);
      const count = !p.online
        ? '離線'
        : g.out.includes(p.id)
          ? '出局'
          : q?.locked
            ? '已停妥'
            : s.mode === 1
              ? r
                ? r.score + ' 分'
                : q
                  ? '挑戰中'
                  : '等待'
              : s.mode === 2
                ? `${g.stops}/${STOPS} 格`
                : s.rule === 2
                  ? `剩 ${g.lives[p.id]} 次`
                  : (q?.score || 0) + ' 分';
      return (
        '<span style="color:' +
        COLORS[i] +
        '">P' +
        (i + 1) +
        ' <b>' +
        esc(p.id === session.id ? '你' : p.name) +
        '</b> ' +
        esc(touchLayout.matches && s.players.length > 2 ? count.replaceAll(' ', '') : count) +
        '</span>'
      );
    })
    .join('');
  if (lastScore !== info) {
    $('score').classList.toggle('crowded', s.players.length > 2);
    $('score').innerHTML = info;
    lastScore = info;
  }
  skillLabel(s, a);
}
function skillLabel(s, a) {
  const label = !a ? '觀戰中' : a.cool > 0 ? Math.ceil(a.cool) + ' 秒' : skillFor(s.mode, a.car)[0];
  if (lastKey !== label) {
    $('skill').textContent = label;
    $('keySkill').textContent = a ? 'E　' + label : label;
    for (const e of [$('skill'), $('keySkill')]) e.disabled = !a || a.cool > 0;
    lastKey = label;
  }
}
const canvas = $('track');
const touchLayout = window.matchMedia('(pointer: coarse), (max-width: 700px)');
let raceCenter = null,
  overview = false,
  viewport = null,
  lastRadar = -Infinity;
function toggleView() {
  overview = !overview;
  const target = overview ? '跟車' : '全場';
  $('viewToggle').textContent = target;
  $('viewToggle').setAttribute('aria-label', '切換至' + target + '視角');
  lastRadar = -Infinity;
}
function measureTrack() {
  if (lastScreen !== 'race') return;
  if (!touchLayout.matches) {
    // Retain the original full-field desktop layout and rendering budget.
    viewport = { width: W, height: H };
    if (canvas.width !== W * 1.5) canvas.width = W * 1.5;
    if (canvas.height !== H * 1.5) canvas.height = H * 1.5;
    return;
  }
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  viewport = { width, height };
  const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2300000 / (width * height)));
  const w = Math.round(width * dpr),
    h = Math.round(height * dpr);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
}
function drawTrack(s, t, dt) {
  if (!viewport) return;
  const { width, height } = viewport;
  const phone = touchLayout.matches;
  const racing = s.mode === RACE;
  const driver = racing
    ? active(s, session.id) || standings(s.game).find((a) => !a.locked)
    : phone && (active(s, session.id) || (s.mode === 1 && s.game.cars[0]));
  const focus = driver && !overview && (positions.get(driver.id) || driver);
  const view = racing
    ? raceCamera(width, height, focus, driver, phone, raceCenter, dt)
    : camera(width, height, focus);
  if (racing) raceCenter = view;
  const c = canvas.getContext('2d');
  c.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (!focus) c.clearRect(0, 0, width, height);
  c.save();
  c.scale(view.scale, view.scale);
  c.translate(-view.x, -view.y);
  if (!focus && (phone || racing)) {
    c.beginPath();
    c.rect(0, 0, racing ? TRACK_W : W, racing ? TRACK_H : H);
    c.clip();
  }
  scene(c, s, session.id, t / 1000, talk, positions, !!focus);
  c.restore();
  if (phone || racing) {
    const goal = racing ? null : waypoint(s, driver);
    if (focus && !s.game.stop) drawMarker(c, view, goal, focus);
    if (t - lastRadar >= 65) {
      radar($('radar'), s, session.id, view, goal, positions);
      lastRadar = t;
    }
  }
  if (racing) instruments(c, s, session.id, width, height, phone, $('radar'));
  else announcement(c, s, width, height);
}
let simTime = performance.now(),
  lastFrame = simTime,
  remain = 0;
function simulate() {
  const t = performance.now();
  remain += Math.min((t - simTime) / 1000, 0.18);
  simTime = t;
  while (remain >= STEP) {
    session.tick();
    remain -= STEP;
  }
}
function draw(t) {
  requestAnimationFrame(draw);
  const dt = Math.min((t - lastFrame) / 1000, 0.1);
  lastFrame = t;
  simulate();
  if (lastScreen === 'entry') {
    if (drawGarage || (myCar >= 9 && t - lastCarTime > 56)) {
      showroom($('display'), myCar, t / 1000);
      drawGarage = false;
      lastCarTime = t;
    }
    return;
  }
  if (lastScreen !== 'race') return;
  const s = session.s,
    g = s.game;
  if (!session.owns) {
    // Interpolate snapshots at display rate, with bounded extrapolation during jitter.
    const delay = Math.min(0.12, (t - session.since) / 1000);
    for (const c of g.cars) {
      let p = positions.get(c.id);
      if (!p || dist(p, c) > 110 || g.wait) positions.set(c.id, (p = { x: c.x, y: c.y, a: c.a }));
      const k = 1 - Math.exp(-dt * (c.id === session.id ? 31 : 23));
      p.x += (c.x + c.vx * delay - p.x) * k;
      p.y += (c.y + c.vy * delay - p.y) * k;
      p.a += angle(c.a - p.a) * k;
      // Smooth only the pose between host snapshots. Never predict a score or a collision.
      if (CARS[c.car].runner) p.poseAge = g.stop || g.wait ? 0 : Math.max(0, delay);
    }
  }
  drawTrack(s, t, dt);
  hud(s, t / 1000);
}
function resize() {
  if (lastScreen === 'race') {
    measureTrack();
    return;
  }
  backdrop($('asphalt'));
  drawGarage = true;
  if (lastScreen === 'lobby') lobby(session.s);
  if (activeDialog === 'cars') paintGarage();
}
async function init() {
  if (silent) qa('[data-do=audio]')[0].innerHTML = icon('off');
  canvas.width = W * 1.5;
  canvas.height = H * 1.5;
  window.addEventListener('resize', resize);
  new ResizeObserver(measureTrack).observe(canvas);
  touchLayout.addEventListener('change', () => {
    clearControls();
    measureTrack();
  });
  show('entry');
  setCar(myCar);
  resize();
  requestAnimationFrame(draw);
  setInterval(() => {
    if (document.hidden) simulate();
  }, 80);
  const loaded = await session.restore(invitation);
  if (!loaded && invitation) {
    document.querySelector('[data-do=join]').innerHTML = icon('team') + '加入 ' + invitation + ' 號房';
    notify('已帶入房號 ' + invitation + '，填好暱稱後按加入房間');
  }
}
init();
