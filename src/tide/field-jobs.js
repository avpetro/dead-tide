import {distance,ground,buildings,blocked,visible,nearest,routeTo,stairs,water,clamp} from 'tide/county-land.js';
import {tasks,expeditions,points} from 'tide/expeditions.js';
import {relays} from 'tide/lantern.js';

export function useGoal(g,p,ix){
  const m=g.mission,rail=g.mode==='rail';
  if(ix<(rail?2:3)){
    m.mask|=1<<ix;
    g.stock+=2;
    for(const q of g.players)if(!q.down){q.hp=Math.min(100,q.hp+25);q.kitAt=0}
  }else if(rail&&ix===3){
    p.aboard=true;p.shield=99;p.speed=0;
  }else m.started=true;
  const msg=p.aboard?'Aboard · Waiting for the squad':m.started?'Stay near the beacon for 25 seconds':
    points(g.mode)[ix].name+(rail?' activated':' safe')+' · Support recharged';
  for(const q of g.players){q.msg=msg;q.until=g.time+2.2}
}
export function missionTick(g,humans,dt){
  const m=g.mission;
  if(!m?.started||g.victory)return;
  const rail=g.mode==='rail',goal=points(g.mode)[rail?2:3];
  if(!m.arrived&&humans.some(a=>!a.down&&distance(a,goal)<(rail?13:9)&&Math.abs(a.y-goal.y)<2)){
    m.held=Math.min(25,m.held+dt);
    if(m.held>=25){
      if(!rail){g.victory=true;return}
      m.arrived=true;m.left=30;
    }
  }
  if(!m.arrived)return;
  m.left-=dt;
  if(humans.some(a=>a.aboard)&&(m.left<=0||humans.every(a=>a.aboard))){
    m.departed=(m.departed||0)+dt;
    if(m.departed>5)g.victory=true;
  }else if(m.left<=0){
    // A missed train makes another pass. Never strand a public squad.
    m.departed=(m.departed||0)+dt;
    if(m.departed>9){m.held=0;m.arrived=false;m.started=false;m.departed=0}
  }
}
export function activateKit(g,p){
  if(p.kitAt>g.time)return;
  p.kitAt=g.time+(g.line?.done&8?30:45);
  if(p.kit==='flare'){
    let x=p.x,z=p.z;
    for(let i=1;i<=12;i++){
      const a=p.x+Math.sin(p.yaw)*i,b=p.z-Math.cos(p.yaw)*i;
      if(blocked(a,p.y,b)||water(a,b))break;
      x=a;z=b;
    }
    g.lure={x,z,y:ground(x,z),short:'flare',until:g.time+14};
  }else if(p.kit==='repair'){
    for(const a of g.works)if(distance(a,p)<=7)a.hp=120;
    for(const s of g.sites)if(s.level&&distance(s,p)<=7)s.hp=180*s.level;
    p.hp=Math.min(100,p.hp+20);
  }else if(p.kit==='battery'){
    for(const a of g.works)if(distance(a,p)<14)a.until+=9;
    for(const a of g.players)if(distance(a,p)<14){a.ammo=36;a.reload=0}
  }else{
    let used=false;
    for(const q of g.players)if(distance(q,p)<=5&&Math.abs(q.y-p.y)<2&&visible(q,p)){
      if(q.down&&!used){q.down=0;q.shield=4;used=true}
      if(!q.down)q.hp=Math.min(100,q.hp+55);
    }
  }
}
const memory=new WeakMap();
const windows=buildings.filter(b=>['rowhouse','house','city'].includes(b.type)).flatMap(b=>
  (b.type==='rowhouse'?[1]:[-1,1]).map(side=>({x:b.x+side*(b.type==='house'?4.4:7),z:b.z+b.d/2+.68,y:0})));
