import {AcademyAudio,AnswerSoundTracker,AUDIO_SETTINGS_KEY} from './audio-director.mjs?v=130.1';
import {emptySeries,normalizeSeries,recordFinishedMatch,seriesLeader} from './series-stats.mjs?v=110.3';
import {captureQuestionViewport,restoreQuestionViewport,settleQuestionViewport} from './mobile-viewport.mjs?v=110.2';
import {renderResultSummary} from './result-summary.mjs?v=100';
import {mirroredForSide,preloadAvatarArt} from './avatar-motion.mjs?v=100';
import {BUILD,PROTOCOL,STAGES,ROUND_COUNT,ANSWER_MS,TOTAL_QUESTIONS,TOTAL_CATEGORIES,normalizeSeen,rememberQuestions,encodeSeen,decodeSeen,stageById,validRoomCode,cleanName,streakMultiplier,createMatch,advance,submitAnswer,publicView} from './core.mjs?v=140';
import {ReactionDirector,reactionSpeech} from './reactions.mjs?v=100';
import {SKINS,DEFAULT_SKIN,WIN_REWARD,getSkin,normalizeSkin,normalizeInventory,selectSkin,resultReward} from './skins.mjs?v=070';
import {preloadReactionArt} from './reaction-art.mjs?v=050';
import {TauntEffects,TAUNT_DURATION_MS} from './taunt-effects.mjs?v=100';
import {TAUNT_PROPS,preloadTauntArt} from './taunt-props.mjs?v=090';
import {streakLevel,addVictoryEffect} from './victory-effects.mjs?v=090';
import {PeerRoom} from './peer-room.mjs';

const preloadedProps=[...preloadReactionArt(),...preloadTauntArt()];
preloadAvatarArt(SKINS);
const $=id=>document.getElementById(id);
const e=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
const uiIcon=(name,extra='')=>{
  const img=e('img','game-icon'+(extra?' '+extra:''));
  img.src='./art/ui-'+name+'.webp';img.alt='';img.draggable=false;img.setAttribute('aria-hidden','true');
  return img;
};
// Verdicts use illustrated seals, never platform-dependent glyphs or color alone.
function verdictSeal(state,extra=''){
  const seal=e('img','verdict-seal verdict-'+state+(extra?' '+extra:''));
  seal.src='./art/verdict-'+state+'.svg';seal.alt={correct:'答對',wrong:'答錯',timeout:'超時'}[state];
  seal.draggable=false;return seal;
}
function iconText(node,name,text){node.replaceChildren(uiIcon(name),e('span','',text));return node;}
const fmt=n=>Number(n||0).toLocaleString('zh-TW');
const setHidden=(id,hidden)=>$(id).hidden=hidden;
const now=()=>Date.now();
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const roomId=()=>String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0');
const NAME_KEY='sanmao:knowledge:profile:v1',SESSION_KEY='sanmao:knowledge:room:v10',WALLET_KEY='sanmao:knowledge:wallet:v1',SEEN_KEY='sanmao:knowledge:seen:v2';
const randomNames=['疾風的香蕉皮','冷靜的地瓜球','不想讀書的天才','暴走的猴頭菇','全靠直覺的王者','宇宙第一猜題員','有點聰明的豬','斷線的腦細胞','答非所問的勇者','香蕉研究博士','考試只寫名字','過期的知識王'];
const taunts=TAUNT_PROPS.map(prop=>prop.line);
let lastTauntIndex=[-1,-1];
function randomTaunt(seat){const choices=taunts.map((_,i)=>i).filter(i=>i!==lastTauntIndex[seat]);const index=pick(choices);lastTauntIndex[seat]=index;return index;}
const pick=list=>list[Math.floor(Math.random()*list.length)];
function read(storage,key,fallback){try{return JSON.parse(window[storage].getItem(key))??fallback;}catch{return fallback;}}
function write(storage,key,value){try{if(value===null)window[storage].removeItem(key);else window[storage].setItem(key,JSON.stringify(value));return true;}catch{return false;}}
function getWallet(){
  const value=read('localStorage',WALLET_KEY,null);
  if(!value||!Number.isSafeInteger(value.balance)||value.balance<0||!Array.isArray(value.history)||!value.transactions||typeof value.transactions!=='object')
    return normalizeInventory({balance:1000,wins:0,history:[],transactions:{}});
  if(!Number.isSafeInteger(value.wins))value.wins=value.history.filter(x=>x.result==='win').length;
  return normalizeInventory(value);
}
const audio=new AcademyAudio(read('localStorage',AUDIO_SETTINGS_KEY,{}));
const answerSounds=new AnswerSoundTracker();
function renderAudioControls(){
  for(const [channel,label] of [['music','配樂'],['effects','音效']]){
    const button=$('audio-'+channel),enabled=audio.settings[channel];
    button.setAttribute('aria-pressed',String(enabled));
    button.title=label+(enabled?'：開啟（點擊關閉）':'：關閉（點擊開啟）');
    $('audio-'+channel+'-label').textContent=label+(enabled?'':'關');
  }
}
for(const channel of ['music','effects'])$('audio-'+channel).onclick=()=>{
  audio.setSettings({...audio.settings,[channel]:!audio.settings[channel]});
  write('localStorage',AUDIO_SETTINGS_KEY,audio.settings);renderAudioControls();audio.unlock();
};
renderAudioControls();
// Browser media activation must happen in the gesture, not in a network reply.
// Capture before starting a match; audio toggle buttons handle their own state.
document.addEventListener('click',event=>{
  if(!event.target?.closest?.('.audio-controls'))audio.unlock();
},true);
document.addEventListener('keydown',event=>{
  if(!event.target?.closest?.('.audio-controls'))audio.unlock();
},true);
document.addEventListener('visibilitychange',()=>audio.setHidden(document.hidden));
window.addEventListener('pagehide',()=>audio.setHidden(true));
window.addEventListener('pageshow',()=>audio.setHidden(document.hidden));
let wallet=getWallet();
function refreshWallet(){const latest=read('localStorage',WALLET_KEY,null);if(latest&&Number.isSafeInteger(latest.balance)&&latest.balance>=0&&Array.isArray(latest.history)&&latest.transactions&&typeof latest.transactions==='object')wallet=getWallet();return wallet;}
let seenIds=normalizeSeen(read('localStorage',SEEN_KEY,[])),guestSeenIds=[];
function remember(ids){
  seenIds=rememberQuestions(rememberQuestions(seenIds,read('localStorage',SEEN_KEY,[])),ids);
  write('localStorage',SEEN_KEY,seenIds);
}
function currentSeen(){
  seenIds=rememberQuestions(seenIds,read('localStorage',SEEN_KEY,[]));
  return seenIds;
}
let storageWarningShown=false;
function storeWallet(){
  if(!write('localStorage',WALLET_KEY,wallet)&&!storageWarningShown){storageWarningShown=true;notice('此瀏覽器限制本機儲存，戰績與香蕉幣將無法跨重新整理保留。',true);}
  renderWallet();
}
// No admission transaction. A finished match may credit its winner exactly once.
function settle(view,seat){
  refreshWallet();
  const transactionId=view.id+':'+seat;
  if(Object.hasOwn(wallet.transactions,transactionId)&&wallet.transactions[transactionId]?.settled)return true;
  const result=view.winner===-1?'draw':view.winner===seat?'win':'loss';
  const reward=resultReward(result);
  wallet.transactions[transactionId]={settled:true,reward};
  wallet.balance+=reward;if(result==='win')wallet.wins++;
  wallet.history.unshift({id:view.id,result,opponent:view.names[1-seat],score:view.scores[seat],other:view.scores[1-seat],reward,fee:0,date:now(),stageId:view.stageId,skin:normalizeSkin(view.skins?.[seat])});
  wallet.history=wallet.history.slice(0,50);
  storeWallet();return true;
}
let mode='lobby',stageId=STAGES[0].id,roomCode='',role=null,transport=null,hostConnection=null;
let hostSkin=DEFAULT_SKIN,guestSkin=DEFAULT_SKIN;
let hostName='',guestName='',guestToken=null,token=null,guestReady=false,guestConnected=false;
let roomStatus='',match=null,view=null,clockOffset=0,botPlan=null,lastRenderKey='',pendingAnswer=null;
let renderedRound='',pendingRematch=null,series=emptySeries();
let lastSeenView='',tauntAt=0,remoteTauntAt=0,botTauntDue=0,lastStateAt=0,lastHeartbeat=0,hostAlive=true,receivedLobby=null;
let speeches=[null,null],speechNodes=[null,null];
const reactions=new ReactionDirector($('reaction-layer'),[$('p0'),$('p1')]);
const tauntEffects=new TauntEffects($('taunt-layer'),[$('p0'),$('p1')],(seat,prop)=>{
  if(view?.phase!=='answer')return;
  speeches[seat]={id:view.id,phase:view.phase,index:view.index,message:prop.reply,until:now()+1200};renderSpeeches(view);
},(seat,prop)=>{
  if(view?.phase!=='answer')return;
  speeches[seat]={id:view.id,phase:view.phase,index:view.index,message:prop.line,until:now()+TAUNT_DURATION_MS};renderSpeeches(view);
});
const session=()=>({
  mode,stageId,roomCode,role,hostName,guestName,hostSkin,guestSkin,guestToken,token,guestReady,guestSeenIds,series,match:role==='host'||mode==='bot'?match:null,botPlan});
