/** Generate distinct questions from reviewable, stable data. Every question has a persistent ID.
 * Distractors are deterministic at build time and shuffled at round time.
 */
import {COUNTRIES,ELEMENTS,VOCABULARY,IDIOMS,FACTS} from './question-data.mjs';
const SOURCES=Object.freeze({
  geo:'https://unstats.un.org/unsd/publications/pocketbook/',
  elements:'https://iupac.org/what-we-do/periodic-table-of-elements/',
  si:'https://www.bipm.org/en/measurement-units/si-prefixes',
  language:'https://dict.idioms.moe.edu.tw/search.jsp?la=0',
  math:'', vocabulary:'', original:''
});
const items=[];
const q=(id,category,prompt,answer,wrong,explanation,source='',level=1)=>{
  const normalized=String(answer), options=[...new Set(wrong.map(String))].filter(x=>x!==normalized);
  if(options.length<3)throw Error('題目選項不足: '+id);
  items.push(Object.freeze({id,category,prompt,answer:normalized,distractors:options.slice(0,3),difficulty:level,explanation,source}));
};
// Stable option selection: rotate through table with coprime step; no random at load.
function sampleOther(rows,index,predicate,mapper,count=3){
  const result=[],used=new Set();
  for(let n=1;n<=rows.length*2&&result.length<count;n++){
    const j=(index+n*17)%rows.length;
    if(j===index||!predicate(rows[j]))continue;
    const value=mapper(rows[j]);if(used.has(value))continue;used.add(value);result.push(value);
  }
  // Even-length or unusual table: sequential fallback covers any skipped entries.
  for(let j=0;j<rows.length&&result.length<count;j++){
    if(j===index||!predicate(rows[j]))continue;
    const value=mapper(rows[j]);if(!used.has(value)){used.add(value);result.push(value);}
  }
  return result;
}
const capLabel=r=>r[2]+'（'+r[3]+'）';
const continents=['亞洲','歐洲','非洲','北美洲','南美洲','大洋洲','南極洲'];
COUNTRIES.forEach((r,i)=>{
  const [code,name,capital,eng,region]=r;
  if(!['JP','GB','SD'].includes(code)){
    const sameRegion=sampleOther(COUNTRIES,i,x=>x[4]===region&&x[3]!==eng,capLabel);
    q('geo-cap-'+code,'世界地理',name+'的首都是哪裡？',capLabel(r),
      [...sameRegion,...sampleOther(COUNTRIES,i,x=>x[3]!==eng,capLabel)],
      name+'的首都是'+capital+'（'+eng+'）。',SOURCES.geo,2);
  }
  const alt=continents.filter(c=>c!==region).sort((a,b)=>((continents.indexOf(a)+i)%7)-((continents.indexOf(b)+i)%7));
  if(code!=='NZ') q('geo-cont-'+code,'世界地理',name+'主要位於哪一洲？',region,alt, name+'位於'+region+'。',SOURCES.geo,1);
});
const elLabel=r=>r[3]?r[3]+'（'+r[2]+'）':r[2];
ELEMENTS.forEach((r,i)=>{
 const [number,symbol,english,chinese]=r;
 const others=sampleOther(ELEMENTS,i,x=>x[0]!==number,x=>x[1]);
 q('chem-symbol-'+number,'化學知識',elLabel(r)+'的元素符號是？',symbol,others,elLabel(r)+'的元素符號是 '+symbol+'，原子序 '+number+'。',SOURCES.elements,number<=30?1:2);
 const nearby=[number+1,number-1,number+7,number-7,number+2,number-2,number+3].filter(v=>v>=1&&v<=118);
 q('chem-number-'+number,'化學知識','元素 '+symbol+'（'+(chinese||english)+'）的原子序是？',number,nearby,
  '原子序 '+number+' 表示原子核具有 '+number+' 個質子。',SOURCES.elements,number<=20?1:3);
});
VOCABULARY.forEach((r,i)=>{
 const [word,meaning,group]=r;
 const labels={travel:'旅行',animal:'動物',food:'食材',kitchen:'料理',music:'樂器',body:'人體',nature:'自然',tools:'工具',job:'職業',adj:'形容詞',shape:'幾何',time:'時間',home:'家居',place:'場所',weather:'天氣',action:'動作',school:'學用品'};
 const wrong=sampleOther(VOCABULARY,i,x=>x[2]===group,x=>x[1]);
 q('eng-'+word.toLowerCase(),'英語常識','在'+labels[group]+'語境中，英文 '+word+' 的常見中文意思是？',meaning,wrong,word+' 在此語境中意為「'+meaning+'」。');
});
IDIOMS.forEach((r,i)=>{
 const [idiom,meaning,tag]=r;
 const wrong=sampleOther(IDIOMS,i,x=>x[2]!==tag,x=>x[1]);
 q('idiom-'+i,'語文常識','「'+idiom+'」最接近哪個意思？',meaning,wrong,'「'+idiom+'」通常形容'+meaning+'。',SOURCES.language);
});
FACTS.forEach((r,i)=>{
 const [category,prompt,answer,d1,d2,d3,explanation]=r;
 q('fact-'+String(i+1).padStart(3,'0'),category,prompt,answer,[d1,d2,d3],explanation);
});
// SI prefixes: recognized BIPM exact powers, not changing currency or prices.
const PREFIXES=[
 ['quetta','Q',30],['ronna','R',27],['yotta','Y',24],['zetta','Z',21],['exa','E',18],['peta','P',15],['tera','T',12],['giga','G',9],['mega','M',6],['kilo','k',3],['hecto','h',2],['deca','da',1],['deci','d',-1],['centi','c',-2],['milli','m',-3],['micro','µ',-6],['nano','n',-9],['pico','p',-12],['femto','f',-15],['atto','a',-18],['zepto','z',-21],['yocto','y',-24],['ronto','r',-27],['quecto','q',-30]
];
PREFIXES.forEach((r,i)=>{
 const [name,symbol,power]=r;
 const other=sampleOther(PREFIXES,i,x=>x[0]!==name,x=>'10^'+x[2]);
 q('si-power-'+name,'生活科學','SI 單位前綴 '+name+'（'+symbol+'）代表 10 的多少次方？','10^'+power,other,name+' 代表乘以 10^'+power+'。',SOURCES.si,2);
 const symbolOptions=sampleOther(PREFIXES,i,x=>x[0]!==name,x=>x[1]);
 q('si-symbol-'+name,'生活科學','SI 前綴 '+name+'（10^'+power+'）的符號是？',symbol,symbolOptions,'前綴 '+name+'（10^'+power+'）使用符號 '+symbol+'。',SOURCES.si,2);
});
// Computable, finite math tasks across distinct mathematical concepts. No mutable trivia.
function intQ(id,prompt,answer,wrong,explanation){
 const alt=[...new Set([...wrong,answer+1,answer-1,answer+2,answer+3])].filter(x=>Number.isSafeInteger(x)&&x>=0&&x!==answer);
 q('math-'+id,'數學邏輯',prompt,answer,alt,explanation,'',1);
}
const gcd=(a,b)=>b?gcd(b,a%b):a;
for(let i=0;i<16;i++){
 let a=i+7,b=2+(i*3)%11;
 intQ('multiply-'+i,a+' × '+b+' = ？',a*b,[a+b,a*b+a,a*b-b],a+' × '+b+' = '+a*b+'。');
 a=i+4;b=3+(i*5)%9;
 intQ('divide-'+i,a*b+' ÷ '+b+' = ？',a,[a+2,b,a*b],a*b+' 除以 '+b+' 等於 '+a+'。');
 a=(i+4)*20;b=[10,15,20,25,30,35,40,45][i%8];
 intQ('percent-'+i,a+' 的 '+b+'% 是多少？',a*b/100,[a*b/100+10,a*b/100-5,a-b],a+' × '+b+' ÷ 100 = '+a*b/100+'。');
 a=i+3;b=2+i%5;
 intQ('fraction-'+i,'把 '+(a*b)+' 的 '+1+'/'+b+' 算出來，是多少？',a,[a*b,a+b,b],a*b+' ÷ '+b+' = '+a+'。');
 a=i+5;
 intQ('square-'+i,a+' 的平方是多少？',a*a,[a*2,a*a-a,a*a+a],a+'² = '+a*a+'。');
 a=i+6;b=3+i%7;
 intQ('rectangle-'+i,'長方形長 '+a+' 公分、寬 '+b+' 公分，面積是幾平方公分？',a*b,[2*(a+b),a+b,a*b+b],'長 × 寬 = '+a*b+'。');
 a=(i+3)*2;b=4+(i*3)%9;
 intQ('triangle-'+i,'三角形底 '+a+' 公分、高 '+b+' 公分，面積是幾平方公分？',a*b/2,[a*b,a+b,a*b/2+5],'底 × 高 ÷ 2 = '+a*b/2+'。');
 a=i+2;b=i%6+3;
 intQ('arithmetic-'+i,'等差數列 '+[a,a+b,a+2*b,a+3*b].join('、')+' 的下一項？',a+4*b,[a+5*b,a+4*b+1,a+3*b+1],'每項固定增加 '+b+'，下一項為 '+(a+4*b)+'。');
 a=i+2;b=2+i%3;
 intQ('geometric-'+i,'等比數列 '+[a,a*b,a*b*b].join('、')+' 的下一項？',a*b*b*b,[a*b*b+b,a*b*b*a,a*b*b*b+2],'公比為 '+b+'，下一項是 '+a*b*b*b+'。');
 a=i+1;b=(i*7)%60;
 intQ('minutes-'+i,a+' 小時 '+b+' 分鐘等於幾分鐘？',a*60+b,[a*100+b,a*60,b*60+a],a+' × 60 + '+b+' = '+(a*60+b)+' 分鐘。');
 a=i+2;b=5+i%4;
 intQ('unit-'+i,a+' 公尺 '+b+' 公分等於幾公分？',a*100+b,[a*10+b,a*100,a*1000+b],a+' × 100 + '+b+' = '+(a*100+b)+' 公分。');
 a=i+3;b=i%5+2;let c=4+i%7;
 intQ('linear-'+i,'解方程式：'+b+'x + '+c+' = '+(a*b+c)+'，x 是？',a,[a+c,a*b,b],'先減 '+c+' 再除 '+b+'，得到 x = '+a+'。');
 a=2+i%5;b=3+i;let total=a+b;
 q('math-probability-'+i,'數學邏輯','袋內 '+a+' 顆紅球、'+b+' 顆藍球，隨機取一顆為紅球的機率？',
   (a/gcd(a,total))+'/'+(total/gcd(a,total)),
   [(b/gcd(b,total))+'/'+(total/gcd(b,total)), '1/'+total, '1/1','0/1'].filter(x=>x!==(a/gcd(a,total))+'/'+(total/gcd(a,total))),
   '有利情形 '+a+' 顆、全部 '+total+' 顆，機率為 '+a+'/'+total+'。');
 a=(i+2)*6;b=(i+3)*4;
 intQ('gcd-'+i,a+' 與 '+b+' 的最大公因數是？',gcd(a,b),[a,b,gcd(a,b)*2],'依歐幾里得算法，最大公因數為 '+gcd(a,b)+'。');
 a=i+2;b=i+5;
 intQ('lcm-'+i,a+' 與 '+b+' 的最小公倍數是？',a*b/gcd(a,b),[a*b,a+b,Math.max(a,b)],'最小公倍數 = 兩數乘積 ÷ 最大公因數 = '+a*b/gcd(a,b)+'。');
 a=17+i*3;
 intQ('binary-'+i,'二進位 '+a.toString(2)+' 等於十進位多少？',a,[a+2,a-2,a*2],'按二進位各位權重相加得 '+a+'。');
}
export const EXTRA_QUESTIONS=Object.freeze(items);
