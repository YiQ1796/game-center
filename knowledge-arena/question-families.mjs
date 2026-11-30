// Equal weighting belongs at the broad-domain level, not at the raw
// question/subcategory level. Keep every new category explicitly classified.
export const QUESTION_FAMILIES=Object.freeze({
  '日常生活':Object.freeze(['生活美食','生活常識','料理飲食','交通旅行','台灣生活與文化','居家與家電','廚房器具與食材','飲品與茶咖啡','五金與手作工具','服飾與手工藝','園藝與植物照顧','寵物與動物行為','日常用品與生活情境']),
  '影視動漫':Object.freeze(['電影影視','動漫漫畫','電玩遊戲','電視劇與綜藝','流行音樂','電影與表演幕後','電影與劇情知識','影集動漫與流行文化']),
  '商業會計':Object.freeze(['辦公文書與商務','物流與基礎商業','會計與財務報表','商業與消費常識']),
  '新聞時事':Object.freeze(['新聞時事']),
  '人文語文':Object.freeze(['地理','世界地理','歷史文化','語文常識','英語常識','世界文化','台灣常識','小說與故事','世界風俗']),
  '自然與數理':Object.freeze(['自然科學','動物世界','數學邏輯','化學知識','生活科學','自然觀察','實用科普','氣象與地球科學','天文與太空探索','海洋與水族知識','人體構造與感官']),
  '科技與工程':Object.freeze(['科技生活','電腦組裝','數位生活','汽機車構造與交通工具','工程製圖與 CAD','機械原理','電路與電子元件','建築與土木','製造加工與材料','網路與資訊安全','程式設計與資料庫']),
  '運動與藝文':Object.freeze(['運動娛樂','藝術音樂','興趣與戶外','運動與桌遊','品牌與設計','攝影與影像製作','視覺與動畫設計','樂器與音樂理論'])
});
const categoryFamilies=new Map(Object.entries(QUESTION_FAMILIES).flatMap(([family,categories])=>categories.map(category=>[category,family])));
export function familyOfCategory(category){
  const family=categoryFamilies.get(category);
  if(!family)throw Error('Unclassified question category: '+category);
  return family;
}
