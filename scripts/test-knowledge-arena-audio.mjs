import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AcademyAudio,AnswerSoundTracker,normalizeAudioSettings} from '../knowledge-arena/audio-director.mjs';
import {CUE_TIMING} from '../knowledge-arena/audio/cue-timing.mjs';
assert.deepEqual(normalizeAudioSettings(null),{music:true,effects:true});
assert.deepEqual(normalizeAudioSettings({music:false,effects:true}),{music:false,effects:true});
assert.deepEqual(normalizeAudioSettings({music:0,effects:'false'}),{music:true,effects:true});
assert.equal(Object.keys(CUE_TIMING).length,13);
let end=0;
for(const [name,[offset,duration]] of Object.entries(CUE_TIMING)){
  assert.ok(offset>=end&&duration>0&&duration<=2.5,name);
  end=offset+duration;
}
for(const file of ['academy-morning.mp3','academy-cues.mp3']){
 const bytes=readFileSync(new URL('../knowledge-arena/audio/'+file,import.meta.url));
 assert.ok(bytes.length>10000&&bytes.length<520000,file);
 assert.ok(bytes.subarray(0,3).toString()==='ID3'||(bytes[0]===255&&(bytes[1]&224)===224),file);
}
const tracker=new AnswerSoundTracker();
const v=(phase,index,revision,streak=0,selection=2,winner=null,id='one')=>({phase,index,revision,streaks:[streak,0],selected:[selection,1],correct:2,winner,id});
assert.equal(tracker.observe(v('answer',0,1),0),null);
for(let index=0;index<8;index++){
 const answer=v('answer',index,index*3+1,index);
 const reveal=v('reveal',index,index*3+2,index+1);
 tracker.observe(answer,0);
 assert.equal(tracker.observe(reveal,0),'correct-'+(index+1));
 assert.equal(tracker.observe(reveal,0),null,'duplicate packet');
 assert.equal(tracker.observe(answer,0),null,'stale packet');
 assert.equal(tracker.observe(reveal,0),null,'stale packet cannot retrigger');
}
assert.equal(tracker.observe(v('finished',7,26,8,2,0),0),'win');
assert.equal(tracker.observe(v('finished',7,27,8,2,0),0),null);
tracker.reset();
assert.equal(tracker.observe(v('reveal',5,5,2),0),null,'restored reveal does not replay');
tracker.observe(v('answer',6,6),0);
assert.equal(tracker.observe(v('reveal',6,7,0,null),0),'timeout');
tracker.observe(v('answer',7,8),0);
assert.equal(tracker.observe(v('reveal',7,9,0,1),0),'wrong');
assert.equal(tracker.observe(v('finished',7,10,0,1,1),0),'loss');
assert.equal(tracker.observe(v('answer',0,1,0,2,null,'new'),1),null);
assert.equal(tracker.observe(v('reveal',0,2,3,2,null,'new'),1),'wrong','only local player cue');
assert.equal(tracker.observe(v('finished',0,3,0,2,-1,'new'),1),'draw');

class FakeGain{
 constructor(){this.gain={value:0,cancelScheduledValues(){},setValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){}};}
 connect(){}
}
class FakeSource{
 constructor(){this.stopped=false;}
 connect(){}
 disconnect(){}
 start(...args){this.args=args;}
 stop(){this.stopped=true;}
}
class FakeContext{
 constructor(){this.currentTime=10;this.state='suspended';this.destination={};this.sources=[];}
 createGain(){return new FakeGain();}
 createBufferSource(){const s=new FakeSource();this.sources.push(s);return s;}
 resume(){this.state='running';this.onstatechange?.();return Promise.resolve();}
 async decodeAudioData(bytes){return {duration:bytes.channel==='music'?48:19.78};}
}
const requests=[];
const fetcher=async url=>{requests.push(url);return {ok:true,arrayBuffer:async()=>({channel:url.includes('morning')?'music':'effects'})};};
let time=1000;
const audio=new AcademyAudio({}, {Context:FakeContext,fetcher,clock:()=>time});
const drain=async()=>{for(let i=0;i<25;i++)await Promise.resolve();};
assert.equal(requests.length,0,'no pre-gesture downloads or playback');
audio.unlock();audio.play('correct-1');await drain();
assert.equal(requests.length,2);
assert.equal(audio.musicSource.loop,true);
assert.deepEqual(audio.effectSource.args,[0,...CUE_TIMING['correct-1']],'recent cue can wait for decoding');
const oldEffect=audio.effectSource;
audio.play('correct-8');
assert.equal(oldEffect.stopped,true);
assert.deepEqual(audio.effectSource.args,[0,...CUE_TIMING['correct-8']]);
const background=audio.musicSource;
audio.setSettings({music:false,effects:true});assert.equal(background.stopped,true);assert.equal(audio.musicSource,null);
assert.ok(audio.effectSource);
audio.setSettings({music:true,effects:false});assert.equal(audio.effectSource,null);assert.ok(audio.musicSource);
audio.play('win');assert.equal(audio.effectSource,null);
audio.context.currentTime=12;
audio.setHidden(true);assert.equal(audio.musicSource,null);
audio.setHidden(false);assert.equal(audio.musicSource.args[1],2,'resume loop offset');
audio.setSettings({music:true,effects:true});audio.play('win');audio.clearEffects();assert.equal(audio.effectSource,null);
audio.unlock();await drain();assert.equal(requests.length,2,'no redundant loading');
const muted=new AcademyAudio({music:false,effects:false},{Context:FakeContext,fetcher});
muted.unlock();assert.equal(muted.context,null);
const unsupported=new AcademyAudio({}, {Context:null,fetcher});unsupported.unlock();unsupported.play('win');
const failed=new AcademyAudio({}, {Context:FakeContext,fetcher:async()=>({ok:false})});failed.unlock();await drain();assert.equal(failed.musicSource,null);failed.play('correct-1');
console.log('PASS: original sound assets, 8 combo levels, local seat, loss/draw/win, duplicate/stale view and reconnect protection, unlock, mute independence, hidden tab, delayed load and unavailable audio.');
