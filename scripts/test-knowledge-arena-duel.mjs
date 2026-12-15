import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {QUESTIONS} from '../knowledge-arena/questions.mjs';
const html=fs.readFileSync('knowledge-arena/index.html','utf8');
const ids=[...html.matchAll(/id="([^"]+)"/g)].map(m=>m[1]);
const rooms=new Map();let clock=100000;const deferred=[];
class FakePeerRoom{
 constructor(h){this.h=h;this.role=null;}
 async host(code){this.code=code;this.role='host';rooms.set(code,this);this.h.onStatus('connected','房主連線');}
 async join(code){this.code=code;this.role='guest';const host=rooms.get(code);if(!host)throw Error('room missing');
 const connection={open:true,close:()=>{if(!connection.open)return;connection.open=false;host.h.onConnectionClosed(connection);this.h.onStatus('reconnecting','連線中斷');}};
 this.conn=connection;this.hostRef=host;connection.guest=this;this.h.onStatus('connected','連線中');deferred.push(()=>this.h.onGuestOpen());}
 sendHost(conn,msg){if(!conn.open)return false;deferred.push(()=>conn.guest.h.onGuestMessage(structuredClone(msg)));return true;}
 sendGuest(msg){if(!this.conn?.open)return false;const c=this.conn;deferred.push(()=>this.hostRef.h.onHostMessage(structuredClone(msg),c));return true;}
 confirmJoined(){}
 reconnect(){this.join(this.code)}
 close(){if(this.role==='host'){rooms.delete(this.code);}if(this.conn?.open)this.conn.close();}
}
class FakeNode{
 constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.className='';this._text='';this.hidden=false;this.disabled=false;this.value='';this.dataset={};this.style={setProperty(k,v){this[k]=v;}};this.attributes={};this.classList={add:(...cs)=>{this.className=[...new Set([...this.className.split(' '),...cs])].filter(Boolean).join(' ')},toggle:(c,on)=>{const all=new Set(this.className.split(' '));on?all.add(c):all.delete(c);this.className=[...all].filter(Boolean).join(' ')}};}
 set textContent(v){this._text=String(v);this.children=[];}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join('')}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this._text='';this.children=nodes;}
 setAttribute(k,v){this.attributes[k]=v}
 after(){}
 matches(){return false;}
 showModal(){this.open=true;}
 close(){this.open=false;}
}
const makeStorage=(map=new Map())=>({map,getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)});
async function client(localStorage=makeStorage(),sessionStorage=makeStorage()){
 const nodes=Object.fromEntries(ids.map(id=>[id,new FakeNode()]));
 for(const id of ['room','arena','result','notice'])nodes[id].hidden=true;
 const document={getElementById:id=>nodes[id]||Object.values(nodes).map(node=>findNode(node,n=>n.id===id)).find(Boolean)||null,createElement:tag=>new FakeNode(tag),addEventListener:()=>{},hidden:false};
 const timers=[];
 const FakeDate=class extends Date {static now(){return clock}};
 const context=vm.createContext({console,crypto:webcrypto,Date:FakeDate,Math,document,URL,URLSearchParams,navigator:{clipboard:{writeText:async()=>{}}},localStorage,sessionStorage,
   matchMedia:()=>({matches:true}),location:{href:'https://example.invalid/knowledge-arena/',search:''},confirm:()=>true,MockPeerRoom:FakePeerRoom,setInterval:fn=>{timers.push(fn)},clearInterval:()=>{}});
 context.window=context;context.scrollTo=()=>{};context.addEventListener=()=>{};
 const cache=new Map();
 function mod(file){
  if(cache.has(file))return cache.get(file);
  const source=file.endsWith('peer-room.mjs')?'export const PeerRoom=MockPeerRoom;':fs.readFileSync(file,'utf8');
  const module=new vm.SourceTextModule(source,{context,identifier:file});cache.set(file,module);
  return module;
 }
 const app=mod(path.resolve('knowledge-arena/app.mjs'));await app.link((specifier,ref)=>mod(path.resolve(path.dirname(ref.identifier),specifier.split('?')[0])));await app.evaluate();
 return {nodes,localStorage,sessionStorage,tick:()=>timers.forEach(fn=>fn()),click:id=>nodes[id].onclick?.()};
}
async function drain(){for(let i=0;i<20;i++){while(deferred.length)deferred.shift()();await Promise.resolve();}}
async function time(ms,...clients){clock+=ms;for(const c of clients)c.tick();await drain();}
const walletKey='sanmao:knowledge:wallet:v1';
const zero=makeStorage();zero.setItem(walletKey,JSON.stringify({balance:0,wins:0,history:[],transactions:{},ownedSkins:['classic','scholar'],equippedSkin:'classic'}));
const host=await client(),guest=await client(zero);
function findNode(node,match){if(match(node))return node;for(const child of node.children){const found=findNode(child,match);if(found)return found;}return null;}
const findClass=(node,cls)=>findNode(node,n=>n.className.split(' ').includes(cls));
const skinArt=node=>findNode(node,n=>n.className.split(' ').includes('battle-costume'));
const bubble=node=>findClass(node,'avatar-speech');
const choose=(client,id)=>findNode(client.nodes['skin-list'],n=>n.dataset.skinAction===id);
assert.equal(host.nodes['skin-list'].children.length,8);
assert.equal(guest.nodes['skin-list'].children.length,8);
assert.equal(choose(guest,'ranger').disabled,true);
choose(host,'ranger').onclick();
assert.equal(host.nodes.coins.textContent,'640');assert.equal(host.nodes['current-skin'].textContent,'考古研究員');
choose(host,'classic').onclick();assert.equal(host.nodes.coins.textContent,'640');
choose(host,'ranger').onclick();assert.equal(host.nodes.coins.textContent,'640');
assert.equal(host.nodes['current-skin'].textContent,'考古研究員');
assert.match(host.nodes['bank-count'].textContent,/3,108/);
host.nodes.nickname.value='房主';guest.nodes.nickname.value='挑戰者';
await host.click('host');await drain();const code=host.nodes['room-code'].textContent;assert.match(code,/^\d{6}$/);
guest.nodes['room-input'].value=code;await guest.click('join');await drain();
assert.match(host.nodes.seat1.textContent,/挑戰者/);assert.match(guest.nodes.seat0.textContent,/房主/);
assert.match(host.nodes.seat1.textContent,/書童猴三毛/);assert.match(guest.nodes.seat0.textContent,/考古研究員/);
guest.click('ready');await drain();assert.equal(host.nodes.ready.disabled,false);
host.click('ready');await drain();assert.equal(host.nodes.coins.textContent,'640');assert.equal(guest.nodes.coins.textContent,'0');assert.equal(host.nodes.arena.hidden,false);assert.equal(guest.nodes.arena.hidden,false);
assert.equal(skinArt(host.nodes.p0).dataset.skin,'ranger');assert.equal(skinArt(host.nodes.p1).dataset.skin,'classic');
assert.equal(skinArt(guest.nodes.p0).dataset.skin,'classic');assert.equal(skinArt(guest.nodes.p1).dataset.skin,'ranger');
assert.ok(findClass(host.nodes.p0,'pose-ready'));assert.ok(bubble(host.nodes.p0).textContent);
host.click('taunt');await drain();
assert.equal(bubble(host.nodes.p0).textContent,bubble(guest.nodes.p1).textContent);
assert.ok(findClass(host.nodes.p0,'taunting'));assert.ok(findClass(guest.nodes.p1,'taunting'));
assert.equal(host.nodes['taunt-layer'].dataset.tauntSeat,'0');assert.equal(guest.nodes['taunt-layer'].dataset.tauntSeat,'0');
guest.click('taunt');await drain();
assert.equal(bubble(guest.nodes.p0).textContent,bubble(host.nodes.p1).textContent);
let currentGuest=guest;
for(let i=0;i<8;i++){
 await time(100,host,currentGuest);
 const question=host.nodes['question-body'].textContent;
 assert.equal(question,currentGuest.nodes['question-body'].textContent);
 const correct=QUESTIONS.find(q=>q.prompt===question).answer;
 const correctIndex=host.nodes.options.children.findIndex(b=>b.children[1].textContent===correct);
 // Include two incorrect-answer variants in addition to the normal one-winner round:
 // players choose two different wrong options, then both choose the same wrong option.
 const hostCorrect=i!==1&&i!==2;
 const a=hostCorrect?correctIndex:(correctIndex+2)%4;
 const b=i===2?a:(correctIndex+1)%4;
 host.nodes.options.children[a].onclick();await drain();
 assert.ok(host.nodes.options.children.every(btn=>btn.disabled));
 assert.ok(findClass(host.nodes.options.children[a],'selected'));
 assert.equal(host.nodes.options.children[a].attributes['aria-pressed'],'true');
 assert.ok(!currentGuest.nodes.options.children.some(btn=>findClass(btn,'opponent-choice')));assert.ok(findClass(host.nodes.p0,'pose-locked'));
 if(i===0){
   // A fresh client using the same session resumes the same room and does not pay again.
   currentGuest=await client(guest.localStorage,guest.sessionStorage);await drain();
   assert.equal(currentGuest.nodes.coins.textContent,'0');assert.equal(skinArt(currentGuest.nodes.p0).dataset.skin,'classic');assert.equal(skinArt(currentGuest.nodes.p1).dataset.skin,'ranger');assert.equal(currentGuest.nodes['question-body'].textContent,question);
 }
 currentGuest.nodes.options.children[b].onclick();
 assert.ok(findClass(currentGuest.nodes.options.children[b],'selected'));
 assert.equal(currentGuest.nodes.options.children[b].attributes['aria-pressed'],'true');
 await drain();
 assert.ok(findClass(host.nodes['answer-feedback'],hostCorrect?'verdict-correct':'verdict-wrong'));
 assert.ok(findClass(host.nodes.options.children[correctIndex],'verdict-correct'));
 assert.ok(findClass(host.nodes.options.children[a],hostCorrect?'verdict-correct':'verdict-wrong'));
 assert.ok(findClass(host.nodes.options.children[b],'verdict-wrong'));
 assert.ok(findClass(host.nodes.options.children[a],'self-tag'));
 assert.ok(findClass(host.nodes.options.children[b],'rival-tag'));
 const streak=i===0?1:i<3?0:i-2;
 const expectedLevel=streak>=5?4:streak>=3?3:streak;
 assert.equal(host.nodes.p0.dataset.comboLevel,String(expectedLevel));
 assert.equal(currentGuest.nodes.p1.dataset.comboLevel,String(expectedLevel));
 assert.equal(Boolean(findClass(host.nodes.p0,'victory-aura')),hostCorrect);
 if(streak>=2)assert.ok(findClass(host.nodes.p0,'victory-flame'));
 assert.equal(host.nodes['timer-text'].textContent,'答案揭曉');
 assert.equal(currentGuest.nodes['timer-text'].textContent,'答案揭曉');
 assert.ok(findClass(currentGuest.nodes['answer-feedback'],'verdict-wrong'));
 assert.ok(findClass(currentGuest.nodes.options.children[correctIndex],'verdict-correct'));
 assert.ok(findClass(currentGuest.nodes.options.children[a],hostCorrect?'verdict-correct':'verdict-wrong'));
 assert.ok(findClass(currentGuest.nodes.options.children[b],'verdict-wrong'));
 assert.ok(findClass(currentGuest.nodes.options.children[a],'rival-tag'));
 assert.ok(findClass(currentGuest.nodes.options.children[b],'self-tag'));
 assert.equal(host.nodes.coins.textContent,'640');
 assert.equal(currentGuest.nodes.coins.textContent,'0');
 assert.ok(findClass(host.nodes.p0,hostCorrect?'pose-correct':'pose-wrong'));assert.ok(findClass(host.nodes.p0,hostCorrect?'answer-sparks':'answer-miss'));assert.ok(findClass(host.nodes.p1,'pose-wrong'));assert.ok(findClass(currentGuest.nodes.p0,'pose-wrong'));assert.ok(findClass(currentGuest.nodes.p1,hostCorrect?'pose-correct':'pose-wrong'));
 await time(3001,host,currentGuest);
}
assert.equal(host.nodes.result.hidden,false);assert.equal(currentGuest.nodes.result.hidden,false);
// The same authoritative winning seat must show correctly in BOTH players' flipped layout.
for(const [client,localSeat,outcome] of [[host,0,'win'],[currentGuest,1,'loss']]){
 const cards=findClass(client.nodes.result,'result-scores').children;
 assert.equal(cards[0].dataset.seat,String(localSeat));
 assert.equal(cards[0].dataset.outcome,outcome);
 assert.equal(cards[1].dataset.outcome,outcome==='win'?'loss':'win');
 assert.equal(findClass(cards[0],'result-player-role').textContent,'你');
 assert.equal(findClass(cards[1],'result-player-role').textContent,'好友對手');
 assert.equal(findClass(client.nodes.result,'result-banner').dataset.outcome,outcome);
}

