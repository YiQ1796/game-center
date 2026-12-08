import {BUILD,DEFAULT_RULES,newState,startRound,applyAction,chooseBotAction,viewFor} from './engine.mjs?v=101';
const NS='sanmao-banana-r1-';
const RELAY_NS='sanmao-banana-relay-r1';
// Reuse the game centre's existing encrypted public-test relay implementation.
const relayModule=()=>import('../knowledge-arena/relay-transport.mjs');
const STORE='sanmao-banana-session-r1';
const BOT_NAMES=['香蕉阿呆','暴走小胖','神偷尾巴','瞌睡猴','蕉界軍師','果園霸王','超級毛球','微笑蕉蕉','樹洞大師'];
const uid=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const save=v=>{try{sessionStorage.setItem(STORE,JSON.stringify(v));}catch{}};
const read=()=>{try{return JSON.parse(sessionStorage.getItem(STORE)||'null');}catch{return null;}};
const clear=()=>{try{sessionStorage.removeItem(STORE);}catch{}};
const rulesFor=r=>({seats:Math.max(2,Math.min(10,Number(r.seats)||4)),stack:['off','same','mixed'].includes(r.stack)?r.stack:'same',swap:!!r.swap,pass:!!r.pass,seconds:[0,15,30,45].includes(Number(r.seconds))?Number(r.seconds):30,challenge:!!r.challenge,lastAction:!!r.lastAction});
const bot=(i)=>({id:'bot-'+i,name:BOT_NAMES[i%9],bot:true,online:true,wins:0,score:0});
const person=(id,name)=>({id,name:String(name||'新手猴').trim().slice(0,14)||'新手猴',bot:false,online:true,wins:0,score:0});
export class Room {
  constructor({onView,onStatus,onError}){
    this.onView=onView;this.onStatus=onStatus;this.onError=onError;this.mode=null;this.state=null;this.peer=null;this.conn=null;this.links=new Map();this.tokens={};this.lastReact={};this.botTimer=null;this.clockTimer=setInterval(()=>this.tick(),250);this.view=null;this.connected=false;this.generation=0;this.relayHost=null;this.relayReady=false;this.peerReady=false;this.joinTimer=null;
  }
  config(name,rules,mode,code=null){
    this.reset(false);this.mode=mode;this.name=person('',name).name;this.id=uid();this.token=uid();this.code=code;this.rules=rulesFor(rules);
  }
  solo(name,rules){
    this.config(name,rules,'solo');this.connected=true;this.state=newState([person(this.id,this.name),...Array.from({length:this.rules.seats-1},(_,i)=>bot(i))],this.rules);
    startRound(this.state);this.publish();this.onStatus('單人 AI 對戰');
  }
  host(name,rules){
    const code=String(100000+Math.floor(Math.random()*900000));this.config(name,rules,'host',code);
    this.state=newState([person(this.id,this.name),...Array.from({length:this.rules.seats-1},(_,i)=>bot(i))],this.rules);this.tokens[this.id]=this.token;this.openHost();
  }
  openHost(){
    const generation=++this.generation;
    this.onStatus('正在建立好友房…');this.publish();
    if(typeof document!=='undefined'){
      relayModule().then(({createRelayHost})=>createRelayHost(this.code,c=>{
        if(this.mode==='host'&&this.generation===generation)this.accept(c);else c.close();
      },()=>{},RELAY_NS)).then(relay=>{
        if(this.generation!==generation||this.mode!=='host'){relay.close();return;}
        this.relayHost=relay;this.relayReady=true;this.connected=true;this.onStatus('房間 '+this.code+' 已建立（直連／加密 WSS 備援）');this.publish();
      }).catch(()=>{if(this.generation===generation&&!this.peerReady)this.onStatus('加密中繼未連接，等待 WebRTC 直連…');});
    }
    if(!window.Peer){this.onStatus('WebRTC 元件未載入，等待加密 WSS 中繼…');return;}

    let peer;try{peer=new Peer(NS+this.code,{debug:0});}catch(e){this.onError('無法啟動連線：'+e.message);return;}
    this.peer=peer;
    peer.on('open',()=>{if(this.peer!==peer)return;this.peerReady=true;this.connected=true;this.onStatus('房間 '+this.code+' 已建立，可邀請好友');this.publish();});
    peer.on('connection',c=>{if(this.peer===peer&&this.state)this.accept(c);else c.close();});
    peer.on('disconnected',()=>{if(this.peer!==peer)return;this.peerReady=false;this.connected=this.relayReady;this.onStatus(this.relayReady?'WebRTC 中斷，加密 WSS 中繼仍可用':'房主與配對服務暫時中斷，正在重連…');try{peer.reconnect();}catch{}});
    peer.on('error',e=>{if(this.peer!==peer||this.relayReady)return;this.onError('連線服務：'+(e.type==='unavailable-id'?'房號已使用或舊連線尚未釋放，請稍候再重連':e.type||e.message));});
  }
  join(name,code){
    if(!/^\d{6}$/.test(code))return this.onError('請輸入 6 位數房號');
    this.config(name,DEFAULT_RULES,'guest',code);this.persist();this.openGuest();
  }
  openGuest(){
    const generation=++this.generation;
    this.onStatus('正在加入房間 '+this.code+'…');
    if(typeof document==='undefined'){this.openGuestPeer(generation);return;}
    this.onStatus('優先嘗試加密 WSS 中繼…');
    relayModule().then(({connectRelayGuest})=>connectRelayGuest(this.code,{
      onMessage:m=>{if(this.generation===generation)this.handleGuestMessage(m);}
    },RELAY_NS)).then(c=>{
      if(this.generation!==generation||this.mode!=='guest'){c.close();return;}
      this.conn=c;c.on('close',()=>this.guestLost(c));this.hello(c);
    }).catch(()=>{
      if(this.generation===generation&&this.mode==='guest'){
        this.onStatus('加密中繼不可用，改試 WebRTC 直連…');this.openGuestPeer(generation);
      }
    });
  }
  hello(c){
    if(this.conn!==c)return;
    this.onStatus('已接通，正在確認好友座位…');clearTimeout(this.joinTimer);
    this.joinTimer=setTimeout(()=>{
      if(this.conn!==c||this.connected)return;
      this.onStatus('房主確認座位逾時，請重新連線。');this.onError('加入逾時，請確認房主仍在線上。');try{c.close();}catch{}
    },12000);
    try{c.send({type:'hello',build:BUILD,name:this.name,id:this.id,token:this.token});}catch{this.guestLost(c);}
  }
  guestLost(c){
    if(this.conn!==c)return;clearTimeout(this.joinTimer);this.connected=false;this.onStatus('連線中斷，請按重新連線');this.onView(this.view);
  }
  handleGuestMessage(m){
    if(!m||typeof m!=='object')return;
    if(m.type==='welcome'&&m.id===this.id){clearTimeout(this.joinTimer);this.connected=true;this.onStatus('已加入好友房 '+this.code);this.persist();}
    if(m.type==='view'&&m.state?.build===BUILD){if(this.view&&m.state.revision<this.view.revision)return;this.view=m.state;this.onView(this.view);}
    if(m.type==='error')this.onError(String(m.message).slice(0,160));
    if(m.type==='closed'){this.connected=false;this.onStatus('房主已結束房間');this.onError('房主已結束房間，請回大廳。');}
  }
  openGuestPeer(generation){
    if(!window.Peer){this.onError('兩種連線方式皆未能啟動，請重新連線。');this.onStatus('好友連線不可用');return;}
    let peer;try{peer=new Peer(undefined,{debug:0});}catch(e){return this.onError(e.message);}
    this.peer=peer;
    clearTimeout(this.joinTimer);
    this.joinTimer=setTimeout(()=>{
      if(this.generation!==generation||this.connected)return;
      this.onStatus('WebRTC 連線逾時，請重連');this.onError('連線逾時；可能是網路阻擋直連或房主離線。');
      try{peer.destroy();}catch{}
    },14000);
    peer.on('open',()=>{if(this.peer!==peer||this.generation!==generation)return;const c=peer.connect(NS+this.code,{reliable:true,serialization:'json',metadata:{build:BUILD}});this.conn=c;
      c.on('open',()=>this.hello(c));c.on('data',m=>{if(this.conn===c)this.handleGuestMessage(m);});
      c.on('close',()=>this.guestLost(c));c.on('error',()=>this.guestLost(c));
    });
    peer.on('error',e=>{if(this.peer!==peer)return;clearTimeout(this.joinTimer);this.connected=false;this.onStatus('連線失敗；確認房主仍在線上，再重連。');this.onError('連線服務：'+(e.type||e.message));});
    peer.on('disconnected',()=>{if(this.peer!==peer)return;try{peer.reconnect();}catch{}});
  }
  accept(c){
    let identity=null;let helloTimer=setTimeout(()=>{if(!identity)c.close();},12000);
    c.on('data',m=>{
      if(!this.state||this.mode!=='host'||!m||typeof m!=='object')return;
      if(m.type==='hello'&&!identity){
        if(m.build!==BUILD||typeof m.id!=='string'||typeof m.token!=='string'||!(/^[a-f0-9-]{32,36}$/i.test(m.id))||!(/^[a-f0-9-]{32,36}$/i.test(m.token))||m.id===this.id){c.send({type:'error',message:'版本或身分不正確'});setTimeout(()=>c.close(),500);return;}
        let seat=this.state.players.find(p=>p.id===m.id);
        if(seat&&this.tokens[m.id]!==m.token){c.send({type:'error',message:'座位驗證失敗'});setTimeout(()=>c.close(),500);return;}
        if(!seat){
          const empty=this.state.players.findIndex(p=>p.bot);
          if(this.state.phase!=='lobby'||empty===-1){c.send({type:'error',message:'房間已開局或滿座，請房主另開新房。'});setTimeout(()=>c.close(),500);return;}
          seat=person(m.id,m.name);this.state.players[empty]=seat;this.tokens[m.id]=m.token;
        }
        identity=seat.id;clearTimeout(helloTimer);
        const old=this.links.get(identity);this.links.set(identity,c);if(old&&old!==c)old.close();
        seat.online=true;seat.bot=false;delete seat.offlineAt;
        c.send({type:'welcome',id:identity});this.state.revision++;this.publish();
      }else if(identity&&this.links.get(identity)===c&&m.type==='action'){
        if(m.revision!==this.state.revision&&!['react','shout','catch'].includes(m.action?.type)){c.send({type:'error',message:'牌桌已更新，請重新操作'});this.sendView(c,identity);return;}
        const error=this.dispatch(identity,m.action);
        if(error)c.send({type:'error',message:error});
      }
    });
    const lost=()=>{clearTimeout(helloTimer);if(!identity||this.links.get(identity)!==c)return;this.links.delete(identity);const p=this.state?.players.find(x=>x.id===identity);if(p){p.online=false;p.offlineAt=Date.now();this.state.revision++;this.publish();}};
    c.on('close',lost);c.on('error',lost);
  }
  sendView(c,id){if(c.open)try{c.send({type:'view',state:viewFor(this.state,id)});}catch{}}
  publish(){
    if(!this.state)return;
    this.view=viewFor(this.state,this.id);this.onView(this.view);
    for(const [id,c] of this.links)this.sendView(c,id);
    this.persist();this.scheduleBot();
  }
  dispatch(id,action){
    if(action?.type==='react'){
      if(Date.now()-(this.lastReact[id]||0)<1400)return '表情冷卻中，稍等一下';
      this.lastReact[id]=Date.now();
    }
    const error=applyAction(this.state,id,action);
    if(!error)this.publish();return error;
  }
  act(action){
    if(this.mode==='guest'){if(!this.connected||!this.conn?.open)return this.onError('尚未連線，請先重連');try{this.conn.send({type:'action',action,revision:this.view?.revision});}catch{this.guestLost(this.conn);this.onError('連線已中斷，請重連');}}
    else if(this.state){const error=this.dispatch(this.id,action);if(error)this.onError(error);}
  }
  start(){
    if(!this.state||!['host','solo'].includes(this.mode))return;
    if(this.mode==='host'&&!this.connected)return this.onError('請等待房主連線完成');
    for(const p of this.state.players)if(!p.online&&!p.bot){p.offlineAt=Date.now()-15000;}
    const result=startRound(this.state);if(result)this.publish();
  }
  scheduleBot(){
    if(this.botTimer){clearTimeout(this.botTimer);this.botTimer=null;}
    const s=this.state;if(!s||s.phase!=='play')return;
    const p=s.players[s.turn];if(!p.bot&&!(p.offlineAt&&Date.now()-p.offlineAt>=10000))return;
    this.botTimer=setTimeout(()=>{this.botTimer=null;if(this.state!==s||s.phase!=='play'||s.players[s.turn].id!==p.id)return;
      const action=chooseBotAction(s,p.id);let err=this.dispatch(p.id,action);
      if(err){err=this.dispatch(p.id,{type:s.drawnId?'pass':'draw'});if(err)this.onError('AI 回合異常：'+err);}
    },650+Math.random()*650);
  }
  tick(){
    const s=this.state;if(!s||s.phase!=='play')return;
    const p=s.players[s.turn];
    if((p.bot||p.offlineAt&&Date.now()-p.offlineAt>=10000)&&!this.botTimer)this.scheduleBot();
    if(s.deadline&&Date.now()>=s.deadline){const action=s.pending?{type:'accept'}:s.drawnId?{type:'pass'}:{type:'draw'};this.dispatch(p.id,action);if(action.type==='draw'&&s.phase==='play'&&s.players[s.turn].id===p.id&&s.drawnId)this.dispatch(p.id,{type:'pass'});}
  }
  persist(){if(!this.mode)return;save({build:BUILD,mode:this.mode,id:this.id,token:this.token,name:this.name,code:this.code,rules:this.rules,state:this.state,tokens:this.tokens});}
  resume(){
    const r=read();if(!r||r.build!==BUILD||!['solo','host','guest'].includes(r.mode))return false;
    Object.assign(this,r);this.connected=r.mode==='solo';
    if(r.state){for(const p of r.state.players)if(!p.bot&&p.id!==r.id){p.online=false;p.offlineAt=Date.now();}if(this.state.phase==='play'&&this.state.rules.seconds)this.state.deadline=Date.now()+this.state.rules.seconds*1000;this.publish();}
    if(r.mode==='host')this.openHost();else if(r.mode==='guest')this.openGuest();else this.onStatus('已恢復單人對局');
    return true;
  }
  reconnect(){
    if(!['host','guest'].includes(this.mode))return;
    this.generation++;clearTimeout(this.joinTimer);const old=this.peer,oldConn=this.conn;this.peer=null;this.conn=null;try{oldConn?.close();}catch{}try{this.relayHost?.close();}catch{}this.relayHost=null;this.relayReady=this.peerReady=false;for(const c of this.links.values())try{c.close();}catch{}this.links.clear();try{old?.destroy();}catch{}
    this.connected=false;
    if(this.mode==='host'){for(const p of this.state.players)if(!p.bot&&p.id!==this.id){p.online=false;p.offlineAt=Date.now();}this.openHost();}
    else this.openGuest();
  }
  reset(erase=true){
    this.generation++;clearTimeout(this.joinTimer);this.joinTimer=null;
    if(this.botTimer){clearTimeout(this.botTimer);this.botTimer=null;}
    for(const c of this.links.values())try{if(c.open)c.send({type:'closed'});c.close();}catch{}
    this.links.clear();const peer=this.peer,conn=this.conn;this.peer=null;this.conn=null;try{conn?.close();}catch{}try{this.relayHost?.close();}catch{}this.relayHost=null;this.relayReady=this.peerReady=false;try{peer?.destroy();}catch{}
    this.state=null;this.view=null;this.connected=false;this.mode=null;this.tokens={};this.lastReact={};if(erase)clear();
  }
}
