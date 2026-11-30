// Separate from scoring reactions: one challenge ticket per speaker, no gameplay mutations.
// The effects layer lives outside player cards, so a score refresh won't restart it.
export class TauntEffects {
  constructor(layer,cards){this.layer=layer;this.cards=cards;this.key='';this.active=new Map();}
  sync(view){
    const key=view?view.id+':'+view.index+':'+view.phase:'';
    if(this.key!==key){this.reset();this.key=key;}
  }
  reset(){
    for(const seat of this.active.keys())this.clear(seat);
    this.layer.replaceChildren();delete this.layer.dataset.tauntSeat;
  }
  clear(seat){
    const effect=this.active.get(seat);
    if(!effect)return;
    for(const animation of effect.animations)animation.cancel();
    clearTimeout(effect.timer);effect.group.remove();
    this.active.delete(seat);
    if(!this.active.size)delete this.layer.dataset.tauntSeat;
  }
  launch(seat,localSeat){
    this.layer.dataset.tauntSeat=String(seat);
    if(typeof this.layer.getBoundingClientRect!=='function')return;
    this.clear(seat);this.layer.dataset.tauntSeat=String(seat);
    const bounds=this.layer.getBoundingClientRect();
    const anchor=s=>{
      const card=this.cards[s===localSeat?0:1],art=card.querySelector('.battle-costume');
      if(!art)return null;
      const r=art.getBoundingClientRect();
      return {x:r.left+r.width*.5-bounds.left,y:r.top+r.height*.4-bounds.top};
    };
    const from=anchor(seat),to=anchor(1-seat);
    if(!from||!to||!bounds.width)return;
    const group=document.createElement('div');group.className='taunt-flight';group.dataset.speaker=String(seat);this.layer.append(group);
    const animations=[],reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches,size=bounds.width<500?46:68;
    const direction=Math.sign(to.x-from.x)||1;
    const image=(name,cls)=>{
      const img=document.createElement('img');img.src='./art/ui-'+name+'.webp';img.alt='';img.className='taunt-fx '+cls;img.draggable=false;group.append(img);return img;
    };
    const place=(point,s,scale=1,angle=0)=>`translate3d(${point.x-s/2}px,${point.y-s/2}px,0) rotate(${angle}deg) scale(${scale})`;
    const animate=(node,frames,options)=>{
      if(reduced||typeof node.animate!=='function'){Object.assign(node.style,frames.at(-1));return;}
      animations.push(node.animate(frames,{...options,fill:'both'}));
    };
    const paper=image('letter','taunt-ticket');paper.style.width=paper.style.height=size+'px';
    const mid={x:(from.x+to.x)/2,y:Math.min(from.y,to.y)-Math.min(32,bounds.height*.1)};
    const end={x:to.x-direction*size*.38,y:to.y-size*.1};
    animate(paper,[{transform:place(from,size,.5,-direction*24),opacity:1},{transform:place(mid,size,1.12,direction*22),opacity:1,offset:.46},{transform:place(end,size,.92,-direction*13),opacity:1,offset:.78},{transform:place(end,size,1.2,0),opacity:0}],{duration:970,easing:'cubic-bezier(.24,.8,.39,1)'});
    const burst=image('ink','taunt-impact');burst.style.width=burst.style.height=size+'px';
    animate(burst,[{transform:place(end,size,.4),opacity:0},{transform:place(end,size,1.12,-5),opacity:.95,offset:.35},{transform:place(end,size,1.25,8),opacity:0}],{duration:690,delay:670,easing:'ease-out'});
    for(let i=0;i<3;i++){
      const flake=image('spark','taunt-trail'),small=size*.32;
      flake.style.width=flake.style.height=small+'px';
      const point={x:from.x+(to.x-from.x)*(.24+i*.19),y:mid.y+(i%2?16:-13)};
      animate(flake,[{transform:place(point,small,.45),opacity:0},{transform:place(point,small,1),opacity:.95,offset:.3},{transform:place({x:point.x-direction*19,y:point.y+18},small,.6),opacity:0}],{duration:570,delay:140+i*100,easing:'ease-out'});
    }
    if(reduced){paper.style.opacity='1';paper.style.transform=place(end,size,.85);burst.style.opacity='1';burst.style.transform=place(end,size,1.1);}
    const timer=setTimeout(()=>this.clear(seat),1900);
    this.active.set(seat,{group,animations,timer});
  }
}
