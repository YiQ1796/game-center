import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join,extname,sep} from 'node:path';
import {createServer} from 'node:http';
import {setTimeout as delay} from 'node:timers/promises';
import {createMatch,submitAnswer,advance,ROUND_COUNT} from '../knowledge-arena/core.mjs';
import {QUESTIONS as TEST_BANK} from '../knowledge-arena/questions.mjs';

const root=resolve(import.meta.dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.svg':'image/svg+xml','.mp3':'audio/mpeg'};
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
const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless','--no-sandbox','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank']);
let diagnostic='',browserError;chrome.stderr.on('data',d=>{diagnostic+=d;});chrome.on('error',e=>{browserError=e;});
const closed=new Promise(r=>chrome.once('close',r));let ws;
async function exerciseAudio(){
  const {AcademyAudio}=await import('./audio-director.mjs?v=130.1');
  const {CUE_TIMING}=await import('./audio/cue-timing.mjs?v=130');
  const assert=(ok,message)=>{if(!ok)throw Error(message);};
  const audio=new AcademyAudio({music:true,effects:true});
  audio.unlock();
  const deadline=performance.now()+8000;
  while((!audio.musicSource||!audio.buffers.effects)&&performance.now()<deadline)await new Promise(r=>setTimeout(r,25));
  assert(audio.context?.state==='running','audio gesture did not unlock context');
  assert(audio.musicSource?.loop===true,'original background loop did not start: '+JSON.stringify({errors:audio.loadErrors,loaded:Object.keys(audio.buffers),state:audio.context.state,hidden:audio.hidden}));
  assert(Math.abs(audio.buffers.music.duration-48)<.16,'incorrect music duration');
  assert(Math.abs(audio.buffers.effects.duration-19.78)<.16,'incorrect cue-sprite duration');
  const samples=audio.buffers.effects.getChannelData(0),rate=audio.buffers.effects.sampleRate;
  for(const [name,[offset,duration]] of Object.entries(CUE_TIMING)){
    const chunk=samples.subarray(Math.floor(offset*rate),Math.floor((offset+duration)*rate));
    let peak=0;for(const value of chunk)peak=Math.max(peak,Math.abs(value));
    assert(peak>.05&&peak<.99,'silent or clipped cue '+name);
  }
  audio.play('correct-8');assert(audio.effectSource,'8-combo cue did not start');
  audio.setSettings({music:false,effects:true});assert(!audio.musicSource&&audio.effectSource,'music toggle affects effects');
  audio.setSettings({music:true,effects:false});assert(audio.musicSource&&!audio.effectSource,'effects toggle affects music');
  audio.setSettings({music:false,effects:false});await audio.context.close();
  for(const channel of ['music','effects']){
    const button=document.getElementById('audio-'+channel);
    assert(button.getAttribute('aria-pressed')==='true','default setting incorrectly muted');
    button.click();assert(button.getAttribute('aria-pressed')==='false','mute did not update');
    assert(JSON.parse(localStorage.getItem('sanmao:knowledge:audio:v1'))[channel]===false,'mute not saved');
    button.click();assert(button.getAttribute('aria-pressed')==='true','unmute did not update');
  }
  assert(document.documentElement.scrollWidth<=innerWidth+1,'audio controls cause horizontal overflow');
  return 'PASS';
}
async function exercise(expectCorrect){
  const el=id=>document.getElementById(id);
  const expect=(value,msg)=>{if(!value)throw Error(msg);};
  const until=async(test,msg,timeout=10000)=>{
    const deadline=performance.now()+timeout;
    do{if(test())return;await new Promise(r=>setTimeout(r,35));}while(performance.now()<deadline);
    throw Error(msg);
  };
  const {SKINS}=await import('./skins.mjs?v=070');
  const {QUESTIONS}=await import('./questions.mjs?v=120');
  expect(SKINS.length===8,'skin catalogue missing');
  expect(QUESTIONS.length===3000&&el('bank-count').textContent==='3,000 題','expanded bank not loaded');
  expect(el('category-count').textContent.startsWith('65'),'new categories not loaded');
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
  expect(parseFloat(el('timer-text').textContent)<=7&&parseFloat(el('timer-text').textContent)>0,'timer still exceeds seven seconds');
  expect(el('coins').textContent===balance,'admission charged');
  const questionGeometry=()=>({scrollY,viewport:innerHeight,top:el('question-card').getBoundingClientRect().top,bottom:el('options').getBoundingClientRect().bottom,score:el('p0').getBoundingClientRect().height});
  const choicesVisible=()=>{const r=questionGeometry();return r.top>=-2&&r.bottom<=r.viewport+2;};
  const checkChoices=label=>expect(choicesVisible(),label+' '+JSON.stringify(questionGeometry()));
  if(innerWidth<=800)checkChoices('initial mobile question or options offscreen');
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
  const layerBefore=el('taunt-layer');
  const projectile=layerBefore.querySelector('.taunt-projectile');
  expect(!!projectile,'taunt must create an illustrated projectile');
  expect(!projectile.src.includes('letter'),'legacy letter projectile remains');
  await projectile.decode();
  const start=getComputedStyle(projectile).transform;
  await until(()=>art('p0').querySelector('canvas')&&art('p1').querySelector('canvas'),'both taunt rigs not active',900);
  await new Promise(r=>setTimeout(r,210));
  expect(projectile.naturalWidth>0&&start!==getComputedStyle(projectile).transform,'taunt projectile did not move');
  expect(projectile.dataset.releaseMs==='480'&&projectile.dataset.hitMs==='1170','taunt timing not aligned with joints');
  expect(getComputedStyle(bubble('p0')).animationName.includes('taunt-bubble'),'comic speech effect missing');
  await until(()=>layerBefore.dataset.hit==='true','taunt never contacted the opponent',2300);
  expect(art('p1').classList.contains('taunt-hit-flash')&&art('p1').dataset.motion==='bookHit','receiver has no hit reaction');
  expect(layerBefore.querySelectorAll('.taunt-hit-burst i').length===12,'impact fragments absent');
  expect(layerBefore.querySelector('.taunt-hit-word')?.textContent,'missing impact sound word');
  const prompt=el('question-body').textContent,question=QUESTIONS.find(q=>q.prompt===prompt);
  expect(question?.id.startsWith('ka120-'),'legacy history did not prioritize the new questions');
  const correct=question.answer;
  const options=[...el('options').children];
  for(const option of options){const r=option.getBoundingClientRect();expect(r.right<=innerWidth+1&&r.left>=-1,'expanded option overflows viewport');}
  const choice=options.find(b=>expectCorrect?b.querySelector('.option-text').textContent===correct:b.querySelector('.option-text').textContent!==correct);
  if(innerWidth<=800){
    checkChoices('mobile answer options not fully visible after taunt');
    // Simulate a player who has deliberately scrolled down to read the choices.
    const currentTop=el('question-card').getBoundingClientRect().top+scrollY;
    window.scrollTo({top:Math.min(document.documentElement.scrollHeight-innerHeight,currentTop-12),behavior:'instant'});
    await until(()=>choicesVisible()&&scrollY>20,'mobile player could not scroll down to question',500);
    choice.focus({preventScroll:true});
    checkChoices('mobile answer options not fully visible before click');
  }
  choice.click();
  if(innerWidth<=800)checkChoices('mobile choices moved offscreen after selecting');
  const locked=el('options').querySelector('.my-choice');
  expect(locked?.getAttribute('aria-pressed')==='true','selected answer not visually locked');
  if(el('question-card').dataset.phase==='answer'){
    expect(locked.classList.contains('selected')&&getComputedStyle(locked).animationName.includes('choice-locked'),'selection effect missing');
    expect(!el('options').querySelector('.opponent-choice'),'opponent answer leaked before reveal');
  }
  expect(art('p0').classList.contains('pose-locked')||art('p0').classList.contains('pose-correct')||art('p0').classList.contains('pose-wrong'),'no locked/response pose');
  await until(()=>el('timer-text').textContent.includes('答案揭曉'),'reveal missing',9500);
  if(innerWidth<=800){
    await until(choicesVisible,'mobile choices moved offscreen during reveal '+JSON.stringify(questionGeometry()),500);
    checkChoices('mobile choices not fully visible after reveal settles');
  }
  expect(art('p0').classList.contains(expectCorrect?'pose-correct':'pose-wrong'),'incorrect animation reaction');
  await until(()=>art('p0').querySelector('.avatar-mesh-canvas'),'actual articulated canvas missing',800);
  const canvas=art('p0').querySelector('.avatar-mesh-canvas');
  expect(art('p0').classList.contains('rig-active')&&getComputedStyle(art('p0')).animationName==='none','still using whole-body shake');
  expect(canvas.width>=400&&canvas.height>=512,'mesh canvas invalid');
  expect(!!el('p0').querySelector(expectCorrect?'.answer-sparks':'.answer-miss'),'no reaction effect');
  expect(el('p0').dataset.comboLevel===(expectCorrect?'1':'0'),'wrong aura level');
  if(expectCorrect)expect(el('p0').querySelector('.victory-flash')&&el('p0').querySelector('.victory-ring'),'correct answer gold flash missing');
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
  const {ReactionDirector,reactionPlan}=await import('./reactions.mjs?v=100');
  // Move an isolated pair of scorecard clones, so the live timer cannot erase test scenes.
  const board=el('scoreboard').cloneNode(true);board.removeAttribute('id');
  board.style.position='fixed';board.style.top='120px';board.style.left='8px';board.style.right='8px';board.style.maxWidth='1000px';board.style.margin='auto';board.style.zIndex='10000';
  for(const art of board.querySelectorAll('.battle-costume')){
    art.querySelectorAll('canvas').forEach(el=>el.remove());
    art.classList.remove('rig-active','rig-rendering');
  }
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
      const source=cards[plan.source===v.index%2?0:1].querySelector('.battle-costume');
      const target=cards[plan.target===v.index%2?0:1].querySelector('.battle-costume');
      expect(props.length>=1,plan.kind+' missing props');
      await Promise.all(props.map(p=>p.decode()));
      const p=props[0],before=getComputedStyle(p).transform;
      await new Promise(r=>setTimeout(r,290));
      const sourceCanvas=source.querySelector('.avatar-mesh-canvas'),targetCanvas=target.querySelector('.avatar-mesh-canvas');
      expect(sourceCanvas&&targetCanvas,'both original sprites must actually animate');
      const hand=sourceCanvas.dataset.hand,frame=Number(sourceCanvas.dataset.frame);
      const rgba=sourceCanvas.getContext('2d').getImageData(0,0,sourceCanvas.width,sourceCanvas.height).data;
      const hash=data=>{let sum=0;for(let i=0;i<data.length;i+=64)sum=(Math.imul(sum,31)+data[i])>>>0;return sum;};
      const oldPixels=hash(rgba);
      await new Promise(r=>setTimeout(r,230));
      expect(Number(sourceCanvas.dataset.frame)>frame,'animation canvas did not advance');
      expect(sourceCanvas.dataset.hand!==hand,'wrist joint did not move');
      expect(hash(sourceCanvas.getContext('2d').getImageData(0,0,sourceCanvas.width,sourceCanvas.height).data)!==oldPixels,'art pixels did not deform');
      if(['banana-toss','paper-flight','book-bonk','peel-slip'].includes(plan.kind)){
        expect(p.dataset.releaseMs==='480'&&p.dataset.releasePoint&&p.dataset.hitMs==='1170','prop release is not synchronized to the hand');
      }
      expect(getComputedStyle(p).transform!==before,plan.kind+' prop not moving');
      expect(p.getBoundingClientRect().width>10,plan.kind+' prop invisible');
      await new Promise(r=>setTimeout(r,800));
      expect(layer.querySelector('[data-prop="burst"]'),plan.kind+' impact not visible');
      if(!['high-five','double-trophy'].includes(plan.kind)) {
        expect(!layer.querySelector('[data-prop="star"]'),'wrong answer impact looked like currency');
        expect(layer.querySelector('.reaction-impact-line'),'impact marks missing');
      }
      director.reset();expect(layer.children.length===0&&!board.querySelector('.avatar-mesh-canvas'),'effect or mesh cleanup failed');
    }
    expect(kinds.size===11,'missing scenes');
  } finally {director.reset();board.remove();}
  return 'PASS';
}
async function exerciseTauntsAndVictory(){
  const expect=(value,msg)=>{if(!value)throw Error(msg);};
  const pause=ms=>new Promise(r=>setTimeout(r,ms));
  const {TauntEffects}=await import('./taunt-effects.mjs?v=100');
  const {TAUNT_PROPS}=await import('./taunt-props.mjs?v=090');
  const {streakLevel,addVictoryEffect}=await import('./victory-effects.mjs?v=090');
  const board=document.getElementById('scoreboard').cloneNode(true);board.removeAttribute('id');
  board.style.cssText='position:fixed;top:100px;left:8px;right:8px;max-width:1000px;margin:auto;z-index:10000';
  board.querySelectorAll('canvas').forEach(c=>c.remove());
  board.querySelectorAll('.battle-costume').forEach(a=>{a.classList.remove('rig-active','rig-rendering','taunt-hit-flash');});
  const cards=[board.querySelector('.you'),board.querySelector('.opponent')];
  const layer=board.querySelector('.taunt-layer');layer.replaceChildren();document.body.append(board);
  let hitSeat=-1,hitId='';
  const effects=new TauntEffects(layer,cards,(seat,prop)=>{hitSeat=seat;hitId=prop.id;});
  const v={id:'taunt-qa',index:0,phase:'answer'};
  try{
    for(let index=0;index<TAUNT_PROPS.length;index++){
      const prop=TAUNT_PROPS[index],seat=index%2,localSeat=(index>>1)%2;
      effects.reset();effects.sync({...v,index});hitSeat=-1;hitId='';
      effects.launch(seat,localSeat,index,7000);
      const source=cards[seat===localSeat?0:1].querySelector('.battle-costume'),target=cards[seat===localSeat?1:0].querySelector('.battle-costume');
      const projectile=layer.querySelector('.taunt-projectile');expect(projectile?.src.endsWith('taunt-'+prop.id+'.svg'),'incorrect chosen projectile');
      await projectile.decode();
      await pause(300);
      const sourceCanvas=source.querySelector('canvas'),targetCanvas=target.querySelector('canvas');
      expect(sourceCanvas&&targetCanvas,'both rigs not mounted: '+prop.id);
      const hand=sourceCanvas.dataset.hand,frame=Number(sourceCanvas.dataset.frame);
      await pause(220);
      expect(sourceCanvas.dataset.hand!==hand&&Number(sourceCanvas.dataset.frame)>frame,'thrower hand did not move: '+prop.id);
      await pause(790);
      expect(hitSeat===1-seat&&hitId===prop.id,'contact incorrect: '+prop.id);
      expect(target.dataset.motion==='bookHit'&&target.querySelector('canvas'),'receiver not recoiling');
      expect(layer.querySelector('.taunt-hit-burst.'+prop.effect)&&layer.querySelectorAll('.taunt-hit-burst i').length===12,'missing hit particles');
      expect(layer.querySelector('.taunt-hit-word').textContent===prop.hit,'incorrect hit word');
      effects.reset();expect(!layer.children.length&&!board.querySelector('canvas'),'taunt teardown leaves canvas');
    }
    // Queued shots cannot interrupt scoring reveals or create multiple pairs of meshes.
    effects.sync(v);effects.launch(0,0,0,7000);effects.launch(1,0,1,7000);
    expect(layer.querySelectorAll('.taunt-flight').length===1&&effects.queue.length===1,'overlapping rig owners');
    effects.sync({...v,phase:'reveal'});effects.tick(3000);
    expect(!layer.children.length&&effects.queue.length===2,'interrupted taunt must be queued across reveal');
    effects.sync({...v,index:1});effects.tick(7000);
    expect(layer.dataset.prop==='egg','interrupted projectile not replayed');
    effects.reset();
    const portrait=cards[0].querySelector('.battle-portrait');
    for(const [streak,want,flames] of [[1,1,0],[2,2,3],[3,3,5],[4,3,5],[5,4,5],[8,4,5],[0,0,0]]){
      portrait.querySelectorAll('.victory-aura').forEach(a=>a.remove());
      addVictoryEffect(portrait,streak,streak>0);
      expect(streakLevel(streak)===want&&portrait.dataset.comboLevel===String(want),'wrong aura tier');
      expect(portrait.querySelectorAll('.victory-flame').length===flames,'wrong flame count');
      if(streak>0)expect(portrait.querySelector('.victory-flash'),'gold flash absent');
      if(flames){const flame=portrait.querySelector('.victory-flame');await flame.decode();expect(flame.naturalWidth>0&&getComputedStyle(flame).animationName==='academy-flame','flame not rendered');}
      if(streak===0)expect(!portrait.querySelector('.victory-aura'),'broken streak kept aura');
    }
    portrait.querySelectorAll('.victory-aura').forEach(a=>a.remove());
    addVictoryEffect(portrait,3,false);
    expect(portrait.querySelectorAll('.victory-flame').length===5&&!portrait.querySelector('.victory-flash'),'combo should persist during next question');
  }finally{effects.reset();board.remove();}
  return 'PASS';
}
async function exerciseAllRigs(){
  const {SKINS}=await import('./skins.mjs?v=070');
  const {AvatarMotion,mirroredForSide}=await import('./avatar-motion.mjs?v=100');
  const expect=(condition,message)=>{if(!condition)throw Error(message);};
  const host=document.createElement('div');host.style.cssText='position:fixed;left:0;top:0;width:185px;height:162px;z-index:9999';document.body.append(host);
  try{
    for(const skin of SKINS){
      const img=new Image();img.src=skin.asset;await img.decode();
      const art=document.createElement('div');art.className='battle-costume';art.dataset.skin=skin.id;
      art.dataset.facing=mirroredForSide(skin.id,1)?'mirrored':'natural';art.style.cssText='width:185px;height:162px';host.replaceChildren(art);
      const motion=new AvatarMotion(art,skin.asset);
      try{
        motion.play('throw',performance.now()-265);
        await new Promise(r=>setTimeout(r,100));
        const canvas=art.querySelector('canvas');expect(canvas,skin.id+' actual mesh missing');
        const before=canvas.dataset.hand;
        await new Promise(r=>setTimeout(r,180));
        expect(canvas.dataset.hand!==before,skin.id+' hand is stationary');
        expect(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some((v,i)=>i%4===3&&v>0),skin.id+' transparent rendering');
      }finally{motion.stop();}
    }
  }finally{host.remove();}
  return 'PASS';
}
async function exerciseResult(outcome,scores){
  const expect=(value,msg)=>{if(!value)throw Error(msg);};
  const until=async(test,msg)=>{
    const end=performance.now()+5000;
    do{if(test())return;await new Promise(r=>setTimeout(r,35));}while(performance.now()<end);
    throw Error(msg);
  };
  const node=document.getElementById('result');
  await until(()=>!node.hidden&&node.querySelector('.result-score'),'finished session not restored');
  const cards=[...node.querySelectorAll('.result-score')],banner=node.querySelector('.result-banner');
  const opposite=outcome==='win'?'loss':outcome==='loss'?'win':'draw';
  expect(banner.dataset.outcome===outcome,'wrong summary state');
  expect(cards.map(c=>c.dataset.outcome).join(',')===outcome+','+opposite,'incorrect card outcomes');
  expect(cards.map(c=>c.dataset.seat).join(',')==='0,1','local seat order changed');
  expect(cards.map(c=>c.querySelector('.result-outcome-badge span').textContent).join(',')===[outcome,opposite].map(o=>({win:'勝利',loss:'落敗',draw:'平手'}[o])).join(','),'missing visible labels');
  expect(cards.every((c,i)=>c.querySelector('.result-points strong').textContent===scores[i].toLocaleString('zh-TW')),'incorrect scores');
  expect(node.querySelector('.result-margin strong').textContent===Math.abs(scores[0]-scores[1]).toLocaleString('zh-TW'),'incorrect score margin');
  expect(document.getElementById('coins').textContent===(outcome==='win'?'840':'800'),'incorrect settlement');
  expect(node.querySelectorAll('.review-row').length===8,'question review lost');
  await Promise.all([...node.querySelectorAll('img')].map(i=>i.decode()));
  const win=node.querySelector('.result-win'),loss=node.querySelector('.result-loss');
  if(outcome!=='draw'){
    expect(win&&loss,'missing winner/loser styles');
    expect(getComputedStyle(win).backgroundImage!==getComputedStyle(loss).backgroundImage,'same card appearance');
    expect(win.querySelector('.result-pedestal').clientHeight>loss.querySelector('.result-pedestal').clientHeight,'winner is not elevated');
    expect(win.querySelectorAll('.result-confetti i').length===22&&!loss.querySelector('.result-confetti'),'confetti not restricted to winner');
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      await until(()=>win.querySelector('.result-costume').dataset.motion==='celebrate'&&loss.querySelector('.result-costume').dataset.motion==='dejected','missing result-specific character animations');
      const winArt=win.querySelector('.result-costume'),lossArt=loss.querySelector('.result-costume');
      await until(()=>winArt.querySelector('canvas')&&lossArt.querySelector('canvas'),'result rigs did not render');
      const winFrame=winArt.querySelector('canvas').dataset.frame;
      await until(()=>winArt.querySelector('canvas')?.dataset.frame!==winFrame,'victory rig did not advance');
      await until(()=>winArt.dataset.motionFinished==='true'&&lossArt.dataset.motionFinished==='true','result animation did not release canvas');

    }
  }else expect(!win&&!loss&&!node.querySelector('.result-confetti'),'draw falsely crowns a winner');
  const bounds=node.getBoundingClientRect();
  expect(bounds.left>=-1&&bounds.right<=innerWidth+1,'result panel overflows');
  for(const card of cards){
    const b=card.getBoundingClientRect();
    expect(b.width>115&&b.left>=-1&&b.right<=innerWidth+1,'result card clipped');
    expect(card.scrollWidth<=card.clientWidth+2,'result card content overflows');
    expect(card.querySelector('.result-stats').getBoundingClientRect().bottom<=b.bottom+1,'stats clipped');
  }
  expect(document.documentElement.scrollWidth<=innerWidth+1,'horizontal document overflow');
  return 'PASS';
}
try{
  let port;
  for(let i=0;i<900&&!port;i++){
    if(browserError)throw browserError;
    port=await readFile(join(profile,'DevToolsActivePort'),'utf8').then(s=>Number(s.split('\n')[0]),()=>undefined);
    if(!port)await delay(100);
  }
  assert.ok(port,'Chrome startup timed out after 90 seconds: '+diagnostic);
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
  // must draw from the 285 added questions, not merely verify the count label.
  const oldHistory=TEST_BANK.slice(0,2715).map(q=>q.id);
  await call('Page.addScriptToEvaluateOnNewDocument',{source:
    'if(location.pathname.includes("/knowledge-arena/")) localStorage.setItem("sanmao:knowledge:seen:v2",'+JSON.stringify(JSON.stringify(oldHistory))+');'
  });
  const address='http://127.0.0.1:'+server.address().port+'/knowledge-arena/index.html?v=130.1';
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
    const audioResult=await call('Runtime.evaluate',{expression:'('+exerciseAudio.toString()+')()',awaitPromise:true,returnByValue:true,userGesture:true});
    assert.equal(audioResult.result?.value,'PASS',audioResult.exceptionDetails?.exception?.description||'audio browser test failed');
    console.log('PASS: Chrome '+width+'x'+height+' 原創 MP3 解碼、13 段音效有聲且無削波、循環播放、漸強連答音、獨立開關與本機設定');
    const result=await call('Runtime.evaluate',{expression:'('+exercise.toString()+')('+correct+')',awaitPromise:true,returnByValue:true});
    assert.equal(result.result?.value,'PASS',result.exceptionDetails?.exception?.description||JSON.stringify(exceptions)||'browser test failed');
    console.log('PASS: Chrome '+width+'x'+height+' 八款原圖、免費作答、雙方全身造型、學院造型、背景與插畫圖示、嘲諷道具投擲與受擊、真實道具移動及'+(correct?'答對動畫':'答錯動畫'));
    if(process.env.QA_SCREENSHOT_DIR){
      const screen=await call('Page.captureScreenshot',{format:'png'});
      await writeFile(join(process.env.QA_SCREENSHOT_DIR,'reveal-'+width+'.png'),Buffer.from(screen.data,'base64'));
    }
    if(width<500){
      const checkNext=await call('Runtime.evaluate',{expression:`(async()=>{
        const el=id=>document.getElementById(id),deadline=performance.now()+7000;
        while(el('round-number').textContent!=='第 2 / 8 題'&&performance.now()<deadline)await new Promise(r=>setTimeout(r,40));
        for(let i=0;i<12;i++){
          if(el('round-number').textContent==='第 2 / 8 題'&&el('question-card').getBoundingClientRect().top>=-2&&el('options').getBoundingClientRect().bottom<=innerHeight+2&&el('options').children.length===4)return true;
          await new Promise(r=>setTimeout(r,40));
        }return false;
      })()`,awaitPromise:true,returnByValue:true});
      assert.equal(checkNext.result.value,true,'next mobile round not fully visible');
      console.log('PASS: 手機首題、鎖定、揭曉及下一題四個選項均維持在可視範圍');
    }
    if(correct){
      const scenes=await call('Runtime.evaluate',{expression:'('+exerciseScenes.toString()+')()',awaitPromise:true,returnByValue:true});
      assert.equal(scenes.result?.value,'PASS',scenes.exceptionDetails?.exception?.description||'reaction scene check failed');
      console.log('PASS: Chrome 11 種演出、雙方骨架畫布像素變化、手腕位移、道具同步、命中特效及清除');
      const taunts=await call('Runtime.evaluate',{expression:'('+exerciseTauntsAndVictory.toString()+')()',awaitPromise:true,returnByValue:true});
      assert.equal(taunts.result?.value,'PASS',taunts.exceptionDetails?.exception?.description||'taunt and aura check failed');
      console.log('PASS: Chrome 八種投擲道具、雙方關節動作、命中閃光/碎片/文字、排隊與重播、四階連答火焰及中斷清除');
      const allRigs=await call('Runtime.evaluate',{expression:'('+exerciseAllRigs.toString()+')()',awaitPromise:true,returnByValue:true});
      assert.equal(allRigs.result?.value,'PASS',allRigs.exceptionDetails?.exception?.description||'eight-skin rig render failed');
      console.log('PASS: Chrome 全部八款原畫皆有實際手腕位移與完整可見的變形畫布');
      const exit=await call('Runtime.evaluate',{expression:"window.confirm=()=>true;document.getElementById('quit').click();!document.getElementById('lobby').hidden",returnByValue:true});
      assert.equal(exit.result.value,true,'desktop match did not exit before mobile test');
    }
  }
  for(const [width,height] of [[1440,900],[390,844],[320,720]]){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});
    for(const outcome of ['win','loss','draw']){
      const match=createMatch({id:(width.toString(16)+({win:'a',loss:'b',draw:'c'}[outcome])).padEnd(32,'0'),stageId:'arena',names:['有點聰明的豬','翰林學士'],skins:['archmage','scholar'],now:100000});
      for(let i=0;i<ROUND_COUNT;i++){
        const correct=match.deck[i].correct,wrong=(correct+1)%4,start=match.started;
        submitAnswer(match,0,outcome==='loss'?wrong:correct,i,start+320);
        submitAnswer(match,1,outcome==='win'?wrong:correct,i,start+320);
        advance(match,match.deadline);
      }
      const storage=JSON.stringify({mode:'bot',stageId:'arena',role:null,match});
      const {identifier}=await call('Page.addScriptToEvaluateOnNewDocument',{source:
        'sessionStorage.setItem("sanmao:knowledge:room:v9",'+JSON.stringify(storage)+');'+
        'localStorage.setItem("sanmao:knowledge:wallet:v1",'+JSON.stringify(JSON.stringify({balance:800,wins:0,history:[],transactions:{}}))+');'
      });
      await call('Page.navigate',{url:address+'&finished='+width+'-'+outcome});
      let ready=false;for(let i=0;i<120;i++){
        try{const r=await call('Runtime.evaluate',{expression:'document.querySelector(".result-banner")?.dataset.outcome'});if(r.result.value===outcome){ready=true;break;}}catch{}
        await delay(50);
      }
      await call('Page.removeScriptToEvaluateOnNewDocument',{identifier});
      assert.ok(ready,'result did not initialize: '+width+' '+outcome);
      const result=await call('Runtime.evaluate',{expression:'('+exerciseResult.toString()+')('+JSON.stringify(outcome)+','+JSON.stringify(match.scores)+')',awaitPromise:true,returnByValue:true});
      assert.equal(result.result?.value,'PASS',result.exceptionDetails?.exception?.description||'result QA failed');
      const series=await call('Runtime.evaluate',{expression:`(()=>{const panel=document.getElementById('series-panel'),wins=[...panel.querySelectorAll('.series-wins')].map(n=>n.textContent);
        return panel.querySelector('.series-totals').textContent.includes('已完成 1 局')&&panel.querySelector('.series-lead').dataset.leader===${JSON.stringify({win:'local',loss:'rival',draw:'draw'}[outcome])}&&JSON.stringify(wins)===${JSON.stringify(JSON.stringify({win:['1 勝','0 勝'],loss:['0 勝','1 勝'],draw:['0 勝','0 勝']}[outcome]))}&&panel.scrollWidth<=panel.clientWidth+2;})()`,returnByValue:true});
      assert.equal(series.result.value,true,'series standings wrong or clipped');
      const rematch=await call('Runtime.evaluate',{expression:"document.getElementById('rematch-button')?.textContent==='再來一局'&&!document.getElementById('rematch-button').disabled",returnByValue:true});
      assert.equal(rematch.result.value,true,'rematch CTA missing or disabled');
      console.log('PASS: Chrome '+width+'x'+height+' '+outcome+' 結算狀態、分差、獎台、造型、獎勵與版面');
      if(process.env.QA_SCREENSHOT_DIR){
        const screen=await call('Page.captureScreenshot',{format:'png'});
        await writeFile(join(process.env.QA_SCREENSHOT_DIR,'result-'+width+'-'+outcome+'.png'),Buffer.from(screen.data,'base64'));
      }
    }
  }
  assert.deepEqual(exceptions,[]);
}finally{
  ws?.close();chrome.kill();await closed;server.close();await rm(profile,{recursive:true,force:true});
}
