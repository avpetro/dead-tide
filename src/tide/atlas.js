import {breakClock} from 'tide/schedule.js';
import {dronePose} from 'tide/drone-flight.js';
import {keepSites,deliveryFor} from 'tide/keep-sites.js';
import {stationLevel,gateName,stationRoom} from 'tide/station-guide.js';
import {tapes,tapeCount,tapeBonus,nextTape} from 'tide/blackpine-tapes.js';
import {posts,postPresent,boarded} from 'tide/holdouts.js';
import {availableObjectives} from 'tide/operations.js';
import {edges,liveEdge,washFront,pealRadius} from 'tide/site-rules.js';
import {siteGuide,siteColor} from 'tide/site-ui.js';
import {storeFor} from 'tide/stores.js';
import {district} from 'tide/ruins.js';
import {devices} from 'tide/loadouts.js';
import {entries,countFound} from 'tide/trail.js';
import {squadMap} from 'tide/squad-map.js';
// North-up field map. A cached floor plan keeps the full map cheap to hold open.
import {starts,arenaFor,colors,guns,inside,storey,LIMIT,houseAt,linkedRooms} from 'tide/shared.js';

const W=950,H=668,C=334,unit=300/LIMIT,ink='#0c1719',paper='#f5f0dc',muted='#aac2bd';
const amber='#ffcb64',mint='#83efe1',aqua='#8edcff',orange='#ff8350',violet='#e1a6ff';
const slots=['spark','ripper','breaker','ranger','volt','tempest'];
const xy=n=>C+n*unit;
const sectors='ABCDEFGH',cell=600/sectors.length,blue='#61ceff',gold='#ffcc49';
const below=q=>q.floor<-.1;
const floorName=q=>below(q)?'B1':q.floor>storey/2?'2F':'1F';
let view,plan,c,cached,lastDraw=0;

function rect(x,y,w,h,color){
  c.fillStyle=color;c.fillRect(x,y,w,h);
}
function path(points,color,w=0){
  c.beginPath();
  for(let k=0;k<points.length;k+=2)c.lineTo(points[k],points[k+1]);
  if(w){c.lineWidth=w;c.strokeStyle=color;c.stroke()}
  else{c.fillStyle=color;c.fill()}
}
function dot(x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
}
function text(str,x,y,font='15px Mono',color=paper,align='left',max=W){
  c.font=font;c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';
  c.fillText(str,x,y,max);
}
function stripes(x,y,w,h){
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
  for(let k=0;k<w+h;k+=6)path([x+k,y,x+k-h,y+h],'#82c5bc',1.4);
  c.restore();
}
function steps(x,y,w,h,dir){
  rect(x,y,w,h,'#163739');
  for(let k=1;k<8;k++)rect(x+1,y+k*h/8,w-2,1.75,'#78afa2');
  const m=x+w/2,n=y+h/2;
  path([m,n-8*dir,m,n+8*dir],mint,3);
  path([m-5,n+3*dir,m,n+9*dir,m+5,n+3*dir],mint,3);
}
function gate(x,y,w,h,damaged){
  const color=damaged?amber:'#dbb280';
  const horizontal=w>h;
  rect(x,y,w,h,'#121f21');
  for(let k=0;k<(horizontal?w:h)-2;k+=6)
    rect(x+(horizontal?k:0),y+(horizontal?0:k),horizontal?4:w,horizontal?h:4,color);
  if(damaged){
    dot(x+w/2,y+h/2,9,ink);dot(x+w/2,y+h/2,7.5,amber);
    text('!',x+w/2,y+h/2+1,'15px Cond',ink,'center');
  }
}
function entrance(x,y,vertical){
  c.save();c.translate(x,y);
  if(vertical)c.rotate(Math.PI/2);
  rect(-8,-2,16,4,'#14332f');rect(-8,-1,16,2,mint);
  rect(-10,-4,3,8,mint);rect(7,-4,3,8,mint);
  c.restore();
}
function symbol(id,x,y,upper=false,used=false,scale=1){
  const accent=id==='forge'?violet:id==='ammo'?amber:id==='alarm'?used?'#91a29d':orange:aqua;
  c.save();c.translate(x,y);
  c.scale(scale,scale);
  dot(0,0,12,'#071719');dot(0,0,10,accent);
  if(id==='ammo'){
    for(let x=-5.5;x<6;x+=4)rect(x,-5,3,10,ink);
  }else if(id==='forge'){
    path([-5,5,3,-3],ink,3.6);dot(2.5,-2.5,4.4,ink);
    path([2,-6,2,-2,6,-2,9,-5,6,-9],accent);
  }else if(id==='alarm'){
    path([-5,-2,-2,-2,2,-6,2,6,-2,2,-5,2],ink);
    path([4,-4,6,0,4,4],ink,1.6);
  }else text(slots.indexOf(id)+1,0,.7,'17px Cond',ink,'center');
  if(upper){
    rect(5,-18,17,13,'#071719');text('2F',13.5,-11,'11px Cond',paper,'center');
  }
  c.restore();
}
function houseName(a,h){
  return h.name||(a.id==='town'?(h.x0<0?'West Pharmacy':'Harbor Bell'):'');
}
function stationName(st){return st.id==='ammo'?'Ammo':st.id==='forge'?'Upgrade':guns[st.id].name}

