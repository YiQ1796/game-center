import assert from 'node:assert/strict';
import {QUESTIONS} from '../knowledge-arena/questions.mjs';
import {STAGES,buildDeck,createMatch,advance,submitAnswer,publicView,pointsForAnswer,streakMultiplier,winner,ROUND_COUNT} from '../knowledge-arena/core.mjs';
assert.equal(new Set(QUESTIONS.map(q=>q.id)).size,QUESTIONS.length);
for(const q of QUESTIONS){assert.equal(new Set([q.answer,...q.distractors]).size,4);assert.ok(q.explanation);}
for(const stage of STAGES)for(let n=0;n<100;n++){
 const deck=buildDeck(stage.id);assert.equal(deck.length,ROUND_COUNT);assert.equal(new Set(deck.map(q=>q.id)).size,8);
 assert.equal(new Set(deck.map(q=>q.category)).size,8);
 for(const q of deck)assert.equal(q.choices.length,4);
}
assert.deepEqual([1,2,3,4,5,6].map(streakMultiplier),[1,1.25,1.5,1.75,2,2]);
assert.equal(pointsForAnswer(0,1),1000);assert.equal(pointsForAnswer(5000,2),938);assert.equal(pointsForAnswer(9999,5,true),2000);
const m=createMatch({id:'test',stageId:'taichung',names:['甲','乙'],now:1000});
let t=1000;
for(let i=0;i<8;i++){
 assert.equal(m.phase,'preview');assert.equal(publicView(m,1,t).prompt,'');assert.equal(publicView(m,1,t).correct,null);
 t=m.deadline;assert.ok(advance(m,t));const correct=m.deck[i].correct;
 assert.equal(submitAnswer(m,0,correct,i,t+1000),true);
 assert.equal(submitAnswer(m,0,correct,i,t+1100),false);
 assert.equal(publicView(m,1,t+1000).selected[0],null);
 assert.equal(submitAnswer(m,1,correct,i-1,t+1200),false);
 if(i%2===0)assert.equal(submitAnswer(m,1,(correct+1)%4,i,t+2000),true);
 else assert.equal(submitAnswer(m,1,correct,i,m.deadline),false);
 t=m.deadline;assert.ok(advance(m,t));assert.equal(m.phase,'reveal');assert.equal(publicView(m,1,t).correct,correct);
 t=m.deadline;assert.ok(advance(m,t));
}
assert.equal(m.phase,'finished');assert.equal(m.correctCounts[0],8);assert.equal(m.correctCounts[1],0);assert.equal(m.bestStreaks[0],8);assert.equal(m.roundLog.length,8);assert.equal(winner(m),0);
console.log('PASS: 題庫、300 組抽題、分類、倍率、速度計分、末題雙倍、鎖定、過期提交、答案遮蔽及八題結算');
