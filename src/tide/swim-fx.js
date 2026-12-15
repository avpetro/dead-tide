import * as T from 'three';
import {moatDepth} from 'tide/moat.js';

const {sin,cos,min,max,PI}=Math;
const foam=[.17,.32,.39],spray=[.49,.68,.77],glint=[.86,.81,.62];
const surface=.016;

// All swimmers, splash crowns and spray share one draw. Each cross section
// tapers from a translucent crest to zero at both edges. Only the used range
// is transferred, and the maximum is independent of the length of a wave.
function ribbons(scene){
  const capacity=4096*3;
  const geometry=new T.BufferGeometry();
  const positions=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
  const colors=new T.BufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  const indices=new T.BufferAttribute(new Uint16Array(capacity*4),1).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',positions);geometry.setAttribute('color',colors);
  geometry.setIndex(indices);
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({
    transparent:true,vertexColors:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false
  }));
  mesh.name='Blackpine wakes';
  mesh.frustumCulled=mesh.visible=false;
  scene.add(mesh);
  let n=0,count=0,join=false;
  function cut(){join=false}
  function section(x,y,z,u,v,crest,rgb,alpha){
    if(n>=capacity)return;
    positions.setXYZ(n,x-u,y,z-v);
    positions.setXYZ(n+1,x,y+crest,z);
    positions.setXYZ(n+2,x+u,y,z+v);
    for(let i=0;i<3;i++)colors.setXYZW(n+i,rgb[0],rgb[1],rgb[2],i===1?alpha:0);
    if(join)for(let i=n;i<=n+1;i++){
      const a=indices.array;
      a[count++]=i-3;a[count++]=i-2;a[count++]=i;
      a[count++]=i-2;a[count++]=i+1;a[count++]=i;
    }
    join=true;n+=3;
  }
  function finish(){
    mesh.visible=count>0;
    geometry.setDrawRange(0,count);
    if(count){
      for(const a of [positions,colors,indices]){
        a.clearUpdateRanges();a.addUpdateRange(0,a===indices?count:n*a.itemSize);a.needsUpdate=true;
      }
    }
    n=count=0;cut();
  }
  return {section,cut,finish,dispose(){scene.remove(mesh);geometry.dispose();mesh.material.dispose()}};
}

