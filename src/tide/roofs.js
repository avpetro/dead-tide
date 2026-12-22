// The server, predictor, ladder mesh and horde all use these survey points.
export const roofHeight=8.04;
const abs=Math.abs,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const near=(a,b)=>Math.hypot(a.x-clamp(a.x,b.x0,b.x1),a.z-clamp(a.z,b.z0,b.z1));
const rect=(x,z,w,d)=>({x,z,w,d,x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});
function equipment(id,h,roof){
  const {x,z,w,d}=roof,parts=[];
  function unit(dx,dz,s,t,height){
    parts.push({...rect(x+dx,z+dz,s,t),kind:'equipment',h:height,bottom:roofHeight,
      climb:height<=3.3&&Math.min(s,t)>=.8});
  }
  // Match the roof silhouettes baked into facades.js and landmarks.js.
  if(id==='aquarium'||id==='mesa'){
    unit(-w*.18,d*.06,3.25,2.36,1.31);
    unit(w*.22,-d*.15,1.91,4.58,1.55);
  }else if(id==='abbey'){
    unit(0,0,w*.61,d*.63,3.06);
    parts[0].slope='x';
  }else if(id==='evergreen'){
    unit(0,0,w*.61,d*.72,2.78);
    parts[0].slope='x';
    unit(h.sx*w*.37,h.sz*d*.17,1.3,1.45,4.4);
  }else if(id==='eden'){
    unit(0,0,w*.68,d*.67,2.68);
    parts[0].slope='x';parts[0].profile='vault';
  }else if(id==='ashfield'){
    // A low gable and chimney leave the full eaves walkable.
    const wide=h.style%3===1;
    unit(0,0,wide?w*.64:w*.47,wide?d*.44:d*.66,wide?2.41:2.75);
    parts[0].slope=wide?'z':'x';
    unit(h.sx*w*.313,h.sz*d*.238,1.21,1.51,3.04);
  }else if(id==='vesper'){
    unit(-w*.18,d*.06,3.25,2.36,1.31);
    unit(w*.22,-d*.15,1.91,4.58,1.55);
  }else if(!h.outer){
    if(id==='town')unit(4.1*(h.index?-1:1),-5.5*(h.index?-1:1),1.42,1.04,2.38);
    if(id==='blackwater')unit(0,h.index?-2.8:2.8,1.26,1.56,5.96);
    if(id==='pier'){
      for(const k of [-1,1])unit(0,2.85*k,3.48,1.99,1.02);
      if(h.index)unit(-2,.58,1.12,.43,5.11);
      else unit(4.64,0,1.6,.48,2.33);
    }
  }else if(id==='town'){
    if(h.style===0){
      unit(h.sx*4.6,-h.sz*4.35,4.36,4.36,4.55);
      unit(-h.sx*4.7,h.sz*3.21,2.59,.88,3.56);
    }else if(h.style===1){
      unit(0,0,w*.58,4.2,1.65);
      parts[0].slope='x';parts[0].profile='twin';
    }
    else if(h.style===2){
      unit(h.sx*1.94,h.sz*1.99,3.92,3.92,8.79);
      unit(-h.sx*4.25,-h.sz*3.42,3.58,4.23,1.25);
    }else unit(0,0,w*.58,d*.58,3.24);
  }else if(id==='pier'){
    if(h.style===0)for(const k of [-1,1])unit(k*4.3,0,.62,6.55,4.74);
    if(h.style===1)for(const k of [-1,1])unit(0,k*3.44,w*.715,4.39,2.06);
    if(h.style===2)unit(0,0,2.48,2.48,6.4);
    if(h.style===3){
      unit(0,0,8.21,6.64,2.68);
      parts[0].slope='x';parts[0].profile='vault';
    }
  }else{
    if(h.style===0)for(const k of [-1,1])unit(k*2.29,0,2.43,2.43,6.6);
    if(h.style===1)unit(0,0,8.98,5,1.87);
    if(h.style===2)for(const k of [-1,1])for(const j of [-1,1])unit(k*4.71,j*3.91,.3,.35,3.82);
    if(h.style===3)for(const k of [-1,1])unit(k*3.63,0,5.73,5.73,3.84);
  }
  return parts;
}

