// Articulated, texture-preserving 2-D animation of the original 400×512 illustrations.
// The mesh contains the whole figure, so arm movements cannot leave a hole in its clothing.
export const ART_WIDTH=400, ART_HEIGHT=512;
const PAD=96, STEP=24, FRAME_MS=1000/30;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const smooth=(a,b,n)=>{let t=clamp((n-a)/(b-a),0,1);return t*t*(3-2*t);};
const lerp=(a,b,t)=>a+(b-a)*t;
const point=(x,y)=>({x,y});
const rig=(side,shoulder,elbow,hand,head,neck,top,bottom,armBoundary)=>Object.freeze(
  {side,shoulder:point(...shoulder),elbow:point(...elbow),hand:point(...hand),head:point(...head),
    neck:point(...neck),top,bottom,armBoundary:Object.freeze(armBoundary.map(([y,x])=>Object.freeze({y,x})))});
// Landmarks are hand-traced against each actual costume (including the held instrument).
// The boundary follows the outline between the arm and face/robe, not a generic rectangle.
export const AVATAR_RIGS=Object.freeze({
  classic:rig(-1,[129,258],[91,309],[79,258],[190,89],[190,232],195,337,[[195,81],[220,94],[247,115],[276,130],[310,123],[337,101]]),
  scholar:rig(-1,[135,253],[83,344],[69,241],[190,85],[192,227],194,384,[[194,79],[220,95],[248,115],[282,131],[335,127],[384,104]]),
  staff:rig(-1,[150,267],[108,327],[97,282],[193,87],[195,236],178,357,[[178,72],[205,99],[237,120],[266,139],[304,154],[357,103]]),
  mage:rig(-1,[134,253],[102,305],[81,259],[188,86],[191,229],168,332,[[168,63],[195,97],[226,100],[252,117],[289,134],[332,109]]),
  ranger:rig(-1,[143,253],[107,309],[79,248],[192,88],[190,230],169,333,[[169,72],[198,97],[225,103],[251,121],[285,141],[333,111]]),
  guardian:rig(-1,[137,246],[88,298],[58,224],[190,86],[191,231],177,332,[[177,70],[205,89],[233,105],[259,127],[288,145],[332,112]]),
  shadow:rig(1,[277,251],[323,312],[333,257],[191,85],[195,227],187,350,[[187,311],[208,293],[236,286],[264,277],[303,270],[350,298]]),
  archmage:rig(1,[267,254],[327,312],[353,211],[200,103],[194,235],188,358,[[188,318],[210,299],[241,279],[278,265],[319,281],[358,307]])
});
export const getRig=id=>AVATAR_RIGS[id]||AVATAR_RIGS.scholar;
export const mirroredForSide=(id,direction)=>getRig(id).side!==direction;
const zero=Object.freeze({swing:0,bend:0,reach:0,lift:0,head:0,lean:0,crouch:0,hop:0,feet:0,tail:0});
const frame=(time,values={})=>Object.freeze({time,pose:Object.freeze({...zero,...values})});
const clip=(...frames)=>Object.freeze(frames);
// Millisecond keyframes. Release and impact are explicitly aligned with prop flight.
export const THROW_RELEASE_MS=480, FLY_HIT_MS=1170, DROP_HIT_MS=750, CHEER_HIT_MS=730;
export const MOTIONS=Object.freeze({
  throw:clip(frame(0),frame(180,{swing:24,bend:12,reach:-7,head:3,lean:-9,crouch:8}),
    frame(350,{swing:-43,bend:-12,reach:8,lift:-9,head:-3,lean:-12,crouch:3}),
    frame(480,{swing:-14,bend:9,reach:66,lift:-16,head:5,lean:16,hop:9,tail:-10}),
    frame(660,{swing:38,bend:14,reach:31,lift:5,head:8,lean:18,tail:10}),
    frame(880,{swing:10,bend:3,reach:8,head:3,lean:5}),frame(1160)),
  lob:clip(frame(0),frame(180,{swing:26,bend:12,head:3,lean:-10,crouch:10}),
    frame(350,{swing:-45,bend:-10,reach:13,lift:-11,head:-6,lean:-9}),
    frame(480,{swing:-26,bend:10,reach:53,lift:-19,head:6,lean:14,hop:12,tail:-8}),
    frame(690,{swing:44,bend:15,reach:23,lean:17,head:7,crouch:6}),
    frame(940,{swing:12,reach:8,lean:6}),frame(1240)),
  flick:clip(frame(0),frame(180,{swing:-16,bend:20,reach:-8,head:-4,lean:-7}),
    frame(350,{swing:-28,bend:-19,reach:10,lift:-13,head:-2}),
    frame(480,{swing:-8,bend:23,reach:60,lift:-6,head:5,lean:14,tail:8}),
    frame(630,{swing:17,bend:6,reach:24,lean:8}),frame(980)),
  roll:clip(frame(0),frame(180,{swing:-18,bend:-8,reach:5,crouch:9,head:-3}),
    frame(350,{swing:-10,bend:9,reach:-12,crouch:17,head:4,lean:-9}),
    frame(480,{swing:27,bend:6,reach:64,lift:25,crouch:18,head:6,lean:14}),
    frame(710,{swing:15,reach:19,crouch:8,lean:8}),frame(1040)),
  pointUp:clip(frame(0),frame(190,{swing:-40,bend:-13,reach:11,lift:-12,head:-4,lean:-5}),
    frame(430,{swing:-52,bend:-6,reach:22,lift:-17,head:-6,hop:6,tail:8}),
    frame(690,{swing:-21,bend:9,reach:17,head:3,lean:8}),frame(1140)),
  receive:clip(frame(0),frame(650,{head:-3,lean:-4,swing:-8}),
    frame(940,{swing:-26,bend:-9,reach:20,head:-7,crouch:6}),
    frame(1170,{swing:-37,bend:-15,reach:28,head:-9,crouch:9,lean:-7}),
    frame(1310,{swing:24,bend:10,reach:8,head:12,crouch:27,lean:-24,tail:17}),
    frame(1510,{swing:-16,bend:-4,reach:9,head:-7,crouch:11,lean:10}),
    frame(1810)),
  bookHit:clip(frame(0),frame(680,{head:-6,lean:-4,swing:-8}),frame(930,{swing:-38,bend:-13,reach:10,lift:-8,head:-9,crouch:14}),
    frame(1170,{swing:-40,bend:-16,reach:16,lift:-9,crouch:12,head:-7}),
    frame(1300,{head:11,crouch:42,lean:-20,swing:30,bend:13,tail:-15}),
    frame(1530,{head:-7,crouch:16,lean:8,swing:-12}),frame(1870)),
  bonk:clip(frame(0),frame(220,{head:-6,lean:-4,swing:-16}),
    frame(500,{swing:-48,bend:-12,reach:14,lift:-17,head:-10,crouch:8}),
    frame(750,{swing:-48,bend:-14,reach:13,lift:-18,head:-10,crouch:8}),
    frame(885,{head:14,crouch:48,lean:-19,swing:25,bend:16,tail:16}),
    frame(1110,{head:-9,crouch:15,lean:10,swing:-26,bend:-8}),
    frame(1450,{head:3,crouch:6,lean:-4}),frame(1780)),
  slip:clip(frame(0),frame(680,{head:3,lean:-4,swing:12}),
    frame(1040,{swing:-21,bend:-8,reach:12,head:4,feet:8}),
    frame(1170,{swing:-22,bend:-8,reach:12,head:6,feet:12}),
    frame(1350,{swing:-49,bend:-14,reach:38,head:-13,lean:-48,crouch:21,feet:27,tail:-17}),
    frame(1520,{swing:35,bend:15,reach:26,head:11,lean:32,crouch:8,feet:-12,tail:18}),
    frame(1750,{head:-4,lean:-11,crouch:13,feet:5}),frame(2070)),
  celebrate:clip(frame(0),frame(180,{swing:12,bend:8,crouch:10,head:4}),
    frame(410,{swing:-53,bend:-9,reach:29,lift:-15,hop:25,head:-6,tail:12}),
    frame(730,{swing:-24,bend:10,reach:52,lift:-9,hop:19,head:6,lean:10}),
    frame(960,{swing:-39,bend:6,reach:22,hop:7,head:-4,tail:-12}),
    frame(1320)),
  cheer:clip(frame(0),frame(200,{swing:16,bend:10,crouch:10,head:4}),
    frame(440,{swing:-52,bend:-11,reach:20,lift:-17,hop:30,head:-6,tail:11}),
    frame(730,{swing:-35,bend:12,reach:44,lift:-15,hop:23,head:5,lean:6}),
    frame(990,{swing:-29,bend:-6,reach:23,hop:10,head:-3}),frame(1360)),
  dejected:clip(frame(0),frame(280,{head:11,lean:-6,crouch:13,swing:9}),
    frame(650,{head:21,lean:-10,crouch:29,swing:22,bend:9,tail:-10}),
    frame(1120,{head:18,lean:-8,crouch:24,swing:19,bend:6,tail:-8}),frame(1700)),
  clock:clip(frame(0),frame(220,{swing:-16,bend:-10,head:-5}),
    frame(500,{swing:-32,bend:-14,reach:10,lift:-12,head:-8,crouch:6}),
    frame(750,{swing:-32,bend:-14,reach:10,lift:-12,head:-8,crouch:6}),
    frame(900,{swing:29,bend:10,crouch:35,head:13,lean:-9}),
    frame(1310,{swing:14,crouch:17,head:7,lean:-4}),frame(1800))
});
export function poseAt(name,ms){
  const frames=MOTIONS[name];if(!frames)return zero;
  if(ms<=0)return frames[0].pose;
  if(ms>=frames.at(-1).time)return frames.at(-1).pose;
  const end=frames.findIndex(f=>f.time>=ms),a=frames[end-1],b=frames[end];
  const t=smooth(0,1,(ms-a.time)/(b.time-a.time));
  return Object.fromEntries(Object.keys(zero).map(k=>[k,lerp(a.pose[k],b.pose[k],t)]));
}
function boundaryAt(r,y){
  const points=r.armBoundary;
  if(y<=points[0].y)return points[0].x;
  for(let i=1;i<points.length;i++)if(y<=points[i].y){
    const a=points[i-1],b=points[i];return lerp(a.x,b.x,(y-a.y)/(b.y-a.y));
  }
  return points.at(-1).x;
}
function rotate(x,y,cx,cy,degrees){
  const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a),dx=x-cx,dy=y-cy;
  return {x:cx+c*dx-s*dy,y:cy+s*dx+c*dy};
}
// Shoulder and forearm have independent influences. All other pixels retain their original
// texture, and the neck/hips taper smoothly instead of detaching the arm or shaking a flat cutout.
export function deformPoint(r,p,pose){
  const {x,y}=p,{side,shoulder,elbow,neck}=r;
  const out=side*(x-boundaryAt(r,y));
  const armWeight=smooth(-31,15,out)*smooth(r.top-18,r.top+22,y)*(1-smooth(r.bottom-21,r.bottom+31,y));
  const wristWeight=armWeight*smooth(-7,44,side*(x-shoulder.x));
  const upper=rotate(x,y,shoulder.x,shoulder.y,pose.swing*side);
  const pivot=rotate(elbow.x,elbow.y,shoulder.x,shoulder.y,pose.swing*side);
  const bent=rotate(upper.x,upper.y,pivot.x,pivot.y,pose.bend*side);
  let xx=x+(upper.x-x)*armWeight+(bent.x-upper.x)*wristWeight+pose.reach*side*wristWeight;
  let yy=y+(upper.y-y)*armWeight+(bent.y-upper.y)*wristWeight+pose.lift*wristWeight;
  const headWeight=(1-smooth(neck.y-27,neck.y+39,y))*(1-armWeight);
  const tilted=rotate(x,y,neck.x,neck.y,pose.head*side);
  xx+=(tilted.x-x)*headWeight;yy+=(tilted.y-y)*headWeight;
  const bodyWeight=1-smooth(325,490,y);
  xx+=pose.lean*side*bodyWeight;
  yy+=pose.crouch*bodyWeight-pose.hop;
  xx+=pose.feet*(x<200?-1:1)*smooth(386,490,y);
  const tailWeight=smooth(35,115,-side*(x-200))*smooth(330,385,y)*(1-smooth(455,490,y));
  xx+=pose.tail*.6*tailWeight*side;yy+=pose.tail*tailWeight;
  return {x:xx,y:yy};
}
function axis(max){const arr=[];for(let i=0;i<max;i+=STEP)arr.push(i);arr.push(max);return arr;}
const xs=axis(ART_WIDTH),ys=axis(ART_HEIGHT);
const vertices=ys.flatMap(y=>xs.map(x=>point(x,y)));
const triangles=[];
for(let row=0;row<ys.length-1;row++)for(let col=0;col<xs.length-1;col++){
  const a=row*xs.length+col,b=a+1,c=a+xs.length,d=c+1;
  triangles.push([a,b,c],[b,d,c]);
}
const twiceArea=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const sourceAreas=triangles.map(t=>twiceArea(...t.map(i=>vertices[i])));
const blendPoint=(p,q,f)=>point(lerp(p.x,q.x,f),lerp(p.y,q.y,f));
function isSafe(dest){
  return dest.every(p=>p.x>=-PAD+1&&p.x<=ART_WIDTH+PAD-1&&p.y>=-PAD+1&&p.y<=ART_HEIGHT+PAD-1)
    &&triangles.every(([a,b,c],i)=>twiceArea(dest[a],dest[b],dest[c])>sourceAreas[i]*.075);
}
// Safety constraint: disallow inverted triangles at seams even on unusual costumes.
export function sampleMesh(id,name,ms){
  const r=getRig(id),pose=poseAt(name,ms),raw=vertices.map(p=>deformPoint(r,p,pose));
  let factor=1,dest=raw;
  if(!isSafe(raw)){
    let lo=0,hi=1;
    for(let i=0;i<9;i++){const mid=(lo+hi)/2;if(isSafe(vertices.map((p,n)=>blendPoint(p,raw[n],mid))))lo=mid;else hi=mid;}
    factor=lo;dest=vertices.map((p,n)=>blendPoint(p,raw[n],factor));
  }
  const anchor=p=>blendPoint(p,deformPoint(r,p,pose),factor);
  return {vertices:dest,factor,neutral:Object.values(pose).every(v=>v===0),anchors:{hand:anchor(r.hand),elbow:anchor(r.elbow),shoulder:anchor(r.shoulder),
    head:anchor(r.head),neck:anchor(r.neck),top:anchor({x:r.head.x,y:12}),foot:anchor({x:200,y:475})}};
}
export function anchorAt(id,name,ms,level){return sampleMesh(id,name,ms).anchors[level]||getRig(id).head;}
export const MESH_VERTEX_COUNT=vertices.length,MESH_TRIANGLE_COUNT=triangles.length;

