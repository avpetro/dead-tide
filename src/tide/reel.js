// Reels choose an actual exterior climb and fight from its lip. Paths and
// tethers belong to the host. Clients only need the usual poses and heights.
import {DT,R,dist,inside,intersect,toBox,storey,clear} from 'tide/shared.js';
import {roofHeight} from 'tide/roofs.js';
import {wallRoutes} from 'tide/traversal.js';

const range=38,windup=.52,speed=13.5;

// Sweep a standing survivor, including vertical clearance, against every
// intervening slab. The same test with zero radius checks the cast itself.
function passage(g,a,b,r=R-.001){
  const dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y;
  const left=Math.min(a.x,b.x)-r,right=Math.max(a.x,b.x)+r;
  const near=Math.min(a.z,b.z)-r,far=Math.max(a.z,b.z)+r;
  for(const walls of [g.solid,g.arena.floors])for(const o of walls){
    if(o.x1<left||o.x0>right||o.z1<near||o.z0>far)continue;
    const low=(o.bottom||0)-(r?1.8:0),high=(o.bottom||0)+(o.h??Infinity)-.001;
    if(a.y>=high&&b.y>=high||a.y<=low&&b.y<=low)continue;
    const enter=intersect(a.x,a.z,dx,dz,o,r);
    if(enter>1)continue;
    const exit=1-intersect(b.x,b.z,-dx,-dz,o,r);
    const start=a.y+enter*dy,end=a.y+exit*dy;
    if(Math.max(start,end)>low&&Math.min(start,end)<high)return false;
  }
  return true;
}

// Street furniture and low annexes should not provide immunity. Restrict
// cross-floor pulls to exposed decks so indoor survivors keep real cover.
function exposed(g,p){
  return !p.floor||p.floor>0&&p.floor<roofHeight&&
    g.arena.fixed.platforms.some(b=>b.h===p.floor&&toBox(p,b)<R);
}

function route(g,e,p){
  const d=dist(p,e);
  if(d<1.65||d>range||p.vault)return;
  const from={x:p.x,z:p.z,y:p.floor},dx=(e.x-p.x)/d,dz=(e.z-p.z)/d;
  if(e.floor===p.floor){
    if(e.floor===roofHeight&&!g.arena.roofs.some(b=>inside(e,b)&&inside(p,b)))return;
    if(e.floor===storey&&!g.arena.houses.some(b=>inside(e,b)&&inside(p,b)))return;
    if(e.floor!==roofHeight&&e.floor!==storey&&e.floor!==0&&e.floor!==-4)return;
    if(g.arena.ramps.some(b=>intersect(p.x,p.z,dx,dz,b)<d))return;
    const end={x:e.x-dx,z:e.z-dz,y:e.floor};
    if(!clear(e,p,.02,g.solid)||!passage(g,from,end))return;
    return [end];
  }
  if(e.floor!==roofHeight||!exposed(g,p))return;
  const roof=g.arena.roofs.find(b=>inside(e,b));
  if(!roof||inside(p,roof))return;
  // Clear the outside wall before carrying the victim across the parapet.
  // A thread that fits through a window is not a valid path for a body.
  const lip=intersect(p.x,p.z,dx,dz,roof,.62);
  if(!(lip>0&&lip<d))return;
  const high={x:p.x+lip*dx,z:p.z+lip*dz,y:roofHeight+.14};
  if(!passage(g,{x:p.x,z:p.z,y:p.floor+1.12},{x:e.x,z:e.z,y:roofHeight+1.53},0)||
     !passage(g,from,high))return;
  for(const [x,z] of [[-dx,-dz],[dz,-dx],[-dz,dx],[dx,dz]]){
    const end={x:e.x+x*.91,z:e.z+z*.91,y:roofHeight};
    if(end.x<roof.x0+.21||end.x>roof.x1-.21||end.z<roof.z0+.21||end.z>roof.z1-.21)continue;
    if(passage(g,high,end))return [high,end];
  }
}

