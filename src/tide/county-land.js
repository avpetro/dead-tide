// County coordinates in metres. North is -Z. Shared by the map, scenery,
// prediction and the room, including every traversable elevated surface.
import {elevation,crops} from 'tide/highlands.js';
import {rowBounds} from 'tide/row-bounds.js';
import {origin,market,inMarket,furnish,furnishing,relays} from 'tide/lantern.js';
import {homes,spans} from 'tide/expeditions.js';
export const size=640,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const places=[
  {name:'Hollis Farm',x:400,z:490,short:'Farm',radius:68},
  {name:'Millbrook',x:184,z:206,short:'Town',radius:110},
  {name:'Kestrel Airfield',x:551,z:455,short:'Airfield',radius:82},
  {name:'Pine Ridge',x:364,z:158,short:'Lookout',radius:58},
  {name:'Ferry Market',x:365,z:295,short:'Ferry',radius:58}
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
export const fields=crops;
export const bridges=[216,307,506,585];
export const river=z=>479+9*Math.sin((z-320)*.017);
export const width=z=>13+37*Math.sqrt(Math.max(0,1-((z-121)/86)**2));
export function water(x,z){return Math.abs(x-river(z))<width(z)&&!bridges.some(b=>Math.abs(b-z)<6)}
export const ground=elevation;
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
// Exposed rock sits along contour breaks. Each outcrop shares one
// placement record with collision, and paths keep a clear shoulder.
export const outcrops=[];
export const walls=[],buildings=[],stairs=[],decks=[],trees=[],caches=[],posts=[],guards=[];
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
// Use the same run endpoints and rails for the player and other walkers.
function guard(x,z,w,d,y){
  guards.push({x,z,w,d,y});
  solid(x,z,w,d,1.17,y);
}
export function stairEdge(x,y,z,r=.32){
  for(const s of stairs){
    if(y<s.base-.08||y>s.points.at(-1).y+1.14||Math.abs(x-s.x)>4||Math.abs(z-s.z)>3)continue;
    for(const a of s.runs){
      if(!a.slope||x<=a.x0+.08||x>=a.x1-.08)continue;
      const h=a.y+(x-a.x)*a.slope;
      if(y>=h-.35&&y<h+1.17&&(Math.abs(z-a.z0)<r+.08||Math.abs(z-a.z1)<r+.08))return true;
    }
  }
  return false;
}
// The intermediate stair landing also leads to a real second storey.
export function guardStep(a,x,z,r=.32){
  if(stairEdge(x,a.y,z,r))return true;
  if(a.y<.3||a.vy>0)return false;
  for(const s of stairs){
    if(Math.abs(a.x-s.x)>6.3||Math.abs(a.z-s.z)>5.9)continue;
    if(a.y>s.base+.26&&a.y<=s.points.at(-1).y+.1&&floorAt(x,z,a.y)<a.y-.42)return true;
  }
  return false;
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
  for(let i=2;i<points.length;i+=2){
    const a=points[i-1],b=points[i],s=Math.sign(a.x-x);
    const door=label==='Skybridge'&&i===2;
    const end=door?z-4.4:b.z;
    guard(a.x+2*s,(a.z+end)/2,.11,Math.abs(end-a.z)+2,a.y);
    guard(a.x+s,Math.max(a.z,b.z)+1,2,.1,a.y);
    if(i!==points.length-1&&!door)guard(a.x+s,Math.min(a.z,b.z)-1,2,.1,a.y);
    if(door)deck(a.x+1,z-3,2.22,4.7,a.y);
  }
}
function building(type,x,z,w,d,h,open=false){
  buildings.push({type,x,z,w,d,h,open});
  if(!open)solid(x,z,w,d,h);
  else{
    const wall=(a,b,c,e,base=0,height=h)=>walls.push({...solid(a,b,c,e,height,base),type});
    const room=type==='rowhouse';
    if(room){
      // Two exterior openings, a full-width upper floor and a first
      // landing door. Sills stop walkers, but leave a clear sight line.
      for(const sign of [-1,1])wall(x+sign*5.8,z-8,8.4,.32);
      wall(x,z-8,3.2,.32,0,4.94);wall(x,z-8,3.2,.32,6.65,1.35);
      wall(x-9.2,z+8,1.6,.34);wall(x-4.4,z+8,2.4,.34);
      wall(x-7,z+8,2.8,.34,0,.94);wall(x-7,z+8,2.8,.34,2.65,5.35);
      wall(x+6.6,z+8,6.8,.34,0,4);
      wall(x+8.1,z+8,3.8,.34,4,4);
      wall(x+4.7,z+8,3,.34,6.72,1.28);
      deck(x,z,20,16,4);solid(x,z,20,16,.25,3.75);
      posts.push({x:x-7,z:z+6.83,y:0,yaw:Math.PI},{x,z:z-6.83,y:4,yaw:0});
    }else wall(x,z-d/2,w,.32);
    for(const s of [-1,1]){
      wall(x+s*w/2,z,.35,d);
      if(!room)wall(x+s*(w/4+1.6),z+d/2,w/2-3.2,.34);
    }
    solid(x,z+d/2,6.4,.34,h-3.4,3.4);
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
for(const [x,z,w,d] of spans){
  deck(x,z,w,d,8);
  for(const s of [-1,1])guard(x+(w<d?s*1.61:0),z+(w>d?s*1.61:0),w>d?w:.12,w>d?.12:d,8);
}
building('hangar',533,410,40,40,12,true);
building('control',569,421,14,14,24);deck(569,421,18,18,24);climb(569,432,0,6,'Control tower');
deck(364,138,14,14,49);climb(364,147,21,7,'Lookout');
for(const a of [-5,5])for(const b of [-5,5])solid(364+a,138+b,.6,.6,28,21);
building('shelter',365,289,27,26,6,true);
deck(452,325,46,4,.25);
for(const s of [-1,1])guard(452,325+s*1.88,46,.16,.25);
for(const z of bridges)for(const s of [-1,1])guard(river(z),z+s*4.9,width(z)*2+13,.18,0);
// A goods shed, a repair bay and the ferry high street.
building('hangar',70,48,32,26,10,true);
building('shelter',243,46,26,18,6,true);
building('city',391,272,36,35,12,true);deck(391,272,36,35,12);climb(391,293,0,3,'Fish exchange');
building('city',429,272,36,35,16,true);deck(429,272,36,35,16);climb(429,293,0,4,'Harbor hotel');
// Rail every elevated roof edge except the actual stair/bridge openings.
// Deriving the cuts from the decks keeps both ends of each path aligned.
for(const stair of stairs){
  const end=stair.points.at(-1);
  const {x,z,w,d,y}=decks.find(a=>a.y===end.y&&Math.abs(a.x-end.x)<a.w/2&&Math.abs(a.z-end.z)<a.d/2);
  for(const horizontal of [true,false])for(const side of [-1,1]){
    const edge=(horizontal?z:x)+side*(horizontal?d:w)/2;
    const center=horizontal?x:z,len=horizontal?w:d;
    const openings=[];
    if(horizontal&&side===1)openings.push([end.x-2.18,end.x+2.18]);
    if(y===8)for(const [a,b,s,t] of spans){
      if(horizontal?Math.abs(b-edge)===t/2&&Math.abs(a-x)<w/2:Math.abs(a-edge)===s/2&&Math.abs(b-z)<d/2){
        const mid=horizontal?a:b;openings.push([mid-1.76,mid+1.76]);
      }
    }
    let start=center-len/2;
    for(const [lo,hi] of [...openings.sort((a,b)=>a[0]-b[0]),[center+len/2,Infinity]]){
      if(lo>start+.1){
        const p=(start+lo)/2;
        guard(horizontal?p:edge,horizontal?edge:p,horizontal?lo-start:.11,horizontal?.11:lo-start,y);
      }
      start=Math.max(start,hi);
    }
  }
  if(y>=20)solid(x,z-4,8,.26,1.12,y);
}
// Parked relief wagons share the collision footprint with the renderer.
export const relief=[[181,187],[261,186]];
for(const [x,z] of relief)solid(x,z,4.7,2.16,2);
export const lots=[];
function lot(key,x,z,w,d,h,yaw=0){
  const y=ground(x,z)+(['tanker','coach','diesel','freight'].includes(key)?.39:0);
  lots.push({key,x,y,z,w,d,h,yaw});
  solid(x,z,w,d,h*.86,y);
}
// Independent lots use the bounds of the fitted asset, including rotation.
for(const [i,[x,z]] of [[87,155],[87,185],[87,215],[87,248],[285,158],[285,185],[285,223],[285,251],[127,125],[184,125],[236,125],[135,283],[202,283],[242,283],[154,378],[154,411],[154,459],[154,490],[327,291],[334,262],[417,348],[440,348],[520,351],[564,351],[515,550],[568,550],[281,546],[310,546],[339,546]].entries()){
  if([8,10,13,15,17,22,24,25].includes(i)){building('house',x,z,14,13,5,true);continue}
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
// Restock points follow the feature that explains the supplies. Each
// entry specifies the approach side, the case, and a permanent backdrop.
function supplies(area,kit,spots,station=false){
  for(const [x,z,yaw=0,y=ground(x,z)] of spots)caches.push({x,z,y,yaw,kit,area,station});
}
supplies('Farm workshop','tools',[[391,465],[414,482],[379,502],[418,514,Math.PI]],true);
supplies('Triage','aid',[[145,205],[201,205],[257,186],[121,244],[177,184]],true);
supplies('Airfreight','tools',[[518,468],[519,483],[564,385],[524,378],[550,422]],true);
supplies('Ranger camp','field',[[338,156],[376,140],[378,173],[345,172]],true);
supplies('Ferry stalls','aid',[[343,301],[384,301],[397,301],[417,301]],true);
supplies('Ironworks','tools',[[80,84],[256,86],[64,55],[236,51],[173,92]],true);
supplies('South gate','field',[[295,486],[314,506],[331,493],[157,471],[286,498]],true);

// Stow supplies along the back wall or bedside, leaving the centre aisle,
// loading doors, stairs and evacuation points clear.
for(const b of buildings)if(b.open){
  const {x,z,type}=b;
  const home=type==='rowhouse'||type==='house';
  if(home)supplies('Bedside','aid',[[x-2.2,z-2.8,.13]]);
  else if(type==='hangar'||type==='barn')supplies('Loading bay','tools',[[x+2.6,z-7.5]]);
  else supplies('Reception','aid',[[x-3.2,z+4]]);
}
for(const [x,z] of homes)supplies('Refuge','field',[[x+3.9,z-5.1,-.08,4]]);
supplies('Freight containers','field',[[63,93],[75,93],[181,93],[193,93],[205,93],[262,93],[274,93],[286,93]]);
supplies('Machine shed','tools',[[407,475],[422,459],[384,478],[407,506]]);
supplies('Harbor','field',[[387,301],[424,301],[354,295],[432,322]]);
supplies('Departure gate','field',[[524,434],[546,434],[582,435],[558,415]]);
const formations=[
  [333,119,347,101,8],[325,151,319,178,7],[380,120,402,142,7],
  [345,187,361,199,6],[20,71,24,137,11],[14,390,23,436,9],
  [316,396,338,434,8],[521,252,524,283,6],[552,192,587,180,7],
  [381,7,407,19,6],[611,38,605,116,10],[404,629,439,620,7]
];
for(const [x0,z0,x1,z1,n] of formations)for(let i=0;i<n;i++){
  const t=i/(n-1),x=x0+(x1-x0)*t+Math.sin(i*2.1)*1.6,z=z0+(z1-z0)*t+Math.cos(i*1.2)*1.9;
  const y=ground(x,z),h=1.7+2.85*(.5+.5*Math.sin(x*.58+z*.38));
  if(y<1.1||water(x,z)||blocked(x,y,z,h*.49)||nearRoad(x,z,9)||
    caches.some(c=>distance(c,{x,z})<7)||places.some(p=>distance(p,{x,z})<24))continue;
  outcrops.push({x,y,z,h,angle:Math.atan2(x0-x1,z1-z0)+.31*Math.cos(i)});
  solid(x,z,h*.83,h*.72,h,y-h*.41);
}
const rnd=random(1877);
// Clustered stands fill the wild margins and narrow belts between fields.
for(let i=0;i<12500;i++){
  const x=rnd()*(size+150)-75,z=rnd()*(size+150)-75,edge=x<0||z<0||x>size||z>size;
  if(edge&&rnd()>.33)continue;
  const y=ground(x,z);
  if(Math.abs(x-river(z))<width(z)+4||nearRoad(x,z,7.8)||inMarket(x,z)||
    Math.abs(x-605)<34&&z>211||x>500&&x<588&&z>368&&z<512||
    x>25&&z>24&&x<352&&z<112||x>350&&x<451&&z>438&&z<527||
    x>91&&x<279&&z>131&&z<267||x>346&&x<450&&z>244&&z<330||
    fields.some(([a,b,w,d])=>x>a-1&&x<a+w+1&&z>b-1&&z<b+d+1)||
    places.some(p=>distance(p,{x,z})<(p.short==='Lookout'?22:18))||
    blocked(x,y,z,2.94)||caches.some(q=>distance({x,z},q)<3.2))continue;
  const shade=Math.sin(x*.053+z*.018)+Math.cos(z*.072-x*.011)+Math.cos(x*.12+z*.08)*.5;
  if(!edge&&shade+rnd()*1.65<.15)continue;
  const h=6+Math.max(0,shade)*2+rnd()*12;
  trees.push({x,z,h,fall:rnd()<(shade<0?.42:.16)});
  solid(x,z,.68,.68,h*.69,y);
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
