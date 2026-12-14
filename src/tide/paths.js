// Visibility graphs are shared by all rooms on a map. Barricades are left
// out intentionally: walkers stop to tear down any boards on their route.
import {LIMIT,dist,inside,intersect,layer,houseAt,linkedRooms,toBox,R} from 'tide/shared.js';

const graphs=new WeakMap();

// A player's circular footprint can tuck behind a corner just inside the
// walker's square clearance. Aim a few centimetres out from that corner
// so the final segment, and thus the route to this floor, stays reachable.
function approach(t,walls){
  for(const b of walls){
    if(t.x<=b.x0-.31||t.x>=b.x1+.31||t.z<=b.z0-.31||t.z>=b.z1+.31)continue;
    const x=t.x<b.x0?b.x0-.32:t.x>b.x1?b.x1+.32:t.x;
    const z=t.z<b.z0?b.z0-.32:t.z>b.z1?b.z1+.32:t.z;
    return {x,z,floor:t.floor};
  }
  return t;
}

export function buildGraph(arena){
  if(graphs.has(arena))return graphs.get(arena);
  const {houses,fixed,ramps=[]}=arena;
  const prior=arena.pristine?buildGraph(arena.pristine).planes:null;
  const groundWalls=fixed.ground||fixed;
  const ground=prior?.ground.matches(groundWalls)?prior.ground:plane(groundWalls,prior?.ground,arena.rubble);
  const below=prior?.below||(ramps.length?plane(fixed.below):null);
  const upper=new Map();
  for(const h of houses){
    if(upper.has(h))continue;
    const rooms=linkedRooms(h,arena);
    const link=arena.bridges?.find(b=>b.ends.includes(h.index));
    // Keep the path inside the two rooms and the width of their bridge.
    // Upper wall breaches are drops, never shortcuts across empty air.
    const walls=link?(arena.pristine||arena).fixed.upper:fixed.upper;
    // A ground-level breach leaves the upper floors intact. Reuse only a
    // plane with exactly the same wall objects, including any bridge.
    const geometry=walls.filter(b=>rooms.some(room=>inside(b,room))||b.link===link&&link);
    const saved=prior?.upper.get(h);
    const graph=saved?.matches(geometry)?saved:plane(geometry);
    for(const room of rooms)upper.set(room,graph);
  }
  // Choose a stair by the walkable distance on BOTH floors. The fields
  // for the fixed landings are reused even when a survivor changes rooms.
  function viaRamp(a,b,down){
    const from=down?ground:below,to=down?below:ground;
    let best=Infinity,entrance,exit;
    for(const r of ramps){
      const p=down?r.high:r.low,q=down?r.low:r.high;
      if(dist(a,p)+dist(b,q)>=best)continue;
      const length=from.distance(a,p)+to.distance(b,q);
      if(length<best){best=length;entrance=p;exit=q}
    }
    if(!entrance)return a;
    return dist(a,entrance)<.7?exit:from.next(a,entrance);
  }
  function route(e,t){
    t=approach(t,layer(t,fixed));
    const home=e.floor>0&&houseAt(e,fixed);
    const goal=t.floor>0&&houseAt(t,fixed);
    if(home){
      const stair=home.stair,graph=upper.get(home),connected=goal&&graph===upper.get(goal);
      if(inside(e,stair)){
        if(home===goal&&inside(t,stair))return t;
        return connected?stair.high:stair.low;
      }
      if(connected){
        if(!inside(t,goal.stair))return graph.next(e,t);
        return dist(e,goal.stair.high)<.7?t:graph.next(e,goal.stair.high);
      }
      if(dist(e,stair.high)<.7)return stair.low;
      return graph.next(e,stair.high);
    }
    // Only change floors at a landing. Once on a flight, keep walking
    // along it until the next landing or until we catch the target.
    const here=e.floor<0&&ramps.find(r=>inside(e,r));
    const there=t.floor<0&&ramps.find(r=>inside(t,r));
    if(here)return here===there?t:t.floor<0?here.low:here.high;
    if(there){
      const entry=e.floor<0?there.low:there.high;
      return dist(e,entry)<.7?t:(e.floor<0?below:ground).next(e,entry);
    }
    const destination=goal?goal.stair.low:t;
    if(e.floor<0)return t.floor<0?below.next(e,t):viaRamp(e,destination,false);
    if(t.floor<0)return viaRamp(e,t,true);
    if(goal&&dist(e,destination)<.7)return inside(t,goal.stair)?t:goal.stair.high;
    return ground.next(e,destination);
  }
  // Entrance selection reuses the same distance fields as pursuit. A
  // survivor upstairs is approached at the foot of their own staircase.
  route.distance=(source,target)=>{
    // For a roof or a collapsed building, measure the walk to the foot
    // of a real exterior approach instead of the old interior stairwell.
    if(source.floor<0&&!(target.floor<0)){
      // A tunnel cannot be projected through the street above it. Compare
      // real landings then follow the same building/roof rules as a gate.
      let best=Infinity;
      for(const r of ramps)best=Math.min(best,below.distance(source,r.low)+dist(r.low,r.high)+route.distance(r.high,target));
      return best;
    }
    if(target.floor>0){
      const roof=arena.roofs.find(b=>target.floor>=b.h&&toBox(target,b)<R);
      const pile=!roof&&arena.rubble.find(b=>b.h===target.floor&&toBox(target,b)<R);
      const deck=roof||pile&&arena.pristine.roofs[pile.house];
      if(deck){
        let best=Infinity;
        for(const q of deck.access){
          const tail=dist(q.high,target)+target.floor;
          if(dist(source,q.low)+tail<best)best=Math.min(best,ground.distance(source,q.low)+tail);
        }
        return best;
      }
    }
    const house=target.floor>0&&houseAt(target,fixed);
    const t=house?house.stair.low:approach(target,layer(target,fixed));
    if(source.floor<0)return below.distance(source,t);
    if(t.floor<0&&below){
      let best=Infinity;
      for(const r of ramps)best=Math.min(best,ground.distance(source,r.high)+dist(r.high,r.low)+below.distance(r.low,t));
      return best;
    }
    return ground.distance(source,t);
  };
  route.planes={ground,below,upper};
  graphs.set(arena,route);
  return route;
}

