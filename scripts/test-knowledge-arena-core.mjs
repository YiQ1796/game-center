import {emptySeries,normalizeSeries,recordFinishedMatch,seriesLeader} from '../knowledge-arena/series-stats.mjs';
import {fitQuestionScroll} from '../knowledge-arena/mobile-viewport.mjs';
import assert from 'node:assert/strict';
import {familyOfCategory,QUESTION_FAMILIES} from '../knowledge-arena/question-families.mjs';
import {QUESTIONS} from '../knowledge-arena/questions.mjs';
import {STAGES,buildDeck,createMatch,advance,submitAnswer,publicView,pointsForAnswer,streakMultiplier,winner,ROUND_COUNT,ANSWER_MS,REVEAL_MS,rememberQuestions,encodeSeen,decodeSeen,RECENT_QUESTION_LIMIT} from '../knowledge-arena/core.mjs';
assert.equal(STAGES.length,1);assert.equal(STAGES[0].fee,0);
const allIds=QUESTIONS.map(q=>q.id);
const newId=new Set(QUESTIONS.filter(q=>q.id.startsWith('ka120-')).map(q=>q.id));
const categoryHits=new Map(),answerSlots=[0,0,0,0];let expandedHits=0;
assert.deepEqual(decodeSeen('ff'.repeat(Math.ceil(2008/8))),[],'old bitmap must not be read with v6 layout');
assert.deepEqual(decodeSeen('ff'.repeat(Math.ceil(2715/8))),[],'KA-110 bitmap must not be read with v9 layout');
assert.deepEqual(decodeSeen(encodeSeen(allIds)),allIds);
assert.equal(encodeSeen(allIds).length,Math.ceil(allIds.length/8)*2+1+RECENT_QUESTION_LIMIT*3);
assert.deepEqual(decodeSeen(encodeSeen(allIds.slice().reverse())).slice(-RECENT_QUESTION_LIMIT),allIds.slice().reverse().slice(-RECENT_QUESTION_LIMIT));
assert.deepEqual(decodeSeen(encodeSeen([])),[]);
assert.deepEqual(decodeSeen(encodeSeen(allIds.slice(0,12))),allIds.slice(0,12));
assert.deepEqual(decodeSeen(encodeSeen(allIds)+':bad'),[]);
assert.ok(encodeSeen(allIds).length<1000);
assert.deepEqual(decodeSeen('bad'),[]);
let seed=3170;
const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
for(let n=0;n<1000;n++){
 const deck=buildDeck('arena',random);assert.equal(deck.length,ROUND_COUNT);assert.equal(new Set(deck.map(q=>q.id)).size,8);
 assert.equal(new Set(deck.map(q=>q.category)).size,8);
 assert.deepEqual(new Set(deck.map(q=>familyOfCategory(q.category))),new Set(Object.keys(QUESTION_FAMILIES)));
 assert.equal(deck.every(q=>q.choices.length===4),true);
 for(const q of deck){
   categoryHits.set(q.category,(categoryHits.get(q.category)||0)+1);
   answerSlots[q.correct]++;
   if(newId.has(q.id))expandedHits++;
 }
}
assert.equal(categoryHits.size,65);
assert.equal([...categoryHits.entries()].filter(([c])=>familyOfCategory(c)==='新聞時事').reduce((sum,[,n])=>sum+n,0),1000);
for(const [family,categories] of Object.entries(QUESTION_FAMILIES)){
 assert.equal(categories.reduce((sum,c)=>sum+(categoryHits.get(c)||0),0),1000,family);
 const expected=1000/categories.length;
 assert.ok(categories.every(c=>Math.abs(categoryHits.get(c)-expected)<Math.max(30,expected*0.45)),family+' subcategory imbalance');
}
assert.ok(answerSlots.every(n=>n>1600&&n<2400),'answer positions not sufficiently randomized');
const expectedNewHits=Object.values(QUESTION_FAMILIES).reduce((sum,categories)=>sum+1000/categories.length*categories.reduce((total,category)=>{
 const group=QUESTIONS.filter(q=>q.category===category);
 return total+group.filter(q=>newId.has(q.id)).length/group.length;
},0),0);
assert.ok(Math.abs(expandedHits-expectedNewHits)<180,'new question rate matches family-balanced sampling');
console.log('PASS: 1000 場／8000 題，八大類各 1000 題，65 細分類全部出現；新題 '+expandedHits+' 次；正解位置 '+answerSlots.join('/'));
let seen=[];
while(seen.length+ROUND_COUNT<=QUESTIONS.length){
 const deck=buildDeck('arena',random,seen),ids=deck.map(q=>q.id);
 assert.ok(ids.every(id=>!seen.includes(id)));
 seen=rememberQuestions(seen,ids);
}
assert.equal(seen.length,Math.floor(QUESTIONS.length/ROUND_COUNT)*ROUND_COUNT,'every complete fresh match is ID-unique');
let deck=buildDeck('arena',random,seen);
assert.equal(deck.length,8);
assert.ok(allIds.filter(id=>!seen.includes(id)).every(id=>deck.some(q=>q.id===id)));
seen=rememberQuestions(seen,deck.map(q=>q.id));assert.equal(seen.length,QUESTIONS.length);
assert.ok(buildDeck('arena',random,seen).every(q=>seen.slice(0,64).includes(q.id)));
for(let i=0;i<100;i++){
 const recent=new Set(seen.slice(-RECENT_QUESTION_LIMIT));
 const recycle=buildDeck('arena',random,seen);
 assert.ok(recycle.every(q=>!recent.has(q.id)),'avoid recent IDs after bank exhaustion');
 assert.equal(new Set(recycle.map(q=>q.id)).size,ROUND_COUNT);
 seen=rememberQuestions(seen,recycle.map(q=>q.id));
}
deck=buildDeck('arena',random,[],allIds.slice(0,500));
assert.ok(deck.every(q=>!allIds.slice(0,500).includes(q.id)));
// Distinct seen histories: first 8 jointly unseen; once exhausted, both players
// receive opportunities to see the other player's previously seen questions.
const hostKnown=allIds.slice(0,-20),guestKnown=allIds.slice(20,-8);
deck=buildDeck('arena',random,hostKnown,guestKnown);
assert.ok(deck.every(q=>allIds.slice(-8).includes(q.id)));
const hostAll=allIds.slice(),guestAlmostAll=allIds.slice(0,-8);
const bothRecent=new Set([...hostAll.slice(-RECENT_QUESTION_LIMIT),...guestAlmostAll.slice(-RECENT_QUESTION_LIMIT)]);
for(const [h,g] of [[hostAll,guestAlmostAll],[guestAlmostAll,hostAll]]){
 deck=buildDeck('arena',random,h,g);
 assert.ok(deck.every(q=>!bothRecent.has(q.id)),'avoid both recent histories even when one side has unseen questions');
}
// The one-sided unseen tier still wins when those IDs are not recent.
const oldestOnHost=[...allIds.slice(-8),...allIds.slice(0,-8)];
for(const [h,g] of [[oldestOnHost,guestAlmostAll],[guestAlmostAll,oldestOnHost]]){
 deck=buildDeck('arena',random,h,g);
 assert.deepEqual(new Set(deck.map(q=>q.id)),new Set(allIds.slice(-8)));
}
const legacySeen=allIds.slice(0,3000);
deck=buildDeck('arena',random,legacySeen,legacySeen);
assert.ok(deck.every(q=>q.id.startsWith('ka140-')));
// A recently encountered generated geography/chemistry template and its
// reverse fact must not be selected while alternative questions exist.
const recentTemplates=['geo-cont-JP','chem-symbol-26'];
for(let i=0;i<100;i++){
 const varied=buildDeck('arena',random,recentTemplates);
 assert.ok(varied.every(q=>!q.id.startsWith('geo-cont-')&&!q.id.startsWith('chem-symbol-')&&q.id!=='chem-number-26'));
}
assert.deepEqual(rememberQuestions(legacySeen,deck.map(q=>q.id)).slice(0,legacySeen.length),legacySeen);
assert.deepEqual([1,2,3,4,5,6].map(streakMultiplier),[1,1.25,1.5,1.75,2,2]);
assert.equal(pointsForAnswer(0,1),1000);assert.equal(ANSWER_MS,7000);assert.equal(pointsForAnswer(3500,2),938);assert.equal(pointsForAnswer(6999,5,true),2000);
const tight=createMatch({id:'deadline',stageId:'arena',names:['甲','乙'],now:1000,random});
assert.equal(advance(tight,7999),false);
assert.equal(submitAnswer(tight,0,tight.deck[0].correct,0,7999),true);
assert.equal(submitAnswer(tight,1,tight.deck[0].correct,0,8000),false);
assert.equal(advance(tight,8000),true);
assert.equal(tight.phase,'reveal');
const m=createMatch({id:'test',stageId:'arena',names:['甲','乙'],now:1000,random});
for(let i=0;i<8;i++){
 const t=m.started,correct=m.deck[i].correct;
 assert.equal(m.phase,'answer');assert.equal(m.deadline,t+ANSWER_MS);
 assert.ok(publicView(m,1,t).prompt);assert.equal(publicView(m,1,t).choices.length,4);
 assert.equal(publicView(m,1,t).correct,null);
 assert.equal(submitAnswer(m,0,correct,i,t+1000),true);
 assert.equal(submitAnswer(m,0,correct,i,t+1100),false);
 assert.equal(publicView(m,1,t+1000).selected[0],null);
 assert.equal(submitAnswer(m,1,correct,i-1,t+1200),false);
 if(i%2===0){
   assert.equal(submitAnswer(m,1,(correct+1)%4,i,t+2000),true);
   assert.equal(m.phase,'reveal');
   assert.equal(m.deadline,t+2000+REVEAL_MS);
 }else{
   assert.equal(submitAnswer(m,1,correct,i,m.deadline),false);
   assert.ok(advance(m,m.deadline));
 }
 assert.equal(m.phase,'reveal');assert.equal(publicView(m,1,t).correct,correct);
 assert.equal(advance(m,m.deadline-1),false);
 assert.ok(advance(m,m.deadline));
}
assert.deepEqual(publicView(m,0).skins,['scholar','scholar']);
const stylish=createMatch({id:'skin-test',stageId:'arena',names:['A','B'],skins:['ranger','https://bad.invalid'],now:1000});
assert.deepEqual(publicView(stylish,1).skins,['ranger','scholar']);
assert.equal(m.phase,'finished');assert.equal(m.correctCounts[0],8);assert.equal(m.correctCounts[1],0);assert.equal(m.bestStreaks[0],8);assert.equal(m.roundLog.length,8);assert.equal(winner(m),0);
console.log('PASS: 單一擂台、1000 組抽題、全題庫不重複輪替、雙方歷史優先、完整歷史壓縮、倍率、計分、第二人作答立即揭曉、逾時及結算');