function order(g,p,humans){
  let casualty,score=Infinity;
  for(const q of g.players){
    if(!q.down||q===p)continue;
    const cost=a=>distance(a,q)+Math.abs(a.y-q.y)*3;
    const d=cost(p);
    if(d/6+.4>q.down||g.players.some(a=>a.bot&&!a.down&&a!==p&&(cost(a)<d||cost(a)===d&&a.id<p.id)))continue;
    if(d+(q.bot?60:0)<score){casualty=q;score=d+(q.bot?60:0)}
  }
  if(casualty)return {target:casualty,job:'Rescuing'};
  const local=nearest(humans,p,h=>!h.down&&!h.aboard)||humans[0];
  if(!local)return {};
  if(distance(local,p)>55||local.seat>=0)return {target:local,job:'Regrouping'};
  if(g.time>=(p.buildAt||0)&&p.y<1+ground(p.x,p.z)){
    const own=g.works.filter(q=>q.owner===p.id&&distance(q,p)<55);
    if(!own.some(w=>w.kind==='sentry'))return {job:'Building',kind:'sentry',target:p};
    const window=nearest(windows,p,q=>distance(q,p)<36&&!g.works.some(a=>distance(q,a)<2));
    if(window&&!own.some(w=>w.kind==='boards'))return {job:'Boarding',kind:'boards',target:window};
    if(!own.some(w=>w.kind==='wall'))return {job:'Fortifying',kind:'wall',target:p};
  }
  const targets=tasks(g);
  if(g.mission?.started)return {target:targets[0],job:'Defending'};
  const enemy=nearest(g.foes,p,q=>q.hp&&distance(q,p)<25&&visible(p,q));
  if(enemy&&distance(enemy,p)>7)return {target:enemy,job:'Hunting'};
  const goals=targets.length?targets:[...relays,...g.sites].filter(q=>distance(q,local)<55);
  if(goals.length&&p.id%2)return {target:goals[p.id%goals.length],job:'Guarding'};
  const angle=p.id*2.4+Math.floor(g.time/12)*1.7;
  const target={x:local.x+Math.sin(angle)*17,z:local.z+Math.cos(angle)*17,y:local.y};
  return {target:blocked(target.x,target.y,target.z)||water(target.x,target.z)?local:target,job:'Patrolling'};
}
function build(g,p,kind,target){
  const board=kind==='boards';
  let x,y,z,valid=false;
  const [l,r,t,b]=expeditions[g.mode].bounds;
  for(let i=0;i<(board?1:10);i++){
    const a=p.id*2.4+i*2.39996;
    x=board?target.x:p.x+Math.sin(a)*2.6;
    z=board?target.z:p.z+Math.cos(a)*2.6;
    y=ground(x,z);
    if(x<l+1||x>r-1||z<t+1||z>b-1||water(x,z)||blocked(x,y,z,board?.15:kind==='wall'?1.6:.5)||
       Math.abs(p.y-y)>1||!visible(p,{x,y,z})||g.works.some(q=>distance({x,z},q)<2)||
       g.players.some(q=>distance({x,z},q)<1)||Math.abs(z-70)<3&&x<380)continue;
    valid=true;break;
  }
  if(!valid){p.buildAt=g.time+3;return}
  // Each teammate carries an independent field allowance. They never
  // consume the squad's shared shelter supplies or touch a player's gear.
  g.works.push({x,z,y,kind,owner:p.id,hp:120,until:g.time+55,cool:0,shots:0,level:2});
  p.buildAt=g.time+7;
}
export function fieldBot(g,p,humans,dt,walk,movePerson){
  // Ride with a nearby driver. A distant bot keeps patrolling instead
  // of teleporting across the county into a vehicle it could not reach.
  const driver=humans.find(q=>q.seat>=0&&(q.seat===p.seat||distance(p,q)<7));
  if(driver){
    p.seat=driver.seat;p.x=driver.x;p.y=driver.y;p.z=driver.z;p.job='Riding';p.speed=0;memory.delete(p);return;
  }
  if(p.seat>=0)p.seat=-1;
  let b=memory.get(p);
  if(!b||g.time>=b.next||b.target?.hp===0&&b.job==='Hunting'||b.job==='Rescuing'&&!b.target.down){
    b=order(g,p,humans);b.next=g.time+.37+p.id*.013;memory.set(p,b);
  }
  let goal=b.target;
  if(!goal)return;
  p.job=b.job;
  if(p.climb){movePerson(g,p,{pitch:0},dt);return}
  if(b.kind&&b.target===p&&g.time<p.buildAt){memory.delete(p);return}
  if(b.kind&&distance(p,goal)<1.85){
    if(g.time>=(p.buildAt||0))build(g,p,b.kind,goal);
    p.speed=0;return;
  }
  const loft=goal.y===4,roof=(goal.y===8||loft)&&ground(goal.x,goal.z)===0;
  if(roof&&p.y<goal.y-.2||p.y>=3.9&&ground(p.x,p.z)<1&&!roof){
    const up=roof,s=nearest(stairs,up?goal:p,a=>a.label==='Skybridge');
    if(s&&distance(s,up?goal:p)<38){
      const end=up?loft:p.y===4;
      goal=up?s.points[0]:end?s.points[2]:s.points.at(-1);
      if(distance(p,goal)<.9){p.climb={ix:stairs.indexOf(s),dir:up?1:-1,t:0,switchback:true,end:end?2:undefined};return}
    }
  }
  p.speed=0;
  if(distance(p,goal)<(b.job==='Hunting'?6:goal===b.target?1.35:.6))return;
  const path=p.y<1?routeTo(goal,p):null;
  const next=path&&!path.clear(p,goal)?path.next(p)||goal:goal;
  const speed=b.job==='Rescuing'||b.job==='Regrouping'?7.35:4.35;
  if(walk(p,next,speed*dt))p.speed=speed;
  const [l,r,t,d]=expeditions[g.mode].bounds;
  p.x=clamp(p.x,l,r);p.z=clamp(p.z,t,d);
}

// Send infected around the house and up the actual switchback, then
// keep them on the same walkable spans as the survivors.
export function pursuit(e,a,dt,movePerson,g){
  if(e.climb){
    const {x,y,z}=e;
    movePerson(g,e,{pitch:0},dt*.27);
    const step=Math.hypot(e.x-x,e.z-z,e.y-y);
    if(step>.001)e.yaw=Math.atan2(e.x-x,e.z-z);
    e.speed=step/dt;e.gait=(e.gait+step*.57)%1;
    return null;
  }
  const loft=a.y===4;
  if(!loft&&a.y!==8||a.seat>=0||ground(a.x,a.z)>1)return a;
  if(loft&&e.y===4&&e.entry){
    if(e.z>e.entry.z+.25)return e.entry;
    delete e.entry;
  }
  if(e.y>=a.y-.35)return a;
  const s=nearest(stairs,a,o=>o.label==='Skybridge');
  if(!s||distance(s,a)>38)return a;
  const start=s.points[0];
  if(distance(e,start)<.68){
    if(loft)e.entry={x:s.x+4.73,z:s.z-5.35,y:4,waypoint:true};
    e.climb={ix:stairs.indexOf(s),dir:1,t:0,switchback:true,end:loft?2:undefined};
    return null;
  }
  return start;
}
