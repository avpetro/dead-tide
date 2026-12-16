// County coordinates in metres. North is -Z. Shared by the map, scenery,
// prediction and the room, including every traversable elevated surface.
import {rowBounds} from 'tide/row-bounds.js';
import {origin,market,inMarket,furnish,furnishing,relays} from 'tide/lantern.js';
export const size=960,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const places=[
  {name:'Hollis Farm',x:400,z:490,short:'Farm',radius:68},
  {name:'Millbrook',x:225,z:705,short:'Town',radius:165},
  {name:'County Airfield',x:727,z:700,short:'Airfield',radius:115},
  {name:'Pine Ridge Lookout',x:735,z:270,short:'Lookout',radius:70},
  {name:'Spillway Shelter',x:365,z:309,short:'Spillway',radius:58}
];
export const roads=[
  [[0,524],[225,524],[400,524],[480,490],[735,490],[735,705],[960,705]],
  [[400,524],[400,705],[0,705]],[[225,524],[225,960]],
  [[400,705],[735,705],[735,870],[960,870]],
  [[0,275],[95,275],[166,310],[365,310],[400,340],[400,449]],
  [[735,490],[695,389],[735,291],[810,198],[960,98]],
  [[365,310],[365,0]],[[95,275],[95,0]],[[225,870],[735,870]],
  [[165,310],[205,337],[205,370]],[[303,524],[293,486]],
  [[400,524],[400,512]],[[225,870],[0,925]]
];
export const fields=[[12,42,70,211],[124,46,213,194],[12,317,117,186],[275,254,64,42],[425,556,68,110],[609,535,56,116],[906,273,47,161],[435,731,60,104],[27,854,140,32]];
export const bridges=[490,705,870];
export const river=z=>534+16*Math.sin((z-320)*.008);
export const width=z=>22+82*Math.max(0,1-((z-240)/165)**2)**.5;
export function water(x,z){return Math.abs(x-river(z))<width(z)&&!bridges.some(b=>Math.abs(b-z)<(b===870?2:6))}
export function ground(x,z){
  // Flat river shelf, rolling high country with a level summit at the lookout.
  const hill=clamp((164-Math.hypot(x-735,z-270))/114,0,1);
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
  const x=225+a*56,z=705+b*56;
  const h=b===-1&&a*a===1?32:12+((a*a+b+5)%5)*8;
  building('city',x,z,36,35,h,true);
  deck(x,z,36,35,h);
  if(a*a===1&&b===-1)climb(x,z+21,0,8,'Roof');
}
deck(225,649,76,4,32);
building('hangar',697,659,44,44,12,true);
building('control',777,674,14,14,24);deck(777,674,18,18,24);climb(777,685,0,6,'Control tower');
deck(735,250,14,14,109);climb(735,259,69,10,'Lookout');
for(const a of [-5,5])for(const b of [-5,5])solid(735+a,250+b,.6,.6,40,69);
// Append new routes after the original five to keep existing save indices.
for(const a of buildings)if(a.type==='city'&&!(a.z===649&&Math.abs(a.x-225)===56)){
  climb(a.x,a.z+21,0,a.h/4,'Roof');
}
building('shelter',365,289,27,26,6,true);
deck(410,317,88,4,.25);
for(const [x,z,w,d,h] of rowBounds)solid(origin.x+x,origin.z+z,w,d,h);
for(const s of [-1,1]){
  solid(292.5+s*4.5,483.1+s*4.2,1.4,3.2,7.5);
  solid(292.5+s*5.7,492.4,1.2,6,1.17);
}
for(const [x,z] of [[245,381],[207,398],[297,454],[298,458],[286,460]])solid(x,z-.65,1.1,2.5,1.15);
for(const i of [0,2])solid(relays[i].x,relays[i].z,1.65,1.5,1.43);
for(const [i,b] of buildings.entries())furnish(b.type,b.x,b.z,i);
for(const p of furnishing)if(p.w)solid(p.x,p.z,p.w,p.d,p.h+p.y);
for(const [i,p] of places.entries()){
  for(const [dx,dz] of [[-7,5],[11,-3],[-13,13],[7,16]])caches.push({x:p.x+dx,z:p.z+dz});
}
for(const a of buildings)if(a.open)caches.push({x:a.x,z:a.z+2});
const rnd=random(1877);
for(let i=0;i<3500;i++){
  const x=size*rnd(),z=size*rnd();
  if(Math.abs(x-river(z))<width(z)+6||nearRoad(x,z,11)||places.some(p=>distance(p,{x,z})<p.radius+14)||
    inMarket(x,z)||Math.abs(x-807)<42&&z>395&&z<950||fields.some(([a,b,w,d])=>x>a-2&&x<a+w+2&&z>b-2&&z<b+d+2))continue;
  if(Math.sin(x*.019)+Math.sin(z*.021)+rnd()<.04)continue;
  const h=6+rnd()*13;
  trees.push({x,z,h,fall:rnd()<.16});
  solid(x,z,.68,.68,h*.69,ground(x,z));
}

// Cache the walkable grid once per settlement. A breadth-first walk from
// each moving target gives the whole crowd a route around long walls.
const grids=new Map(),routes=new WeakMap();
const districts=[...places,market];
const gridSize=site=>site===market?244:site.short==='Town'?192:108;
function gridFor(site){
  if(grids.has(site))return grids.get(site);
  const size=gridSize(site);
  const step=site===market?1:2,half=size*step/2;
  const left=(site===market?origin.x+22:site.x)-half,top=site.z-half,len=size*size;
  const map=new Int16Array(len);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=left+step*(i+.5),z=top+step*(j+.5);
    if(!i||!j||i===size-1||j===size-1||blocked(x,ground(x,z),z,site===market?.46:1.04)||water(x,z))map[j*size+i]=-1;
  }
  const grid={size,left,top,map,step};
  grids.set(site,grid);return grid;
}
export function routeTo(target,from){
  const site=inMarket(target.x,target.z)?market:nearest(districts,target);
  if(distance(site,target)>site.radius+8||target.seat>=0)return null;
  // A herd outside the settlement will walk directly. Avoid even building
  // the obstacle grid until an individual actually enters its bounds.
  const edge=site===market?157:gridSize(site)-2;
  if(from&&(Math.abs(from.x-site.x)>edge||Math.abs(from.z-site.z)>edge))return null;
  const grid=gridFor(site),{size,left,top,map,step}=grid;
  const goal=Math.floor((target.x-left)/step)+Math.floor((target.z-top)/step)*size;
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
  // In an open street keep the crowd spread across the entire lane.
  // Use the flow field only when a wall or the kerbside props block it.
  function clear(e,b){
    const dx=b.x-e.x,dz=b.z-e.z;
    const count=Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))*1.5/step);
    for(let i=1;i<=count;i++){
      const x=Math.floor((e.x-left+dx*i/count)/step),z=Math.floor((e.z-top+dz*i/count)/step);
      if(x<1||x>=size-1||z<1||z>=size-1||map[x+z*size]<0)return false;
    }
    return true;
  }
  const path={goal,grid,buffers,clear,next(e){
    const col=Math.floor((e.x-left)/step),row=Math.floor((e.z-top)/step);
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
    return {x:left+step*((best%size)+.5+Math.sin(e.id)*.21),z:top+step*(Math.floor(best/size)+.5+Math.cos(e.id)*.21)};
  }};
  routes.set(target,path);return path;
}
