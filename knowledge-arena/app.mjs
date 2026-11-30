import {BUILD,PROTOCOL,STAGES,ROUND_COUNT,ANSWER_MS,TOTAL_QUESTIONS,normalizeSeen,rememberQuestions,encodeSeen,decodeSeen,stageById,validRoomCode,cleanName,streakMultiplier,createMatch,advance,submitAnswer,publicView} from './core.mjs?v=020';
import {PeerRoom} from './peer-room.mjs';

const $=id=>document.getElementById(id);
const e=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
const fmt=n=>Number(n||0).toLocaleString('zh-TW');
const setHidden=(id,hidden)=>$(id).hidden=hidden;
const now=()=>Date.now();
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const roomId=()=>String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0');
const NAME_KEY='sanmao:knowledge:profile:v1',SESSION_KEY='sanmao:knowledge:room:v2',WALLET_KEY='sanmao:knowledge:wallet:v1',SEEN_KEY='sanmao:knowledge:seen:v2';
const randomNames=['疾風的香蕉皮','冷靜的地瓜球','不想讀書的天才','暴走的猴頭菇','全靠直覺的王者','宇宙第一猜題員','有點聰明的豬','斷線的腦細胞','答非所問的勇者','香蕉研究博士','考試只寫名字','過期的知識王'];
const taunts=['你的腦袋是不是還在載入？','香蕉都熟了，你答了沒？','這手速，我去泡杯茶都來得及。','我閉著眼都不一定答得對，你居然答對了！','知識是力量，亂猜是勇氣。','不要慌，下一題還能翻盤！','這題你會嗎？不會我也不會。','別急，香蕉幣先交給我保管。'];
const pick=list=>list[Math.floor(Math.random()*list.length)];
function read(storage,key,fallback){try{return JSON.parse(window[storage].getItem(key))??fallback;}catch{return fallback;}}
function write(storage,key,value){try{if(value===null)window[storage].removeItem(key);else window[storage].setItem(key,JSON.stringify(value));return true;}catch{return false;}}
function getWallet(){
  const value=read('localStorage',WALLET_KEY,null);
  if(!value||!Number.isSafeInteger(value.balance)||value.balance<0||!Array.isArray(value.history)||!value.transactions||typeof value.transactions!=='object')
    return {balance:1000,wins:0,history:[],transactions:{}};
  if(!Number.isSafeInteger(value.wins))value.wins=value.history.filter(x=>x.result==='win').length;
  return value;
}
let wallet=getWallet();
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
function charge(id,fee){
  if(Object.hasOwn(wallet.transactions,id))return true;
  if(wallet.balance<fee)return false;
  wallet.balance-=fee;wallet.transactions[id]={fee,settled:false};storeWallet();return true;
}
function settle(view,seat){
  const fee=stageById(view.stageId).fee;
  if(!charge(view.id,fee))return false;
  const tx=wallet.transactions[view.id];if(tx.settled)return true;
  const result=view.winner===-1?'draw':view.winner===seat?'win':'loss';
  const reward=result==='win'?fee*2:result==='draw'?fee:0;
  tx.settled=true;wallet.balance+=reward;if(result==='win')wallet.wins++;
  wallet.history.unshift({id:view.id,result,opponent:view.names[1-seat],score:view.scores[seat],other:view.scores[1-seat],reward,fee,date:now(),stageId:view.stageId});
  wallet.history=wallet.history.slice(0,50);
  storeWallet();return true;
}
let mode='lobby',stageId=STAGES[0].id,roomCode='',role=null,transport=null,hostConnection=null;
let hostName='',guestName='',guestToken=null,token=null,guestReady=false,guestConnected=false;
let roomStatus='',match=null,view=null,clockOffset=0,botPlan=null,lastRenderKey='',pendingAnswer=null;
let lastSeenView='',tauntAt=0,remoteTauntAt=0,lastStateAt=0,lastHeartbeat=0,hostAlive=true,receivedLobby=null;
const session=()=>({
  mode,stageId,roomCode,role,hostName,guestName,guestToken,token,guestReady,guestSeenIds,match:role==='host'||mode==='bot'?match:null,botPlan});
