import assert from 'node:assert/strict';
import {makeDeck,newState,startRound,applyAction,chooseBotAction,viewFor,COLORS} from './engine.mjs';
const players=n=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'猴'+i,bot:true,online:true}));
const pool=makeDeck();assert.equal(pool.length,104);assert.equal(new Set(pool.map(c=>c.id)).size,104);
function invariant(s){const cards=[...s.deck,...s.pile,...Object.values(s.hands).flat()];assert.equal(cards.length,104);assert.equal(new Set(cards.map(x=>x.id)).size,104);assert.ok(COLORS.includes(s.color));assert.ok(s.turn>=0&&s.turn<s.players.length);}
let games=0,actions=0;
for(const count of [2,3,4,6,10])for(const stack of ['off','same','mixed'])for(const swap of [false,true])for(let rep=0;rep<5;rep++){
  const s=newState(players(count),{stack,swap,pass:swap,challenge:true,lastAction:rep!==0});startRound(s);for(const p of s.players)assert.equal(s.hands[p.id].length,7);
  for(let i=0;i<3000&&s.phase==='play';i++){
    const id=s.players[s.turn].id,a=chooseBotAction(s,id);const e=applyAction(s,id,a);
    assert.equal(e,null,JSON.stringify({e,a,pending:s.pending,drawn:s.drawnId,hand:s.hands[id]}));invariant(s);actions++;
    const view=viewFor(s,id);assert.equal(view.hand.length,s.hands[id].length);assert.equal('hands' in view,false);assert.equal('deck' in view,false);assert.equal('illegal' in (view.pending||{}),false);assert.deepEqual(view.discardPile,s.pile);assert.equal(view.discardPile.at(-1).id,view.top.id);assert.ok(view.discardPile.every(c=>!view.hand.some(h=>h.id===c.id)),'Public pile must not contain private hand cards');
  }
  assert.equal(s.phase,'result','AI game failed to finish');assert.ok(s.winner);assert.equal(s.players.reduce((a,p)=>a+p.wins,0),1);
  startRound(s);assert.equal(s.round,2);assert.equal(s.players.reduce((a,p)=>a+p.wins,0),1);invariant(s);games++;
}
console.log('PASS deck, card conservation, filtered views, AI completion, next-round scores:',games,'rounds',actions,'actions');
const s=newState(players(2),{stack:'off',challenge:true,lastAction:true});startRound(s);
const choose=(color,kind,value)=>pool.find(c=>c.color===color&&c.kind===kind&&(value===undefined||c.value===value));
s.hands.p0=[choose('papaya','draw2')];s.hands.p1=[choose('river','number',1),choose('leaf','shield')];s.pile=[choose('papaya','number',9)];s.color='papaya';s.turn=0;
assert.equal(applyAction(s,'p0',{type:'play',card:s.hands.p0[0].id}),null);assert.equal(s.phase,'play');assert.equal(s.pending.count,2);
assert.equal(applyAction(s,'p1',{type:'play',card:s.hands.p1[1].id}),null);assert.equal(s.phase,'result');assert.equal(s.winner,'p0');console.log('PASS shield resolves final penalty before scoring');

/** When the last draw card is unavailable, only the current top stays public. */
const recycleState=newState(players(2),{seconds:0});startRound(recycleState);
const all=makeDeck(),top=all.find(c=>c.color==='leaf'&&c.kind==='number');
const remaining=all.filter(c=>c.id!==top.id);
recycleState.hands={p0:[remaining.shift()],p1:[remaining.shift()]};
recycleState.pile=[...remaining,top];recycleState.deck=[];recycleState.color=top.color;recycleState.turn=0;
assert.equal(applyAction(recycleState,'p0',{type:'draw'}),null);
assert.deepEqual(viewFor(recycleState,'p1').discardPile,[top]);invariant(recycleState);
console.log('PASS: all played cards are public, recycle retains only the top, private hands remain hidden');
