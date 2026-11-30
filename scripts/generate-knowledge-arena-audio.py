#!/usr/bin/env python3
"""Render the original Sanmao Academy score and cue sprite (numpy + ffmpeg).
Every musical note is composed here; no third-party samples or recordings.
"""
from pathlib import Path
import json, math, subprocess, tempfile, wave
import numpy as np

RATE = 32000
BEAT = 60 / 80
ROOT = Path(__file__).resolve().parents[1] / "knowledge-arena" / "audio"
ROOT.mkdir(exist_ok=True)
RNG = np.random.default_rng(130)

def note(midi, duration, voice):
    t = np.arange(round(duration * RATE)) / RATE
    f = 440 * 2**((midi - 69) / 12)
    if voice == "felt":
        y = sum(a * np.sin(2*np.pi*f*n*t + .12*n) * np.exp(-t*(1.4+n*.72))
                for n,a in [(1,.76),(2,.25),(3,.12),(4,.06),(5,.025)])
        y += .055 * np.sin(2*np.pi*f*1.003*t) * np.exp(-t*2)
        y += RNG.normal(0,.012,len(t)) * np.exp(-t*45)
        attack,release=.012,.11
    elif voice == "bell":
        y = sum(a*np.sin(2*np.pi*f*n*t)*np.exp(-t*d)
                for n,a,d in [(1,.76,2.8),(2,.25,5),(3.01,.12,7),(4.06,.06,9),(6.12,.03,13)])
        attack,release=.008,.12
    elif voice == "wood":
        y = (np.sin(2*np.pi*f*t) + .27*np.sin(2*np.pi*f*2.004*t)+.12*np.sin(2*np.pi*f*3.8*t))*np.exp(-t*5.6)
        attack,release=.009,.09
    elif voice == "pad":
        y=sum(np.sin(2*np.pi*f*r*t + phase) for r,phase in [(1,0),(1.002,.9),(.998,2.2)])/3
        y += .13*np.sin(4*np.pi*f*t)
        attack,release=.30,.45
    else: # soft pizzicato bass
        y=(.84*np.sin(2*np.pi*f*t)+.23*np.sin(4*np.pi*f*t)+.06*np.sin(6*np.pi*f*t))*np.exp(-t*2.9)
        attack,release=.018,.13
    return y * np.minimum(1,t/attack) * np.minimum(1,np.maximum(0,(duration-t)/release))

def place(buf, start, midi, duration, voice, gain, pan=0, loop=False):
    dry=note(midi,duration,voice)*gain
    stereo=np.stack((dry*math.sqrt((1-pan)/2),dry*math.sqrt((1+pan)/2)),axis=1)
    offset=round(start*RATE)
    if loop:
        idx=(offset+np.arange(len(stereo)))%len(buf)
        buf[idx]+=stereo
    else:
        count=min(len(stereo),len(buf)-offset)
        if count>0:buf[offset:offset+count]+=stereo[:count]

def room(buf, loop):
    out=buf.copy()
    for delay,gain in [(.071,.11),(.113,.09),(.173,.066),(.237,.048),(.337,.032)]:
        amount=round(delay*RATE)
        if loop:out += np.roll(buf[:,::-1],amount,axis=0)*gain
        else:out[amount:] += buf[:-amount,::-1]*gain
    return out

def encode(buf, filename, peak, bitrate):
    buf=buf * (peak/max(np.max(np.abs(buf)),1e-9))
    pcm=np.round(np.clip(buf,-1,1)*32767).astype("<i2")
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/"render.wav"
        with wave.open(str(path),"wb") as out:
            out.setnchannels(2);out.setsampwidth(2);out.setframerate(RATE);out.writeframes(pcm.tobytes())
        subprocess.run(["ffmpeg","-loglevel","error","-y","-i",str(path),"-c:a","libmp3lame","-b:a",bitrate,
                        "-map_metadata","-1",str(ROOT / filename)],check=True)