// Shared by feet, ledge grabs and horde pursuit. The slate roofs use the
// same two slopes and ridge cap as the rendered rafters in buildings.js.
export function platformHeight(b,p){
  if(!b.slope)return (b.bottom||0)+b.h;
  const span=b.slope==='x'?b.w:b.d;
  const u=clamp(2*abs(p[b.slope]-b[b.slope])/span,0,1);
  if(b.profile==='twin')return roofHeight+.41+(1-abs(2*u-1))*(b.h-.41);
  if(b.profile==='vault')return roofHeight+b.h-1.72*u*u;
  return roofHeight+.37+(1-u)*(b.h-.33);
}

// A solid box the full height of a pitched roof would hide the eaves.
// Approximate the continuous walking surface with narrow ray-test slabs.
export function roofSlabs(b){
  if(!b.slope)return [b];
  const x=b.slope==='x',width=x?b.w:b.d,count=b.profile==='twin'?16:12;
  return Array.from({length:count},(_,i)=>{
    const offset=((i+.5)/count-.5)*width;
    const part=rect(b.x+(x?offset:0),b.z+(x?0:offset),x?b.w/count:b.w,x?b.d:b.d/count);
    return {...part,bottom:roofHeight,h:platformHeight(b,part)-roofHeight};
  });
}