assert.equal(host.nodes.coins.textContent,'680');assert.equal(currentGuest.nodes.coins.textContent,'0');
assert.equal(JSON.parse(host.localStorage.getItem('sanmao:knowledge:wallet:v1')).history.length,1);
assert.equal(JSON.parse(currentGuest.localStorage.getItem('sanmao:knowledge:wallet:v1')).history.length,1);
assert.equal(JSON.parse(host.localStorage.getItem('sanmao:knowledge:seen:v2')).length,8);
assert.equal(JSON.parse(currentGuest.localStorage.getItem('sanmao:knowledge:seen:v2')).length,8);
console.log('PASS: 模擬兩端開房、加入、入座、準備、同題、逐題雙向同步、客端重新整理重連、零幣免費開局、雙端造型、角色說話同步、鎖定／答對／答錯動作、完整八題、勝利獎勵及戰績');
// Both players can request a new game without returning to the room.
const rematchButton=c=>findNode(c.nodes.result,n=>n.id==='rematch-button');
const rematchStatus=c=>findNode(c.nodes.result,n=>n.id==='rematch-status');
function assertSeries(c,seat,played,wins,draws,points){
 const panel=findNode(c.nodes.result,n=>n.id==='series-panel');
 assert.ok(panel,'series panel missing');
 assert.match(findClass(panel,'series-totals').textContent,new RegExp('已完成 '+played+' 局.*平手 '+draws+' 局'));
 const players=findClass(panel,'series-players').children;
 for(let i=0;i<2;i++){
  const actualSeat=i===0?seat:1-seat;
  assert.equal(players[i].dataset.seat,String(actualSeat));
  assert.equal(findClass(players[i],'series-wins').textContent,wins[actualSeat]+' 勝');
  assert.equal(findClass(players[i],'series-points').textContent,'累積 '+Number(points[actualSeat]).toLocaleString('zh-TW')+' 分');
 }
 const leader=wins[0]===wins[1]?'draw':wins[seat]>wins[1-seat]?'local':'rival';
 assert.equal(findClass(panel,'series-lead').dataset.leader,leader);
}
const firstSeries=JSON.parse(host.sessionStorage.getItem('sanmao:knowledge:room:v10')).series;
assert.equal(firstSeries.played,1);assert.deepEqual(firstSeries.wins,[1,0]);
assertSeries(host,0,1,[1,0],0,firstSeries.points);
assertSeries(currentGuest,1,1,[1,0],0,firstSeries.points);

