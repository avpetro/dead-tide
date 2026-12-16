// One surveyed surface for simulation, prediction, tree roots and the
// terrain mesh. The diagonal matches the two triangles in PlaneGeometry.
export const spacing=3,segments=300,center=321;
const start=center-segments*spacing/2;
const row=segments+1,heights=new Float32Array(row*row);
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
export const crops=[[68,302,76,122],[63,435,93,71],[58,538,182,35],[250,539,136,34],[157,595,217,42],[357,351,29,78],[413,350,38,78],[544,22,76,137],[25,238,14,102]];
const bluffs=[
  [364,158,86,86,21,.43], [338,209,32,37,7,0], [390,109,37,39,13,.12],
  [331,14,22,15,6,.15], [372,18,24,39,12,.09], [407,10,33,18,9,.08],
  [10,110,35,110,26,.11], [16,210,27,28,9,.13], [11,422,34,82,17,.13],
  [82,280,25,17,5,.1], [178,311,20,21,6,.12], [116,512,36,11,3,0],
  [324,361,26,28,7,.16], [329,430,22,44,9,.12], [430,610,23,43,7,.17],
  [576,187,50,25,9,.05], [528,268,20,34,9,.09], [560,243,13,22,5,.16],
  [466,553,12,18,3,.1], [116,619,37,27,7,.08], [622,83,24,89,13,.11]
];
// Raised outcrops along the edge, with saddles at the road exits.
for(let i=0;i<17;i++){
  const h=18+(i*37%39),r=60+(i*13%21),t=-46+i*46;
  if(t<420||t>545)bluffs.push([t,-r-1,r+26,r,h,.08],[t,641+r,r+27,r,h+6,.04]);
  bluffs.push([-r-1,t,r,r+24,h+7,.04],[641+r,t,r,r+23,h+9,.08]);
}
// Feather survey cutouts instead of dropping an entire hill to zero at
// the edge of a field. A full mesh cell stays level around the footprint.
const level=[...crops,[48,30,303,58],[272,140,26,134]];
function shoulder(x,z){
  let edge=1;
  for(const [a,b,w,d] of level){
    const dx=Math.max(0,a-x,x-a-w),dz=Math.max(0,b-z,z-b-d);
    if(dx<14&&dz<14)edge=Math.min(edge,smooth((Math.hypot(dx,dz)-3.5)/10));
  }
  return edge;
}
for(const [cx,cz,rx,rz,h,flat] of bluffs){
  const lo=(n,r)=>Math.max(0,Math.floor((n-r-start)/spacing));
  const hi=(n,r)=>Math.min(segments,Math.ceil((n+r-start)/spacing));
  for(let j=lo(cz,rz);j<=hi(cz,rz);j++)for(let i=lo(cx,rx);i<=hi(cx,rx);i++){
    const x=start+spacing*i,z=start+spacing*j;
    const r=Math.hypot((x-cx)/rx,(z-cz)/rz);
    if(r>=1)continue;
    const f=smooth((1-r)/(1-flat))*shoulder(x,z);
    const crag=h>30?.99+.05*Math.cos(x*.084+z*.092)+.032*Math.sin(z*.17-x*.098):1;
    heights[j*row+i]=Math.max(heights[j*row+i],h*crag*f);
  }
}
export function elevation(x,z){
  const u=(x-start)/spacing,v=(z-start)/spacing;
  if(u<0||u>=segments||v<0||v>=segments)return 0;
  const i=Math.floor(u),j=Math.floor(v),k=i+j*row;
  const a=u-i,b=v-j;
  return a+b<=1?heights[k]*(1-a-b)+heights[k+1]*a+heights[k+row]*b:
    heights[k+row+1]*(a+b-1)+heights[k+1]*(1-b)+heights[k+row]*(1-a);
}
