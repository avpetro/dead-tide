// These placements are also evaluated by architecture.py to populate the
// linked building collections in Blender. All lengths are metres. No game
// colliders are inferred from the art, including the open clerestories.
import {districtMesh} from 'tide/sculpt.js';

const iron='iron',stone='cement',brass='brass',paint='trim';
const district={
  ashfield:[['gable','slate'],['flue','brick']],
  vesper:[['condenser',iron],['duct',iron]],
  town:[
    [['watch',stone],['stoves',iron]],
    [['market',iron]],
    [['belfry',stone],['duct',iron]],
    [['salon',stone]]
  ],
  pier:[
    [['davit',iron],['davit',iron]],
    [['freezer',iron],['freezer',iron]],
    [['beacon',iron]],
    [['terminal',iron]]
  ],
  blackwater:[
    [['stack',iron],['stack',iron]],
    [['lights',iron]],
    Array(4).fill(['buspost',iron]),
    [['filter',iron],['filter',iron]]
  ]
};
// Keep the primitives when running an older or incomplete scenery pack.
export function kitAvailable(){
  return !!districtMesh('kit-sash');
}

export function districtPlan(a,h){
  const items=[],id=a.id,style=h.style,roof=a.roofs[h.index];
  const house=id==='ashfield',hotel=id==='vesper',pier=id==='pier',works=id==='blackwater';
  const deco=hotel||id==='town'&&style===3,industrial=works||pier&&style<2;
  const head=deco?'crown':industrial?'channel':'hood';
  const trim=deco?brass:industrial?iron:paint;
  // In local facade space, +Z faces the street and 0 is the structural
  // plane. Clearance is always measured from the sides of a real opening.
  function attach(b,name,u,y,v,sx,sy,sz,material,tint=0xffffff){
    items.push([name,b.x+b.dz*u+b.dx*v,y,b.z-b.dx*u+b.dz*v,
      sx,sy,sz,Math.atan2(b.dx,b.dz),material,tint]);
  }
  function nearLadder(b,u,half){
    return roof.access.some(l=>b.dx===l.dx&&b.dz===l.dz&&
      Math.abs((l.x-b.x)*b.dz-(l.z-b.z)*b.dx-u)<half+.62);
  }
  const palette={
    town:[0xffdcc4,0x87bcb2,0xbba899,0xe3d4ae],
    pier:[0xc18069,0x9bb0bc,0xe6daba,0x95b8b5],
    blackwater:[0xc89a79,0x94a396,0x9dabb4,0xadcac1]
  };
  const finish=works?'cement':pier?'iron':style===0?'brick':style===1?'clapboard':'plaster';
  for(const b of h.pieces){
    if(b.wing!=null||!['wall','sill','lintel'].includes(b.kind)||b.rail)continue;
    const w=b.dx?b.d:b.w;
    if(!house&&!hotel&&w>.07){
      // Thin, weathered courses over the historic blocks. Keep the original
      // projecting plinth, enamel plaques, lamps and interior surfaces.
      const skirt=b.kind==='wall'?(style===3?.87:style===1?1.1:1.28):0;
      attach(b,'course',0,b.bottom+skirt,.167,w-.009,b.h-skirt,1,finish,palette[id][style]);
    }
    if(b.kind!=='wall'||w<1.25)continue;
    if(hotel){
      if(w>3.1)for(const side of [-1,1])attach(b,'reed',side*(w/2-.39),b.bottom,.17,1,1,1,brass);
      continue;
    }
    if(!b.bottom&&w>2.37&&(house||w<5.71)){
      const n=house?Math.max(1,Math.floor(w/3.55)):1;
      for(let i=0;i<n;i++){
        const u=(i+.5)*w/n-w*.5,scale=Math.min(1,(w/n-.48)/2.42);
        if(nearLadder(b,u,scale*1.21))continue;
        const boarded=(h.index+b.part+i)%5===1;
        attach(b,industrial?'mill':boarded?'shut':'sash',u,industrial?1.31:.9,.201,
          scale,industrial?.88:1,1,industrial?iron:paint);
      }
    }
    if(!house&&w>3.12){
      // Jointed corner piers and vertical services; no hardware on the
      // transfer side of a ladder, or through a portal.
      const u=.5*w-.295;
      if(!nearLadder(b,u,.25))attach(b,industrial?'riser':deco?'reed':'quoin',
        u,b.bottom,.191,1,1,1,industrial?iron:deco?brass:stone);
    }
  }
  for(const q of [...h.windows,...h.doors]){
    if(q.covered||q.rail||q.bridge)continue;
    const win=h.windows.includes(q),y=q.floor||0,w=q.width;
    if(win||hotel||house){
      attach(q,head,0,y+3.32,.188,w+.45,1,1,trim);
      if(win)attach(q,'stool',0,y+.54,.186,w+.45,1,1,deco?brass:stone);
    }
    for(const sign of [-1,1]){
      const u=sign*(w*.5+(house?.38:.21));
      if(nearLadder(q,u,.27))continue;
      if(win&&house)attach(q,'shutter',u,y+.83,.183,1,1,1,'clapboard');
      else if(deco)attach(q,'jamb',u,y+(win?.82:0),.19,1,win?.74:1,1,brass);
      else if(industrial&&win)attach(q,'brace',u,y+.84,.20,1,1,1,iron);
    }
  }
  const roofTypes=house||hotel?district[id]:district[id][style];
  roof.cover.filter(b=>b.kind==='equipment').forEach((b,i)=>{
    const [part,mat]=roofTypes[i],turn=b.slope==='z';
    items.push([part,b.x,b.bottom,b.z,turn?b.d:b.w,b.h,turn?b.w:b.d,turn?Math.PI/2:0,mat,0xffffff]);
  });
  if(pier&&style===0)items.push(['derrick',h.x,8.04,h.z,1,1,1,0,iron,0xffffff]);
  if(works&&style===2)items.push(['busbar',h.x,8.04,h.z,1,1,1,0,iron,0xffffff]);
  return items;
}
export function installDistrict(k,a,h){
  if(!kitAvailable())return;
  for(const [id,x,y,z,w,height,d,yaw,mat,tint] of districtPlan(a,h)){
    const geometry=districtMesh('kit-'+id);
    if(geometry)k.put(geometry,x,y,z,w,height,d,tint,mat,yaw);
  }
}
