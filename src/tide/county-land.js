// County coordinates in metres. North is -Z. Shared by the map, scenery,
// prediction and the room, including every traversable elevated surface.
import {rowBounds} from 'tide/row-bounds.js';
import {origin,market,inMarket,furnish,furnishing,relays} from 'tide/lantern.js';
import {homes,spans} from 'tide/expeditions.js';
export const size=640,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const places=[
  {name:'Hollis Farm',x:400,z:490,short:'Farm',radius:68},
  {name:'Millbrook',x:184,z:197,short:'Town',radius:110},
  {name:'Kestrel Airfield',x:540,z:455,short:'Airfield',radius:82},
  {name:'Pine Ridge',x:364,z:158,short:'Lookout',radius:58},
  {name:'Ferry Market',x:365,z:309,short:'Ferry',radius:58}
];
export const yard={x:155,z:78,name:'Ironworks',radius:162};
export const roads=[
  [[0,524],[225,524],[400,524],[459,506],[540,506],[540,455],[572,455]],
  [[48,524],[48,197],[290,197],[333,243],[365,309],[400,340],[400,440]],
  [[157,112],[157,285],[206,322],[206,370]],[[211,102],[211,265],[269,265],[322,307],[452,307],[540,307],[540,386]],
  [[48,197],[48,107],[301,107],[364,158],[390,216],[540,216],[540,307]],
  [[103,108],[103,265],[157,265]],[[269,265],[269,107]],
  [[103,142],[269,142]],[[400,524],[400,640]],[[365,309],[445,309]],
  [[303,524],[293,486]],[[400,524],[400,512]],[[48,585],[400,585],[443,585],[541,585],[541,506]],
  [[48,524],[48,640]],[[157,107],[157,88]],[[35,34],[302,34]]
];
export const fields=[[68,302,76,122],[63,435,93,71],[58,538,182,35],[250,539,136,34],[157,595,217,42],[357,351,29,78],[413,350,38,78],[544,22,76,137],[25,238,14,102]];
export const bridges=[216,307,506,585];
export const river=z=>479+9*Math.sin((z-320)*.017);
export const width=z=>13+37*Math.sqrt(Math.max(0,1-((z-121)/86)**2));
export function water(x,z){return Math.abs(x-river(z))<width(z)&&!bridges.some(b=>Math.abs(b-z)<6)}
export function ground(x,z){
  const hill=clamp((86-Math.hypot(x-364,z-158))/49,0,1);
  return 21*hill*hill*(3-2*hill);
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
// Six independent interiors with walkable roofs form a continuous loop.
for(const [x,z] of homes){
  building('rowhouse',x,z,20,16,8,true);deck(x,z,20,16,8);
  climb(x,z+12,0,2,'Skybridge');
}
for(const [x,z,w,d] of spans)deck(x,z,w,d,8);
building('hangar',533,410,40,40,12,true);
building('control',569,421,14,14,24);deck(569,421,18,18,24);climb(569,432,0,6,'Control tower');
deck(364,138,14,14,49);climb(364,147,21,7,'Lookout');
for(const a of [-5,5])for(const b of [-5,5])solid(364+a,138+b,.6,.6,28,21);
building('shelter',365,289,27,26,6,true);
deck(452,325,46,4,.25);
// A goods shed, a repair bay and the ferry high street.
building('hangar',70,48,32,26,10,true);
building('shelter',243,46,26,18,6,true);
building('city',391,272,36,35,12,true);deck(391,272,36,35,12);climb(391,293,0,3,'Fish exchange');
building('city',429,272,36,35,16,true);deck(429,272,36,35,16);climb(429,293,0,4,'Harbor hotel');
export const lots=[];
function lot(key,x,z,w,d,h,yaw=0){
  const y=ground(x,z)+(['tanker','coach','diesel','freight'].includes(key)?.39:0);
  lots.push({key,x,y,z,w,d,h,yaw});
  solid(x,z,w,d,h*.86,y);
}
// Independent lots use the bounds of the fitted asset, including rotation.
for(const [i,[x,z]] of [[87,155],[87,185],[87,215],[87,248],[285,158],[285,185],[285,223],[285,251],[127,125],[184,125],[236,125],[135,283],[202,283],[242,283],[154,378],[154,411],[154,459],[154,490],[327,291],[334,262],[417,327],[440,327],[520,351],[564,351],[515,550],[568,550],[281,546],[310,546],[339,546]].entries()){
  lot('house'+(1+i%3),x,z,15,14,7+i%4,i<4?Math.PI/2:i<8?-Math.PI/2:i>10?Math.PI:0);
}
for(const [k,x,z,w,d,h] of [['factory',117,44,31,17,14],['factory',278,46,32,19,13],['smokestack',94,44,5,5,28],['tank',200,48,11,10,10],['waterTower',275,87,8,8,17],['office1',342,317,13,13,12],['office2',382,322,14,13,13],['office3',403,322,11,13,15],['waterTower',518,440,7,7,15],['tank',568,396,8,8,10],['turbine',417,68,7,7,42],['turbine',391,61,7,7,42],['turbine',411,35,7,7,42],['waterTower',371,452,6,6,17]])lot(k,x,z,w,d,h);
for(const x of [63,75,181,193,205,262,274,286])lot('container',x,96,10,3,3,Math.PI/2);
for(const [i,key] of ['coach','coach','coach','diesel'].entries())lot(key,300+12*i,58,11.86,3.38,4.46,Math.PI/2);
for(const x of [127,139,151,163,175,187])lot(x===151||x===187?'tanker':'freight',x,57,11.9,3.25,4.3,Math.PI/2);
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
for(let i=0;i<2850;i++){
  const x=size*rnd(),z=size*rnd();
  if(blocked(x,ground(x,z),z,3)||distance(yard,{x,z})<147||Math.abs(x-river(z))<width(z)+6||nearRoad(x,z,11)||places.some(p=>distance(p,{x,z})<p.radius+14)||
    inMarket(x,z)||Math.abs(x-605)<32&&z>218||fields.some(([a,b,w,d])=>x>a-2&&x<a+w+2&&z>b-2&&z<b+d+2))continue;
  if(Math.sin(x*.019)+Math.sin(z*.021)+rnd()<.04)continue;
  const h=6+rnd()*13;
  trees.push({x,z,h,fall:rnd()<.16});
  solid(x,z,.68,.68,h*.69,ground(x,z));
}

// Cache the walkable grid once per settlement. A breadth-first walk from
// each moving target gives the whole crowd a route around long walls.
const grids=new Map(),routes=new WeakMap();
const districts=[...places,market,yard];
const gridSize=site=>site===market?244:site===yard?184:site.short==='Town'?136:108;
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
  const site=inMarket(target.x,target.z)?market:target.z<125&&target.x<316?yard:nearest(districts,target);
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
