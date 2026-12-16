import {distance,ground,size,blocked,water,routeTo,random,visible} from 'tide/county-land.js';
import {inMarket,streets,relays} from 'tide/lantern.js';

const entrances=[
  [[400,533],[400,433],[383,482],[431,510],[360,451],[440,444]],
  [[150,178],[224,197],[183,246],[157,168],[211,160],[151,218]],
  [[516,425],[568,476],[549,418],[519,492]],
  [[337,132],[390,152],[359,190],[398,175]],
  [[328,309],[393,293],[374,346],[343,279]]
].map(list=>list.map(([x,z])=>({x,z})));

const railGates=[[53,76],[92,48],[114,97],[154,48],[165,112],[188,82],[208,39],[230,95],[270,67]].map(([x,z])=>({x,z}));
function lanes(g,p){
  const market=inMarket(p.x,p.z);
  const rail=p.x<318&&p.z<=122;
  const local=market?streets:rail?railGates:entrances.flatMap((a,i)=>distance(g.sites[i],p)<90?a:[]);
  const eligible=local.filter(b=>distance(b,p)>=23&&distance(b,p)<=56);
  // The same openings stay active as a group moves down a street.
  // On open ground use a few stable compass bearings, rotated each minute.
  const center=market&&g.signal.started&&distance(p,relays[2])<15?relays[2]:p;
  for(let i=0;eligible.length<5&&i<10;i++){
    const a=i*2.39996+Math.floor(g.time/60)*.52,d=30+(i%3)*7;
    const x=center.x+d*Math.cos(a),z=center.z+d*Math.sin(a);
    if(water(x,z)||blocked(x,ground(x,z),z,1)||x<2||x>size-2||z<2||z>size-2)continue;
    eligible.push({x,z});
  }
  return {p,list:eligible.length?eligible:[p],path:routeTo(p)};
}

// Herd counts remain the single budget for all players. Separate squads
// get a share even if a player joins an already full expedition.
export function arrivals(g){
  const groups=[];
  for(const p of g.players)if(!p.bot&&!p.down&&!p.aboard&&!groups.some(q=>distance(q.p,p)<45))groups.push({p,count:0});
  if(!groups.length)return;
  if(groups.length>1){
    for(const e of g.foes){
      if(!e.hp)continue;
      let best=null,dist=Infinity;
      for(const q of groups){
        const d=(q.p.x-e.x)**2+(q.p.z-e.z)**2;
        if(d<dist){best=q;dist=d}
      }
      best.count++;
    }
  }
  const softLimit=Math.ceil(g.density/groups.length);
  if(groups.length>1&&groups.some(q=>q.count<softLimit*.5)){
    // Only reclaim a distant or completely hidden straggler.
    for(const e of g.foes){
      if(!e.hp)continue;
      const q=groups.find(q=>q.count>softLimit&&distance(q.p,e)<100);
      if(!q||g.players.some(p=>distance(e,p)<25||!p.bot&&distance(e,p)<275&&visible(p,e)))continue;
      e.hp=0;g.herds[e.home].n++;q.count--;
    }
  }
  const needed=g.density-g.foes.length;
  if(needed<=0)return;
  const rnd=random(g.serial*3123+Math.floor(g.time*20)+1),scatter=Math.min(12,4+Math.sqrt(g.density)*.32);
  let hIndex=0;
  for(let j=0;g.foes.length<g.density&&j<needed*10+30;j++){
    while(hIndex<g.herds.length&&!g.herds[hIndex].n)hIndex++;
    if(hIndex===g.herds.length)return;
    const q=groups.reduce((a,b)=>a.count<=b.count?a:b);
    const {list,p,path}=q.lanes??=lanes(g,q.p);
    const b=list[Math.floor(rnd()*list.length)],a=rnd()*Math.PI*2;
    const r=b===p||j>needed*6?25+rnd()*23:scatter*Math.sqrt(rnd());
    const origin=j>needed*6?p:b;
    const x=origin.x+r*Math.cos(a),z=origin.z+r*Math.sin(a),y=ground(x,z);
    const test={x,z,y,id:g.serial+1};
    if(x<1||x>size-1||z<1||z>size-1||distance(p,test)>65||water(x,z)||blocked(x,y,z,.5)||
      g.players.some(q=>(q.x-x)**2+(q.z-z)**2<17**2))continue;
    // Keep new arrivals behind cover or out of the players' forward view.
    if(g.players.some(q=>!q.bot&&!q.down&&distance(test,q)<51&&
      (x-q.x)*Math.sin(q.yaw)-(z-q.z)*Math.cos(q.yaw)>distance(test,q)*.29&&visible(q,test)))continue;
    if(path?!path.next(test):!visible(test,p))continue;
    const id=++g.serial;
    const kind=id%9?'walker':'runner';
    // The whole squad sees the same endurance, fixed when the infected arrives.
    const base=kind==='runner'?2:id%5===0?4:3;
    const hp=Math.max(2,Math.round(base*Math.sqrt(g.difficulty)));
    g.foes.push({x,z,y,hp,id,home:hIndex,speed:0,gait:rnd(),kind,cool:0,
      yaw:Math.atan2(p.x-x,p.z-z)});
    q.count++;g.herds[hIndex].n--;
  }
}