const decks=new WeakMap();
export function roofGoal(deck,e,t){
  if(!decks.has(deck))decks.set(deck,plane(deck.cover));
  return decks.get(deck).next(e,approach(t,deck.cover));
}

function plane(walls,prior,added=[]){
  // Breaching removes occluders. Retain the old valid paths and add
  // corners at cut edges. Only rubble can invalidate an old sight line.
  const nodes=prior?prior.nodes.slice():[];
  const n=nodes.length;
  // All obstacles on this plane are immutable. Keep the hot ray test
  // independent of the varying metadata carried by each type of wall.
  const boxes=walls.map(({x0,x1,z0,z1})=>({x0,x1,z0,z1}));
  // Reject walls outside the ray's bounds before doing the slab test.
  function obstruction(a,b,r=.305,last){
    const x=a.x,z=a.z,dx=b.x-x,dz=b.z-z;
    const left=Math.min(x,b.x)-r,right=Math.max(x,b.x)+r;
    const near=Math.min(z,b.z)-r,far=Math.max(z,b.z)+r;
    if(last&&last.x1>=left&&last.x0<=right&&last.z1>=near&&last.z0<=far&&
      intersect(x,z,dx,dz,last,r)<1)return last;
    for(const o of boxes){
      if(o.x1<left||o.x0>right||o.z1<near||o.z0>far)continue;
      if(intersect(x,z,dx,dz,o,r)<1)return o;
    }
  }
  const visible=(a,b,r)=>!obstruction(a,b,r);
  const births=prior?walls.filter(b=>!prior.original.has(b)):walls;
  for(const b of births)for(const x of [b.x0-.48,b.x1+.48])for(const z of [b.z0-.48,b.z1+.48]){
    if(Math.abs(x)>=LIMIT||Math.abs(z)>=LIMIT)continue;
    if(walls.some(o=>x>o.x0-.34&&x<o.x1+.34&&z>o.z0-.34&&z<o.z1+.34))continue;
    if(nodes.some(n=>Math.abs(n.x-x)<.04&&Math.abs(n.z-z)<.04))continue;
    nodes.push({x,z});
  }
  const links=nodes.map(()=>[]);
  if(prior){
    for(let i=0;i<n;i++){
      const a=nodes[i],prev=prior.links[i];
      if(!added.length){links[i]=prev.slice();continue}
      for(let k=0;k<prev.length;k+=2){
        const j=prev[k],b=nodes[j];
        if(added.some(box=>intersect(a.x,a.z,b.x-a.x,b.z-a.z,box,.32)<=1))continue;
        links[i].push(j,prev[k+1]);
      }
    }
  }
  for(let i=n;i<nodes.length;i++){
    const a=nodes[i];
    for(let j=0;j<i;j++){
      const b=nodes[j];
      if(!visible(a,b,.32))continue;
      const length=dist(a,b);
      links[i].push(j,length);links[j].push(i,length);
    }
  }
  // Compute a reverse shortest-path tree only for currently pursued
  // positions. All enemies targeting that position share a distance table.
  const cache=new Map(),hints=new Map();
  function field(target){
    const key=target.x+','+target.z;
    if(cache.has(key))return cache.get(key);
    const cost=new Float64Array(nodes.length).fill(Infinity);
    const pending=[];
    // A moving survivor changes the field every few frames. Retest the
    // most recent blocker of each ray from this area first. A cell is
    // only a hint. Always test the exact current segment, even on a hit.
    const x=target.x,z=target.z,tile=Math.floor(x/8)+32*Math.floor(z/8);
    let blocked=hints.get(tile);
    if(!blocked){
      if(hints.size>=16)hints.delete(hints.keys().next().value);
      blocked=new Array(nodes.length);hints.set(tile,blocked);
    }
    for(let i=0;i<nodes.length;i++){
      const b=nodes[i];
      blocked[i]=obstruction(target,b,.305,blocked[i]);
      if(!blocked[i]){cost[i]=dist(target,b);pending.push(i)}
    }
    const queued=new Uint8Array(nodes.length);
    for(const i of pending)queued[i]=1;
    for(let k=0;k<pending.length;k++){
      const i=pending[k],list=links[i],current=cost[i];
      queued[i]=0;
      for(let l=0;l<list.length;l+=2){
        const j=list[l],d=current+list[l+1];
        if(d>=cost[j])continue;
        cost[j]=d;
        if(!queued[j]){pending.push(j);queued[j]=1}
      }
    }
    if(cache.size>=48)cache.delete(cache.keys().next().value);
    cache.set(key,cost);
    return cost;
  }
  function path(a,b,measure){
    if(visible(a,b))return measure?dist(a,b):b;
    const cost=field(b);
    let best=Infinity,step=b;
    for(let i=0;i<nodes.length;i++){
      if(cost[i]>=best)continue;
      const n=nodes[i],d=dist(a,n)+cost[i];
      if(d<best&&visible(a,n)){best=d;step=n}
    }
    return measure?best:step;
  }
  // Preserve wall order too, as it determines the tie-break for equal paths.
  const matches=objects=>walls.length===objects.length&&walls.every((o,i)=>o===objects[i]);
  return {nodes,links,matches,original:new Set(walls),next:(a,b)=>path(a,b,false),distance:(a,b)=>path(a,b,true)};
}
