// Street-to-roof routes belong to a particular collision layout. A breach
// produces a fresh layout, while rooms on the intact map share the survey.
import {LIMIT,clamp,clear,dist,intersect,toBox} from 'tide/shared.js';
import {roofHeight} from 'tide/roofs.js';
const plans=new WeakMap();
const within=p=>Math.max(Math.abs(p.x),Math.abs(p.z))<LIMIT-.05;
export function wallRoutes(arena,roof){
  let map=plans.get(arena);
  if(!map)plans.set(arena,map=new Map());
  if(map.has(roof))return map.get(roof);
  const {ground,upper,wings}=arena.fixed;
  const walls=ground.filter(o=>o.kind==='wall'&&o.house===roof.house&&o.outer);
  const upperWalls=upper.filter(o=>o.kind==='wall'&&o.house===roof.house&&o.outer);
  const routes=roof.access.slice();
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const width=dx?roof.d:roof.w,count=Math.ceil(width/1.26);
    for(let i=0;i<count;i++){
      const offset=width*((i+.5)/count-.5);
      const x=roof.x+dx*roof.w/2+dz*offset,z=roof.z+dz*roof.d/2+dx*offset;
      const low={x:x+.61*dx,z:z+.61*dz,floor:0};
      const high={x:x-.82*dx,z:z-.82*dz,floor:roofHeight};
      // Require a real wall at both levels, a clear start and an open lip.
      // Leave the actual ladder lanes clear and never climb an empty doorway.
      if(!within(low)||roof.access.some(a=>dist(a.low,low)<1.03)||
          !walls.some(o=>toBox({x,z},o)<.03)||!upperWalls.some(o=>toBox({x,z},o)<.03)||
          wings.some(o=>toBox(low,o)<.48)||arena.ramps.some(o=>toBox(low,o)<.48)||
          !clear(low,low,.44,ground)||!clear(low,low,.44,arena.bars)||
          !clear(low,low,.41,upper)||!clear(low,high,.4,roof.cover))continue;
      routes.push({low,high,dx,dz,house:roof.house,wall:true});
    }
  }
  map.set(roof,routes);
  return routes;
}

// A low extension forms a second takeoff point for the wall above it.
// Resolve using the remaining upper walls and the actual roof equipment.
export function wingTransfer(arena,wing,roof,lower,upper){
  if(wing?.kind!=='wing'||roof?.kind!=='roof'||roof.house!==wing.house)return;
  const {dx,dz}=wing,width=dx?wing.d:wing.w,count=Math.ceil(width/.7);
  const wall=arena.fixed.upper.filter(b=>b.house===wing.house&&b.kind==='wall'&&b.outer);
  let best,score=Infinity;
  for(let i=0;i<count;i++){
    const offset=(width-.96)*((i+.5)/count-.5);
    const x=wing.x-wing.w*dx/2+dz*offset,z=wing.z-wing.d*dz/2+dx*offset;
    const low={x:x+.6*dx,z:z+.6*dz,floor:wing.h};
    const high={x:x-.86*dx,z:z-.86*dz,floor:roofHeight};
    const cost=dist(lower,low)+.65*dist(upper,high);
    if(cost>=score||!wall.some(b=>toBox({x,z},b)<.03)||!clear(low,high,.39,roof.cover))continue;
    best={low,high,transfer:true};score=cost;
  }
  return best;
}

export function nimble(e){
  return e.kind==='runner'||e.kind==='sprinter'||e.kind==='skitter'||e.kind==='reel'||e.kind==='wretch';
}
export function haulTime(e,h){
  // The host applies freeze and chill to elapsed time. Base timing follows
  // the pace of this wave, including the Wretch's awakened sprint.
  const rate=clamp(e.awake?1.45:e.pace/4,.46,1.45);
  return (.24+.247*h)/(rate*.46+.54)*(e.kind==='skitter'?.86:1);
}

