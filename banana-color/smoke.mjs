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
      if(image.naturalWidth!==540||image.naturalHeight!==820)throw Error('Incorrect cover');
      if(document.querySelector('.game-mystery-duo'))throw Error('Retired game is still listed');
      const search=document.getElementById('game-search');
      search.value='午夜奇物館';search.dispatchEvent(new Event('input'));
      if(document.querySelector('.game-card'))throw Error('Retired game found by search');
      return 'PASS';
    })()`),'PASS');
    console.log('PASS: game center artwork and retired game '+width);
    const {identifier}=await call('Page.addScriptToEvaluateOnNewDocument',{source:'sessionStorage.clear();'});
    await call('Page.navigate',{url:address+'?qa='+width});
    let ready=false;for(let i=0;i<100;i++){try{if(await evaluate("document.getElementById('seats')?.options.length===9")){ready=true;break}}catch{}await delay(100);}
    assert.ok(ready,'app not initialized '+JSON.stringify(exceptions));await call('Page.removeScriptToEvaluateOnNewDocument',{identifier});
    const result=await evaluate(`(async()=>{
      const $=id=>document.getElementById(id);const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
      const hero=document.querySelector('.hero-illustration');
      await hero.decode();
      assert(hero.naturalWidth===830&&hero.naturalHeight===570,'game-specific hero artwork missing');
      assert(hero.getBoundingClientRect().width>0&&!document.querySelector('.hero-card'),'old or hidden hero artwork');
      assert(document.documentElement.scrollWidth<=innerWidth+1,'lobby overflow');
      $('solo').click();assert(!$('game').hidden,'game not opened');
      assert($('hand').children.length===7,'wrong initial cards');
      assert($('opponents').children.length===3,'wrong AI seats');
      assert(document.documentElement.scrollWidth<=innerWidth+1,'page overflow');
      await Promise.all([...$('hand').querySelectorAll('img')].map(i=>i.decode()));
      assert([...$('hand').querySelectorAll('img')].every(i=>i.naturalWidth===321),'monkey card portrait missing');
      const first=$('hand').querySelector('.legal');if(first){first.click();if($('choice-dialog').open)$('choices').querySelector('button').click();}else $('draw').click();
      $('reactions').querySelector('button').click();assert(!$('reaction-bubble').hidden,'reaction did not show');
      assert($('reaction-bubble').textContent.includes('接得住'),'wrong reaction');
      assert(document.documentElement.scrollWidth<=innerWidth+1,'game overflow');
      return 'PASS';
    })()`);
    assert.equal(result,'PASS');console.log('PASS: Chrome '+width+'x'+height+' card artwork, solo operation, reactions, layout');
    await call('Page.reload');ready=false;
    for(let i=0;i<100;i++){try{if(await evaluate("document.getElementById('game')&&!document.getElementById('game').hidden")){ready=true;break}}catch{}await delay(100);}
    assert.ok(ready,'round did not restore on refresh');console.log('PASS: same-tab refresh restores round '+width);
  }
  assert.deepEqual(exceptions,[]);
}finally{ws?.close();chrome.kill();await closed;server.close();await rm(profile,{recursive:true,force:true});}
