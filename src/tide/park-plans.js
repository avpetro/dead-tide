// Footprints, entrances and sightlines are shared with the simulation. North
// is -Z. Keep both chair lanes clear for their entire 64 metre crossing.
function rim(a,n,e,s,w){
  a.pads=[...n.map(x=>[x,-51]),...e.map(z=>[51,z]),...s.map(x=>[x,51]),...w.map(z=>[-51,z])];
  a.openings=[];
}
export function evergreen({a,house,hall,prop,strip,boards,mission,service}){
  a.starts=[[0,24],[-2.4,25],[2.4,25],[-1.2,27],[1.2,27]];
  rim(a,[-43,-20,-5,13,38],[-41,-12,8,32],[-41,-17,6,26,43],[-36,-14,2,23,41]);
  a.breaches=[[-42,14],[-42,-14],[-6,-19],[7,-43],[42,-30],[16,-8],[34,11],[43,38],[-19,44],[-44,40],[9,5],[-29,-44]];
  strip('piste',0,0,13,102);
  strip('planks',-23,-1,31,15);
  strip('piste',0,-23,88,5);strip('piste',0,28,86,6);
  strip('ice',29,1,21,12);
  const lodge=house('Summit Lodge',-38,-14,-39,-15,-1,1,-5.7,1,4,0,3.5);
  lodge.partition(true,9,.34,23.66,[4,16,21]);
  lodge.partition(false,11.5,.34,18,[5,14],3.8);
  lodge.fit('bar',4,.96,'+v');lodge.fit('piano',1,12,'+u');
  lodge.fit('sofa',6.5,22.99,'-v',3.8);lodge.fit('bed',14,1.7,'+v',3.8);
  lodge.ammo(12,9);lodge.clue(5,7,'Room 9 key');
  const rescue=house('Ski Patrol',14,32,-36,-17,1,-1,-5,-1,4,0,3);
  rescue.partition(false,10,.34,12,[4,9]);rescue.partition(true,7,.34,18.66,[4,14],3.8);
  rescue.fit('desk',1,9,'+u',3.8);rescue.fit('cases',10,18,'-v');rescue.ammo(4,15,3.8);
  const rental=house('Ski Hire',-34,-16,13,34,-1,-1,-5.2,1,4,0,3);
  rental.partition(true,8,.34,20.66,[4,15]);rental.partition(false,8,.34,12,[5],3.8);
  rental.fit('rack',1,10,'+u');rental.fit('luggage',11,20,'-v',3.8);rental.ammo(4,7);
  const cafe=house('Base Camp Café',20,41,19,37,1,1,-5.3,-1,4,0,3);
  cafe.partition(false,9,.34,15,[4,12]);cafe.partition(true,8,.34,17.66,[4,14],3.8);
  cafe.fit('kitchen',11,1,'+v');cafe.fit('sofa',1,9,'+u',3.8);cafe.fit('bar',3.75,17,'-v');
  hall('Warming Hut',-23,-1,13,10,4.6,3.4);
  for(const z of [-32,32])for(const x of [-3,3])prop('lift',x,z,.65,.85,4.9);
  for(const [x,z] of [[-7,-5],[9,-23],[10,18],[-11,37],[41,-12],[-39,5]])prop('cannon',x,z,1.8,1.8,2.8);
  for(const [x,z] of [[-7,12],[10,-2],[-23,8],[32,-12],[-42,-26],[-9,-42],[11,36],[43,15],[36,43],[-33,39],[-35,-9],[45,-42],[-42,31],[15,13]])prop('fir',x,z,1.1,1.1,7.8);
  for(const [x,z,w,d] of [[-12,-11,5,1],[11,-11,5,1],[14,7,1,6],[-28,8,5,1],[28,-10,6,1],[-10,15,5,1],[10,39,7,1],[-40,21,1,5],[41,0,1,9]])prop('bank',x,z,w,d,1.2);
  for(const [x,z] of [[-8,-28],[9,12],[-38,26],[35,-23],[17,40]])prop('crate',x,z,2.4,1.8,1.35);
  boards(-7,-11,5);boards(4.5,39,4);
  service('Avalanche siren','siren',-8,2,-23,-10,[[-10,26],[9,-30],[35,15]],
    [[-13,8],[7,-9],[30,14],[5,31],[-8,-32]],[[7,21],[-36,-1],[17,15],[-21,-43],[38,-24]]);
  mission([['Patrol relay',10,-21],['Pool generator',26,10],['Hut radio',-23,-1]],['Summit landing',0,-37]);
}