// Find a shortcut across the obstacle actually blocking pursuit. The actor
// still has to run to the takeoff mark. Large props get a real footfall on
// top and normal pursuit takes over there. Narrow low fences and seats get
// a single vault. Doors, barricades, drops into water and stairs stay solid.
export function shortcut(game,e,t){
  if(t.attractor||e.floor||t.floor||e.attack>0||e.cooldownOver>game.age||
      !(nimble(e)||e.kind==='walker'&&(e.id+game.wave)%4<Math.min(3,1+game.wave/3)))return;
  const length=dist(e,t);
  if(length<1.75||length>38)return;
  const dx=(t.x-e.x)/length,dz=(t.z-e.z)/length;
  const {ground,platforms}=game.arena.fixed;
  let prop,entry=Math.min(8,length-.4);
  for(const o of ground){
    if(!(o.climb||o.kind==='furniture'||o.detail==='hedge'||o.detail==='fence'||o.kind==='bench')||
        o.h>3||o.kind==='rubble'||Math.abs(e.x-o.x)>o.w/2+entry||Math.abs(e.z-o.z)>o.d/2+entry)continue;
    const d=intersect(e.x,e.z,dx,dz,o);
    if(d<entry){prop=o;entry=d}
  }
  if(!prop)return;
  const at=s=>({x:e.x+s*dx,z:e.z+s*dz,floor:0});
  const back=intersect(t.x,t.z,-dx,-dz,prop);
  const across=length-back-entry;
  if(!Number.isFinite(across)||across<.44||back<.42)return;
  // Stop outside the inflated collision rectangle even on a diagonal.
  const low=at(Math.max(0,intersect(e.x,e.z,dx,dz,prop,.55)));
  if(!clear(e,low,.305,game.solid)||game.arena.ramps.some(o=>toBox(low,o)<.4))return;
  const vault=prop.h<2.45&&across<1.88;
  if(!vault&&!platforms.includes(prop))return;
  const high=vault?at(length-intersect(t.x,t.z,-dx,-dz,prop,.6)):at(entry+Math.min(.78,across*.5));
  if(vault){
    if(!within(high)||game.arena.ramps.some(o=>toBox(high,o)<.4)||
       game.arena.houses.some(o=>toBox(high,o.stair)<.4)||!clear(high,high,.34,game.solid))return;
  }else{
    high.x=clamp(high.x,prop.x0+.34,prop.x1-.34);
    high.z=clamp(high.z,prop.z0+.34,prop.z1-.34);
    high.floor=prop.h;
  }
  // Check the whole crossing against walls, including repaired boards.
  for(const b of game.solid.ground){
    if(b!==prop&&intersect(low.x,low.z,high.x-low.x,high.z-low.z,b,.32)<=1)return;
  }
  return {low,high,vault:vault?prop.h:0,solid:game.solid,until:game.age+3.5,tx:t.x,tz:t.z};
}

// A pack arrives in arcs from alternating sides. The offset tapers out
// near contact so the creature can always close, even on a stationary target.
export function intercept(game,e,t,d){
  if(!nimble(e)||t.attractor||e.floor!==t.floor||d<3.1||d>19)return t;
  const speed=Math.hypot(t.vx,t.vz),lead=speed>1?Math.min(.47,2.4/speed):0;
  const side=e.id%3===0?0:e.id%3===1?1:-1;
  const bend=side*Math.min(3.3,(d-3.1)*.46)/d;
  const ahead={x:t.x+(t.vx||0)*lead,z:t.z+(t.vz||0)*lead,floor:t.floor};
  if(bend&&!t.floor){
    const angle={x:ahead.x+(t.z-e.z)*bend,z:ahead.z-(t.x-e.x)*bend,floor:0};
    if(within(angle)&&clear(e,angle,.31,game.solid)&&clear(t,angle,.31,game.solid))return angle;
  }
  return lead&&within(ahead)&&clear(e,ahead,.31,game.solid)&&clear(t,ahead,.31,game.solid)?ahead:t;
}
