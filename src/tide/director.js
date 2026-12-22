// A pack commits to one marked entrance. All audible warnings, minimap
// pings, opening doors and actor positions refer to this same object.
import {dist,clear} from 'tide/shared.js';
import {draw,lanes,waveCard,twistAt,bossDue,difficultyFor} from 'tide/campaign.js';

const maps=new WeakMap();
const compass=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
const styles={
  aquarium:{gate:'berth',grate:'drain',depth:4},
  mesa:{gate:'array gate',grate:'cable hatch',depth:4.5},
  abbey:{gate:'archway',grate:'crypt',depth:4},
  fortress:{gate:'treeline',depth:1.8},
  evergreen:{gate:'ski trail',grate:'hatch',depth:4.5},
  eden:{gate:'garden gate',grate:'grate',depth:3.7},
  ashfield:{gate:'roadblock',grate:'drain',depth:5.75},
  vesper:{gate:'lift',grate:'service hatch',depth:4.64},
  pier:{gate:'quay',grate:'drain',depth:6.3},
  town:{gate:'arch',grate:'sewer',depth:7.4},
  blackwater:{gate:'intake',grate:'duct',depth:5.5}
};

export function entrances(arena){
  if(maps.has(arena))return maps.get(arena);
  const style=styles[arena.id];
  const gates=arena.pads.map(([x,z])=>{
    const side=Math.abs(x)>Math.abs(z);
    const face=side?x<0?'West':'East':z<0?'North':'South';
    const dx=side?-Math.sign(x):0,dz=side?0:-Math.sign(z);
    if(arena.id==='fortress'){
      const radius=Math.hypot(x,z);
      return {x,z,floor:0,face,kind:'gate',dx:-x/radius,dz:-z/radius,depth:style.depth};
    }
    return {x,z,floor:0,face,kind:'gate',dx,dz,depth:style.depth};
  });
  for(const group of ['West','East','North','South']){
    const row=gates.filter(s=>s.face===group).sort((a,b)=>a.dx?a.z-b.z:a.x-b.x);
    row.forEach((s,i)=>{s.name=group+' '+style.gate+' '+(i+1)});
  }
  function grate([x,z],floor){
    const bearing=compass[(Math.round(Math.atan2(x,-z)*8/Math.PI)+16)%16];
    const name=floor<0?'B1 '+bearing+' hatch':bearing+' '+style.grate;
    return {x,z,floor,name,kind:'grate'};
  }
  const ground=arena.breaches.map(p=>grate(p,0));
  const below=arena.under.vents.map(p=>grate(p,-4));
  for(const row of [ground,below]){
    const seen=new Map();
    for(const s of row){
      const n=(seen.get(s.name)||0)+1;
      seen.set(s.name,n);
      if(n>1)s.name+=' '+n;
    }
  }
  const points={gates,ground,below};
  maps.set(arena,points);
  return points;
}

export function safeEntrance(site,alive,foes){
  if(!site||alive.some(p=>dist(site,p)<=(site.kind==='gate'?14:13)))return false;
  return site.kind==='gate'||!foes.some(e=>e.floor===site.floor&&dist(site,e)<1.5);
}

function alignment(a,b,origin){
  return ((a.x-origin.x)*(b.x-origin.x)+(a.z-origin.z)*(b.z-origin.z))/
    Math.max(1,dist(a,origin)*dist(b,origin));
}

export function planPack(match,alive,wave,left){
  if(!alive.length||left<=0)return null;
  const {arena,foes,route}=match;
  const {gates,ground,below}=entrances(arena);
  const prev=match.director;
  const index=prev?.wave===wave?prev.index+1:0;
  const boss=bossDue(match,wave,match.wave===wave?match.spawned:0);
  const focus=alive[(wave-1+index)%alive.length];
  const basement=focus.floor< -2;
  const card=waveCard(match,wave),rate=card.grate;
  const sub=twistAt(match,wave)==='Undercurrent';
  // A squad holding B1 is still approached from the stairs. Ground packs
  // start at the perimeter before the first interior hatch of each wave.
  const grate=index>0&&(basement?index%4!==3:sub?index%rate<2:index%rate===1);
  const protectedPlayers=[...match.players.values()];
  const safe=s=>safeEntrance(s,protectedPlayers,foes);
  const options=(!boss&&grate?(basement?below:ground):gates).filter(safe);
  if(!options.length)options.push(...gates.filter(safe));
  if(!options.length)return null;

  if(arena.id==='fortress'){
    // Seven and 24 are coprime. Successive files land a quarter turn apart
    // and use every part of the treeline before any approach repeats.
    const base=Math.floor(draw(match,5,0,wave)*gates.length)+index*7;
    for(let j=0;j<gates.length;j++){
      const site=gates[(base+j)%gates.length];
      if(!safe(site))continue;
      const count=Math.min(left,boss?1:Math.min(8,3+Math.floor(wave/2)+Math.floor(alive.length/3)));
      return {wave,index,site,announced:match.age,last:prev?.site,focus:focus.id,count,size:count};
    }
    return null;
  }
  // Rotate an approach fan around a real survivor rather than a fixed
  // centre point. A solo starts on one front. Additional players open
  // distinct sectors and the focus rotates fairly through the squad.
  const routes=lanes(match,wave);
  const shift=Math.floor(index/(routes*3))*(wave>=7?.83:.42);
  const angle=(draw(match,5,0,wave)+index%routes/routes)*Math.PI*2+shift;
  const bearing={x:focus.x+Math.sin(angle)*10,z:focus.z-Math.cos(angle)*10};
  const difficulty=difficultyFor(match);
  let site,lowest=Infinity;
  for(const s of options){
    const range=dist(s,focus),travel=route.distance(s,focus);
    // A long staircase to a roof may not have a finite distance from
    // every hatch. Prefer real, short paths over geometric proximity.
    const ideal=(s.kind==='gate'?33:25)-2*difficulty.rank;
    let score=Number.isFinite(travel)?Math.abs(travel-ideal)+.36*(travel-range):1000+range;
    if(s.kind==='grate'&&clear(s,focus,0,match.solid))score+=10;
    score-=(routes>1?18:11)*alignment(s,bearing,focus);
    if(prev){
      if(s===prev.site||s===prev.last)score+=routes===1?12:58;
      if(routes>1)score+=9*alignment(s,prev.site,focus);
    }
    for(const e of foes)if(e.floor===s.floor&&dist(e.gate||e,s)<5)score+=9;
    if(score<lowest){lowest=score;site=s}
  }
  if(!site)return null;
  const size=Math.min(7,card.file+1+Math.floor(match.players.size/2));
  const count=Math.min(left,boss||site.kind==='grate'?1:size);
  return {wave,index,site,announced:match.age,last:prev?.site,focus:focus.id,count,size:count};
}

export function packPosition({site,count,size}){
  const {x,z,floor,dx,dz,depth}=site;
  if(site.kind==='grate')return {x,z,floor,rise:1,yaw:0,gate:null};
  const lane=[0,.79,-.79,.35,-.35,1,-1.24,1.55][size-count];
  const gate={x:x+lane*dz,z:z-lane*dx};
  return {x:gate.x-depth*dx,z:gate.z-depth*dz,floor,gate,rise:0,yaw:Math.atan2(dx,dz)};
}
