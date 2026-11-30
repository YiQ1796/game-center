// KA-110 editorial audit. Keep IDs and ordering stable for existing seen histories.
// Source URLs accompany externally rechecked definitions.
export const QUESTION_CORRECTIONS=Object.freeze({
  q017:{prompt:'地球相對遙遠恆星自轉一圈約需多久？',explanation:'地球的恆星日約為 23 小時 56 分鐘，接近 24 小時。'},
  q043:{prompt:'若每一項為前一項的兩倍，2、4、8、16 的下一項？'},
  q050:{prompt:'一枚公平硬幣獨立擲三次，全部正面的機率？'},
  'fact-098':{prompt:'標準十瓶保齡球中，每格第一球合法擊倒全部十瓶稱為？',explanation:'每格第一球合法擊倒十個球瓶稱全倒（Strike）。',source:'https://bowl.com/getmedia/e1732c51-d417-442e-9e0a-c07710bf578a/071624_USBC-Playing-Rules.pdf'},
  'ka060-life-030':{prompt:'量杯上的 mL 代表哪個單位？'},
  'ka060-life-008':{answer:'減少冰箱內外的空氣交換',explanation:'門封條減少內外空氣交換，降低冷藏空間的熱量流入。'},
  'ka060-pc-001':{prompt:'組裝桌機時，CPU 的插座規格必須與什麼相容？',explanation:'CPU 與主機板的插座、晶片組及韌體支援皆需相容。'},
  'ka060-movie-053':{answer:'標記場次、鏡次並協助聲畫同步'},
  'ka060-anime-023':{prompt:'《咒術迴戰》故事初期，虎杖悠仁吞下誰的手指後成為其容器？'},
  'ka060-science-003':{prompt:'眼睛虹膜改變瞳孔大小，主要是為了什麼？',explanation:'虹膜肌肉改變瞳孔大小，控制進入眼睛的光量。'},
  'ka090-transport-017':{prompt:'自行車輪胎上的氣嘴主要用途？'},
  'ka090-cad-014':{prompt:'CAD 的 Extrude 在實體模式中拉伸封閉平面輪廓，會如何處理？',explanation:'封閉輪廓在實體模式中可拉伸成實體；開放輪廓一般產生曲面。',source:'https://help.autodesk.com/cloudhelp/2020/ENU/AutoCAD-Core/files/GUID-520D62BD-4408-4708-8DA4-6B31D678058C.htm'},
  'ka090-weather-003':{prompt:'相對濕度達 100% 時，空氣中的水蒸氣通常處於何種狀態？',explanation:'相對濕度達 100% 代表水蒸氣分壓達到該溫度的飽和水蒸氣壓。'},
  'ka090-space-007':{prompt:'像太陽這類主序星的主要能源來自哪種反應？'},
  'ka090-space-017':{prompt:'地球靜止衛星從地面觀察時，看起來如何？',explanation:'地球靜止衛星沿赤道上空的圓形軌道，與地球同方向、同週期運動。',source:'https://science.nasa.gov/earth/earth-observatory/catalog-of-earth-satellite-orbits/'},
  'ka090-body-001':{prompt:'人類眼睛中哪些構造共同把光聚焦到視網膜？'}
});
