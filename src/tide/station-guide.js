import {deliveryFor,keepSites} from 'tide/keep-sites.js';
import {inside,dist,clear} from 'tide/shared.js';
import {storeFor} from 'tide/stores.js';

export const stationLevel=q=>q.floor>=7.9?'Roof':q.floor>1.9?'2F':'1F';
export const gateName=q=>Math.abs(q.x)>Math.abs(q.z)?q.x<0?'West':'East':q.z<0?'North':'South';
export function stationRoom(a,p){
  const h=a.hall;
  if(!inside(p,h))return 'Perimeter';
  if(stationLevel(p)==='Roof')return 'Roof';
  const room=h.rooms.find(q=>stationLevel(q)===stationLevel(p)&&inside(p,q));
  return room?.name||(stationLevel(p)==='2F'?'Gallery':'Generator hall');
}

// All three locator displays should point to the same next turn. On the
// gallery, use the open end of the stair rail. Downstairs, skirt its wall.
export function supplyWaypoint(a,p){
  const desk=storeFor(a);
  if(!desk?.radio||!a.hall||!inside(p,a.hall))return desk;
  const {hatch,stair:s}=a.hall;
  const mark=(q,name)=>({x:q.x,z:q.z,floor:p.floor,name});
  if(stationLevel(p)==='Roof')return mark(hatch,'Hatch · Space to descend');
  const side=p.x<s.x?s.x0-1.35:s.x1+1.35;
  const leavingStairs=p.z>s.low.z+.32&&p.z<s.z0&&p.x>s.x0-.6&&p.x<s.x1+.6;
  if(inside(p,s)||(p.floor>0&&p.floor<s.high.floor)||(!p.floor&&leavingStairs))
    return mark(s.low,'Down the stairs');
  const corner={x:side,z:s.low.z-.2};
  if(p.floor>=s.high.floor){
    if(dist(p,s.high)<.76)return mark(s.low,'Down the stairs');
    if(p.z<s.z0&&Math.abs(p.x-s.x)<s.w/2+.75)return mark(corner,'Around the railing');
    if(p.z<s.z1+.55)return mark({x:side,z:s.high.z},'Around the railing');
    return mark(s.high,'Top of stairs');
  }
  if(clear(p,desk,.34,a.fixed))return desk;
  if(p.z<s.z0&&Math.abs(p.x-s.x)<s.w/2+.75)return mark(corner,'Around the stairs');
  if(p.z<s.z1+1.85){
    const aisle={x:side,z:desk.z};
    // Approach the generator on the same side that the player is on.
    if(!clear(p,aisle,.34,a.fixed)&&p.x>0)aisle.x=2.55;
    return mark(aisle,'South aisle');
  }
  return desk;
}

const sites=keepSites(),generator={x:0,z:0,floor:0};
const drop=sites.find(q=>q.type==='drop');
// Select one task at a time. An urgent repair takes precedence over the
// standing radio prompt, but a delivery remains marked until collected.
export function stationGuide(s,p,a){
  const k=s.keep,hp=s.core?Math.ceil(s.core.hp/10):null;
  const urgent=hp!==null&&(s.core.underAttack||hp<=30);
  let active=0,worst,priority=0;
  for(const [i,u] of k.units.entries()){
    if(!u)continue;
    if(sites[i].type==='roof')active++;
    // A crossing is expected traffic. Reserve repair directions for
    // perimeter segments too worn to be restored by the free service.
    else if(u.hp/u.max>.4)continue;
    const danger=(u.attacked?2:0)+1-u.hp/u.max;
    if(danger>.6&&danger>priority){worst=sites[i];priority=danger}
  }
  const order=deliveryFor(k,p);
  const markers=[];
  if(urgent)markers.push({q:generator,title:'Generator',color:'#ff8567'});
  else if(worst)markers.push({q:worst,title:worst.name,color:'#ffad71'});
  const ready=k.drop||order?.eta===0,eta=order?.eta||k.eta;
  if(ready||eta>0){
    const title=!ready?'Helicopter '+Math.ceil(eta)+'s':order?.eta===0?
      order.id===null?'Spare order':k.drop?'Order + team crate':'Your order':'Squad crate';
    markers.push({q:drop,title,color:ready?'#80efd5':'#ffcf68'});
  }
  const empty=p.loadout?.slice(0,2).every(c=>c.mag+c.stock<10);
  if(!markers.length&&empty&&p.cacheWave!==s.wave+Number(s.phase==='break')){
    const floor=stationLevel(p)==='1F'?'1F':'2F';
    const ammo=a.stations.find(q=>q.id==='ammo'&&stationLevel(q)===floor);
    if(ammo)markers.push({q:ammo,title:'Ammo',color:'#ffcf68'});
  }
  const open=s.bars.filter(v=>!v).length;
  const info=urgent?'Generator hall · E repair $100':
    worst?(priority>=2?'Under attack · ':'Repair now · ')+worst.name:
    ready?'Collect supplies · east roof':
    eta>0?'Helicopter in '+Math.ceil(eta)+'s · east roof':
    markers[0]?.title==='Ammo'?'Ammo low · '+stationRoom(a,markers[0].q):
    !k.ordered?'Supply radio · 1F, south of stairs':
    open?open+' bridge'+(open>1?'s':'')+' down · hold E at wheel':'Bridges raised · watch the windows';
  return {hp,active,urgent,info,markers:markers.filter(m=>dist(m.q,p)>2.35||stationLevel(m.q)!==stationLevel(p))};
}
