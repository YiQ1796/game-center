import { QUESTIONS } from './questions.mjs?v=140';
import {familyOfCategory} from './question-families.mjs?v=110.3';
import {normalizeSkin} from './skins.mjs?v=050';
export const BUILD='KA-140';
export const PROTOCOL='sanmao-knowledge-v10';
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
// Full history bitmap plus ordered recent IDs. Both peers use the same
// append-only bank and protocol, keeping payload small without losing recency.
export const RECENT_QUESTION_LIMIT=64;
const questionIndex=new Map(QUESTIONS.map((q,i)=>[q.id,i]));
const bitmapLength=Math.ceil(QUESTIONS.length/8)*2;
const indexWidth=Math.max(3,(QUESTIONS.length-1).toString(36).length);
export function encodeSeen(history){
  const ordered=normalizeSeen(history),bytes=new Uint8Array(bitmapLength/2);
  for(const id of ordered){const i=questionIndex.get(id);bytes[i>>3]|=1<<(i%8);}
  const bitmap=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  const tail=ordered.slice(-RECENT_QUESTION_LIMIT).map(id=>questionIndex.get(id).toString(36).padStart(indexWidth,'0')).join('');
  return bitmap+':'+tail;
}
export function decodeSeen(encoded){
  if(typeof encoded!=='string')return [];
  const parts=encoded.split(':');
  if(parts.length!==2)return [];
  const [bitmap,tail]=parts;
  if(bitmap.length!==bitmapLength||!/^[a-f0-9]+$/.test(bitmap)||!/^[a-z0-9]*$/.test(tail)||tail.length%indexWidth!==0||tail.length>RECENT_QUESTION_LIMIT*indexWidth)return [];
  const bytes=bitmap.match(/../g).map(b=>parseInt(b,16));
  const ids=QUESTIONS.filter((q,i)=>bytes[i>>3]&(1<<(i%8))).map(q=>q.id);
  const seenSet=new Set(ids),recent=[];
  for(let offset=0;offset<tail.length;offset+=indexWidth){
    const i=parseInt(tail.slice(offset,offset+indexWidth),36),id=QUESTIONS[i]?.id;
    if(!id||!seenSet.has(id)||recent.includes(id))return [];
    recent.push(id);
  }
  if(recent.length!==Math.min(ids.length,RECENT_QUESTION_LIMIT))return [];
  const recentSet=new Set(recent);
  return [...ids.filter(id=>!recentSet.has(id)),...recent];
}
const canonical=value=>String(value).normalize('NFKC').toLowerCase().replace(/[\p{P}\p{Z}\s]/gu,'');
const genericAnswer=/^(?:是|否|能|不能|可以|不可以|不一定|不必然|增加|減少|不變|相同|不同|提高|降低|變快|變慢|皆可|以上皆是|以上皆非|無法判斷|正確|錯誤)/u;
// Soft concept grouping, not permanent deletion. Exact normalized prompts and
// sufficiently specific repeated answers in a subcategory are deprioritized.
const byId=new Map(QUESTIONS.map(q=>[q.id,q]));
const conceptKeys=new Map(QUESTIONS.map(q=>{
  const answer=canonical(q.answer),keys=['p:'+canonical(q.prompt)];
  if(answer.length>=3&&!/\d/.test(answer)&&!genericAnswer.test(answer))
    keys.push('a:'+familyOfCategory(q.category)+':'+answer);
  // Generated question templates are intentionally varied across recent games.
  // Reverse questions about the same element or SI prefix also share a key.
  const template=q.id.match(/^(geo-(?:cap|cont)|chem-(?:number|symbol)|si-(?:power|symbol)|math-[a-z]+)-(.+)$/);
  if(template){
    keys.push('t:'+template[1]);
    if(/^(?:chem|si)-/.test(template[1]))keys.push('f:'+template[1].split('-')[0]+':'+template[2]);
  }
  return [q.id,keys];
}));
const hasConcept=(q,keys)=>conceptKeys.get(q.id).some(key=>keys.has(key));
const addConcept=(q,keys)=>{for(const key of conceptKeys.get(q.id))keys.add(key);};
export function buildDeck(stageId,random=Math.random,seenIds=[],guestSeenIds=[]){
  const hostSeen=normalizeSeen(seenIds),guestSeen=normalizeSeen(guestSeenIds);
  const hostSet=new Set(hostSeen),guestSet=new Set(guestSeen);
  const recentIds=new Set([...hostSeen.slice(-RECENT_QUESTION_LIMIT),...guestSeen.slice(-RECENT_QUESTION_LIMIT)]);
  const recentConcepts=new Set(),selectedConcepts=new Set();
  for(const id of recentIds)addConcept(byId.get(id),recentConcepts);
  const chosen=[],categories=new Set(),families=new Set(),selectedIds=new Set();
  function take(pool,{protectConcepts=true,randomizeCategories=true}={}){
    if(chosen.length>=ROUND_COUNT)return;
    const groups=new Map();
    for(const q of pool){
      if(selectedIds.has(q.id)||(protectConcepts&&hasConcept(q,recentConcepts)))continue;
      if(!groups.has(q.category))groups.set(q.category,[]);
      groups.get(q.category).push(q);
    }
    const groupOrder=randomizeCategories?shuffle([...groups.keys()],random):[...groups.keys()];
    function select(q){
      if(selectedIds.has(q.id)||(protectConcepts&&hasConcept(q,selectedConcepts)))return false;
      chosen.push(q);selectedIds.add(q.id);addConcept(q,selectedConcepts);
      categories.add(q.category);families.add(familyOfCategory(q.category));return true;
    }
    function selectCategory(category){
      const items=groups.get(category);
      const index=items.findIndex(q=>!selectedIds.has(q.id)&&(!protectConcepts||!hasConcept(q,selectedConcepts)));
      if(index!==-1)select(items.splice(index,1)[0]);
    }
    for(const category of groupOrder){
      if(chosen.length===ROUND_COUNT)return;
      if(!families.has(familyOfCategory(category)))selectCategory(category);
    }
    for(const category of groupOrder){
      if(chosen.length===ROUND_COUNT)return;
      if(!categories.has(category))selectCategory(category);
    }
    const remaining=[...groups.values()].flat();
    for(const q of (randomizeCategories?shuffle(remaining,random):remaining)){
      if(chosen.length===ROUND_COUNT)return;
      select(q);
    }
  }
  const unseen=shuffle(QUESTIONS.filter(q=>!hostSet.has(q.id)&&!guestSet.has(q.id)),random);
  take(unseen);
  take(unseen,{protectConcepts:false});
  if(chosen.length<ROUND_COUNT){
    const oneSeen=guestSeen.length?shuffle(QUESTIONS.filter(q=>hostSet.has(q.id)!==guestSet.has(q.id)),random):[];
    const olderOne=oneSeen.filter(q=>!recentIds.has(q.id));
    take(olderOne);
    take(olderOne,{protectConcepts:false});
    const hostOrder=new Map(hostSeen.map((id,i)=>[id,i-hostSeen.length]));
    const guestOrder=new Map(guestSeen.map((id,i)=>[id,i-guestSeen.length]));
    const olderShared=QUESTIONS.filter(q=>hostSet.has(q.id)&&(!guestSeen.length||guestSet.has(q.id))&&!recentIds.has(q.id));
    const age=q=>Math.max(hostOrder.get(q.id)??-Infinity,guestOrder.get(q.id)??-Infinity);
    olderShared.sort((a,b)=>age(a)-age(b));
    const oldest=olderShared.slice(0,ROUND_COUNT*8);
    take(shuffle(oldest,random));
    take(oldest,{protectConcepts:false,randomizeCategories:false});
    take(olderShared,{protectConcepts:false,randomizeCategories:false});
    take(oneSeen,{protectConcepts:false});
    take(shuffle(QUESTIONS,random),{protectConcepts:false});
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