function persist(){write('sessionStorage',SESSION_KEY,mode==='lobby'?null:session());}
function notice(message,error=false){$('notice').textContent=message;$('notice').classList.toggle('error',error);setHidden('notice',!message);}

function nickname(){const name=cleanName($('nickname').value);$('nickname').value=name;write('localStorage',NAME_KEY,name);return name;}
function renderWallet(){
  $('coins').textContent=fmt(wallet.balance);
  $('wins').textContent=wallet.wins;
  const history=$('history');history.replaceChildren();
  if(!wallet.history.length)history.append(e('div','empty-state','還沒有戰績，第一局就讓猴三毛驚艷吧！'));
  for(const row of wallet.history.slice(0,8)){
    const line=e('div','record');line.append(e('span','result-pill '+row.result,row.result==='win'?'勝利':row.result==='loss'?'落敗':'平手'),
      e('span','record-name',row.opponent+' · '+stageById(row.stageId).subtitle),e('strong','',fmt(row.score)+' : '+fmt(row.other)),
      e('time','',new Date(row.date).toLocaleDateString('zh-TW')));
    history.append(line);
  }
  renderCollection();
}
function costumeArt(id,extraClass=''){
  const skin=getSkin(id),art=e('div','costume-art '+extraClass);
  art.dataset.skin=skin.id;art.setAttribute('role','img');art.setAttribute('aria-label',skin.name);
  art.style.backgroundImage='url("'+skin.asset+'")';
  art.style.setProperty?.('--costume-fallback',art.style.backgroundImage);
  art.classList.toggle('sheet',skin.sheet);
  return art;
}
function renderCollection(){
  const equipped=getSkin(wallet.equippedSkin);
  $('profile-art').replaceChildren(costumeArt(equipped.id,'profile-costume'));
  $('current-skin').textContent=equipped.name;
  const list=$('skin-list');list.replaceChildren();
  $('skin-owned-count').textContent=wallet.ownedSkins.length+' / '+SKINS.length+' 款已收藏';
  for(const skin of SKINS){
    const owned=wallet.ownedSkins.includes(skin.id),active=wallet.equippedSkin===skin.id;
    const card=e('article','skin-card'+(active?' equipped':''));card.dataset.skin=skin.id;
    const visual=e('div','skin-visual');visual.append(e('span','skin-rarity',skin.rarity),costumeArt(skin.id,'collection-costume'));
    const title=e('h3','skin-title',skin.name);
    const label=e('small','skin-description');
    if(active||owned)label.textContent=active?'目前出戰造型':'已收藏・免費切換';
    else iconText(label,'coin',fmt(skin.price)+' 香蕉幣');
    const btn=e('button','button '+(owned?'secondary':'gold'),active?'已穿戴':owned?'穿戴':'解鎖並穿戴');
    btn.dataset.skinAction=skin.id;btn.disabled=active||(!owned&&wallet.balance<skin.price);
    if(!owned&&wallet.balance<skin.price)label.textContent='還差 '+fmt(skin.price-wallet.balance)+' 香蕉幣';
    btn.onclick=()=>{
      refreshWallet();
      const outcome=selectSkin(wallet,skin.id);
      if(!outcome.ok){notice(outcome.reason,true);renderWallet();return;}
      wallet=outcome.wallet;storeWallet();
      notice(outcome.purchased?'已解鎖「'+skin.name+'」！':'已穿戴「'+skin.name+'」。');
    };
    card.append(visual,title,label,btn);list.append(card);
  }
}
function renderArena(){
  $('bank-count').textContent=fmt(TOTAL_QUESTIONS)+' 題';
  $('category-count').textContent=TOTAL_CATEGORIES+' 領域・均衡抽題';
  iconText($('win-reward'),'coin','+'+WIN_REWARD);
}
function setScreen(screen){
  if(screen==='lobby'||screen==='room'){answerSounds.reset();audio.clearEffects();}
  for(const id of ['lobby','room','arena','result'])setHidden(id,id!==screen);
  setHidden('hero',screen!=='lobby');setHidden('history-panel',screen!=='lobby');setHidden('collection-panel',screen!=='lobby');
}
function lobby(){
  reactions.reset();tauntEffects.reset();
  transport?.close();transport=null;hostConnection=null;mode='lobby';role=null;match=null;view=null;botPlan=null;guestToken=null;token=null;guestName='';guestReady=false;guestConnected=false;guestSeenIds=[];hostSkin=DEFAULT_SKIN;guestSkin=DEFAULT_SKIN;receivedLobby=null;pendingAnswer=null;speeches=[null,null];speechNodes=[null,null];botTauntDue=0;
  lastRenderKey='';renderedRound='';pendingRematch=null;series=emptySeries();lastStateAt=0;hostAlive=true;roomStatus='';persist();setScreen('lobby');refreshWallet();renderArena();renderWallet();
}
function sendGuest(type,payload={}){
  return transport?.sendGuest({type,protocol:PROTOCOL,...payload})||false;
}
function sendHost(conn,type,payload={}){
  return transport?.sendHost(conn,{type,protocol:PROTOCOL,...payload})||false;
}
function lobbyInfo(){return {hostName,guestName,hostSkin,guestSkin,guestReady,guestConnected,stageId,hostReady:mode==='host'&&guestConnected,series,rematch:match?.phase==='finished'?{id:match.id,ready:match.rematchReady||[false,false]}:null};}
function broadcast(){
  if(role!=='host')return;
  if(hostConnection)sendHost(hostConnection,'state',{lobby:lobbyInfo(),view:publicView(match,1)});
}
function hostSync(){persist();view=publicView(match,0);if(view)applyView(view,0);else renderRoom();broadcast();}
function roomSeat(id,name,label,ready,skinId){
  const node=$(id);node.replaceChildren();node.className='seat'+(name?' occupied':'');
  node.append(name?costumeArt(skinId,'seat-costume'):iconText(e('div','seat-avatar'),'desk',''),e('div','seat-name',name||'等待玩家加入'),e('div','seat-status',name?label+(ready?' · 已準備':'')+' · '+getSkin(skinId).name:'空座位'));
}
function renderRoom(){
  setScreen('room');
  const info=role==='host'?lobbyInfo():receivedLobby||{hostName:'',guestName:nickname(),guestSkin,hostSkin,guestConnected:false,guestReady:false,stageId};
  $('room-code').textContent=roomCode;$('connection-status').textContent=roomStatus||'等待好友連線…';
  roomSeat('seat0',info.hostName,role==='host'?'你・房主':'房主',false,info.hostSkin);
  roomSeat('seat1',info.guestName,role==='guest'?'你・挑戰者':info.guestConnected?'已入座':'暫時離線',info.guestReady,info.guestSkin);
  $('room-stage').textContent=stageById(info.stageId).name;$('room-reward').replaceChildren(e('span','','免費對戰　｜　勝利獲得 '),uiIcon('coin'),e('span','',WIN_REWARD+' 香蕉幣'));
  $('ready').textContent=role==='host'?'開始對戰':info.guestReady?'取消準備':'準備好了';
  $('ready').disabled=role==='host'?(!info.guestConnected||!info.guestReady||!hostConnection):(!receivedLobby||!hostAlive);
  setHidden('reconnect',role!=='guest'||hostAlive);
}
function refreshConnectedView(seat){
  if(view?.phase==='finished')refreshRematchControls();
  else if(view)renderBattle(view,seat,true);
  else renderRoom();
}
function resetGuestRematch(){
  if(match?.phase==='finished')match.rematchReady=[Boolean(match.rematchReady?.[0]),false];
}
function createTransport(){
  const handlers={
    onStatus(state,detail){
      roomStatus=detail;
      if(role==='guest'&&state!=='connected'){hostAlive=false;pendingRematch=null;refreshConnectedView(1);}
      if(!view)renderRoom();
    },
    onHostMessage:onHostMessage,
    onConnectionClosed(conn){
      if(conn!==hostConnection)return;
      hostConnection=null;guestConnected=false;guestReady=false;
      roomStatus='好友暫時離線，等待重新連線。';
      resetGuestRematch();refreshConnectedView(0);
      persist();
    },
    onGuestOpen(){sendGuest('hello',{name:guestName,token,skin:guestSkin,seen:encodeSeen(currentSeen())});},
    onGuestMessage:onGuestMessage
  };
  return new PeerRoom(handlers,{namespace:PROTOCOL});
}
async function openHost({restore=false}={}){
  if(!restore){
    series=emptySeries();refreshWallet();hostSkin=wallet.equippedSkin;
    mode='host';role='host';roomCode=roomId();hostName=nickname();guestName='';guestReady=false;guestConnected=false;guestToken=null;match=null;view=null;
  }
  mode='host';role='host';hostConnection=null;guestConnected=false;guestReady=false;resetGuestRematch();roomStatus='正在建立好友房…';transport=createTransport();persist();
  if(match)applyView(publicView(match,0),0);else renderRoom();
  try{await transport.host(roomCode);if(role==='host'){roomStatus='房間已就緒，請分享邀請連結。';if(!match)renderRoom();}}
  catch(err){if(role==='host'){roomStatus=String(err.message||err);if(!match)renderRoom();else notice(roomStatus,true);}}
}
async function openGuest(code,{restore=false}={}){
  if(!validRoomCode(code)){notice('請輸入 6 位數字房號。',true);return;}
  mode='guest';role='guest';roomCode=String(code);if(!restore){refreshWallet();guestSkin=wallet.equippedSkin;guestName=nickname();token=uid();}
  hostAlive=false;receivedLobby=null;view=null;roomStatus='正在尋找房主…';transport=createTransport();persist();renderRoom();
  try{await transport.join(roomCode);}catch(err){roomStatus=err.message;renderRoom();}
}
function onHostMessage(msg,conn){
  if(!msg||msg.protocol!==PROTOCOL)return;
  if(msg.type==='hello'){
    if(typeof msg.token!=='string'||!/^([0-9a-f]{32})$/.test(msg.token))return;
    if(guestToken&&guestToken!==msg.token){sendHost(conn,'reject',{reason:'此房間已滿。'});return;}
    if(guestToken===msg.token&&hostConnection&&hostConnection!==conn){const old=hostConnection;hostConnection=null;try{old.close();}catch{}}
    const sameGuest=guestToken===msg.token;
    hostConnection=conn;guestToken=msg.token;guestName=cleanName(msg.name);guestSkin=normalizeSkin(msg.skin);guestConnected=true;guestSeenIds=rememberQuestions(sameGuest?guestSeenIds:[],decodeSeen(msg.seen));roomStatus='好友已入座！';
    sendHost(conn,'welcome',{lobby:lobbyInfo(),view:publicView(match,1)});
    persist();refreshConnectedView(0);return;
  }
  if(conn!==hostConnection)return;
  if(msg.type==='ping'){sendHost(conn,'pong',{serverNow:now()});return;}
  if(msg.type==='ready'&&!match){guestReady=msg.ready===true;guestSeenIds=rememberQuestions(guestSeenIds,decodeSeen(msg.seen));hostSync();}
  if(msg.type==='answer'&&match&&msg.id===match.id){
    if(submitAnswer(match,1,msg.choice,msg.round,now())){hostSync();}
    else broadcast();
  }
  if(msg.type==='rematch'&&match?.phase==='finished'&&msg.id===match.id){
    guestSeenIds=rememberQuestions(guestSeenIds,decodeSeen(msg.seen));
    voteRematch(1);return;
  }
  if(msg.type==='taunt'&&match&&view&&view.phase!=='finished'&&now()-remoteTauntAt>=2500&&Number.isInteger(msg.index)&&msg.index>=0&&msg.index<taunts.length){remoteTauntAt=now();showTaunt(1,msg.index);}
  if(msg.type==='leave'){guestReady=false;guestConnected=false;resetGuestRematch();if(!match)guestToken=null;hostConnection=null;guestName=match?guestName:'';try{conn.close();}catch{}hostSync();}
}
function onGuestMessage(msg){
  if(!msg||msg.protocol!==PROTOCOL)return;
  if(msg.type==='reject'){roomStatus=msg.reason||'房間無法加入';hostAlive=false;transport.close();renderRoom();return;}
  if(msg.type==='pong'){const wasAlive=hostAlive;hostAlive=true;lastStateAt=now();if(!wasAlive)refreshConnectedView(1);return;}
  if(msg.type==='taunt'&&view&&view.phase!=='finished'&&now()-remoteTauntAt>=2500&&Number.isInteger(msg.index)&&msg.index>=0&&msg.index<taunts.length){remoteTauntAt=now();showTaunt(0,msg.index);return;}
  if(!['welcome','state'].includes(msg.type)||!msg.lobby||!STAGES.some(s=>s.id===msg.lobby.stageId))return;
  if(msg.view&&(!/^[0-9a-f]{32}$/.test(msg.view.id)||!['answer','reveal','finished'].includes(msg.view.phase)||!STAGES.some(s=>s.id===msg.view.stageId)||!Array.isArray(msg.view.scores)||!Array.isArray(msg.view.locked)||!Array.isArray(msg.view.selected)||!Array.isArray(msg.view.names)||!Array.isArray(msg.view.skins)||msg.view.skins.length!==2||!Array.isArray(msg.view.correctCounts)||!Array.isArray(msg.view.streaks)||!Array.isArray(msg.view.bestStreaks)||!Array.isArray(msg.view.choices)||!Array.isArray(msg.view.gain)||!Array.isArray(msg.view.roundLog)))return;
  if(msg.type==='welcome')transport.confirmJoined();
  hostAlive=true;lastStateAt=now();receivedLobby=msg.lobby;stageId=msg.lobby.stageId;hostName=cleanName(msg.lobby.hostName);roomStatus='已入座，等待對戰開始。';persist();
  if(msg.view){
    if(view&&msg.view.id===view.id&&msg.view.revision<view.revision)return;
    clockOffset=msg.view.serverNow-now();
    if(pendingAnswer&&(msg.view.locked[1]||msg.view.index!==pendingAnswer.round||msg.view.id!==pendingAnswer.id||msg.view.phase!=='answer'))pendingAnswer=null;
    if(pendingRematch&&(msg.view.id!==pendingRematch||msg.lobby.rematch?.ready?.[1]))pendingRematch=null;
    view=msg.view;applyView(view,1);
  }else{view=null;pendingAnswer=null;lastRenderKey='';renderRoom();}
}
function startHostMatch(){
  if(!guestConnected||!guestReady||!hostConnection)return;
  const id=uid();
  match=createMatch({id,stageId,names:[hostName,guestName],skins:[hostSkin,guestSkin],seenIds:currentSeen(),guestSeenIds});remember(match.deck.map(q=>q.id));guestReady=false;lastRenderKey='';speeches=[null,null];botTauntDue=0;hostSync();
}
function startBot(){
  if(mode!=='bot')series=emptySeries();
  refreshWallet();
  const id=uid();
  mode='bot';role=null;match=createMatch({id,stageId,names:[nickname(),'翰林學士'],skins:[wallet.equippedSkin,DEFAULT_SKIN],seenIds:currentSeen()});remember(match.deck.map(q=>q.id));
  view=publicView(match,0);botPlan=null;lastRenderKey='';speeches=[null,null];botTauntDue=0;persist();applyView(view,0);
}
function planBot(){
  const stage=stageById(match.stageId),q=match.deck[match.index];
  const correct=Math.random()<stage.accuracy;
  const choices=[0,1,2,3].filter(i=>i!==q.correct);
  return {index:match.index,choice:correct?q.correct:pick(choices),due:match.started+Math.round(1200+Math.random()*(ANSWER_MS-1200-600))};
}
function tick(){
  if((role==='host'||mode==='bot')&&match&&match.phase!=='finished'){
    let changed=false;
    if(mode==='bot'&&match.phase==='answer'&&!match.answers[1]){
      if(!botPlan||botPlan.index!==match.index){botPlan=planBot();persist();}
      if(now()>=botPlan.due)changed=submitAnswer(match,1,botPlan.choice,match.index,botPlan.due,now())||changed;
    }
    changed=advance(match,now())||changed;
    if(changed){if(role==='host')hostSync();else{persist();view=publicView(match,0);applyView(view,0);}}
  }
  if(role==='guest'){
    if(now()-lastHeartbeat>3000){lastHeartbeat=now();sendGuest('ping');}
    if(hostAlive&&now()-lastStateAt>11000){hostAlive=false;roomStatus='房主連線中斷，重連後會同步進度。';pendingRematch=null;refreshConnectedView(1);}
  }
  if(view?.phase==='answer'||view?.phase==='reveal'){
    updateTimer(view);
    if(mode==='bot'&&botTauntDue&&now()>=botTauntDue){botTauntDue=0;showTaunt(1,randomTaunt(1));}
    renderSpeeches(view);tauntEffects.tick(remainingMs(view));
  }
}
function remainingMs(v){return Math.max(0,v.deadline-(now()+(role==='guest'?clockOffset:0)));}
function updateTimer(v){
  const revealed=v.phase==='reveal';
  const remaining=remainingMs(v);
  const bar=$('timer-bar');bar.style.width=(revealed?100:Math.max(0,Math.min(100,remaining/ANSWER_MS*100)))+'%';
  bar.classList.toggle('urgent',!revealed&&remaining<3000);
  bar.classList.toggle('revealed',revealed);
  $('timer-text').classList.toggle('revealed',revealed);
  $('timer-text').textContent=revealed?'答案揭曉':(remaining/1000).toFixed(1);
  setHidden('timer-unit',revealed);
}
// Each displayed player owns a speech bubble. Keep manually triggered speech
// separate from match state so incoming score updates do not erase a taunt.
const battlePhrases={
 ready:['知識就是力量！','準備好了嗎？','香蕉腦袋，啟動！','這題有點意思！'],
 locked:['我選好了！','答案鎖定！','換你啦！','哼，這題我有把握！'],
 correct:['漂亮！這題拿下！','答對啦！','知識王就是我！','小菜一碟！'],
 wrong:['咦？這題有陷阱！','被題目騙啦！','下一題再追回來！','我的香蕉腦袋！'],
 timeout:['時間過太快了！','糟了，來不及！','猴急也沒用呀！']
};
function poseState(v,seat){
  if(v.phase==='reveal'){
    if(v.selected[seat]===null)return 'timeout';
    if(v.selected[seat]===v.correct)return 'correct';
    return 'wrong';
  }
  return v.locked[seat]?'locked':'ready';
}
function autoSpeech(v,seat,state){
  if(state==='correct'&&v.streaks[seat]>1)return v.streaks[seat]>=5?'火力全開！'+v.streaks[seat]+' 連答！':'連答 '+v.streaks[seat]+' 題！勢不可擋！';
  const reaction=reactionSpeech(v,seat);if(reaction)return reaction;
  const phrases=battlePhrases[state];
  return phrases[(v.index+seat+v.correctCounts[seat])%phrases.length];
}
function showTaunt(seat,index){
  if(!view||view.phase==='finished')return;
  speeches[seat]={id:view.id,phase:view.phase,index:view.index,message:taunts[index],until:now()+3000};
  renderSpeeches(view);
  tauntEffects.launch(seat,role==='guest'?1:0,index,remainingMs(view));
}
function renderSpeeches(v){
  let viewport=null;
  for(const seat of [0,1]){
    const node=speechNodes[seat];if(!node)continue;
    const entry=speeches[seat],active=entry?.id===v.id&&entry.until>now()&&(v.phase!=='reveal'||(entry.phase==='reveal'&&entry.index===v.index));
    const state=poseState(v,seat),text=active?entry.message:autoSpeech(v,seat,state);
    // Speech can wrap when it changes, moving the question on mobile even
    // without a new answer packet. Preserve the same question anchor.
    if(node.textContent!==text||node.classList.contains?.('taunting')!==Boolean(active)){
      viewport??=captureQuestionViewport($('question-card'),$('options'));
      if(node.textContent!==text)node.textContent=text;
      node.classList.toggle('taunting',active);
    }
    if(entry&&!active)speeches[seat]=null;
  }
  if(viewport)restoreQuestionViewport(viewport,$('question-card'),$('options'),false);
}
function playerCard(id,v,seat,localSeat){
  const node=$(id),previousArt=node.querySelector?.('.battle-costume');
  const skin=getSkin(v.skins?.[seat]),state=poseState(v,seat),revealed=v.phase==='reveal';
  const artKey=v.id+':'+v.index+':'+v.phase+':'+seat;
  const cardKey=[artKey,skin.id,state,v.scores[seat],v.streaks[seat],v.gain[seat],v.names[seat]].join(':');
  if(node.dataset.cardKey===cardKey&&previousArt)return;
  node.dataset.cardKey=cardKey;
  // Keep the moving canvas alive across state/reconnection updates within the same phase.
  const art=previousArt?.dataset.artKey===artKey&&previousArt.dataset.skin===skin.id
    ?previousArt:costumeArt(skin.id,'battle-costume');
  node.replaceChildren();art.dataset.artKey=artKey;
  art.dataset.facing=mirroredForSide(skin.id,seat===localSeat?1:-1)?'mirrored':'natural';
  const correct=state==='correct',stats=e('div','battle-stats');
  const speech=e('div','avatar-speech');speech.setAttribute('aria-live','polite');speechNodes[seat]=speech;
  const labels={ready:'作答中',locked:'已鎖定'};
  for(const pose of ['ready','locked','correct','wrong','timeout'])art.classList.toggle('pose-'+pose,pose===state);
  const pedestal=e('div','battle-portrait portrait-'+state);
  node.dataset.comboLevel=String(streakLevel(v.streaks[seat]));node.dataset.victory=String(correct);
  addVictoryEffect(pedestal,v.streaks[seat],correct);
  if(correct){
    const burst=e('div','avatar-effects answer-sparks'+(v.streaks[seat]>1?' combo-sparks':''));
    burst.setAttribute('aria-hidden','true');
    for(let i=0;i<5;i++)burst.append(uiIcon('spark','spark-'+i));
    pedestal.append(burst);
  }else if(state==='wrong'||state==='timeout'){
    const miss=uiIcon(state==='timeout'?'clock':'drop','answer-miss');pedestal.append(miss);
  }
  pedestal.append(art);
  if(revealed)pedestal.append(verdictSeal(state,'portrait-verdict'));
  else pedestal.append(e('span','pose-status',labels[state]));
  const character=e('div','battle-character');character.append(speech,pedestal);
  stats.append(e('div','player-label',seat===localSeat?'你的分數':mode==='bot'?'電腦關主':'好友對手'),
    e('div','score-name',v.names[seat]),e('div','skin-caption',skin.name),e('div','score-number',fmt(v.scores[seat])));
  const detail=e('div','score-detail');detail.append(e('span','','答對 '+v.correctCounts[seat]+' 題'));
  if(v.streaks[seat]>1)detail.append(iconText(e('span','streak'),'laurel',v.streaks[seat]+' 連答 ×'+streakMultiplier(v.streaks[seat]).toFixed(2)+(v.streaks[seat]>=5?'・火力全開':'')));
  stats.append(detail);if(revealed&&v.gain[seat])stats.append(e('div','score-gain','+'+fmt(v.gain[seat])));
  node.append(character,stats);
}
function applyView(v,seat){
  const cue=answerSounds.observe(v,seat);if(cue)audio.play(cue);
  if(role==='guest'&&v.questionId&&lastSeenView!==v.id+':'+v.index){
    lastSeenView=v.id+':'+v.index;remember([v.questionId]);
  }
  if(role==='guest'&&v.phase==='finished')remember(v.roundLog.map(q=>q.questionId));
  if(v.phase==='finished'){
    if(role!=='guest'&&series.lastMatchId!==v.id){series=recordFinishedMatch(series,v);persist();}
    settle(v,seat);renderResult(v,seat);return;
  }
  renderBattle(v,seat);
}
function renderBattle(v,seat,force=false){
  if(!v||v.phase==='finished')return;
  const renderKey=v.id+':'+v.revision+':'+seat+':'+hostAlive+':'+guestConnected+':'+Boolean(pendingAnswer);
  if(!force&&lastRenderKey===renderKey)return;
  const first=$('arena').hidden,round=v.id+':'+v.index;
  const newRound=first||round!==renderedRound;
  const viewport=captureQuestionViewport($('question-card'),$('options'));
  if(viewport&&document.activeElement?.closest?.('#options'))document.activeElement.blur();
  renderedRound=round;lastRenderKey=renderKey;setScreen('arena');
  $('battle-mode').textContent=mode==='bot'?'SOLO CHALLENGE / 關主挑戰':'LIVE BATTLE / 好友對戰';
  $('battle-stage').textContent=stageById(v.stageId).name;
  const standings=activeSeries(),line=$('series-inline');
  line.hidden=standings.played===0;
  line.textContent='累計 '+standings.played+' 局・你 '+standings.wins[seat]+' 勝 / 對手 '+standings.wins[1-seat]+' 勝・'+leaderLabel(standings,seat);
  $('round-number').textContent='第 '+(v.index+1)+' / '+ROUND_COUNT+' 題';
  const dots=$('round-dots');dots.replaceChildren();for(let i=0;i<ROUND_COUNT;i++)dots.append(e('span','dot '+(i<v.index?'done':i===v.index?'current':'')));
  tauntEffects.sync(v);playerCard('p0',v,seat,seat);playerCard('p1',v,1-seat,seat);renderSpeeches(v);reactions.show(v,seat);tauntEffects.tick(remainingMs(v));
  setHidden('special',v.index!==ROUND_COUNT-1);setHidden('arena-reconnect',role!=='guest'||hostAlive);
  $('category').textContent=v.category;const body=$('question-body');const options=$('options');const feedback=$('answer-feedback');body.replaceChildren();options.replaceChildren();feedback.replaceChildren();
    body.textContent=v.prompt;
    const reveal=v.phase==='reveal';
    // A pending guest answer is highlighted immediately, before network acknowledgement.
    // Never display an opponent's chosen answer before the authoritative reveal.
    const pending=pendingAnswer?.id===v.id&&pendingAnswer.round===v.index;
    const selected=v.selected[seat]??(!reveal&&pending?pendingAnswer.choice:null);
    const opponentSelected=reveal?v.selected[1-seat]:null;
    const opponentLocked=v.locked[1-seat];
    $('question-card').dataset.phase=v.phase;
    $('battle-status').textContent=reveal?'答案揭曉':v.locked[seat]||pending?'已鎖定答案，等待對方':opponentLocked?'對手已經作答！':'搶答中・時間就是分數';
    if((role==='guest'&&!hostAlive)||(role==='host'&&!guestConnected))$('battle-status').textContent+=' · '+(role==='guest'?'正在重連':'對手離線');
    v.choices.forEach((choice,i)=>{
      const btn=e('button','option');
      btn.append(e('span','letter','ABCD'[i]),e('span','option-text',choice));
      btn.dataset.choice=i;
      const isMine=i===selected,isOpponent=i===opponentSelected;
      const outcome=reveal?(i===v.correct?'correct':isMine||isOpponent?'wrong':''):'';
      if(outcome)btn.classList.add(outcome);
      if(isMine)btn.classList.add('my-choice');
      if(isOpponent)btn.classList.add('opponent-choice');
      if(!reveal&&isMine)btn.classList.add('selected');
      btn.setAttribute('aria-pressed',String(isMine));
      if(outcome||isMine||isOpponent){
        const trail=e('span','option-trail');
        if(outcome)trail.append(verdictSeal(outcome,'option-verdict'));
        if(isMine||isOpponent){
          const tags=e('span','option-tags');
          if(isMine)tags.append(e('span','option-tag self-tag',reveal?'你':'已鎖定'));
          if(isOpponent)tags.append(e('span','option-tag rival-tag','對手'));
          trail.append(tags);
        }
        btn.append(trail);
      }
      btn.disabled=v.phase!=='answer'||v.locked[seat]||pending||(role==='guest'&&!hostAlive);
      btn.onclick=()=>answer(i);options.append(btn);
    });
    if(reveal){
      const state=poseState(v,seat);
      feedback.append(verdictSeal(state,'feedback-verdict'),e('strong','round-points','+'+fmt(v.gain[seat])+' 分'),e('span','round-explanation',v.explanation));
    }else if(v.locked[seat]||pending)feedback.textContent='答案已送出，揭曉前不顯示對手選項。';
  updateTimer(v);
  if(viewport)settleQuestionViewport(viewport,$('question-card'),$('options'),newRound||v.phase==='reveal',()=>lastRenderKey===renderKey&&!$('arena').hidden);
  else if(first)window.scrollTo({top:0,behavior:'instant'});
}
function answer(choice){
  if(!view||view.phase!=='answer')return;
  if(role==='guest'){
    if(!hostAlive||view.locked[1]||pendingAnswer)return;
    const msg={id:view.id,choice,round:view.index};
    if(!sendGuest('answer',msg)){notice('送出失敗，請稍後再試。',true);return;}
    pendingAnswer=msg;renderBattle(view,1,true);
  }else{
    if(submitAnswer(match,0,choice,match.index,now())){
      if(role==='host')hostSync();else{persist();view=publicView(match,0);applyView(view,0);}
    }
  }
}
// The host owns the rematch votes. Each vote is scoped to the finished match ID.
function voteRematch(seat){
  if(role!=='host'||match?.phase!=='finished'||!guestConnected||!hostConnection)return;
  const ready=match.rematchReady??(match.rematchReady=[false,false]);
  ready[seat]=true;
  if(ready.every(Boolean)){guestReady=true;startHostMatch();}
  else hostSync();
}
function requestRematch(){
  if(view?.phase!=='finished')return;
  if(mode==='bot'){startBot();return;}
  if(role==='host')voteRematch(0);
  else if(role==='guest'&&hostAlive&&receivedLobby?.guestConnected){
    if(!sendGuest('rematch',{id:view.id,seen:encodeSeen(currentSeen())})){
      notice('無法送出再戰邀請，請重新連線。',true);return;
    }
    pendingRematch=view.id;refreshRematchControls();
  }
}
function refreshRematchControls(){
  const button=$('rematch-button'),status=$('rematch-status'),reconnect=$('rematch-reconnect');
  if(!button||!status||view?.phase!=='finished')return;
  if(mode==='bot'){button.disabled=false;button.textContent='再來一局';status.hidden=true;return;}
  const state=role==='host'?{id:match.id,ready:match.rematchReady}:receivedLobby?.rematch;
  const ready=state?.id===view.id&&Array.isArray(state.ready)?state.ready:[false,false];
  const seat=role==='guest'?1:0,connected=role==='host'?guestConnected&&Boolean(hostConnection):hostAlive&&receivedLobby?.guestConnected;
  const waiting=Boolean(ready[seat])||pendingRematch===view.id;
  button.disabled=!connected||waiting;
  button.textContent=waiting?'已準備・等待對手':'再來一局';
  status.hidden=false;
  status.textContent=!connected?'對手暫時離線，重新連線後可再戰。':ready[1-seat]&&!waiting?'對手已準備！按下「再來一局」直接開戰。':waiting?'等待對手同意再戰（'+ready.filter(Boolean).length+' / 2）':'雙方按下「再來一局」即可原房間直接開戰。';
  if(reconnect)reconnect.hidden=role!=='guest'||hostAlive;
}
function activeSeries(){return role==='guest'?normalizeSeries(receivedLobby?.series):series;}
function leaderLabel(standings,seat){
  const leader=seriesLeader(standings);
  return leader===-1?'目前平手':leader===seat?'你目前領先':'對手目前領先';
}
function renderSeriesSummary(v,seat){
  const standings=activeSeries(),leader=seriesLeader(standings);
  const panel=e('section','series-panel');panel.id='series-panel';panel.setAttribute('aria-label','本次對戰累積戰績');
  const heading=e('div','series-heading');
  const title=e('div','series-title');title.append(uiIcon('laurel'),e('h3','','本輪交手戰績'));
  const label=e('span','series-lead '+(leader===-1?'draw':leader===seat?'leading':'trailing'),leaderLabel(standings,seat));
  label.dataset.leader=leader===-1?'draw':leader===seat?'local':'rival';
  heading.append(title,label);panel.append(heading);
  const totals=e('div','series-totals');
  totals.append(e('span','','已完成 '+fmt(standings.played)+' 局'),e('span','','平手 '+fmt(standings.draws)+' 局'));panel.append(totals);
  const grid=e('div','series-players');
  for(const player of [seat,1-seat]){
    const card=e('div','series-player'+(leader===player?' series-player-leader':''));card.dataset.seat=String(player);
    const who=e('span','series-name',v.names[player]+(player===seat?'（你）':'（對手）'));
    const wins=e('strong','series-wins',fmt(standings.wins[player])+' 勝');
    const points=e('small','series-points','累積 '+fmt(standings.points[player])+' 分');
    card.append(who,wins,points);grid.append(card);
  }
  panel.append(grid);
  const meter=e('div','series-meter');meter.setAttribute('aria-hidden','true');
  for(const player of [seat,1-seat]){
    const bar=e('span',player===seat?'series-meter-you':'series-meter-rival');
    const decided=standings.wins[0]+standings.wins[1];bar.style.flexGrow=decided?String(standings.wins[player]):'1';meter.append(bar);
  }
  panel.append(meter,e('small','series-note','以勝場數判定領先；總得分供參考。再次開局繼續累積，返回大廳另開新房重計。'));
  return panel;
}
function renderResult(v,seat){
  reactions.reset();tauntEffects.reset();
  const key='result:'+v.id+':'+v.revision;if(lastRenderKey===key){refreshRematchControls();return;}lastRenderKey=key;
  setScreen('result');const node=$('result');node.replaceChildren();
  renderResultSummary(node,v,seat,{costumeArt,uiIcon,fmt,roundCount:ROUND_COUNT,winReward:WIN_REWARD,mode});
  const actions=e('div','result-actions');
  const again=e('button','button primary','再來一局');again.id='rematch-button';again.onclick=requestRematch;
  const back=e('button','button secondary','返回大廳');back.onclick=()=>{if(role==='guest')sendGuest('leave');lobby();notice('');};
  actions.append(again);
  if(role==='host'){
    const room=e('button','button secondary','返回備戰室');
    room.onclick=()=>{match=null;view=null;guestReady=false;lastRenderKey='';hostSync();};
    actions.append(room);
  }
  if(role==='guest'){
    const reconnect=e('button','button secondary','重新連線');reconnect.id='rematch-reconnect';reconnect.hidden=true;
    reconnect.onclick=()=>{transport?.reconnect();roomStatus='正在重新連線…';};
    actions.append(reconnect);
  }
  actions.append(back);
  const status=e('p','rematch-status');status.id='rematch-status';status.setAttribute('role','status');
  node.append(actions,status,renderSeriesSummary(v,seat));refreshRematchControls();
  const review=e('div','result-history');review.append(e('h3','','這一局的題目解析'));const list=e('div','review-list');
  for(const item of v.roundLog){const row=e('div','review-row');row.append(e('strong','',item.round+'. '+item.prompt),e('small','','正解：'+item.correct+'　｜　你：'+item.answers[seat]+'　｜　得分：'+fmt(item.gain[seat])));list.append(row);}
  review.append(list);node.append(review);window.scrollTo({top:0,behavior:'instant'});
}
function leave(){
  if(match&&match.phase!=='finished'||view&&view.phase!=='finished'){
    if(!confirm('確定離開這場對戰？本局不會取得獎勵。'))return;
  }
  if(role==='guest')sendGuest('leave');lobby();notice('');
}
$('nickname').value=read('localStorage',NAME_KEY,pick(randomNames));$('nickname').onchange=nickname;
$('random-name').onclick=()=>{$('nickname').value=pick(randomNames);nickname();};
$('host').onclick=()=>openHost();$('join').onclick=()=>openGuest($('room-input').value.trim());$('bot').onclick=startBot;
$('room-input').oninput=()=>{$('room-input').value=$('room-input').value.replace(/\D/g,'').slice(0,6);};
$('ready').onclick=()=>{
  if(role==='host')startHostMatch();
  else if(receivedLobby){
    if(!sendGuest('ready',{ready:!receivedLobby.guestReady,seen:encodeSeen(currentSeen())}))notice('無法送出準備狀態，請重新連線。',true);
  }
};
$('reconnect').onclick=()=>{transport?.reconnect();roomStatus='正在重新連線…';renderRoom();};
$('arena-reconnect').onclick=()=>{transport?.reconnect();roomStatus='正在重新連線…';if(view)renderBattle(view,1,true);};
$('leave-room').onclick=leave;$('quit').onclick=leave;
$('copy-code').onclick=async()=>{
  const url=new URL(location.href);url.searchParams.set('room',roomCode);url.searchParams.set('v','140');
  try{await navigator.clipboard.writeText(url.href);notice('已複製邀請連結，傳給好友即可。');}
  catch{notice('邀請房號：'+roomCode+'（此瀏覽器無法使用剪貼簿）');}
};
$('taunt').onclick=()=>{
  if(!view||view.phase==='finished'||now()-tauntAt<2500)return;
  tauntAt=now();const seat=role==='guest'?1:0,index=randomTaunt(seat);
  showTaunt(seat,index);
  if(role==='guest')sendGuest('taunt',{index});else if(role==='host'&&hostConnection)sendHost(hostConnection,'taunt',{index});
  else if(mode==='bot')botTauntDue=now()+650;
};
$('open-collection').onclick=()=>$('collection-panel').scrollIntoView({behavior:'smooth',block:'start'});
$('rules').onclick=()=>$('rule-dialog').showModal();$('close-rules').onclick=()=>$('rule-dialog').close();
document.addEventListener('keydown',event=>{
  if(event.target.matches('input,textarea,button')||$('rule-dialog').open||$('arena').hidden)return;
  if(/^[1-4]$/.test(event.key)){event.preventDefault();answer(Number(event.key)-1);}
});
window.addEventListener('pagehide',persist);
window.addEventListener('storage',event=>{if(event.key===WALLET_KEY){refreshWallet();renderWallet();}if(event.key===AUDIO_SETTINGS_KEY){audio.setSettings(read('localStorage',AUDIO_SETTINGS_KEY,{}));renderAudioControls();}});
const invite=new URLSearchParams(location.search).get('room');if(validRoomCode(invite))$('room-input').value=invite;
renderArena();renderWallet();
const saved=read('sessionStorage',SESSION_KEY,null);
if(saved&&['bot','host','guest'].includes(saved.mode)&&(!validRoomCode(invite)||invite===saved.roomCode)){
  ({mode,stageId,roomCode,role,hostName,guestName,hostSkin=DEFAULT_SKIN,guestSkin=DEFAULT_SKIN,guestToken,token,guestReady,guestSeenIds=[],match,botPlan}=saved);series=normalizeSeries(saved.series);
  if(mode==='bot'&&match){view=publicView(match,0);applyView(view,0);}
  else if(mode==='host'&&validRoomCode(roomCode))openHost({restore:true});
  else if(mode==='guest'&&validRoomCode(roomCode)&&token)openGuest(roomCode,{restore:true});
  else lobby();
}
setInterval(tick,100);
