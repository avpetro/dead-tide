// The street export is in metres. Keep local coordinates here so moving
// the district also moves the objective, props, geometry and nav anchors.
export const origin={x:235,z:420};
const point=(x,z)=>({x:x+origin.x,z:z+origin.z});
export const market={...point(-13,4),name:'Lantern Row',short:'Row',radius:115};
export const inMarket=(x,z)=>x>origin.x-64&&x<origin.x+110&&z>origin.z-89&&z<origin.z+96;
export const relays=[
  {...point(12,-36),name:'Tram power',sign:'POWER',code:'01',color:'#ff9a39',angle:-.6},
  {...point(-31,-19),name:'Clinic',sign:'CLINIC',code:'02',color:'#ff5545',angle:.68},
  {...point(58,36),name:'Linden Square',sign:'RESCUE',code:'03',color:'#2de5c0',angle:-1.26}
];
export function routeMarker(g,p){
  const {mask}=g.signal;
  if(mask===7)return null;
  if(mask===3)return {...relays[2],name:g.signal.started?'Hold the square':'Rescue beacon',signal:true};
  const first=relays[0],second=relays[1];
  const index=mask===1||(!mask&&Math.hypot(p.x-second.x,p.z-second.z)+22<Math.hypot(p.x-first.x,p.z-first.z))?1:0;
  return {...relays[index],signal:true};
}
// Fixed entry streets. Outside settlements the director uses bearings
// around the current squad instead of the distant herd coordinates.
export const streets=[[10,-33],[24,-53],[-34,-22],[-44,-34],[18,20],[41,28],[62,22],[81,51],[57,64],[58,76],[67,61],[-13,3],[-28,-9],[1,-19]].map(([x,z])=>point(x,z));
export const furnishing=[];
function add(key,x,z,h,angle=0,w=0,d=0,y=0){
  furnishing.push({key,x,z,h,angle,w,d,y});
}
export function furnish(type,x,z,i){
  if(type==='city'){
    // Alternating triage wards, libraries, homes, and loading bays.
    // The centre aisle, entrances, and supply caches stay clear.
    switch(i%4){
      case 0:
        add('nursesstation',x-7,z+6,1.35,0,2,.87);
        for(let n=-1;n<=1;n++)add('Bed',x+10,z+n*6,1.35,Math.PI/2,2.2,2.2);
        add('Refrigerator',x-12,z-12,2,0,1.1,.9);break;
      case 1:
        for(let n=-2;n<=2;n++)add('BookshelfC',x+5*n,z-11,2.25,0,2.6,2.6);
        add('InfoDesk',x+6,z+5,1.2,0,2.45,3.5);
        for(let n=-1;n<=1;n++)add('ReadingDesk',x-10,z+5*n,1.25,Math.PI/2,1.9,.9);
        break;
      case 2:
        add('KitchenCabinet',x+9,z-8,1.37,0,3,3.9);
        add('Sofa',x-7,z+4,1.23,.3,3.1,3.1);
        add('CoffeeTable',x-7,z+7,.48,0,1.95,1);
        add('ChairD',x+4,z+9,1);add('NightStand',x+12,z-10,.75);
        break;
      case 3: loading(x,z);break;
    }
  }else if(type==='hangar'||type==='barn')loading(x,z);
  else if(type==='house'||type==='rowhouse'){
    add('Bed',x-4,z-3,1.35,0,2.2,2.2);add('Sofa',x+4,z+2,1.05,1.57,2.6,2.6);
    add('Refrigerator',x+5,z-5,1.84,0,1,.8);add('NightStand',x-2,z-4,.64);
  }else if(type==='shelter'){
    add('DeskC',x+7,z-6,1.4,0,.84,1.52);add('ChairD',x+5,z-6,1);
    add('nursesstation',x-6,z+4,1.35,0,2,.87);add('Bed',x-9,z-8,1.37,0,2,2);
  }
}
function loading(x,z){
  for(const dx of [-7,0,7])add('ShelfD',x+dx,z-9,3.4,0,5.1,1.15);
  add('ClutteringA',x+7,z+4,1.5,0,3,2.8);
  add('ClutteringC',x+7,z-3,1.42,0,1.45,1.6);
  add('ClutteringD',x-6,z+1,2.1,0,1.4,2.1);
  add('PalletJackB',x-6,z+4,1.25,.08,1.45,.68);
}
for(const [i,p] of relays.entries()){
  const a=p.angle,dx=Math.cos(a),dz=-Math.sin(a);
  if(i===1)add('nursesstation',p.x,p.z,1.28,a,1.65,1.5,.06);
  add(i===0?'PalletJackB':i===1?'Bicycle':'ClutteringD',p.x+dx*2.3,p.z+dz*2.3,1.24,a,1.6,1,.06);
  add('TrashCanC',p.x-dx*1.9,p.z-dz*1.9,1,a,1,.7,.06);
}
