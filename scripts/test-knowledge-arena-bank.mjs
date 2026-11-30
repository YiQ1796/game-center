import assert from 'node:assert/strict';
import {QUESTIONS} from '../knowledge-arena/questions.mjs';
import {COUNTRIES,ELEMENTS,VOCABULARY,IDIOMS,FACTS} from '../knowledge-arena/question-data.mjs';

assert.equal(QUESTIONS.length,1317);
assert.equal(new Set(QUESTIONS.map(q=>q.id)).size,QUESTIONS.length);
assert.equal(new Set(QUESTIONS.map(q=>q.prompt.trim())).size,QUESTIONS.length);
const byId=new Map(QUESTIONS.map(q=>[q.id,q]));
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
 const id='fact-'+String(i+1).padStart(3,'0');check(id,answer);assert.equal(byId.get(id).prompt,prompt);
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
console.log('PASS: '+QUESTIONS.length+' 題 ID、題幹、選項及解析檢查；資料表映射；118 元素序列；24 SI 前綴；256 道數學題獨立重算');