const images=new Map(),meshCache=new Map();
function texture(src){
  if(!images.has(src)){const im=new Image();im.src=src;images.set(src,im);}
  return images.get(src);
}
export function preloadAvatarArt(skins){
  if(typeof Image==='function')for(const skin of skins)texture(skin.asset);
}
function visibleTriangles(image){
  if(meshCache.has(image))return meshCache.get(image);
  const canvas=document.createElement('canvas');canvas.width=ART_WIDTH;canvas.height=ART_HEIGHT;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,ART_WIDTH,ART_HEIGHT);
  const {data}=ctx.getImageData(0,0,ART_WIDTH,ART_HEIGHT),active=[];
  for(const t of triangles){
    const p=t.map(i=>vertices[i]),left=Math.min(...p.map(q=>q.x)),top=Math.min(...p.map(q=>q.y)),
      right=Math.max(...p.map(q=>q.x)),bottom=Math.max(...p.map(q=>q.y));
    let opaque=false;
    for(let y=top;y<bottom&&!opaque;y++)for(let x=left;x<right;x++)if(data[(y*ART_WIDTH+x)*4+3]>0){opaque=true;break;}
    if(opaque)active.push({t,p,left,top,width:right-left,height:bottom-top});
  }
  meshCache.set(image,active);return active;
}
function affine(s,d){
  const [a,b,c]=s,[u,v,w]=d,den=twiceArea(a,b,c);
  const x1=b.x-a.x,x2=c.x-a.x,y1=b.y-a.y,y2=c.y-a.y;
  const m11=((v.x-u.x)*y2-(w.x-u.x)*y1)/den,m21=((v.y-u.y)*y2-(w.y-u.y)*y1)/den,
    m12=((w.x-u.x)*x1-(v.x-u.x)*x2)/den,m22=((w.y-u.y)*x1-(v.y-u.y)*x2)/den;
  return [m11,m21,m12,m22,u.x-m11*a.x-m12*a.y+PAD,u.y-m21*a.x-m22*a.y+PAD];
}
function expanded(p,c){
  // Half-pixel overlap prevents transparent hairline seams on adjacent affine triangles.
  const dx=p.x-c.x,dy=p.y-c.y,dist=Math.hypot(dx,dy)||1;
  return {x:p.x+dx/dist*.68+PAD,y:p.y+dy/dist*.68+PAD};
}
function paintMesh(ctx,image,sample){
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,ART_WIDTH+2*PAD,ART_HEIGHT+2*PAD);
  if(sample.neutral){ctx.drawImage(image,PAD,PAD,ART_WIDTH,ART_HEIGHT);return;}
  const active=visibleTriangles(image);
  for(const item of active){
    const d=item.t.map(i=>sample.vertices[i]),center={x:(d[0].x+d[1].x+d[2].x)/3,y:(d[0].y+d[1].y+d[2].y)/3};
    const p=d.map(q=>expanded(q,center));
    ctx.save();ctx.beginPath();ctx.moveTo(p[0].x,p[0].y);ctx.lineTo(p[1].x,p[1].y);ctx.lineTo(p[2].x,p[2].y);ctx.closePath();ctx.clip();
    ctx.setTransform(...affine(item.p,d));
    // Expand the source crop by a pixel as well; padding only is never drawn.
    const sx=Math.max(0,item.left-1),sy=Math.max(0,item.top-1),sw=Math.min(ART_WIDTH-sx,item.width+2),sh=Math.min(ART_HEIGHT-sy,item.height+2);
    ctx.drawImage(image,sx,sy,sw,sh,sx,sy,sw,sh);ctx.restore();
  }
}
// Position a landmark in the actual centered, aspect-fitted illustration, not a
// guessed percentage of the scoreboard. CSS mirroring points the moving hand at the rival.
export function screenAnchor(art,bounds,level='head',name='',ms=0){
  const r=art.getBoundingClientRect(),scale=Math.min(r.width/ART_WIDTH,r.height/ART_HEIGHT);
  const anchor=anchorAt(art.dataset.skin,name,ms,level),flip=art.dataset.facing==='mirrored';
  return {x:r.left+(r.width-ART_WIDTH*scale)/2+(flip?ART_WIDTH-anchor.x:anchor.x)*scale-bounds.left,
    y:r.top+(r.height-ART_HEIGHT*scale)/2+anchor.y*scale-bounds.top};
}
export class AvatarMotion{
  constructor(art,src){this.art=art;this.image=texture(src);this.canvas=null;this.raf=0;this.running=false;}
  play(name,start=performance.now()){
    this.stop();this.name=name;this.start=start;this.running=true;this.last=-Infinity;
    this.art.classList.add('rig-active');this.art.dataset.motion=name;delete this.art.dataset.motionFinished;
    const step=now=>{
      if(!this.running)return;
      const elapsed=now-this.start;
      if(elapsed>=MOTIONS[name].at(-1).time+45){this.stop(true);return;}
      if(!this.art.isConnected){this.stop();return;}
      if(now-this.last>=FRAME_MS&&this.image.complete&&this.image.naturalWidth){
        this.last=now;
        if(!this.canvas){
          this.canvas=document.createElement('canvas');this.canvas.className='avatar-mesh-canvas';this.canvas.setAttribute('aria-hidden','true');
          this.canvas.width=ART_WIDTH+2*PAD;this.canvas.height=ART_HEIGHT+2*PAD;
          this.ctx=this.canvas.getContext('2d');if(!this.ctx){this.stop();return;}
          this.art.append(this.canvas);this.art.classList.add('rig-rendering');
        }
        const w=this.art.clientWidth,h=this.art.clientHeight,s=Math.min(w/ART_WIDTH,h/ART_HEIGHT);
        this.canvas.style.width=(this.canvas.width*s)+'px';this.canvas.style.height=(this.canvas.height*s)+'px';
        this.canvas.style.left=((w-ART_WIDTH*s)/2-PAD*s)+'px';this.canvas.style.top=((h-ART_HEIGHT*s)/2-PAD*s)+'px';
        const sample=sampleMesh(this.art.dataset.skin,name,Math.max(0,elapsed));
        paintMesh(this.ctx,this.image,sample);
        this.canvas.dataset.frame=String(Math.round(elapsed));this.canvas.dataset.hand=Math.round(sample.anchors.hand.x)+','+Math.round(sample.anchors.hand.y);
      }
      this.raf=requestAnimationFrame(step);
    };
    this.raf=requestAnimationFrame(step);
  }
  stop(hold=false){
    this.running=false;if(this.raf)cancelAnimationFrame(this.raf);this.raf=0;
    this.canvas?.remove();this.canvas=null;this.ctx=null;this.art.classList.remove('rig-rendering');
    if(!hold){this.art.classList.remove('rig-active');delete this.art.dataset.motion;delete this.art.dataset.motionFinished;}else this.art.dataset.motionFinished='true';
  }
}
