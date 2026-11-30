import {AvatarMotion,screenAnchor,THROW_RELEASE_MS,FLY_HIT_MS} from './avatar-motion.mjs?v=080';
import {getSkin} from './skins.mjs?v=070';
import {tauntProp,tauntPropUrl} from './taunt-props.mjs?v=090';

export const TAUNT_DURATION_MS=1900;
// Only one pair of rigs can be owned by a taunt at once. Scoring gets priority;
// when the answer resolves before contact, replay the interrupted shot next round.
export class TauntEffects {
  constructor(layer,cards,onHit=()=>{},onLaunch=()=>{}){this.layer=layer;this.cards=cards;this.onHit=onHit;this.onLaunch=onLaunch;this.key='';this.matchId='';this.active=null;this.queue=[];}
  sync(view){
    const key=view?view.id+':'+view.index+':'+view.phase:'';
    if(this.key===key)return;
    if(!view||view.id!==this.matchId){this.reset();this.matchId=view?.id||'';}
    else if(this.active&&!this.active.hit)this.queue.unshift(this.active.request);
    this.queue=this.queue.slice(0,2);
    this.clear();this.key=key;this.phase=view?.phase||'';
  }
  reset(){this.clear();this.queue=[];this.key='';this.matchId='';this.phase='';}
  clear(){
    const effect=this.active;
    if(effect){
      effect.animations.forEach(animation=>animation.cancel());
      effect.motions.forEach(motion=>motion.stop());
      effect.timers.forEach(timer=>clearTimeout(timer));
      effect.group.remove();effect.receiver.classList.remove('taunt-hit-flash');
      this.active=null;
    }
    this.layer.replaceChildren();delete this.layer.dataset.tauntSeat;delete this.layer.dataset.prop;delete this.layer.dataset.hit;
  }
  launch(seat,localSeat,index=0,remaining=7000){
    // Unit / peer simulation does not own any real DOM or animation timers.
    if(typeof this.layer.getBoundingClientRect!=='function'){this.layer.dataset.tauntSeat=String(seat);return;}
    const request={seat,localSeat,index};
    // At most one queued intent per speaker. Rapid back-and-forth doesn't stack canvases.
    this.queue=this.queue.filter(item=>item.seat!==seat);
    this.queue.push(request);this.queue=this.queue.slice(-2);
    this.tick(remaining);
  }
  tick(remaining){
    if(this.active||this.phase!=='answer'||remaining<TAUNT_DURATION_MS+80||!this.queue.length)return;
    this.play(this.queue.shift());
  }
  play(request){
    const {seat,localSeat,index}=request,prop=tauntProp(index);
    const bounds=this.layer.getBoundingClientRect(),actor=s=>this.cards[s===localSeat?0:1].querySelector('.battle-costume');
    const sender=actor(seat),receiver=actor(1-seat);
    if(!sender||!receiver||!bounds.width)return;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const group=document.createElement('div');group.className='taunt-flight';group.dataset.speaker=String(seat);group.dataset.prop=prop.id;this.layer.append(group);
    const effect={request,group,receiver,motions:[],animations:[],timers:[],hit:false};
    this.active=effect;this.layer.dataset.tauntSeat=String(seat);this.layer.dataset.prop=prop.id;this.onLaunch(seat,prop);
    const start=performance.now(),clip=prop.clip,targetClip='bookHit';
    if(!reduced){
      for(const [art,name] of [[sender,clip],[receiver,targetClip]]){
        const motion=new AvatarMotion(art,getSkin(art.dataset.skin).asset);effect.motions.push(motion);motion.play(name,start);
      }
    }
    const at=(art,level,ms,name)=>screenAnchor(art,bounds,level,reduced?'':name,ms);
    const from=at(sender,'hand',0,clip),release=at(sender,'hand',THROW_RELEASE_MS,clip);
    const head=at(receiver,'head',FLY_HIT_MS,targetClip),direction=Math.sign(head.x-from.x)||1;
    const size=bounds.width<500?42:73,duration=1450;
    const end={x:head.x-direction*size*.1,y:head.y+size*.16};
    const mid={x:(release.x+end.x)/2,y:Math.min(release.y,end.y)-Math.min(76,bounds.height*.2)};
    const place=(p,s,scale=1,angle=0)=>`translate3d(${p.x-s/2}px,${p.y-s/2}px,0) rotate(${angle}deg) scale(${scale})`;
    const animate=(node,frames,options)=>{
      if(reduced||typeof node.animate!=='function'){Object.assign(node.style,frames.at(-1));return;}
      effect.animations.push(node.animate(frames,{...options,fill:'both'}));
    };
    const projectile=document.createElement('img');projectile.src=tauntPropUrl(prop);projectile.alt='';projectile.draggable=false;projectile.className='taunt-fx taunt-projectile';projectile.dataset.releaseMs=String(THROW_RELEASE_MS);projectile.dataset.hitMs=String(FLY_HIT_MS);
    projectile.style.width=projectile.style.height=size+'px';group.append(projectile);
    const held=[180,350,THROW_RELEASE_MS].map((ms,i)=>({transform:place(at(sender,'hand',ms,clip),size,.64+i*.13,direction*(i*25-25)),opacity:1,offset:ms/duration,easing:'ease-in-out'}));
    animate(projectile,[{transform:place(from,size,.5,-direction*25),opacity:1,offset:0},...held,
      {transform:place(mid,size,1,direction*165),opacity:1,offset:850/duration},
      {transform:place(end,size,1.05,direction*330),opacity:1,offset:FLY_HIT_MS/duration},
      {transform:place({x:end.x-direction*size*.55,y:end.y+size*.42},size,.55,direction*450),opacity:0,offset:1}],{duration,easing:'linear'});
    // Angular streaks follow the actual trajectory, not money-like stars.
    for(let i=0;i<4;i++){
      const trail=document.createElement('span');trail.className='taunt-speed-line';group.append(trail);
      const p={x:release.x+(end.x-release.x)*(.18+i*.18),y:mid.y+(i%2?12:-8)};
      animate(trail,[{transform:`translate(${p.x}px,${p.y}px) scaleX(.1)`,opacity:0},{transform:`translate(${p.x-direction*18}px,${p.y}px) scaleX(1)`,opacity:.86,offset:.3},{transform:`translate(${p.x-direction*32}px,${p.y+6}px) scaleX(.5)`,opacity:0}],{duration:360,delay:560+i*90,easing:'ease-out'});
    }
    const contact=()=>{
      if(this.active!==effect)return;
      effect.hit=true;this.layer.dataset.hit='true';receiver.classList.add('taunt-hit-flash');this.onHit(1-seat,prop);
      const burst=document.createElement('div');burst.className='taunt-hit-burst '+prop.effect+' hit-'+prop.id;burst.style.setProperty('--hit-color',prop.color);burst.style.left=end.x+'px';burst.style.top=end.y+'px';
      if(prop.effect!=='bounce'){const stain=document.createElement('span');stain.className='taunt-splat-stain';burst.append(stain);}
      burst.append(Object.assign(document.createElement('span'),{className:'taunt-hit-word',textContent:prop.hit}));
      for(let i=0;i<12;i++){
        const fragment=document.createElement('i'),angle=i*Math.PI/6;
        fragment.style.setProperty('--dx',Math.round(Math.cos(angle)*(size*.48+i%3*7))+'px');
        fragment.style.setProperty('--dy',Math.round(Math.sin(angle)*(size*.48+i%3*7))+'px');
        fragment.style.setProperty('--rot',Math.round(angle*180/Math.PI)+'deg');
        burst.append(fragment);
      }
      group.append(burst);if(prop.effect!=='bounce')projectile.style.visibility='hidden';
    };
    if(reduced)contact();else effect.timers.push(setTimeout(contact,FLY_HIT_MS));
    effect.timers.push(setTimeout(()=>{if(this.active===effect)this.clear();},TAUNT_DURATION_MS));
  }
}
