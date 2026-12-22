// The rail spur leads through the receiver to the north turnout. Between
// the three tracking dishes, a single unobstructed triangle is the trap.
export const mesaSetup={
  wings:[
    [0,0,'Clock room',7.4,4.5,0,1],[0,4,'Tape vault',8.4,4,0,-1],
    [1,0,'Breaker room',8.2,4.6,0,-1],
    [2,0,'Night office',8.2,4.5,0,1],
    [3,0,'Clean room',6.7,4,0,1]
  ],
  clues:[[0,0,'Atomic clock slip'],[1,0,'Relay fuse'],[2,0,'Watch roster']]
};

export function mesa({a,house,hall,prop,boards,service,strip,mission}){
  a.starts=[[5,29],[2.7,30],[7.3,30],[3.8,32],[6.2,32]];
  a.openings=[];
  a.pads=[
    ...[-42,-21,0,23,40].map(x=>[x,-51]),...[-42,-24,4,19,38].map(z=>[51,z]),
    ...[-39,-19,2,18,39].map(x=>[x,51]),...[-39,-20,1,15,35].map(z=>[-51,z])
  ];
  a.breaches=[[-35,-42],[-34,-20],[-46,15],[-34,42],[-4,42],[30,46],[45,19],[45,-15],
    [32,-44],[-2,-43],[-17,-15],[1,-17],[31,6],[-15,13],[13,44]];
  // The western campus steps in and out. Long alleys run behind the
  // inhabited blocks while the east is exposed desert and switchyard.
  const F=3.8;
  {
    const r=house('Radio Lab',-29,-9,-42,-24,-1,1,-5.2,1,4,0,3.4);
    r.partition(true,9.4,.34,17.66,[3.5,13]);
    r.partition(false,8,.34,14.5,[4,11],F);
    r.fit('radio',1.1,9,'+u');r.fit('cases',10.2,8,'+u');
    r.fit('chart',13,16.9,'-v',F);r.fit('radio',13,1,'+v',F);
    r.ammo(5.7,9);r.clue(5,5,'Signal printout');
  }
  {
    const r=house('Switchgear',-44,-24,-14,9,-1,-1,-5.5,-1,5,0,3.1);
    r.partition(false,11,.34,14.3,[5,11]);
    r.partition(true,8,.34,22.66,[5,17],F);
    r.place('bank',5,7.6,4.32,1.5,0,2.32);r.place('bank',5,14.6,4.32,1.5,0,2.32);
    r.fit('desk',1.1,7,'+u',F);r.fit('rack',8.79,11,'+u',F);
    r.ammo(5,8,F);
  }
  {
    const r=house('Habitation',-32,-14,19,40,-1,1,-5.1,1,5,0,3);
    r.partition(false,13,.34,12.7,[4,9]);
    r.partition(false,10,.34,12.7,[[6,3.5]],F);
    r.fit('kitchen',.93,9.3,'+u');r.fit('sofa',4.2,20,'-v');
    r.fit('bed',7,1.8,'+v',F);r.fit('bed',10.4,1.8,'+v',F);
    r.fit('wardrobe',1,13,'+u',F);r.fit('desk',8,19.9,'-v',F);
    r.ammo(10,6);
  }
  {
    const r=house('Calibration',21,41,24,41,1,-1,-5.2,-1,4,0,3);
    r.partition(true,10,.34,16.66,[4,12]);
    r.partition(false,8.5,.34,14.5,[5,11],F);
    r.place('sample',5,8.5,4.32,1.55,0,1.9);
    r.fit('rack',10.83,8,'+u');r.fit('radio',13,16,'-v',F);
    r.ammo(9,5,F);
  }
  hall('Receiver No. 1',10,-27,14,14,4.7,4.25);
  strip('apron',10,2,35,30);
  strip('apron',10,-27,19,19);
  strip('rail',10,-42.5,4,17);
  strip('apron',8,30,15,26);
  strip('apron',-10,-9,9,9);
  strip('apron',39,-7,10,10);

  mission([['Pylon A',-3,12],['Pylon B',22,11],['Pylon C',13.5,-9]],['North turnout',10,-42]);
  a.mission.tips=[];
  for(const [i,[dx,dz]] of [[1,0],[-1,0],[0,1]].entries()){
    const n=a.mission.nodes[i],x=n.x-dx*1.35,z=n.z-dz*1.35;
    prop('emitter',x,z,1.1,1.1,4.65,i);
    a.mission.tips.push({x:x+dx*.63,y:1.26,z:z+dz*.63});
  }
  prop('mount',39,-7,5.8,5.8,5.4,2);
  prop('mount',-10,-9,5.8,5.8,5.4,3);
  for(const x of [6,14])for(const z of [-31,-23])prop('receiver',x,z,1.5,2.66,2.35);
  // Short shoulders guide traffic onto the three traversable conductors.
  // The island at the centre can be vaulted or circled from either side.
  prop('crate',9,2,3.2,1.84,1.17);
  for(const [x,z,w,d] of [[-1,17,6,1],[17,17,7,1],[-4,1,1,6],[24,-1,1,6],
    [0,-30,1,7],[-37,26,1,7],[35,17,7,1],[4,39,6,1]])
    prop('berm',x,z,w,d,1.18);
  // Opening the service gate gives the east chase lane a straight run
  // to the turnout. The four entrances to the receiver always stay open.
  prop('baffle',20,-23,6,.62,2.18);
  prop('baffle',33,-23,12,.62,2.18);
  boards(25,-23,4,false,0);
  for(const [x,z] of [[31,-14],[37,7],[-41,-30],[-14,0],[-4,34],[34,-32],[27,-32]])
    prop('transformer',x,z,3.5,2.5,2.52);
  for(const [x,z] of [[-34,-32],[-28,14],[31,21],[27,-6],[-4,-21],[41,-31],[-2,24]])
    prop('crate',x,z,2.22,1.58,1.31);
  for(const [x,z,w,d,h] of [[-38,36,5,6,3],[-42,22,4,7,2.3],[-10,42,4,3,1.5],[44,-37,4,3,2.5],
    [34,-40,8,3,2.9],[18,-44,4,4,1.4],[42,11,4,4,2.3],[-40,-41,4,6,3.4]])
    prop('outcrop',x,z,w,d,h);
  service('Array klaxon','siren',12,17,10,5.75,[[-6,30],[-19,-6],[29,14]],
    [[-8,6],[31,-2],[-34,17],[3,-37],[16,23]],
    [[-1,28],[-19,14],[20,-29],[-5,-15],[41,-19]]);
}
