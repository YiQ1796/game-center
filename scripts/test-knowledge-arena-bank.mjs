import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {QUESTION_CORRECTIONS} from '../knowledge-arena/question-corrections-110.mjs';
import {QUESTIONS} from '../knowledge-arena/questions.mjs';
import {COUNTRIES,ELEMENTS,VOCABULARY,IDIOMS,FACTS} from '../knowledge-arena/question-data.mjs';

assert.equal(QUESTIONS.length,3108);
const buildInfo=JSON.parse(readFileSync(new URL('../knowledge-arena/build-info.json',import.meta.url),'utf8'));
assert.equal(buildInfo.questionCount,QUESTIONS.length);
assert.equal(buildInfo.categoryCount,new Set(QUESTIONS.map(q=>q.category)).size);
assert.equal(new Set(QUESTIONS.map(q=>q.id)).size,QUESTIONS.length);
assert.equal(new Set(QUESTIONS.map(q=>q.prompt.trim())).size,QUESTIONS.length);
const byId=new Map(QUESTIONS.map(q=>[q.id,q]));
// The original IDs and ordering are preserved for existing browser histories.
assert.equal(createHash('sha256').update(JSON.stringify(QUESTIONS.slice(0,1317).map(q=>q.id))).digest('hex'),'0c2fca2bf69744b83f0928cc1d5b14ba0020f37544c37d5f33dac770b3e0e4fe');
const newQuestions=QUESTIONS.filter(q=>q.id.startsWith('ka060-'));
assert.equal(newQuestions.length,691);
const categoryCounts=Object.fromEntries([...new Set(newQuestions.map(q=>q.category))].map(category=>[category,newQuestions.filter(q=>q.category===category).length]));
assert.deepEqual(categoryCounts,{
 '生活常識':44,'料理飲食':38,'電腦組裝':56,'數位生活':40,'電影影視':86,'動漫漫畫':101,
 '電玩遊戲':38,'電視劇與綜藝':28,'流行音樂':30,'交通旅行':36,'興趣與戶外':30,
 '運動與桌遊':30,'自然觀察':33,'台灣生活與文化':25,'品牌與設計':20,'小說與故事':20,
 '世界風俗':16,'實用科普':20
});
const normalizedPrompt=p=>p.normalize('NFKC').replace(/[\s\p{P}]/gu,'').toLowerCase();
assert.equal(new Set(QUESTIONS.map(q=>normalizedPrompt(q.prompt))).size,QUESTIONS.length,'near duplicate prompts');
for(const q of QUESTIONS){
 assert.ok(q.id&&q.prompt&&q.category&&q.explanation,q.id);
 assert.equal(q.distractors.length,3,q.id);
 assert.equal(new Set([q.answer,...q.distractors].map(s=>s.trim())).size,4,q.id);
 assert.ok([q.answer,...q.distractors].every(v=>typeof v==='string'&&v.trim()),q.id);
}
const check=(id,expected)=>assert.equal(byId.get(id)?.answer,String(expected),id);
for(const [code,country,capital,eng,continent] of COUNTRIES){
 if(!['JP','GB','SD'].includes(code))check('geo-cap-'+code,capital+'（'+eng+'）');
 if(code!=='NZ')check('geo-cont-'+code,continent);
}
// Independently transcribed sequence of IUPAC element symbols (118).
const symbols='H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Og'.split(' ');
// The four elements after Cn are inserted explicitly to retain the full atomic sequence.
symbols.splice(symbols.length-1,0,'Nh','Fl','Mc','Lv','Ts');
assert.equal(symbols.length,118);
assert.equal(ELEMENTS.length,118);
for(const [number,symbol] of ELEMENTS){
 assert.equal(symbol,symbols[number-1]);
 check('chem-symbol-'+number,symbols[number-1]);
 check('chem-number-'+number,number);
}
for(const [word,meaning] of VOCABULARY)check('eng-'+word.toLowerCase(),meaning);
IDIOMS.forEach(([,meaning],i)=>check('idiom-'+i,meaning));
FACTS.forEach(([,prompt,answer],i)=>{
 const id='fact-'+String(i+1).padStart(3,'0');check(id,QUESTION_CORRECTIONS[id]?.answer??answer);assert.equal(byId.get(id).prompt,QUESTION_CORRECTIONS[id]?.prompt??prompt);
});
// BIPM exact name, symbol and exponent reference, checked in both directions.
const names='quetta ronna yotta zetta exa peta tera giga mega kilo hecto deca deci centi milli micro nano pico femto atto zepto yocto ronto quecto'.split(' ');
const prefixSymbols='Q R Y Z E P T G M k h da d c m µ n p f a z y r q'.split(' ');
const powers=[30,27,24,21,18,15,12,9,6,3,2,1,-1,-2,-3,-6,-9,-12,-15,-18,-21,-24,-27,-30];
names.forEach((name,i)=>{check('si-power-'+name,'10^'+powers[i]);check('si-symbol-'+name,prefixSymbols[i]);});

