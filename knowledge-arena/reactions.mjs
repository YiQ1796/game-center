import {propUrl} from './reaction-art.mjs?v=050';

const duelKinds=['banana-toss','pan-drop','paper-flight','book-bonk','peel-slip'];
const lines={
  'banana-toss':['接住！補充腦力！','哎呀！香蕉飛過來了！'],
  'pan-drop':['小心頭頂！鍋子來囉！','咚！我的猴腦袋！'],
  'paper-flight':['知識紙飛機，發射！','這封挑戰書我收到了！'],
  'book-bonk':['知識大補帖來啦！','這本書也太有份量了！'],
  'peel-slip':['小心香蕉皮！','哇！站不穩啦！'],
  'high-five':['默契十足，擊掌！','默契十足，擊掌！'],
  'double-trophy':['兩位學霸，乾杯！','兩位學霸，乾杯！'],
  'double-pan':['糟糕！鍋子找上我了！','糟糕！鍋子找上我了！'],
  'double-book':['一起回去讀書吧！','一起回去讀書吧！'],
  'double-clock':['時間不等猴呀！','時間不等猴呀！'],
  'missed-clock':['時間不等猴呀！','時間不等猴呀！']
};
const labels={'banana-toss':'香蕉慰勞（道具）','pan-drop':'天降平底鍋','paper-flight':'知識紙飛機','book-bonk':'知識大補帖','peel-slip':'香蕉皮滑倒','high-five':'默契擊掌','double-trophy':'雙猴喝采','double-pan':'雙重鍋擊','double-book':'一起補習','double-clock':'時間警報','missed-clock':'時間警報'};
const hash=id=>Array.from(String(id)).reduce((n,ch)=>(Math.imul(n,31)+ch.charCodeAt(0))>>>0,0);
export function reactionPlan(v){
  if(v?.phase!=='reveal')return null;
  const [a,b]=v.selected.map(choice=>choice===v.correct);
  const rotation=hash(v.id)+v.index;
  if(a&&b)return {kind:rotation%2?'high-five':'double-trophy',source:0,target:1};
  if(a!==b)return {kind:duelKinds[rotation%duelKinds.length],source:a?0:1,target:a?1:0};
  if(v.selected.every(choice=>choice===null))return {kind:'double-clock',source:0,target:1};
  if(v.selected.some(choice=>choice===null))return {kind:'missed-clock',source:v.selected[0]===null?1:0,target:v.selected[0]===null?0:1};
  return {kind:rotation%2?'double-pan':'double-book',source:0,target:1};
}
export function reactionSpeech(v,seat){
  const plan=reactionPlan(v);
  if(!plan)return null;
  if(plan.kind==='missed-clock'&&seat===plan.source)return '下題再戰！';
  return lines[plan.kind][seat===plan.source?0:1];
}

