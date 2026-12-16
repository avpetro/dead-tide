// Shared world jobs. The crew can split up, complete any district first,
// and hand a delivery off without depending on the original player staying.
import {distance,ground} from 'tide/county-land.js';

function point(name,x,z,model,y=ground(x,z),yaw=0){
  return {name,x,y,z,model,yaw};
}
export const routes=[
  {name:'Hollis pump',pickup:point('Take the fuel can',392,461,'metal_jerrycan_green'),
    target:point('Start the pump',382,507,'portable_generator'),seconds:16,
    reward:'Repairs cost 1 supply'},
  {name:'Millbrook aid',pickup:point('Collect the trauma kit',176,187,'medical_box'),
    target:point('Stock the upstairs ward',232,222,'medical_box',4),seconds:0,
    reward:'Full squad heal · stronger medkits'},
  {name:'Kestrel workshop',pickup:point('Recover the tools',528,404,'metal_toolbox'),
    target:point('Repair ground power',548,441,'portable_generator'),seconds:18,
    reward:'All surviving vehicles restored'},
  {name:'Pine Ridge relay',pickup:point('Recover the radio',341,156,'vintage_radio_transceiver'),
    target:point('Transmit from the lookout',365,137,'vintage_radio_transceiver',49),seconds:0,
    reward:'Support kits recharge in 30 seconds'},
  {name:'Last ferry',pickup:point('Collect the manifest',357,296,'vintage_suitcase'),
    target:point('Call the ferry',464,325,'vintage_radio_transceiver',.25),seconds:30,
    reward:'Ferry evacuated · shelters repaired'}
];
export const newRoute=()=>({cargo:0,done:0,running:0,held:[0,0,0,0,0]});
export function dispatch(g,i){
  const a=g.line,bit=1<<i;
  if(!a||(a.done&bit)||i===4&&a.done!==15)return null;
  const job=routes[i],carry=!!(a.cargo&bit),active=!!(a.running&bit);
  const q=carry?job.target:job.pickup;
  return {...q,job:i,carry,active,name:active?'Hold '+job.name:q.name};
}
export function itinerary(g,p,prefer){
  if(!g.line)return null;
  let best=null,d=Infinity;
  for(let i=0;i<routes.length;i++){
    const a=dispatch(g,i);
    if(!a)continue;
    if(i===prefer)return a;
    const r=distance(a,p)-(a.carry?40:0);
    if(r<d){d=r;best=a}
  }
  return best;
}
function broadcast(g,text){
  for(const p of g.players){p.msg=text;p.until=g.time+4}
}
function finish(g,i){
  const a=g.line,bit=1<<i;
  if(a.done&bit)return;
  a.done|=bit;a.running&=~bit;a.cargo&=~bit;
  g.stock+=i===4?20:6;
  if(i===1)for(const p of g.players)if(!p.down)p.hp=100;
  if(i===2)for(const v of g.vehicles)if(!v.wreck){v.hp=v.fuel=100;delete v.burning}
  if(i===3)for(const p of g.players)p.kitAt=0;
  if(i===4){
    a.sailed=g.time;
    for(const site of g.sites)if(site.level)site.hp=180*site.level;
  }
  broadcast(g,routes[i].reward+(a.done===15?' · Ferry unlocked':''));
}
export function useDispatch(g,i){
  const q=dispatch(g,i);
  if(!q||q.active)return;
  const bit=1<<i,job=routes[i];
  if(!q.carry){
    g.line.cargo|=bit;broadcast(g,job.name+' · '+job.target.name);
  }else if(job.seconds){
    g.line.running|=bit;broadcast(g,'Stay within 12 m on foot · '+job.seconds+' s');
  }else finish(g,i);
}
export function escort(g,humans,dt){
  const a=g.line;
  if(!a?.running)return;
  for(const [i,q] of routes.entries())if(a.running&(1<<i)){
    const present=humans.some(p=>!p.down&&p.seat<0&&Math.abs(p.y-q.target.y)<2.4&&distance(p,q.target)<=12);
    if(!present)continue;
    a.held[i]=Math.min(q.seconds,a.held[i]+dt);
    if(a.held[i]>=q.seconds)finish(g,i);
  }
}
