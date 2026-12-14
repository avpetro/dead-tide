// Blackwater generating station. The turbine bases form three cross aisles,
// with narrow maintenance bays and two circulation lanes around the rim.
const blocks=[];
function block(kind,x,z,w,d,h,skin=0){
  blocks.push({kind,x,z,w,d,h,skin,x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});
}
for(const [row,z] of [[0,0],[1,-17],[2,17]]){
  for(const side of [-1,1])block('turbine',side*8.7,z,7.3,7.3,5.45,row*2+(side<0?1:2));
}
for(const side of [-1,1]){
  for(const z of [-23,-9,9,23])block('buttress',19*side,z,2.1,2.1,15);
  for(const z of [-15.8,0,15.8])block('condenser',23.1*side,z,3.6,6,3.4,z<0?1:0);
}
for(const [x,z,rot] of [[-16,-16,1],[17,15,1],[-15.42,7.5,0],[14.3,-8,0],[-8.5,-25.5,0],[7.5,25,0],[-24,-6.6,0],[24,7,0],[1,-12,0]]){
  block('switchgear',x,z,rot?1.5:4.5,rot?4.5:1.5,2.45,rot);
}
for(const [x,z,rot] of [[-16,16,1],[15,-17,1],[1,21,0],[-4.3,-9.2,0],[-15.7,-1,1],[15.5,2,1],[23,-24,0],[-24,24,0],[-22,6.4,0],[23,-7.3,0]]){
  block('pump',x,z,rot?1.55:3,rot?3:1.55,1.32,rot);
}
const stations=[
  {x:15,z:-3.4,id:'ranger',cost:800},{x:-15.8,z:-6,id:'tempest',cost:1550},
  {x:-6.1,z:6.1,id:'ripper',cost:350},{x:9,z:-5.5,id:'breaker',cost:500},
  {x:-2,z:-25.5,id:'volt',cost:1200},{x:1,z:24,id:'ammo',cost:80},
  {x:18.7,z:-3.5,id:'ammo',cost:80},{x:-18.5,z:3.5,id:'ammo',cost:80},
  {x:5.4,z:10,id:'forge',cost:450},{x:-8.7,z:-12,id:'forge',cost:450}
];
const pads=[
  [0,-27],[0,28],[27,-10],[-27,10],[27,8],[-27,-10],[-14,-27],[14,27],
  [-27,-25],[27,26],[12,-27],[-13,27],[27,0],[-27,0]
];
export const basin={blocks,stations,pads};