function persist(){write('sessionStorage',SESSION_KEY,mode==='lobby'?null:session());}
function notice(message,error=false){$('notice').textContent=message;$('notice').classList.toggle('error',error);setHidden('notice',!message);}
function setBanter(message){$('banter').textContent=message;}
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
  let rescue=$('rescue');
  if(wallet.balance<STAGES[0].fee&&!rescue){
    rescue=e('button','button secondary','領取 100 香蕉幣救濟');rescue.id='rescue';
    rescue.onclick=()=>{if(wallet.balance<STAGES[0].fee){wallet.balance+=100;storeWallet();notice('獲得 100 香蕉幣，繼續練習吧！');}};
    $('bot').after(rescue);
  }
  if(rescue)rescue.hidden=wallet.balance>=STAGES[0].fee;
}
function renderArena(){
  $('bank-count').textContent=fmt(TOTAL_QUESTIONS)+' 題';
  $('arena-fee').textContent='🍌 '+stageById().fee;
}
function setScreen(screen){
  for(const id of ['lobby','room','arena','result'])setHidden(id,id!==screen);
  setHidden('hero',screen!=='lobby');setHidden('history-panel',screen!=='lobby');
}
function eligible(){if(wallet.balance>=stageById(stageId).fee)return true;notice('香蕉幣不足以進入這個擂台，可領取救濟香蕉幣後再戰。',true);return false;}
function lobby(){
  transport?.close();transport=null;hostConnection=null;mode='lobby';role=null;match=null;view=null;botPlan=null;guestToken=null;token=null;guestName='';guestReady=false;guestConnected=false;guestSeenIds=[];receivedLobby=null;pendingAnswer=null;
  lastRenderKey='';lastStateAt=0;hostAlive=true;roomStatus='';persist();setScreen('lobby');renderArena();renderWallet();
}
function sendGuest(type,payload={}){
  return transport?.sendGuest({type,protocol:PROTOCOL,...payload})||false;
}
function sendHost(conn,type,payload={}){
  return transport?.sendHost(conn,{type,protocol:PROTOCOL,...payload})||false;
}
function lobbyInfo(){return {hostName,guestName,guestReady,guestConnected,stageId,hostReady:mode==='host'&&guestConnected};}
function broadcast(){
  if(role!=='host')return;
  if(hostConnection)sendHost(hostConnection,'state',{lobby:lobbyInfo(),view:publicView(match,1)});
}
function hostSync(){persist();view=publicView(match,0);if(view)applyView(view,0);else renderRoom();broadcast();}
function roomSeat(id,name,label,ready){
  const node=$(id);node.replaceChildren();node.className='seat'+(name?' occupied':'');
  node.append(e('div','seat-avatar',name?'●':'○'),e('div','seat-name',name||'等待玩家加入'),e('div','seat-status',name?label+(ready?' · 已準備':''):'空座位'));
}
function renderRoom(){
  setScreen('room');
  const info=role==='host'?lobbyInfo():receivedLobby||{hostName:'',guestName:nickname(),guestConnected:false,guestReady:false,stageId};
  $('room-code').textContent=roomCode;$('connection-status').textContent=roomStatus||'等待好友連線…';
  roomSeat('seat0',info.hostName,role==='host'?'你・房主':'房主',false);
  roomSeat('seat1',info.guestName,role==='guest'?'你・挑戰者':info.guestConnected?'已入座':'暫時離線',info.guestReady);
  $('room-stage').textContent=stageById(info.stageId).name;$('room-fee').textContent='每人入場：🍌 '+stageById(info.stageId).fee+'　｜　勝者取得 '+stageById(info.stageId).fee*2+' 幣';
  $('ready').textContent=role==='host'?'開始對戰':info.guestReady?'取消準備':'準備好了';
  $('ready').disabled=role==='host'?(!info.guestConnected||!info.guestReady||!hostConnection):(!receivedLobby||!hostAlive);
  setHidden('reconnect',role!=='guest'||hostAlive);
}
function createTransport(){
  const handlers={
    onStatus(state,detail){
      roomStatus=detail;
      if(role==='guest'&&state!=='connected'){hostAlive=false;if(view)renderBattle(view,1,true);}
      if(!view)renderRoom();
    },
    onHostMessage:onHostMessage,
    onConnectionClosed(conn){
      if(conn!==hostConnection)return;
      hostConnection=null;guestConnected=false;guestReady=false;
      roomStatus='好友暫時離線，等待重新連線。';
      if(!match)renderRoom();else renderBattle(publicView(match,0),0,true);
      persist();
    },
    onGuestOpen(){sendGuest('hello',{name:guestName,token,seen:encodeSeen(currentSeen())});},
    onGuestMessage:onGuestMessage
  };
  return new PeerRoom(handlers,{namespace:PROTOCOL});
}
async function openHost({restore=false}={}){
  if(!restore){
    if(!eligible())return;
    mode='host';role='host';roomCode=roomId();hostName=nickname();guestName='';guestReady=false;guestConnected=false;guestToken=null;match=null;view=null;
  }
  mode='host';role='host';hostConnection=null;guestConnected=false;guestReady=false;roomStatus='正在建立好友房…';transport=createTransport();persist();
  if(match)applyView(publicView(match,0),0);else renderRoom();
  try{await transport.host(roomCode);if(role==='host'){roomStatus='房間已就緒，請分享邀請連結。';if(!match)renderRoom();}}
  catch(err){if(role==='host'){roomStatus=String(err.message||err);if(!match)renderRoom();else notice(roomStatus,true);}}
}
async function openGuest(code,{restore=false}={}){
  if(!validRoomCode(code)){notice('請輸入 6 位數字房號。',true);return;}
  mode='guest';role='guest';roomCode=String(code);if(!restore){guestName=nickname();token=uid();}
  hostAlive=false;receivedLobby=null;view=null;roomStatus='正在尋找房主…';transport=createTransport();persist();renderRoom();
  try{await transport.join(roomCode);}catch(err){roomStatus=err.message;renderRoom();}
}
function onHostMessage(msg,conn){
  if(!msg||msg.protocol!==PROTOCOL)return;
  if(msg.type==='hello'){
    if(typeof msg.token!=='string'||!/^([0-9a-f]{32})$/.test(msg.token))return;
    if(guestToken&&guestToken!==msg.token){sendHost(conn,'reject',{reason:'此房間已滿。'});return;}
    if(guestToken===msg.token&&hostConnection&&hostConnection!==conn){const old=hostConnection;hostConnection=null;try{old.close();}catch{}}
    hostConnection=conn;guestToken=msg.token;guestName=cleanName(msg.name);guestConnected=true;guestSeenIds=decodeSeen(msg.seen);roomStatus='好友已入座！';
    sendHost(conn,'welcome',{lobby:lobbyInfo(),view:publicView(match,1)});
    persist();if(match)renderBattle(publicView(match,0),0,true);else renderRoom();return;
  }
  if(conn!==hostConnection)return;
  if(msg.type==='ping'){sendHost(conn,'pong',{serverNow:now()});return;}
  if(msg.type==='ready'&&!match){guestReady=msg.ready===true&&msg.canPay===true;guestSeenIds=decodeSeen(msg.seen);hostSync();}
  if(msg.type==='answer'&&match&&msg.id===match.id){
    if(submitAnswer(match,1,msg.choice,msg.round,now())){hostSync();}
    else broadcast();
  }
  if(msg.type==='taunt'&&now()-remoteTauntAt>=2500&&Number.isInteger(msg.index)&&msg.index>=0&&msg.index<taunts.length){remoteTauntAt=now();setBanter(guestName+'：'+taunts[msg.index]);}
  if(msg.type==='leave'){guestReady=false;guestConnected=false;if(!match)guestToken=null;hostConnection=null;guestName=match?guestName:'';try{conn.close();}catch{}hostSync();}
}
function onGuestMessage(msg){
  if(!msg||msg.protocol!==PROTOCOL)return;
  if(msg.type==='reject'){roomStatus=msg.reason||'房間無法加入';hostAlive=false;transport.close();renderRoom();return;}
  if(msg.type==='pong'){const wasAlive=hostAlive;hostAlive=true;lastStateAt=now();if(!wasAlive){if(view)renderBattle(view,1,true);else renderRoom();}return;}
  if(msg.type==='taunt'&&Number.isInteger(msg.index)&&msg.index>=0&&msg.index<taunts.length){setBanter((receivedLobby?.hostName||'房主')+'：'+taunts[msg.index]);return;}
  if(!['welcome','state'].includes(msg.type)||!msg.lobby||!STAGES.some(s=>s.id===msg.lobby.stageId))return;
  if(msg.view&&(!/^[0-9a-f]{32}$/.test(msg.view.id)||!['answer','reveal','finished'].includes(msg.view.phase)||!STAGES.some(s=>s.id===msg.view.stageId)||!Array.isArray(msg.view.scores)||!Array.isArray(msg.view.locked)||!Array.isArray(msg.view.selected)||!Array.isArray(msg.view.names)||!Array.isArray(msg.view.correctCounts)||!Array.isArray(msg.view.streaks)||!Array.isArray(msg.view.bestStreaks)||!Array.isArray(msg.view.choices)||!Array.isArray(msg.view.gain)||!Array.isArray(msg.view.roundLog)))return;
  if(msg.type==='welcome')transport.confirmJoined();
  hostAlive=true;lastStateAt=now();receivedLobby=msg.lobby;stageId=msg.lobby.stageId;hostName=cleanName(msg.lobby.hostName);roomStatus='已入座，等待對戰開始。';persist();
  if(msg.view){
    if(view&&msg.view.id===view.id&&msg.view.revision<view.revision)return;
    if(!charge(msg.view.id,stageById(msg.view.stageId).fee)){notice('香蕉幣不足，無法支付這局入場費。',true);return;}
    clockOffset=msg.view.serverNow-now();
    if(pendingAnswer&&(msg.view.locked[1]||msg.view.index!==pendingAnswer.round||msg.view.id!==pendingAnswer.id||msg.view.phase!=='answer'))pendingAnswer=null;
    view=msg.view;applyView(view,1);
  }else{view=null;pendingAnswer=null;lastRenderKey='';renderRoom();}
}
function startHostMatch(){
  if(!guestConnected||!guestReady||!hostConnection||!eligible())return;
  const id=uid();if(!charge(id,stageById(stageId).fee))return;
  match=createMatch({id,stageId,names:[hostName,guestName],seenIds:currentSeen(),guestSeenIds});remember(match.deck.map(q=>q.id));guestReady=false;lastRenderKey='';setBanter('準備！猴三毛正在翻開第一道題目。');hostSync();
}
function startBot(){
  if(!eligible())return;
  const id=uid();if(!charge(id,stageById(stageId).fee))return;
  mode='bot';role=null;match=createMatch({id,stageId,names:[nickname(),'學者猴三毛'],seenIds:currentSeen()});remember(match.deck.map(q=>q.id));
  view=publicView(match,0);botPlan=null;lastRenderKey='';setBanter('來吧！可別被關主小看。');persist();applyView(view,0);
}
function planBot(){
  const stage=stageById(match.stageId),q=match.deck[match.index];
  const correct=Math.random()<stage.accuracy;
  const choices=[0,1,2,3].filter(i=>i!==q.correct);
  return {index:match.index,choice:correct?q.correct:pick(choices),due:match.started+Math.round(1200+Math.random()*(5900))};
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
    if(hostAlive&&now()-lastStateAt>11000){hostAlive=false;roomStatus='房主連線中斷，重連後會同步進度。';if(view)renderBattle(view,1,true);else renderRoom();}
  }
  if(view?.phase==='answer'||view?.phase==='reveal')updateTimer(view);
}
function updateTimer(v){
  const revealed=v.phase==='reveal';
  const remaining=Math.max(0,v.deadline-(now()+(role==='guest'?clockOffset:0)));
  const bar=$('timer-bar');bar.style.width=(revealed?100:Math.max(0,Math.min(100,remaining/ANSWER_MS*100)))+'%';
  bar.classList.toggle('urgent',!revealed&&remaining<3000);
  bar.classList.toggle('revealed',revealed);
  $('timer-text').classList.toggle('revealed',revealed);
  $('timer-text').textContent=revealed?'✓ 正解揭曉':(remaining/1000).toFixed(1);
  setHidden('timer-unit',revealed);
}
function playerCard(id,v,seat,localSeat){
  const node=$(id);node.replaceChildren();
  node.append(e('div','player-label',seat===localSeat?'你的分數':mode==='bot'?'電腦關主':'好友對手'),e('div','score-name',v.names[seat]),e('div','score-number',fmt(v.scores[seat])));
  const detail=e('div','score-detail');detail.append(e('span','','答對 '+v.correctCounts[seat]+' 題'));
  if(v.streaks[seat]>1)detail.append(e('span','streak','🔥 '+v.streaks[seat]+' 連答 ×'+streakMultiplier(v.streaks[seat]).toFixed(2)));
  node.append(detail);if(v.phase==='reveal'&&v.gain[seat])node.append(e('div','score-gain','+'+fmt(v.gain[seat])));
}
function applyView(v,seat){
  if(role==='guest'&&v.questionId&&lastSeenView!==v.id+':'+v.index){
    lastSeenView=v.id+':'+v.index;remember([v.questionId]);
  }
  if(role==='guest'&&v.phase==='finished')remember(v.roundLog.map(q=>q.questionId));
  if(v.phase==='finished'){
    settle(v,seat);renderResult(v,seat);return;
  }
  renderBattle(v,seat);
}
function renderBattle(v,seat,force=false){
  if(!v||v.phase==='finished')return;
  const renderKey=v.id+':'+v.revision+':'+seat+':'+hostAlive+':'+guestConnected+':'+Boolean(pendingAnswer);
  if(!force&&lastRenderKey===renderKey)return;
  const first=$('arena').hidden;lastRenderKey=renderKey;setScreen('arena');
  $('battle-mode').textContent=mode==='bot'?'SOLO CHALLENGE / 關主挑戰':'LIVE BATTLE / 好友對戰';
  $('battle-stage').textContent=stageById(v.stageId).name;$('round-number').textContent='第 '+(v.index+1)+' / '+ROUND_COUNT+' 題';
  const dots=$('round-dots');dots.replaceChildren();for(let i=0;i<ROUND_COUNT;i++)dots.append(e('span','dot '+(i<v.index?'done':i===v.index?'current':'')));
  playerCard('p0',v,seat,seat);playerCard('p1',v,1-seat,seat);
  setHidden('special',v.index!==ROUND_COUNT-1);setHidden('arena-reconnect',role!=='guest'||hostAlive);
  $('category').textContent=v.category;const body=$('question-body');const options=$('options');const feedback=$('answer-feedback');body.replaceChildren();options.replaceChildren();feedback.replaceChildren();
    body.textContent=v.prompt;
    const selected=v.selected[seat],opponentLocked=v.locked[1-seat];
    $('battle-status').textContent=v.phase==='reveal'?'答案揭曉':v.locked[seat]?'已鎖定答案，等待對方':opponentLocked?'對手已經作答！':'搶答中・時間就是分數';
    if((role==='guest'&&!hostAlive)||(role==='host'&&!guestConnected))$('battle-status').textContent+=' · '+(role==='guest'?'正在重連':'對手離線');
    v.choices.forEach((choice,i)=>{
      const btn=e('button','option');btn.append(e('span','letter','ABCD'[i]),e('span','option-text',choice));btn.dataset.choice=i;
      const reveal=v.phase==='reveal';
      if(reveal&&i===v.correct)btn.classList.add('correct');
      else if(reveal&&i===selected&&i!==v.correct)btn.classList.add('wrong');
      else if(!reveal&&i===selected)btn.classList.add('selected');
      if(reveal&&i===v.correct)btn.append(e('span','option-tag','✓ 正解'));
      if(reveal&&v.selected[1-seat]===i)btn.append(e('span','option-tag','對手選擇'));
      btn.disabled=v.phase!=='answer'||v.locked[seat]||Boolean(pendingAnswer)||(role==='guest'&&!hostAlive);
      btn.onclick=()=>answer(i);options.append(btn);
    });
    if(v.phase==='reveal'){
      const good=selected===v.correct;
      feedback.append(e('strong','',good?'答對了！ +'+fmt(v.gain[seat])+' 分　':selected===null?'時間到！　':'答錯了！　'),e('span','',v.explanation));
      setBanter(good?(v.streaks[seat]>2?'連答爆發！這腦袋是開外掛了嗎？':'漂亮！香蕉幣正在向你招手。'):'呃……這顆香蕉可能還沒熟。');
    }else if(v.locked[seat]||pendingAnswer)feedback.textContent='答案已送出，揭曉前不顯示對手選項。';
  updateTimer(v);if(first)window.scrollTo({top:0,behavior:'instant'});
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
function renderResult(v,seat){
  const key='result:'+v.id+':'+v.revision;if(lastRenderKey===key)return;lastRenderKey=key;
  setScreen('result');const node=$('result');node.replaceChildren();
  const win=v.winner===seat,draw=v.winner===-1,result=draw?'平手！':win?'你是本場知識霸主！':'關主席下次再見！';
  const banner=e('div','result-banner '+(win?'win':''));banner.append(e('div','result-medal',win?'🏆':draw?'🤝':'🍌'),e('h2','',result),e('p','',draw?'退回入場費 '+stageById(v.stageId).fee+' 香蕉幣':win?'獲得 '+stageById(v.stageId).fee*2+' 香蕉幣（含入場費）':'已使用 '+stageById(v.stageId).fee+' 香蕉幣入場'));
  node.append(banner);
  const scores=e('div','result-scores');for(const s of [seat,1-seat]){
    const c=e('div','result-score');c.append(e('small','',v.names[s]),e('strong','',fmt(v.scores[s])),e('small','','答對 '+v.correctCounts[s]+'/8 · 最高 '+v.bestStreaks[s]+' 連答'));scores.append(c);
  }node.append(scores);
  const actions=e('div','result-actions');
  const again=e('button','button primary',mode==='bot'?'再挑戰一次':role==='host'?'返回備戰室':'等待房主再開局');again.disabled=role==='guest';
  again.onclick=()=>{
    if(mode==='bot'){if(eligible())startBot();}
    else if(role==='host'){match=null;view=null;guestReady=false;lastRenderKey='';hostSync();}
  };
  const back=e('button','button secondary','返回大廳');back.onclick=()=>{if(role==='guest')sendGuest('leave');lobby();notice('');};
  actions.append(again,back);node.append(actions);
  const review=e('div','result-history');review.append(e('h3','','這一局的題目解析'));const list=e('div','review-list');
  for(const item of v.roundLog){const row=e('div','review-row');row.append(e('strong','',item.round+'. '+item.prompt),e('small','','正解：'+item.correct+'　｜　你：'+item.answers[seat]+'　｜　得分：'+fmt(item.gain[seat])));list.append(row);}
  review.append(list);node.append(review);window.scrollTo({top:0,behavior:'instant'});
}
function leave(){
  if(match&&match.phase!=='finished'||view&&view.phase!=='finished'){
    if(!confirm('離開進行中的對戰將不退回入場費，確定離開？'))return;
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
    const canPay=wallet.balance>=stageById(receivedLobby.stageId).fee;
    if(!canPay){notice('香蕉幣不足，請返回大廳領取救濟香蕉幣。',true);return;}
    if(!sendGuest('ready',{ready:!receivedLobby.guestReady,canPay,seen:encodeSeen(currentSeen())}))notice('無法送出準備狀態，請重新連線。',true);
  }
};
$('reconnect').onclick=()=>{transport?.reconnect();roomStatus='正在重新連線…';renderRoom();};
$('arena-reconnect').onclick=()=>{transport?.reconnect();roomStatus='正在重新連線…';if(view)renderBattle(view,1,true);};
$('leave-room').onclick=leave;$('quit').onclick=leave;
$('copy-code').onclick=async()=>{
  const url=new URL(location.href);url.searchParams.set('room',roomCode);url.searchParams.set('v','020');
  try{await navigator.clipboard.writeText(url.href);notice('已複製邀請連結，傳給好友即可。');}
  catch{notice('邀請房號：'+roomCode+'（此瀏覽器無法使用剪貼簿）');}
};
$('taunt').onclick=()=>{
  if(now()-tauntAt<2500)return;tauntAt=now();const index=Math.floor(Math.random()*taunts.length);
  setBanter('你：'+taunts[index]);
  if(role==='guest')sendGuest('taunt',{index});else if(role==='host'&&hostConnection)sendHost(hostConnection,'taunt',{index});
};
$('rules').onclick=()=>$('rule-dialog').showModal();$('close-rules').onclick=()=>$('rule-dialog').close();
document.addEventListener('keydown',event=>{
  if(event.target.matches('input,textarea,button')||$('rule-dialog').open||$('arena').hidden)return;
  if(/^[1-4]$/.test(event.key)){event.preventDefault();answer(Number(event.key)-1);}
});
window.addEventListener('pagehide',persist);
const invite=new URLSearchParams(location.search).get('room');if(validRoomCode(invite))$('room-input').value=invite;
renderArena();renderWallet();
const saved=read('sessionStorage',SESSION_KEY,null);
if(saved&&['bot','host','guest'].includes(saved.mode)&&(!validRoomCode(invite)||invite===saved.roomCode)){
  ({mode,stageId,roomCode,role,hostName,guestName,guestToken,token,guestReady,guestSeenIds=[],match,botPlan}=saved);
  if(mode==='bot'&&match){view=publicView(match,0);applyView(view,0);}
  else if(mode==='host'&&validRoomCode(roomCode))openHost({restore:true});
  else if(mode==='guest'&&validRoomCode(roomCode)&&token)openGuest(roomCode,{restore:true});
  else lobby();
}
setInterval(tick,100);