# "Morning at the Academy": sixteenth-note-free 16-bar chamber miniature in F.
# Tonal harmony, two related phrases, a contrasting middle, and a gentle cadence.
chords=[
 (41,[53,57,60,64]),(38,[53,57,60,65]),(43,[55,58,62,65]),(36,[52,55,58,62]),
 (41,[53,57,60,65]),(34,[50,53,57,60]),(36,[52,55,58,62]),(41,[53,57,60,64]),
 (38,[53,57,60,65]),(33,[52,55,60,64]),(34,[53,58,62,65]),(41,[53,57,60,65]),
 (43,[55,58,62,65]),(36,[52,55,58,62]),(38,[53,57,60,65]),(36,[52,55,58,62])
]
# start beat, pitch, length in beats
melody=[
 [(0,69,1.2),(1.5,72,.6),(2.5,74,.65),(3.5,72,.4)],
 [(0,69,1.6),(2,65,.85),(3,67,.7)],
 [(0,70,.9),(1,69,.8),(2,67,1.55)],
 [(0,64,1.2),(1.5,67,.7),(3,65,.65)],
 [(0,69,.8),(1,72,1.25),(2.5,77,.8)],
 [(0,76,.7),(1,74,.9),(2,72,1.6)],
 [(0,70,.6),(1,67,.95),(2.5,64,.9)],
 [(0,65,2.3),(3,69,.7)],
 [(0,74,1.1),(1.5,72,.6),(2.5,69,1)],
 [(0,67,1.1),(1.5,69,.55),(2.5,72,.8)],
 [(0,74,.8),(1,77,1.25),(2.5,74,.9)],
 [(0,72,1.1),(1.5,69,.8),(3,65,.7)],
 [(0,67,1.3),(1.5,70,.7),(2.5,74,.6)],
 [(0,72,1.1),(1.5,70,.6),(2.5,67,.85)],
 [(0,69,1.1),(1.5,74,.6),(2.5,72,.8)],
 [(0,67,1.4),(1.5,64,.75),(2.5,65,.9)]
]
music=np.zeros((round(16*4*BEAT*RATE),2))
for bar,(bass,notes) in enumerate(chords):
    start=bar*4*BEAT
    place(music,start,bass,2.6,"bass",.19,-.07,True)
    place(music,start+2*BEAT,bass+7,1.5,"bass",.12,.03,True)
    for when,idx in [(0,0),(.75,2),(1.5,1),(2.25,3),(3,2),(3.5,1)]:
        place(music,start+when*BEAT,notes[idx],1.38,"felt",.11 if when==0 else .085,-.32,True)
    for pitch in [notes[1],notes[2],notes[3]]:
        place(music,start,pitch,3.8*BEAT,"pad",.027,.24,True)
    for when,pitch,length in melody[bar]:
        place(music,start+when*BEAT,pitch,min(length*BEAT+.67,2.1),"felt",.18,.16,True)
        if when==0 or (bar%4==0 and when>2):
            place(music,start+when*BEAT+.018,pitch+12,1.3,"bell",.042,.48,True)
encode(room(music,True),"academy-morning.mp3",.76,"80k")

# The answer sounds use their own musical motifs, not a louder copy of one beep.
# 1 correct + 7 streak levels: progressively brighter acoustic-like celeste voicings.
cues={}
def add_cue(name, duration, notes):
    cues[name]=(duration,notes)

for level in range(1,9):
    count=min(level+1,6)
    pitches=[67,72,76,79,84,88]
    shift=0 if level<4 else min(level-3,5)
    spacing=.085 if level<5 else .07
    events=[(i*spacing,pitches[i]+shift,.52,"bell",.29 if i==0 else .23,(-1)**i*.16) for i in range(count)]
    if level>=3:
        events += [(max(0,(count-2)*spacing),60+shift,.66,"felt",.20,-.23),
                   ((count-1)*spacing,64+shift,.72,"felt",.17,.16)]
    if level>=5:
        events += [((count-1)*spacing,p+shift,.88,"felt",.18,pan) for p,pan in [(67,-.4),(72,.05),(76,.4)]]
        events += [((count-1)*spacing+.11,84+shift,.73,"bell",.14,.4)]
    add_cue("correct-"+str(level),1.0 if level<3 else 1.35,events)
add_cue("wrong",.72,[(0,57,.45,"wood",.30,-.15),(.15,52,.48,"wood",.23,.15)])
add_cue("timeout",.76,[(0,60,.35,"felt",.22,0),(.16,55,.5,"wood",.23,.15)])
add_cue("win",2.32,[(i*.12,p,.7,"bell",.25,.22) for i,p in enumerate([65,69,72,77,81,84])] +
        [(.65,p,1.48,"felt",.25,pan) for p,pan in [(53,-.25),(65,-.12),(69,.1),(72,.28),(77,.45)]])
add_cue("loss",1.25,[(0,69,.8,"felt",.23,-.15),(.24,67,.85,"felt",.20,.15),(.48,65,.72,"felt",.19,0)])
add_cue("draw",1.25,[(0,65,.78,"felt",.24,-.15),(.22,69,.85,"bell",.20,.15),(.43,72,.73,"felt",.23,0)])
timeline={};offset=0;parts=[]
for name,(duration,events) in cues.items():
    samples=np.zeros((round((duration+.12)*RATE),2))
    for start,pitch,length,voice,gain,pan in events:place(samples,start,pitch,length,voice,gain,pan)
    samples=room(samples,False)
    samples*=np.minimum(1,np.arange(len(samples))[::-1]/(RATE*.09))[:,None]
    # Normalize individually, but make the higher combo fanfares modestly stronger.
    # The app additionally ducks the music, rather than making effects harsh.
    peak=.53 if name.startswith("correct") else .43
    if name.startswith("correct"):peak=.50+int(name[-1])*.026
    if name=="win":peak=.70
    samples*=peak/max(np.max(np.abs(samples)),1e-9)
    timeline[name]=[round(offset/RATE,5),round(len(samples)/RATE,5)]
    offset+=len(samples);parts.append(samples)
    silence=np.zeros((round(.14*RATE),2));parts.append(silence);offset+=len(silence)
encode(np.concatenate(parts),"academy-cues.mp3",.74,"80k")
(ROOT/"cue-timing.mjs").write_text("// Generated by scripts/generate-knowledge-arena-audio.py.\nexport const CUE_TIMING = Object.freeze("+json.dumps(timeline,ensure_ascii=False,indent=2)+");\n")
print("Original music: 48 seconds; rendered",len(cues),"cues; sprite",round(offset/RATE,2),"seconds")