export function eden({a,house,hall,bridge,prop,add,strip,mission,service}){
  a.starts=[[0,30],[-2.2,31],[2.2,31],[-1,33],[1,33]];
  rim(a,[-39,-17,2,19,42],[-42,-22,0,17,40],[-38,-20,-4,18,39],[-39,-16,1,19,42]);
  a.breaches=[[-9,-38],[8,-28],[18,-19],[-17,-17],[-39,2],[40,3],[10,13.1],[-17,14],[-44,42],[29,44],[-30,-43],[44,-34]];
  strip('limestone',0,0,9,102);strip('limestone',0,0,102,7);
  for(const z of [-23,23])strip('limestone',0,z,48,4);
  for(const x of [-18,18])strip('limestone',x,0,4,91);
  strip('mosaic',0,0,28,30);
  const herb=house('Herbarium',-43,-24,-35,-9,-1,1,-5,1,4,0,3.3,['south',8]);
  herb.partition(true,9,.34,25.66,[4,12,22]);herb.partition(false,11,.34,13,[4,9],3.8);
  herb.fit('cases',1,10,'+u');herb.fit('rack',1,17,'+u',3.8);herb.ammo(6,8,3.8);
  const nursery=house('Propagation Lab',-43,-24,10,30,-1,1,-5,-1,4,0,3,['north',8]);
  nursery.partition(false,10,.34,13,[4,10]);nursery.partition(true,6,.34,19.66,[5,16],3.8);
  nursery.fit('hose',1,6.5,'+u',3.8);nursery.fit('desk',11,1,'+v');nursery.ammo(4,16);
  bridge('Fern Walk',0,1);
  const butterfly=house('Butterfly House',24,42,-31,-12,1,1,-5,-1,4,0,3,['south',6]);
  butterfly.partition(true,7,.34,18.66,[5,14]);butterfly.partition(false,8,.34,12,[5],3.8);
  butterfly.fit('table',1.1,9,'+u');butterfly.fit('cases',10,1,'+v',3.8);butterfly.clue(4,5,'Pinned specimen');
  const shop=house('Garden Workshop',24,44,9,36,1,1,-5.3,1,4,0,3.5,['north',6]);
  shop.partition(false,14,.34,14,[5,11]);shop.partition(true,10,.34,26.66,[4,13,23],3.8);
  shop.fit('rack',1,10,'+u');shop.fit('desk',1,18,'+u',3.8);shop.ammo(5,10);
  bridge('Canopy Walk',2,3);
  hall('Palm Court',0,0,28,30,7,4.2);
  // Four panes separate the interior beds from the side promenades.
  // The alternate doors stay passable even with every pane intact.
  for(const b of a.hall.pieces.filter(b=>b.w<1)){
    const z=b.z+Math.sign(b.z)*2;
    b.d-=4;b.z=z;b.z0=z-b.d/2;b.z1=z+b.d/2;
    const pane=add('barricade',b.x,Math.sign(z)*5.5,.22,4,4.2);
    pane.glass=true;
  }
  for(const [x,z] of [[0,-5],[0,21],[-4,-33]])prop('fountain',x,z,4,4,1.55);
  for(const [x,z,w,d] of [[-8,-9,4,6],[8,-9,5,5],[-8,7,5,9],[8,7,4,9],[-28,1,3,7],[34,-1,4,8],[-13,32,5,8],[13,32,5,8],[-14,-29,4,6],[13,-36,4,8],[-34,38,9,4],[35,-38,7,4],[7,44,8,4],[-44,-3,3,8]])prop('palm',x,z,w,d,1.25);
  for(const [x,z,w,d] of [[-7,17,9,1],[7,17,9,1],[0,-24,1,5],[18,4,1,5],[-19,-6,1,5],[6,-18,5,1],[-12,-41,7,1],[-16,41,8,1],[39,40,9,1]])prop('hedge',x,z,w,d,1.65);
  for(const [x,z] of [[-12,4],[8,-21],[19,36],[-30,-4],[38,5],[-7,38]])prop('crate',x,z,2,1.5,1.2);
  service('Closing chime','siren',5,13,0,-11,[[-18,24],[17,-28],[-9,-20]],
    [[5,28],[-12,-5],[4,-13],[21,1],[-19,-24]],[[-5,25],[12,-4],[-35,5],[30,-5],[1,-38]]);
  mission([['Nursery pump',-17,18],['Misting valve',0,6],['Butterfly feeder',21,-18]],['North arch',0,-43]);
}
