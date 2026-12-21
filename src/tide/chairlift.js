// Two opposing tracks pass each other above the piste. The renderer samples
// this same profile when laying the cable, including the flat loading bays.
export const liftSpan=32;
export function liftHeight(z){
  return Math.max(0,6.8*Math.cos(Math.PI*.5*z/liftSpan));
}
export function chairAt(p){
  if(p.held||p.floor||p.y>.15)return;
  const side=Math.sign(p.z),x=-side*1.3,z=side*liftSpan;
  if(Math.hypot(p.x-x,p.z-z)<2.52)return {id:'chair',name:side>0?'Ride to summit':'Ride to base',x,z,cost:0};
}
export function ride(p,v,t){
  const u=Math.min(1,t/.35);
  p.x=v.x+(v.tx-v.x)*u;
  p.z=t<.35?v.z+(v.start-v.z)*u:v.start+(v.tz-v.start)*(t-.35)/(v.len-.35);
  p.y=t===v.len?0:liftHeight(p.z)*u;
}
