// Blue Hour. The four tank quadrants leave an eight-metre raceway and
// two narrower inspection galleries. Dimensions also drive the glazing.
export const aquariumSetup={
  wings:[
    [0,0,'Intake lab',7.2,4.8,0,1],[1,4,'Bakery',8.6,4.6,0,-1],
    [2,3,'Dry room',7.2,5.6,0,0],[3,0,'Hatchery',6.8,4.5,0,-1]
  ],
  clues:[[0,0,'Intake sample'],[1,0,'Last receipt'],[2,0,'Dive slate']]
};
export function aquarium({a,house,prop,add,bridge,strip,boards,service,mission}){
  a.starts=[[0,31],[-2.3,31],[2.3,31],[-1.1,33.6],[1.1,33.6]];
  a.openings=[];
  a.pads=[
    ...[-41,-15,0,16,42].map(x=>[x,-51]),
    ...[-42,-23,-6,9,42].map(z=>[51,z]),
    ...[-38,-17,3,23,42].map(x=>[x,51]),
    ...[-42,-25,-3,18,37].map(z=>[-51,z])
  ];
  a.breaches=[[-45,-2],[-43,-41],[-15,-12],[-13,-35],[6,-27],[45,-25],[32,5],[15,-6],
    [18,31],[45,42],[8,45],[-19,37],[-14,20],[-22,0]];
  strip('tile',0,0,8,102);strip('tile',0,0,102,3.6);
  for(const s of [-1,1])strip('tile',16*s,0,7,43);
  strip('tile',0,-28,36,15);strip('tile',0,28,38,15);
  const rescue=house('Seal Rescue',-42,-23,-35,-9,-1,1,-5.5,1,4,0,3.3,['south',6]);
  rescue.partition(true,8.6,.34,25.66,[4,13,21.6]);
  rescue.partition(false,9,.34,13.2,[4,10.6],3.8);
  rescue.fit('cases',1,10,'+u');rescue.fit('hose',1,17,'+u');
  rescue.fit('desk',10,1,'+v',3.8);rescue.fit('chart',1.1,17,'+u',3.8);
  rescue.ammo(5,17,3.8);
  const cafe=house('The Shell Café',-41,-21,6,27,-1,1,-5.5,-1,4,0,3.4,['north',8]);
  cafe.partition(false,10,.34,14.2,[4,11]);
  cafe.partition(true,11,.34,20.66,[4.2,15],3.8);
  cafe.fit('bar',11.6,.93,'+v');cafe.fit('kitchen',11,19.98,'-v');
  cafe.fit('sofa',1,6.65,'+u',3.8);cafe.fit('piano',1,14.4,'+u',3.8);cafe.ammo(5,15);
  bridge('West overlook',0,1);
  const dive=house('Dive Center',19,41,-39,-17,1,-1,-5.2,1,4,0,3.3);
  dive.partition(true,11,.34,21.66,[4,11,18]);
  dive.partition(false,12,.34,16.5,[5,12],3.8);
  dive.fit('rack',1,10,'+u');dive.fit('hose',13.8,1,'+v');
  dive.fit('radio',6.9,1,'+v',3.8);dive.fit('chart',1.04,7.1,'+u',3.8);dive.ammo(6,16,3.8);
  const lab=house('Reef Nursery',26,44,13,37,1,1,-5.5,-1,4,0,3.3);
  lab.partition(false,12,.34,12.2,[3.6,9]);lab.partition(true,7.6,.34,23.66,[4,12,19],3.8);
  lab.fit('cases',1,8,'+u');lab.fit('desk',1,15.5,'+u');
  lab.fit('table',1,8,'+u',3.8);lab.fit('cases',1,15,'+u',3.8);lab.clue(4,19,'Tag receiver');

  const tank=a.hall={name:'Pelagic Tunnel',x:0,z:0,x0:-12,x1:12,z0:-16,z1:16,w:24,d:32,doors:[],pieces:[]};
  a.goal=[0,0];
  for(const s of [-1,1]){
    for(const t of [-1,1])tank.pieces.push(add('pavilion',8*s,8.9*t,8,14.2,11));
    tank.doors.push({x:0,z:s*16,dx:0,dz:s,width:8},{x:s*12,z:0,dx:s,dz:0,width:3.6});
    prop('pump',4.4,17.55*s,1.12,1.52,1.54);
    prop('buoy',6.1*s,-40,1.45,1.45,7.1);
  }
  boards(-11.65,0,3.6,true,0);
  for(const [x,z] of [[-9,25],[11,-29],[32,-4],[-33,38],[18,9]])prop('jellies',x,z,3.2,3.2,5.1);
  for(const [x,z,w,d] of [[-11,-24,8,2.2],[12,23,7,2.2],[-18,-7,2,6],
    [23,6,2,7],[39,3,2,10],[-38,0,5,2],[-9,40,8,2],[16,38,2,7],
    [-27,-43,10,2],[30,43,9,2]])prop('dune',x,z,w,d,1.08);
  for(const [x,z] of [[-8,-31],[36,-12],[11,-39],[-17,13],[22,27],[-41,35]])prop('crate',x,z,2.4,1.64,1.26);
  service('Feeding bell','siren',-5.5,19,0,0,[[-16,26],[13,-34],[41,-8]],
    [[6,23],[-7,-19],[15,3],[-19,-20],[34,10]],
    [[-5,31],[15,-12],[-31,-38],[22,38],[-36,32]]);
  mission([['North pump',3.2,-17.55],['South pump',3.2,17.55],['Tunnel lure',0,0]],['Sea Gate',0,-41]);
  a.mission.tunnel={x:0,half:3.95};
}
