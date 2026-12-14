// Old Town • negative Z points to the chapel. Dimensions in metres.
// Collision solids are also the source of the visible walls and railings.
const blocks=[],houses=[];
function extent(kind,x0,x1,z0,z1,h,bottom=0,skin=0){
  blocks.push({kind,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,h,bottom,skin,x0,x1,z0,z1});
}
function box(kind,x,z,w,d,h,bottom=0,skin=0){
  extent(kind,x-w/2,x+w/2,z-d/2,z+d/2,h,bottom,skin);
}
// A back stair in each house rises away from the street-facing south or north entry.
for(const side of [1,-1]){
  const skin=side===1?0:1;
  function bounds(x0,x1,z0,z1){
    return side===1?{x0,x1,z0,z1}:{x0:-x1,x1:-x0,z0:-z1,z1:-z0};
  }
  function build(kind,x0,x1,z0,z1,h=3.8,bottom=0){
    const b=bounds(x0,x1,z0,z1);
    extent(kind,b.x0,b.x1,b.z0,b.z1,h,bottom,skin);
  }
  houses.push({name:side===1?'West Pharmacy':'Harbor Bell',
    doors:[[-7.99,-5.9],[-7.99,3.35],[-21.81,5.175],[-14.725,-10.81],[-14.725,7.81]].map(([x,z])=>({x:x*side,z:z*side})),...bounds(-22,-7.8,-11,8),stair:{...bounds(-20.9,-18.1,-4,2.6),dir:-side}});
  function wall(a,b,low,high,doors,windows,vertical=false){
    const segment=(kind,start,end,h,base=0)=>vertical?
      build(kind,low,high,start,end,h,base):build(kind,start,end,low,high,h,base);
    let mark=a;
    for(const [x,y] of doors){
      segment('wall',mark,x,3.8);segment('lintel',x,y,.6,3.2);mark=y;
    }
    segment('wall',mark,b,3.8);
    mark=a;
    for(const [x,y] of windows){
      segment('wall',mark,x,3.8,3.8);
      segment('sill',x,y,.83,3.8);
      segment('lintel',x,y,.56,7.04);mark=y;
    }
    segment('wall',mark,b,3.8,3.8);
  }
  wall(-11,8,-8.18,-7.8,[[-7.6,-4.2],[1.5,5.2]],[[-9.3,-5.3],[-3.75,.45],[2,6.5]],true);
  wall(-11,8,-22,-21.62,[[3.75,6.6]],[[-9.3,-5.6],[4,6.75]],true);
  for(const z of [-11,7.62]){
    wall(-21.62,-8.18,z,z+.38,[[-16.4,-13.05]],[[-20.6,-16.4],[-15.3,-12.75],[-11.85,-9.25]]);
  }
  for(const [x0,x1] of [[-21.62,-20.9],[-18.1,-17.9]]){
    build('stairwall',x0,x1,-4,2.6,3.8);
    build('stairrail',x0,x1,-4,2.6,1.05,3.8);
  }
  build('stairwall',-20.9,-18.1,-4.18,-4,3.8);
  build('stairrail',-20.9,-18.1,2.6,2.77,1.05,3.8);
  // Low shop counters leave the central aisle and both stair landings clear.
  build('counter',-13.8,-10.8,-2.25,-1,1.1);
  build('shelf',-21.54,-20.91,-9.45,-6.2,2.39);
  build('desk',-14.3,-11.7,-.1,1.05,.88,3.8);
}
// Three open doors to the north chapel. The altar and nave stay accessible.
for(const s of [-1,1]){
  box('chapel',s*4.15,-16.8,4.7,.5,6.1);
  for(const z of [-24.18,-18.72])box('chapel',s*6.25,z,.5,3.36,6.1);
  box('chapel',s*6.25,-21.45,.5,2.1,2.9,3.2);
  for(const z of [-19,-21.1,-23.4])box('pew',s*3.34,z,2.58,.58,.93);
}
box('chapel',0,-16.8,3.6,.5,2.38,3.72);
box('chapel',0,-26.1,13,.5,6.1);
box('altar',0,-24.8,2.3,1,1.28);
// Sunlit square, fishing sheds and abandoned roadside vehicles.
for(const [x,z,skin] of [[4.6,-4.1,0],[-13.6,18.7,1],[18.6,-18.2,0],[-25.9,-12,1]]){
  box('van',x,z,skin?5.1:2.18,skin?2.18:5.1,2.17,0,skin)
}
for(const [x,z,skin] of [[-16.4,-19.85,0],[14,19.2,1],[-4.45,23,0],[24.8,13.2,1]]){
  box('stall',x,z,skin?2.25:5.4,skin?5.4:2.25,2.84,0,skin);
}
for(const [x,z] of [[-5,-3.3],[4.28,6.4],[18.6,23.2],[-14.1,-14.8],[-7.4,15.8],[11.3,-19.6],[-25,15.5],[25,-6.5]]){
  box('catch',x,z,1.55,1.45,1.22);
}
// The chapel can be held from all three doors. Each store has two
// unboarded entrances as well as three barricaded ones. Players can vault.
box('barricade',0,-16.8,3.6,.55,1.18);
for(const side of [-1,1]){
  box('barricade',side*6.25,-21.45,.55,2.1,1.18);
  box('barricade',side*7.99,side*5.9,.52,3.4,1.18);
  box('barricade',side*21.81,-side*5.175,.52,2.85,1.18);
  box('barricade',side*14.725,side*10.81,3.35,.52,1.18);
}
const stations=[
  {x:-5.6,z:7.5,id:'ripper',cost:350},{x:12,z:-5,id:'breaker',cost:500},
  {x:0,z:-21.5,id:'volt',cost:1200},{x:-12,z:-7,id:'ammo',cost:80},
  {x:10.5,z:8,id:'ammo',cost:80},{x:0,z:24,id:'ammo',cost:80},
  {x:-15.5,z:4.9,floor:3.8,id:'ranger',cost:800},{x:15.5,z:-4.9,floor:3.8,id:'tempest',cost:1550},
  {x:-11,z:-6.4,floor:3.8,id:'ammo',cost:80},{x:11,z:6.4,floor:3.8,id:'ammo',cost:80},
  {x:6.1,z:13.8,id:'forge',cost:450},{x:-11,z:-16,id:'forge',cost:450}
];
// The archways in town.js are generated from these exact lane centres.
const pads=[[-10,-29],[10,-29],[-29,6],[29,-6],[0,29],[-29,-18],[-29,21],[29,18],[29,-22],[-19,29],[17,29]];
export const town={blocks,stations,pads,houses};
