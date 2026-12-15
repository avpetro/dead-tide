import {drums,updateDrums} from 'tide/field-physics.js';
import {routeTo,places,stairs,caches,water,ground,blocked,visible,floorAt,nearest,distance,clamp,random,river,width} from 'tide/county-land.js';

export const step=.05,limit=1500;
const {cos,sin,atan2,hypot,abs}=Math;
export const fleet={pickup:'Ridgeback',rig:'Guardian',plane:'Bush plane',boat:'Launch',atv:'Quad',bus:'Rescue bus',tractor:'Tractor',heli:'Helicopter',combine:'Harvester'};
export const roles=['Shelter','Infirmary','Workshop','Watch post'];
export const flying=v=>v?.kind==='plane'||v?.kind==='heli';
export function county(options={}){
  const vehicles=[];
  function add(kind,x,z,yaw=0){
    vehicles.push({kind,x,z,y:ground(x,z),yaw,speed:0,driver:0,fuel:100,hp:100,home:[x,z,yaw],cargo:0});
  }
  add('pickup',405,496,Math.PI);add('tractor',383,502,Math.PI);
  add('atv',1686,385,Math.PI);add('bus',884,927,Math.PI/2);
  add('rig',1513,1510,Math.PI/2);add('plane',1600,1540);
  add('boat',river(410)-width(410)+9,410,Math.PI);add('heli',1542,1460);add('combine',313,462,Math.PI);
  const rnd=random(925),herds=[];
  const density=clamp(Math.round(Number(options.density)||100),25,limit);
  const total=clamp(Math.round(Number(options.total)||5000),density,50000);
  for(let n=total,i=0;n>0;i++){
    const site=places[i%5],angle=rnd()*Math.PI*2,r=i<5?140:220+rnd()*550;
    const x=clamp(site.x+sin(angle)*r,10,1990),z=clamp(site.z+cos(angle)*r,10,1990);
    herds.push({x:i===0?400:x,z:i===0?340:z,target:i%5,n:Math.min(n,i<5?density:500),seed:i});
    n-=herds.at(-1).n;
  }
  return {version:1,density,total,difficulty:clamp(Number(options.difficulty)||1,.5,2),time:0,stock:8,kills:0,
    sites:places.map((s,i)=>({...s,id:i,level:0,hp:0,cool:0,shots:0,role:0})),
    vehicles,drums:drums(),herds,players:[],foes:[],taken:{},next:1,serial:0,events:[],victory:false};
}
export function join(g,name,bot=false,site=0){
  const s=g.sites[site],id=g.next++;
  const p={id,name,bot,x:s.x+(bot?id%2?2:-2:0),z:s.z+(site===0?bot?12:18:bot?9:5),y:ground(s.x,s.z),yaw:0,pitch:site===0?.115:0,vy:0,
    hp:100,speed:0,seat:-1,base:site,ammo:36,reload:0,cool:0,climb:null,kills:0,shield:5,down:0,ack:0,shots:0};
  g.players.push(p);return p;
}
export function drop(g,p){
  handoff(g,p);
  g.players=g.players.filter(a=>a!==p);
}
function note(g,p,message){p.msg=message;p.until=g.time+3.6}
const cost=[4,8,12];
export function action(g,p){
  const seat=g.vehicles[p.seat];
  if(seat)return {label:flying(seat)&&seat.y>ground(seat.x,seat.z)+.6?'Land to exit':'Exit '+fleet[seat.kind],type:'exit'};
  const choices=[];
  function offer(obj,d,type,label,id){
    const r=distance(p,obj);
    if(r<=d&&abs(p.y-(obj.y??ground(obj.x,obj.z)))<2.4)choices.push({type,label,id,r});
  }
  if(g.rescue)offer(g.rescue,4,'rescue','Rescue survivor',0);
  for(const [i,v] of g.vehicles.entries())if(!v.driver||v.kind!=='atv')offer(v,v.kind==='boat'?10:5,'seat',(v.driver?'Ride in ':'Enter ')+fleet[v.kind],i);
  for(const [i,s] of stairs.entries()){
    offer(s.points[0],4,'up','Climb · '+s.label,i);
    offer(s.points.at(-1),4,'down','Descend · '+s.label,i);
  }
  for(const [i,c] of caches.entries())if(!(g.taken[i]>g.time))offer(c,3,'loot','Collect supplies',i);
  for(const s of g.sites){
    const price=s.id===0&&!s.level?0:cost[s.level];
    offer(s,5.8,'base',s.level===3?'Resupply · '+s.short:
      ['Claim '+s.short,'Add sentry','Fortify shelter'][s.level]+(price?' · '+price+' supplies':''),s.id);
  }
  return choices.sort((a,b)=>a.r-b.r)[0];
}
function place(p,x,z,y=ground(x,z)){p.x=x;p.z=z;p.y=y;p.vy=0}
function handoff(g,p){
  const v=g.vehicles[p.seat];
  if(v?.driver!==p.id)return;
  const next=g.players.find(q=>q!==p&&!q.bot&&!q.down&&q.seat===p.seat);
  v.driver=next?.id||0;
  if(next){next.yaw=v.yaw;note(g,next,'You are driving')}
  else v.speed=0;
}
function leave(g,p,v){
  const f=ground(v.x,v.z);
  if(v.y>f+.6)return note(g,p,'Land before getting out');
  for(const r of [2.6,4,6,9,12,16])for(let i=0;i<12;i++){
    const a=v.yaw+Math.PI/2+i*Math.PI/6,x=v.x+cos(a)*r,z=v.z+sin(a)*r;
    if(x>1&&z>1&&x<1999&&z<1999&&!blocked(x,ground(x,z),z)&&!water(x,z)){
      handoff(g,p);p.seat=-1;place(p,x,z);return;
    }
  }
  note(g,p,'Move closer to shore');
}
export function interact(g,p){
  const a=action(g,p);
  if(!a||p.climb||p.down)return;
  const ix=a.id;
  if(a.type==='exit')return leave(g,p,g.vehicles[p.seat]);
  if(a.type==='rescue'){
    const call=g.rescue;g.rescue=null;g.stock+=10;
    if(g.players.length<5){
      const ally=join(g,'Scout '+g.next,true,p.base);
      place(ally,call.x,call.z,call.y);
    }
    note(g,p,'Survivor rescued · +10 supplies');return;
  }
  if(a.type==='seat'){
    const v=g.vehicles[ix];p.seat=ix;v.driver||=p.id;
    place(p,v.x,v.z,v.y);p.yaw=v.yaw;p.pitch=-.12;note(g,p,fleet[v.kind]+(v.driver===p.id?' · driver':' · passenger'));
  }else if(a.type==='up'||a.type==='down'){
    p.climb={ix,dir:a.type==='up'?1:-1,t:0,switchback:true};p.speed=0;
  }else if(a.type==='loot'){
    g.taken[ix]=g.time+240;g.stock+=4;p.hp=Math.min(100,p.hp+20);note(g,p,'+4 supplies  ·  Field cache');
  }else{
    const s=g.sites[ix],n=ix===0&&!s.level?0:cost[s.level]||0;
    if(g.stock<n)return note(g,p,'Find green supply crates · '+(n-g.stock)+' more needed');
    g.stock-=n;s.level=Math.min(3,s.level+1);s.hp=180*s.level;
    p.base=ix;p.hp=100;p.ammo=36;
    note(g,p,s.name+' · '+['','Claimed','Sentry online','Fortified'][s.level]);
    if(g.sites.every(q=>q.level)&&!g.victory){g.victory=true;note(g,p,'All five shelters secured · Hold the county')}
  }
}
function service(g,p){
  const v=g.vehicles[p.seat];
  if(v){
    if(g.stock<2)return note(g,p,'Repairs need 2 supplies');
    g.stock-=2;v.fuel=v.hp=100;note(g,p,'Refueled and repaired');
  }else{
    const s=nearest(g.sites,p);
    if(distance(s,p)>9||!s.level)return note(g,p,'Stand near a claimed shelter to recover vehicles');
    let count=0;
    for(const a of g.vehicles)if(!a.driver&&a.home.some((n,i)=>i<2&&Math.abs(n-[a.x,a.z][i])>1)){
      const [x,z,yaw]=a.home;Object.assign(a,{x,z,yaw,speed:0,y:ground(x,z)});count++;
    }
    note(g,p,count+' parked vehicles returned home');
  }
}
function drive(g,p,v,input,dt){
  const air=flying(v),heli=v.kind==='heli',boat=v.kind==='boat';
  const max={pickup:23,plane:50,heli:33,atv:26,rig:18,boat:21,bus:16,tractor:12,combine:13}[v.kind];
  const floor=ground(v.x,v.z),agl=v.y-floor,powered=v.fuel>0&&v.hp>0;
  if(powered)v.fuel=Math.max(0,v.fuel-dt*(Math.abs(v.speed)/max*.18+(air?.09:.01)));
  const throttle=powered?input.f:0;
  const target=air&&!heli&&agl>1?powered?throttle<0?13:throttle>0?50:32:15:throttle*max*(throttle<0?.45:1);
  v.speed+=clamp(target-v.speed,-dt*15,dt*(throttle?10:7));
  const turn=input.r*dt*(air?.92:1.55)*(heli?1:clamp(v.speed*.32,-1,1));
  v.yaw+=turn;p.yaw=v.yaw+input.look;
  const dx=sin(v.yaw)*v.speed*dt,dz=-cos(v.yaw)*v.speed*dt;
  const x=clamp(v.x+dx,4,1996),z=clamp(v.z+dz,4,1996);
  const rise=ground(x,z);
  if(air){
    const lift=powered&&(heli||v.speed>18)&&!input.crouch;
    const overWater=water(x,z);
    v.y=clamp(v.y+dt*(lift?input.jump?13:heli?0:agl<24?7:0:-8),rise+(overWater?1:0),230);
    if(!powered&&v.y<=rise+.2)v.speed=0;
    if(blocked(x,v.y,z,1.1)&&v.y>rise+.3)v.y=Math.min(230,v.y+dt*14);
  }
  if(boat?Math.abs(x-river(z))<width(z)-1&&z>270:((air&&v.y>rise+.3)||!water(x,z))&&!blocked(x,v.y,z,1.1)){
    v.x=x;v.z=z;if(!air)v.y=rise;
  }else v.speed=0;
  place(p,v.x,v.z,v.y);p.speed=abs(v.speed);
}
// Pure movement is also used to replay unacknowledged online inputs.
export function movePerson(g,p,input,dt=step){
  if(p.down)return;
  p.pitch=input.pitch;
  if(p.climb){
    const c=p.climb,pts=stairs[c.ix].points,n=pts.length-1;
    // A legacy climb used one segment per flight. Continue at the same
    // height on the replacement stairs, preserving the old save slot.
    if(!c.switchback){c.t=Math.min(n,c.t*2);c.switchback=true}
    let travel=dt*14;
    while(c.t<n&&travel>0){
      const at=Math.floor(c.t),j=c.dir>0?at:n-1-at;
      const a=pts[j],b=pts[j+1],len=hypot(b.x-a.x,b.y-a.y,b.z-a.z);
      const left=(at+1-c.t)*len;
      c.t=travel>=left?at+1:c.t+travel/len;
      travel-=left;
    }
    const t=c.dir>0?c.t:n-c.t,i=Math.min(n-1,Math.floor(t)),f=t-i,a=pts[i],b=pts[i+1];
    place(p,a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f,a.y+(b.y-a.y)*f);
    if(c.t>=n)p.climb=null;
    return;
  }
  if(p.seat>=0){
    const v=g.vehicles[p.seat];
    if(v.driver===p.id)return drive(g,p,v,input,dt);
    place(p,v.x,v.z,v.y);p.yaw=v.yaw+input.look;p.speed=abs(v.speed);return;
  }
  p.yaw=input.yaw;
  const f=input.f,r=input.r,spd=input.sprint?7.45:input.crouch?2.5:5.15;
  const stride=dt*spd/Math.max(1,hypot(f,r));
  const dx=(f*sin(p.yaw)+r*cos(p.yaw))*stride,dz=(-f*cos(p.yaw)+r*sin(p.yaw))*stride;
  p.speed=f||r?spd:0;
  const onFloor=!p.vy&&abs(floorAt(p.x,p.z,p.y)-p.y)<.001;
  const x=clamp(p.x+dx,1,1999),z=clamp(p.z+dz,1,1999);
  const ok=(a,b)=>!blocked(a,p.y,b)&&(!water(a,b)||floorAt(a,b,p.y)>.1);
  if(ok(x,p.z))p.x=x;if(ok(p.x,z))p.z=z;
  const h=floorAt(p.x,p.z,p.y);
  if(onFloor&&abs(p.y-h)<.38)p.y=h;
  if(input.jump&&abs(p.y-h)<.001)p.vy=5.8;
  p.vy-=dt*17;p.y=Math.max(h,p.y+p.vy*dt);
  if(p.y===h)p.vy=0;
}
export const idle={f:0,r:0,yaw:0,pitch:0,look:0};
export function cleanInput(i){
  const real=(n,m)=>Number.isFinite(n)?clamp(n,-m,m):0;
  const out={f:Math.sign(real(i.f,1)),r:Math.sign(real(i.r,1)),yaw:real(i.yaw,1e5),pitch:real(i.pitch,1.46),
    look:real(i.look,6.3),seq:real(i.seq,1e9)};
  for(const k of ['jump','sprint','fire','tap','crouch','use','service','heal','reload','recruit','role'])out[k]=i[k]===true;
  return out;
}
function defeat(g,e,p){
  if(!e.hp)return;
  e.hp=0;g.kills++;
  if(p)p.kills++;
  if(!(g.kills%5))g.stock++;
}
function shoot(g,p){
  const v=g.vehicles[p.seat],air=flying(v),mounted=v&&['rig','pickup'].includes(v.kind);
  if(p.cool>0||p.reload>0||p.climb)return;
  if(!v){
    if(!p.ammo){p.reload=1.5;return}
    p.ammo--;if(!p.ammo)p.reload=1.5;
  }
  p.shots++;p.cool=air?3:mounted?.08:.135;
  let best=null,d=Infinity;
  const dx=sin(p.yaw),dz=-cos(p.yaw);
  if(air){
    let n=0;
    for(const e of g.foes)if(e.hp&&distance(p,e)<18){defeat(g,e,p);n++}
    note(g,p,'Air burst · '+n+' cleared');g.events.push([p.x,ground(p.x,p.z),p.z,18]);return;
  }
  for(const e of g.foes){
    if(!e.hp)continue;
    const x=e.x-p.x,z=e.z-p.z,t=dx*x+dz*z;
    if(t<0||t>160||t>d||abs(dx*z-dz*x)>.51+t*.007)continue;
    const h=p.y+(v?2.2:1.62)+Math.tan(p.pitch)*t-e.y;
    if(h<-.12||h>2.12||!visible(p,e,v?2.2:1.62,h))continue;
    d=t;best=e;
  }
  if(best){
    defeat(g,best,p);p.hit=g.time;g.events.push([best.x,best.y+1,best.z,.65]);
  }
}
function advanceHerds(g,dt){
  for(const h of g.herds){
    if(!h.n)continue;
    const s=g.sites[h.target],d=distance(h,s);
    if(d>12){
      const stride=dt*(.52+h.seed%5*.11)*(night(g.time)?1.7:1)/d;
      h.x+=(s.x-h.x)*stride;h.z+=(s.z-h.z)*stride;
    }else if(!s.level)h.target=(h.target+1)%5;
    else if(!g.players.some(p=>distance(p,s)<240)){
      s.hp-=dt*Math.min(4,h.n*.018)/(s.level**2);
      if(s.hp<=0){s.level=0;s.role=0;s.hp=0}
    }
    if(g.foes.length>=g.density||!g.players.some(p=>distance(p,h)<214))continue;
    const rnd=random(h.seed*3123+g.serial+1),n=Math.min(h.n,g.density-g.foes.length);
    for(let j=0,placed=0;j<n*2+8&&placed<n;j++){
      const a=rnd()*Math.PI*2,r=Math.sqrt(rnd())*Math.min(70,10+Math.sqrt(n)*1.5);
      const x=clamp(h.x+cos(a)*r,1,1999),z=clamp(h.z+sin(a)*r,1,1999),y=ground(x,z);
      if(blocked(x,y,z)||water(x,z)||g.players.some(p=>distance(p,{x,z})<14))continue;
      placed++;const id=++g.serial;
      g.foes.push({x,z,y,hp:1,id,home:h.seed,speed:0,gait:rnd(),kind:id%9?'walker':'runner',cool:0,yaw:a});h.n--;
    }
  }
}
function walk(a,target,stride){
  const angle=atan2(target.x-a.x,target.z-a.z);
  a.yaw=angle;
  // Slide along an obstacle, then turn back toward the goal.
  const s=a.id%2?1:-1;
  for(const turn of [0,.74*s,-.74*s,1.54*s,-1.54*s]){
    const x=a.x+sin(angle+turn)*stride,z=a.z+cos(angle+turn)*stride;
    if(x<0||z<0||x>2000||z>2000||blocked(x,a.y,z,.29)||water(x,z))continue;
    place(a,x,z);return true;
  }
  return false;
}
function autoFire(g,a,range){
  if(a.cool>0)return;
  const e=nearest(g.foes,a,b=>b.hp>0);
  if(e&&distance(a,e)<range&&visible(a,e,a.bot?1.55:3.2)){
    defeat(g,e,a.bot?a:null);a.shots++;a.cool=a.bot?.67:a.level===3?.21:.37;
    if(a.bot)a.yaw=atan2(e.x-a.x,e.z-a.z);
    g.events.push([e.x,e.y+1,e.z,.35,a.x,a.y+(a.bot?1.35:3.2),a.z]);
  }
}
export function night(t){return t%720>480}
export function tick(g,inputs={},dt=step){
  g.time+=dt;g.events=[];
  const humans=g.players.filter(p=>!p.bot);
  if(g.rescue&&g.time>=g.rescue.until)g.rescue=null;
  if(g.time>=(g.nextCall??65)){
    // Pick a distress site away from the squad, but reachable on foot.
    const choices=[['Grain silo',423,466,20],['Millbrook roof',815,864,32],['Control tower',1570,1478,24],
      ['Pine Ridge',1682,360,109],['Boathouse',902,379,0],['Hangar',1496,1466,0]];
    const available=choices.filter(([,x,z])=>humans.every(p=>distance(p,{x,z})>45));
    const [name,x,z,y]=available[Math.floor(random(127+g.serial+Math.floor(g.time))()*available.length)]||choices[0];
    g.rescue={name,x,z,y,until:g.time+260};g.nextCall=g.time+315;
  }
  for(const p of g.players){
    p.shield-=dt;p.cool-=dt;
    if(p.down){
      p.down-=dt;
      const ally=nearest(g.players,p,a=>a!==p&&!a.down&&a.seat<0);
      if(ally&&distance(ally,p)<3&&abs(ally.y-p.y)<2&&p.down<6){p.down=0;p.hp=65;p.shield=4;note(g,p,'Revived by '+ally.name)}
      else if(p.down<=0){
        const s=g.sites[p.base].level?g.sites[p.base]:g.sites[0];
        place(p,s.x,s.z+5);p.down=0;p.hp=100;p.shield=8;p.climb=null;p.ammo=36;
      }
      continue;
    }
    if(p.bot){
      const leader=nearest(humans,p);
      if(!leader)continue;
      const d=distance(p,leader),v=g.vehicles[leader.seat];
      p.seat=leader.seat;
      if(v||leader.climb||d>28||abs(p.y-leader.y)>3){
        place(p,leader.x,leader.z,leader.y);p.speed=0;
      }else{
        // Keep the space in front of the camera open. Pair up on opposite
        // flanks behind the leader, closing in only when a revive is needed.
        const side=(p.id%2?1:-1)*(p.id%4<2?3.5:2.6),back=p.id%4<2?5.3:2;
        const dx=cos(leader.yaw),dz=sin(leader.yaw);
        const goal=leader.down?leader:{x:leader.x+side*dx-back*dz,z:leader.z+side*dz+back*dx};
        p.speed=distance(p,goal)>.8?Math.min(8,d+2):0;
        if(p.speed){
          const f=p.y;
          walk(p,goal,p.speed*dt);
          p.y=floorAt(p.x,p.z,f);
        }
        autoFire(g,p,31);
      }
      continue;
    }
    const i=inputs[p.id]||{...idle,yaw:p.yaw,pitch:p.pitch};
    if(i.seq)p.ack=i.seq;
    if(i.use)interact(g,p);
    if(i.service)service(g,p);
    if(i.role){
      const s=nearest(g.sites,p);
      if(!s.level||distance(s,p)>8)note(g,p,'Choose a role at a claimed shelter');
      else{s.role=s.role%3+1;note(g,p,s.name+' · '+roles[s.role])}
    }
    if(i.recruit){
      const s=nearest(g.sites,p);
      if(!s.level||distance(s,p)>8)note(g,p,'Recruit at a claimed shelter');
      else if(g.players.length>=5)note(g,p,'Squad full');
      else if(g.stock<4)note(g,p,'Recruiting needs 4 supplies');
      else{g.stock-=4;join(g,'Scout '+g.next,true,s.id);note(g,p,'A survivor joined your squad')}
    }
    if(i.heal&&g.stock&&p.hp<100){g.stock--;p.hp=Math.min(100,p.hp+42)}
    if(i.reload&&p.ammo<36&&!p.reload)p.reload=1.5;
    if(p.reload>0){p.reload=Math.max(0,p.reload-dt);if(!p.reload)p.ammo=36}
    movePerson(g,p,i,dt);
    // A click just before a cooldown or reload ends gets one chance on
    // the next ready tick. Held fire never queues shots after release.
    if(i.tap&&!p.climb&&p.cool<=.10&&p.reload<=.10)p.tapUntil=g.time+.105;
    if(i.fire||p.tapUntil>=g.time){
      const before=p.shots;
      shoot(g,p);
      if(p.shots!==before)delete p.tapUntil;
    }
  }
  for(const s of g.sites){
    s.y=ground(s.x,s.z);
    if(s.level&&s.role===1)for(const p of g.players){
      if(!p.down&&distance(p,s)<13)p.hp=Math.min(100,p.hp+dt*6);
    }
    if(s.level&&s.role===2)for(const v of g.vehicles)if(distance(v,s)<23){
      v.hp=Math.min(100,v.hp+dt*5);v.fuel=Math.min(100,v.fuel+dt*5);
    }
    if(s.level>=2){s.cool-=dt;autoFire(g,s,s.role===3?65:42)}
  }
  advanceHerds(g,dt);
  const targets=[...g.players.filter(p=>!p.down),...g.sites.filter(s=>s.level)];
  const paths=new Map();
  for(const e of g.foes){
    if(!e.hp)continue;
    let a=null,d=Infinity,near=false;
    for(const t of targets){
      const r=(e.x-t.x)**2+(e.z-t.z)**2;
      if(!t.short&&r<290**2)near=true;
      if(r<d&&!(t.bot&&t.seat>=0)){d=r;a=t}
    }
    if(!near&&g.players.some(p=>!p.down)){
      const h=g.herds[e.home];if(!h.n){h.x=e.x;h.z=e.z}
      h.n++;e.hp=0;continue;
    }
    if(!a)continue;
    const vehicle=g.vehicles[a.seat];
    const reach=vehicle?.kind==='combine'?4.2:vehicle?2.45:1.42;
    e.cool-=dt;
    if(d>reach*reach){
      const t=g.time*.47+e.id,spread=Math.min(12,Math.sqrt(d)*.21);
      const target={x:a.x+spread*cos(t),z:a.z+spread*sin(t)};
      e.speed=(e.kind==='runner'?3.8:1.62+(e.id%13)*.065)*(night(g.time)?1.28:1);
      e.gait=(e.gait+e.speed*dt*.49)%1;
      let path;
      if(d>25&&!(a.seat>=0)){
        path=paths.get(a);
        if(!path&&(path=routeTo(a,e)))paths.set(a,path);
      }
      walk(e,path?.next(e)||target,e.speed*dt);
    }else{
      e.speed=0;
      if(Math.abs(a.y-e.y)>2.4||e.cool>0||a.shield>0)continue;
      if(vehicle&&abs(vehicle.speed)>(vehicle.kind==='combine'?2:6)){defeat(g,e,a);continue}
      e.cool=1.15;
      const hurt=7*g.difficulty;
      if(vehicle?.hp>0)vehicle.hp=Math.max(0,vehicle.hp-hurt*.32);
      else a.hp=Math.max(0,a.hp-hurt);
      if(!a.hp){
        if(a.short){a.level=0;a.role=0}
        else{
          if(vehicle){handoff(g,a);a.seat=-1}
          a.down=8;a.climb=null;
        }
      }
    }
  }
  g.foes=g.foes.filter(e=>e.hp>0);
  updateDrums(g,inputs,dt);
}

