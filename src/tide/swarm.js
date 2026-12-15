import {entrances,safeEntrance} from 'tide/director.js';
import {draw,twistAt,swarmRoles} from 'tide/campaign.js';
import {sameLevel} from 'tide/shared.js';
import {MAX_HORDE} from 'tide/frames.js';

// A group is released on one simulation step. Wait for most of the previous
// group to fall, never fill individual vacancies on every kill.
export function nextSwarm(g){
  const limit=g.options.swarm.density;
  if(!g.run.topUp&&g.foes.length>Math.floor(.15*Math.min(limit,g.run.lastBurst||0)))return 0;
  const count=Math.min(g.left,g.run.topUp||limit);
  return g.foes.length+count<=MAX_HORDE?count:0;
}

// Spread the first rows around all sides, then grow each front in depth.
// Keep the map's own approach vectors (radial around the Blackpine forest).
export function planSwarm(g,alive,wave,count){
  const players=[...g.players.values()];
  const safe=site=>safeEntrance(site,players,g.foes);
  const {gates,ground,below}=entrances(g.arena);
  const available=gates.filter(safe);
  if(!available.length||!alive.length||count<=0)return null;
  const index=wave===g.wave?g.spawned:0;
  const offset=Math.floor(draw(g,5,index,wave)*available.length);
  const n=Math.min(count,available.length,4+Math.floor(count/25));
  const sites=available.slice().sort((a,b)=>Math.atan2(a.x,a.z)-Math.atan2(b.x,b.z));
  const fronts=Array.from({length:n},(_,i)=>sites[(offset+Math.floor(i*sites.length/n))%sites.length]);
  const basement=alive.some(p=>p.floor< -2);
  const vents=basement?below:wave>1?ground:[];
  const frequent=twistAt(g,wave)==='Undercurrent'||wave===6;
  const limit=basement?vents.length:Math.floor(count/(frequent?30:100));
  const hatches=vents.filter(safe).slice(0,Math.min(limit,count-n));
  return {wave,index,announced:g.age,site:fronts[0],count,fronts,hatches};
}

export function releaseSwarm(g,alive,plan){
  // Someone can move into an entrance after the warning. Use the remaining
  // announced fronts, or warn again if every entrance is occupied.
  const players=[...g.players.values()];
  const safe=s=>safeEntrance(s,players,g.foes);
  const sites=plan.fronts.filter(safe),vents=plan.hatches.filter(safe);
  if(!sites.length)return false;
  const count=Math.min(plan.count,g.left);
  const lanes=g.keep?7:g.arena.id==='ashfield'?5:4;
  const total=count-Math.min(vents.length,Math.max(0,count-sites.length));
  const role=swarmRoles(g);
  for(let i=0;i<count;i++){
    const focus=alive[(plan.index+i)%alive.length].id;
    if(i>=total){
      const {x,z,floor}=vents[i-total];
      g.addInfected({x,z,floor,rise:1,yaw:0,gate:null},focus,role());
      continue;
    }
    const {x,z,dx,dz,floor}=sites[i%sites.length];
    const slot=Math.floor(i/sites.length),row=Math.floor(slot/lanes);
    const col=slot%lanes;
    const lane=Math.ceil(col/2)*(col%2?-1:1)*.82+(row%2?.12:-.12);
    const depth=(g.arena.id==='vesper'?2.3:1.05)+row*.82+.16*draw(g,33);
    const gate={x:x+lane*dz,z:z-lane*dx};
    g.addInfected({x:gate.x-depth*dx,z:gate.z-depth*dz,floor,gate,rise:0,yaw:Math.atan2(dx,dz)},focus,role());
  }
  g.run.lastBurst=g.run.topUp?g.run.lastBurst+count:count;
  g.run.topUp=0;
  return true;
}

// Per-tick scratch data stays out of checkpoints. Buckets cover the 0.93 m
// separation radius and preserve floor checks, wire drag and movement limits.
const grids=new WeakMap();
export function indexCrowd(game){
  let grid=grids.get(game);
  // Reuse the bucket heads and links. The 128 m period spans the play
  // area. Off-map actors sharing a bucket still face the distance test.
  if(!grid){
    grid={head:new Int32Array(128*128),next:new Int32Array(MAX_HORDE)};
    grids.set(game,grid);
  }
  const {head,next}=grid;
  head.fill(-1);
  for(let i=game.foes.length-1;i>=0;i--){
    const e=game.foes[i],cell=(Math.floor(e.x)&127)+((Math.floor(e.z)&127)<<7);
    next[i]=head[cell];head[cell]=i;
  }
}
export function separate(game,e,dx,dz,wire){
  const {head,next}=grids.get(game);
  let xForce=0,zForce=0,brake=0;
  const cx=Math.floor(e.x),cz=Math.floor(e.z);
  for(let j=cz-1;j<=cz+1;j++)for(let i=cx-1;i<=cx+1;i++){
    const cell=(i&127)+((j&127)<<7);
    for(let k=head[cell];k>=0;k=next[k]){
      const q=game.foes[k];
      if(e===q)continue;
      const x=e.x-q.x,z=e.z-q.z,s=x*x+z*z;
      if(s>.86||!sameLevel(e,q))continue;
      const d=Math.sqrt(s)||.001,force=(.93-d)*3.3*wire/d;
      xForce+=x*force;zForce+=z*force;
      if(d<.72&&x*dx+z*dz<-.5*d*e.speed)brake=Math.max(brake,(.72-d)*3.5);
    }
  }
  const forward=1-Math.min(.96,brake);
  return [dx*forward+xForce,dz*forward+zForce];
}