// Move only colliding symbols, with a leader pointing to the exact station.
function supplies(a,basement,relay,level){
  const marks=[];
  const defenses=a.id==='fortress'?[storeFor(a),...keepSites().filter(q=>q.type!=='field')]:
    basement||level?[]:posts(a.id).filter(q=>q&&postPresent(a,q));
  for(const q of [a.alarm,...a.stations]){
    if(below(q)!==basement||level&&floorName(q)!==level)continue;
    // The lobby shows routes. Equipment numbers and upgrades live on M.
    if(level&&q.id!=='alarm'&&q.id!=='ammo'&&a.id!=='fortress')continue;
    const ox=xy(q.x),oy=xy(q.z);
    const h=!basement&&a.houses.find(b=>inside(q,b));
    let x=ox,y=oy,score=Infinity;
    function candidate(u,v,distance){
      if(u<46||u>622||v<46||v>622)return;
      let cost=distance;
      if(h&&(u<xy(h.x0)+10||u>xy(h.x1)-10||v<xy(h.z0)+10||v>xy(h.z1)-10))cost+=80;
      if(!basement){
        for(const {stair:r} of a.houses)if(u>xy(r.x0)-9&&u<xy(r.x1)+9&&v>xy(r.z0)-9&&v<xy(r.z1)+9)cost+=60;
        for(const g of a.bars){
          const dx=u-xy(g.x),dy=v-xy(g.z);
          if(Math.hypot(dx,dy)<18||q.floor===storey&&Math.hypot(dx+11,dy-10)<16)cost+=60;
        }
      }
      for(const m of marks){
        if(Math.hypot(u-m.x,v-m.y)<25)cost+=200;
        if(q.floor===storey&&Math.hypot(u+11-m.x,v-10-m.y)<17)cost+=170;
        if(m.q.floor===storey&&Math.hypot(u-11-m.x,v+10-m.y)<17)cost+=170;
      }
      for(const m of defenses)if(Math.hypot(u-xy(m.x),v-xy(m.z))<28)cost+=190;
      if(relay&&Math.hypot(u-xy(relay.x),v-xy(relay.z))<31)cost+=260;
      if(cost<score){score=cost;x=u;y=v}
    }
    candidate(x,y,0);
    for(let d=8;d<=40&&score>d;d+=4)for(let i=0;i<16;i++){
      const angle=i*Math.PI/8;
      candidate(ox+Math.cos(angle)*d,oy+Math.sin(angle)*d,d);
    }
    marks.push({q,x,y,ox,oy});
  }
  return marks;
}
function mapLabel(name,b,marks){
  const x=xy((b.x0+b.x1)/2),top=xy(b.z0),bottom=xy(b.z1);
  c.font='15px Cond';
  const width=Math.min(98,c.measureText(name.toUpperCase()).width+10);
  // Project names onto the adjoining street to keep the interiors legible.
  const outside=[top-14,bottom+14];
  if(b.z1>0)outside.reverse();
  const ys=b.stair?outside:[(top+bottom)/2,top+14,bottom-14,...outside];
  let y=ys[0],cost=Infinity;
  for(const [i,v] of ys.entries()){
    let score=i;
    for(const m of marks)if(Math.abs(x-m.x)<width/2+14&&Math.abs(v-m.y+3)<26)score+=100;
    if(score<cost){cost=score;y=v}
  }
  rect(x-width/2,y-9,width,18,'#0a171bee');
  text(name.toUpperCase(),x,y+.5,'15px Cond',paper,'center',width-8);
}
// Stair arrows follow the walkable direction for the active floor.
function tunnelIcon(x,y,dir,basement){
  c.save();c.translate(x,y);
  rect(-10,-20,20,40,ink);
  rect(-10,-20,20,2,blue);rect(-10,18,20,2,blue);
  text(basement?'1F':'B1',0,-8*dir,'13px Cond',blue,'center');
  path([-5,6*dir,0,12*dir,5,6*dir],blue,2.6);
  c.restore();
}
function entry(x,y,angle){
  c.save();c.translate(x,y);c.rotate(angle);
  path([-6,-4,0,3,6,-4],orange,2.5);
  path([-6,2,0,9,6,2],orange,2.5);c.restore();
}
function vent(x,y){
  dot(x,y,5,'#1b2528');
  path([x-3,y-3,x+3,y+3],orange,1.8);
  path([x-3,y+3,x+3,y-3],orange,1.8);
}
function drawGrid(basement){
  rect(0,0,W,H,'#101e21');
  rect(34,34,600,600,basement?'#112126':'#1b3136');
  for(let j=0;j<=sectors.length*5;j++){
    const k=34+j*cell/5,major=j%5===0;
    const color=major?'#435c5e':basement?'#182c30':'#233e42';
    rect(k,34,major?1:.65,600,color);rect(34,k,600,major?1:.65,color);
  }
  for(let j=0;j<sectors.length;j++){
    const k=34+(j+.5)*cell;
    for(const edge of [17,651]){
      text(sectors[j],k,edge,'13px Mono',muted,'center');
      text(j+1,edge,k,'13px Mono',muted,'center');
    }
  }
  text('N',648,17,'15px Cond',mint,'center');path([629,24,635,8,641,24,635,21],mint);
}
function drawBasement(a,marks){
  for(const t of a.under.tiles)rect(xy(t.x0),xy(t.z0),unit*t.w+.35,unit*t.d+.35,'#325457');
  for(const t of a.under.rooms)rect(xy(t.x0),xy(t.z0),unit*t.w,unit*t.d,'#407675');
  for(const r of a.ramps)rect(xy(r.x0),xy(r.z0),unit*(r.x1-r.x0),unit*(r.z1-r.z0),'#245360');
  for(const b of a.fixed)if(b.bottom<0){
    const wall=b.kind==='subWall';
    rect(xy(b.x0),xy(b.z0),unit*b.w,unit*b.d,wall?'#a2cec7':'#19373b');
  }
  for(const room of a.under.rooms)mapLabel(room.name,room,marks);
  for(const [x,z] of a.under.vents||[])vent(xy(x),xy(z));
}
function drawGround(a){
  const swatches={piste:'#bbd8eb',ice:'#60bde4',planks:'#936751',limestone:'#d9c9a7',mosaic:'#559c87',grass:'#425c3e',water:'#174a64',boardwalk:'#8f724e',road:'#5b6970',brick:'#704f42',carpet:'#813b40',gravel:'#756f55',rail:'#454345',tile:'#484e5d'};
  c.save();
  c.beginPath();c.rect(34,34,600,600);c.clip();
  if(a.id==='blackwater'){c.globalAlpha=.5;rect(34,34,600,600,swatches.water)}
  for(const b of a.strips||[]){
    const x=xy(b.x0),y=xy(b.z0),w=b.w*unit,h=b.d*unit;
    c.globalAlpha=.53;
    rect(x,y,w,h,swatches[b.detail]||'#395050');
    if(b.detail==='boardwalk'||b.detail==='road'){
      c.globalAlpha=.32;c.lineWidth=1;c.strokeStyle='#daecdf';
      if(b.detail==='road'){
        c.setLineDash([9,7]);
        if(w>h)path([x,y+h/2,x+w,y+h/2],'#d2d8bd',1.5);
        else path([x+w/2,y,x+w/2,y+h],'#d2d8bd',1.5);
        c.setLineDash([]);
      }else c.strokeRect(x,y,w,h);
    }
  }
  c.restore();
}
function drawSurface(a,up,s,marks,allUpper=false){
  const rooms=allUpper?a.houses:up?linkedRooms(up,a):[];
  if(!allUpper)drawGround(a);
  const selectedRoom=b=>rooms.some(room=>inside(b,room));
  if(!allUpper)for(const [x,z] of a.breaches||[])vent(xy(x),xy(z));
  const hall=!allUpper&&a.hall;
  if(hall)rect(xy(hall.x0),xy(hall.z0),hall.w*unit,hall.d*unit,'#2a484a');
  for(const h of a.houses){
    if(!allUpper)for(const w of h.wings)rect(xy(w.x0),xy(w.z0),unit*w.w,unit*w.d,'#42625d');
    rect(xy(h.x0),xy(h.z0),unit*(h.x1-h.x0),unit*(h.z1-h.z0),rooms.includes(h)?'#32635f':'#2b4c4b');
    const r=h.stair;
    steps(xy(r.x0),xy(r.z0),unit*(r.x1-r.x0),unit*(r.z1-r.z0),rooms.includes(h)?-r.dir:r.dir);
  }
  for(const b of a.bridges){
    const active=allUpper||up&&b.ends.includes(up.index);
    rect(xy(b.x0),xy(b.z0),b.w*unit,b.d*unit,active?'#568e81':'#334545');
    for(const x of [b.x0,b.x1])rect(xy(x)-1,xy(b.z0),1.8,b.d*unit,active?mint:muted);
  }
  for(const b of a.fixed){
    const selected=selectedRoom(b);
    if((b.bottom||0)!==(allUpper||selected?storey:0))continue;
    const x=xy(b.x0),y=xy(b.z0),w=unit*b.w,h=unit*b.d;
    if(b.kind==='alarm'||b.kind==='machine')continue;
    if(b.kind==='turbine'){
      rect(x,y,w,h,'#40575b');
      dot(x+w/2,y+h/2,w/2,'#637579');dot(x+w/2,y+h/2,w/2-5,'#3a5157');
      dot(x+w/2,y+h/2,w/4,'#637579');continue;
    }
    if(a.fixed?.platforms?.includes(b)){
      rect(x,y,w,h,'#456a69');stripes(x,y,w,h);continue;
    }
    const structural=['wall','partition','stairwall','stairrail','chapel','arcade','pavilion','subRail'].includes(b.kind);
    rect(x,y,w,h,b.kind==='sill'?mint:structural?'#bfd4cf':b.kind==='fence'?'#b29f86':'#64797c');
    if(!structural&&w>8&&h>8)rect(x+2,y+2,w-4,h-4,'#455a5f');
  }
  if(!allUpper)for(const b of a.blocks)if(b.kind==='lintel'&&b.bottom<storey&&!selectedRoom(b))entrance(xy(b.x),xy(b.z),b.d>b.w);
  if(!allUpper)a.bars.forEach((b,i)=>{
    if(b.glass){
      if(s.bars[i]>0)rect(xy(b.x)-1.5,xy(b.z0),3,unit*b.d,'#83f2ef');
      return;
    }
    if(b.gate===0&&siteColor[a.id]&&!s.bars[i]){
      // A cleared route is walkable. Do not label it as a repair job.
      entrance(xy(b.x),xy(b.z),b.d>b.w);
      return;
    }
    if(!b.disabled&&!selectedRoom(b)&&(!b.openInitially||s.bars[i]>0))gate(xy(b.x0),xy(b.z0),unit*b.w,unit*b.d,s.bars[i]<100);
  });
  for(const h of a.houses){
    if(a.id==='fortress')continue;
    if(!h.outer){mapLabel(houseName(a,h),h,marks);continue}
    // Keep indoor routes visible by labelling the outer lots on the adjacent street.
    const span=a.bridges.find(b=>b.ends.includes(h.index));
    const top=span?span.z>h.z:h.z0<0;
    const x=xy((h.x0+h.x1)/2),y=top?xy(h.z0)-13:xy(h.z1)+13;
    rect(x-46,y-9,92,18,'#101f21');
    text(h.name.toUpperCase(),x,y,'15px Cond',paper,'center',88);
  }
  if(allUpper){
    for(const b of a.bridges){
      const right=b.x>0,x=xy(b.x)+(right?71:-71),y=xy(b.z);
      rect(x-44,y-9,88,18,ink);
      text(b.name.toUpperCase(),x,y,'15px Cond',mint,'center',81);
      path([x+(right?-44:44),y,xy(b.x)+(right?12:-12),y],mint,1);
    }
    return;
  }
  for(const [x,z] of a.pads){
    const lateral=Math.abs(x)>Math.abs(z),axis=lateral?x:z;
    entry(xy(x),xy(z),a.id==='fortress'?Math.atan2(x,-z):lateral?Math.sign(axis)*Math.PI/2:axis>0?Math.PI:0);
  }
  if(!allUpper&&a.id==='evergreen'){
    path([xy(0),xy(-32),xy(0),xy(32)],'#ffb36b',2);
    for(const z of [-32,32])mapLabel(z>0?'Base lift':'Summit lift',{x0:-3,x1:3,z0:z-1,z1:z+1},marks);
  }
  if(hall&&a.id!=='fortress'){
    const labels=siteColor[a.id]?[...marks,...a.mission.nodes.map(q=>({x:xy(q.x),y:xy(q.z)}))]:marks;
    mapLabel(hall.name,hall,labels);
  }
}
// Roof and field positions share one coordinate system. Draw the full span
// of a deployed barrier so gaps in a team's perimeter are visible at a glance.
function keepMark(x,y,code,color,open=false){
  dot(x,y,11,ink);dot(x,y,9,color);
  if(open)dot(x,y,7,ink);
  text(code,x,y+.5,'bold 14px Mono',open?color:ink,'center');
}
const codes={sentry:'S',minigun:'M',comet:'C',wire:'W',fence:'F'};
// Project compact room names beyond each corner. They stay clear of the
// radio, the stairs, the four doorways and every player's aim indicator.
function stationLabels(a,level,bars){
  for(const room of a.hall.rooms){
    if(stationLevel(room)!==level)continue;
    const x=C+Math.sign(room.x)*94,y=C+Math.sign(room.z)*99;
    const u=xy(room.x),v=xy(room.z);
    path([u,v,x,y],ink,3);path([u,v,x,y],paper,1);
    dot(u,v,2,paper);
    rect(x-42,y-9,84,18,ink);
    text(room.name,x,y,'15px Cond',paper,'center',79);
  }
  for(const [i,b] of a.bars.entries()){
    const hp=Math.ceil(bars?.[i]||0),side=Math.abs(b.x)>Math.abs(b.z);
    const x=C+(side?Math.sign(b.x)*113:0),y=C+(side?0:Math.sign(b.z)*104);
    const color=hp===0?amber:hp<50?orange:mint;
    rect(x-34,y-10,68,20,ink);
    text(gateName(b).toUpperCase()+' '+(hp?hp+'%':'OPEN'),x,y,'13px Cond',color,'center',63);
  }
}
function stationRoof(a){
  drawGround(a);
  const h=a.hall;
  rect(xy(h.x0),xy(h.z0),h.w*unit,h.d*unit,'#315151');
  for(const tower of h.towers){
    rect(xy(tower.x0),xy(tower.z0),tower.w*unit,tower.d*unit,'#688886');
    dot(xy(tower.x),xy(tower.z),7,'#355654');
  }
  for(const [x,z] of a.pads)entry(xy(x),xy(z),Math.atan2(x,-z));
}
function keepLayout(a,s,level,p){
  const state=s?.keep,core=s?.core,roofView=level==='Roof';
  stationLabels(a,level,s?.bars);
  for(const q of keepSites()){
    const x=xy(q.x),y=xy(q.z);
    if(q.type==='radio'){
      if(level==='1F')keepMark(x,y,'R',amber);
      continue;
    }
    if(q.type==='helipad'){
      if(roofView)keepMark(x,y,'H',amber);
      continue;
    }
    if(q.type==='drop'){
      if(roofView)keepMark(x,y,'D',mint);
      continue;
    }
    if(q.type==='roof'&&!roofView||q.type==='field'&&!s&&level!=='1F')continue;
    const u=state?.units[q.index],roof=q.type==='roof';
    const color=u&&(u.attacked||u.hp<u.max*.4)?orange:roof?aqua:mint;
    if(!roof&&u){
      const span=q.width*unit*.48;
      const line=[x-span*q.dz,y-span*q.dx,x+span*q.dz,y+span*q.dx];
      path(line,ink,7);path(line,color,3);
    }
    keepMark(x,y,codes[u?.kind]||'+',color,!u);
    if(u&&u.hp<u.max){rect(x-10,y+10,20,3,ink);rect(x-10,y+10,20*u.hp/u.max,3,color)}
  }
  if(level!=='1F')keepMark(xy(a.hall.hatch.x),xy(a.hall.hatch.z),roofView?'↓':'↑',amber);
  else if(!s||core)keepMark(C,C,'G',core?.underAttack||core?.hp<350?orange:gold);
  if(!s)return;
  for(const drone of state.drones||[]){
    const q=dronePose(drone,s.age);
    const x=xy(q.x),y=xy(q.z);
    dot(x,y,6,ink);dot(x,y,4,drone.frost?aqua:amber);
  }
  const order=deliveryFor(state,p),labels=[];
  if(state?.drop||state?.eta>0)labels.push(['TEAM',state.eta,mint]);
  if(order)labels.push([order.id===null?'SPARE':'ORDER',order.eta,violet]);
  for(const [i,[title,eta,color]] of labels.entries()){
    const y=C+181+i*21;
    rect(C-89,y-9,178,18,ink);
    text(title+' · ROOF · '+(eta?Math.ceil(eta)+'s':'READY'),C,y,'14px Cond',color,'center');
  }
}
function tapeLog(s,p){
  const next=nextTape(s.tapes),found=tapeCount(s.tapes);
  rect(689,616,247,49,'#0e191b');
  text('THE FIFTH VOICE   '+found+'/3',693,628,'13px Mono',aqua);
  text(next?next.hint:'Archive complete · +$'+tapeBonus+' each',693,650,'16px Cond',paper,'left',235);
  for(const [i,q] of tapes.entries()){
    const heard=s.tapes&(1<<i);
    if(!heard&&Math.hypot(q.x-p.x,q.z-p.z)>10)continue;
    keepMark(xy(q.x),xy(q.z),heard?String(i+1):'?',heard?muted:aqua);
    if(!heard)continue;
    // Keep collected transcripts legible after another combat toast has
    // replaced the pickup notice, including for late arrivals.
    const x=i===1?46:484,y=i===2?46:558;
    rect(x,y,138,64,'#081418e0');rect(x,y,2,64,aqua);
    text(q.time+' / '+q.name,x+7,y+11,'12px Mono',aqua,'left',126);
    const lines=[''];
    c.font='13px Cond';
    for(const word of q.log.split(' ')){
      const candidate=(lines.at(-1)+' '+word).trim();
      if(c.measureText(candidate).width>125)lines.push(word);
      else lines[lines.length-1]=candidate;
    }
    const step=Math.min(14,42/lines.length);
    lines.forEach((line,j)=>text(line,x+7,y+20+(j+.5)*step,'13px Cond',paper,'left',125));
  }
}
function keepLegend(a){
  text('SUPPLIES',693,191,'13px Mono',muted);
  const radio=keepSites().find(q=>q.type==='radio');
  keepMark(704,215,'R',amber);text('Supply radio',724,215,'17px Cond');
  text('1F '+zone(radio),924,215,'12px Mono',amber,'right');
  for(const [i,q] of [...a.stations,a.alarm].entries()){
    const y=239+23*i;
    symbol(q.id,704,y,false,false,.86);
    text(q===a.alarm?q.name:stationName(q),724,y,'17px Cond');
    text(floorName(q)+' '+zone(q),924,y,'12px Mono',muted,'right');
  }
  rect(693,329,232,1,'#3d5353');
  keepMark(704,349,'+',aqua,true);text('Roof pads',724,349,'17px Cond',aqua);text('H  Drone pad',924,349,'16px Cond',amber,'right');
  text('S  Sentry   M  Minigun   C  Comet',694,371,'16px Cond');
  keepMark(704,397,'+',mint,true);text('Field positions',724,397,'17px Cond',mint);
  text('F  Fence    W  Barbed wire',694,420,'16px Cond');
  text('D  Helicopter drop     H  Drones',694,441,'15px Cond',violet);
}
function keepStatus(s){
  if(!s.core){
    const alive=s.players.filter(q=>q.hp>0).length;
    text('Stay alive',693,152,'18px Cond',paper);
    text(alive+'/'+s.players.length+' STANDING',925,152,'13px Mono',mint,'right');
    return;
  }
  const hp=s.core.hp,color=s.core.underAttack||hp<350?orange:mint;
  keepMark(704,152,'G',color);
  text('Generator · 1F',723,150,'18px Cond',paper);
  text(hp+'/1000',925,151,'13px Mono',color,'right');
  rect(724,165,200,3,'#314441');rect(724,165,hp/5,3,color);
}
function holdStatus(a,s,basement){
  const q=s.operation.defense,h=a.houses.find(h=>h.index===q.index);
  const color=q.hp>30?amber:orange;
  symbol('ammo',705,152,false,false,.91);
  text(q.hp?(s.phase==='break'?'NEXT HOLD · AMMO':'DEFEND · '+q.hp+'% INTACT'):'HOLD LOST',724,143,'11px Mono',color);
  text(q.name,724,159,'17px Cond',paper,'left',135);
  text('1F '+zone(q),925,152,'13px Mono',color,'right');
  if(!q.hp||basement||!h)return;
  for(const b of [h,...h.wings]){
    c.lineWidth=2.3;c.strokeStyle=gold;c.strokeRect(xy(b.x0)-2,xy(b.z0)-2,b.w*unit+4,b.d*unit+4);
  }
  const x=xy(q.x),y=xy(q.z);
  dot(x,y,15,ink);dot(x,y,13,gold);symbol('ammo',x,y);
  rect(x-30,y-30,60,15,ink);text('1F AMMO',x,y-22,'13px Cond',gold,'center');
}
function sitePlan(a,s,age=0){
  const m=a.mission,color=siteColor[a.id];
  c.save();
  if(a.id==='mesa'){
    for(const [i,j] of edges){
      const p=m.tips[i],q=m.tips[j],on=!!s&&liveEdge(s,i,j);
      c.setLineDash(on?[]:[5,5]);c.globalAlpha=on?1:.48;
      path([xy(p.x),xy(p.z),xy(q.x),xy(q.z)],color,on?4:1.8);
    }
  }else if(a.id==='aquarium'){
    const {x,half}=m.tunnel,w=half*2*unit,X=xy(x-half);
    const top=xy(m.nodes[0].z),bottom=xy(m.nodes[1].z);
    rect(X,top,w,bottom-top,'#44cbf028');
    const front=s&&washFront(m,s,age);
    if(front)rect(X,xy(front.z)-3,w,6,color);
  }else if(a.id==='abbey'&&s?.stage==='peal'){
    dot(xy(m.nodes[2].x),xy(m.nodes[2].z),pealRadius*unit,'#ffd77b30');
  }
  c.setLineDash([]);c.globalAlpha=1;
  for(let i=0;i<(a.id==='aquarium'?2:3);i++){
    const q=m.nodes[i],x=xy(q.x),y=xy(q.z);
    dot(x,y,11,ink);dot(x,y,9,s&&(s.mask&(1<<i))?mint:color);
    const mark=a.id==='mesa'?'ABC'[i]:a.id==='aquarium'?'NS'[i]:['I','II','◆'][i];
    text(mark,x,y,'bold 13px Mono',ink,'center');
  }
  c.restore();
}
function chart(a,up,s,basement,level){
  drawGrid(basement);
  const relay=s.relay&&!s.relay.done&&below(s.relay)===basement?s.relay:!basement?s.operation?.defense:null;
  const marks=supplies(a,basement,relay,level);
  const reserved=relay?[...marks,{x:xy(relay.x),y:xy(relay.z)}]:marks;
  if(level==='Roof')stationRoof(a);
  else if(basement)drawBasement(a,reserved);
  else drawSurface(a,up,s,reserved);
  for(const r of a.ramps)tunnelIcon(xy(r.x),xy(r.z),basement?r.dir:-r.dir,basement);
  for(const {x,y,ox,oy} of marks){
    if(x!==ox||y!==oy){path([ox,oy,x,y],paper,1.1);dot(ox,oy,1.85,paper)}
  }
  for(const {q,x,y} of marks){
    symbol(q.id,x,y,!level&&q.floor===storey,q===a.alarm&&s.alarmUsed,basement?1:.84);
  }
  // Station numbers identify supplies in the legend.
  rect(668,0,W-668,H,'#0e191b');rect(668,0,1,H,'#375152');
  for(let i=0;i<3;i++)path([693+i*6,37,697+i*6,25],orange,3);
  text('TACTICAL MAP',723,32,'14px Mono',orange);
  text(a.name.toUpperCase(),693,75,'43px Anton',paper,'left',231);
  text(level|| (basement?'B1':up?'2F':'SURFACE'),925,32,'14px Mono',basement?blue:mint,'right');
  rect(693,132,232,1,'#3d5353');
  rect(693,172,232,1,'#3d5353');
  if(a.id==='fortress')keepLegend(a);
  else if(basement){
    text('UNDERGROUND',693,191,'13px Mono',blue);
    for(const [i,room] of a.under.rooms.entries()){
      text(room.name,693,218+i*24,'18px Cond');
      text(zone(room),924,218+i*24,'13px Mono',muted,'right');
    }
    symbol('ammo',704,292);
    text('Ammo',724,292,'18px Cond');
    text(a.stations.filter(q=>below(q)&&q.id==='ammo').map(zone).join('  '),924,292,'13px Mono',amber,'right');
    rect(693,312,232,1,'#3d5353');
    text('EXITS TO STREET',693,332,'13px Mono',blue);
    for(const [i,r] of a.ramps.entries()){
      const x=693+(i%2)*121,y=357+Math.floor(i/2)*24;
      text(r.name,x,y,'17px Cond');
      text(zone(r),x+96,y,'13px Mono',muted,'right');
    }
    tunnelIcon(704,423,-1,true);
    text('Follow arrows to the surface',726,411,'16px Cond');
    vent(731,436);text('Spawn vent',744,436,'15px Cond');
  }else{
    text('SUPPLIES',693,190,'13px Mono',muted);
    const list=a.stations.filter(q=>guns[q.id]&&!below(q)).sort((q,r)=>slots.indexOf(q.id)-slots.indexOf(r.id));
    for(let j=0;j<list.length;j++){
      const q=list[j],y=213+j*22;
      symbol(q.id,704,y);text(stationName(q),724,y,'17px Cond');
      if(q.floor)text('2F',886,y,'12px Mono',paper,'right');
      text(zone(q),924,y,'12px Mono',muted,'right');
    }
    for(const [i,id] of ['ammo','forge','alarm'].entries()){
      const y=323+i*22;
      symbol(id,704,y,false,id==='alarm'&&s.alarmUsed);
      text(id==='alarm'?a.alarm.name:stationName({id}),724,y,'17px Cond');
    }
    rect(693,383,232,1,'#3d5353');
    entrance(704,396,false);text('Entrance',723,396,'15px Cond');
    steps(820,386,16,20,-1);text('Stairs',845,396,'15px Cond');
    gate(694,414,20,5,true);text('Repair',723,417,'15px Cond');
    stripes(820,410,16,14);text('Climbable',845,417,'15px Cond');
    if(a.ramps.length){text('B1',704,439,'15px Cond',blue,'center');text('Tunnels',723,439,'15px Cond')}
    entry(820,436,0);vent(835,439);text('Spawn',846,439,'15px Cond');
  }
  rect(693,456,232,1,'#3d5353');
  rect(693,613,232,1,'#3d5353');
  rect(693,628,25,24,paper);text('M',705.5,641,'16px Mono',ink,'center');text('Release to return',728,640,'17px Cond',paper);
}
export function zone(q){
  const index=v=>Math.min(sectors.length-1,Math.max(0,Math.floor((xy(v)-34)/cell)));
  return sectors[index(q.x)]+(index(q.z)+1);
}
function relayIcon(x,y,size){
  c.save();c.translate(x,y);c.scale(size,size);
  path([-14,0,0,-14,14,0,0,14],ink);
  path([-11,0,0,-11,11,0,0,11],gold);
  path([1,-8,-5,1,-1,1,-2,8,5,-2,1,-2],ink);
  c.restore();
}
function relayStatus(q,basement){
  if(!q||q.done){
    text(q?.done?'HOLDOUT WON':'MAP SCALE',693,152,'13px Mono',q?.done?mint:muted);
    rect(822,152,unit*10,2,muted);rect(822,149,1,8,muted);rect(822+unit*10,149,1,8,muted);
    text('10m',924,152,'13px Mono',muted,'right');return;
  }
  relayIcon(705,152,.9);
  text(q.preview?'NEXT HOLDOUT':'BONUS HOLDOUT',724,142,'10px Mono',gold);
  text(q.name||'Relay',724,157,'17px Cond',paper,'left',138);
  text(floorName(q)+' '+zone(q),924,152,'13px Mono',gold,'right');
  rect(724,168,200,2,'#544931');rect(724,168,200*(q.progress||0),2,gold);
  if(below(q)!==basement)return;
  const x=xy(q.x),y=xy(q.z);
  c.beginPath();c.arc(x,y,19+2*Math.sin(performance.now()*.005),0,Math.PI*2);
  c.lineWidth=2;c.strokeStyle=gold;c.stroke();
  relayIcon(x,y,1.03);
}
function selfArrow(q,yaw){
  c.save();c.translate(xy(q.x),xy(q.z));
  if(!q.hp){
    dot(0,0,13,paper);dot(0,0,11,ink);dot(0,0,9,'#ff655d');rect(-6,-1.5,12,3,paper);rect(-1.5,-6,3,12,paper);
  }else{
    c.rotate(-yaw);
    c.beginPath();c.moveTo(0,0);c.arc(0,0,48,-2.24,-.90);c.fillStyle='#a9ffec4a';c.fill();
    dot(0,0,17,colors[q.slot]);dot(0,0,15,ink);
    path([-8,8,0,-11,8,8,0,5],paper);
  }
  c.restore();
}
function fieldStatus(s,basement){
  c.save();
  c.beginPath();c.rect(33,33,602,602);c.clip();
  for(const q of s.supports||[]){
    if(below(q)!==basement)continue;
    const x=xy(q.x),y=xy(q.z);
    c.beginPath();c.arc(x,y,unit*devices[q.kind].reach,0,Math.PI*2);
    c.fillStyle='#80f4d215';c.fill();c.setLineDash([5,4]);c.lineWidth=1.5;c.strokeStyle='#95ffdaa8';c.stroke();c.setLineDash([]);
    dot(x,y,11,ink);dot(x,y,8,mint);
    text(q.kind==='cache'?'C':q.kind==='sentry'?'S':'+',x,y,'14px Cond',ink,'center');
  }
  c.restore();
  const b=s.breach;
  for(const point of b?.fronts||[b])if(point&&below(point)===basement){
    const x=xy(point.x),y=xy(point.z);
    c.beginPath();c.arc(x,y,14+3*Math.sin(s.age*10),0,Math.PI*2);
    c.strokeStyle='#ff7241';c.lineWidth=2.4;c.stroke();
    dot(x,y,10,'#b82d14');text('!',x,y,'16px Cond',paper,'center');
  }
  if(b&&below(b)===basement)text((b.fronts?'SWARM':b.name.toUpperCase())+' · '+b.count+' INBOUND',924,474,'13px Cond',orange,'right',163);
}
function ladders(a){
  for(const q of a.ladders||[]){
    const x=xy(q.x),y=xy(q.z);
    rect(x-5,y-8,10,16,ink);
    path([x-3,y-7,x-3,y+7],amber,1.6);path([x+3,y-7,x+3,y+7],amber,1.6);
    for(const o of [-4,0,4])path([x-3,y+o,x+3,y+o],amber,1.4);
  }
}
function trader(a){
  const shop=storeFor(a),x=xy(shop.x),y=xy(shop.z);
  dot(x,y,12,ink);dot(x,y,9,'#62ffb0');text('$',x,y,'16px Cond',ink,'center');
  rect(x-24,y+10,48,14,ink);text('TRADER',x,y+17,'13px Cond','#62ffb0','center');
}
function live(a,s,p,yaw){
  const keep=a.id==='fortress',basement=!keep&&below(p),level=keep?stationLevel(p):null;
  if(!basement){
    for(const q of a.rubble||[]){
      rect(xy(q.x0),xy(q.z0),q.w*unit,q.d*unit,'#3e3732da');
      text('RUBBLE',xy(q.x),xy(q.z),'13px Cond',amber,'center');
    }
    ladders(a);
    if(keep)keepLayout(a,s,level,p);
    else for(const q of posts(s.map)){
      if(!q||!postPresent(a,q))continue;
      const active=s.banks?.[q.index]?.[0]&&!boarded(q,s.wires);
      const x=xy(q.x),y=xy(q.z),bell=q.kind==='bell';
      const color=!active?muted:bell?amber:mint;
      if(bell){dot(x,y,11,ink);dot(x,y,9,color)}
      else{
        rect(x-13,y-10,26,20,ink);rect(x-11,y-8,22,16,color);
      }
      text(bell?'S':q.key?'M2':'MR',x,y+.5,'bold 13px Mono',ink,'center');
    }
    for(const q of s.wires||[])if(q.hp)dot(xy(q.x),xy(q.z),3.7,q.hp===100?mint:q.hp<=25?orange:amber);
    if(!keep)trader(a);
    rect(35,637,596,27,'#07171cdf');
    if(keep){
      text('E  BUILD / UPGRADE',48,651,'bold 13px Mono',mint);
      text(level==='Roof'?'DRONES  '+(s.keep.drones?.length||0)+'/2':level+' / '+stationRoom(a,p).toUpperCase(),335,651,'13px Mono',gold,'center');
      text(level==='Roof'?'P  MOUNT / LEAVE':level==='2F'?'K  BOARD WINDOWS':'HOLD E  DRAWBRIDGE',612,651,'13px Mono',paper,'right');
    }else{
      text('MINIGUN  /  M2 WINDOWS · MR ROOF',48,651,'bold 13px Mono',mint);
      text('S  STORM BELL',342,651,'bold 13px Mono',amber);
      text('P  MOUNT / LEAVE',612,651,'13px Mono',paper,'right');
    }
  }
  fieldStatus(s,basement);
  if(keep){keepStatus(s);tapeLog(s,p)}
  else if(s.operation?.site){
    const guide=siteGuide(s,p);
    sitePlan(a,s.operation.site,s.age);
    text(guide.title.toUpperCase(),693,143,'12px Mono',guide.color,'left',232);
    text(guide.line,693,159,'17px Cond',paper,'left',232);
  }
  else if(s.operation?.defense)holdStatus(a,s,basement);
  else relayStatus(s.relay,basement);
  const wave=s.hunt?'BOSS HUNT':'WAVE '+String(s.wave+(s.phase==='break'?1:0)).padStart(2,'0');
  text(wave,693,113,'14px Mono',muted);
  text(s.phase==='break'?breakClock(s.timer):'IN PLAY',925,113,'14px Mono',s.phase==='break'?amber:mint,'right');
  if(!keep&&!basement)text(s.alarm>0?Math.ceil(s.alarm)+'s':s.alarmUsed?'USED':zone(a.alarm),924,367,'12px Mono',muted,'right');
  text('SQUAD',693,474,'13px Mono',muted);
  if(!s.breach||below(s.breach)!==basement){
    text('HP',849,474,'11px Mono',muted,'right');
    text('LEVEL',890,474,'11px Mono',muted,'right');
    text('GRID',924,474,'11px Mono',muted,'right');
  }
  for(const [i,q] of s.players.entries()){
    const y=498+i*24,me=q.id===p.id,pl=me?p:q;
    const color=colors[q.slot],progress=Math.round(50*Math.max(pl.revive||0,pl.recover||0));
    const status=pl.hp?String(pl.hp):progress?progress+'%':'DOWN';
    if(!pl.hp)rect(687,y-11,241,22,'#632622');
    dot(700,y,9,color);text(String(q.slot+1),700,y+.5,'bold 13px Mono',ink,'center');
    text(me?'You':q.name,715,y,'17px Cond',paper,'left',99);
    text(status,849,y,'12px Mono',!pl.hp?'#fff':pl.hp<30?'#ff8c77':color,'right');
    const story=pl.floor>storey/2&&houseAt(pl,a);
    text(pl.floor>=8.04?'ROOF':below(pl)?'B1':story?'2F':'1F',890,y,'12px Mono',mint,'right');
    text(zone(pl),924,y,'12px Mono',paper,'right');
  }
  if(!s.hunt&&!keep){
    const q=entries(a)[s.lead];
    rect(689,618,245,44,'#0e191b');
    text('FIELD JOURNAL   '+countFound(s.found)+'/4',693,629,'13px Mono',mint);
    text(q?q.place:'All cases recovered',693,650,'17px Cond',paper,'left',165);
    if(q){
      text(floorName(q)+'  '+zone(q),925,648,'13px Mono',mint,'right');
      if(below(q)===basement){
        const x=xy(q.x),y=xy(q.z);
        c.beginPath();c.arc(x,y,22+Math.sin(s.age*4)*2,0,Math.PI*2);
        c.fillStyle='#7fffcf24';c.fill();c.lineWidth=2;c.strokeStyle='#82ffcc';c.stroke();
        dot(x,y,9,ink);text('?',x,y,'17px Cond',mint,'center');
      }
    }
  }
  for(const q of [...availableObjectives(a.mission,s.map,s.operation,p.id),...(s.signals||[])]){
    if(!q||q===s.operation?.defense)continue;
    const x=xy(q.x),y=xy(q.z),color=q.slot==null?(s.operation?.site?siteColor[s.map]:amber):colors[q.slot];
    const level=q.floor<-.8?'B1':q.floor>6?'RF':q.floor>2.8?'2F':'1F';
    dot(x,y,12,ink);dot(x,y,9,color);
    text(q.slot==null?'◆':String(q.slot+1),x,y,'13px Cond',ink,'center');
    const label=(q.label||q.name||'Case')+' · '+level;
    const u=Math.max(55,Math.min(610,x));rect(u-51,y-30,102,16,ink);
    text(label,u,y-22,'13px Cond',color,'center',100);
  }
  squadMap(c,s.players,p,{center:C,unit});
  selfArrow(p,yaw);
}
export function drawAtlas(show,state,p,yaw){
  if(!show||!state||!p){
    if(view&&!view.hidden)view.hidden=true;
    return;
  }
  if(!view){
    view=document.createElement('canvas');plan=document.createElement('canvas');
    view.setAttribute('aria-label','Tactical map');view.id='dt-atlas';
    view.style.cssText='position:fixed;inset:0;margin:auto;z-index:18;pointer-events:none;width:min(96vw,133vh,1600px);height:auto;border:1px solid #91aeaa99;box-shadow:0 0 0 100vmax #000a,0 18px 60px #000b';
    document.body.appendChild(view);
    document.fonts.ready.then(()=>{cached=null});
  }
  const now=performance.now();

  const a=district(state.map,state.ruins),up=p.floor>storey/2&&p.floor<8&&houseAt(p,a);
  const relay=state.relay&&!state.relay.done?state.relay:state.operation?.defense;
  const basement=a.id!=='fortress'&&below(p);
  const level=a.id==='fortress'?stationLevel(p):undefined;
  const key=[a.id,JSON.stringify(state.ruins),basement,level,a.houses.indexOf(up),relay?.x,relay?.z,relay?.floor,state.alarmUsed,...state.bars.map(n=>n?Number(n<100):2)].join('/');
  if(!view.hidden&&key===cached&&now-lastDraw<40)return;
  view.hidden=false;lastDraw=now;
  const scale=Math.min(2,Math.max(1,Math.ceil(view.clientWidth*1.1*devicePixelRatio/W)));
  if(view.width!==W*scale){
    view.width=plan.width=W*scale;view.height=plan.height=H*scale;cached=null;
  }
  if(key!==cached){
    c=plan.getContext('2d');c.setTransform(scale,0,0,scale,0,0);chart(a,up,state,basement,level);cached=key;
  }
  c=view.getContext('2d');c.setTransform(scale,0,0,scale,0,0);c.drawImage(plan,0,0,W,H);
  live(a,state,p,yaw);
}

