import {indexCrowd,separate} from 'tide/swarm.js';
import {expeditions,tasks,levels,trainX} from 'tide/expeditions.js';
import {activateKit,useGoal,missionTick,fieldBot,pursuit} from 'tide/field-jobs.js';
import {newRoute,routes,dispatch,useDispatch,escort} from 'tide/lifeline.js';
import {arrivals} from 'tide/arrivals.js';
import {market,relays} from 'tide/lantern.js';
import {drums,updateDrums} from 'tide/field-physics.js';
import {routeTo,size,places,stairs,caches,water,ground,blocked,visible,floorAt,guardStep,posts,nearest,distance,clamp,random,river,width} from 'tide/county-land.js';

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
  const mode=Object.hasOwn(expeditions,options.mode)?options.mode:'county';
  const mission=mode==='county'?null:{mask:0,started:false,held:0};
  if(!mission){
    add('pickup',405,496,Math.PI);add('tractor',383,502,Math.PI);
    add('atv',370,163,Math.PI);add('bus',306,521,Math.PI/2);
    add('rig',542,463,Math.PI/2);add('plane',605,504);
    add('boat',river(332)-width(332)+5,332,Math.PI);add('heli',560,480);add('combine',419,549,Math.PI);
    add('pickup',292,499,Math.PI);add('atv',193,197,Math.PI);add('rig',145,88);
  }
  const rnd=random(925),herds=[];
  const density=clamp(Math.round(Number(options.density)||100),25,limit);
  const total=clamp(Math.round(Number(options.total)||5000),density,50000);
  for(let n=total,i=0;n>0;i++){
    const site=places[i%5],angle=rnd()*Math.PI*2,r=i<5?140:220+rnd()*550;
    const x=clamp(site.x+sin(angle)*r,10,size-10),z=clamp(site.z+cos(angle)*r,10,size-10);
    herds.push({x:i===0?400:x,z:i===0?340:z,target:i%5,n:Math.min(n,i<5?density:500),seed:i});
    n-=herds.at(-1).n;
  }
  return {version:3,mode,mission,line:mission?null:newRoute(),works:[],signal:{mask:0,started:false,held:0},density,total,difficulty:clamp(Number(options.difficulty)||1,.5,2),time:0,stock:8,kills:0,
    sites:places.map((s,i)=>({...s,id:i,level:0,hp:0,cool:0,shots:0,role:0})),
    vehicles,drums:drums(),herds,players:[],foes:[],taken:{},next:1,serial:0,events:[],victory:false};
}
export function join(g,name,bot=false,site=0,kit='rescue'){
  const atRow=site===5,s=atRow?market:g.sites[site],id=g.next++;
  const slot=[0,1,2,3,4].find(i=>!g.players.some(q=>q.slot===i));
  const p={id,name,bot,slot,kit,kitAt:0,buildAt:1+slot*1.1,x:s.x+(bot?id%2?2:-2:0),z:s.z+(site===0?bot?12:18:bot?9:5),y:ground(s.x,s.z),yaw:0,pitch:site===0?.115:0,vy:0,
    hp:100,speed:0,seat:-1,base:site,ammo:36,reload:0,cool:0,climb:null,kills:0,shield:5,down:0,ack:0,shots:0};
  if(!atRow&&slot){
    const offsets=[[-2,1],[2,1],[-2,3],[2,3],[0,-2]];
    const [dx,dz]=offsets.find(([dx,dz])=>!blocked(s.x+dx,p.y,p.z+dz)&&
      g.players.every(a=>(a.x-s.x-dx)**2+(a.z-p.z-dz)**2>1))||[0,0];
    place(p,s.x+dx,p.z+dz);
  }
  if(atRow){
    // A late join can reuse a vacated spot.
    const slots=bot?[[2,2],[-2,3],[3,4],[0,2]]:[[0,0],[2,2],[-2,3],[3,4],[0,2]];
    const [dx,dz]=slots.find(([x,z])=>g.players.every(a=>(a.x-s.x-x)**2+(a.z-s.z-z)**2>1))||[0,0];
    Object.assign(p,{x:s.x+dx,z:s.z+dz,yaw:.56,pitch:.12,base:0,row:true});
  }
  if(g.mission){
    const [x,z,yaw]=expeditions[g.mode].spawn;
    place(p,x+slot*1.35,z+slot%2*2);p.yaw=yaw;p.pitch=0;p.row=false;
  }
  g.players.push(p);return p;
}
export function drop(g,p){
  handoff(g,p);
  g.players=g.players.filter(a=>a!==p);
}
function note(g,p,message){p.msg=message;p.until=g.time+3.6}
const cost=[4,8,12];
export function action(g,p){
  if(p.mount!=null)return {type:'unmount',label:'Leave window post'};
  const seat=g.vehicles[p.seat];
  if(seat)return {label:flying(seat)&&seat.y>ground(seat.x,seat.z)+.6?'Land to exit':'Exit '+fleet[seat.kind],type:'exit'};
  const choices=[];
  function offer(obj,d,type,label,id){
    const r=distance(p,obj);
    if(r<=d&&abs(p.y-(obj.y??ground(obj.x,obj.z)))<2.4)choices.push({type,label,id,r});
  }
  if(g.mission){
    if(p.aboard)return;
    for(const q of tasks(g))if(!g.mission.started||g.mission.arrived&&!g.mission.departed)offer(q,4,'goal',q.name,q.id);
  }
  if(g.line)for(let i=0;i<routes.length;i++){
    const task=dispatch(g,i);
    if(task&&!task.active&&distance(p,task)<3.3&&visible(p,task))offer(task,3.3,'dispatch',task.name,i);
  }
  const {mask,started}=g.signal;
  if(!(mask&1))offer(relays[0],4,'signal','Restart tram power',0);
  if(!(mask&2))offer(relays[1],4,'signal','Collect medical kits',1);
  if(mask===3&&!started)offer(relays[2],4,'signal','Call for rescue',2);
  if(g.rescue)offer(g.rescue,4,'rescue','Rescue survivor',0);
  for(const [i,v] of g.vehicles.entries())if(!v.wreck&&(!v.driver||v.kind!=='atv'))offer(v,v.kind==='boat'?10:5,'seat',(v.driver?'Ride in ':'Enter ')+fleet[v.kind],i);
  for(const [i,s] of stairs.entries()){
    offer(s.points[0],4,'up','Climb · '+s.label,i);
    offer(s.points.at(-1),4,'down','Descend · '+s.label,i);
  }
  for(const [i,c] of caches.entries()){
    if(g.taken[i]>g.time||distance(p,c)>3)continue;
    if(visible(p,{...c,y:c.y??ground(c.x,c.z)}))offer(c,3,'loot',c.station?'Restock ammo + supplies':'Collect supplies + ammo',i);
  }
  for(const [i,w] of posts.entries())if(distance(p,w)<2.05&&(p.z-w.z)*(w.yaw?1:-1)<.85&&visible(p,w)&&!g.players.some(q=>q.mount===i))offer(w,2.05,'mount','Use window post',i);
  if(!g.mission)for(const s of g.sites){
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
    if(x>1&&z>1&&x<size-1&&z<size-1&&!blocked(x,ground(x,z),z)&&!water(x,z)&&
      !g.players.some(q=>q!==p&&q.seat<0&&hypot(q.x-x,q.z-z)<1.15)){
      handoff(g,p);p.seat=-1;place(p,x,z);return;
    }
  }
  note(g,p,'Move closer to shore');
}
export function interact(g,p){
  if(p.climb){
    const c=p.climb;
    if(stairs[c.ix].label==='Skybridge'&&c.t<2)c.stop=true;
    return;
  }
  const a=action(g,p);
  if(!a||p.down)return;
  const ix=a.id;
  if(a.type==='unmount'){delete p.mount;return}
  if(a.type==='mount'){
    const q=posts[ix];
    place(p,q.x,q.z,q.y);p.mount=ix;p.yaw=q.yaw;p.pitch=0;p.speed=p.reload=0;
    return;
  }
  if(a.type==='dispatch')return useDispatch(g,ix);
  if(a.type==='goal')return useGoal(g,p,ix);
  if(a.type==='signal'){
    const mission=g.signal;
    if(ix<2)mission.mask|=1<<ix;
    else mission.started=true;
    if(ix===1)for(const q of g.players)if(!q.down)q.hp=100;
    for(const q of g.players)note(g,q,ix===2?'Rescue inbound · Stay within 14 m':mission.mask===3?'Signal ready · Reach Linden Square':ix?'Clinic secured · Squad healed':'Tram power restored');
    return;
  }
  if(a.type==='exit')return leave(g,p,g.vehicles[p.seat]);
  if(a.type==='rescue'){
    const call=g.rescue;g.rescue=null;g.stock+=10;
    if(g.players.length<(g.capacity||5)){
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
    g.taken[ix]=g.time+(caches[ix].station?60:180);g.stock+=4;p.ammo=36;p.reload=0;
    p.hp=Math.min(100,p.hp+20);note(g,p,'Ammo full  ·  +4 supplies');
  }else{
    const s=g.sites[ix],n=ix===0&&!s.level?0:cost[s.level]||0;
    if(g.stock<n)return note(g,p,'Find green supply crates · '+(n-g.stock)+' more needed');
    g.stock-=n;s.level=Math.min(3,s.level+1);s.hp=180*s.level;
    p.row=false;p.base=ix;p.hp=100;p.ammo=36;
    note(g,p,s.name+' · '+['','Claimed','Sentry online','Fortified'][s.level]);
    if(g.sites.every(q=>q.level)&&!g.victory){g.victory=true;note(g,p,'All five shelters secured · Hold the county')}
  }
}
function service(g,p){
  const v=g.vehicles[p.seat];
  if(v){
    const price=g.line?.done&1?1:2;
    if(g.stock<price)return note(g,p,'Repairs need '+price+(price===1?' supply':' supplies'));
    g.stock-=price;v.fuel=v.hp=100;delete v.burning;note(g,p,'Refueled and repaired');
  }else{
    const s=nearest(g.sites,p);
    if(distance(s,p)>9||!s.level)return note(g,p,'Stand near a claimed shelter to recover vehicles');
    let count=0;
    for(const a of g.vehicles)if(!a.driver&&(a.wreck||a.home.some((n,i)=>i<2&&Math.abs(n-[a.x,a.z][i])>1))){
      if(a.wreck){a.hp=a.fuel=100;delete a.wreck;delete a.burning}
      const [x,z,yaw]=a.home;Object.assign(a,{x,z,yaw,speed:0,y:ground(x,z)});count++;
    }
    note(g,p,count+' parked vehicles returned home');
  }
}
// A shared damage budget prevents a dense crowd from skipping the
// warnings in a single simulation tick. Fire continues after evacuation.
function vehicleDamage(g,v,hurt){
  if(v.wreck||v.hitAt>g.time)return;
  v.hitAt=g.time+.24;
  v.hp=v.hp>25?Math.max(25,v.hp-Math.min(4,hurt*.47)):Math.max(0,v.hp-.72);
}
function damageTick(g,dt){
  for(const [i,v] of g.vehicles.entries()){
    if(v.wreck){v.y=Math.max(ground(v.x,v.z),v.y-dt*12);continue}
    if(v.hp>25){delete v.burning;continue}
    if(!v.burning){
      v.burning=true;
      for(const q of g.players)if(q.seat===i)note(g,q,'Vehicle on fire · Repair or exit');
    }
    v.hp=Math.max(0,v.hp-dt*3);
    if(v.hp>0)continue;
    v.wreck=true;v.speed=v.fuel=v.driver=0;delete v.burning;
    g.events.push([v.x,v.y+1,v.z,5.6]);
    for(const e of g.foes)if(e.hp&&abs(e.y-v.y)<3&&distance(e,v)<5.6&&visible(v,e))defeat(g,e,null);
    for(const q of g.players)if(q.seat===i){
      q.seat=-1;leave(g,q,v);
      if(water(q.x,q.z)||blocked(q.x,q.y,q.z))place(q,365,309);
      q.hp=Math.max(1,q.hp-38);q.shield=2;q.speed=0;
      note(g,q,'Wrecked · Recover at a claimed shelter');
    }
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
  const x=clamp(v.x+dx,4,size-4),z=clamp(v.z+dz,4,size-4);
  const rise=ground(x,z);
  if(air){
    const lift=powered&&(heli||v.speed>18)&&!input.crouch;
    const overWater=water(x,z);
    v.y=clamp(v.y+dt*(lift?input.jump?13:heli?0:agl<24?7:0:-8),rise+(overWater?1:0),230);
    if(!powered&&v.y<=rise+.2)v.speed=0;
    if(blocked(x,v.y,z,1.1)&&v.y>rise+.3)v.y=Math.min(230,v.y+dt*14);
  }
  if(boat?Math.abs(x-river(z))<width(z)-1&&z>150&&!(x<477&&Math.abs(z-325)<5.7):((air&&v.y>rise+.3)||!water(x,z))&&!blocked(x,v.y,z,1.1)){
    v.x=x;v.z=z;if(!air)v.y=rise;
  }else v.speed=0;
  place(p,v.x,v.z,v.y);p.speed=abs(v.speed);
}
// Pure movement is also used to replay unacknowledged online inputs.
export function movePerson(g,p,input,dt=step){
  if(p.down||p.aboard)return;
  p.pitch=input.pitch;
  if(p.mount!=null){
    if(input.f||input.r||input.jump)delete p.mount;
    else{
      const facing=posts[p.mount].yaw,d=input.yaw-facing;
      if(!input.use)p.yaw=facing+clamp(atan2(sin(d),cos(d)),-1.05,1.05);
      p.pitch=clamp(p.pitch,-.53,.48);p.speed=0;
      return;
    }
  }
  if(p.climb){
    const c=p.climb,pts=stairs[c.ix].points,n=c.end??pts.length-1;
    let travel=dt*14;
    while(c.t<n&&travel>0){
      const at=Math.floor(c.t),j=c.dir>0?at:n-1-at;
      const a=pts[j],b=pts[j+1],len=hypot(b.x-a.x,b.y-a.y,b.z-a.z);
      const left=(at+1-c.t)*len;
      c.t=travel>=left?at+1:c.t+travel/len;
      travel-=left;
    }
    if(c.stop&&c.t>=2)c.t=2;
    const t=c.dir>0?c.t:n-c.t,i=Math.min(n-1,Math.floor(t)),f=t-i,a=pts[i],b=pts[i+1];
    place(p,a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f,a.y+(b.y-a.y)*f);
    if(c.t>=n||c.stop&&c.t>=2)p.climb=null;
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
  const [l,right,top,bottom]=expeditions[g.mode].bounds;
  const x=clamp(p.x+dx,l,right),z=clamp(p.z+dz,top,bottom);
  const ok=(a,b)=>!(g.mode==='rail'&&Math.abs(b-70)<2.12&&a>=trainX(g)-67&&a<=trainX(g)+6.4)&&!blocked(a,p.y,b)&&!guardStep(p,a,b)&&(!water(a,b)||floorAt(a,b,p.y)>.1);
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
  for(const k of ['jump','sprint','fire','tap','crouch','use','service','heal','reload','recruit','role','kit'])out[k]=i[k]===true;
  return out;
}
function defeat(g,e,p){
  if(!e.hp)return;
  e.hp=0;g.kills++;
  if(g.events.length<96)g.events.push([e.x,e.y,e.z,-1,e.id,e.yaw]);
  if(p)p.kills++;
  if(!(g.kills%5))g.stock++;
}
function wound(g,e,p){
  if(e.hp<=1)return defeat(g,e,p);
  e.hp--;
  // Keep the target tangible while hurt. Repeated hits do not keep
  // extending a stun, and an existing swing recovers before the next one.
  if(!e.hurt){e.hurt=.32;e.cool=Math.max(e.cool,.32)}
}
function shoot(g,p){
  const v=g.vehicles[p.seat],air=flying(v),mounted=p.mount!=null||v&&['rig','pickup'].includes(v.kind);
  if(p.cool>0||p.reload>0||p.climb)return;
  if(!v&&!mounted){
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
    wound(g,best,p);p.hit=g.time;p.lethal=!best.hp;g.events.push([best.x,best.y+1,best.z,.65]);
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
  }
  arrivals(g);
}
function defend(g,humans,dt){
  const m=g.signal;
  if(!m.started||m.mask===7)return;
  if(!humans.some(p=>!p.down&&p.seat<0&&p.y<2&&distance(p,relays[2])<=14))return;
  m.held=Math.min(30,m.held+dt);
  if(m.held>=30){
    m.mask=7;g.stock+=16;
    if(g.players.length<(g.capacity||5)){
      const ally=join(g,'June',true,5);
      place(ally,relays[2].x-3,relays[2].z+2);
    }
    for(const q of g.players){
      q.row=false;
      if(!q.down){q.hp=100;q.ammo=36}
      note(g,q,'Last Light · Evacuation complete · +16 supplies');
    }
  }
}
function walk(a,target,stride){
  const angle=atan2(target.x-a.x,target.z-a.z);
  // Slide along an obstacle, then turn back toward the goal.
  const s=a.id%2?1:-1;
  for(const turn of [0,.74*s,-.74*s,1.54*s,-1.54*s]){
    const x=a.x+sin(angle+turn)*stride,z=a.z+cos(angle+turn)*stride;
    if(x<0||z<0||x>size||z>size||blocked(x,a.y,z,.29)||water(x,z))continue;
    const y=floorAt(x,z,a.y);
    if(a.y>=3.8&&y<a.y-.5&&target.y>=3.8||a.y>.1&&guardStep(a,x,z,.27))continue;
    const heading=angle+turn;
    if(a.bot)a.yaw=heading;
    else{
      const diff=heading-a.yaw;
      a.yaw+=clamp(atan2(sin(diff),cos(diff)),-.37,.37);
    }
    place(a,x,z,y);return true;
  }
  return false;
}
function autoFire(g,a,range){
  if(a.cool>0)return;
  // A hidden neighbour behind a shop wall must not prevent a teammate
  // from responding to a visible threat in the same street.
  let e=null,best=range*range;
  for(const b of g.foes){
    if(!b.hp)continue;
    const d=(a.x-b.x)**2+(a.z-b.z)**2;
    if(d>=best||!visible(a,b,a.bot?1.55:3.2))continue;
    e=b;best=d;
  }
  if(e){
    wound(g,e,a.bot?a:null);a.shots++;a.cool=a.bot?.36:a.level===3?.13:.22;
    if(a.bot)a.yaw=atan2(e.x-a.x,e.z-a.z);
    g.events.push([e.x,e.y+1,e.z,.14]);
  }
}
export function night(t){return t%720>480}
export function tick(g,inputs={},dt=step){
  g.time+=dt;g.events=[];
  const humans=g.players.filter(p=>!p.bot);
  if(g.rescue&&g.time>=g.rescue.until)g.rescue=null;
  if(!g.mission&&g.time>=(g.nextCall??65)){
    // Pick a distress site away from the squad, but reachable on foot.
    const choices=[['Grain silo',423,466,20],['Millbrook roof',130,168,8],['Control tower',569,421,24],
      ['Pine Ridge',366,138,49],['Boathouse',365,292,0],['Hangar',534,412,0]];
    const available=choices.filter(([,x,z])=>humans.every(p=>distance(p,{x,z})>45));
    const [name,x,z,y]=available[Math.floor(random(127+g.serial+Math.floor(g.time))()*available.length)]||choices[0];
    g.rescue={name,x,z,y,until:g.time+260};g.nextCall=g.time+315;
  }
  for(const p of g.players){
    p.shield-=dt;p.cool-=dt;
    if(p.aboard){
      p.x=trainX(g)-48.8+p.slot*1.45-2.9;p.z=70;p.y=2.95;
      p.yaw=inputs[p.id]?.yaw??p.yaw;p.pitch=inputs[p.id]?.pitch??p.pitch;continue;
    }
    if(g.mode==='rail'&&Math.abs(p.z-70)<2.14&&p.x>trainX(g)-67&&p.x<trainX(g)+6.4)p.z=p.z<70?67.78:72.22;
    if(p.down){
      p.down-=dt;
      // A player on another floor must not hide a reachable rescuer.
      const ally=p.down<6&&nearest(g.players,p,a=>a!==p&&!a.down&&!a.aboard&&a.seat<0&&
        abs(a.y-p.y)<2&&distance(a,p)<3&&visible(a,p));
      if(ally){p.down=0;p.hp=65;p.shield=4;note(g,p,'Revived by '+ally.name)}
      else if(p.down<=0){
        const s=p.row?market:g.sites[p.base].level?g.sites[p.base]:g.sites[0];
        if(g.mission){const [x,z]=expeditions[g.mode].spawn;place(p,x,z)}
        else place(p,s.x,s.z+(p.row?0:5));
        p.down=0;p.hp=100;p.shield=8;p.climb=null;p.ammo=36;
      }
      continue;
    }
    if(p.bot){
      fieldBot(g,p,humans,dt,walk,movePerson);
      if(!p.climb&&p.seat<0)autoFire(g,p,27);
      continue;
    }
    const i=inputs[p.id]||{...idle,yaw:p.yaw,pitch:p.pitch};
    if(i.seq)p.ack=i.seq;
    if(i.use)interact(g,p);
    if(i.service)service(g,p);
    if(i.kit&&p.seat<0)activateKit(g,p);
    if(i.role){
      const s=nearest(g.sites,p);
      if(!s.level||distance(s,p)>8)note(g,p,'Choose a role at a claimed shelter');
      else{s.role=s.role%3+1;note(g,p,s.name+' · '+roles[s.role])}
    }
    if(i.recruit){
      const s=nearest(g.sites,p);
      if(!s.level||distance(s,p)>8)note(g,p,'Recruit at a claimed shelter');
      else if(g.players.length>=(g.capacity||5))note(g,p,'Squad full');
      else if(g.stock<4)note(g,p,'Recruiting needs 4 supplies');
      else{g.stock-=4;join(g,'Scout '+g.next,true,s.id);note(g,p,'A survivor joined your squad')}
    }
    if(i.heal&&g.stock&&p.hp<100){g.stock--;p.hp=Math.min(100,p.hp+(g.line?.done&2?70:42))}
    if(i.reload&&p.mount==null&&p.ammo<36&&!p.reload)p.reload=1.5;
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
    if(s.level&&s.role===2)for(const v of g.vehicles)if(!v.wreck&&distance(v,s)<23){
      v.hp=Math.min(100,v.hp+dt*5);v.fuel=Math.min(100,v.fuel+dt*5);
    }
    if(s.level>=2){s.cool-=dt;autoFire(g,s,s.role===3?65:42)}
  }
  if(g.lure&&g.lure.until<=g.time)g.lure=null;
  g.works=g.works.filter(w=>w.hp>0&&w.until>g.time);
  for(const w of g.works)if(w.kind==='sentry'){w.cool-=dt;autoFire(g,w,19)}
  if(g.mission)missionTick(g,humans,dt);
  else{defend(g,humans,dt);escort(g,humans,dt)}
  advanceHerds(g,dt);
  const targets=[...g.players.filter(p=>!p.down),...g.sites.filter(s=>s.level)];
  const paths=new Map();
  for(const e of g.foes)e.floor=e.y;
  indexCrowd(g);
  for(const e of g.foes){
    if(!e.hp)continue;
    if(e.hurt)e.hurt=Math.max(0,e.hurt-dt);
    if(g.mode==='rail'&&Math.abs(e.z-70)<1.97&&e.x>trainX(g)-67&&e.x<trainX(g)+6.4){
      defeat(g,e,null);continue;
    }
    let a=null,d=Infinity,near=false;
    for(const t of targets){
      const r=(e.x-t.x)**2+(e.z-t.z)**2;
      if(!t.short&&!t.bot&&r<106**2)near=true;
      if(r<d&&!(t.bot&&t.seat>=0)){d=r;a=t}
    }
    if(!near&&humans.some(p=>!p.down)&&!humans.some(p=>distance(p,e)<275&&visible(p,e))){
      const h=g.herds[e.home];if(!h.n){h.x=e.x;h.z=e.z}
      h.n++;e.hp=0;continue;
    }
    if(!a)continue;
    if(g.lure&&distance(g.lure,e)<23)a=g.lure;
    a=pursuit(e,a,dt,movePerson,g);
    if(!a)continue;
    d=(a.x-e.x)**2+(a.z-e.z)**2;
    const vehicle=g.vehicles[a.seat];
    let barrier;
    for(const w of g.works){
      if(Math.abs(w.y-e.y)>2||w.hp<=0||Math.abs(e.x-w.x)>2.4||Math.abs(e.z-w.z)>1.15)continue;
      barrier=w;break;
    }
    if(barrier){e.speed=0;e.cool-=dt;if(e.cool<=0){barrier.hp-=12;e.cool=.82}continue}
    const reach=a.id==null&&a!==g.lure ? .15 : vehicle?.kind==='combine'?4.2:vehicle?2.45:1.42;
    e.cool-=dt;
    const occluded=d<=25&&!visible(e,a,1.24,1.24);
    if(d>reach*reach||occluded){
      // A stable lane per infected avoids the old orbiting target.
      const t=e.id*2.39996,spread=a.waypoint?0:Math.min(8,Math.max(0,Math.sqrt(d)-3)*.16);
      const target={x:a.x+spread*cos(t),z:a.z+spread*sin(t),y:a.y};
      e.speed=(e.kind==='runner'?3.8:1.62+(e.id%13)*.065)*(night(g.time)?1.28:1);

      let path;
      if((d>25||occluded)&&e.y<ground(e.x,e.z)+.5&&!(a.seat>=0)){
        path=paths.get(a);
        if(!path&&(path=routeTo(a,e)))paths.set(a,path);
      }
      const goal=path&&(occluded||d>=65**2||!path.clear(e,target))?path.next(e)||target:target;
      const x=e.x,z=e.z,dx=goal.x-x,dz=goal.z-z;
      const scale=e.speed/Math.max(.01,hypot(dx,dz));
      const [vx,vz]=separate(g,e,dx*scale,dz*scale,.72);
      const easing=1-Math.exp(-dt*12);
      e.vx=(e.vx||0)*(1-easing)+vx*easing;
      e.vz=(e.vz||0)*(1-easing)+vz*easing;
      const recover=e.hurt?1-.78*(e.hurt/.32):1;
      const stride=Math.min(e.speed*1.12,hypot(e.vx,e.vz),hypot(dx,dz)/dt)*dt*recover;
      if(stride>.001)walk(e,{x:x+e.vx,z:z+e.vz,y:a.y},stride);
      const moved=hypot(e.x-x,e.z-z);
      e.speed=moved/dt;
      // Match the rig's walk and run clip lengths in metres.
      const f=clamp((e.speed-1.5)/2.27,0,1);
      e.gait=(e.gait+moved/(1.26+.79*f*f*(3-2*f)))%1;
    }else{
      e.speed=e.vx=e.vz=0;
      const facing=atan2(a.x-e.x,a.z-e.z)-e.yaw;
      e.yaw+=clamp(atan2(sin(facing),cos(facing)),-.44,.44);
      if(a===g.lure||Math.abs(a.y-e.y)>2.4||e.cool>0||!vehicle&&a.shield>0)continue;
      if(vehicle&&abs(vehicle.speed)>(vehicle.kind==='combine'?2:6)){defeat(g,e,a);continue}
      e.cool=1.15;
      const hurt=7*g.difficulty;
      if(vehicle?.hp>0)vehicleDamage(g,vehicle,hurt);
      else a.hp=Math.max(0,a.hp-hurt);
      if(!a.hp){
        if(a.short){a.level=0;a.role=0}
        else{
          if(vehicle){handoff(g,a);a.seat=-1}
          a.down=8;a.climb=null;delete a.mount;
        }
      }
    }
  }
  damageTick(g,dt);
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
  const buf=new ArrayBuffer(data.length+4+foes.length*13),v=new DataView(buf);
  v.setUint32(0,data.length);new Uint8Array(buf,4,data.length).set(data);
  let n=4+data.length;
  for(const e of foes){
    if((who.x-e.x)**2+(who.z-e.z)**2>300**2)continue;
    v.setUint32(n,e.id);v.setUint16(n+4,Math.round(e.x*25));v.setUint16(n+6,Math.round(e.z*25));
    v.setUint8(n+8,Math.round(e.yaw*128/Math.PI));v.setUint8(n+9,e.gait*255);
    // 0–191 covers walking and sprinting. Preserve a short flinch with
    // three bits of speed and two of recovery, or a stationary swipe.
    const pose=e.hurt?192+8*Math.min(3,Math.floor(e.hurt*12.5))+Math.min(7,Math.round(e.speed)):
      e.speed<.01&&e.cool>.6?224+Math.min(31,Math.round((e.cool-.6)*56)):Math.min(191,e.speed*32);
    v.setUint8(n+10,pose);
    v.setUint16(n+11,Math.round(e.y*100));n+=13;
  }
  return n===buf.byteLength?buf:buf.slice(0,n);
}
export function unpackCounty(buf){
  const v=new DataView(buf),len=v.getUint32(0);
  const state=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,len)));
  state.foes=[];
  for(let i=len+4;i<buf.byteLength;i+=13){
    const id=v.getUint32(i),x=v.getUint16(i+4)/25,z=v.getUint16(i+6)/25;
    const stride=v.getUint8(i+10);
    state.foes.push({id,x,z,y:v.getUint16(i+11)/100,yaw:v.getInt8(i+8)*Math.PI/128,gait:v.getUint8(i+9)/255,
      speed:stride>=224?0:stride>=192?stride&7:stride/32,
      hurt:stride>=192&&stride<224?((stride>>3&3)+1)*.08:0,
      cool:stride>=224 ? .6+(stride-224)/56 : 0,kind:id%9?'walker':'runner'});
  }
  return state;
}

// Changes only the unspawned reserve. Never remove a live infected to
// satisfy a smaller slider value, or restore a previously defeated one.
export function tuneCounty(g,values){
  if(levels.includes(values.difficulty))g.difficulty=values.difficulty;
  if(Number.isInteger(values.density))g.density=clamp(values.density,25,limit);
  if(!Number.isInteger(values.amount))return;
  const floor=g.kills+g.foes.filter(e=>e.hp).length;
  const total=clamp(values.amount,Math.max(50,floor),50000);
  let left=total-floor;
  for(const h of g.herds){h.n=Math.min(h.n,left);left-=h.n}
  if(left)g.herds[0].n+=left;
  g.total=total;
}
