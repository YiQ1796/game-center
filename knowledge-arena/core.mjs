import { QUESTIONS } from './questions.mjs';
export const BUILD = 'KA-010';
export const PROTOCOL = 'sanmao-knowledge-v1';
export const ROUND_COUNT = 8;
export const ANSWER_MS = 10000;
export const PREVIEW_MS = 1400;
export const REVEAL_MS = 3000;
export const STAGES = Object.freeze([
  {id:'taichung',name:'台中・香蕉學堂',fee:40,level:1,icon:'🍌',subtitle:'入門挑戰',accuracy:0.55},
  {id:'tainan',name:'台南・古城智庫',fee:80,level:2,icon:'🏮',subtitle:'進階競技',accuracy:0.72},
  {id:'taipei',name:'台北・腦力王座',fee:160,level:3,icon:'👑',subtitle:'高手對決',accuracy:0.84}
]);
export const stageById = id => STAGES.find(s=>s.id===id) || STAGES[0];
export const validRoomCode = code => /^\d{6}$/.test(String(code));
export const cleanName = name => String(name || '').trim().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,14) || '香蕉學徒';
export const streakMultiplier = streak => streak <= 1 ? 1 : Math.min(2, 1+(streak-1)*0.25);
export function pointsForAnswer(elapsedMs, streak, finalRound=false) {
  const remaining = Math.max(0, Math.min(ANSWER_MS, ANSWER_MS-elapsedMs));
  return Math.round((500 + 500*remaining/ANSWER_MS) * streakMultiplier(streak) * (finalRound?2:1));
}
export function shuffle(items, random=Math.random) {
  const list=items.slice();
  for(let i=list.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
  return list;
}
export function buildDeck(stageId, random=Math.random) {
  const level=stageById(stageId).level;
  const groups = new Map();
  for(const q of QUESTIONS) if (q.difficulty<=level) {
    if (!groups.has(q.category)) groups.set(q.category,[]);
    groups.get(q.category).push(q);
  }
  const cats=shuffle([...groups.keys()],random);
  return cats.slice(0,ROUND_COUNT).map(category=>{
    const group=groups.get(category);
    const preferred=group.filter(q=>q.difficulty===level);
    const source=preferred.length && random()<0.85 ? preferred:group;
    const q=source[Math.floor(random()*source.length)];
    const choices=shuffle([q.answer,...q.distractors],random);
    return {id:q.id,category:q.category,prompt:q.prompt,choices,correct:choices.indexOf(q.answer),explanation:q.explanation};
  });
}
export function createMatch({id,stageId,names,now=Date.now(),random=Math.random}) {
  const deck=buildDeck(stageId,random);
  if(deck.length!==ROUND_COUNT) throw new Error('題庫不足');
  return {id,stageId,names:names.map(cleanName),deck,index:0,phase:'preview',deadline:now+PREVIEW_MS,
    scores:[0,0],streaks:[0,0],bestStreaks:[0,0],correctCounts:[0,0],answers:[null,null],lastGain:[0,0],roundLog:[],revision:1};
}
export function advance(match,now=Date.now()) {
  if(!match||match.phase==='finished')return false;
  if(match.phase==='answer'&&match.answers.every(Boolean)) {
    reveal(match,now); return true;
  }
  if(now<match.deadline)return false;
  if(match.phase==='preview'){
    match.phase='answer';match.started=now;match.deadline=now+ANSWER_MS;
  }else if(match.phase==='answer'){
    reveal(match,now);return true;
  }else if(match.phase==='reveal'){
    if(match.index===ROUND_COUNT-1){match.phase='finished';match.deadline=now;}
    else{match.index++;match.answers=[null,null];match.lastGain=[0,0];match.phase='preview';match.deadline=now+PREVIEW_MS;}
  }
  match.revision++;return true;
}
export function submitAnswer(match,seat,index,round,now=Date.now()) {
  if(!match || match.phase!=='answer' || ![0,1].includes(seat) || match.answers[seat] || round!==match.index ||
    !Number.isInteger(index)||index<0||index>3||now<match.started||now>=match.deadline) return false;
  match.answers[seat]={index,elapsed:now-match.started};
  match.revision++; return true;
}
function reveal(match,now) {
  const q=match.deck[match.index];
  for(let seat=0;seat<2;seat++){
    const a=match.answers[seat];
    const correct=a?.index===q.correct;
    match.streaks[seat]=correct?match.streaks[seat]+1:0;
    match.bestStreaks[seat]=Math.max(match.bestStreaks[seat],match.streaks[seat]);
    match.correctCounts[seat]+=correct?1:0;
    const gain=correct?pointsForAnswer(a.elapsed,match.streaks[seat],match.index===ROUND_COUNT-1):0;
    match.lastGain[seat]=gain;
    match.scores[seat]+=gain;
  }
  match.roundLog.push({round:match.index+1,prompt:q.prompt,correct:q.choices[q.correct],answers:match.answers.map(a=>a?q.choices[a.index]:'未作答'),gain:match.lastGain.slice()});
  match.phase='reveal';match.deadline=now+REVEAL_MS;match.revision++;
}
export function winner(match) {return match.scores[0]===match.scores[1]?-1:match.scores[0]>match.scores[1]?0:1;}
export function publicView(match,seat,now=Date.now()) {
  if(!match)return null;
  const q=match.deck[match.index];
  const revealed=match.phase==='reveal'||match.phase==='finished';
  return {id:match.id,stageId:match.stageId,names:[...match.names],index:match.index,phase:match.phase,deadline:match.deadline,
    scores:[...match.scores],streaks:[...match.streaks],correctCounts:[...match.correctCounts],bestStreaks:[...match.bestStreaks],
    revision:match.revision,serverNow:now,category:q.category,
    prompt:match.phase==='preview'?'':q.prompt,choices:match.phase==='preview'?[]:[...q.choices],
    locked:match.answers.map(Boolean),selected:revealed?match.answers.map(a=>a?.index??null):match.answers.map((a,i)=>i===seat?a?.index??null:null),
    correct:revealed?q.correct:null,explanation:revealed?q.explanation:'',gain:revealed?[...match.lastGain]:[0,0],
    winner:match.phase==='finished'?winner(match):null,roundLog:match.phase==='finished'?match.roundLog:[]};
}
