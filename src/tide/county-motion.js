// The simulation steps at 20 Hz and public games send 5 or 10 poses/sec.
// Render between samples, independent of frame rate. Never modify the state
// used for collisions, aim, prediction or the next tick.
export function countyMotion(){
  const tracks=new Map();
  let time=-1;
  function update(key,a,now,interval){
    let t=tracks.get(key);
    if(!t)tracks.set(key,t={id:a.id,kind:a.kind,x:a.x,y:a.y,floor:a.y,z:a.z,yaw:a.yaw,gait:a.gait||0});
    else pose(key,now);
    const jump=!interval||interval>260||(a.x-t.x)**2+(a.y-t.y)**2+(a.z-t.z)**2>64;
    t.time=time;t.start=now;t.duration=jump?0:interval;
    t.x0=t.x;t.y0=t.y;t.z0=t.z;t.yaw0=t.yaw;t.gait0=t.gait;
    t.dx=a.x-t.x;t.dy=a.y-t.y;t.dz=a.z-t.z;
    const turn=a.yaw-t.yaw;
    t.turn=Math.atan2(Math.sin(turn),Math.cos(turn));
    t.stride=(a.gait||0)-t.gait;
    // Steps only move forward. A fast runner can cross more than half
    // a cycle between 5 Hz packets, especially after an early packet.
    if(t.stride<-.008)t.stride++;
    else if(t.stride<0)t.stride=0;
    t.toSpeed=a.speed??0;t.fromSpeed=t.speed??t.toSpeed;
    t.damage=a.hurt||0;
    t.attack=Math.max(0,Math.min(1,((a.cool||0)-.6)/.55));
    if(jump)pose(key,now);
  }
  function pose(key,now){
    const t=tracks.get(key);
    const f=t.duration?Math.max(0,Math.min(1,(now-t.start)/t.duration)):1;
    t.x=t.x0+t.dx*f;t.y=t.floor=t.y0+t.dy*f;t.z=t.z0+t.dz*f;
    t.yaw=t.yaw0+t.turn*f;
    t.gait=(t.gait0+t.stride*f+1)%1;
    t.hurt=Math.max(0,t.damage-(now-t.start)*.001)/.32;
    t.speed=t.fromSpeed+(t.toSpeed-t.fromSpeed)*f;
    return t;
  }
  function sample(g,now){
    if(time===g.time)return false;
    const interval=time<0?0:Math.round((g.time-time)*1000);
    time=g.time;
    for(const e of g.foes)update(e.id,e,now,interval);
    for(const q of g.players)update('p'+q.id,q,now,interval);
    for(let i=0;i<g.vehicles.length;i++)update('v'+i,g.vehicles[i],now,interval);
    if(g.drums)for(let i=0;i<g.drums.length;i++)update('d'+i,g.drums[i],now,interval);
    for(const [key,t] of tracks)if(t.time!==time)tracks.delete(key);
    return true;
  }
  return {sample,pose};
}