export function survey(id,houses,blocks,stations){
  const roofs=[],ladders=[],rooftop=[];
  for(const [index,h] of houses.entries()){
    h.index=index;
    const w=h.x1-h.x0,d=h.z1-h.z0,x=h.x0+w/2,z=h.z0+d/2;
    const roof={...rect(x,z,w,d),kind:'roof',house:index,h:roofHeight,name:h.name,access:[]};
    if(h.roofAccess){
      // The keep has four authored approaches and fixed corner towers.
      // Do not place procedural equipment or parapets over a build pad.
      roof.access=h.roofAccess;
      roof.cover=h.towers;
      ladders.push(roof.access[0]);
      rooftop.push(...roof.cover);roofs.push(roof);
      continue;
    }
    const cover=roof.cover=equipment(id,h,roof);
    // Pick a substantial stretch of exterior wall with a walkable apron,
    // keeping the ladder away from doorway vaults and upper window routes.
    const candidates=[];
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const half=(dx?d:w)/2;
      for(let lateral=-half+1.5;lateral<=half-1.5;lateral+=.33){
        const edge={x:x+dx*w*.5+dz*lateral,z:z+dz*d*.5+dx*lateral};
        const low={x:edge.x+.71*dx,z:edge.z+.71*dz,floor:0};
        const high={x:edge.x-1.04*dx,z:edge.z-1.04*dz,floor:roofHeight};
        if(h.wings?.some(wing=>near(low,wing)<.95))continue;
        if(!blocks.some(b=>b.kind==='wall'&&!b.bottom&&near(edge,b)<.02))continue;
        if(blocks.some(b=>!b.bottom&&(near(low,b)<.58||near({x:low.x+dx*.72,z:low.z+dz*.72},b)<.53)))continue;
        if(cover.some(b=>near(high,b)<.79))continue;
        if(stations.some(s=>Math.hypot(low.x-s.x,low.z-s.z)<1.5))continue;
        let score=dx*x+dz*z<0?2:0;
        score+=Math.min(2,...h.doors.map(q=>Math.hypot(q.x-edge.x,q.z-edge.z)));
        score+=blocks.some(b=>b.kind==='sill'&&near(edge,b)<.6)?0:4;
        // Avoid mounting on a stairwell where a fresh opening would
        // expose a rail directly behind the ladder.
        if(!blocks.some(b=>near(high,b)<.45))score+=3;
        score-=abs(lateral)/half;
        candidates.push({house:index,x:edge.x+dx*.215,z:edge.z+dz*.215,dx,dz,low,high,score});
      }
    }
    candidates.sort((a,b)=>b.score-a.score);
    // A squad can hold the two ends of a building. Everyone, including
    // the horde, uses these same visible ladders. Never invent a way up
    // if the opposite wall has no clear approach and landing.
    const first=candidates.find(a=>candidates.some(b=>b.dx===-a.dx&&b.dz===-a.dz))||candidates[0];
    if(!first)throw Error('Roof lacks street access '+h.name);
    const back=candidates.find(c=>c.dx===-first.dx&&c.dz===-first.dz);
    roof.access.push(first);
    if(back)roof.access.push(back);
    ladders.push(first);
    // Offset parapets keep two sides open for running jumps or a quick exit.
    for(const k of [-1,1]){
      const wide=(index%2?1:-1)===k;
      placement:for(const side of [k,-k])for(const offset of [k*.24,-k*.24,k*.313,-k*.313,0]){
        const b=wide?rect(x+offset*w,z+side*(d/2-.26),w*.29,.34):rect(x+side*(w/2-.26),z-offset*d,.34,d*.29);
        if(roof.access.some(v=>near(v.high,b)<1.16)||cover.some(c=>c.kind==='parapet'&&near(c,b)<2.4))continue;
        cover.push({...b,kind:'parapet',bottom:roofHeight,h:1.1,climb:true});break placement;
      }
    }
    // Towers, smokestacks and cranes have no safe standing surface.
    // Provide a lower, visible service deck clear of either ladder.
    if(!cover.some(b=>b.kind==='equipment'&&b.climb&&b.w*b.d>=3)){
      placement:for(const u of [.26,-.26,0,.16,-.16])for(const v of [-.24,.24,0,.14,-.14,.32,-.32]){
        const b=rect(x+w*u,z+d*v,2.35,1.95);
        if(roof.access.some(q=>near(q.high,b)<1.35))continue;
        if(cover.some(c=>abs(b.x-c.x)<(b.w+c.w)/2+1.12&&abs(b.z-c.z)<(b.d+c.d)/2+1.12))continue;
        cover.push({...b,kind:'service',bottom:roofHeight,h:1.35,climb:true});break placement;
      }
    }
    for(const b of cover)b.house=index;
    rooftop.push(...cover);roofs.push(roof);
  }
  // Landmark signs look up the primary ladder by house index.
  for(const roof of roofs)ladders.push(...roof.access.slice(1));
  return {roofs,ladders,rooftop,rubble:[]};
}
export function ladderPlan(p,dx,dz,solid,walking=false){
  if(!solid.ladders||p.vault||p.vy< -2.8||p.y>1)return;
  if(p.floor){
    // A two-way ladder through the keep ceiling. Keep this out of the
    // exterior horde routes, which always originate on the ground.
    for(const house of solid.houses||[]){
      const hatch=house.hatch;
      if(!hatch||p.floor!==hatch.floor&&p.floor!==roofHeight)continue;
      const x=hatch.x-p.x,z=hatch.z-p.z,d=Math.hypot(x,z);
      const up=p.floor===hatch.floor;
      // The interior rungs are on the north rim. A deliberate Space
      // press works from any side, including for the return journey.
      if(walking){
        if(!up||abs(x)>.61||z<-.67||z>.49||dz>-.72)continue;
      }else if(d>1.75||d>.72&&x*dx+z*dz<.45*d)continue;
      return {climb:'ladder',house:house.index,x:p.x,z:p.z,y:p.y,midX:hatch.x,midZ:hatch.z,
        tx:hatch.x,tz:hatch.z+(up?-1.24:1.24),top:up?roofHeight:hatch.floor,t:0,len:1.25};
    }
    return;
  }
  for(const l of solid.ladders){
    const a=p.x-l.x,b=p.z-l.z,out=a*l.dx+b*l.dz;
    if(out<0||out>1.45||abs(a*l.dz-b*l.dx)>.63||dx*l.dx+dz*l.dz>-.58)continue;
    if(walking&&(out>.66||dx*l.dx+dz*l.dz>-.72))continue;
    return {climb:'ladder',house:l.house,x:p.x,z:p.z,y:p.y,midX:l.low.x,midZ:l.low.z,
      tx:l.high.x,tz:l.high.z,top:roofHeight,t:0,len:2.05};
  }
}
// Traverse vertically until the hands clear the parapet. Delay horizontal
// motion to keep the camera outside the facade throughout the ascent.
export function ladderStep(p,v,u,height='y'){
  const ease=t=>t*t*(3-2*t),start=ease(Math.min(1,u*8)),end=ease(Math.max(0,(u-.84)/.16));
  p.x=v.x+(v.midX-v.x)*start+(v.tx-v.midX)*end;
  p.z=v.z+(v.midZ-v.z)*start+(v.tz-v.midZ)*end;
  const k=clamp((u-.04)/.82,0,1);
  const rise=height==='y'?(v.top??roofHeight)-(p.floor||0):roofHeight;
  p[height]=v.y+(rise-v.y)*(k-.022*Math.sin(k*2*Math.PI))+.17*Math.sin(Math.PI*end);
}
export function roofMount(roof,p){
  if(!(p.floor>roofHeight))return;
  return roof.cover.find(b=>b.climb&&near(p,b)<.36&&abs(platformHeight(b,p)-p.floor)<.015);
}
// A walker must reach the roof via its actual ladder before scrambling
// onto a raised section. Pick a clear edge with room on both sides.
export function mountEdge(roof,b,ground,top){
  let best,score=Infinity;
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const width=dx?b.d:b.w,reach=(dx?b.w:b.d)/2,count=Math.ceil(width/1.15);
    for(let i=0;i<count;i++){
      const offset=width*((i+.5)/count-.5);
      const x=b.x+dx*reach+dz*offset,z=b.z+dz*reach+dx*offset;
      const low={x:x+dx*.55,z:z+dz*.55,floor:roofHeight};
      const high={x:x-dx*Math.min(.43,reach),z:z-dz*Math.min(.43,reach)};
      if(low.x<roof.x0+.31||low.x>roof.x1-.31||low.z<roof.z0+.31||low.z>roof.z1-.31)continue;
      if(roof.cover.some(o=>o!==b&&(near(low,o)<.35||near(high,o)<.31)))continue;
      const weight=Math.hypot(ground.x-low.x,ground.z-low.z)+.55*Math.hypot(top.x-high.x,top.z-high.z);
      if(weight>=score)continue;
      high.floor=platformHeight(b,high);
      score=weight;best={low,high};
    }
  }
  return best;
}
export function roofStep(e,dx,dz,b,on){
  if(on){
    e.x=clamp(e.x+dx,on.x0+.13,on.x1-.13);
    e.z=clamp(e.z+dz,on.z0+.13,on.z1-.13);
    e.floor=platformHeight(on,e);return;
  }
  e.x=clamp(e.x+dx,b.x0+.18,b.x1-.18);
  e.z=clamp(e.z+dz,b.z0+.18,b.z1-.18);
  for(const o of b.cover){
    if(near(e,o)>.31)continue;
    const x=clamp(e.x,o.x0,o.x1),z=clamp(e.z,o.z0,o.z1),dist=Math.hypot(e.x-x,e.z-z);
    if(dist>.0001){e.x=x+.31*(e.x-x)/dist;e.z=z+.31*(e.z-z)/dist}
  }
}