let mathCount=0;
for(const q of QUESTIONS.filter(q=>q.id.startsWith('math-'))){
 const kind=q.id.split('-')[1],nums=q.prompt.match(/\d+/g).map(Number);
 const [a,b,c,d]=nums;
 let expected;
 switch(kind){
  case 'multiply':expected=a*b;break;
  case 'divide':expected=a/b;break;
  case 'percent':expected=a*b/100;break;
  case 'fraction':expected=a*b/c;break;
  case 'square':expected=a**2;break;
  case 'rectangle':expected=a*b;break;
  case 'triangle':expected=a*b/2;break;
  case 'arithmetic':expected=d+(b-a);break;
  case 'geometric':expected=c*(b/a);break;
  case 'minutes':expected=a*60+b;break;
  case 'unit':expected=a*100+b;break;
  case 'linear':expected=(c-b)/a;break;
  case 'gcd':expected=Array.from({length:Math.min(a,b)},(_,i)=>i+1).filter(n=>a%n===0&&b%n===0).at(-1);break;
  case 'lcm':expected=a;while(expected%b)expected+=a;break;
  case 'binary':expected=parseInt(q.prompt.match(/[01]+/)[0],2);break;
  case 'probability':{
    const fractionValue=s=>{const [n,d]=s.split('/').map(Number);return n/d;};
    assert.equal(fractionValue(q.answer),a/(a+b),q.id);
    assert.ok(q.distractors.every(s=>fractionValue(s)!==a/(a+b)),q.id);
    mathCount++;continue;
  }
  default:throw Error('Unknown math question '+q.id);
 }
 assert.equal(Number(q.answer),expected,q.id);
 assert.ok(q.distractors.every(s=>Number(s)!==expected),q.id);
 mathCount++;
}
assert.equal(mathCount,256);

const anchors=[
 ['紙的 297 mm 長度','A5'],
 ['名稱通常指哪三種主要調味','麻油、醬油、米酒'],
 ['CPU 的插座規格必須','主機板插槽'],
 ['M.2 SSD 型號中的 2280','寬 22 mm、長 80 mm'],
 ['M.2 介面上的 SSD','不一定，也可能是 SATA 規格'],
 ['USB Type-C 名稱','接頭外形'],
 ['Wi-Fi 路由器的 SSID','無線網路名稱'],
 ['海底總動員》的尼莫','小丑魚'],
 ['航海王》中的喬巴','馴鹿'],
 ['原作漫畫《航海王》','尾田榮一郎'],
 ['動畫電影《螢火蟲之墓》','高畑勳'],
 ['Minecraft》中的苦力怕','接近玩家後爆炸'],
 ['影集《想見你》中，黃雨萱','柯佳嬿'],
 ['S.H.E 成員包含','Ella'],
 ['高鐵原始路線','左營站'],
 ['雙筒望遠鏡標示 8×42，數字 42','物鏡直徑 42 mm'],
 ['西洋棋棋盤有多少方格','64 格'],
 ['海星移動時','管足'],
 ['高美濕地位在','清水區'],
 ['CMYK 中 C','青色 Cyan'],
 ['哈利波特》原著小說作者','J.K. 羅琳'],
 ['巴西里約熱內盧嘉年華','森巴'],
 ['電能常用單位 kWh','千瓦小時']
];
for(const [fragment,answer] of anchors){
 const matches=newQuestions.filter(q=>q.prompt.includes(fragment));
 assert.equal(matches.length,1,fragment);
 assert.equal(matches[0].answer,answer,fragment);
}
const oscarWinners=['阿甘正傳','鐵達尼號','神鬼戰士','美麗境界','芝加哥','魔戒三部曲：王者再臨','登峰造擊','貧民百萬富翁','寄生上流','媽的多重宇宙'];
assert.deepEqual(newQuestions.filter(q=>q.id.startsWith('ka060-oscars-')).map(q=>q.answer),oscarWinners);
for(const q of newQuestions){
 assert.ok(q.prompt.length<=65,q.id+' too long for timed question');
 assert.ok([q.answer,...q.distractors].every(v=>v.length<=40),q.id+' option too long');
 assert.ok(!/[<>]/.test(q.prompt),q.id+' unsafe prompt');
 assert.ok(q.explanation.endsWith('。'),q.id+' incomplete explanation');
}
console.log('PASS: 691 道新題，18 新領域，原有 1317 題排序及 ID 保留、正規化題幹、代表性知識答案、10 屆奧斯卡得主、題目長度');