// All positions are relative to the scoreboard, never to the document or seat order.
// Animations are visual only; no mutation of the game clock, scores or transport.
export class ReactionDirector {
  constructor(layer,cards){
    this.layer=layer;this.cards=cards;this.key='';this.timers=[];this.animations=[];
  }
  clear(){
    this.timers.forEach(timer=>clearTimeout(timer));this.timers=[];
    this.animations.forEach(animation=>animation.cancel());this.animations=[];
    this.layer.replaceChildren();delete this.layer.dataset.reaction;delete this.layer.dataset.sourceSeat;delete this.layer.dataset.targetSeat;
  }
  reset(){this.clear();this.key='';}
  show(v,localSeat){
    const plan=reactionPlan(v);
    if(!plan){if(this.key)this.reset();return;}
    const key=v.id+':'+v.index;
    if(this.key===key)return;
    this.clear();this.key=key;
    this.layer.dataset.reaction=plan.kind;this.layer.dataset.sourceSeat=String(plan.source);this.layer.dataset.targetSeat=String(plan.target);
    // Non-browser tests still verify seat mapping and deterministic plan.
    if(typeof this.layer.getBoundingClientRect!=='function')return;
    this.localSeat=localSeat;
    const bounds=this.layer.getBoundingClientRect();if(!bounds.width||!bounds.height)return;
    this.size=bounds.width<500?36:64;
    this.reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.play(plan);
  }
  later(ms,fn){if(this.reduced){fn();return;}this.timers.push(setTimeout(fn,ms));}
  actor(seat){return this.cards[seat===this.localSeat?0:1].querySelector('.battle-costume');}
  point(seat,level='head'){
    const bounds=this.layer.getBoundingClientRect(),art=this.actor(seat).getBoundingClientRect();
    return {x:art.left+art.width/2-bounds.left,y:art.top+art.height*({top:0,head:.23,hand:.53,foot:.87}[level])-bounds.top};
  }
  effect(node,frames,ms,easing='linear'){
    if(this.reduced||typeof node.animate!=='function'){Object.assign(node.style,frames.at(-1));return;}
    this.animations.push(node.animate(frames,{duration:ms,easing,fill:'both'}));
  }
  prop(name,points,ms,size=this.size){
    const img=document.createElement('img');img.className='reaction-prop';img.alt='';img.dataset.prop=name;img.src=propUrl(name);img.draggable=false;
    img.style.width=img.style.height=size+'px';
    this.layer.append(img);
    const frames=points.map(({x,y,angle=0,scale=1,opacity=1,offset})=>({transform:`translate3d(${x-size/2}px,${y-size/2}px,0) rotate(${angle}deg) scale(${scale})`,opacity,...(offset===undefined?{}:{offset})}));
    this.effect(img,frames,ms);return img;
  }
  gesture(seat,dir){
    const art=this.actor(seat);
    if(!art||this.reduced)return;
    this.effect(art,[{translate:'0 0',rotate:'0deg'},{translate:`${-dir*9}px -4px`,rotate:`${-dir*9}deg`},{translate:`${dir*20}px -16px`,rotate:`${dir*13}deg`},{translate:'0 0',rotate:'0deg'}],480,'ease-in-out');
  }
  impact(seat,level='head',slip=false){
    const point=this.point(seat,level),art=this.actor(seat);
    this.prop('burst',[{...point,scale:.35},{...point,scale:1.1,offset:.25},{...point,scale:1.45,opacity:0}],540,this.size*1.15);
    // Short ink-colored impact lines stay around the struck actor; they are
    // not flying stars/coins and never cross to another player's wallet.
    for(let i=0;i<4;i++){
      const angle=i*Math.PI/2+.4,dx=Math.cos(angle),dy=Math.sin(angle);
      const line=document.createElement('span');line.className='reaction-impact-line';
      this.layer.append(line);
      this.effect(line,[
        {transform:`translate(${point.x+dx*10}px,${point.y+dy*10}px) rotate(${angle}rad) scaleX(.3)`,opacity:1},
        {transform:`translate(${point.x+dx*this.size*.58}px,${point.y+dy*this.size*.58}px) rotate(${angle}rad) scaleX(1.05)`,opacity:0}
      ],530,'ease-out');
    }
    if(!art||this.reduced)return;
    this.effect(art,slip?[
      {translate:'0 0',rotate:'0deg'},{translate:'-19px -10px',rotate:'-22deg'},{translate:'15px 5px',rotate:'19deg'},{translate:'-6px 2px',rotate:'-9deg'},{translate:'0 0',rotate:'0deg'}
    ]:[
      {translate:'0 0',rotate:'0deg'},{translate:'0 14px',rotate:'-12deg',scale:.87},{translate:'-10px -6px',rotate:'11deg',scale:1.04},{translate:'8px 3px',rotate:'-8deg',scale:1},{translate:'0 0',rotate:'0deg',scale:1}
    ],720,'ease-out');
  }
  fly(name,from,to,dir,{slip=false,zigzag=false}={}){
    const start=this.point(from,'hand'),end=this.point(to,slip?'foot':'head'),arc=Math.min(86,Math.abs(end.x-start.x)*.23);
    this.gesture(from,dir);
    const center={x:(start.x+end.x)/2,y:Math.max(this.point(from,'top').y,this.point(to,'top').y,Math.min(start.y,end.y)-arc),angle:dir*145,offset:.52};
    const points=[{...start,scale:.65,angle:0},{...start,x:start.x+dir*16,y:start.y-15,scale:1,angle:dir*35,offset:.18},center];
    if(zigzag){center.angle=dir*22;points.push({x:start.x+(end.x-start.x)*.76,y:center.y+31,angle:dir*45,offset:.75});}
    points.push({...end,angle:slip?dir*330:dir*265,offset:.84},{x:end.x+dir*12,y:end.y+(slip?0:25),angle:dir*390,scale:.72,opacity:0});
    this.prop(name,points,1150);this.later(960,()=>this.impact(to,slip?'foot':'head',slip));
  }
  drop(name,seat){
    const end=this.point(seat),start={x:end.x,y:Math.max(this.size*.25,end.y-this.size*1.6)};
    this.prop(name,[{...start,angle:-25,scale:.9},{...start,angle:10,offset:.18},{...end,angle:-12,offset:.61},{x:end.x+this.size*.35,y:end.y-this.size*.52,angle:55,offset:.79},{x:end.x+this.size*.65,y:end.y+this.size*.4,angle:95,opacity:0}],1220);
    this.later(745,()=>this.impact(seat));
  }
  cheer(name){
    const a=this.point(0,'hand'),b=this.point(1,'hand'),center={x:(a.x+b.x)/2,y:Math.min(a.y,b.y)-22};
    for(const [seat,point] of [[0,a],[1,b]]){
      const dir=Math.sign(center.x-point.x);this.gesture(seat,dir);
      this.prop(name,[{...point,scale:.6,angle:dir*30},{...center,x:center.x-dir*this.size*.34,angle:dir*32,offset:.55},{...center,x:center.x-dir*this.size*.8,y:center.y-20,angle:-dir*15,offset:.78},{...point,y:point.y-20,angle:0,opacity:0}],1330,this.size*.9);
    }
    this.later(730,()=>{
      this.prop('burst',[{...center,scale:.3},{...center,scale:1.25,offset:.3},{...center,scale:1.6,opacity:0}],710);
      for(let i=0;i<7;i++)this.prop('star',[{...center,scale:.5},{x:center.x+(i-3)*this.size*.45,y:center.y-this.size*(.4+(i%3)*.4),scale:1,angle:95,opacity:0}],850,this.size*.37);
    });
  }
  play({kind,source,target}){
    const label=document.createElement('span');label.className='reaction-caption';label.textContent=labels[kind];this.layer.append(label);
    const dir=Math.sign(this.point(target).x-this.point(source).x);
    if(this.reduced){
      const props={'banana-toss':'banana','pan-drop':'pan','paper-flight':'plane','book-bonk':'book','peel-slip':'peel','high-five':'hand','double-trophy':'trophy','double-pan':'pan','double-book':'book','double-clock':'clock','missed-clock':'clock'};
      const shared=kind.startsWith('double-')||kind==='high-five';
      for(const seat of shared?[source,target]:[target]){const point=this.point(seat,kind==='peel-slip'?'foot':'head');this.prop(props[kind],[{...point,x:point.x+this.size*.45}],0);}
      return;
    }
    switch(kind){
      case 'banana-toss':this.fly('banana',source,target,dir);break;
      case 'pan-drop':this.gesture(source,dir);this.drop('pan',target);break;
      case 'paper-flight':this.fly('plane',source,target,dir,{zigzag:true});break;
      case 'book-bonk':this.gesture(source,dir);this.drop('book',target);break;
      case 'peel-slip':this.fly('peel',source,target,dir,{slip:true});break;
      case 'high-five':this.cheer('hand');break;
      case 'double-trophy':this.cheer('trophy');break;
      case 'double-pan':case 'double-book':case 'double-clock':{
        const name=kind.split('-')[1];this.drop(name,source);this.drop(name,target);break;
      }
      case 'missed-clock':this.drop('clock',target);this.drop('book',source);break;
    }
    this.later(2250,()=>this.layer.querySelectorAll('.reaction-prop,.reaction-impact-line').forEach(node=>node.remove()));
  }
}
