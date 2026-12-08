/** 真實 Chrome、桌機與手機尺寸煙霧測試；連線傳輸另由 room.test.mjs 驗證。 */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join,extname,sep} from 'node:path';
import {createServer} from 'node:http';
import {setTimeout as delay} from 'node:timers/promises';
const root=resolve(import.meta.dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.svg':'image/svg+xml','.css':'text/css','.webp':'image/webp','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{
  const u=new URL(req.url,'http://localhost');const file=resolve(root,'.'+(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname));
  if(!file.startsWith(root+sep))throw Error('bad path');
  res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));
}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const profile=await mkdtemp(join(tmpdir(),'banana-chrome-'));
const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless','--no-sandbox','--disable-dev-shm-usage','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank']);
let diagnostic='',browserError,ws;chrome.stderr.on('data',d=>diagnostic+=d);chrome.on('error',e=>browserError=e);
const closed=new Promise(r=>chrome.once('close',r));
try{
  let port;for(let i=0;i<300&&!port;i++){if(browserError)throw browserError;port=await readFile(join(profile,'DevToolsActivePort'),'utf8').then(s=>+s.split('\n')[0],()=>null);if(!port)await delay(100);}
  assert.ok(port,'Chrome startup failed: '+diagnostic);
  const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
  let seq=0;const pending=new Map(),exceptions=[];ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown')exceptions.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}};
  const call=(method,params={})=>new Promise((r,j)=>{const id=++seq;pending.set(id,{resolve:r,reject:j});ws.send(JSON.stringify({id,method,params}));});
  const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
  await call('Runtime.enable');await call('Page.enable');await call('Network.enable');await call('Network.setBlockedURLs',{urls:['https://cdn.jsdelivr.net/*']});
  const origin='http://127.0.0.1:'+server.address().port;
  const address=origin+'/banana-color/index.html';
  for(const [width,height] of [[1440,900],[390,844],[844,390]]){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});
    await call('Page.navigate',{url:origin+(width===1440?'/mystery-duo/index.html':'/index.html')});
    let centerReady=false;
    for(let i=0;i<100;i++){try{if(await evaluate("!!document.querySelector('.game-banana-color img')")){centerReady=true;break}}catch{}await delay(100);}
    assert.ok(centerReady,'Game center or retired link did not load');
    assert.equal(await evaluate(`(async()=>{
      const image=document.querySelector('.game-banana-color img');
      image.loading='eager';await image.decode();
      if(image.naturalWidth!==640||image.naturalHeight!==960)throw Error('Incorrect cover');
      if(document.querySelector('.game-mystery-duo'))throw Error('Retired game is still listed');
      const search=document.getElementById('game-search');
      search.value='午夜奇物館';search.dispatchEvent(new Event('input'));
      if(document.querySelector('.game-card'))throw Error('Retired game found by search');
      return 'PASS';
    })()`),'PASS');
    console.log('PASS: game center artwork and retired game '+width);
    const {identifier}=await call('Page.addScriptToEvaluateOnNewDocument',{source:'sessionStorage.clear();let rngState=2;Math.random=()=>{rngState=(1664525*rngState+1013904223)>>>0;return rngState/4294967296;};'});
    await call('Page.navigate',{url:address+'?qa='+width});
    let ready=false;for(let i=0;i<100;i++){try{if(await evaluate("document.getElementById('seats')?.options.length===9")){ready=true;break}}catch{}await delay(100);}
    assert.ok(ready,'app not initialized '+JSON.stringify(exceptions));await call('Page.removeScriptToEvaluateOnNewDocument',{identifier});
    const result=await evaluate(`(async()=>{
      const $=id=>document.getElementById(id);const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
      const hero=document.querySelector('.hero-illustration');
      await hero.decode();
      assert(hero.naturalWidth===720&&hero.naturalHeight===900,'game-specific hero artwork missing');
      assert(hero.getBoundingClientRect().width>0&&!document.querySelector('.hero-card'),'old or hidden hero artwork');
      assert(document.documentElement.scrollWidth<=innerWidth+1,'lobby overflow');
      assert(!$('swap')&&!$('pass'),'Removed rules must not appear in settings');
      const art=['cover','dealer','table','card-back',...['papaya','banana','leaf','river','wild'].map(c=>'face-'+c),...['draw2','reverse','skip','wild','draw4'].map(k=>'symbol-'+k),...['forest','gold','ivory','red','blue','leaf'].map(k=>'button-'+k)];
      await Promise.all(art.map(name=>{const i=new Image();i.src='./art/v104/'+name+'.webp';return i.decode();}));
      assert(getComputedStyle($('host')).borderImageSource.includes('button-forest.webp'),'host must use illustrated skin');
      assert(getComputedStyle($('solo')).borderImageSource.includes('button-gold.webp'),'solo must use illustrated skin');
      assert(getComputedStyle($('seats')).borderImageSource.includes('button-ivory.webp'),'select must use illustrated skin');
      assert(getComputedStyle($('audio')).borderImageSource.includes('button-forest.webp'),'header action skin missing');
      $('solo').click();assert(!$('game').hidden,'game not opened');
      assert($('hand').children.length===7,'wrong initial cards');
      assert($('opponents').children.length===3,'wrong AI seats');
      assert(document.documentElement.scrollWidth<=innerWidth+1,'page overflow');
      await Promise.all([...$('hand').querySelectorAll('img')].map(i=>i.decode()));
      assert([...$('hand').children].every(c=>c.querySelector('.card-face')?.naturalWidth===280&&c.querySelector('.card-index-bottom')),'painted card face missing');
      assert(!$('hand').querySelector('.card-footer,.card-portrait,.card-mark'),'old labels or pasted portraits remain');
      assert(!$('hand').querySelector('[data-kind=shield]'),'retired card still visible');
      assert($('deck-count').textContent.includes('71 張'),'expected 100-card deck');
      assert(getComputedStyle(document.querySelector('.table-area')).backgroundImage.includes('table.webp'),'painted table missing');
      assert($('draw').querySelector('img').naturalWidth===320,'painted card back missing');
      assert($('discard-layers').children.length===1,'opening card must be on the table');
      assert(!$('discard').classList.contains('pile-arrival'),'opening card must not replay animation');
      const pileX=$('discard').getBoundingClientRect().x;
      const opening=$('discard-layers').firstElementChild.dataset.card;
      const wild=$('hand').querySelector('.legal[data-color=wild]');
      assert(wild,'seeded test requires a wild card');const played=wild.dataset.card;wild.click();
      assert($('choice-dialog').open,'wild selection must show');
      assert($('choices').children.length===4,'four color options expected');
      await Promise.all([...$('choices').querySelectorAll('img')].map(i=>i.decode()));
      assert([...$('choices').children].every(b=>b.querySelector('.choice-card-preview')?.naturalWidth===280&&getComputedStyle(b).borderImageSource.includes('/button-')),'color selection art missing');
      $('choices').querySelector('[data-color=leaf]').click();
      assert($('discard-layers').children.length===2,'played card vanished instead of joining the table');
      assert($('discard-layers').firstElementChild.dataset.card===opening,'opening card disappeared');
      assert($('discard-layers').lastElementChild.dataset.card===played&&$('discard-layers').lastElementChild.classList.contains('pile-top'),'latest card is not the top');
      assert($('pile-count').textContent.includes('2 張'),'discard count is wrong');
      assert($('discard').getBoundingClientRect().x===pileX,'pile shifts horizontally');
      const top=$('discard-layers').lastElementChild;
      assert(getComputedStyle(top).position==='absolute','cards must physically overlap');
      assert($('discard').classList.contains('pile-arrival'),'new play has no landing effect');
      assert(getComputedStyle(top).animationName==='pile-land','landing animation not active');
      assert($('latest-player').textContent==='你','latest player incorrect');
      assert($('active-color').textContent.includes('嫩葉綠'),'wild color not shown');
      $('reactions').querySelector('button').click();assert(!$('reaction-bubble').hidden,'reaction did not show');
      assert($('reaction-bubble').textContent.includes('接得住'),'wrong reaction');
      assert($('discard-layers').lastElementChild===top,'reaction recreated or reanimated top card');
      assert(document.documentElement.scrollWidth<=innerWidth+1,'game overflow');
      return [...$('discard-layers').children].map(c=>c.dataset.card);
    })()`);
    assert.equal(result.length,2);console.log('PASS: Chrome '+width+'x'+height+' raster artwork, skins, wild color choice, physical discard pile, reactions, layout');
    await call('Page.reload');ready=false;
    for(let i=0;i<100;i++){try{if(await evaluate("document.getElementById('game')&&!document.getElementById('game').hidden")){ready=true;break}}catch{}await delay(100);}
    assert.ok(ready,'round did not restore on refresh');
    const refreshed=await evaluate("[...document.getElementById('discard-layers').children].map(c=>c.dataset.card)");
    assert.deepEqual(refreshed.slice(0,result.length),result,'same-tab refresh lost public discard cards');
    assert.equal(await evaluate("document.getElementById('discard').classList.contains('pile-arrival')"),false,'reload replayed stale landing');
    console.log('PASS: same-tab refresh restores round and discard order '+width);
    // A thick pile must remain the same size on all viewports, preserving actual
    // public count and top card. Move real cards from the draw deck in this fixture.
    const fixture=await evaluate(`(()=>{
      const key='sanmao-banana-session-r1',save=JSON.parse(sessionStorage.getItem(key)),state=save.state;
      const skipIndex=state.deck.findIndex(c=>c.kind==='skip');
      if(skipIndex<0)throw Error('Fixture expected a PASS in the draw deck');
      const skip=state.deck.splice(skipIndex,1)[0];
      state.pile.push(...state.deck.splice(0,27),skip);state.color=skip.color;
      state.last={player:state.players[0].id,card:skip,at:Date.now()};
      const count=state.pile.length;
      state.rules.seconds=0;state.turn=0;state.pending=null;state.drawnId=null;
      sessionStorage.setItem(key,JSON.stringify(save));
      return {count,ids:state.pile.slice(-6).map(c=>c.id)};
    })()`);
    await call('Page.reload');ready=false;
    for(let i=0;i<100;i++){try{if(await evaluate("document.getElementById('game')&&!document.getElementById('game').hidden")){ready=true;break}}catch{}await delay(100);}
    assert.ok(ready,'thick pile fixture failed to restore');
    const thick=await evaluate(`(()=>{
      const root=document.getElementById('discard'),layers=document.getElementById('discard-layers'),cards=[...layers.children];
      const card=cards.at(-1),pass=card.querySelector('.card-pass'),box=card.getBoundingClientRect(),label=pass?.getBoundingClientRect();
      return {ids:cards.map(c=>c.dataset.card),count:document.getElementById('pile-count').textContent,
        top:cards.at(-1).classList.contains('pile-top'),pass:pass?.textContent,passInside:!!label&&label.x>=box.x&&label.right<=box.right&&label.y>=box.y&&label.bottom<=box.bottom,noScroll:root.scrollWidth<=root.clientWidth+1,
        pageFit:document.documentElement.scrollWidth<=innerWidth+1,animation:root.classList.contains('pile-arrival'),pileWidth:root.clientWidth,pileScrollWidth:root.scrollWidth,pageWidth:document.documentElement.scrollWidth,viewport:innerWidth};
    })()`);
    assert.deepEqual(thick.ids,fixture.ids);
    assert.equal(thick.count,'桌上 '+fixture.count+' 張');assert.ok(thick.top,'thick pile top not highlighted');assert.equal(thick.pass,'PASS','skip card needs PASS lettering inside the card');assert.ok(thick.passInside,'PASS text outside card');assert.ok(thick.noScroll,'thick pile horizontal overflow '+JSON.stringify(thick));assert.ok(thick.pageFit,'viewport overflow '+JSON.stringify(thick));assert.ok(!thick.animation,'thick pile restore replayed an animation');
    console.log('PASS: '+fixture.count+' cards represented by a fixed six-layer stack '+width);
  }
  assert.deepEqual(exceptions,[]);
}finally{ws?.close();chrome.kill();await closed;server.close();await rm(profile,{recursive:true,force:true});}

