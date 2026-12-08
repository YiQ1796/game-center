/** 驗證房主裁決、不同端手牌及斷線重接；以記憶體傳輸替代外部配對服務，不視作真實 WAN 驗證。 */
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {Room} from './room.mjs';
const peers=new Map();let peerCount=0;
class Link extends EventEmitter{
  constructor(){super();this.open=false;}
  send(m){if(this.open)queueMicrotask(()=>this.other?.open&&this.other.emit('data',structuredClone(m)));}
  close(){if(!this.open)return;this.open=false;const other=this.other;other.open=false;queueMicrotask(()=>{this.emit('close');other.emit('close');});}
}
class FakePeer extends EventEmitter{
  constructor(id){super();this.id=id||'p-'+(++peerCount);peers.set(this.id,this);this.links=[];queueMicrotask(()=>this.emit('open',this.id));}
  connect(id){const host=peers.get(id);const a=new Link(),b=new Link();a.other=b;b.other=a;this.links.push(a);host.links.push(b);queueMicrotask(()=>{host.emit('connection',b);a.open=b.open=true;a.emit('open');b.emit('open');});return a;}
  destroy(){peers.delete(this.id);for(const c of this.links)c.close();}
  reconnect(){}
}
globalThis.window={Peer:FakePeer};globalThis.Peer=FakePeer;globalThis.sessionStorage={setItem(){},getItem(){return null},removeItem(){}};
const delay=(ms=20)=>new Promise(r=>setTimeout(r,ms));
const make=()=>{const data={view:null,errors:[]};data.room=new Room({onView:v=>data.view=v,onStatus:()=>{},onError:e=>data.errors.push(e)});return data;};
const oldRandom=Math.random;let rngState=7;Math.random=()=>{rngState=(1664525*rngState+1013904223)>>>0;return rngState/4294967296;};
const host=make(),guest=make();
try{
  host.room.host('主持猴',{seats:4,seconds:0,stack:'same',challenge:true,lastAction:true});await delay();
  guest.room.join('好友猴',host.room.code);await delay();
  assert.equal(guest.room.connected,true);assert.equal(host.view.players.filter(p=>!p.bot).length,2);
  assert.equal(host.view.players.filter(p=>p.bot).length,2);host.room.start();await delay();
  assert.equal(host.view.hand.length,7);assert.equal(guest.view.hand.length,7);assert.notDeepEqual(host.view.hand,guest.view.hand);
  assert.equal('hands' in guest.view,false);
  assert.deepEqual(host.view.discardPile,guest.view.discardPile);
  // A deterministic legal number play, exchanging with an unexposed draw card if necessary.
  let playable=host.view.hand.find(c=>c.kind==='number'&&host.view.legal.includes(c.id));
  if(!playable){
    const index=host.room.state.deck.findIndex(c=>c.color===host.view.color&&c.kind==='number');
    assert.ok(index>=0,'Fixture requires a matching number in the remaining deck');
    const hand=host.room.state.hands[host.room.id];
    [hand[0],host.room.state.deck[index]]=[host.room.state.deck[index],hand[0]];
    host.room.state.revision++;host.room.publish();await delay();playable=host.view.hand[0];
  }
  const opening=host.view.discardPile[0].id;
  host.room.act({type:'play',card:playable.id});await delay();
  assert.deepEqual(host.view.discardPile.map(c=>c.id),[opening,playable.id]);
  assert.deepEqual(guest.view.discardPile,host.view.discardPile);
  assert.equal(guest.view.hand.length,7);
  assert.equal('deck' in guest.view,false);
  guest.room.act({type:'react',index:0});await delay();assert.match(host.view.reaction.text,/接得住/);
  const rid=guest.room.id;
  guest.room.conn.close();await delay();assert.equal(host.view.players.find(p=>p.id===rid).online,false);
  guest.room.reconnect();await delay();assert.equal(guest.room.id,rid);assert.equal(guest.room.connected,true);assert.equal(host.view.players.find(p=>p.id===rid).online,true);assert.equal(guest.view.hand.length,7);assert.deepEqual(guest.view.discardPile,host.view.discardPile);
  // 重放不合法操作不可改變手牌。
  const revision=host.view.revision;guest.room.act({type:'play',card:host.view.hand[0].id});await delay();assert.equal(host.view.revision,revision);assert.ok(guest.errors.length);
  console.log('PASS host/guest join, AI seats, private snapshots, reaction, reconnect, invalid-action rejection (mock transport)');
}finally{Math.random=oldRandom;host.room.reset();guest.room.reset();clearInterval(host.room.clockTimer);clearInterval(guest.room.clockTimer);}