export function makeSwimFX(scene){
  const batch=ribbons(scene),{cut,section}=batch;
  const impacts=Array.from({length:48},()=>({at:-10}));
  let traces=new WeakMap(),next=0,clock=-1;
  function reset(){
    traces=new WeakMap();next=0;clock=-1;
    for(const b of impacts)b.at=-10;
    batch.finish();
  }
  function splash(x,z,dx,dz,size,entry){
    const depth=moatDepth(x,z);
    if(depth<.07)return;
    const b=impacts[next];
    b.at=clock;b.x=x;b.z=z;b.dx=dx;b.dz=dz;b.size=size;
    b.entry=entry;b.strength=min(1,depth*3);b.phase=next*2.4;
    next=(next+1)%impacts.length;
  }
  function disturbance(b,t,detail,motion,cam){
    const r=(.08+1.23*t)*b.size;
    const fade=(1-t/.78)*b.strength*motion;
    const n=detail?18:10;
    cut();
    for(let i=0;i<=n;i++){
      const a=i*PI*2/n,u=sin(a),v=cos(a);
      const radius=r*(1+.071*sin(3*a+b.phase)+.038*cos(5*a-b.phase));
      const x=b.x+u*radius,z=b.z+v*radius;
      const bank=moatDepth(x,z);
      if(bank<=0){cut();continue}
      const width=(.043+.077*t)*min(1,bank*4);
      const light=.36+.18*sin(4*a+b.phase)+.17*cos(7*a+t*5);
      section(x,surface,z,u*width,v*width,.039*fade,foam,light*fade);
    }
    if(t>.49||!detail)return;
    // A short fan of drops thrown back from the leading hand. Tangents
    // follow the ballistic path, including the turn back down to the water.
    const right=cam.matrixWorld.elements;
    for(let i=0;i<(b.entry?9:6);i++){
      const a=b.phase+i*2.4;
      const vy=(1.61+.68*sin(a*3.8))*(b.entry?1.13:1);
      const y=vy*t-4.905*t*t;
      if(y<=0)continue;
      const vx=1.17*sin(a)-b.dx*.51,vz=1.17*cos(a)-b.dz*.51;
      const x=b.x+t*vx,z=b.z+t*vz;
      const w=.015+.009*sin(5*a);
      const color=i%3===0&&min(Math.abs(x),Math.abs(z))<5?glint:spray;
      cut();
      section(x,surface+y,z,right[0]*w,right[2]*w,0,color,fade);
      section(x-vx*.019,surface+max(0,y-(vy-9.81*t)*.026),z-vz*.019,
        right[0]*w*.63,right[2]*w*.63,0,color,.48*fade);
    }
  }
  function wake(e,root,detail,motion){
    const {x,z}=root.position,yaw=root.rotation.y;
    const dx=sin(yaw),dz=cos(yaw);
    const size=e.kind==='warden'?1.83:e.kind==='brute'||e.kind==='blister'?1.27:1;
    const speed=min(1,(e.speed||0)*.45),depth=min(1,e.swim*2.4);
    const phase=e.id|0,giant=e.kind==='warden';
    const hand=((e.gait||0)+(giant?0:.06))%1<.5?1:-1;
    let track=traces.get(root);
    if(!track){
      track={path:Array.from({length:8},()=>({at:-10})),index:0,last:-10};
      traces.set(root,track);
    }
    const jump=clock-track.last>.24||(x-track.x)**2+(z-track.z)**2>2.25;
    if(jump){
      for(const point of track.path)point.at=-10;
      track.next=clock;track.hand=hand;
      // The first wet sample can be a fraction of a millimetre deep.
      // Wait until a foot is actually in, but never synthesize an entry
      // when a camera turns towards a swimmer already in mid-channel.
      track.entering=e.swim<.43;
    }
    if(track.entering&&moatDepth(x,z)>.12){
      if(motion)splash(x,z,dx,dz,size,true);
      track.entering=false;
    }
    if(detail&&motion&&track.hand!==hand&&e.swim>.52&&speed>.18){
      // At the end of reach the palms cross the surface a little before
      // the gait seam. Large mutations spread their arms considerably wider.
      const span=hand*(giant?1.46:.43*size),reach=giant?1.1:.48*size;
      splash(x+dx*reach+dz*span,z+dz*reach-dx*span,dx,dz,.78*size,false);
    }
    track.hand=hand;track.last=clock;track.x=x;track.z=z;
    if(clock>=track.next){
      track.index=(track.index+1)%track.path.length;track.next=clock+.092;
      const point=track.path[track.index];
      point.at=clock;point.x=x;point.z=z;point.dx=dx;point.dz=dz;
    }
    // The bow hugs the shoulders. The spreading arms of the wake stay
    // where the swimmer passed even if it changes targets mid-stroke.
    const head=.16+.10*e.swim;
    const width=(.32+.079*e.swim)*size;
    const opacity=(.16+.315*speed)*depth;
    cut();
    for(let i=-4;i<=4;i++){
      const a=i*PI/8,h=sin(a),f=cos(a);
      const u=dx*f+dz*h,v=dz*f-dx*h;
      const X=x+size*head*dx+width*u,Z=z+size*head*dz+width*v;
      const water=moatDepth(X,Z);
      if(water<=0){cut();continue}
      const wave=motion*sin(clock*8+a*4+phase);
      const w=(.073+.034*wave)*min(1,water*4);
      section(X,surface,Z,w*u,w*v,.022+.014*wave,foam,opacity*(.68+.29*wave));
    }
    if(speed<.05)return;
    for(let s=-1;s<=1;s+=2){
      cut();
      for(let i=-1;i<8;i++){
        const p=track.path[(track.index-i+8)%8];
        const t=i<0?0:clock-p.at;
        if(t>=.79)break;
        if(i===0&&t<.026)continue;
        const u=i<0?dx:p.dx,v=i<0?dz:p.dz;
        const wave=motion*sin((clock-t)*17+s*3.8+phase);
        const r=s*(width+t*(.69+.11*wave));
        const X=(i<0?x:p.x)+u*head*size+v*r,Z=(i<0?z:p.z)+v*head*size-u*r;
        const water=moatDepth(X,Z);
        if(water<=0){cut();continue}
        const w=(.091+t*.18)*min(1,water*4);
        section(X,surface,Z,v*w,-u*w,.028*(1-t),foam,opacity*speed*(1-t/.79)*(.74+.23*wave));
        if(!detail&&i>=3)break;
      }
    }
  }
  function update(dt,state,actors,cam,mode,motion=1,crowd){
    if(state.map!=='fortress'){
      if(clock>=0)reset();
      return;
    }
    if(clock>state.age+.15)reset();
    if(state.paused&&clock>=0)return;
    // Smooth between guest snapshots, limiting extrapolation on a stall.
    clock=clock<0?state.age:max(clock,state.age,min(state.age+.055,clock+dt));
    const limit=mode===0?0:mode===1?21**2:32**2;
    for(const e of state.enemies){
      if(!(e.swim>0))continue;
      const root=actors.get(e.id)?.root??crowd?.root(e.id);
      if(!root?.visible)continue;
      const d=(root.position.x-cam.position.x)**2+(root.position.z-cam.position.z)**2;
      wake(e,root,d<limit,motion);
    }
    if(motion)for(const b of impacts){
      const t=clock-b.at;
      if(t>=0&&t<.78)disturbance(b,t,mode>0,motion,cam);
    }
    batch.finish();
  }
  return {update,reset,dispose:batch.dispose};
}
