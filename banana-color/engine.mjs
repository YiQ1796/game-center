/** 蕉色接力 R1：純遊戲規則，沒有 DOM、儲存或網路副作用。 */
export const BUILD = 'BC-R1.0.4';
export const COLORS = ['papaya','banana','leaf','river'];
export const COLOR_NAMES = {papaya:'木瓜紅',banana:'香蕉黃',leaf:'嫩葉綠',river:'溪水藍',wild:'彩虹'};
export const LABELS = {number:'數字',draw2:'蕉雨 +2',reverse:'掉頭',skip:'打盹',shield:'蕉盾',wild:'彩虹果',draw4:'果籃 +4'};
export const REACTIONS = ['😏 這牌接得住嗎？','😂 笑到香蕉掉了！','😱 手上的牌堆成山！','🍌 賞你一根香蕉！','👏 漂亮！','💪 我還沒輸！','🙈 沒眼看啦！','❤️ 下局再戰！'];
export const DEFAULT_RULES = {seats:4,stack:'same',swap:false,pass:false,seconds:30,challenge:true,lastAction:true};
export const valueOf = c => c.kind==='number' ? c.value : c.color==='wild' ? 50 : 20;
const next = (state,steps=1) => (state.turn+state.direction*steps+state.players.length*4)%state.players.length;
const active = s => s.players[s.turn]?.id;
const pileTop = s=>s.pile.at(-1);
const handOf = (s,id)=>s.hands[id]||[];
const shuffle = (cards,rng) => { const a=[...cards]; for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a; };
export function makeDeck() {
  const cards=[]; const add=(color,kind,value)=>cards.push({id:'c'+cards.length,color,kind,value});
  for(const color of COLORS){
    for(let n=0;n<=9;n++) for(let copy=0;copy<2;copy++)add(color,'number',n);
    for(const kind of ['draw2','reverse','skip','shield'])add(color,kind,null);
  }
  for(let i=0;i<4;i++){add('wild','wild',null);add('wild','draw4',null);}
  return cards; // 原創 104 張：額外蕉盾可抵消罰抽
}
export function newState(players,rules={},rng=Math.random,now=Date.now()){
  const rp={...DEFAULT_RULES,...rules};rp.seats=players.length;
  if(players.length<2||players.length>10||new Set(players.map(p=>p.id)).size!==players.length)throw Error('座位不合法');
  return {build:BUILD,phase:'lobby',rules:rp,players:players.map(p=>({...p,wins:0,score:0})),round:0,revision:0,log:[],reaction:null,now,deadline:0,turn:0,direction:1,hands:{},deck:[],pile:[],color:null,pending:null,drawnId:null,shout:null,armed:null,winner:null,last:null};
}
function note(s,text){s.log=[{n:s.revision+1,text},...s.log].slice(0,24);}
function name(s,id){return s.players.find(p=>p.id===id)?.name||'玩家';}
function deadline(s,now){s.now=now;s.deadline=s.rules.seconds?now+s.rules.seconds*1000:0;}
function recycle(s,rng){if(s.deck.length===0&&s.pile.length>1){const top=s.pile.pop();s.deck=shuffle(s.pile,rng);s.pile=[top];}}
function drawCards(s,id,n,rng){const hand=handOf(s,id);let count=0;while(count<n){recycle(s,rng);const c=s.deck.pop();if(!c)break;hand.push(c);count++;}return count;}
function finish(s,id){s.phase='result';s.winner=id;s.deadline=0;s.pending=null;s.drawnId=null;s.shout=null;s.armed=null;const p=s.players.find(p=>p.id===id);const score=s.players.filter(x=>x.id!==id).flatMap(x=>handOf(s,x.id)).reduce((a,c)=>a+valueOf(c),0);p.wins++;p.score+=score;note(s,name(s,id)+' 清光手牌，獲得 '+score+' 分！');}
function advance(s,now,steps=1){s.turn=next(s,steps);s.drawnId=null;s.armed=null;deadline(s,now);}
export function startRound(s,rng=Math.random,now=Date.now()){
  if(!['lobby','result'].includes(s.phase))return false;
  s.round++;s.phase='play';s.direction=1;s.deck=shuffle(makeDeck(),rng);s.pile=[];s.hands=Object.fromEntries(s.players.map(p=>[p.id,[]]));s.pending=null;s.drawnId=null;s.shout=null;s.armed=null;s.winner=null;s.log=[];s.reaction=null;s.last=null;
  for(let i=0;i<7;i++)for(const p of s.players)drawCards(s,p.id,1,rng);
  const idx=s.deck.findIndex(c=>c.kind==='number');s.pile=[s.deck.splice(idx,1)[0]];s.color=pileTop(s).color;s.turn=(s.round-1)%s.players.length;deadline(s,now);note(s,'第 '+s.round+' 局！搶先清光手牌。');s.revision++;return true;
}
export function canPlay(s,id,c){
  if(!c||s.phase!=='play'||active(s)!==id)return false;
  if(s.drawnId&&s.drawnId!==c.id)return false;
  if(!s.rules.lastAction&&handOf(s,id).length===1&&c.kind!=='number')return false;
  if(s.pending){
    if(c.kind==='shield')return true;
    if(s.rules.stack==='off'||s.pending.endWinner)return false;
    if(s.rules.stack==='same')return c.kind===s.pending.kind;
    return c.kind==='draw2'||c.kind==='draw4';
  }
  if(c.kind==='draw4'&&!s.rules.challenge&&handOf(s,id).some(x=>x.color===s.color))return false;
  return c.color==='wild'||c.color===s.color||c.kind===pileTop(s)?.kind&&(c.kind!=='number'||c.value===pileTop(s).value);
}
function setOne(s,id){const len=handOf(s,id).length;s.shout=len===1&&s.armed!==id?{id}:null;s.armed=null;}
function resolvePending(s,id,now,rng,challenge){
  const p=s.pending;if(!p)return '現在沒有罰抽';
  if(challenge&&!(p.challenge&&!p.chained))return '本次不可質疑';
  s.pending=null;
  if(challenge&&p.illegal){
    const n=drawCards(s,p.source,4,rng);note(s,name(s,id)+' 質疑成功！'+name(s,p.source)+' 自己抽 '+n+' 張。');
    if(p.endWinner&&handOf(s,p.source).length===0){finish(s,p.source);return null;}
    if(s.shout?.id===p.source)s.shout=null;deadline(s,now);return null;
  }
  const count=drawCards(s,id,p.count+(challenge?2:0),rng);note(s,name(s,id)+(challenge?' 質疑失敗，':' 接下蕉雨，')+'抽 '+count+' 張。');
  if(p.endWinner)finish(s,p.endWinner);else advance(s,now);return null;
}
function play(s,id,action,now,rng){
  const hand=handOf(s,id),i=hand.findIndex(c=>c.id===action.card),c=hand[i];
  if(!canPlay(s,id,c))return '這張牌現在不能出';
  if(c.color==='wild'&&!COLORS.includes(action.color))return '請選擇接力顏色';
  if(c.kind==='number'&&c.value===7&&s.rules.swap&&hand.length>1&&(!s.players.some(p=>p.id===action.target&&p.id!==id)))return '請選擇交換對象';
  const wasPending=s.pending,oldColor=s.color;
  const illegal=c.kind==='draw4'&&hand.some(x=>x.id!==c.id&&x.color===oldColor);
  s.shout=null;hand.splice(i,1);s.pile.push(c);s.color=c.color==='wild'?action.color:c.color;s.drawnId=null;
  s.last={player:id,card:c,at:now};note(s,name(s,id)+' 出了 '+COLOR_NAMES[c.color]+' '+(c.kind==='number'?c.value:LABELS[c.kind]));
  const penalty=c.kind==='draw2'||c.kind==='draw4',empty=hand.length===0;
  if(penalty){
    const count=(wasPending?.count||0)+(c.kind==='draw4'?4:2);
    s.pending={count,source:id,kind:c.kind,illegal,challenge:s.rules.challenge&&c.kind==='draw4'&&!wasPending,chained:!!wasPending,endWinner:empty?id:null};
    setOne(s,id);advance(s,now);
    // 最後一張罰抽仍須完成懲罰/質疑；蕉盾可以救自己但不阻止結算。
    return null;
  }
  s.pending=null;
  if(wasPending&&c.kind==='shield'){note(s,name(s,id)+' 亮出蕉盾，擋下 '+wasPending.count+' 張！');if(wasPending.endWinner){finish(s,wasPending.endWinner);return null;}}
  if(empty){finish(s,id);return null;}
  if(c.kind==='number'&&c.value===7&&s.rules.swap){[s.hands[id],s.hands[action.target]]=[s.hands[action.target],s.hands[id]];note(s,'交換手牌！'+name(s,id)+' ↔ '+name(s,action.target));}
  if(c.kind==='number'&&c.value===0&&s.rules.pass){const old=s.players.map(p=>s.hands[p.id]);s.players.forEach((p,j)=>{s.hands[p.id]=old[(j-s.direction+s.players.length)%s.players.length];});note(s,'全員沿方向傳遞手牌！');}
  setOne(s,id);
  if(c.kind==='reverse'){s.direction*=-1;advance(s,now,s.players.length===2?2:1);}
  else if(c.kind==='skip')advance(s,now,2);
  else advance(s,now);
  return null;
}
export function applyAction(s,id,a,{now=Date.now(),rng=Math.random}={}){
  if(!a||typeof a.type!=='string'||!s.players.some(p=>p.id===id))return '無效操作';
  if(a.type==='react'){
    if(!Number.isInteger(a.index)||!REACTIONS[a.index])return '表情無效';s.reaction={id,text:REACTIONS[a.index],at:now};s.revision++;return null;
  }
  if(s.phase!=='play')return '對局尚未開始或已結束';
  let error=null;
  if(a.type==='shout'){
    if(s.shout?.id===id){s.shout=null;note(s,name(s,id)+' 喊出「蕉！」');}
    else if(active(s)===id&&handOf(s,id).length===2){s.armed=id;note(s,name(s,id)+' 預先喊「蕉！」');}
    else return '剩兩張準備出牌或剩一張時才能喊蕉';
  }else if(a.type==='catch'){
    if(!s.shout||s.shout.id===id)return '目前沒有人忘記喊蕉';
    const target=s.shout.id;s.shout=null;const n=drawCards(s,target,2,rng);note(s,name(s,id)+' 抓到 '+name(s,target)+' 忘記喊蕉，罰抽 '+n+' 張！');
  }else {
    if(active(s)!==id)return '還沒輪到你';
    if(a.type==='play')error=play(s,id,a,now,rng);
    else if(a.type==='challenge'||a.type==='accept'||(a.type==='draw'&&s.pending)){
      if(a.type==='challenge'&&(!s.pending||!s.pending.challenge||s.pending.chained))return '本次不可質疑';
      if(!s.pending)return '現在沒有罰抽';s.shout=null;error=resolvePending(s,id,now,rng,a.type==='challenge');
    }else if(a.type==='draw'){
      if(s.drawnId)return '已經抽過牌，請出新牌或結束回合';s.shout=null;
      const n=drawCards(s,id,1,rng);const c=handOf(s,id).at(-1);note(s,name(s,id)+' 抽了 '+n+' 張牌。');
      if(n&&canPlay(s,id,c)){s.drawnId=c.id;deadline(s,now);}else advance(s,now);
    }else if(a.type==='pass'){
      if(!s.drawnId)return '請先抽牌';s.shout=null;advance(s,now);
    }else return '不支援的操作';
  }
  if(!error)s.revision++;return error;
}
export function chooseBotAction(s,id,rng=Math.random){
  const hand=handOf(s,id),valid=hand.filter(c=>canPlay(s,id,c));
  if(s.shout&&s.shout.id!==id&&rng()<.45)return {type:'catch'};
  if((s.shout?.id===id||hand.length===2&&s.armed!==id)&&rng()<.92)return {type:'shout'};
  if(!valid.length){if(s.pending?.challenge&&rng()<.18)return {type:'challenge'};return {type:s.drawnId?'pass':'draw'};}
  const count=c=>hand.filter(x=>x.color===c).length;
  const ranked=[...valid].sort((a,b)=>{const rank=c=>c.kind==='shield'&&s.pending?100:c.kind==='draw4'&&hand.some(x=>x.color===s.color)?-20:c.kind==='draw4'?5:c.kind==='wild'?1:c.kind==='number'?6+count(c.color):14;return rank(b)-rank(a);});
  const card=ranked[0],color=[...COLORS].sort((a,b)=>count(b)-count(a))[0];
  return {type:'play',card:card.id,color,target:[...s.players].filter(p=>p.id!==id).sort((a,b)=>handOf(s,a.id).length-handOf(s,b.id).length)[0]?.id};
}
export function viewFor(s,id){
  const p=s.pending;const players=s.players.map(({id,name,bot,online,wins,score})=>({id,name,bot,online,wins,score,count:handOf(s,id).length}));
  const hand=handOf(s,id);
  return {build:BUILD,phase:s.phase,round:s.round,rules:s.rules,revision:s.revision,players,turn:s.turn,direction:s.direction,color:s.color,pending:p?{count:p.count,challenge:p.challenge&&!p.chained,endWinner:!!p.endWinner}:null,top:pileTop(s),discardPile:s.pile.map(card=>({...card})),deckCount:s.deck.length,hand,legal:hand.filter(c=>canPlay(s,id,c)).map(c=>c.id),drawn:!!s.drawnId,shout:s.shout,armed:s.armed===id,winner:s.winner,last:s.last,log:s.log,reaction:s.reaction,deadline:s.deadline,now:Date.now()};
}
