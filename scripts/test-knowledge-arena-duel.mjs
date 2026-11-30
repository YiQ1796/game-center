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
 constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.className='';this._text='';this.hidden=false;this.disabled=false;this.value='';this.dataset={};this.style={};this.attributes={};this.classList={add:(...cs)=>{this.className=[...new Set([...this.className.split(' '),...cs])].filter(Boolean).join(' ')},toggle:(c,on)=>{const all=new Set(this.className.split(' '));on?all.add(c):all.delete(c);this.className=[...all].filter(Boolean).join(' ')}};}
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
 const document={getElementById:id=>nodes[id]||null,createElement:tag=>new FakeNode(tag),addEventListener:()=>{},hidden:false};
 const timers=[];
 const FakeDate=class extends Date {static now(){return clock}};
 const context=vm.createContext({console,crypto:webcrypto,Date:FakeDate,Math,document,URL,URLSearchParams,navigator:{clipboard:{writeText:async()=>{}}},localStorage,sessionStorage,
   location:{href:'https://example.invalid/knowledge-arena/',search:''},confirm:()=>true,MockPeerRoom:FakePeerRoom,setInterval:fn=>{timers.push(fn)},clearInterval:()=>{}});
 context.window=context;context.scrollTo=()=>{};context.addEventListener=()=>{};
 const cache=new Map();
 async function mod(file){
  if(cache.has(file))return cache.get(file);
  const source=file.endsWith('peer-room.mjs')?'export const PeerRoom=MockPeerRoom;':fs.readFileSync(file,'utf8');
  const module=new vm.SourceTextModule(source,{context,identifier:file});cache.set(file,module);
  await module.link((specifier,ref)=>mod(path.resolve(path.dirname(ref.identifier),specifier.split('?')[0])));
  return module;
 }
 const app=await mod(path.resolve('knowledge-arena/app.mjs'));await app.evaluate();
 return {nodes,localStorage,sessionStorage,tick:()=>timers.forEach(fn=>fn()),click:id=>nodes[id].onclick?.()};
}
async function drain(){for(let i=0;i<20;i++){while(deferred.length)deferred.shift()();await Promise.resolve();}}
async function time(ms,...clients){clock+=ms;for(const c of clients)c.tick();await drain();}
const host=await client(),guest=await client();
assert.match(host.nodes['bank-count'].textContent,/1,317/);
host.nodes.nickname.value='房主';guest.nodes.nickname.value='挑戰者';
await host.click('host');await drain();const code=host.nodes['room-code'].textContent;assert.match(code,/^\d{6}$/);
guest.nodes['room-input'].value=code;await guest.click('join');await drain();
assert.match(host.nodes.seat1.textContent,/挑戰者/);assert.match(guest.nodes.seat0.textContent,/房主/);
guest.click('ready');await drain();assert.equal(host.nodes.ready.disabled,false);
host.click('ready');await drain();assert.equal(host.nodes.coins.textContent,'960');assert.equal(guest.nodes.coins.textContent,'960');assert.equal(host.nodes.arena.hidden,false);assert.equal(guest.nodes.arena.hidden,false);
let currentGuest=guest;
for(let i=0;i<8;i++){
 await time(100,host,currentGuest);
 const question=host.nodes['question-body'].textContent;
 assert.equal(question,currentGuest.nodes['question-body'].textContent);
 const correct=QUESTIONS.find(q=>q.prompt===question).answer;
 const a=host.nodes.options.children.findIndex(b=>b.children[1].textContent===correct);
 const b=(a+1)%4;
 host.nodes.options.children[a].onclick();await drain();
 assert.ok(host.nodes.options.children.every(btn=>btn.disabled));
 if(i===0){
   // A fresh client using the same session resumes the same room and does not pay again.
   currentGuest=await client(guest.localStorage,guest.sessionStorage);await drain();
   assert.equal(currentGuest.nodes.coins.textContent,'960');assert.equal(currentGuest.nodes['question-body'].textContent,question);
 }
 currentGuest.nodes.options.children[b].onclick();await drain();
 assert.match(host.nodes['answer-feedback'].textContent,/答對了/);
 assert.equal(host.nodes['timer-text'].textContent,'✓ 正解揭曉');
 assert.equal(currentGuest.nodes['timer-text'].textContent,'✓ 正解揭曉');
 assert.match(currentGuest.nodes['answer-feedback'].textContent,/答錯了/);
 await time(3001,host,currentGuest);
}
assert.equal(host.nodes.result.hidden,false);assert.equal(currentGuest.nodes.result.hidden,false);
assert.equal(host.nodes.coins.textContent,'1,040');assert.equal(currentGuest.nodes.coins.textContent,'960');
assert.equal(JSON.parse(host.localStorage.getItem('sanmao:knowledge:wallet:v1')).history.length,1);
assert.equal(JSON.parse(currentGuest.localStorage.getItem('sanmao:knowledge:wallet:v1')).history.length,1);
assert.equal(JSON.parse(host.localStorage.getItem('sanmao:knowledge:seen:v2')).length,8);
assert.equal(JSON.parse(currentGuest.localStorage.getItem('sanmao:knowledge:seen:v2')).length,8);
console.log('PASS: 模擬兩端開房、加入、入座、準備、同題、逐題雙向同步、客端重新整理重連、一次扣款、完整八題、結算與戰績');
const solo=await client();solo.click('bot');
for(let i=0;i<8;i++){
 await time(100,solo);
 const prompt=solo.nodes['question-body'].textContent,correct=QUESTIONS.find(q=>q.prompt===prompt).answer;
 solo.nodes.options.children.find(b=>b.children[1].textContent===correct).onclick();
 await time(8000,solo);await time(3001,solo);
}
assert.equal(solo.nodes.result.hidden,false);assert.equal(JSON.parse(solo.localStorage.getItem('sanmao:knowledge:wallet:v1')).history.length,1);
console.log('PASS: 關主完整八題、計時與戰績');

// A second round with the same browser history must contain no first-round IDs.
const firstIds=JSON.parse(solo.localStorage.getItem('sanmao:knowledge:seen:v2'));
solo.nodes.result.children.find(x=>x.className==='result-actions').children[0].onclick();
const secondIds=JSON.parse(solo.localStorage.getItem('sanmao:knowledge:seen:v2'));
assert.equal(firstIds.length,8);
assert.equal(secondIds.length,16);
assert.ok(firstIds.every((id,i)=>id===secondIds[i]));
assert.ok(!solo.nodes['question-body'].textContent.includes('題目預告'));
console.log('PASS: 同裝置再挑戰，不重複抽題，直接顯示題目');
