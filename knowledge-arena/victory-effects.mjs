export function streakLevel(streak){
  if(streak>=5)return 4;
  if(streak>=3)return 3;
  if(streak>=2)return 2;
  return streak===1?1:0;
}
// Level 1 is a single-answer flash. Levels 2–4 remain through the following
// question and disappear only when the streak actually resets.
export function addVictoryEffect(pedestal,streak,correct){
  const level=streakLevel(streak);
  pedestal.dataset.comboLevel=String(level);
  if(!correct&&level<2)return;
  const aura=document.createElement('div');
  aura.className='victory-aura aura-level-'+level+(correct?' aura-reveal':'');aura.setAttribute('aria-hidden','true');
  const halo=document.createElement('div');halo.className='victory-halo';aura.append(halo);
  const ring=document.createElement('div');ring.className='victory-ring';aura.append(ring);
  if(level>=2){
    const flameCount=level>=3?5:3;
    for(let i=0;i<flameCount;i++){
      const flame=document.createElement('img');flame.src='./art/combo-flame.svg';flame.alt='';flame.draggable=false;
      flame.className='victory-flame flame-'+i;aura.append(flame);
    }
    for(let i=0;i<(level===4?12:8);i++){
      const ember=document.createElement('i');ember.className='victory-ember ember-'+i;aura.append(ember);
    }
  }
  if(correct){
    const flare=document.createElement('div');flare.className='victory-flash';aura.append(flare);
  }
  pedestal.append(aura);
}
