// Collectible costumes use complete, existing illustrations, never clothing overlays.
// Orchard art sheets are 6 frames of 400 x 240; show the first full-body pose.
const entry=(id,name,rarity,price,asset,sheet=false)=>Object.freeze({id,name,rarity,price,asset,sheet});
export const SKINS=Object.freeze([
  entry('classic','經典猴三毛','初始造型',0,'./sanmao-full-body.webp'),
  entry('scholar','學者猴三毛','初始造型',0,'./scholar-sanmao.webp'),
  entry('staff','金箍勇者','稀有',160,'../orchard-survival/art/king-regalia2.webp',true),
  entry('mage','香蕉魔法師','稀有',240,'../orchard-survival/art/mage-poses1.webp',true),
  entry('ranger','森之神射手','史詩',360,'../orchard-survival/art/ranger-regalia2.webp',true),
  entry('guardian','金甲守護神','史詩',480,'../orchard-survival/art/guardian-regalia3.webp',true),
  entry('shadow','暗夜行者','傳說',600,'../orchard-survival/art/shadow-regalia3.webp',true),
  entry('archmage','曜金大法師','傳說',800,'../orchard-survival/art/archmage-regalia3.webp',true)
]);
export const DEFAULT_SKIN='scholar';
export const WIN_REWARD=40;
const catalogue=new Map(SKINS.map(s=>[s.id,s]));
export const getSkin=id=>catalogue.get(id)||catalogue.get(DEFAULT_SKIN);
export function normalizeSkin(id){return getSkin(id).id;}
export function normalizeInventory(wallet){
  const claimed=Array.isArray(wallet.ownedSkins)?wallet.ownedSkins:[];
  const ownedSkins=SKINS.filter(s=>s.price===0||claimed.includes(s.id)).map(s=>s.id);
  const selected=normalizeSkin(wallet.equippedSkin);
  return {...wallet,ownedSkins,equippedSkin:ownedSkins.includes(selected)?selected:DEFAULT_SKIN};
}
export function selectSkin(wallet,id){
  const player=normalizeInventory(wallet),skin=catalogue.get(id);
  if(!skin)return {ok:false,reason:'此造型不存在',wallet:player};
  if(player.ownedSkins.includes(id))return {ok:true,purchased:false,wallet:{...player,equippedSkin:id}};
  if(player.balance<skin.price)return {ok:false,reason:'香蕉幣不足，繼續對戰即可獲得獎勵。',wallet:player};
  return {ok:true,purchased:true,wallet:{...player,balance:player.balance-skin.price,ownedSkins:[...player.ownedSkins,id],equippedSkin:id}};
}
export function resultReward(result){return result==='win'?WIN_REWARD:0;}
