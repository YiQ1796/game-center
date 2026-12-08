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
const host=make(),guest=make();
try{
  host.room.host('主持猴',{seats:4,seconds:0,stack:'same',challenge:true,lastAction:true});await delay();
  guest.room.join('好友猴',host.room.code);await delay();
  assert.equal(guest.room.connected,true);assert.equal(host.view.players.filter(p=>!p.bot).length,2);
  assert.equal(host.view.players.filter(p=>p.bot).length,2);host.room.start();await delay();
  assert.equal(host.view.hand.length,7);assert.equal(guest.view.hand.length,7);assert.notDeepEqual(host.view.hand,guest.view.hand);
  assert.equal('hands' in guest.view,false);
  guest.room.act({type:'react',index:0});await delay();assert.match(host.view.reaction.text,/接得住/);
  const rid=guest.room.id;
  guest.room.conn.close();await delay();assert.equal(host.view.players.find(p=>p.id===rid).online,false);
  guest.room.reconnect();await delay();assert.equal(guest.room.id,rid);assert.equal(guest.room.connected,true);assert.equal(host.view.players.find(p=>p.id===rid).online,true);assert.equal(guest.view.hand.length,7);
  // 重放不合法操作不可改變手牌。
  const revision=host.view.revision;guest.room.act({type:'play',card:host.view.hand[0].id});await delay();assert.equal(host.view.revision,revision);assert.ok(guest.errors.length);
  console.log('PASS host/guest join, AI seats, private snapshots, reaction, reconnect, invalid-action rejection (mock transport)');
}finally{host.room.reset();guest.room.reset();clearInterval(host.room.clockTimer);clearInterval(guest.room.clockTimer);}
