import * as T from 'three';
import {finishBy} from 'tide/finishes.js';

export function activeFinish(player,id=player?.gun){
  return finishBy(player?.loadout?.find(q=>q.id===id)?.finish||player?.finish);
}

// The foreground model and the world have different cameras and fields of
// view. Preserve the exact pixel occupied by the animated flash, at a depth
// suitable for world occlusion. The lens pass distorts both views together.
export function projectFlash(out,flash,overlay,world,depth){
  overlay.updateMatrixWorld();
  flash.getWorldPosition(out).project(overlay);
  out.z=0;
  out.applyMatrix4(world.projectionMatrixInverse);
  return out.multiplyScalar(-depth/out.z).applyMatrix4(world.matrixWorld);
}

// All moving highlights and contact sparks share a single depth-tested draw.
// This is visual interpolation only. The host already resolved the hit.
export function createFinishFX(){
  const streaks=Array.from({length:96},()=>({age:-1,from:new T.Vector3(),to:new T.Vector3(),tint:new T.Color()}));
  const capacity=streaks.length*12;
  const pos=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
  const rgba=new T.BufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',pos);geo.setAttribute('color',rgba);
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false});
  mat.forceSinglePass=true;
  const root=new T.Mesh(geo,mat);
  root.frustumCulled=false;root.renderOrder=6;
  const right=new T.Vector3(),up=new T.Vector3(),eye=new T.Vector3(),normal=new T.Vector3();
  const a=new T.Vector3(),b=new T.Vector3(),look=new T.Vector3(),head=new T.Color(0xffebba);
  let n=0,shot=0;
  function reset(){
    for(const q of streaks)q.age=-1;
    root.visible=false;geo.setDrawRange(0,0);n=shot=0;
  }
  reset();
  function trace(from,to,color,life=.103,width=.012){
    const q=streaks[shot++%streaks.length];
    q.age=0;q.life=life;q.width=width;q.travel=false;
    q.from.fromArray(from);q.to.fromArray(to);q.tint.setHex(color);
    if(!Number.isFinite(q.from.lengthSq()+q.to.lengthSq()))q.age=-1;
  }
  function round(from,to,local=false){
    const q=streaks[shot++%streaks.length];
    q.from.copy(from);q.to.fromArray(to);
    const d=q.from.distanceTo(q.to);
    // A brief section slides along the path. Never connect both endpoints.
    q.age=Number.isFinite(d)&&d>.12?0:-1;
    q.life=Math.min(.115,.061+.002*d);
    q.travel=true;q.local=local;q.tint.setHex(0xffac54);
    q.span=Math.min(.28,.073+.23/d,1.08/d);
  }
  function vertex(p,w,c,alpha){
    pos.setXYZ(n,p.x+w*normal.x,p.y+w*normal.y,p.z+w*normal.z);
    rgba.setXYZW(n++,c.r,c.g,c.b,alpha);
  }
  function stroke(start,end,w,v,tint,alpha,tail){
    normal.subVectors(end,start).cross(look);
    if(normal.lengthSq()<1e-12)return;
    normal.normalize();
    vertex(start,w,tint,alpha);vertex(end,v,tint,tail);vertex(end,-v,tint,tail);
    vertex(start,w,tint,alpha);vertex(end,-v,tint,tail);vertex(start,-w,tint,alpha);
  }
  function update(dt,cam,mode,motion,height=720){
    n=0;
    right.setFromMatrixColumn(cam.matrixWorld,0);up.setFromMatrixColumn(cam.matrixWorld,1);
    eye.setFromMatrixColumn(cam.matrixWorld,2);
    const pixel=2*Math.tan(cam.fov*Math.PI/360)/Math.max(1,height);
    for(const q of streaks){
      if(q.age<0)continue;
      const t=q.age/q.life;
      if((q.age+=dt)>=q.life)q.age=-1;
      const opacity=(1-t*t)*(.48+.39*motion);
      if(!q.travel){
        a.lerpVectors(q.from,q.to,t*.73*motion);
        look.subVectors(cam.position,a);
        stroke(a,q.to,q.width,q.width*.33,q.tint,opacity,opacity*.37);
        continue;
      }
      if(!motion){q.age=-1;continue}
      // Slow the first few pixels in perspective, especially at a high FOV.
      const u=q.local?t*t:t;
      const span=q.span*(q.local?.19+.81*t:1);
      const start=u*(1-span);
      a.lerpVectors(q.from,q.to,start);
      b.lerpVectors(q.from,q.to,start+span);
      look.subVectors(cam.position,b);
      const depth=look.dot(eye);
      if(depth<.06)continue;
      const w=Math.min(.034,depth*pixel*(q.local?.82:1.02));
      stroke(a,b,.32*w,w,q.tint,.06*opacity,opacity);
      // A pinpoint stays readable even when looking down the path.
      a.copy(b).addScaledVector(up,-w);
      b.addScaledVector(up,w);
      normal.copy(right);
      vertex(a,w,head,opacity);vertex(b,w,head,opacity);vertex(b,-w,head,opacity);
      vertex(a,w,head,opacity);vertex(b,-w,head,opacity);vertex(a,-w,head,opacity);
    }
    root.visible=n>0;geo.setDrawRange(0,n);
    if(!n)return;
    for(const attr of [pos,rgba]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true;
    }
  }
  return {root,reset,trace,round,update};
}
