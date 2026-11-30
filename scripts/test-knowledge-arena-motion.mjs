import assert from 'node:assert/strict';
import {SKINS} from '../knowledge-arena/skins.mjs';
import {AVATAR_RIGS,MOTIONS,ART_WIDTH,ART_HEIGHT,mirroredForSide,sampleMesh,THROW_RELEASE_MS,FLY_HIT_MS,DROP_HIT_MS} from '../knowledge-arena/avatar-motion.mjs';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
assert.deepEqual(Object.keys(AVATAR_RIGS).sort(),SKINS.map(s=>s.id).sort());
assert.equal(Object.keys(MOTIONS).length,13);
for(const skin of SKINS){
  const {id}=skin,r=AVATAR_RIGS[id];
  assert.ok(r.hand.x>=0&&r.hand.x<=ART_WIDTH&&r.hand.y>=0&&r.hand.y<=ART_HEIGHT);
  assert.notEqual(mirroredForSide(id,1),mirroredForSide(id,-1));
  for(const [clip,frames] of Object.entries(MOTIONS)){
    const end=frames.at(-1).time;assert.ok(end<3000,'motion must complete inside reveal');
    assert.equal(distance(sampleMesh(id,clip,0).anchors.hand,r.hand),0);
    assert.equal(distance(sampleMesh(id,clip,end).anchors.hand,r.hand),0);
    for(const {time} of frames){
      const sample=sampleMesh(id,clip,time);
      assert.ok(sample.factor>.2,skin.id+' '+clip+' excessively folded');
      assert.ok(sample.vertices.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=-96&&p.x<=496&&p.y>=-96&&p.y<=608),skin.id+' '+clip+' clipped atlas');
    }
  }
  for(const clip of ['throw','lob','flick','roll']){
    const windup=sampleMesh(id,clip,350).anchors,release=sampleMesh(id,clip,THROW_RELEASE_MS).anchors;
    assert.ok(distance(windup.hand,release.hand)>18,id+' '+clip+' wrist not moving');
    assert.ok(r.side*(release.hand.x-r.hand.x)>15,id+' '+clip+' not releasing toward opponent');
    assert.ok(distance(windup.hand,release.hand)>distance(windup.shoulder,release.shoulder)+7,'whole-body motion masquerading as a throw');
  }
  const guard=sampleMesh(id,'bonk',500).anchors,impact=sampleMesh(id,'bonk',885).anchors;
  assert.ok(distance(guard.hand,r.hand)>8,id+' guarding limb stationary');
  assert.ok(impact.head.y>guard.head.y+7,id+' no duck after pot contact');
  assert.ok(FLY_HIT_MS<3000&&DROP_HIT_MS<3000);
}
console.log('PASS: eight costume-specific rigs, 13 keyed movements, real shoulder/wrist separation, guarded pot impact, geometry bounds, mirrored release, and complete recovery');
