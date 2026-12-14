import * as T from 'three';
import {finishBy} from 'tide/finishes.js';

export function activeFinish(player,id=player?.gun){
  return finishBy(player?.loadout?.find(q=>q.id===id)?.finish||player?.finish);
}

const TAU=Math.PI*2, {cos,sin}=Math;
const clamp=x=>Math.max(0,Math.min(1,x));
const records=(n,create)=>Array.from({length:n},()=>({age:-1,...create()}));

// All trails and signature effects share a single, fixed-size vertex stream.
// Stroke widths taper in world space. Depth testing keeps effects behind cover.
export function createFinishFX(){
  const streaks=records(72,()=>({from:new T.Vector3(),to:new T.Vector3(),tint:new T.Color()}));
  const seals=records(6,()=>({at:new T.Vector3(),tint:new T.Color(),glint:new T.Color()}));
  const capacity=960*6;
  const pos=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
  const rgba=new T.BufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',pos);geo.setAttribute('color',rgba);
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false});
  mat.forceSinglePass=true;
  const root=new T.Mesh(geo,mat);
  root.frustumCulled=false;root.renderOrder=6;
  const white=new T.Color(0xffffff);
  const right=new T.Vector3(),up=new T.Vector3(),eye=new T.Vector3(),normal=new T.Vector3();
  const a=new T.Vector3(),b=new T.Vector3(),origin=new T.Vector3();
  let n=0,shot=0,kill=0;
  function reset(){
    for(const q of streaks)q.age=-1;
    for(const q of seals)q.age=-1;
    root.visible=false;geo.setDrawRange(0,0);n=shot=kill=0;
  }
  reset();
  function trace(from,to,color,life=.103,width=.012){
    const q=streaks[shot++%streaks.length];
    q.age=0;q.life=life;q.width=width;
    q.from.fromArray(from);q.to.fromArray(to);q.tint.setHex(color);
    if(!Number.isFinite(q.from.lengthSq()+q.to.lengthSq()))q.age=-1;
  }
  function eliminate(x,y,z,finish,critical){
    if(finish.id==='field'||!Number.isFinite(x+y+z))return;
    const q=seals[kill++%seals.length];
    q.age=0;q.at.set(x,y,z);q.kind=finish.pattern;q.size=critical?1.08:.87;
    q.tint.setHex(finish.accent).multiplyScalar(1.56);
    q.glint.setHex(finish.id==='signal'?finish.base:finish.accent).lerp(white,.65);
    q.phase=kill*2.399963;
  }
  function vertex(p,w,c,alpha){
    pos.setXYZ(n,p.x+w*normal.x,p.y+w*normal.y,p.z+w*normal.z);
    rgba.setXYZW(n++,c.r,c.g,c.b,alpha);
  }
  function stroke(start,end,w,v,tint,alpha,tail=alpha){
    if(n+6>capacity||alpha<.008||!w)return;
    normal.subVectors(end,start).cross(eye);
    if(normal.lengthSq()<1e-12)return;
    normal.normalize();
    vertex(start,w,tint,alpha);vertex(end,v,tint,tail);vertex(end,-v,tint,tail);
    vertex(start,w,tint,alpha);vertex(end,-v,tint,tail);vertex(start,-w,tint,alpha);
  }
  // Use a shallow plane facing the lens, never a flat overlay. Leave the
  // central gap empty for the reticle and keep the effect small at close range.
  let scale,fade,soft,weight;
  function line(x,y,u,v,w,col,end=.48){
    a.copy(origin).addScaledVector(right,x*scale).addScaledVector(up,y*scale);
    b.copy(origin).addScaledVector(right,u*scale).addScaledVector(up,v*scale);
    const width=w*scale*weight;
    if(soft)stroke(a,b,3*width,3*width*end,col,fade*.18);
    stroke(a,b,width,width*end,col,fade);
  }
  function pattern(q,t,simple,motion){
    const c=q.tint,h=q.glint;
    const rise=(1-(1-t)**3)*motion;
    const r=.19+.32*rise;
    if(q.kind==='tide'){
      // Interrupted contour rings, second echo a few frames behind the first.
      const steps=simple?18:32;
      for(let j=0;j<(simple?1:2);j++){
        for(let i=0;i<steps;i++){
          if(i%(steps/2)===0)continue;
          const u=i*TAU/steps+j*.4,v=u+TAU/steps;
          const wave=q.phase-rise*2.2+j*.26;
          const s=r*(1+.036*sin(5*u+wave))*(1-j*.21);
          const z=r*(1+.036*sin(5*v+wave))*(1-j*.21);
          line(cos(u)*s,sin(u)*s,cos(v)*z,sin(v)*z,j?.008:.013,i%9===1?h:c,1);
        }
      }
    }else if(q.kind==='royal'){
      // Repeating stepped sunburst inlays.
      for(let i=0;i<12;i++){
        const u=i*TAU/12,x=cos(u),y=sin(u),z=r*(i%3?1:1.28);
        line(x*r*.65,y*r*.65,x*z,y*z,.018,i%3?c:h,.16);
        if(i%3===0)for(const d of [-1,1]){
          line(x*.97*z-y*d*.11,y*.97*z+x*d*.11,x*z*1.13,y*z*1.13,.012,c,1);
        }
      }
    }else if(q.kind==='signal'){
      for(const d of [-1,1])for(let i=0;i<4;i++){
        const x=Math.max(.29,r)-.067*i;
        line(d*x,.105,d*(x+.09),-.105,.022,i%2?c:h,.95);
      }
    }else{
      const count=simple?7:q.kind==='ember'?18:11;
      for(let i=0;i<count;i++){
        const u=q.phase+i*2.399963,x=cos(u),y=sin(u),s=.5+.5*sin(i*61.77);
        const v=r*(.68+s*.77);
        if(q.kind==='ember'){
          const fall=(.29*t-1.05*t*t)*motion;
          line(x*v,y*v+fall,x*(v-.083),y*(v-.083)+fall+.12*t,.011+.012*s,i%4?c:h,.1);
        }else if(q.kind==='frost'){
          const p=x*v,b=y*v,m=x*(v+.16),l=y*(v+.16);
          line(p,b,m,l,.035*s+.013,c,0);
          line(p+y*.02,b-x*.02,m,l,.009,h,.1);
        }else if(q.kind==='ion'){
          const side=.083*sin(i*43.7+rise*4),k=.62*v;
          line(x*v,y*v,x*k-y*side,y*k+x*side,.019,c);
          line(x*k-y*side,y*k+x*side,x*v*.41,y*v*.41,.012,h,.2);
          if(!simple)line(x*v,y*v,x*v+.036,y*v,.014,h,1);
        }
      }
    }
  }
  function update(dt,cam,mode,motion,height=720){
    n=0;
    right.setFromMatrixColumn(cam.matrixWorld,0);up.setFromMatrixColumn(cam.matrixWorld,1);
    eye.setFromMatrixColumn(cam.matrixWorld,2);
    const simple=mode===0||motion<.38;
    soft=!simple;weight=Math.max(1,Math.min(1.8,810/height));
    for(const q of streaks){
      if(q.age<0)continue;
      const t=q.age/q.life;
      const start=t*.61*motion;
      a.lerpVectors(q.from,q.to,start);
      const opacity=(1-t)*(.48+.39*motion);
      stroke(a,q.to,q.width,q.width*.33,q.tint,opacity,opacity*.66);
      if((q.age+=dt)>=q.life)q.age=-1;
    }
    for(const q of seals){
      if(q.age<0)continue;
      if(!motion){q.age=-1;continue}
      const t=q.age/.43;
      const depth=eye.dot(origin.subVectors(cam.position,q.at));
      if(depth>.48&&depth<52){
        scale=q.size*Math.min(1.55,depth*Math.tan(cam.fov*Math.PI/360)*.18);
        fade=(1-t*t)*(.47+.4*motion)*clamp((52-depth)/11);
        origin.copy(q.at).addScaledVector(eye,.13).addScaledVector(up,.07*t*motion);
        pattern(q,t,simple,motion);
      }
      if((q.age+=dt)>=.43)q.age=-1;
    }
    root.visible=n>0;geo.setDrawRange(0,n);
    if(!n)return;
    for(const attr of [pos,rgba]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true;
    }
  }
  return {root,reset,trace,eliminate,update};
}