/** Old local single-player saves keep their cards; online peers require the new build. */
for(const previousBuild of ['BC-R1.0.2','BC-R1.0.4','BC-R1.0.5']){
const legacySolo=make(),restored=make();
try{
  legacySolo.room.solo('舊版猴',{seats:2,seconds:0,challenge:true,lastAction:true});
  const oldState=structuredClone(legacySolo.room.state);oldState.build=previousBuild;oldState.rules.swap=true;oldState.rules.pass=true;oldState.players[0].wins=2;oldState.players[0].score=43;oldState.round=4;oldState.deck.push(...['papaya','banana','leaf','river'].map(color=>({id:'legacy-'+color,kind:'shield',color,value:null})));
  const persisted={build:previousBuild,mode:'solo',id:legacySolo.room.id,token:legacySolo.room.token,name:legacySolo.room.name,code:null,rules:{...legacySolo.room.rules,swap:true,pass:true},state:oldState,tokens:{}};
  sessionStorage.getItem=()=>JSON.stringify(persisted);
  assert.equal(restored.room.resume(),true);
  assert.equal(restored.view.build,'BC-R1.0.6');
  for(const rule of ['swap','pass']){assert.ok(!(rule in restored.view.rules));assert.ok(!(rule in restored.room.rules));}
  assert.equal(restored.view.round,4);assert.equal(restored.view.players[0].wins,2);assert.equal(restored.view.players[0].score,43);
  assert.equal(restored.view.hand.length,7);assert.equal(restored.view.discardPile.length,1);
  const migratedCards=[...restored.room.state.deck,...restored.room.state.pile,...Object.values(restored.room.state.hands).flat()];
  assert.equal(migratedCards.length,100);assert.equal(new Set(migratedCards.map(c=>c.id)).size,100);assert.ok(migratedCards.every(c=>c.kind!=='shield'));
  console.log('PASS: '+previousBuild+' previous active round redeals at same round, with statistics intact');
}finally{
  sessionStorage.getItem=()=>null;
  legacySolo.room.reset();restored.room.reset();clearInterval(legacySolo.room.clockTimer);clearInterval(restored.room.clockTimer);
}

}

// Completed matches retain their results and next-round ability, rather than redealing.
const completed=make(),saved=make();
try{
  completed.room.solo('已結算猴',{seats:2,seconds:0,challenge:true,lastAction:true});
  const old=structuredClone(completed.room.state);old.build='BC-R1.0.5';old.round=5;old.phase='result';old.winner=completed.room.id;old.players[0].wins=3;old.players[0].score=105;
  sessionStorage.getItem=()=>JSON.stringify({build:'BC-R1.0.5',mode:'solo',id:completed.room.id,token:completed.room.token,name:completed.room.name,code:null,rules:completed.room.rules,state:old,tokens:{}});
  assert.equal(saved.room.resume(),true);assert.equal(saved.view.phase,'result');assert.equal(saved.view.round,5);assert.equal(saved.view.winner,old.winner);assert.equal(saved.view.players[0].score,105);
  saved.room.start();assert.equal(saved.view.phase,'play');assert.equal(saved.view.round,6);assert.equal(saved.view.players[0].wins,3);
  assert.equal(saved.room.state.deck.length+saved.room.state.pile.length+Object.values(saved.room.state.hands).flat().length,100);
  console.log('PASS: migrated completed rounds preserve results and can start another match');
}finally{sessionStorage.getItem=()=>null;completed.room.reset();saved.room.reset();clearInterval(completed.room.clockTimer);clearInterval(saved.room.clockTimer);}