const previousIds=JSON.parse(host.localStorage.getItem('sanmao:knowledge:seen:v2'));
const originalRoom=host.nodes['room-code'].textContent;
const completedMatch=JSON.parse(host.sessionStorage.getItem('sanmao:knowledge:room:v10')).match.id;
assert.equal(rematchButton(host).textContent,'再來一局');
rematchButton(currentGuest).onclick();await drain();
assert.equal(rematchButton(currentGuest).disabled,true);
assert.match(rematchStatus(host).textContent,/對手已準備/);
assert.equal(host.nodes.result.hidden,false);
rematchButton(host).onclick();await drain();
assert.equal(host.nodes.arena.hidden,false);assert.equal(currentGuest.nodes.arena.hidden,false);
assert.equal(host.nodes['round-number'].textContent,'第 1 / 8 題');
assert.match(host.nodes['series-inline'].textContent,/累計 1 局.*你 1 勝/);
assert.match(currentGuest.nodes['series-inline'].textContent,/你 0 勝.*對手 1 勝/);
assert.equal(host.nodes['question-body'].textContent,currentGuest.nodes['question-body'].textContent);
const secondMatch=JSON.parse(host.sessionStorage.getItem('sanmao:knowledge:room:v10'));
assert.notEqual(secondMatch.match.id,completedMatch);assert.equal(secondMatch.roomCode,originalRoom);
assert.ok(secondMatch.match.deck.every(q=>!previousIds.includes(q.id)));
assert.equal(skinArt(host.nodes.p0).dataset.skin,'ranger');assert.equal(skinArt(currentGuest.nodes.p0).dataset.skin,'classic');
assert.equal(host.nodes.coins.textContent,'680');assert.equal(currentGuest.nodes.coins.textContent,'0');
for(let i=0;i<8;i++){
 const prompt=host.nodes['question-body'].textContent,correct=QUESTIONS.find(q=>q.prompt===prompt).answer;
 host.nodes.options.children.find(b=>b.children[1].textContent===correct).onclick();await drain();
 currentGuest.nodes.options.children.find(b=>b.children[1].textContent!==correct).onclick();await drain();
 await time(3001,host,currentGuest);
}
const secondSeries=JSON.parse(host.sessionStorage.getItem('sanmao:knowledge:room:v10')).series;
assertSeries(host,0,2,[2,0],0,secondSeries.points);
assertSeries(currentGuest,1,2,[2,0],0,secondSeries.points);
rematchButton(host).onclick();await drain();
assert.equal(rematchButton(host).disabled,true);assert.match(rematchStatus(currentGuest).textContent,/對手已準備/);
// Reconnecting clears the guest's consent and preserves the host's vote.
currentGuest=await client(currentGuest.localStorage,currentGuest.sessionStorage);await drain();
assert.match(rematchStatus(currentGuest).textContent,/對手已準備/);
rematchButton(currentGuest).onclick();await drain();
assert.equal(host.nodes.arena.hidden,false);assert.equal(currentGuest.nodes.arena.hidden,false);
assert.equal(JSON.parse(host.sessionStorage.getItem('sanmao:knowledge:room:v10')).roomCode,originalRoom);
assert.equal(JSON.parse(host.localStorage.getItem(walletKey)).history.length,2);
console.log('PASS: 好友雙方先後發出再戰邀請、同房重開、重連、保留造型、不重複抽題、獎勵只結算一次');
for(const outcome of ['guest-win','draw']){
 for(let i=0;i<8;i++){
  const prompt=host.nodes['question-body'].textContent,correct=QUESTIONS.find(q=>q.prompt===prompt).answer;
  host.nodes.options.children.find(b=>outcome==='draw'?b.children[1].textContent===correct:b.children[1].textContent!==correct).onclick();await drain();
  currentGuest.nodes.options.children.find(b=>b.children[1].textContent===correct).onclick();await drain();
  await time(3001,host,currentGuest);
 }
 const standings=JSON.parse(host.sessionStorage.getItem('sanmao:knowledge:room:v10')).series;
 const draw=outcome==='draw',played=draw?4:3,draws=draw?1:0;
 assertSeries(host,0,played,[2,1],draws,standings.points);
 assertSeries(currentGuest,1,played,[2,1],draws,standings.points);
 assert.equal(standings.played,played);
 if(!draw){rematchButton(host).onclick();await drain();rematchButton(currentGuest).onclick();await drain();}
}
currentGuest=await client(currentGuest.localStorage,currentGuest.sessionStorage);await drain();
const finalSeries=JSON.parse(host.sessionStorage.getItem('sanmao:knowledge:room:v10')).series;
assertSeries(currentGuest,1,4,[2,1],1,finalSeries.points);
assert.equal(JSON.parse(host.localStorage.getItem(walletKey)).history.length,4);
console.log('PASS: 同房連續四局，2 勝/1 勝/1 平手、雙方累積得分、正確領先方、重連不重複累計');

