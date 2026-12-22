// These placements are also evaluated by architecture.py to populate the
// linked building collections in Blender. All lengths are metres. No game
// colliders are inferred from the art, including the open clerestories.
import {districtMesh} from 'tide/sculpt.js';

const iron='iron',stone='cement',brass='brass',paint='trim';
const district={
  aquarium:[['condenser',iron],['duct',iron]],mesa:[['condenser',iron],['duct',iron]],
  abbey:[['gable','slate']],
  evergreen:[['gable','plaster'],['flue','brick']],
  eden:[['terminal',iron]],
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
// Upper solid bays have no collision openings. They carry a different
// architectural feature on each lot, from the glazed winter gardens of
// Ashfield to Blackwater's exposed plant. A 4.6 m bay can telescope to
// fit either side of a ladder. Its sill and head never change height.
const bays={
  aquarium:[['rescue','portholes'],['fish','fanlight'],['portholes','aqua'],['aqua','fish']],
  mesa:[['signal','clock'],['grid','machine'],['signal','fanlight'],['clock','grid']],
  abbey:[['lancet','oculus'],['rose','oriel'],['rose','lancet'],['oculus','oriel']],
  evergreen:['summit','patrol','skis','chalet'],
  eden:['fern','seed','wings','trellis'],
  ashfield:['oriel','fanlight','palladio','cedar','timber','oculus'],
  vesper:['sunray','lift','mirror','rose','lyre'],
  town:['clock','fish','lancet','loggia'],
  pier:['rescue','cooling','signal','portholes'],
  blackwater:['boiler','machine','grid','aqua']
};
const eaves=['kingpost','gambrel','eyebrow','sawtooth','alpine','step'];
const foundations={
  aquarium:Array(4).fill('plinth'),mesa:Array(4).fill('girder'),abbey:Array(4).fill('fieldstone'),
  evergreen:Array(4).fill('fieldstone'),eden:Array(4).fill('plinth'),
  ashfield:['fieldstone','plinth','fieldstone','lattice','plinth','lattice'],
  vesper:['flute','flute','flute','flute','flute'],
  town:['plinth','fieldstone','plinth','flute'],
  pier:['bumper','girder','bumper','girder'],
  blackwater:['girder','girder','girder','girder']
};

function availableBay(roof,b,width,preferred=0,limit=5.53){
  const half=width*.5;
  let spans=[[-half,half]];
  for(const l of roof.access){
    if(l.dx!==b.dx||l.dz!==b.dz)continue;
    const u=(l.x-b.x)*b.dz-(l.z-b.z)*b.dx;
    spans=spans.flatMap(([low,high])=>[
      [low,Math.min(high,u-.83)],[Math.max(low,u+.83),high]
    ]).filter(([lo,hi])=>hi>lo);
  }
  const target=Math.min(limit,width);
  const options=spans.map(([lo,hi])=>{
    const w=Math.min(target,hi-lo);
    return {u:Math.max(lo+w/2,Math.min(hi-w/2,preferred)),w};
  });
  const quality=o=>o.w-.13*Math.abs(o.u-preferred);
  return options.sort((x,y)=>quality(y)-quality(x))[0];
}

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
    aquarium:[0x418095,0xd6be9e,0x57758a,0x965544],
    mesa:[0xd7a278,0xc88853,0xe3b791,0xba764e],
    abbey:[0x9c998f,0xbdafa0,0x98999f,0xacac9e],
    evergreen:[0x87543a,0xbb4634,0x597275,0x9b6042],
    eden:[0xa8cab9,0xe4d2a9,0x94c9bd,0xa3b397],
    town:[0xffdcc4,0x87bcb2,0xbba899,0xe3d4ae],
    pier:[0xc18069,0x9bb0bc,0xe6daba,0x95b8b5],
    blackwater:[0xc89a79,0x94a396,0x9dabb4,0xadcac1]
  };
  const finish=id==='abbey'?'abbeyStone':['aquarium','mesa'].includes(id)?stone:id==='evergreen'?'clapboard':id==='eden'?'plaster':works?'cement':pier?'iron':style===0?'brick':style===1?'clapboard':'plaster';
  let bay=0;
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
    if(b.bottom&&w>4){
      const room=availableBay(roof,b,w-1.42);
      if(room&&room.w>2.22){
        // Alternate the two motifs on the new lots, e.g. lancet and oculus.
        const motifs=bays[id][style];
        const name=Array.isArray(motifs)?motifs[bay++%motifs.length]:motifs;
        const material=hotel?brass:house?paint:pier||works?iron:style===2?stone:paint;
        attach(b,'bay-'+name,room.u,4.49,hotel?.257:.206,room.w/4.6,1,1,material);
      }
    }
    if(!b.bottom&&w>1.65){
      const base=foundations[id][style];
      const count=Math.max(1,Math.round(w/3.4));
      for(let i=0;i<count;i++){
        const u=w*((i+.5)/count-.5);
        attach(b,base,u,.028,hotel?.21:.189,(w-.05)/count,1,1,
          hotel?brass:pier||works?iron:base==='lattice'?'clapboard':stone);
      }
    }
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
  // The pediment is fixed to the outside of the fascia, clear of
  // the walkable roof and both roof access routes.
  if(house){
    const face={x:h.x-h.sx*h.w/2,z:h.z,dx:-h.sx,dz:0};
    const door=h.doors.find(q=>q.front&&!q.board);
    const preferred=door?(h.z-door.z)*face.dx:0;
    const bay=availableBay(roof,face,h.d-1.12,preferred,[8.62,7.96,8.41,6.77,9.2,7.48][style]);
    if(bay&&bay.w>3.3)attach(face,'gable-'+eaves[style],bay.u,7.732,.034,bay.w/8,1,1,'clapboard');
  }
  const roofTypes=house||hotel||id==='evergreen'||['eden','abbey','mesa','aquarium'].includes(id)?district[id]:district[id][style];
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
    if(!geometry)continue;
    k.put(geometry,x,y,z,w,height,d,tint,mat,yaw);
    // Gilt and enamel name plates are readable from street level. The
    // lettering lives in the same destructible batch as the carved base.
    if(id.startsWith('bay-')&&(a.id==='vesper'||a.id==='ashfield')&&k.sign){
      const gilded=a.id==='vesper';
      k.sign(h.name.toUpperCase(),x+Math.sin(yaw)*.405,y+.185,z+Math.cos(yaw)*.405,
        3.038*w,.287,gilded?'#251e18':'#253430',gilded?'#ffdc94':'#f4e9c7','serif',yaw,false);
    }
  }
}
