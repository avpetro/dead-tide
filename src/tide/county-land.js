// County coordinates in metres. North is -Z. Shared by the map, scenery,
// prediction and the room, including every traversable elevated surface.
export const size=2000,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const places=[
  {name:'Hollis Farm',x:400,z:490,short:'Farm',radius:68},
  {name:'Millbrook',x:870,z:920,short:'Town',radius:165},
  {name:'County Airfield',x:1520,z:1504,short:'Airfield',radius:115},
  {name:'Pine Ridge Lookout',x:1680,z:380,short:'Lookout',radius:70},
  {name:'Spillway Shelter',x:902,z:396,short:'Spillway',radius:58}
];
export const roads=[
  [[0,525],[400,520],[400,718],[602,920],[1444,920],[1444,1030],[1376,1150],[1376,1292],[1422,1412],[1520,1520],[1720,1520],[2000,1650]],
  [[400,520],[535,430],[510,0]],[[870,920],[870,1140],[742,1285],[440,1484],[0,1400]],
  [[440,1484],[390,1770],[300,2000]],[[440,1484],[1310,1484],[1395,1350]],
  [[1444,920],[1540,600],[1680,410],[1760,200],[1950,0]],
  [[1444,920],[1650,920],[2000,1140]],[[870,920],[870,560],[902,426]],
  [[742,1285],[850,1238],[1320,1238],[1376,1292]]
];
export const fields=[[100,150,245,315],[15,570,315,268],[365,155,120,220],[555,290,210,180],[562,500,172,210],[1650,635,310,236],[615,1600,211,320]];
export const bridges=[920,1238,1484];
export const river=z=>1110+118*Math.sin((z-450)*.0042);
export const width=z=>30+114*Math.max(0,1-((z-310)/248)**2)**.5;
export function water(x,z){return Math.abs(x-river(z))<width(z)&&!bridges.some(b=>Math.abs(b-z)<(b===1238?2:6))}
export function ground(x,z){
  // Flat river shelf, rolling high country with a level summit at the lookout.
  const hill=clamp((530-Math.hypot(x-1680,z-380))/444,0,1);
  return 69*hill*hill*(3-2*hill);
}
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function nearest(list,p,filter=()=>true){
  let best=null,d=Infinity;
  for(const o of list)if(filter(o)){
    const r=(o.x-p.x)**2+(o.z-p.z)**2;
    if(r<d){d=r;best=o}
  }
  return best;
}
export function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
}
export function nearRoad(x,z,w){
  for(const r of roads)for(let i=1;i<r.length;i++){
    const [a,b]=r[i-1],dx=r[i][0]-a,dz=r[i][1]-b;
    const f=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1);
    if((x-a-dx*f)**2+(z-b-dz*f)**2<w*w)return true;
  }
  return false;
}
export const walls=[],buildings=[],stairs=[],decks=[],trees=[],caches=[];
const cells=new Map(),cell=(x,z)=>Math.floor(x/20)+Math.floor(z/20)*200;
function solid(x,z,w,d,h,base=0){
  const o={x,z,w,d,h,base,minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2};
  for(let a=o.minX-3;a<=o.maxX+23;a+=20)for(let b=o.minZ-3;b<=o.maxZ+23;b+=20){
    const k=cell(a,b);
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push(o);
  }
  return o;
}
export function blocked(x,y,z,r=.38){
  for(const b of cells.get(cell(x,z))||[]){
    if(y<b.base+b.h-.05&&y+1.65>b.base&&x>b.minX-r&&x<b.maxX+r&&z>b.minZ-r&&z<b.maxZ+r)return true;
  }
  return false;
}
export function visible(a,b,lift=1.48,height=.94){
  // Cells include a three metre margin. Visit them every four metres,
  // but intersect the entire line with the bounds of each candidate. A
  // thin wall between samples must block sight, an overhead slab must not.
  const dx=b.x-a.x,dz=b.z-a.z,y=a.y+lift,dy=b.y+height-y;
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/4));
  let previous;
  for(let i=0;i<=n;i++){
    const key=cell(a.x+dx*i/n,a.z+dz*i/n);
    if(key===previous)continue;
    previous=key;
    const list=cells.get(key);
    if(!list)continue;
    for(const wall of list){
      if(!dx&&(a.x<wall.minX||a.x>wall.maxX))continue;
      if(!dz&&(a.z<wall.minZ||a.z>wall.maxZ))continue;
      const x0=dx?(wall.minX-a.x)/dx:0,x1=dx?(wall.maxX-a.x)/dx:1;
      const z0=dz?(wall.minZ-a.z)/dz:0,z1=dz?(wall.maxZ-a.z)/dz:1;
      const enter=Math.max(0,Math.min(x0,x1),Math.min(z0,z1));
      const exit=Math.min(1,Math.max(x0,x1),Math.max(z0,z1));
      if(enter>exit)continue;
      const from=y+dy*enter,to=y+dy*exit;
      if(Math.max(from,to)>=wall.base&&Math.min(from,to)<wall.base+wall.h)return false;
    }
  }
  return true;
}
function deck(x,z,w,d,y){decks.push({x,z,w,d,y})}
// The same switchback runs and flat landings drive collisions, the meshes
// and guided traversal. Use the continuous incline under the stair treads
// so that the camera does not bounce with every step.
export function floorAt(x,z,y){
  let f=ground(x,z);
  for(const a of decks)if(y>=a.y-.36&&a.y>f&&Math.abs(x-a.x)<a.w/2+.12&&Math.abs(z-a.z)<a.d/2+.12)f=a.y;
  for(const s of stairs){
    if(Math.abs(x-s.x)>6.2||Math.abs(z-s.z)>6.2||y<s.base-.4)continue;
    for(const run of s.runs){
      if(x<run.x0||x>run.x1||z<run.z0||z>run.z1)continue;
      const h=run.y+(x-run.x)*run.slope;
      if(y>=h-.38&&h>f)f=h;
    }
  }
  return f;
}
function climb(x,z,base,n,label){
  const points=[{x:x-4,z:z+1.2,y:base}],runs=[];
  for(let i=1;i<=n;i++){
    const a=points.at(-1),b={x:x+(i%2?4:-4),z:a.z,y:base+i*4};
    const c={...b,z:i===n?z-5:z+(i%2?-1.2:1.2)};
    runs.push({x0:x-4,x1:x+4,z0:a.z-1.05,z1:a.z+1.05,x:a.x,y:a.y,slope:4/(b.x-a.x)});
    const edge=b.x+Math.sign(b.x-x);
    runs.push({x0:edge-1.1,x1:edge+1.1,z0:Math.min(b.z,c.z)-1.05,z1:Math.max(b.z,c.z)+1.05,x:b.x,y:b.y,slope:0});
    points.push(b,c);
  }
  stairs.push({label,points,runs,x,z,base});
}
function building(type,x,z,w,d,h,open=false){
  buildings.push({type,x,z,w,d,h,open});
  if(!open)solid(x,z,w,d,h);
  else{
    const wall=(a,b,c,e)=>walls.push({...solid(a,b,c,e,h),type});
    wall(x,z-d/2,w,.32);
    for(const s of [-1,1]){
      wall(x+s*w/2,z,.35,d);
      wall(x+s*(w/4+1.6),z+d/2,w/2-3.2,.34);
    }
    solid(x,z,w,d,.38,h-.38);
  }
}
building('barn',400,468,24,27,8,true);
building('house',374,484,14,13,5,true);
building('silo',423,468,10,10,20);
building('silo',437,465,10,10,18);
deck(423,468,14,14,20);climb(423,477,0,5,'Silo');
for(const s of [-1,1]){
  walls.push({...solid(400+s*45,479,.48,76,2.5),type:'fence'});
  walls.push({...solid(400+s*26,517,38,.42,2.5),type:'fence'});
  walls.push({...solid(400+s*26,441,38,.42,2.5),type:'fence'});
}
for(const a of [-2,-1,0,1,2])for(const b of [-2,-1,0,1,2]){
  if(!a||!b)continue;
  const x=870+a*56,z=920+b*56;
  const h=b===-1&&a*a===1?32:12+((a*a+b+5)%5)*8;
  building('city',x,z,36,35,h,true);
  deck(x,z,36,35,h);
  if(a*a===1&&b===-1)climb(x,z+21,0,8,'Roof');
}
deck(870,864,76,4,32);
building('hangar',1490,1463,44,44,12,true);
building('control',1570,1478,14,14,24);deck(1570,1478,18,18,24);climb(1570,1489,0,6,'Control tower');
deck(1680,360,14,14,109);climb(1680,369,69,10,'Lookout');
for(const a of [-5,5])for(const b of [-5,5])solid(1680+a,360+b,.6,.6,40,69);
// Append new routes after the original five to keep existing save indices.
for(const a of buildings)if(a.type==='city'&&!(a.z===864&&Math.abs(a.x-870)===56)){
  climb(a.x,a.z+21,0,a.h/4,'Roof');
}
building('shelter',902,376,27,26,6,true);
deck(939,404,61,4,.25);
for(const [i,p] of places.entries()){
  for(const [dx,dz] of [[-7,5],[11,-3],[-13,13],[7,16]])caches.push({x:p.x+dx,z:p.z+dz});
}
for(const a of buildings)if(a.open)caches.push({x:a.x,z:a.z+2});
const rnd=random(1877);
for(let i=0;i<12500;i++){
  const x=2000*rnd(),z=2000*rnd();
  if(Math.abs(x-river(z))<width(z)+6||nearRoad(x,z,11)||places.some(p=>distance(p,{x,z})<p.radius+14)||
    Math.abs(x-1600)<68&&z>980&&z<1980||fields.some(([a,b,w,d])=>x>a-2&&x<a+w+2&&z>b-2&&z<b+d+2))continue;
  if(Math.sin(x*.019)+Math.sin(z*.021)+rnd()<.04)continue;
  const h=6+rnd()*13;
  trees.push({x,z,h,fall:rnd()<.16});
  solid(x,z,.68,.68,h*.69,ground(x,z));
}

