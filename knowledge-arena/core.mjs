import { QUESTIONS } from './questions.mjs?v=110.3';
import {familyOfCategory} from './question-families.mjs?v=110.3';
import {normalizeSkin} from './skins.mjs?v=050';
export const BUILD='KA-110';
export const PROTOCOL='sanmao-knowledge-v8';
export const ROUND_COUNT=8;
export const ANSWER_MS=7000;
export const REVEAL_MS=3000;
export const STAGES=Object.freeze([
  Object.freeze({id:'arena',name:'猴三毛・腦力擂台',fee:0,icon:'coin',subtitle:'知識對決',accuracy:0.65})
]);
export const stageById=()=>STAGES[0];
export const validRoomCode=code=>/^\d{6}$/.test(String(code));
export const cleanName=name=>String(name||'').trim().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,14)||'香蕉學徒';
export const streakMultiplier=streak=>streak<=1?1:Math.min(2,1+(streak-1)*0.25);
export function pointsForAnswer(elapsedMs,streak,finalRound=false){
  const remaining=Math.max(0,Math.min(ANSWER_MS,ANSWER_MS-elapsedMs));
  return Math.round((500+500*remaining/ANSWER_MS)*streakMultiplier(streak)*(finalRound?2:1));
}
export function shuffle(items,random=Math.random){
  const list=items.slice();
  for(let i=list.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
  return list;
}
const questionIds=new Set(QUESTIONS.map(q=>q.id));
export const TOTAL_QUESTIONS=QUESTIONS.length;
export const TOTAL_CATEGORIES=new Set(QUESTIONS.map(q=>q.category)).size;
export function normalizeSeen(value){
  if(!Array.isArray(value))return [];
  return [...new Set(value.filter(id=>typeof id==='string'&&questionIds.has(id)))];
}
export function rememberQuestions(history,ids){
  const recent=normalizeSeen(ids), recentSet=new Set(recent);
  return [...normalizeSeen(history).filter(id=>!recentSet.has(id)),...recent];
}
// The same protocol version shares a fixed question ordering. Compact presence
// encoding keeps even an exhausted bank well below the encrypted relay limit.
export function encodeSeen(history){
  const seen=new Set(normalizeSeen(history)),bytes=new Uint8Array(Math.ceil(QUESTIONS.length/8));
  QUESTIONS.forEach((q,i)=>{if(seen.has(q.id))bytes[i>>3]|=1<<(i%8);});
  return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}
export function decodeSeen(encoded){
  const size=Math.ceil(QUESTIONS.length/8)*2;
  if(typeof encoded!=='string'||encoded.length!==size||!/^[a-f0-9]+$/.test(encoded))return [];
  const bytes=encoded.match(/../g).map(b=>parseInt(b,16));
  return QUESTIONS.filter((q,i)=>bytes[i>>3]&(1<<(i%8))).map(q=>q.id);
}
// Prioritize questions unfamiliar to both players; never repeat an ID in one match.
// After exhaustion, recycle least recently seen questions instead of clearing history.
export function buildDeck(stageId,random=Math.random,seenIds=[],guestSeenIds=[]){
  const hostSeen=normalizeSeen(seenIds),guestSeen=normalizeSeen(guestSeenIds);
  const hostSet=new Set(hostSeen),guestSet=new Set(guestSeen);
  const chosen=[],categories=new Set(),families=new Set(),selectedIds=new Set();
  function take(pool,randomizeCategories=true){
    if(chosen.length>=ROUND_COUNT)return;
    const groups=new Map();
    for(const q of pool){
      if(selectedIds.has(q.id))continue;
      if(!groups.has(q.category))groups.set(q.category,[]);
      groups.get(q.category).push(q);
    }
    const groupOrder=randomizeCategories?shuffle([...groups.keys()],random):[...groups.keys()];
    function select(category){
      const question=groups.get(category).shift();
      if(!question)return;
      chosen.push(question);selectedIds.add(question.id);
      categories.add(category);families.add(familyOfCategory(category));
    }
    // First pass: one question per broad domain. Random category order gives
    // each available subcategory an equal chance inside its family.
    for(const category of groupOrder){
      if(chosen.length===ROUND_COUNT)return;
      if(!families.has(familyOfCategory(category)))select(category);
    }
    // If a family has no questions at this history tier, keep unseen
    // questions ahead of repeats and prefer still-unrepresented categories.
    for(const category of groupOrder){
      if(chosen.length===ROUND_COUNT)return;
      if(!categories.has(category))select(category);
    }
    const remaining=[...groups.values()].flat();
    for(const q of (randomizeCategories?shuffle(remaining,random):remaining)){
      if(chosen.length===ROUND_COUNT)return;
      if(selectedIds.has(q.id))continue;
      chosen.push(q);selectedIds.add(q.id);
      categories.add(q.category);families.add(familyOfCategory(q.category));
    }
  }
  take(shuffle(QUESTIONS.filter(q=>!hostSet.has(q.id)&&!guestSet.has(q.id)),random));
  // Symmetric fallback: if shared-unseen runs short, either player may still
  // receive a new question. Neither side's history is privileged.
  if(chosen.length<ROUND_COUNT&&guestSeen.length) take(shuffle(QUESTIONS.filter(q=>hostSet.has(q.id)!==guestSet.has(q.id)),random));
  if(chosen.length<ROUND_COUNT){
    const byId=new Map(QUESTIONS.map(q=>[q.id,q]));
    // Recycle from the oldest sixteen shared questions, preserving diversity.
    const oldest=hostSeen.filter(id=>guestSet.has(id)).slice(0,ROUND_COUNT*2).map(id=>byId.get(id));
    // Solo mode has no guest history: everything may already be seen by host.
    if(!guestSeen.length) oldest.push(...hostSeen.slice(0,ROUND_COUNT*2).map(id=>byId.get(id)));
    take(oldest,false);
  }
  return shuffle(chosen,random).map(q=>{
    const choices=shuffle([q.answer,...q.distractors],random);
    return {id:q.id,category:q.category,prompt:q.prompt,choices,correct:choices.indexOf(q.answer),explanation:q.explanation,source:q.source||''};
  });
}
export function createMatch({id,stageId,names,skins=[],now=Date.now(),random=Math.random,seenIds=[],guestSeenIds=[]}){
  const deck=buildDeck(stageId,random,seenIds,guestSeenIds);
  if(deck.length!==ROUND_COUNT)throw Error('題庫不足');
  return {id,stageId:stageById(stageId).id,names:names.map(cleanName),skins:[normalizeSkin(skins[0]),normalizeSkin(skins[1])],deck,index:0,phase:'answer',started:now,deadline:now+ANSWER_MS,
    scores:[0,0],streaks:[0,0],bestStreaks:[0,0],correctCounts:[0,0],answers:[null,null],lastGain:[0,0],roundLog:[],revision:1};
}
export function advance(match,now=Date.now()){
  if(!match||match.phase==='finished')return false;
  if(match.phase==='answer'&&(match.answers.every(Boolean)||now>=match.deadline)){
    reveal(match,now);return true;
  }
  if(now<match.deadline)return false;
  if(match.phase==='reveal'){
    if(match.index===ROUND_COUNT-1){match.phase='finished';match.deadline=now;}
    else{
      match.index++;match.answers=[null,null];match.lastGain=[0,0];
      match.phase='answer';match.started=now;match.deadline=now+ANSWER_MS;
    }
    match.revision++;return true;
  }
  return false;
}
export function submitAnswer(match,seat,index,round,now=Date.now(),revealAt=now){
  if(!match||match.phase!=='answer'||![0,1].includes(seat)||match.answers[seat]||round!==match.index||
    !Number.isInteger(index)||index<0||index>3||now<match.started||now>=match.deadline)return false;
  match.answers[seat]={index,elapsed:now-match.started};
  // The second accepted answer immediately resolves the round.
  if(match.answers.every(Boolean))reveal(match,revealAt);
  else match.revision++;
  return true;
}
function reveal(match,now){
  const q=match.deck[match.index];
  for(let seat=0;seat<2;seat++){
    const a=match.answers[seat],correct=a?.index===q.correct;
    match.streaks[seat]=correct?match.streaks[seat]+1:0;
    match.bestStreaks[seat]=Math.max(match.bestStreaks[seat],match.streaks[seat]);
    match.correctCounts[seat]+=correct?1:0;
    const gain=correct?pointsForAnswer(a.elapsed,match.streaks[seat],match.index===ROUND_COUNT-1):0;
    match.lastGain[seat]=gain;match.scores[seat]+=gain;
  }
  match.roundLog.push({round:match.index+1,questionId:q.id,prompt:q.prompt,correct:q.choices[q.correct],answers:match.answers.map(a=>a?q.choices[a.index]:'未作答'),gain:match.lastGain.slice(),source:q.source});
  match.phase='reveal';match.deadline=now+REVEAL_MS;match.revision++;
}
export function winner(match){return match.scores[0]===match.scores[1]?-1:match.scores[0]>match.scores[1]?0:1;}
export function publicView(match,seat,now=Date.now()){
  if(!match)return null;
  const q=match.deck[match.index],revealed=match.phase==='reveal'||match.phase==='finished';
  return {id:match.id,stageId:match.stageId,names:[...match.names],skins:[...match.skins],index:match.index,phase:match.phase,deadline:match.deadline,
    scores:[...match.scores],streaks:[...match.streaks],correctCounts:[...match.correctCounts],bestStreaks:[...match.bestStreaks],
    revision:match.revision,serverNow:now,category:q.category,questionId:q.id,prompt:q.prompt,choices:[...q.choices],
    locked:match.answers.map(Boolean),selected:revealed?match.answers.map(a=>a?.index??null):match.answers.map((a,i)=>i===seat?a?.index??null:null),
    correct:revealed?q.correct:null,explanation:revealed?q.explanation:'',source:revealed?q.source:'',gain:revealed?[...match.lastGain]:[0,0],
    winner:match.phase==='finished'?winner(match):null,roundLog:match.phase==='finished'?match.roundLog:[]};
}
