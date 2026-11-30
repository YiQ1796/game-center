import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {reactionPlan,reactionSpeech,ReactionDirector} from '../knowledge-arena/reactions.mjs';
import {propNames,propUrl} from '../knowledge-arena/reaction-art.mjs';
const view={id:'reaction-qa',phase:'reveal',index:0,selected:[1,0],correct:1};
const kinds=new Set();
for(let index=0;index<5;index++){
  const win={...view,index};
  const p=reactionPlan(win);kinds.add(p.kind);
  assert.equal(p.source,0);assert.equal(p.target,1);
  assert.deepEqual(reactionPlan({...win,selected:[0,1]}),{kind:p.kind,source:1,target:0});
  assert.ok(reactionSpeech(win,0));assert.ok(reactionSpeech(win,1));
}
assert.equal(kinds.size,5,'five consecutive asymmetric rounds must all have different scenes');
assert.equal(reactionPlan({...view,phase:'answer'}),null);
assert.equal(reactionSpeech({...view,phase:'answer'},0),null);
const shared=(selected)=>new Set([0,1].map(index=>reactionPlan({...view,index,selected}).kind));
assert.deepEqual(shared([1,1]),new Set(['high-five','double-trophy']));
assert.deepEqual(shared([0,0]),new Set(['double-pan','double-book']));
assert.deepEqual(shared([null,null]),new Set(['double-clock']));
assert.deepEqual(reactionPlan({...view,selected:[null,0]}),{kind:'missed-clock',source:1,target:0});
assert.deepEqual(reactionPlan({...view,selected:[0,null]}),{kind:'missed-clock',source:0,target:1});
assert.equal(propNames.length,10);
for(const name of propNames){
  const url=propUrl(name);assert.match(url,/^\.\/art\/(fx|ui)-[a-z]+\.webp$/);
  const bytes=readFileSync('knowledge-arena/'+url);assert.equal(bytes.toString('ascii',8,12),'WEBP');assert.ok(bytes[20]&0x10,'prop must have transparency');
}
assert.throws(()=>propUrl('invalid'));
const layer={dataset:{},replaceChildren(){}};
const director=new ReactionDirector(layer,[]);
director.show(view,0);const first=layer.dataset.reaction;director.show(view,1);
assert.equal(layer.dataset.reaction,first);assert.equal(layer.dataset.sourceSeat,'0');assert.equal(layer.dataset.targetSeat,'1');
director.show({...view,phase:'answer'},0);assert.equal(layer.dataset.reaction,undefined);
director.show(view,1);director.reset();assert.deepEqual(layer.dataset,{});
console.log('PASS: 11 reaction scenes, deterministic per round, seat reversal, timeout, prop assets, reveal-only/reconnect lifecycle');
