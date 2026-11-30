// Preserve historical IDs and prices so every owned skin and equipped selection migrates
// without charging players again. Every asset is a newly illustrated full-body costume.
const entry=(id,name,rarity,price,asset)=>Object.freeze({id,name,rarity,price,asset,sheet:false});
export const SKINS=Object.freeze([
  entry('classic','書童猴三毛','初始學員',0,'./art/academy-bookworm.webp'),
  entry('scholar','翰林學士','初始學員',0,'./art/academy-scholar.webp?v=070'),
  entry('staff','天文觀測員','研習造型',160,'./art/academy-astronomer.webp'),
  entry('mage','自然博物學家','研習造型',240,'./art/academy-naturalist.webp'),
  entry('ranger','考古研究員','專題學者',360,'./art/academy-archaeologist.webp'),
  entry('guardian','理化研究員','專題學者',480,'./art/academy-scientist.webp'),
  entry('shadow','文史教授','榮譽學者',600,'./art/academy-historian.webp?v=070'),
  entry('archmage','榮譽院士','榮譽學者',800,'./art/academy-fellow.webp')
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