// The lobby uses the same north-up grid and collision data as the live map.
// The survey has no mutable match state and shows one complete floor at a time.
export function planSpot(q){
  return {...q,x:q.x??(q.x0+q.x1)/2,z:q.z??(q.z0+q.z1)/2,
    w:q.w??(q.x1-q.x0||0),d:q.d??(q.z1-q.z0||0)};
}
export function planBus(a){
  const hull=a.blocks.filter(q=>q.kind==='bus');
  if(!hull.length)return;
  return planSpot({name:'School bus',x0:Math.min(...hull.map(b=>b.x0)),x1:Math.max(...hull.map(b=>b.x1)),
    z0:Math.min(...hull.map(b=>b.z0)),z1:Math.max(...hull.map(b=>b.z1))});
}
export function drawPlan(canvas,a,level,focus){
  const saved=c;
  try{
    if(canvas.width!==H*2)canvas.width=canvas.height=H*2;
    c=canvas.getContext('2d');
    c.setTransform(2,0,0,2,0,0);
    if(a.id==='fortress'&&level==='B1')level='1F';
    const basement=level==='B1',upper=level==='2F';
    const marks=supplies(a,basement,null,level);
    drawGrid(basement);
    if(level==='Roof'&&a.id==='fortress')stationRoof(a);
    else if(basement)drawBasement(a,marks);
    else drawSurface(a,null,{bars:a.bars.map(b=>b.openInitially?0:100)},marks,upper);
    if(!upper)for(const r of a.ramps)tunnelIcon(xy(r.x),xy(r.z),basement?r.dir:-r.dir,basement);
    for(const {x,y,ox,oy} of marks)if(ox!==x||oy!==y){
      path([ox,oy,x,y],paper,1.1);dot(ox,oy,1.9,paper)
    }
    for(const {q,x,y} of marks)symbol(q.id,x,y,false,false,.9);
    if(a.id==='fortress'){
      keepLayout(a,null,level);
      if(level==='Roof')ladders(a);
    }
    if(level==='1F'){
      ladders(a);if(a.id!=='fortress')trader(a);
      if(siteColor[a.id])sitePlan(a);
      const [u,v]=(a.starts||starts)[0],x=xy(u),y=xy(v);
      dot(x,y,12,ink);dot(x,y,9,paper);dot(x,y,4,ink);
      rect(x-18,y+13,36,15,ink);
      text('START',x,y+20,'13px Cond',paper,'center');
      const bus=planBus(a);
      if(bus){
        const bx=xy(bus.x),by=xy(bus.z);
        rect(bx-13,by-7,26,15,ink);text('BUS',bx,by,'13px Cond',amber,'center');
      }
    }
    if(focus){
      const x=xy(focus.x),y=xy(focus.z);
      const w=Math.max(18,(focus.w||0)*unit*.5+4),h=Math.max(18,(focus.d||0)*unit*.5+4);
      for(const dx of [-1,1])for(const dy of [-1,1]){
        const label=focus.name==='Squad start'||focus.name.endsWith(' · Trader');
        const i=x+dx*w,j=y+dy*h+(label&&dy>0?14:0);
        const corner=[i-11*dx,j,i,j,i,j-11*dy];
        path(corner,ink,6);path(corner,amber,3.5);
      }
    }
  }finally{c=saved}
}
