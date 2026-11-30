import {CUE_TIMING} from './audio/cue-timing.mjs?v=130';

export const AUDIO_SETTINGS_KEY='sanmao:knowledge:audio:v1';
export function normalizeAudioSettings(value){
  return {music:value?.music!==false,effects:value?.effects!==false};
}

// Only authoritative phase changes produce sounds. No cue on reconnect/reload
// snapshots, repeated packets, cosmetic rerenders or the opponent's answers.
export class AnswerSoundTracker{
  constructor(){this.reset();}
  reset(){this.previous=null;}
  observe(view,seat){
    if(!view)return null;
    const previous=this.previous;
    if(previous?.id===view.id&&view.revision<previous.revision)return null;
    this.previous={id:view.id,index:view.index,phase:view.phase,revision:view.revision};
    if(previous?.id!==view.id)return null;
    if(view.phase==='reveal'&&previous.phase==='answer'&&previous.index===view.index){
      if(view.selected[seat]===null)return 'timeout';
      if(view.selected[seat]!==view.correct)return 'wrong';
      return 'correct-'+Math.max(1,Math.min(8,Math.trunc(view.streaks[seat])||1));
    }
    if(view.phase==='finished'&&previous.phase!=='finished'){
      return view.winner===-1?'draw':view.winner===seat?'win':'loss';
    }
    return null;
  }
}

const ASSETS={music:'./audio/academy-morning.mp3?v=130',effects:'./audio/academy-cues.mp3?v=130'};
const MUSIC_VOLUME=.26,EFFECT_VOLUME=.57;
export class AcademyAudio{
  constructor(settings,{Context=globalThis.AudioContext||globalThis.webkitAudioContext,fetcher=globalThis.fetch?.bind(globalThis),clock=Date.now}={}){
    this.settings=normalizeAudioSettings(settings);
    this.Context=Context;this.fetcher=fetcher;this.clock=clock;
    this.context=null;this.buffers={};this.loading={};this.loadErrors={};this.hidden=false;
    this.musicSource=null;this.effectSource=null;this.musicOffset=0;this.musicStarted=0;this.pending=null;
  }
  // Call within a click/touch or keyboard gesture, including iOS Safari.
  // A failed/blocked audio device may never prevent gameplay.
  unlock(){
    if(this.hidden||(!this.settings.music&&!this.settings.effects)||!this.Context||!this.fetcher)return;
    try{
      if(!this.context){
        this.context=new this.Context();
        this.musicGain=this.context.createGain();this.musicGain.gain.value=MUSIC_VOLUME;
        this.effectGain=this.context.createGain();this.effectGain.gain.value=EFFECT_VOLUME;
        this.musicGain.connect(this.context.destination);this.effectGain.connect(this.context.destination);
        this.context.onstatechange=()=>{if(this.context.state==='running')this.refresh();};
      }
      if(this.context.state!=='running')Promise.resolve(this.context.resume()).then(()=>this.refresh()).catch(()=>{});
      this.refresh();
    }catch{/* Audio unavailable; the match continues normally. */}
  }
  load(channel){
    if(!this.context||this.buffers[channel]||this.loading[channel])return;
    const context=this.context;
    this.loading[channel]=Promise.resolve().then(()=>this.fetcher(ASSETS[channel]))
      .then(response=>{if(!response.ok)throw Error('audio asset unavailable');return response.arrayBuffer();})
      .then(bytes=>context.decodeAudioData(bytes))
      .then(buffer=>{
        this.buffers[channel]=buffer;delete this.loadErrors[channel];
        this.startMusic();
        if(channel==='effects'&&this.pending){
          const cue=this.pending;this.pending=null;
          if(this.clock()-cue.at<1000)this.play(cue.name);
        }
      }).catch(error=>{this.loadErrors[channel]=String(error);/* Retry on the next user gesture. */})
      .finally(()=>{delete this.loading[channel];});
  }
  refresh(){
    if(this.hidden||!this.context)return;
    for(const channel of ['music','effects'])if(this.settings[channel])this.load(channel);
    this.startMusic();
    if(this.pending&&this.buffers.effects&&this.context.state==='running'){
      const cue=this.pending;this.pending=null;if(this.clock()-cue.at<1000)this.play(cue.name);
    }
  }
  setSettings(settings){
    this.settings=normalizeAudioSettings(settings);
    if(!this.settings.music)this.stopMusic();
    if(!this.settings.effects){this.pending=null;this.stopEffect();}
    this.refresh();
  }
  setHidden(hidden){
    this.hidden=Boolean(hidden);
    if(this.hidden){this.pending=null;this.stopEffect();this.stopMusic();}
    else this.refresh();
  }
  startMusic(){
    if(this.hidden||!this.settings.music||!this.buffers.music||this.musicSource||this.context?.state!=='running')return;
    try{
      const source=this.context.createBufferSource();source.buffer=this.buffers.music;source.loop=true;
      source.connect(this.musicGain);
      const now=this.context.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);this.musicGain.gain.setValueAtTime(0,now);
      this.musicGain.gain.linearRampToValueAtTime(this.effectSource?MUSIC_VOLUME*.5:MUSIC_VOLUME,now+.22);
      source.start(0,this.musicOffset%source.buffer.duration);
      this.musicSource=source;this.musicStarted=now;
    }catch(error){this.loadErrors.playback=String(error);/* Audio never interrupts a match. */}
  }
  stopMusic(){
    if(!this.musicSource)return;
    this.musicOffset=(this.musicOffset+Math.max(0,this.context.currentTime-this.musicStarted))%this.buffers.music.duration;
    try{this.musicSource.stop();this.musicSource.disconnect();}catch{}
    this.musicSource=null;
  }
  stopEffect(){
    if(this.effectSource){
      const source=this.effectSource;this.effectSource=null;
      try{source.stop();source.disconnect();}catch{}
    }
    this.restoreMusicVolume();
  }
  clearEffects(){this.pending=null;this.stopEffect();}
  restoreMusicVolume(){
    if(!this.context||!this.musicSource)return;
    const gain=this.musicGain.gain,now=this.context.currentTime;
    gain.cancelScheduledValues(now);gain.setTargetAtTime(MUSIC_VOLUME,now,.16);
  }
  play(name){
    if(!CUE_TIMING[name]||this.hidden||!this.settings.effects||!this.context)return;
    if(!this.buffers.effects||this.context.state!=='running'){this.pending={name,at:this.clock()};return;}
    try{
      this.stopEffect();
      const source=this.context.createBufferSource();source.buffer=this.buffers.effects;
      const [offset,duration]=CUE_TIMING[name];
      if(offset+duration>source.buffer.duration+.02)return;
      source.connect(this.effectGain);this.effectSource=source;
      source.onended=()=>{
        try{source.disconnect();}catch{}
        if(this.effectSource===source){this.effectSource=null;this.restoreMusicVolume();}
      };
      if(this.musicSource){
        const gain=this.musicGain.gain,now=this.context.currentTime;
        gain.cancelScheduledValues(now);gain.setTargetAtTime(MUSIC_VOLUME*.47,now,.035);
      }
      source.start(0,offset,duration);
    }catch{this.stopEffect();}
  }
}
