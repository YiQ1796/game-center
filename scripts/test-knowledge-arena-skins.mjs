import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {SKINS,DEFAULT_SKIN,WIN_REWARD,getSkin,normalizeInventory,selectSkin,resultReward} from '../knowledge-arena/skins.mjs';

assert.equal(SKINS.length,8);assert.equal(new Set(SKINS.map(s=>s.id)).size,8);
assert.equal(SKINS.filter(s=>s.price===0).length,2);
const base={balance:1000,wins:3,history:[{id:'old'}],transactions:{old:{settled:true,fee:40}}};
const migrated=normalizeInventory(base);
assert.equal(migrated.balance,1000);assert.equal(migrated.wins,3);
assert.deepEqual(migrated.history,base.history);assert.deepEqual(migrated.transactions,base.transactions);
assert.deepEqual(migrated.ownedSkins,['classic','scholar']);assert.equal(migrated.equippedSkin,DEFAULT_SKIN);
const purchase=selectSkin(migrated,'ranger');
assert.ok(purchase.ok&&purchase.purchased);assert.equal(purchase.wallet.balance,640);assert.equal(purchase.wallet.equippedSkin,'ranger');
assert.equal(base.balance,1000);
const repeat=selectSkin(purchase.wallet,'ranger');assert.ok(repeat.ok&&!repeat.purchased);assert.equal(repeat.wallet.balance,640);
const swap=selectSkin(repeat.wallet,'classic');assert.equal(swap.wallet.equippedSkin,'classic');assert.equal(swap.wallet.balance,640);
assert.ok(!selectSkin({...migrated,balance:0},'ranger').ok);assert.ok(!selectSkin(migrated,'unknown').ok);
assert.equal(normalizeInventory({...base,equippedSkin:'archmage'}).equippedSkin,'scholar');
assert.equal(getSkin('https://evil.invalid').id,'scholar');
assert.equal(resultReward('win'),WIN_REWARD);assert.equal(resultReward('draw'),0);assert.equal(resultReward('loss'),0);
for(const skin of SKINS){
 const file=resolve('knowledge-arena',skin.asset);
 assert.ok(existsSync(file),skin.id+' asset missing');
 const img=readFileSync(file);
 assert.equal(img.toString('ascii',0,4),'RIFF');assert.equal(img.toString('ascii',8,12),'WEBP');
 if(skin.sheet){assert.equal(img.toString('ascii',12,16),'VP8X');assert.equal(img.readUIntLE(24,3)+1,2400);assert.equal(img.readUIntLE(27,3)+1,240);}
}
console.log('PASS: 八款完整角色素材、六格動作圖尺寸、舊錢包遷移、兩款免費、扣幣解鎖、防重複購買、免費切換、非法造型回退與勝利獎勵');
