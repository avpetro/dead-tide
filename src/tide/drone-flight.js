// A shared clock keeps patrols in sync without shipping per-frame transforms.
// The north and south departures clear the towers before banking out over
// the forest. Separated altitudes let the two orbits cross safely.
const smooth=n=>n<=0?0:n>=1?1:n*n*(3-2*n);
export function dronePose({slot,launched},age){
  const t=Math.max(0,age-launched),s=slot?1:-1;
  const lift=smooth(t/1.65),away=smooth((t-1)/4.5);
  const cruise=Math.max(0,t-4),turn=cruise*.245*smooth(cruise/2);
  const phase=.421*cruise-.7,radius=away*(40+9*Math.sin(phase));
  const x=radius*Math.sin(turn),z=s*radius*Math.cos(turn);
  const y=8.71+lift*(7.4+slot*2.6+.56*Math.sin(t*1.45)+1.2*smooth((radius-37)/10));
  const yaw=Math.atan2(Math.sin(turn),s*Math.cos(turn))+
    s*smooth(cruise/2)*Math.atan2(radius*.245,9*.421*Math.cos(phase));
  return {x,y,z,yaw};
}
