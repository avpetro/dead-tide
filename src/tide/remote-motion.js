import {LIMIT,clamp,intersect,layer} from 'tide/shared.js';

// Coast for at most a few ticks, then brake to a stop if the stream stalls.
// The integral of the linear slowdown is continuous at both boundaries.
const cruise=.125,brake=.03,maxDrift=.82;
function travel(wait){
  if(wait<=cruise)return wait;
  const t=Math.min(wait-cruise,brake);
  return cruise+t*(1-.5*t/brake);
}

// Sweep from the authoritative point to the proposed display point. Keep
// only nearby obstacles unless the actor changes floors, moves a metre,
// or destruction swaps the wall list. Live barricades are handled separately.
function clipMotion(h,e,dx,dz,arena,bars){
  const walls=layer(e,arena.fixed);
  const radius=.18;
  if(h.walls!==walls||Math.abs(h.ax-e.x)>1||Math.abs(h.az-e.z)>1){
    h.walls=walls;h.ax=e.x;h.az=e.z;
    h.local.length=0;
    for(const b of walls){
      if(b.x1<e.x-2.1||b.x0>e.x+2.1||b.z1<e.z-2.1||b.z0>e.z+2.1)continue;
      h.local.push(b);
    }
  }
  let reach=1;
  for(const b of h.local)reach=Math.min(reach,intersect(e.x,e.z,dx,dz,b,radius));
  if(!e.floor)for(let i=0;i<arena.bars.length;i++){
    if(!bars?.[i]||arena.bars[i].disabled)continue;
    const b=arena.bars[i];
    if(b.x1<e.x-1||b.x0>e.x+1||b.z1<e.z-1||b.z0>e.z+1)continue;
    reach=Math.min(reach,intersect(e.x,e.z,dx,dz,b,radius));
  }
  return reach;
}

// Feed velocity straight through and ease only the discrepancy. Repeated
// smoothing of the entire transform makes a constant runner trail behind
// and turns fluctuations in arrival time into changes of speed. This helper
// owns only the avatar mesh and never changes simulation or guest input.
export function remotePose(a,e,state,dt,arena){
  const {age}=state,pos=a.root.position,y=(e.floor||0)+(e.y||0);
  // The host resolves the leap arc and impact. Ground prediction here can
  // carry the pouncer past its victim on the frame the pin starts.
  const special=!!(e.vault||e.climb||e.act==='leap'||e.act==='pin');
  if(!a.remote){
    a.remote={local:[],at:age,x:e.x,z:e.z,y,wait:0,time:age,bias:.01,
      vx:0,vz:0,cut:special,gait:1,snap:true};
    pos.x=e.x;pos.z=e.z;pos.y=y;
    return age;
  }
  const h=a.remote,delta=age-h.at,dx=e.x-h.x,dz=e.z-h.z;
  h.snap=dt>=.13||delta<0||delta>.24||delta>0&&h.wait>.25||
    dx*dx+dz*dz>2.25||Math.abs(y-h.y)>1.45||e.hp===0||a.dead>.4;
  const prior=h.wait+h.bias,oldVX=h.vx,oldVZ=h.vz;
  if(delta||h.snap){
    const measured=delta>0&&dx*dx+dz*dz<=100*delta*delta;
    const safe=!h.snap&&!special&&!h.cut&&e.speed>0;
    // Teammates transmit velocity. Keep it through a skipped input followed
    // by a double step. Infected send positions, so use the actual step time.
    h.vx=safe?(e.vx??(measured?dx/delta:0)):0;
    h.vz=safe?(e.vz??(measured?dz/delta:0)):0;
    // Carry the difference between the display clock and the simulation
    // clock. A burst of delayed frames must not make the runner surge.
    const spent=h.wait+dt;
    h.bias=h.snap||special ? .01 : clamp(.01+(h.bias-.01+spent-delta)*Math.exp(-2.4*spent),-.028,.055);
    h.wait=0;h.cut=h.snap||special;h.at=age;h.x=e.x;h.z=e.z;h.y=y;
  }else h.wait+=dt;
  if(h.snap){
    pos.x=e.x;pos.z=e.z;pos.y=y;h.time=age;h.gait=1;return age;
  }
  const lead=travel(h.wait+h.bias);
  // Brake only on missing updates. A packet arriving within this frame
  // confirms the interval, even when its arrival brushes the drift limit.
  const elapsed=delta>0?dt:travel(prior+dt)-travel(prior);
  // Advance across the new interval using the velocity at its midpoint.
  const stepX=pos.x+.5*(oldVX+h.vx)*elapsed,stepZ=pos.z+.5*(oldVZ+h.vz)*elapsed;
  const retained=Math.exp(-(special?25:e.speed>0?14:43)*dt);
  let x=(stepX-e.x)*retained+h.vx*lead*(1-retained);
  let z=(stepZ-e.z)*retained+h.vz*lead*(1-retained);
  const span2=x*x+z*z;
  if(!special&&span2>.000001){
    if(span2>maxDrift*maxDrift){
      const scale=maxDrift/Math.sqrt(span2);
      x*=scale;z*=scale;
    }
    const reach=clipMotion(h,e,x,z,arena,state.bars);
    x*=reach;z*=reach;
  }
  pos.x=clamp(e.x+x,-LIMIT,LIMIT);pos.z=clamp(e.z+z,-LIMIT,LIMIT);
  pos.y+=(y-pos.y)*(1-Math.exp(-34*dt));
  // A late packet must not rewind the attack or footstep animation.
  h.time=Math.max(h.time,age+lead);
  h.gait=clamp(1-(h.wait+h.bias-cruise)/brake,0,1);
  return h.time;
}