// The background herd ledger stays on the host. Send positions only for
// nearby individuals, quantized to 4 cm, plus one marker per distant herd.
export function prepareCountyFrame(game){
  const {foes,herds,...state}=game;
  state.herds=herds.filter(h=>h.n).map(h=>({x:Math.round(h.x),z:Math.round(h.z),n:h.n}));
  const data=new TextEncoder().encode(JSON.stringify(state,(k,v)=>typeof v==='number'?Math.round(v*1000)/1000:v));
  return data;
}
// Share the serialized world across every connection for this tick. Each
// recipient still gets only the individuals in their own area.
export function countyPacket(game,who,data=prepareCountyFrame(game)){
  const {foes}=game;
  const buf=new ArrayBuffer(data.length+4+foes.length*11),v=new DataView(buf);
  v.setUint32(0,data.length);new Uint8Array(buf,4,data.length).set(data);
  let n=4+data.length;
  for(const e of foes){
    if((who.x-e.x)**2+(who.z-e.z)**2>300**2)continue;
    v.setUint32(n,e.id);v.setUint16(n+4,Math.round(e.x*25));v.setUint16(n+6,Math.round(e.z*25));
    v.setUint8(n+8,Math.round(e.yaw*128/Math.PI));v.setUint8(n+9,e.gait*255);v.setUint8(n+10,e.speed*32);
    n+=11;
  }
  return n===buf.byteLength?buf:buf.slice(0,n);
}
export function unpackCounty(buf){
  const v=new DataView(buf),len=v.getUint32(0);
  const state=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,len)));
  state.foes=[];
  for(let i=len+4;i<buf.byteLength;i+=11){
    const id=v.getUint32(i),x=v.getUint16(i+4)/25,z=v.getUint16(i+6)/25;
    state.foes.push({id,x,z,y:ground(x,z),yaw:v.getInt8(i+8)*Math.PI/128,gait:v.getUint8(i+9)/255,speed:v.getUint8(i+10)/32,kind:id%9?'walker':'runner'});
  }
  return state;
}