const bounds={top:400,bottom:750,height:568,maxScroll:500,padding:8};
assert.equal(fitQuestionScroll({...bounds,scroll:0}),190,'scroll to show all choices');
assert.equal(fitQuestionScroll({...bounds,scroll:300}),300,'preserve already visible choice group');
assert.equal(fitQuestionScroll({...bounds,scroll:480}),392,'show question header again');
assert.equal(fitQuestionScroll({...bounds,bottom:1200,scroll:190}),392,'oversized question starts at question header');
assert.equal(fitQuestionScroll({...bounds,scroll:0,maxScroll:100}),100,'clamp document bounds');
assert.equal(fitQuestionScroll({...bounds,choiceTop:650,bottom:1000,scroll:0}),440,'prioritize all choices on compact viewport');
console.log('PASS: 手機題目捲動定位、保留可視範圍、過長題目及頁面底部邊界');

let standings=emptySeries();
const finished=(id,winner,scores)=>({id:id.repeat(32),phase:'finished',winner,scores});
const one=finished('a',0,[1000,500]),two=finished('b',1,[500,2000]),three=finished('c',-1,[600,600]);
assert.deepEqual(recordFinishedMatch(standings,{...one,phase:'answer'}),standings);
standings=recordFinishedMatch(standings,one);
assert.equal(seriesLeader(standings),0);
assert.deepEqual(recordFinishedMatch(standings,one),standings,'idempotent result settlement');
standings=recordFinishedMatch(standings,two);assert.equal(seriesLeader(standings),-1,'equal wins even when cumulative points differ');
standings=recordFinishedMatch(standings,three);
assert.deepEqual(standings,{played:3,wins:[1,1],draws:1,points:[2100,3100],lastMatchId:three.id});
assert.equal(seriesLeader(standings),-1);
assert.deepEqual(normalizeSeries({...standings,played:12}),emptySeries(),'invalid persisted series gets reset');
console.log('PASS: 累積對戰場次、勝負/平手、總分、依勝場數領先及重複結算防護');
