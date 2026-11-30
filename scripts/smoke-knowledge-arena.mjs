import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join,extname,sep} from 'node:path';
import {createServer} from 'node:http';
import {setTimeout as delay} from 'node:timers/promises';
import {QUESTIONS as TEST_BANK} from '../knowledge-arena/questions.mjs';

const root=resolve(import.meta.dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
  try{
    const pathname=new URL(req.url,'http://localhost').pathname;
    if(!/^\/(knowledge-arena|orchard-survival\/art)\//.test(pathname))throw new Error('invalid path');
    const file=resolve(root,'.'+pathname);
    if(!file.startsWith(root+sep))throw Error('invalid path');
    const bytes=await readFile(file);
    res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(bytes);
  }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const profile=await mkdtemp(join(tmpdir(),'quiz-chrome-'));
const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless','--no-sandbox','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank']);
let diagnostic='',browserError;chrome.stderr.on('data',d=>{diagnostic+=d;});chrome.on('error',e=>{browserError=e;});
const closed=new Promise(r=>chrome.once('close',r));let ws;
async function exercise(expectCorrect){
  const el=id=>document.getElementById(id);
  const expect=(value,msg)=>{if(!value)throw Error(msg);};
  const until=async(test,msg,timeout=10000)=>{
    const deadline=performance.now()+timeout;
    do{if(test())return;await new Promise(r=>setTimeout(r,35));}while(performance.now()<deadline);
    throw Error(msg);
  };
  const {SKINS}=await import('./skins.mjs?v=070');
  const {QUESTIONS}=await import('./questions.mjs?v=060');
  expect(SKINS.length===8,'skin catalogue missing');
  expect(QUESTIONS.length===2008&&el('bank-count').textContent==='2,008 題','expanded bank not loaded');
  expect(el('category-count').textContent.startsWith('34'),'new categories not loaded');
  expect(el('skin-list').children.length===8,'shop does not show all eight skins');
  await Promise.all(SKINS.map(async skin=>{
    const img=new Image();img.src=new URL(skin.asset,location.href).href;await img.decode();
    expect(img.naturalWidth>0&&img.naturalHeight>0,'missing '+skin.id);
    expect(!skin.sheet&&img.naturalWidth===400&&img.naturalHeight===512,'academic portrait must be a complete image');
  }));
  const images=[...document.querySelectorAll('img.game-icon')];
  await Promise.all(images.map(img=>img.decode()));
  expect(images.length>=6&&images.every(i=>i.naturalWidth===160),'illustrated UI icons not rendered');
  const bg=new Image();bg.src='./art/academy-hall.webp';await bg.decode();
  expect(bg.naturalWidth===1600&&getComputedStyle(document.body).backgroundImage.includes('academy-hall.webp'),'reading hall background missing');
  const button=document.querySelector('[data-skin-action="ranger"]');if(!button.disabled)button.click();
  expect(el('current-skin').textContent==='考古研究員','skin switch failed');
  const balance=el('coins').textContent;
  expect(el('win-reward').textContent.includes('+40'),'free-play reward missing');
  el('bot').click();
  expect(el('arena').hidden===false&&el('collection-panel').hidden===true,'battle screen not exclusive');
  expect(el('coins').textContent===balance,'admission charged');
  const art=id=>el(id).querySelector('.battle-costume'),bubble=id=>el(id).querySelector('.avatar-speech');
  expect(art('p0').dataset.skin==='ranger'&&art('p1').dataset.skin==='scholar','two actual skins not shown');
  expect(getComputedStyle(art('p0')).backgroundImage.includes('academy-archaeologist.webp'),'wrong character illustration');
  expect(getComputedStyle(art('p0')).backgroundSize==='contain','full-body portrait cropped');
  for(const id of ['p0','p1']){
    const r=art(id).getBoundingClientRect();expect(r.width>=50&&r.height>=35&&r.left>=-1&&r.right<=innerWidth+1,'costume not visible on screen');
    expect(bubble(id).textContent.length>0,'no character speech');
    expect(parseFloat(getComputedStyle(bubble(id)).fontSize)>=14,'speech still too small');
    expect(bubble(id).getBoundingClientRect().height>=53,'speech bubble too small');
  }
  expect(el('question-card').getBoundingClientRect().right<=innerWidth+1,'question card extends beyond screen');
  el('taunt').click();
  expect(bubble('p0').classList.contains('taunting'),'taunt did not emanate from player');
  const ticket=el('taunt-layer').querySelector('.taunt-ticket');
  expect(!!ticket,'taunt must create illustrated ticket');
  await ticket.decode();
  const start=getComputedStyle(ticket).transform;
  await new Promise(r=>setTimeout(r,210));
  expect(ticket.naturalWidth===160&&start!==getComputedStyle(ticket).transform,'taunt ticket did not move');
  expect(getComputedStyle(bubble('p0')).animationName.includes('taunt-bubble'),'comic speech effect missing');
  const prompt=el('question-body').textContent,question=QUESTIONS.find(q=>q.prompt===prompt);
  expect(question?.id.startsWith('ka060-'),'legacy history did not prioritize the new questions');
  const correct=question.answer;
  const options=[...el('options').children];
  for(const option of options){const r=option.getBoundingClientRect();expect(r.right<=innerWidth+1&&r.left>=-1,'expanded option overflows viewport');}
  const choice=options.find(b=>expectCorrect?b.querySelector('.option-text').textContent===correct:b.querySelector('.option-text').textContent!==correct);
  choice.click();
  const locked=el('options').querySelector('.my-choice');
  expect(locked?.getAttribute('aria-pressed')==='true','selected answer not visually locked');
  if(el('question-card').dataset.phase==='answer'){
    expect(locked.classList.contains('selected')&&getComputedStyle(locked).animationName.includes('choice-locked'),'selection effect missing');
    expect(!el('options').querySelector('.opponent-choice'),'opponent answer leaked before reveal');
  }
  expect(art('p0').classList.contains('pose-locked')||art('p0').classList.contains('pose-correct')||art('p0').classList.contains('pose-wrong'),'no locked/response pose');
  await until(()=>bubble('p1').classList.contains('taunting'),'bot did not reply from own character',2500);
  await until(()=>el('timer-text').textContent.includes('答案揭曉'),'reveal missing',9500);
  expect(art('p0').classList.contains(expectCorrect?'pose-correct':'pose-wrong'),'incorrect animation reaction');
  expect(getComputedStyle(art('p0')).animationName.includes(expectCorrect?'costume-win':'costume-shake'),'missing motion');
  expect(!!el('p0').querySelector(expectCorrect?'.answer-sparks':'.answer-miss'),'no reaction effect');
  expect(el('coins').textContent===balance,'balance changed before match completion');
  const verdict=el('answer-feedback').querySelector(expectCorrect?'.verdict-correct':'.verdict-wrong');
  expect(verdict,'feedback seal missing');await verdict.decode();
  const correctSeal=el('options').querySelector('.option.correct .verdict-correct');
  expect(correctSeal,'O seal missing');await correctSeal.decode();
  expect(correctSeal.getBoundingClientRect().width>=38,'O seal too small');
  if(!expectCorrect){const wrongSeal=el('options').querySelector('.option.my-choice .verdict-wrong');expect(wrongSeal,'X seal missing');await wrongSeal.decode();expect(wrongSeal.getBoundingClientRect().width>=36,'X seal too small');}
  expect(el('p0').querySelector('.portrait-verdict'),'character verdict missing');
  expect(!/正解|答對|答錯/.test(el('options').textContent),'textual verdict was not replaced');
  const layer=el('reaction-layer');
  expect(layer.dataset.reaction,'no interaction planned');
  await until(()=>layer.querySelector('.reaction-prop'),'missing animated prop',800);
  const prop=layer.querySelector('.reaction-prop');
  await prop.decode();
  const before=getComputedStyle(prop).transform;
  await new Promise(r=>setTimeout(r,260));
  expect(getComputedStyle(prop).transform!==before,'prop did not physically move');
  expect(prop.naturalWidth>0,'prop artwork did not decode');
  return 'PASS';
}
async function exerciseScenes(){
  const el=id=>document.getElementById(id);
  const expect=(value,msg)=>{if(!value)throw Error(msg);};
  const {ReactionDirector,reactionPlan}=await import('./reactions.mjs?v=070');
  // Move an isolated pair of scorecard clones, so the live timer cannot erase test scenes.
  const board=el('scoreboard').cloneNode(true);board.removeAttribute('id');
  board.style.position='fixed';board.style.top='120px';board.style.left='8px';board.style.right='8px';board.style.maxWidth='1000px';board.style.margin='auto';board.style.zIndex='10000';
  const layer=board.querySelector('.reaction-layer');layer.replaceChildren();const cards=[board.querySelector('.you'),board.querySelector('.opponent')];
  document.body.append(board);const director=new ReactionDirector(layer,cards);
  const cases=[];const view={id:'qa-scenes',phase:'reveal',index:0,selected:[1,0],correct:1};
  for(let index=0;index<5;index++)cases.push({...view,index,selected:index%2?[0,1]:[1,0]});
  cases.push({...view,index:5,selected:[1,1]},{...view,index:6,selected:[1,1]},{...view,index:7,selected:[0,0]},{...view,index:8,selected:[0,0]},{...view,index:9,selected:[null,null]},{...view,index:10,selected:[0,null]});
  const kinds=new Set();
  try{
    for(const v of cases){
      const plan=reactionPlan(v);kinds.add(plan.kind);director.show(v,v.index%2);
      expect(layer.dataset.reaction===plan.kind,'wrong scene');
      const props=[...layer.querySelectorAll('.reaction-prop')];
      expect(props.length>=1,plan.kind+' missing props');
      await Promise.all(props.map(p=>p.decode()));
      const p=props[0],before=getComputedStyle(p).transform;
      await new Promise(r=>setTimeout(r,290));
      expect(getComputedStyle(p).transform!==before,plan.kind+' prop not moving');
      expect(p.getBoundingClientRect().width>10,plan.kind+' prop invisible');
      await new Promise(r=>setTimeout(r,760));
      expect(layer.querySelector('[data-prop="burst"]'),plan.kind+' impact not visible');
      if(!['high-five','double-trophy'].includes(plan.kind)) {
        expect(!layer.querySelector('[data-prop="star"]'),'wrong answer impact looked like currency');
        expect(layer.querySelector('.reaction-impact-line'),'impact marks missing');
      }
      director.reset();expect(layer.children.length===0,'effect cleanup failed');
    }
    expect(kinds.size===11,'missing scenes');
  } finally {director.reset();board.remove();}
  return 'PASS';
}
try{
  let port;
  for(let i=0;i<250&&!port;i++){
    if(browserError)throw browserError;
    port=await readFile(join(profile,'DevToolsActivePort'),'utf8').then(s=>Number(s.split('\n')[0]),()=>undefined);
    if(!port)await delay(100);
  }
  assert.ok(port,diagnostic);
  const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
  await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
  let seq=0;const pending=new Map(),exceptions=[];
  ws.onmessage=event=>{
    const m=JSON.parse(event.data);
    if(m.method==='Runtime.exceptionThrown')exceptions.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
    const task=pending.get(m.id);if(!task)return;pending.delete(m.id);m.error?task.reject(Error(m.error.message)):task.resolve(m.result);
  };
  const call=(method,params={})=>new Promise((r,j)=>{const id=++seq;pending.set(id,{resolve:r,reject:j});ws.send(JSON.stringify({id,method,params}));});
  await call('Runtime.enable');await call('Page.enable');
  // Simulate a returning player who has exhausted the old bank. Every QA game
  // must draw from the 691 added questions, not merely verify the count label.
  const oldHistory=TEST_BANK.slice(0,1317).map(q=>q.id);
  await call('Page.addScriptToEvaluateOnNewDocument',{source:
    'if(location.pathname.includes("/knowledge-arena/")) localStorage.setItem("sanmao:knowledge:seen:v2",'+JSON.stringify(JSON.stringify(oldHistory))+');'
  });
  const address='http://127.0.0.1:'+server.address().port+'/knowledge-arena/index.html?v=070';
  for(const [width,height,correct] of [[1440,900,true],[390,844,false]]){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});
    await call('Page.navigate',{url:address+'&qa='+width});
    let loaded=false;
    for(let i=0;i<200;i++){
      try{
        const r=await call('Runtime.evaluate',{expression:"document.getElementById('skin-list')?.children.length===8 && !document.getElementById('lobby')?.hidden"});
        if(r.result.value===true){loaded=true;break;}
      }catch{}
      await delay(100);
    }
    assert.ok(loaded,'lobby not loaded: '+JSON.stringify(exceptions));
    const result=await call('Runtime.evaluate',{expression:'('+exercise.toString()+')('+correct+')',awaitPromise:true,returnByValue:true});
    assert.equal(result.result?.value,'PASS',result.exceptionDetails?.exception?.description||JSON.stringify(exceptions)||'browser test failed');
    console.log('PASS: Chrome '+width+'x'+height+' 八款原圖、免費作答、雙方全身造型、學院造型、背景與插畫圖示、嘲諷票券移動、真實道具移動及'+(correct?'答對動畫':'答錯動畫'));
    if(process.env.QA_SCREENSHOT_DIR){
      const screen=await call('Page.captureScreenshot',{format:'png'});
      await writeFile(join(process.env.QA_SCREENSHOT_DIR,'reveal-'+width+'.png'),Buffer.from(screen.data,'base64'));
    }
    if(correct){
      const scenes=await call('Runtime.evaluate',{expression:'('+exerciseScenes.toString()+')()',awaitPromise:true,returnByValue:true});
      assert.equal(scenes.result?.value,'PASS',scenes.exceptionDetails?.exception?.description||'reaction scene check failed');
      console.log('PASS: Chrome 11 種演出實際渲染、插畫解碼、位移、命中特效及清除');
      const exit=await call('Runtime.evaluate',{expression:"window.confirm=()=>true;document.getElementById('quit').click();!document.getElementById('lobby').hidden",returnByValue:true});
      assert.equal(exit.result.value,true,'desktop match did not exit before mobile test');
    }
  }
  assert.deepEqual(exceptions,[]);
}finally{
  ws?.close();chrome.kill();await closed;server.close();await rm(profile,{recursive:true,force:true});
}
