// Blackpine is four mirrored trapezoids. Keep collision, shoreline art,
// swimming and sound on the same coordinates, without sampling the GPU.
export const innerBank=16.55,outerBank=24.5,deckWidth=4.2,bankSteps=120;
const unit=n=>n<0?0:n>1?1:n;
function ease(n){
  const t=unit(n);
  return t*t*(3-2*t);
}
export function contour(side,t,outer){
  const x=t*23+side*54+(outer?17:0);
  const wave=.18*Math.sin(.96*x)+.092*Math.sin(2.59*x)+.042*Math.cos(5.71*x);
  return wave*unit(9*Math.abs(t)-1.62)*unit(18*(1-Math.abs(t)));
}
const samples=Array.from({length:8},(_,i)=>Float32Array.from({length:bankSteps+1},
  (_,j)=>contour(i>>1,2*j/bankSteps-1,i%2)));
function offset(i,f){
  const k=Math.min(bankSteps-1,Math.floor(f)),a=samples[i];
  return a[k]+(a[k+1]-a[k])*(f-k);
}
// Zero on the four decks, beaches and dry land. Ramp in shallow water
// instead of snapping down a full body height at the edge of the bank.
export function moatDepth(x,z){
  const ax=Math.abs(x),az=Math.abs(z),d=Math.max(ax,az),edge=Math.min(ax,az)-deckWidth/2;
  if(d<innerBank-.32||d>outerBank+.32||edge<=0)return 0;
  const side=ax>az?x>0?1:3:z>0?0:2;
  const u=(side===0?x:side===1?-z:side===2?-x:z)/d;
  const f=(u+1)*(bankSteps/2);
  const shore=Math.min(d-innerBank-offset(side*2,f),outerBank+offset(side*2+1,f)-d);
  return ease(Math.min((shore-.08)/1.85,edge/1.12));
}
export function swimDepth(e,x=e.x,z=e.z){
  if(e.crossing||e.climb||e.rise>0||e.act==='pin')return 0;
  const height=(e.floor||0)+(e.air||0);
  if(height<-.02||height>=.6)return 0;
  return moatDepth(x,z)*(1-ease(height/.6));
}
export function aimHeight(e,normal=1.08){
  return normal+((e.kind==='warden'?1.15:.24)-normal)*(e.swim||0);
}