const soloStorage=makeStorage();soloStorage.setItem(walletKey,JSON.stringify({balance:0,wins:0,history:[],transactions:{}}));
const solo=await client(soloStorage);solo.click('bot');assert.equal(solo.nodes.coins.textContent,'0');
for(let i=0;i<8;i++){
 await time(100,solo);
 const prompt=solo.nodes['question-body'].textContent,correct=QUESTIONS.find(q=>q.prompt===prompt).answer;
 solo.nodes.options.children.find(b=>b.children[1].textContent===correct).onclick();
 await time(7000,solo);await time(3001,solo);
}
assert.equal(solo.nodes.result.hidden,false);assert.equal(JSON.parse(solo.localStorage.getItem(walletKey)).history.length,1);assert.equal(solo.nodes.coins.textContent,'40');
const refreshedSolo=await client(solo.localStorage,solo.sessionStorage);
const soloSeries=JSON.parse(solo.sessionStorage.getItem('sanmao:knowledge:room:v10')).series;
assertSeries(refreshedSolo,0,1,[1,0],0,soloSeries.points);
assert.equal(refreshedSolo.nodes.coins.textContent,'40');assert.equal(JSON.parse(refreshedSolo.localStorage.getItem(walletKey)).history.length,1);
console.log('PASS: 零幣挑戰關主、完整八題、計時、戰績、重新整理不重複領獎');

