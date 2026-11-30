// Every taunt has a deterministic message / illustrated projectile pair.
// Keep these IDs append-only within a multiplayer protocol.
export const TAUNT_PROPS=Object.freeze([
  {id:'egg',label:'雞蛋',line:'來顆雞蛋，補補腦力！',reply:'哎呀！蛋殼碎啦！',hit:'啪嚓！',color:'#f3c74c',clip:'flick',effect:'splat'},
  {id:'apple',label:'蘋果',line:'牛頓的蘋果送給你！',reply:'我的頭不是蘋果樹！',hit:'咚！',color:'#c94d38',clip:'throw',effect:'bounce'},
  {id:'tomato',label:'番茄',line:'番茄快遞，請簽收！',reply:'完了，變成番茄醬啦！',hit:'噗啪！',color:'#dd5236',clip:'flick',effect:'splat'},
  {id:'orange',label:'橘子',line:'這顆橘子可是滿分！',reply:'別拿我榨果汁！',hit:'砰！',color:'#f3a137',clip:'lob',effect:'bounce'},
  {id:'eraser',label:'橡皮擦',line:'橡皮擦借你，擦掉錯誤！',reply:'哎唷！擦錯地方了！',hit:'噗！',color:'#df9d90',clip:'throw',effect:'bounce'},
  {id:'paperball',label:'紙團',line:'這是我的滿分考卷！',reply:'考卷不要亂揉啊！',hit:'啪！',color:'#c9ad79',clip:'flick',effect:'bounce'},
  {id:'bread',label:'麵包',line:'腦袋餓了？接住麵包！',reply:'我的點心變武器了！',hit:'噗咚！',color:'#d6a050',clip:'lob',effect:'bounce'},
  {id:'sponge',label:'海綿',line:'幫你擦亮小腦袋！',reply:'哇！腦袋濕透了！',hit:'嘩啦！',color:'#77b6c4',clip:'throw',effect:'splash'}
].map(Object.freeze));
export const tauntProp=index=>TAUNT_PROPS[index]||TAUNT_PROPS[0];
export const tauntPropUrl=prop=>'./art/taunt-'+prop.id+'.svg';
export function preloadTauntArt(){if(typeof Image==='function')return TAUNT_PROPS.map(prop=>{const image=new Image();image.src=tauntPropUrl(prop);return image;});return [];}