console.log('PASS: '+QUESTIONS.length+' 題 ID、題幹、選項及解析檢查；資料表映射；118 元素序列；24 SI 前綴；256 道數學題獨立重算');

const fresh=QUESTIONS.filter(q=>q.id.startsWith('ka090-'));
assert.equal(fresh.length,500);
assert.equal(new Set(fresh.map(q=>q.category)).size,25);
assert.equal(createHash('sha256').update(JSON.stringify(QUESTIONS.slice(0,2008).map(q=>q.id))).digest('hex'),'bd8cc290381eb0f83ab5b6939e89ebdd0dfe12aaf8be51608d23baaca62119d8');
for(const category of new Set(fresh.map(q=>q.category)))assert.equal(fresh.filter(q=>q.category===category).length,20);
for(const q of fresh){
 assert.ok(q.prompt.length<=40,q.id+' prompt length');
 assert.ok([q.answer,...q.distractors].every(s=>s.length<=32),q.id+' answer length');
 assert.ok(q.explanation.endsWith('。'),q.id+' explanation punctuation');
}
const referenceAnswers={
 'ka090-home-019':'功率','ka090-office-004':'絕對參照','ka090-transport-008':'輻射層輪胎構造',
 'ka090-cad-004':'一半','ka090-cad-005':'兩倍','ka090-cad-007':'直徑','ka090-electronics-013':'20 Ω',
 'ka090-electronics-014':'5 Ω','ka090-net-002':'32 位元','ka090-net-009':'找不到請求的資源','ka090-net-010':'成功建立資源',
 'ka090-logistics-008':'30 元','ka090-logistics-009':'25%','ka090-photo-010':'畫面寬度比高度',
 'ka090-design-017':'黃光','ka090-garden-011':'塊根','ka090-garden-012':'地下莖','ka090-pets-003':'兔形目',
 'ka090-space-018':'阿波羅 11 號','ka090-ocean-017':'棘皮動物','ka090-music-014':'2 倍','ka090-body-014':'血紅素'
};
for(const [id,answer] of Object.entries(referenceAnswers))check(id,answer);
console.log('PASS: 500 道新題、25 新分類、2,008 題既有 ID 與順序完整保留，題幹、四個不重複選項與代表性答案檢查');

for(const [id,correction] of Object.entries(QUESTION_CORRECTIONS)){
 const question=byId.get(id);assert.ok(question,id);
 for(const [field,value] of Object.entries(correction))assert.equal(question[field],value,id+' '+field);
}
assert.equal(buildInfo.auditedQuestionCorrections,Object.keys(QUESTION_CORRECTIONS).length);
console.log('PASS: KA-110 '+Object.keys(QUESTION_CORRECTIONS).length+' 道題目修訂、固定 ID、正確答案及解析');

