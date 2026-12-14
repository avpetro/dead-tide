import {deliveryFor,keepSites} from 'tide/keep-sites.js';
import {inside,dist} from 'tide/shared.js';

export const stationLevel=q=>q.floor>=7.9?'Roof':q.floor>1.9?'2F':'1F';
export const gateName=q=>Math.abs(q.x)>Math.abs(q.z)?q.x<0?'West':'East':q.z<0?'North':'South';
export function stationRoom(a,p){
  const h=a.hall;
  if(!inside(p,h))return 'Perimeter';
  if(stationLevel(p)==='Roof')return 'Roof';
  const room=h.rooms.find(q=>stationLevel(q)===stationLevel(p)&&inside(p,q));
  return room?.name||(stationLevel(p)==='2F'?'Gallery':'Generator hall');
}

const sites=keepSites(),generator={x:0,z:0,floor:0};
const drop=sites.find(q=>q.type==='drop');
const delivery=sites.find(q=>q.type==='delivery');
// Select one task at a time. An urgent repair takes precedence over the
// standing radio prompt, but a delivery remains marked until collected.
export function stationGuide(s,p,a){
  const k=s.keep,hp=Math.ceil((s.core?.hp??1000)/10);
  const urgent=s.core?.underAttack||hp<=30;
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
  if(order)markers.push({q:delivery,title:order.eta?'Order '+Math.ceil(order.eta)+'s':order.id===null?'Spare order':'Your order',color:'#f1b5ff'});
  if(k.drop||k.eta>0)markers.push({q:drop,title:k.drop?'Squad crate':'Drop '+Math.ceil(k.eta)+'s',color:'#80efd5'});
  const empty=p.loadout?.slice(0,2).every(c=>c.mag+c.stock<10);
  if(!markers.length&&empty){
    const floor=stationLevel(p)==='1F'?'1F':'2F';
    const ammo=a.stations.find(q=>q.id==='ammo'&&stationLevel(q)===floor);
    if(ammo)markers.push({q:ammo,title:'Ammo',color:'#ffcf68'});
  }
  const open=s.bars.filter(v=>!v).length;
  const info=urgent?'Generator hall · E repair $100':
    worst?(priority>=2?'Under attack · ':'Repair now · ')+worst.name:
    order?.eta===0?'Collect order · west roof pad':
    k.drop?'Collect team crate · east roof':
    order?'Trader drop in '+Math.ceil(order.eta)+'s · west roof':
    k.eta>0?'Team drop in '+Math.ceil(k.eta)+'s · east roof':
    markers[0]?.title==='Ammo'?'Ammo low · '+stationRoom(a,markers[0].q):
    !k.ordered?'Free team drop · Signal room (1F)':
    open?open+' bridge'+(open>1?'s':'')+' down · hold E at wheel':'Bridges raised · watch the windows';
  return {hp,active,urgent,info,markers:markers.filter(m=>dist(m.q,p)>2.35||stationLevel(m.q)!==stationLevel(p))};
}
