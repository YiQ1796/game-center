import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';

const root = resolve(import.meta.dirname, '..');
const read = (name) => readFileSync(resolve(root, name), 'utf8');
const html = read('index.html');
const source = read('assets/games.js');
const context = {window: {}};
vm.runInNewContext(source, context, { timeout: 1000 });
const games = Array.from(context.window.SANMAO_GAMES || []);
const expected = new Map([
  ['wealth-empire', 'https://yiq1796.github.io/Wealth_Empire/v20/'],
  ['big-two', 'https://yiq1796.github.io/BigTwo_Web/'],
  ['rummikub', 'https://yiq1796.github.io/Rummikub_Web/'],
  ['aqua-world', 'https://yiq1796.github.io/game-center/aqua-world/'],
  ['one-a-two-b', 'https://yiq1796.github.io/game-center/one-a-two-b/'],
  ['stack-battle', 'https://yiq1796.github.io/game-center/stack-battle/'],
  ['orchard-survival', 'https://yiq1796.github.io/game-center/orchard-survival/'],
  ['knowledge-arena', 'https://yiq1796.github.io/game-center/knowledge-arena/?v=140'],
  ['parking-party', 'https://yiq1796.github.io/game-center/parking-party/?v=011r2'],
  ['banana-color', 'https://yiq1796.github.io/game-center/banana-color/?v=106'],
]);
assert.equal(games.length, expected.size, 'Expected one card per game');
const approvedGames = new Set(['big-two', 'rummikub', 'one-a-two-b']);
for (const game of games) {
  if (approvedGames.has(game.id)) assert.equal(game.status, 'available', `${game.id} must show 立即進入`);
}
assert.equal(games.find(game => game.id === 'aqua-world').status, 'beta', 'Aquarium remains a trial');
assert.equal(new Set(games.map(game => game.id)).size, expected.size, 'Game IDs must be unique');
for (const game of games) {
  assert.equal(game.url, expected.get(game.id), `Incorrect game link: ${game.id}`);
  assert.ok(game.url.startsWith('https://yiq1796.github.io/'), 'Only approved game domains allowed');
  if (game.visualType === 'rummikub-illustration') {
    assert.equal(game.id, 'rummikub', 'Only Rummikub should use DOM tile artwork');
    assert.equal(game.status, 'available', 'Rummikub passed user acceptance');
    assert.ok(existsSync(resolve(root, 'assets/hero-clubhouse.webp')), 'Missing full-size approved monkey artwork');
  } else if (game.id === 'aqua-world') {
    assert.equal(game.image, 'assets/aqua-world-sanmao-cover-v1.webp');
    assert.match(game.imageAlt, /猴三毛/);
    assert.equal(game.status, 'beta', 'Aqua World is a solo trial');
    assert.match(read('aqua-world/index.html'), /水族世界 Aqua World/);
    assert.equal(JSON.parse(read('aqua-world/build-info.json')).mode, 'solo-trial');
    assert.ok(existsSync(resolve(root, game.image)), 'Missing aquarium cover');
  } else if (game.id === 'one-a-two-b') {
    assert.equal(game.image, 'assets/one-a-two-b-sanmao-cover-v1.webp');
    assert.match(game.imageAlt, /猴三毛/);
    assert.equal(game.status, 'available', '1A2B passed user acceptance');
    assert.ok(existsSync(resolve(root, game.image)), 'Missing 1A2B cover');
  } else if (game.id === 'orchard-survival') {
    assert.equal(game.status, 'beta');
    assert.equal(game.image, 'orchard-survival/art/orchard-cover.webp');
    assert.ok(existsSync(resolve(root, game.image)), 'Orchard mascot is missing');
    assert.match(read('orchard-survival/index.html'), /data-build="0\.8\.3"/);
  } else if (game.id === 'knowledge-arena') {
    assert.equal(game.status, 'beta');
    assert.equal(game.image, 'knowledge-arena/knowledge-cover.webp');
    assert.ok(existsSync(resolve(root,game.image)));
    assert.ok(existsSync(resolve(root,'knowledge-arena/art/academy-scholar.webp')));
    assert.match(read('knowledge-arena/index.html'), /KA-140/);
    assert.equal(JSON.parse(read('knowledge-arena/build-info.json')).build,'KA-140');
    for(const file of ['app.mjs','audio-director.mjs','audio/cue-timing.mjs','mobile-viewport.mjs','series-stats.mjs','question-corrections-110.mjs','result-summary.mjs','core.mjs','reactions.mjs','avatar-motion.mjs','reaction-art.mjs','taunt-effects.mjs','taunt-props.mjs','victory-effects.mjs','arena-questions-140.mjs','arena-questions-120.mjs','arena-question-data-120.mjs','arena-questions-110.mjs','arena-question-data-110.mjs','question-families.mjs','arena-questions-090.mjs','arena-question-data-090.mjs','skins.mjs','questions.mjs','question-bank.mjs','question-data.mjs','expanded-questions.mjs','expanded-question-data.mjs','peer-room.mjs','relay-transport.mjs']) execFileSync(process.execPath,['--check',resolve(root,'knowledge-arena',file)]);
  } else if (game.id === 'parking-party') {
    assert.equal(game.status, 'beta');
    assert.equal(game.image, 'assets/parking-party-sanmao-cover-v1.webp');
    assert.ok(existsSync(resolve(root,game.image)));
    assert.match(read('parking-party/index.html'), /PP-0\.1\.1-r2/);
    execFileSync(process.execPath, ['--test',resolve(root,'parking-party/core.test.mjs')], {cwd:root,stdio:'inherit'});
  } else if (game.id === 'banana-color') {
    assert.equal(game.status, 'beta');
    assert.equal(game.image, 'banana-color/art/v104/cover.webp');
    const artDir='banana-color/art/v104/';
    const manifest=JSON.parse(read(artDir+'manifest.json'));
    assert.equal(manifest.build,'BC-R1.0.6');
    const expectedArt=['cover','dealer','table','card-back',...['papaya','banana','leaf','river','wild'].map(c=>'face-'+c),...['draw2','reverse','skip','wild','draw4'].map(k=>'symbol-'+k),...['forest','gold','ivory','red','blue','leaf'].map(k=>'button-'+k)];
    assert.equal(Object.keys(manifest.assets).length,expectedArt.length);
    for (const name of expectedArt) {
      const file=name+'.webp',data=readFileSync(resolve(root,artDir+file));
      assert.equal(data.subarray(0,4).toString(),'RIFF','Not a raster WebP: '+file);
      assert.equal(data.subarray(8,12).toString(),'WEBP');
      assert.equal(data.length,manifest.assets[file].bytes);
      assert.ok(data.length>5000,'Artwork unexpectedly small: '+file);
    }
    assert.match(read('banana-color/index.html'), /class="hero-illustration" src="\.\/art\/v104\/dealer\.webp"/);
    assert.match(read('banana-color/index.html'), /BC-R1\.0\.6 · 疊牌桌版/);
    assert.ok(!read('banana-color/index.html').includes('class="hero-card'), 'Old hero artwork remains');
    assert.ok(!read('banana-color/app.mjs').includes('card-footer'), 'Card bottom text must be removed');
    assert.ok(!read('banana-color/app.mjs').includes('sanmao-full-body.webp'), 'Old generic mascot pasted on cards');
    assert.ok(!read('banana-color/game.css').includes('.card-portrait'), 'Old card render CSS remains');
    assert.match(read('banana-color/engine.mjs'), /discardPile:s\.pile\.map/);
    assert.ok(!existsSync(resolve(root,artDir+'symbol-shield.webp')));
    assert.ok(!read('banana-color/index.html').includes('蕉盾'));
    assert.ok(!read('assets/games.js').includes('蕉盾'));
    assert.match(read('banana-color/app.mjs'), /'card-pass','PASS'/);
    assert.match(read('banana-color/index.html'), /class="discard-stack"/);
    assert.ok(!read('banana-color/index.html').includes('discard-rail'));
    assert.ok(!/id="(?:swap|pass)"/.test(read('banana-color/index.html')));
    assert.ok(!/s\.rules\.(?:swap|pass)\b/.test(read('banana-color/engine.mjs')));
    for (const file of ['app.mjs','engine.mjs','room.mjs','smoke.mjs']) execFileSync(process.execPath,['--check',resolve(root,'banana-color',file)]);
  } else if (game.id === 'stack-battle') {
    assert.equal(game.status, 'beta');
    assert.equal(game.name, '方塊派對');
    assert.equal(game.image, 'assets/block-party-sanmao-cover-v1.webp');
    assert.match(game.imageAlt, /猴三毛/);
    assert.match(read('stack-battle/index.html'), /猴三毛方塊對戰/); // 遊戲本體名稱保留，首頁只更名卡片
    assert.ok(existsSync(resolve(root, game.image)), 'Block Party cover missing');
  } else {
    assert.match(game.image, /^assets\/[\w-]+\.webp$/, 'Image path invalid');
    assert.ok(existsSync(resolve(root, game.image)), `Missing ${game.image}`);
  }
}
assert.match(html, /猴三毛遊戲中心/);
assert.match(html, /https:\/\/yiq1796\.github\.io\/game-center\//);
assert.match(html, /V0\.20\.2/);
assert.ok(!games.some(game => game.id === 'mystery-duo'), 'Retired game must not be listed');
assert.ok(!html.includes('午夜奇物館'), 'Retired game must not be advertised');
assert.match(read('mystery-duo/index.html'), /http-equiv="refresh" content="0;url=\.\.\/#games"/);
assert.ok(!html.includes('utm_source='), 'Do not include tracking parameters');
const styleSource = read('assets/site.css');
const uiSource = read('assets/site.js');
assert.ok(!uiSource.includes('mystery-cabinet'), 'Retired game renderer must be removed');
assert.ok(!styleSource.includes('.mystery-showcase'), 'Retired game cover styles must be removed');
assert.ok(uiSource.includes("game.status === 'beta' ? '進入測試版 →' : '立即進入 →'"), 'Card buttons must follow approved game status');
assert.ok(styleSource.includes('.rummikub-showcase'), 'Rummikub illustration styles missing');
assert.ok(styleSource.includes('.game-stack-battle'), 'Block Party cover layout missing');
assert.ok(!uiSource.includes('stack-battle-showcase'), 'Old block avatar/render must be disabled');
assert.ok(!styleSource.includes('.stack-battle-showcase'), 'Old block CSS must be removed');
assert.ok(!styleSource.includes('.game-one-a-two-b .game-entry{'), '1A2B must use shared orange entry button');
assert.ok(styleSource.includes('background:var(--orange)'), 'Shared orange button missing');
assert.ok(uiSource.includes("rummikub-showcase"), 'Rummikub illustration render missing');
assert.ok(styleSource.includes('.game-aqua-world'), 'Aqua World image card styles missing');
assert.ok(!uiSource.includes('aqua-world-showcase'), 'Old Aqua World placeholder render remains');
assert.ok(!uiSource.includes('rummikub-mascot'), 'Old small avatar render must be disabled');
for(const path of ['assets/mascot-logo.webp','assets/hero-clubhouse.webp','assets/club-welcome.webp']){
 assert.ok(existsSync(resolve(root, path)), `Missing ${path}`);
}
console.log('Game center structural tests PASS (links, artwork, scripts, version)');
execFileSync(process.execPath,[resolve(root,'banana-color/engine.test.mjs')],{cwd:root,stdio:'inherit'});
execFileSync(process.execPath,[resolve(root,'banana-color/room.test.mjs')],{cwd:root,stdio:'inherit'});
await import('../banana-color/smoke.mjs');
assert.ok(styleSource.includes('.game-one-a-two-b'), '1A2B image card styles missing');
assert.ok(!uiSource.includes('one-a-two-b-showcase'), 'Old 1A2B placeholder render remains');
assert.ok(uiSource.includes('game-illustration'), 'Shared image renderer missing');
execFileSync(process.execPath, [resolve(root,'scripts/test-knowledge-arena-audio.mjs')], {cwd:root,stdio:'inherit'});
execFileSync(process.execPath, [resolve(root,'scripts/test-knowledge-arena-bank.mjs')], {cwd:root,stdio:'inherit'});
execFileSync(process.execPath, [resolve(root,'scripts/test-knowledge-arena-skins.mjs')], {cwd:root,stdio:'inherit'});
execFileSync(process.execPath, [resolve(root,'scripts/test-knowledge-arena-core.mjs')], {cwd:root,stdio:'inherit'});
execFileSync(process.execPath, ['--experimental-vm-modules',resolve(root,'scripts/test-knowledge-arena-duel.mjs')], {cwd:root,stdio:'inherit'});
execFileSync(process.execPath, [resolve(root,'scripts/test-knowledge-arena-motion.mjs')], {cwd:root,stdio:'inherit'});
execFileSync(process.execPath, [resolve(root,'scripts/test-knowledge-arena-reactions.mjs')], {cwd:root,stdio:'inherit'});
execFileSync(process.execPath, [resolve(root,'scripts/test-knowledge-arena-art.mjs')], {cwd:root,stdio:'inherit'});
await import('./smoke-knowledge-arena.mjs');
await import('./verify-one-a-two-b.mjs');
execFileSync(process.execPath, ['--test', resolve(root, 'scripts/test-stack-battle.mjs')], { stdio: 'inherit' });
// Prepare the assets served by Pages and exercise the current aquarium before upload.
await import('./prepare-aqua-world.mjs');
execFileSync(process.execPath, ['--test', resolve(root, 'scripts/test-aqua-world.mjs')], { stdio: 'inherit' });
await import('./smoke-aqua-world.mjs');

execFileSync(process.execPath, ['--test', resolve(root, 'scripts/test-orchard.mjs')], { stdio: 'inherit' });
for (const name of ['content', 'advancement', 'sockets', 'arena', 'scene', 'squad', 'game', 'actors', 'garden', 'fitting-stage', 'radar', 'spells']) {
  execFileSync(process.execPath, ['--check', resolve(root, 'orchard-survival', name + '.mjs')]);
}

await import('./smoke-orchard.mjs');