const latest=QUESTIONS.filter(q=>q.id.startsWith('ka110-'));
assert.equal(latest.length,207);
assert.equal(createHash('sha256').update(JSON.stringify(QUESTIONS.slice(0,2508).map(q=>q.id))).digest('hex'),'69058852e95a14e6894b7ecf6d7b4dfcef1c41894755cc8345b60a46b2674819');
assert.deepEqual(Object.fromEntries([...new Set(latest.map(q=>q.category))].map(c=>[c,latest.filter(q=>q.category===c).length])),{
 '會計與財務報表':40,'商業與消費常識':30,'日常用品與生活情境':45,'電影與劇情知識':30,'影集動漫與流行文化':30,'新聞時事':32
});
for(const q of latest){
 assert.ok(q.prompt.length<=58,q.id);
 assert.ok([q.answer,...q.distractors].every(v=>v.length<=32),q.id);
 assert.ok(q.explanation.endsWith('。'),q.id);
 if(q.category==='新聞時事'){
  assert.match(q.prompt,/202[456] 年/);
  assert.equal(new URL(q.source).protocol,'https:');
 }
}
// Accounting/consumer arithmetic independently recomputed.
const acct=(n,value)=>check('ka110-accounting-'+String(n).padStart(3,'0'),value);
acct(16,(80-30)+'萬元');acct(17,(60-25)+'萬元');acct(18,'獲利'+(20-15)+'萬元');
acct(19,(2+8-3)+'萬元');acct(20,(500-300)+'元');acct(21,(300/1000*100)+'%');
acct(22,((10-2)/4)+'萬元');acct(32,(120/60)+'倍');acct(33,(90-50)+'萬元');
const business=(n,value)=>check('ka110-business-'+String(n).padStart(3,'0'),value);
business(1,(800*.9)+'元');business(2,(1000-100)+'元');business(3,100/200<60/100?'A':'B');
business(15,(100-60)+'元');business(16,(1000/50)+'件');business(26,(90*2)+'元');
console.log('PASS: 207 新題、6 新分類、32 道具來源及年份的時事題、15 道會計與消費計算驗算，原 2508 題 ID 不變');

const additional=QUESTIONS.filter(q=>q.id.startsWith('ka120-'));
assert.equal(additional.length,285);
assert.equal(buildInfo.latestAddedQuestions,108);
assert.equal(buildInfo.datedNewsQuestions,103);
assert.equal(QUESTIONS.filter(q=>q.category==='新聞時事').length,103);
assert.equal(createHash('sha256').update(JSON.stringify(QUESTIONS.slice(0,2715).map(q=>q.id))).digest('hex'),'474e0910c0bb107ea38a811417f40ae56dd779a764083512fbfaaade6fccca44');
assert.deepEqual(Object.fromEntries([...new Set(additional.map(q=>q.category))].map(c=>[c,additional.filter(q=>q.category===c).length])),{
 '會計與財務報表':25,'商業與消費常識':20,'辦公文書與商務':20,'料理飲食':25,
 '日常用品與生活情境':25,'運動與桌遊':25,'藝術音樂':25,'電影與劇情知識':20,
 '影集動漫與流行文化':15,'世界風俗':16,'歷史文化':9,'新聞時事':60
});
for(const q of additional){
 assert.ok(q.prompt.length<=58,q.id+' prompt length');
 assert.ok([q.answer,...q.distractors].every(v=>v.length<=32),q.id+' option length');
 assert.ok(q.explanation.endsWith('。'),q.id+' explanation punctuation');
 if(q.category==='新聞時事'){
  assert.match(q.prompt,/202[456] 年/);
  assert.equal(new URL(q.source).protocol,'https:');
 }
}
// Independently recompute each new numerical question.
const account120=(n,value)=>check('ka120-accounts-'+String(n).padStart(3,'0'),value);
account120(5,(12-5)+'萬元');account120(6,(4-3)+'萬元');account120(13,(50+8)+'萬元');
account120(14,(6+9)+'萬元');account120(15,(40+60)+'萬元');
account120(16,(60-35)+'萬元');account120(17,(25-3)+'萬元');
const commerce120=(n,value)=>check('ka120-commerce-'+String(n).padStart(3,'0'),value);
commerce120(1,(30+20-35)+'件');commerce120(2,((1200-960)/1200*100)+'%');
commerce120(3,(100-75)+'元');commerce120(4,(100*12)+'元');commerce120(5,(24*6)+'瓶');
commerce120(6,(20*7)+'個');commerce120(8,(90-60-10)+'元');
console.log('PASS: KA-120 新增 285 題，12 個細分類，60 道具年份與來源的時事題，14 道新增會計商務計算獨立驗算；原 2715 題 ID 與順序完整保留');

const questions140=QUESTIONS.filter(q=>q.id.startsWith('ka140-'));
assert.equal(questions140.length,108);
assert.ok(QUESTIONS.slice(0,3000).every(q=>!q.id.startsWith('ka140-')));
assert.equal(questions140.filter(q=>q.category==='電腦組裝').length,30);
assert.equal(questions140.filter(q=>q.category==='新聞時事').length,11);
assert.ok(questions140.filter(q=>q.category==='新聞時事').every(q=>q.prompt.includes('2026')&&q.source.startsWith('https://')));
console.log('PASS: KA-140 adds 108 new questions, 30 hardware and 11 dated official-source news questions');