// Prefer the roof when it costs only a short detour. Keep the route stable
// while climbing. A fleeing target can force a new choice after arrival.
function vantage(g,e,p){
  if(e.crossing||p.attractor||e.floor!==0&&e.floor!==roofHeight||!exposed(g,p))return;
  const high=e.floor===roofHeight;
  if(e.surveyAt>g.age&&e.surveyFloor===e.floor&&e.surveyMap===g.arena&&e.surveyPrey===p.id)return e.perch;
  e.surveyAt=g.age+(high?.45:.85);e.surveyFloor=e.floor;e.surveyMap=g.arena;e.surveyPrey=p.id;
  e.perch=null;
  if(!high&&dist(e,p)<10)return;
  const choices=[];
  for(const roof of g.arena.roofs){
    if(high?!inside(e,roof):toBox(e,roof)>12)continue;
    for(const entry of wallRoutes(g.arena,roof)){
      const travel=dist(e,high?entry.high:entry.low),reach=dist(p,entry.high);
      if(travel>(high?24:12)||reach>range||reach<4)continue;
      const outward=(p.x-entry.high.x)*entry.dx+(p.z-entry.high.z)*entry.dz;
      if(outward<reach*.35)continue;
      choices.push({at:entry.high,cost:travel+.15*reach});
    }
  }
  choices.sort((a,b)=>a.cost-b.cost);
  for(const q of choices.slice(0,8))if(route(g,q.at,p)){
    e.perch=q.at;break;
  }
  return e.perch;
}

export function reelTarget(g,e,t){
  return e.kind==='reel'?vantage(g,e,t)||null:null;
}

export function releaseReel(g,e,p){
  // While in flight y is relative to the takeoff surface. On release normal gravity
  // takes over from this position, even on a disconnect or a tower collapse.
  e.haul=null;
  if(p&&p.held===e.id)p.vy=p.ledge=0;
}

function finish(g,e,recover){
  e.haul=null;
  recover(g,e,.9);
  e.ready=g.age+2.25;
}

function reelIn(g,e,p,recover){
  const h=e.haul;
  if(!p?.hp||p.held!==e.id||!h||p.vault)return finish(g,e,recover);
  if(!h.path.length){
    if(e.timer>=h.bite){
      g.hit(p,e,30);
      finish(g,e,recover);
    }
    return;
  }
  const to=h.path[0],at={x:p.x,z:p.z,y:p.floor+p.y};
  if(g.solid!==h.solid){
    if(!passage(g,at,to)||h.path[1]&&!passage(g,to,h.path[1]))return finish(g,e,recover);
    h.solid=g.solid;
  }
  const dx=to.x-at.x,dy=to.y-at.y,dz=to.z-at.z;
  const step=Math.min(1,speed*DT/Math.max(.001,Math.hypot(dx,dy,dz)));
  p.x+=dx*step;p.z+=dz*step;p.y=Math.max(0,p.y+dy*step);
  e.yaw=Math.atan2(p.x-e.x,p.z-e.z);
  if(step<1)return;
  h.path.shift();
  if(h.path.length)return;
  p.floor=e.floor;p.y=p.vy=0;
  h.bite=Math.max(.5,e.timer+.32);
}

export function reelStep(g,e,t,d,dt,{action,advance,grab,recover,vulnerable}){
  const p=g.players.get(e.prey);
  if(e.act==='pull'){
    if(advance(e,DT))finish(g,e,recover);
    else reelIn(g,e,p,recover);
    return true;
  }
  if(e.act==='cast'){
    if(!advance(e,dt))return true;
    const path=vulnerable(g,p)&&route(g,e,p);
    if(path){
      const dx=p.x-e.x,dz=p.z-e.z,x=Math.sin(e.yaw),z=Math.cos(e.yaw);
      if(dx*x+dz*z>0&&Math.abs(dx*z-dz*x)<1.21){
        grab(g,e,p,'pull');
        if(p.held===e.id)e.haul={path,solid:g.solid};
        return true;
      }
    }
    finish(g,e,recover);
    return true;
  }
  if(t.attractor||e.attack>0)return false;
  if(e.ready>g.age||e.searchAt>g.age)return false;
  e.searchAt=g.age+.12;
  // Ordinary chase heavily penalizes floor changes. A roof ambusher must
  // check the true range, including other survivors in sight below it.
  if(e.floor===0&&vantage(g,e,t))return false;
  for(const q of new Set([t,...g.players.values()])){
    if(!vulnerable(g,q)||g.foes.some(f=>f.prey===q.id&&['crouch','leap','cast'].includes(f.act))||
       !route(g,e,q))continue;
    action(g,e,'cast',windup,q);
    const x=q.x-e.x+(q.vx||0)*windup,z=q.z-e.z+(q.vz||0)*windup;
    e.yaw=Math.atan2(x,z);e.aimRange=Math.min(range,Math.hypot(x,z));
    return true;
  }
  return false;
}
