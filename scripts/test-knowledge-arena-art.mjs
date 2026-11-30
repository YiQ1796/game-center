import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TAUNT_PROPS,tauntPropUrl} from '../knowledge-arena/taunt-props.mjs';
import {streakLevel} from '../knowledge-arena/victory-effects.mjs';
import {TauntEffects} from '../knowledge-arena/taunt-effects.mjs';
const root='knowledge-arena/';
for(const filename of ['index.html','app.mjs','core.mjs','game.css','result-summary.mjs']){
 const source=readFileSync(root+filename,'utf8');
 // No browser/OS pictographs. Ordinary arrows and typographic checkmarks are not emojis.
 assert.doesNotMatch(source,/[\u{1F300}-\u{1FAFF}\u231B\u2694\u26A1\u265F\uFE0F]/u,filename+' contains emoji');
}
const icons=['coin','books','quills','cap','dialogue','double','laurel','drop','clock','trophy','handshake','notebook','desk','spark','ink','letter'];
for(const name of icons){
 const img=readFileSync(root+'art/ui-'+name+'.webp');
 assert.equal(img.toString('ascii',0,4),'RIFF');
 assert.equal(img.toString('ascii',8,12),'WEBP');
 assert.equal(img.toString('ascii',12,16),'VP8X');
 assert.equal(img.readUIntLE(24,3)+1,160);
 assert.equal(img.readUIntLE(27,3)+1,160);
 assert.ok(img[20]&0x10,'icon alpha missing');
}
assert.equal(readFileSync(root+'art/academy-hall.webp').toString('ascii',8,12),'WEBP');
const layer={dataset:{},replaceChildren(){}};
const director=new TauntEffects(layer,[]);
director.sync({id:'game',index:0,phase:'answer'});director.launch(1,0);
assert.equal(layer.dataset.tauntSeat,'1');
director.sync({id:'game',index:0,phase:'answer'});
assert.equal(layer.dataset.tauntSeat,'1');
director.sync({id:'game',index:0,phase:'reveal'});assert.equal(layer.dataset.tauntSeat,undefined);
director.launch(0,1);assert.equal(layer.dataset.tauntSeat,'0');director.reset();assert.equal(layer.dataset.tauntSeat,undefined);
console.log('PASS: 16 illustrated transparent UI assets, reading hall, no OS emoji, taunt sync/cleanup');

for(const filename of ['engraved-corner','verdict-correct','verdict-wrong','verdict-timeout']) assert.match(readFileSync(root+'art/'+filename+'.svg','utf8'),/<svg[^>]+viewBox=/);
console.log('PASS: locally authored vector O/X/clock seals and hand-engraved frame ornament');

assert.equal(TAUNT_PROPS.length,8);assert.equal(new Set(TAUNT_PROPS.map(p=>p.id)).size,8);
for(const prop of TAUNT_PROPS){assert.ok(prop.label&&prop.line&&prop.reply&&prop.hit);assert.match(readFileSync(root+tauntPropUrl(prop),'utf8'),/<svg[^>]+viewBox=/);}
assert.match(readFileSync(root+'art/combo-flame.svg','utf8'),/<svg[^>]+viewBox=/);
assert.deepEqual([0,1,2,3,4,5,6,7,8].map(streakLevel),[0,1,2,3,3,4,4,4,4]);
console.log('PASS: eight locally authored SVG taunt props and four progressively stronger combo tiers');