// Cache the walkable grid once per settlement. A breadth-first walk from
// each moving target gives the whole crowd a route around long walls.
const grids=new Map(),routes=new WeakMap();
const gridSize=site=>site.short==='Town'?192:108;
function gridFor(site){
  if(grids.has(site))return grids.get(site);
  const size=gridSize(site);
  const left=site.x-size,top=site.z-size,len=size*size;
  const map=new Int16Array(len);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=left+2*i+1,z=top+2*j+1;
    if(!i||!j||i===size-1||j===size-1||blocked(x,ground(x,z),z,1.04)||water(x,z))map[j*size+i]=-1;
  }
  const grid={size,left,top,map};
  grids.set(site,grid);return grid;
}
export function routeTo(target,from){
  const site=nearest(places,target);
  if(distance(site,target)>site.radius+8||target.seat>=0)return null;
  // A herd outside the settlement will walk directly. Avoid even building
  // the obstacle grid until an individual actually enters its bounds.
  const edge=gridSize(site)-2;
  if(from&&(Math.abs(from.x-site.x)>edge||Math.abs(from.z-site.z)>edge))return null;
  const grid=gridFor(site),{size,left,top,map}=grid;
  const goal=Math.floor((target.x-left)/2)+Math.floor((target.z-top)/2)*size;
  const prior=routes.get(target);
  if(prior?.goal===goal&&prior.grid===grid)return prior;
  const buffers=prior?.grid===grid?prior.buffers:{cost:new Int16Array(map.length),queue:new Uint16Array(map.length)};
  const {cost,queue}=buffers;
  cost.set(map);
  const offsets=[1,-1,size,-size];let end=0;
  for(const start of [goal,...offsets.map(k=>goal+k),...offsets.map(k=>goal+2*k)]){
    if(cost[start]===0){cost[start]=1;queue[end++]=start;break}
  }
  // Continue the same breadth-first search only as far as the most
  // distant query. Finish its layer to preserve the original tie breaks.
  let head=0;
  const path={goal,grid,buffers,next(e){
    const col=Math.floor((e.x-left)/2),row=Math.floor((e.z-top)/2);
    if(col<1||col>=size-1||row<1||row>=size-1)return null;
    let at=col+row*size;
    while(head<end&&(cost[at]<=0||cost[queue[head]]<cost[at])){
      const cell=queue[head++];
      for(const k of offsets)if(cost[cell+k]===0){queue[end++]=cell+k;cost[cell+k]=cost[cell]+1}
    }
    let val=cost[at];
    if(val===1)return null;
    if(val<=0)val=32767;
    let best=at;
    for(const k of offsets)if(cost[at+k]>0&&cost[at+k]<val){best=at+k;val=cost[best]}
    if(best===at)return null;
    return {x:left+2*(best%size)+1+Math.sin(e.id)*.48,z:top+2*Math.floor(best/size)+1+Math.cos(e.id)*.48};
  }};
  routes.set(target,path);return path;
}
