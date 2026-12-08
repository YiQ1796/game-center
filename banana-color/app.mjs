import {BUILD,COLORS,COLOR_NAMES,LABELS,REACTIONS,DEFAULT_RULES} from './engine.mjs?v=106';
import {Room} from './room.mjs?v=106';
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const ART='./art/v104/';
const artImage=(file,className='')=>{const n=el('img',className);n.src=ART+file;n.alt='';n.draggable=false;return n;};
const img=()=>artImage('dealer.webp');
const randomName=()=>['疾風的','貪吃的','不服輸的','迷糊的','閃閃的','暴走的'][Math.floor(Math.random()*6)]+['蕉哥','毛球','小猴','果王','阿呆','尾巴'][Math.floor(Math.random()*6)];
const get=(key,other)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??other}catch{return other}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const statsKey='banana-color-r1-record',stats=get(statsKey,{played:0,wins:0,seen:[]});
let room,view=null,noticeTimer,choice=null,reactionTimer,previousLast=null,lastReaction=null,clockOffset=0,audioOn=get('banana-color-sound',true),audioCtx;
const setHidden=(id,v)=>{$(id).hidden=v};
function notice(message){$('notice').textContent=message;setHidden('notice',false);clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>setHidden('notice',true),4500);}
function sound(type='card'){
  if(!audioOn)return;
  try{audioCtx||=new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});
    const freqs=type==='win'?[523,659,784,1047]:type==='penalty'?[210,148]:[440,590];freqs.forEach((f,i)=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain(),t=audioCtx.currentTime+i*.075;o.type=type==='penalty'?'triangle':'sine';o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.075,t+.014);g.gain.exponentialRampToValueAtTime(.0001,t+.13);o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+.15);});
  }catch{}
}
const screens=['lobby','room','game','result'];
function screen(id){for(const s of screens)setHidden(s,s!==id);}
const cardSymbol=c=>c.kind==='number'?String(c.value):({draw2:'+2',draw4:'+4',reverse:'↶',skip:'Ⅱ',wild:'✦'})[c.kind];
function card(c,interactive=false,legal=false){
  const n=el(interactive?'button':'div','playing-card'+(legal?' legal':''));
  n.dataset.color=c.color;n.dataset.card=c.id;n.dataset.kind=c.kind;
  const label=COLOR_NAMES[c.color]+' '+(c.kind==='number'?c.value:LABELS[c.kind]);
  n.setAttribute('aria-label',label);n.title=label;if(!interactive)n.setAttribute('role','img');
  const symbol=cardSymbol(c);
  n.append(artImage('face-'+c.color+'.webp','card-face'),
    el('span','card-index',symbol),el('span','card-index card-index-bottom',symbol));
  if(c.kind==='number'){
    n.append(el('span','card-symbol',symbol));
  }else{
    n.append(artImage('symbol-'+c.kind+'.webp','card-special-icon'));
    if(c.kind==='skip')n.append(el('span','card-pass','PASS'));
    if(c.kind==='draw2'||c.kind==='draw4')n.append(el('span','card-penalty',symbol));
  }
  if(interactive){n.disabled=!legal;n.addEventListener('click',()=>selectCard(c));}
  return n;
}
const me=()=>view?.players.find(x=>x.id===room.id);
const myTurn=()=>view?.phase==='play'&&view.players[view.turn]?.id===room.id&&(room.mode!=='guest'||room.connected);
function playerAvatar(){const a=el('div','avatar');a.append(img());return a;}
function renderSeats(v){const root=$('seats-list');root.replaceChildren();$('start').hidden=room.mode!=='host';$('start').disabled=!room.connected;if(!v)return;
  v.players.forEach((p,i)=>{const n=el('div','seat '+(!p.bot?'human':'')+(p.id===room.id?' self':'')+(!p.online?' offline':''));n.append(playerAvatar(),el('strong','',p.name),el('small','',p.id===room.id?'你 · '+(i===0?'房主':'玩家'):p.bot?'AI 補位':p.online?'真人已入座':'離線 · AI 可接手'),el('small','',i===0?'房主座位':'座位 '+(i+1)));root.append(n);});
  $('start').hidden=room.mode!=='host';$('start').disabled=!room.connected;
}
function renderRoom(v){
  screen('room');$('room-code').textContent=room.code||'------';renderSeats(v);
  $('copy').disabled=room.mode!=='host'&&!room.connected;
}
function renderOpponents(v){
  const root=$('opponents');root.replaceChildren();
  const index=v.players.findIndex(p=>p.id===room.id);
  const ordered=v.players.slice(index+1).concat(v.players.slice(0,index));
  for(const p of ordered){
    const n=el('div','opponent'+(v.players[v.turn].id===p.id?' active':''));n.append(playerAvatar());
    const t=el('div','p-info');t.append(el('strong','',p.name),el('small','',p.bot?'AI 玩家':p.online?'真人玩家':'斷線 · AI 接手'));n.append(t,el('div','card-count',String(p.count)));
    if(p.count===1)n.append(el('span','one-mark','剩 1 張'));root.append(n);
  }
}
function renderHand(v){
  const root=$('hand'),old=root.scrollLeft,signature=v.hand.map(c=>c.id).join(',')+'|'+(myTurn()?v.legal.join(','):'');
  if(root.dataset.signature===signature)return;
  root.dataset.signature=signature;root.replaceChildren();
  const sorted=[...v.hand].sort((a,b)=>[...COLORS,'wild'].indexOf(a.color)-[...COLORS,'wild'].indexOf(b.color)||(a.value??99)-(b.value??99)||a.kind.localeCompare(b.kind));
  for(const c of sorted)root.append(card(c,true,myTurn()&&v.legal.includes(c.id)));
  root.scrollLeft=old;
}
// The authoritative snapshot retains every public discard. Show the upper six
// physical layers plus the full pile count, regardless of how many cards were played.
const VISIBLE_PILE_LAYERS=6;
const PILE_POSES=[{x:0,y:0,angle:0},{x:-7,y:5,angle:-5},{x:6,y:7,angle:5},{x:-10,y:11,angle:-3},{x:9,y:13,angle:4},{x:-4,y:17,angle:-6}];
function renderDiscard(v){
  const root=$('discard'),layers=$('discard-layers'),cards=v.discardPile||[v.top].filter(Boolean);
  const top=cards.at(-1),last=v.last?.card?.id===top?.id?v.last:null;
  const playKey=last?last.player+':'+last.at+':'+top.id:'';
  const signature=v.round+':'+cards.map(c=>c.id).join(',')+'|'+playKey;
  if(root.dataset.signature!==signature){
    // Reactions, late join, reload and deck recycling never replay a stale landing animation.
    const animate=!!playKey&&root.dataset.round===String(v.round)&&root.dataset.play!==playKey;
    root.classList.remove('pile-arrival');
    const shown=cards.slice(-VISIBLE_PILE_LAYERS);
    const nodes=shown.map((c,index)=>{
      const depth=shown.length-1-index,pose=PILE_POSES[depth],node=card(c);
      node.style.setProperty('--pile-x',pose.x+'px');
      node.style.setProperty('--pile-y',pose.y+'px');
      node.style.setProperty('--pile-tilt',pose.angle+'deg');
      if(depth===0)node.classList.add('pile-top');else node.setAttribute('aria-hidden','true');
      return node;
    });
    layers.replaceChildren(...nodes);
    root.dataset.signature=signature;root.dataset.round=String(v.round);root.dataset.play=playKey;
    root.dataset.kind=top?.kind||'number';root.dataset.color=v.color||top?.color||'leaf';
    $('pile-count').textContent='桌上 '+cards.length+' 張';
    if(animate){
      // Flush the removed class: the halo and sparkles must restart on every play,
      // even when a second player acts before the previous effect has finished.
      void root.offsetWidth;
      root.classList.add('pile-arrival');
    }
  }
  const player=last&&v.players.find(p=>p.id===last.player);
  $('latest-player').textContent=player?(player.id===room.id?'你':player.name):'開局牌';
  $('latest-card').textContent=top?(top.kind==='number'?String(top.value):LABELS[top.kind]):'—';
  $('latest-card').dataset.kind=top?.kind||'number';
}
function renderGame(v){
  screen('game');$('round-label').textContent='第 '+v.round+' 局 / '+(room.mode==='solo'?'單人挑戰':'好友房 '+room.code);
  $('game-title').textContent='果園牌桌';setHidden('invite',room.mode!=='host');setHidden('game-reconnect',room.mode==='solo'||room.connected);
  renderOpponents(v);renderHand(v);
  const mine=myTurn(),p=v.players[v.turn];$('turn').textContent=mine?'輪到你出牌！':room.mode==='guest'&&!room.connected?'等待重連':p.name+' 的回合';$('turn').classList.toggle('my-turn',mine);
  $('direction').textContent=v.direction===1?'↻ 順向':'↺ 逆向';
  renderDiscard(v);
  $('active-color').dataset.color=v.color;$('active-color').textContent='目前：'+COLOR_NAMES[v.color];
  $('draw').disabled=!mine||v.drawn;$('deck-count').textContent=v.pending?'接受 +'+v.pending.count:'抽牌 · '+v.deckCount+' 張';$('draw').setAttribute('aria-label',v.pending?'接受罰抽 '+v.pending.count:'抽一張');
  $('hand-count').textContent='我的手牌 · '+v.hand.length+' 張';
  $('shout').disabled=!(v.shout?.id===room.id||mine&&v.hand.length===2&&!v.armed);
  $('shout').textContent=v.armed?'🍌 已喊蕉！':'🍌 蕉！';setHidden('catch',!v.shout||v.shout.id===room.id);
  setHidden('challenge-btn',!(mine&&v.pending?.challenge));setHidden('pass-turn',!(mine&&v.drawn));
  $('hand-hint').textContent=mine?v.pending?'可用符合規則的罰抽牌反擊，或點牌堆接受罰抽。':v.drawn?'只可出剛抽到的牌，或結束回合。':'亮起的牌可以打出，也可點抽牌堆。':'請等待對手出牌；可使用桌邊喊話。';
  $('effect').textContent=v.pending?'⚡ 累計蕉雨　+'+v.pending.count+' 張':v.log[0]?.text||'';
  const log=$('log');log.replaceChildren(...v.log.map(l=>el('li','',l.text)));
  if(v.last&&v.last.at!==previousLast){if(previousLast!==null)sound(v.pending?'penalty':'card');previousLast=v.last.at;}
  if(v.reaction&&v.reaction.at!==lastReaction){lastReaction=v.reaction.at;if(Date.now()-v.reaction.at<9000){const n=$('reaction-bubble');n.textContent=(v.players.find(x=>x.id===v.reaction.id)?.name||'玩家')+'：'+v.reaction.text;n.hidden=false;clearTimeout(reactionTimer);reactionTimer=setTimeout(()=>n.hidden=true,3200);}}
  updateClock();
}
function updateClock(){if(!view||view.phase!=='play')return;const now=Date.now()+clockOffset;$('timer').textContent=view.deadline?Math.max(0,Math.ceil((view.deadline-now)/1000))+' 秒':'不限時';}
function record(v){
  const key=room.id+':'+(room.code||'solo')+':'+v.round;if(stats.seen.includes(key))return;
  stats.played++;if(v.winner===room.id)stats.wins++;stats.seen=[key,...stats.seen].slice(0,250);put(statsKey,stats);updateStats();sound(v.winner===room.id?'win':'card');
}
function updateStats(){$('overall').textContent=stats.wins+' 勝 / '+stats.played+' 局';}
function renderResult(v){screen('result');record(v);const root=$('result');root.replaceChildren();
  const won=v.winner===room.id,win=v.players.find(p=>p.id===v.winner);
  const banner=el('div','result-banner'+(!won?' lose':''));banner.append(img(),el('small','eyebrow',won?'VICTORY • 果園霸主':'ROUND COMPLETE'),el('h2','',won?'你贏了！':'這局由 '+win.name+' 獲勝'),el('p','',won?'香蕉都歸你啦！':'別急，下局一定要討回來！'));root.append(banner);
  root.append(el('h3','','房間累積戰績 · 已玩 '+v.round+' 局'));
  const table=el('table','score-table'),thead=el('thead'),tr=el('tr');['選手','本局','勝場','累積分'].forEach(t=>tr.append(el('th','',t)));thead.append(tr);table.append(thead);
  const body=el('tbody');[...v.players].sort((a,b)=>b.wins-a.wins||b.score-a.score).forEach(p=>{const row=el('tr',p.id===v.winner?'winner':'');[p.name+(p.id===room.id?'（你）':''),p.id===v.winner?'🏆 勝利':'敗北',String(p.wins),String(p.score)].forEach(t=>row.append(el('td','',t)));body.append(row);});table.append(body);root.append(table);
  const actions=el('div','actions'),again=el('button','primary','再來一局 →');again.disabled=room.mode==='guest'||(room.mode==='host'&&!room.connected);again.addEventListener('click',()=>room.start());actions.append(again);
  if(room.mode==='guest'){actions.append(el('span','muted','等待房主開啟下一局'));if(!room.connected){const r=el('button','','重新連線');r.onclick=()=>room.reconnect();actions.append(r);}}
  const leave=el('button','ghost','回到大廳');leave.onclick=quit;actions.append(leave);root.append(actions);
}
function onView(v){view=v;if(!v){if(room.mode==='guest'||room.mode==='host')renderRoom(null);return;}
  clockOffset=v.now-Date.now();
  if(choice&&(!myTurn()||!v.legal.includes(choice.id))){choice=null;$('choice-dialog').close();}
  if(v.phase==='lobby')renderRoom(v);else if(v.phase==='play')renderGame(v);else if(v.phase==='result')renderResult(v);
}
function onStatus(t){$('room-status').textContent=t;if(room.mode==='host'||room.mode==='guest'){if(!view||view.phase==='lobby')renderRoom(view);else if(view.phase==='play')renderGame(view);else if(view.phase==='result')renderResult(view);}}
room=new Room({onView,onStatus,onError:notice});
function chooseDialog(title,items,fn){
  $('choice-title').textContent=title;$('choices').replaceChildren();
  for(const it of items){
    const b=el('button','choice-option');b.setAttribute('aria-label',it.label);
    if(it.color){b.dataset.color=it.color;b.append(artImage('face-'+it.color+'.webp','choice-card-preview'));}
    b.append(el('span','choice-label',it.label));
    b.onclick=()=>{$('choice-dialog').close();fn(it.value);};$('choices').append(b);
  }
  if(!$('choice-dialog').open)$('choice-dialog').showModal();
}
function selectCard(c){if(!myTurn()||!view.legal.includes(c.id))return;choice=c;
  const send=(extra={})=>{choice=null;room.act({type:'play',card:c.id,...extra});};
  if(c.color==='wild')chooseDialog('選擇下一個顏色',COLORS.map(x=>({label:COLOR_NAMES[x],value:x,color:x})),color=>send({color}));
  else send();
}
function rules(){return {seats:+$('seats').value,seconds:+$('seconds').value,stack:$('stack').value,challenge:$('challenge').checked,lastAction:$('lastAction').checked};}
function getName(){const name=$('name').value.trim()||randomName();$('name').value=name;put('banana-color-name',name);return name;}
async function copyInvite(){const url=new URL(location.href);url.search='';url.searchParams.set('room',room.code);try{await navigator.clipboard.writeText(url.href);notice('邀請連結已複製，房號 '+room.code);}catch{notice('房號 '+room.code+'，請手動分享。');}}
function quit(){if(view?.phase==='play'&&!confirm('離開會結束本次對局或中斷房間，確定離開？'))return;room.reset();view=null;choice=null;previousLast=null;lastReaction=null;if($('choice-dialog').open)$('choice-dialog').close();$('hand').dataset.signature='';$('discard').dataset.signature='';$('discard').dataset.round='';$('discard').dataset.play='';$('discard').classList.remove('pile-arrival');$('discard-layers').replaceChildren();screen('lobby');}
for(let i=2;i<=10;i++){$('seats').append(new Option(i+' 人牌桌',String(i)));}$('seats').value=String(DEFAULT_RULES.seats);
$('name').value=get('banana-color-name',randomName());$('random-name').onclick=()=>{$('name').value=randomName();};
$('solo').onclick=()=>{getName();room.solo($('name').value,rules());};
$('host').onclick=()=>{getName();room.host($('name').value,rules());};
$('join').onclick=()=>room.join(getName(),$('code').value.trim());
$('start').onclick=()=>room.start();$('room-leave').onclick=quit;$('quit').onclick=quit;$('room-reconnect').onclick=$('game-reconnect').onclick=()=>room.reconnect();
$('copy').onclick=$('invite').onclick=copyInvite;
$('draw').onclick=()=>room.act({type:'draw'});$('pass-turn').onclick=()=>room.act({type:'pass'});$('shout').onclick=()=>room.act({type:'shout'});$('catch').onclick=()=>room.act({type:'catch'});$('challenge-btn').onclick=()=>room.act({type:'challenge'});
REACTIONS.forEach((t,i)=>{const b=el('button','',t);b.onclick=()=>room.act({type:'react',index:i});$('reactions').append(b);});
$('help').onclick=()=>$('help-dialog').showModal();$('close-help').onclick=()=>$('help-dialog').close();$('close-choice').onclick=()=>{choice=null;$('choice-dialog').close();};$('choice-dialog').addEventListener('cancel',()=>choice=null);
function audioLabel(){$('audio').setAttribute('aria-pressed',String(audioOn));$('audio').textContent=audioOn?'♫ 音效':'♫ 靜音';}
$('audio').onclick=()=>{audioOn=!audioOn;put('banana-color-sound',audioOn);audioLabel();if(audioOn)sound();};audioLabel();updateStats();
const invite=new URL(location.href).searchParams.get('room');if(invite&&/^\d{6}$/.test(invite))$('code').value=invite;
setInterval(updateClock,250);
if(!room.resume())screen('lobby');