// A second round with the same browser history must contain no first-round IDs.
const firstIds=JSON.parse(solo.localStorage.getItem('sanmao:knowledge:seen:v2'));
solo.nodes.result.children.find(x=>x.className==='result-actions').children[0].onclick();
const secondIds=JSON.parse(solo.localStorage.getItem('sanmao:knowledge:seen:v2'));
assert.equal(firstIds.length,8);
assert.equal(secondIds.length,16);
assert.ok(firstIds.every((id,i)=>id===secondIds[i]));
assert.ok(!solo.nodes['question-body'].textContent.includes('題目預告'));
assert.match(solo.nodes['series-inline'].textContent,/累計 1 局/);
console.log('PASS: 同裝置再挑戰，不重複抽題，直接顯示題目');

await time(7001,solo);
assert.ok(findClass(solo.nodes.p0,'pose-timeout'));
assert.ok(findClass(solo.nodes.p0,'answer-miss'));
assert.ok(findClass(solo.nodes['answer-feedback'],'verdict-timeout'));
solo.click('quit');assert.equal(solo.nodes.coins.textContent,'40');
console.log('PASS: 超時角色動作與提前離場不扣香蕉幣');


const defeatStorage=makeStorage();
defeatStorage.setItem(walletKey,JSON.stringify({balance:800,wins:0,history:[],transactions:{}}));
const defeat=await client(defeatStorage);defeat.click('bot');
for(let i=0;i<8;i++){
 await time(100,defeat);
 const prompt=defeat.nodes['question-body'].textContent,correct=QUESTIONS.find(q=>q.prompt===prompt).answer;
 if(i%2===0){
  defeat.nodes.options.children.find(b=>b.children[1].textContent!==correct).onclick();
  await time(7000,defeat);
  assert.ok(findClass(defeat.nodes['answer-feedback'],'verdict-wrong'));
 }else{
  await time(7001,defeat);
  assert.ok(findClass(defeat.nodes['answer-feedback'],'verdict-timeout'));
 }
 assert.equal(defeat.nodes.coins.textContent,'800');
 await time(3001,defeat);
}
assert.equal(defeat.nodes.result.hidden,false);
const defeatWallet=JSON.parse(defeatStorage.getItem(walletKey));assert.equal(defeatWallet.balance,800);
assert.equal(defeatWallet.history[0].fee,0);assert.equal(defeatWallet.history[0].reward,0);
const reloadedDefeat=await client(defeatStorage,defeat.sessionStorage);assert.equal(reloadedDefeat.nodes.coins.textContent,'800');
console.log('PASS: 800 香蕉幣起始，四題答錯＋四題超時、完整落敗／平手、重新整理均不扣款');
