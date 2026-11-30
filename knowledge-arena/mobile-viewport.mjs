// Preserve the question's position when score cards and answer buttons are rebuilt.
// If the complete question fits, keep it and all four choices in the visual viewport.
export function fitQuestionScroll({scroll,top,bottom,height,maxScroll,padding=8}){
  const upper=top-padding,lower=bottom-height+padding;
  const target=lower<=upper?Math.max(lower,Math.min(upper,scroll)):upper;
  return Math.max(0,Math.min(maxScroll,target));
}

export function captureQuestionViewport(card,options){
  if(!(window.innerWidth<=800))return null;
  const viewport=window.visualViewport;
  const height=viewport?.height||window.innerHeight;
  const offset=viewport?.offsetTop||0;
  const rect=card.getBoundingClientRect(),choices=options.getBoundingClientRect();
  return {scroll:window.scrollY,top:rect.top,visible:choices.bottom>offset&&rect.top<height+offset};
}

export function restoreQuestionViewport(previous,card,options,newRound){
  if(!previous||(!newRound&&!previous.visible))return;
  const viewport=window.visualViewport;
  const height=viewport?.height||window.innerHeight;
  const offset=viewport?.offsetTop||0;
  const scroll=window.scrollY,rect=card.getBoundingClientRect();
  const desired=newRound?scroll:scroll+rect.top-previous.top;
  const target=fitQuestionScroll({scroll:desired,top:scroll+rect.top-offset,
    bottom:scroll+options.getBoundingClientRect().bottom-offset,height,
    maxScroll:Math.max(0,document.documentElement.scrollHeight-window.innerHeight)});
  if(Math.abs(target-scroll)>1)window.scrollTo({top:target,behavior:'auto'});
}
