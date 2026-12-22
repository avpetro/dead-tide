// The nave is the hub. Each transept opens onto an ember court;
// two offset, boarded side aisles become cut-throughs after the first peal.
export const abbeySetup={
  wings:[
    [0,0,'Vestry',8,5,0,1],
    [1,2,'Herb room',7,6,1,0],
    [2,3,'Bindery',9,7,0,-1],
    [3,0,'Bread room',8,5,0,1]
  ],
  clues:[[0,0,'Prayer card'],[1,0,'Glass vial'],[2,0,'Burned psalter']]
};
export function abbey({a,house,hall,prop,add,strip,boards,mission,service}){
  a.starts=[[0,23],[-2.1,24],[2.1,24],[-1,26],[1,26]];
  a.openings=[];
  a.pads=[
    ...[-37,-15,0,24,43].map(x=>[x,-51]),
    ...[-39,-20,4,28,43].map(z=>[51,z]),
    ...[-38,-18,9,36].map(x=>[x,51]),
    ...[-35,-12,2,18,37].map(z=>[-51,z])
  ];
  a.breaches=[[-45,-26],[-39,-7],[-17,-19],[1,-32],[17,-34],[43,-18],[40,6],[16,16],
    [43,44],[3,43],[-31,38],[-44,17],[-15,5],[19,-5],[-10,-46],[14,31]];
  strip('nave',0,0,24,40);
  strip('procession',0,0,10,100);
  strip('procession',0,0,100,8);
  strip('ash',-30,-8,17,16);
  strip('ash',28,8,18,16);

  const sacristy=house('Sacristy',-43,-22,-42,-18,-1,1,-5,1,4,0,3.5);
  sacristy.partition(true,10,.34,23.66,[4,12,20]);
  sacristy.partition(false,10,.34,15,[4,12],3.8);
  sacristy.fit('wardrobe',1,10,'+u');sacristy.fit('piano',13,1,'+v');
  sacristy.fit('table',1,17,'+u',3.8);sacristy.fit('desk',6.66,1.1,'+v',3.8);
  sacristy.ammo(13,20);

  const hospice=house('Infirmary',-37,-19,9,33,-1,1,-5.2,-1,5,0,3);
  hospice.partition(false,12,.34,12,[4,10]);
  hospice.partition(true,7,.34,23.66,[4,19],3.8);
  hospice.fit('desk',1,9,'+u');hospice.fit('bed',10,1.8,'+v');
  for(const v of [7,11,15])hospice.fit('bed',5.4,v,'-u',3.8);
  hospice.ammo(10,19,3.8);

  const books=house('Scriptorium',22,39,-29,-8,1,1,-4.7,1,5,0,3.2);
  books.partition(true,7,.34,20.66,[5,16]);
  books.partition(false,11,.34,12,[4,10],3.8);
  books.fit('desk',6.15,9,'-u');books.fit('cases',13.68,20,'-v');
  books.fit('table',1,6.75,'+u',3.8);books.fit('desk',8,20,'-v',3.8);
  books.ammo(3,14);books.clue(6,16,'Bell register');

  const kitchen=house('Refectory',21,44,19,40,1,-1,-5.4,-1,4,0,3.5);
  kitchen.partition(false,11,.34,16.9,[5,14]);
  kitchen.partition(true,10,.34,20.66,[4,10,17],3.8);
  kitchen.fit('kitchen',13,1,'+v');kitchen.fit('bar',9.5,10.25,'-v');
  kitchen.fit('table',9.17,13.7,'-u',3.8);kitchen.fit('cases',14,20,'-v',3.8);
  kitchen.ammo(14,16);

  hall('Bell Nave',0,0,24,40,9,6);
  for(const b of [...a.hall.pieces]){
    if(b.w>1||b.x*b.z<0)continue;
    const z=Math.sign(b.z)*11;
    const lo=b.z0,hi=b.z1;
    b.z1=z-1.8;b.d=b.z1-lo;b.z=lo+b.d/2;
    a.hall.pieces.push(add('pavilion',b.x,(z+1.8+hi)/2,b.w,hi-z-1.8,6));
    a.hall.doors.push({x:b.x,z,dx:Math.sign(b.x),dz:0,width:3.6});
    boards(b.x,z,3.6,true,0);
  }
  for(const s of [-1,1]){
    for(const z of [-14,-6,6,14])prop('pier',s*8,z,1.6,1.6,8);
    for(const z of [-10,8,12])prop('pew',s*4,z,3.95,.92,1.08);
    for(let i=0;i<4;i++)prop('arcade',s*34,s*(14-i*6),1.25,1.25,6.2,i);
    prop('effigy',s*8,-26,2.15,2.15,5.4);
    prop('effigy',s*14,26,2.15,2.15,5.4);
  }
  prop('yew',-40,-1,2.7,2.7,9.48);
  prop('effigy',37,-1,2.15,2.15,5.4);
  prop('effigy',37,5,2.15,2.15,5.4);
  for(const [x,z] of [[41,13],[-12,-32],[-11,-39],[8,-44],[11,-36],
    [35,-43],[41,-41],[-40,41],[-33,44],[14,43],[-15,41]])prop('cypress',x,z,1.32,1.32,7);
  for(const [x,z,w,d] of [[-23,-13,6,1],[-25,4,8,1],[23,14,7,1],[26,-4,7,1],
    [6,31,1,7],[-6,38,1,8],[-23,41,8,1],[36,-35,6,1],[14,-40,7,1]])prop('ruin',x,z,w,d,1.52);
  for(const [x,z] of [[-15,14],[8,38],[19,-31],[-11,-26],[41,0],[-41,-15]])prop('crate',x,z,2,1.5,1.25);
  prop('rope',-2.9,0,.34,.34,7.5);
  const flames=[{x:-30.4,y:1.24,z:-9},{x:28.4,y:1.24,z:8}];
  for(const f of flames)prop('censer',f.x,f.z,1.64,1.64,f.y);

  service('Watch horn','siren',7,17,0,35,[[-14,19],[16,-15],[4,-29]],
    [[5,22],[-4,-16],[14,4],[-37,0],[-18,-31]],
    [[7,26],[-17,-5],[17,12],[17,-25],[-4,-36]]);
  mission([['Ash Garden',-29,-9],["Martyrs' Court",27,8],['Bell rope',-2,0]],['Pilgrim Steps',0,-42]);
  a.mission.flames=flames;
}
