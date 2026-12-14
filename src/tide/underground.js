// Separate approach shafts link the surface blueprints to the inspection levels.
import {pierHatches,pierGates} from 'tide/blueprints.js';
export const openings=pierHatches,pads=pierGates;
export const depth=4;
const names={
  vesper:['Boiler Gallery','Laundry','Cold Storage'],
  town:['The Crypt','Wine Cellar','Catacombs'],
  blackwater:['Reactor Core','Reserve Grid','Battery Room']
};
function rect(x0,x1,z0,z1){
  return {x0,x1,z0,z1,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0};
}
export function dig(id,layout){
  const ramps=layout.openings.map(o=>{
    const x=(o.x0+o.x1)/2;
    const top=o.dir>0?o.z1:o.z0,end=o.dir>0?o.z0:o.z1;
    return {...o,x,z:(top+end)/2,high:{x,z:top+.98*o.dir,floor:0},low:{x,z:end-.98*o.dir,floor:-depth}};
  });
  const tiles=[],walls=[],rooms=[];
  if(!ramps.length)return {ramps,tiles,walls,rooms,vents:[],props:[],finds:[]};
  // The wall outline is the union of the corridors. Joined rectangles
  // therefore open into each other even where a side passage meets a room.
  const cells=new Set(),key=(x,z)=>(x+64)*160+z+64;
  function floor(x0,x1,z0,z1){
    for(let i=x0;i<x1;i++)for(let j=z0;j<z1;j++)cells.add(key(i,j));
  }
  function room(name,x0,x1,z0,z1){
    rooms.push({name,...rect(x0,x1,z0,z1)});
    floor(x0,x1,z0,z1);
  }
  // World-space footprints drive walls, horde routes, the tactical map
  // and the visible furniture. Stair cutouts are always kept clear above.
  const props=[],finds=[],vents=[];
  function prop(kind,x,z,w,d,h){
    props.push(block(kind,rect(x-w/2,x+w/2,z-d/2,z+d/2),h,-depth));
  }
  function cache(x,z,name){finds.push({x,z,floor:-depth,name})}
  function supply(x,z){layout.stations.push({id:'ammo',cost:80,x,z,floor:-depth})}
  const [centre,west,east]=names[id];
  if(id==='vesper'){
    // Hotel service level. Linen runs along a west roller line, with
    // kitchens in the east and a twin boiler bypass below the elevators.
    room(centre,-17,17,-10,8);
    room(west,-32,-13,-31,-16);
    room(east,14,33,14,32);
    floor(-32,-27,-18,-5);
    floor(-21,-15,-18,-10);floor(-24,1,-47,-40);
    floor(-23,-18,-43,-31);floor(-3,2,-42,-21);floor(-13,32,-26,-20);
    // Two public staircases connect through narrow parallel staff runs.
    // The kitchen shortcut folds around a bank of laundry trolleys.
    floor(26,31,-21,10);floor(16,28,-5,1);floor(26,37,4,10);
    floor(33,37,-4,4);floor(26,37,-4,0);
    for(const x of [28.6,32.9])prop('subPantry',x,5.1,1.92,1.28,1.72);
    floor(23,30,10,16);floor(10,18,6,20);
    floor(10,14,17,23);floor(-30,14,17,23);
    floor(-27,-8,29,35);floor(-14,-8,20,43);floor(-13,21,40,47);
    floor(16,21,29,43);floor(-30,-24,-5,33);floor(-18,-12,5,19);
    floor(30,38,28,38);floor(20,32,34,38);floor(-42,-35,-24,-8);floor(-38,-26,9,15);floor(-38,-33,13,30);floor(-38,-24,26,31);
    floor(-40,-30,-30,-24);floor(31,41,-22,-16);floor(33,41,21,28);
    for(const k of [-1,1]){
      for(const x of [-12,-5,5,12])prop('subBoiler',x,-1+k*4.9,3.34,3.12,3.83);
      for(const x of [-28.18,-21.25,-16.33])prop('subWasher',x,-24.31+k*4.51,2.27,2.07,2.37);
      for(const z of [17.3,23.1,28.76])prop('subPantry',23.5+k*4.65,z,4.11,1.26,2.32);
    }
    supply(-17.4,-24.5);supply(23.5,16.7);
    cache(-37,-27,'Bloodied linen tag');cache(38,-19,'Lift ticket');cache(37.5,24.5,'Room service bill');
    vents.push([-.5,-32],[-28,-13],[28,-12],[-27,13],[-11,37],[26,12.5]);
  }else if(id==='town'){
    // The old village was built on a cruciform crypt. The quarry and
    // cellar cut across the transepts. Narrow galleries flank the nave.
    room(centre,-8,8,-14,14);
    room(west,-34,-18,-23,-7);
    room(east,17,29,7,32);
    floor(-18,19,-3,3);
    floor(-13,3,-47,-40);floor(-3,3,-40,-14);
    floor(-8,3,14,30);
    // The southern chapel doubles back around two rows of ossuaries.
    // Three surface stairs feed this route, with a return to the nave.
    floor(-9,-4,25,43);floor(-9,11,39,44);floor(6,11,26,41);
    for(const x of [-2,3])prop('subTomb',x,42.3,2.4,1.2,1.25);
    floor(-45,-26,-11,-4);floor(24,42,4,10);
    floor(-44,-39,-28,-10);floor(-44,-29,-28,-24);floor(18,23,-21,8);floor(29,38,15,21);
    floor(-21,-16,-9,3);floor(14,20,-3,12);
    floor(-29,-24,-30,-23);floor(-29,0,-30,-25);
    floor(11,16,-26,0);floor(-2,16,-26,-21);
    floor(-29,-24,-7,15);floor(-29,-4,10,15);
    floor(-21,-16,15,24);floor(-20,0,20,24);
    floor(2,20,25,30);
    floor(-39,-34,-20,-15);floor(16,24,-26,-21);floor(20,26,32,38);
    for(const side of [-1,1]){
      for(const z of [-11,-5,5,11])prop('subColumn',side*3.8,z,1.14,1.14,4);
      for(const z of [-11,11])prop('subTomb',side*6.54,z,1.25,2.64,1.12);
      for(const z of [11.8,18.8,25.8])prop('subTomb',23+side*3.45,z,1.48,3.1,1.15);
      for(const z of [-19,-11])prop('subCask',-26+side*4.3,z,2.45,3.2,2.71);
    }
    supply(-26,-20.5);supply(23,13.8);
    cache(-36.5,-17.5,'Cellar key');cache(21.5,-23.5,'Bronze chalice');cache(23,35,'Wax seal');
    vents.push([0,-36],[-26.5,-27.5],[13.5,-11],[-26.5,3],[-6.5,33],[31.5,7]);
  }else{
    // A ring of inspection galleries around the turbines. The long
    // outer bypasses let a team cross between substations unseen.
    room(centre,-11,11,-11,11);
    room(west,-33,-20,-9,9);
    room(east,19,32,-11,11);
    floor(-35,-3,-46,-40);floor(-35,-30,-43,-9);floor(-4,2,-44,-13);
    floor(-35,-23,-28,-22);floor(18,39,-27,-21);floor(34,39,-27,-16);floor(22,39,-41,-35);
    floor(-4,28,-37,-31);floor(22,28,-31,-11);
    floor(23,29,11,46);floor(4,29,40,46);floor(-1,5,18,46);
    floor(-27,1,30,36);floor(-27,-21,9,36);floor(-38,-21,15,20);floor(-38,-33,15,43);floor(-37,4,39,44);
    floor(-41,-32,-10,-4);floor(32,41,4,10);
    for(const side of [-1,1]){
      const z=side*16.5,x=side*18;
      floor(-20,20,z-2.5,z+2.5);floor(x-2,x+2,-18,18);
      floor(-20,-10,side*6-2,side*6+2);floor(10,19,side*6-2,side*6+2);
      floor(-3,3,z-6.5,z+6.5);
      for(const j of [-1,1]){
        prop('subDynamo',5.9*side,5.9*j,4.1,4.1,3.95);
        prop('subCabinet',-26.5+side*3.1,j*3.25,1.28,4.46,2.25);
        prop('subCell',25.5+side*3.24,j*5.38,2.12,3.44,1.85);
      }
    }
    // A bypass around the switch banks links both sides of the outer ring.
    floor(32,37,4,26);floor(16,37,23,28);floor(13,18,16,28);
    for(const z of [15,20])prop('subCabinet',33.25,z,1.28,2.86,2.25);
    floor(-39,-27,-28,-22);floor(29,39,22,28);floor(9,15,-31,-24);
    supply(-26.5,6.8);supply(25.5,-7.6);
    cache(-36,-25,'Grid schematic');cache(36,25,'Backup coil');cache(12,-27,'Shift badge');
    vents.push([-32.5,-30],[25,-19],[0,-26],[-24,24],[2,28],[26,34]);
  }
  // Greedy strips keep geometry and collision counts independent of tile count.
  function runs(probe,add){
    for(let a=-50;a<50;a++){
      let begin;
      for(let b=-50;b<=50;b++){
        if(probe(a,b)){begin??=b;continue}
        if(begin!==undefined){add(a,begin,b);begin=undefined}
      }
    }
  }
  const at=(x,z)=>cells.has(key(x,z));
  const last=new Map();
  runs((z,x)=>at(x,z),(z,x0,x1)=>{
    const k=x0+','+x1,b=last.get(k);
    if(b&&b.z1===z)Object.assign(b,rect(x0,x1,b.z0,z+1));
    else{const tile=rect(x0,x1,z,z+1);tiles.push(tile);last.set(k,tile)}
  });
  function block(kind,b,h,bottom=0){
    const o={...b,kind,bottom,h,outer:true};
    layout.blocks.push(o);return o;
  }
  for(const r of ramps){
    floor(r.x0,r.x1,r.z0,r.z1);
    for(const x of [r.x0-.14,r.x1+.14])block('subRail',rect(x-.14,x+.14,r.z0,r.z1),1.2);
    const z=(r.dir>0?r.z0:r.z1)-r.dir*.14;
    block('subRail',rect(r.x0-.28,r.x1+.28,z-.14,z+.14),1.2);
  }
  for(const side of [-1,1]){
    runs((z,x)=>at(x,z)&&!at(x,z+side),(z,x0,x1)=>{
      const f=z+(side>0?1:0)+side*.19;
      walls.push(block('subWall',rect(x0-.01,x1+.01,f-.19,f+.19),depth,-depth));
    });
    runs((x,z)=>at(x,z)&&!at(x+side,z),(x,z0,z1)=>{
      const f=x+(side>0?1:0)+side*.19;
      walls.push(block('subWall',rect(f-.19,f+.19,z0-.01,z1+.01),depth,-depth));
    });
  }
  return {ramps,tiles,rooms,walls,vents,props,finds};
}
