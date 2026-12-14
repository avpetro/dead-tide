// One simulation clock for the visible supply run and positional rotor
// audio. The pilots approach from the west-northwest, clear the tree canopy,
// brake above the east landing plate and climb away to the east-southeast.
import {roofHeight} from 'tide/roofs.js';

const smooth=n=>n<=0?0:n>=1?1:n*n*(3-2*n);
export function airliftPose(age,flight){
  if(!Number.isFinite(flight?.at)||!Number.isFinite(age))return null;
  const elapsed=age-flight.at+12;
  if(elapsed<0||elapsed>=17)return null;
  const out=elapsed>12;
  const u=out?(elapsed-12)/5:Math.max(0,1-elapsed/7);
  // Zero horizontal velocity at both ends of the hover. Keep the early
  // climb steep enough for the loaded sling to clear the corner towers.
  const d=(out?96:-104)*u*u*(1.55-.55*u),yaw=1.38;
  const y=roofHeight+13.6+25*smooth((Math.abs(d)-5)/63);
  const brake=4*u*(1-u);
  const pitch=out?.175*brake:.048*u-.135*brake;
  const roll=(out?-.146:.053)*brake;
  return {x:4+Math.sin(yaw)*d,y,z:Math.cos(yaw)*d,yaw,pitch,roll,elapsed};
}
