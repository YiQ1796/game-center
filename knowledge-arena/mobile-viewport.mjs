// Preserve the question's position when score cards and answer buttons are rebuilt.
// If the complete question fits, keep it and all four choices in the visual viewport.
export function fitQuestionScroll({scroll,top,choiceTop=top,bottom,height,maxScroll,padding=12}){
  const upper=top-padding,lower=bottom-height+padding;
  // For a very short viewport, prioritize the four choices if the full
  // question cannot fit. Keep the question top when even the choices are taller.
  const choiceUpper=choiceTop-padding;
  const target=lower<=upper?Math.max(lower,Math.min(upper,scroll)):
    lower<=choiceUpper?Math.max(lower,Math.min(choiceUpper,scroll)):upper;
  return Math.max(0,Math.min(maxScroll,target));
}

export function captureQuestionViewport(card,options){
  if(!(window.innerWidth<=800))return null;
  const viewport=window.visualViewport;
  const height=Math.min(window.innerHeight,viewport?.height||window.innerHeight);
  const offset=viewport?.offsetTop||0;
  const rect=card.getBoundingClientRect(),choices=options.getBoundingClientRect();
  return {scroll:window.scrollY,top:rect.top,visible:choices.bottom>offset&&rect.top<height+offset};
}

export function restoreQuestionViewport(previous,card,options,newRound){
  if(!previous||(!newRound&&!previous.visible))return;
  const viewport=window.visualViewport;
  const height=Math.min(window.innerHeight,viewport?.height||window.innerHeight);
  const offset=viewport?.offsetTop||0;
  const scroll=window.scrollY,rect=card.getBoundingClientRect();
  const desired=newRound?scroll:scroll+rect.top-previous.top;
  const choices=options.getBoundingClientRect();
  const target=fitQuestionScroll({scroll:desired,top:scroll+rect.top-offset,choiceTop:scroll+choices.top-offset,
    bottom:scroll+choices.bottom-offset,height,
    maxScroll:Math.max(0,document.documentElement.scrollHeight-window.innerHeight)});
  if(Math.abs(target-scroll)>1)window.scrollTo({top:target,behavior:'instant'});
}


// Layout can change just after replacing the options (verdict art, canvas,
// speech wrapping and mobile browser chrome). Fit again after the next paint.
// The caller supplies a render identity so a delayed correction never scrolls
// the result screen or a subsequent question.
export function settleQuestionViewport(previous,card,options,newRound,isCurrent){
  if(!previous||(!newRound&&!previous.visible))return;
  restoreQuestionViewport(previous,card,options,newRound);
  if(typeof window.requestAnimationFrame!=='function')return;
  const fitAfterPaint=()=>{
    if(!isCurrent())return;
    const current=captureQuestionViewport(card,options);
    if(current)restoreQuestionViewport(current,card,options,true);
  };
  window.requestAnimationFrame(()=>{
    fitAfterPaint();
    window.requestAnimationFrame(fitAfterPaint);
  });
}
