// Authored in metres. Each floor plan has a single physical source for rendering,
// compass, collision, navigation, objectives and the director's actual entrances.
import {groundPlan,annex} from 'tide/places.js';
import {keepPlan} from 'tide/keep-plan.js';
import {placeHall} from 'tide/sites.js';
const F=3.8;
// [width seen from the room, depth from the wall, height]. The support
// face is explicit, so mirrored lots still have beds and seats facing in.
const fittings={
  bed:[2.22,2.63,.86],wardrobe:[2.22,.85,2.36],kitchen:[3.31,.94,1.07],
  desk:[2.38,1.2,1.02],sofa:[3.14,1.08,1.08],piano:[2.4,.88,1.47],
  cases:[3.39,1.09,1.44],bar:[4.15,1.08,1.24],luggage:[2.65,1.06,1.44],
  radio:[3.14,1.1,1.53],rack:[3.2,1.15,1.82],hose:[3.55,1.13,1.82],
  chart:[3.21,1.3,1.11],seat:[3.18,1.03,1.1],table:[2.4,1.2,1.02]
};
const rect=(x,z,w,d)=>({x,z,w,d,x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});
const point=([name,x,z,floor=0])=>({name,x,z,floor});
function hatches(n,s,w,e){
  return [[n,-36,1,'North'],[s,36,-1,'South'],[w,0,1,'West'],[e,0,-1,'East']]
    .map(([x,z,dir,name])=>({...rect(x,z,4,8),dir,name}));
}
function perimeter(north,east,south,west){
  return [...north.map(x=>[x,-51]),...east.map(z=>[51,z]),...south.map(x=>[x,51]),...west.map(z=>[-51,z])];
}
export const pierHatches=[];
export const pierGates=perimeter([21,-43,-23,3],[-45,-20,-11,10,45],[-36,-14,2,27,43],[-43,4,41]);

function draftingTable(id){
  const base=groundPlan(id),{layout:a,add,station,building}=base;
  a.props=[];a.strips=[];a.bridges=[];
  function strip(detail,x,z,w,d){a.strips.push({...rect(x,z,w,d),detail})}
  function prop(detail,x,z,w,d,h,skin=0){
    const climb=['van','container','crate','barrel','garage','shop','shack','shed','car','bus'].includes(detail)&&h<3;
    const b=add(climb?'bin':'set',x,z,w,d,h,detail);
    b.skin=skin;
    a.props.push(b);
    return b;
  }
  function boards(x,z,span,across=false,gate){
    const b=add('barricade',x,z,across?.44:span,across?span:.44,1.18);
    if(gate!==undefined)b.gate=gate;
  }
  function basin(x,z,w,d){
    strip('water',x,z,w,d);
    prop('basin',x,z,w,d,.85);
  }
  function mission(nodes,exit){a.mission={nodes:nodes.map(point),exit:point(exit)}}
  function service(name,cue,x,z,tx,tz,forges,ammo,arms){
    a.alarm={name,cue,x,z,target:{x:tx,z:tz}};
    for(const [x,z] of forges)station('forge',x,z);
    for(const [x,z] of ammo)station('ammo',x,z);
    arms.forEach(([x,z],i)=>station(['ripper','breaker','ranger','volt','tempest'][i],x,z));
  }
  function structure(){
    a.hall=placeHall(id,a);
    a.goal=[a.hall.x+(id==='pier'?-2:0),a.hall.z];
  }
  // The local U axis always runs from the principal street into the lot. The
  // return wall opposite the entrance carries the stairs or an inside gallery.
  function house(name,x0,x1,z0,z1,sx,sz,stairs,ascent,entry,aisle,windows,span){
    const w=x1-x0,d=z1-z0;
    const depth=Math.min(8,d*.42),ax=stairs<0?w+stairs:stairs;
    const az=(d-depth)*.5+aisle;
    const room=building(name,x0,x1,z0,z1,sx,sz,ax,az,ascent,2.85,depth);
    const {b,face,run,prop:furniture}=room;
    const pts=(p,q,size=2.8)=>[[p,size],[q,size]];
    const q=d-entry;
    const style=b.style;
    const front=entry<q?[[entry,3.08],[q,3.1,true]]:[[q,3.1,true],[entry,3.08]];
    const fen=d>19?[[3.3,3.06],[d*.49,windows],[d-3.4,3.1]]:pts(3.1,d-3.28);
    face('front',front,fen);
    face('back',[[ascent>0?2.48:d-2.48,2.8]],pts(2.68,d-2.7,2.5));
    for(const end of ['north','south']){
      const north=end==='north';
      const v=north?Math.max(3.25,ax*.5):w*.34;
      const openings=span?.[0]===end?[[span[1],3.7,'bridge']]:w>19?[[3.4,3.3],[w*.47,3.16],[w-3.4,3.1]]:pts(3,w-3.15,2.75);
      const frontDoors=north||style%2?[[v,3.04]]:[[w*.55,3.46]];
      if(w>22&&north)frontDoors.push([w-3.75,2.9]);
      face(end,frontDoors,openings);
    }
    function place(kind,u,v,w,d,floor=0,h=1.08){
      const piece=furniture(kind,u,v,w,d,floor,h);
      piece.prop=kind;
    }
    function fit(kind,u,v,toward,floor=0,span){
      const [standard,depth,height]=fittings[kind],width=span??standard;
      const alongU=toward[1]==='u';
      const facing=(toward[0]==='+'?1:-1)*(alongU?sx:sz);
      const piece=furniture(kind,u,v,alongU?depth:width,alongU?width:depth,floor,height,facing<0?2:0);
      piece.prop=kind;
      piece.fitted=true;
    }
    function partition(vertical,axis,lo,hi,gaps,floor=0){
      run(vertical,axis,lo,hi,gaps.map(g=>Array.isArray(g)?g:[g,2.56]),floor);
    }
    return {...room,place,fit,partition,ax,az};
  }
  function bridge(name,i,j){
    const [north,south]=[a.houses[i],a.houses[j]];
    const [n,s]=[north,south].map(h=>h.passages.find(d=>d.bridge));
    if(Math.abs(n.x-s.x)>.001||s.width!==n.width)throw Error(name+' bridge is unaligned');
    n.across=south.name;s.across=north.name;
    const link={...rect(n.x,(north.z1+south.z0)/2,n.width,south.z0-north.z1),name,ends:[i,j]};
    for(const x of [link.x0,link.x1])Object.assign(add('bridgeRail',x,link.z,.153,link.d,1.04),{bottom:F,link});
    a.bridges.push(link);
  }
  return {...base,a,house,bridge,prop,boards,basin,strip,mission,service,structure};
}

// A split residential street runs up a long ridge before forking into two
// independent cul-de-sacs. Hedge cuts and low garages connect the backyards.
function ashfield({a,house,hall,strip,prop,boards,mission,service}){
  a.starts=[[-5,21],[-7.4,22],[-2.8,21.4],[-6,24],[-3.5,24.1]];
  a.pads=perimeter([-8,-41,4,23,44],[-37,-20,4,21,39],[-42,-15,0,18,38],[-38,-20,0,17,33]);
  a.breaches=[[-11,-22],[-41,-29],[7,-42],[32,-14],[20,1],[-15,2],[39,6],[11,23],[-17,31],[26,39],[-35,28],[-43,-10]];
  a.openings=[];
  strip('road',-7,7,12,91);strip('road',10,5,46,11);
  strip('road',24,-5,10,27);strip('road',30,-14,20,13);
  strip('road',28,7,15,10);strip('road',-9,-20,13,12);
  strip('gravel',-30,31,40,3);strip('gravel',-18,25,15,4);
  strip('gravel',-18,-15,13,3);strip('gravel',-18,-35,13,4);
  strip('gravel',8,-5,4,13);strip('gravel',24,12,9,4);
  {
    const {partition:p,fit,ammo}=house('Juniper House',-41,-23,7,24,-1,1,-4.49,1,4,.23,3);
    p(true,8,.34,12.5,[4,10.1]);p(false,8.22,8.11,13.22,[10.7]);
    p(false,8,.34,13.2,[4.2,10],F);
    fit('sofa',1.1,8.495,'+u');fit('table',4.255,15.84,'-v');
    fit('bed',5.73,15.21,'-v',F);fit('wardrobe',9.33,16.1,'-v',F);
    ammo(10,4.1,F);
    // Kitchen nook behind a pair of open returns. A private study upstairs.
    p(false,12.5,8,13.2,[10.4]);fit('kitchen',13.73,15.97,'-v');
    p(true,7.06,.34,7.9,[4.3],F);fit('desk',10.26,1.075,'+v',F);
  }
  {
    const {partition:p,fit,clue}=house('Foster Place',-35,-17,-23,-6,-1,-1,-5.9,-1,12.8,-.59,2.7);
    p(false,7.78,.34,11.84,[3.48,9.33]);p(true,6.4,8,16.66,[11.85],F);
    fit('piano',9.215,1.0,'+v');fit('kitchen',9.74,15.97,'-v');
    fit('desk',1.075,10.535,'+u',F);fit('bed',8.93,1.79,'+v',F);
    clue(8.65,12.6,'Class photograph');
    // The piano bay opens toward the side room and a separate rear pantry.
    p(true,7.66,.34,7.67,[4.3]);p(false,13.17,6.8,11.8,[9.73]);
    p(false,7.89,.34,11.84,[3.2,8.99],F);fit('wardrobe',0.9,6.455,'+u',F);
  }
  {
    const {partition:p,fit,ammo}=house('Hawthorn',-33,-17,-45,-29,-1,1,-4.58,-1,10.8,0,2.8);
    p(true,5.9,.34,15.66,[4.7,11.5]);
    p(false,6,5.9,11.1,[8.64],F);p(true,5.76,6.15,15.66,[10.65],F);
    fit('kitchen',10.615,9.34,'-u');fit('wardrobe',0.985,1.755,'+u');
    fit('sofa',1.015,6.315,'+u',F);fit('table',8.71,14.925,'-v',F);
    ammo(3.2,12.41,F);
    p(false,6.4,6.01,11.11,[8.3]);p(false,11.5,.34,5.8,[3.8]);
    p(true,6.88,.34,5.9,[3.24],F);fit('bed',9.93,1.79,'+v',F);
  }
  {
    const {partition:p,fit}=house('Cedar Cottage',0,17,-31,-11,1,-1,-5.1,1,5.8,-1.58,2.9);
    p(false,12.3,.34,11.64,[4.6]);p(false,7.6,.34,11.64,[6.6],F);
    fit('kitchen',1.03,10.24,'+u');fit('table',8.925,13.147,'+v');
    fit('bed',3.35,6.038,'-v',F);fit('desk',9.315,8.447,'+v',F);
    // Window seat and back-to-back rooms served by a long side hall.
    p(true,6.5,.34,12.19,[3.7,9.41]);p(false,6.8,.34,6.39,[3.45]);
    fit('sofa',11.025,8.42,'-u');fit('desk',2.775,18.84,'-v');
    p(true,5.77,7.71,19.66,[12.31,17.44],F);
    p(false,14.64,5.88,11.59,[8.33],F);fit('bed',8.93,18.21,'-v',F);
  }
  {
    const {partition:p,fit,ammo}=house('Pine Lodge',22,42,14,31,1,1,-4.6,-1,4.6,.8,3.1);
    p(false,9.66,.34,15.15,[5.2,12.1]);p(true,9.1,.34,9.5,[4.88]);
    p(true,6.17,.34,16.66,[3.2,12.5],F);
    fit('kitchen',4.84,15.97,'-v');fit('bed',12.335,1.79,'+v',F);
    fit('wardrobe',12.935,16.1,'-v',F);ammo(3,8.9,F);
    p(false,5.11,9.2,15.09,[11.55]);fit('sofa',3.355,1.1,'+v');
    p(false,8,6.28,15.12,[9,13.27],F);fit('wardrobe',19.1,5.485,'-u',F);
  }
  {
    const {partition:p,fit}=house('Alder House',22,40,-42,-24,1,-1,-6.5,1,13.8,-.38,3.1);
    p(true,6.6,6.08,17.66,[13.1]);p(false,9,.34,11.14,[4.86],F);
    fit('piano',1.0,8.595,'+u');fit('sofa',10.625,9.655,'-u');
    fit('bed',1.79,11.855,'+u',F);fit('table',8.925,1.075,'+v',F);
    p(false,6.07,6.49,11.21,[8.8]);p(false,10.1,.34,6.46,[4]);
    fit('desk',3.02,16.84,'-v');p(true,6.42,.34,8.86,[4],F);
    p(true,7.55,9.12,17.66,[14],F);fit('wardrobe',0.9,6.455,'+u',F);
  }
  hall('Willow Pavilion',-30,38,20,12,5.5,2.6);
  for(const x of [-36,-24])for(const z of [35,41])prop('bench',x,z,3.25,.78,1.11);
  for(const [x,z,w,d] of [[-43,-38,5,8],[-28,.9,8,4],[9,-37,8,5],[44,-29,4,9],[33,38,8,5],[15,19,4,8]])prop('garage',x,z,w,d,2.84);
  for(const [x,z,w,d] of [[-40,-26,10,1],[-20,-26,8,1],[-45,4,6,1],[-24.5,4,11,1],[-20,12,1,8],[-20,23,1,6],
    [5,-34,10,1],[19.7,-35,1,14],[9,-8,12,1],[16,-3,1,6],[26,34,12,1],[46,25,1,17],[4,24,1,21],
    [-12,40,1,11],[22,40,1,6],[42,-9,1,9]])prop('hedge',x,z,w,d,1.68);
  boards(-20,18,4,true);boards(-32,4,4);boards(16,2,4,true);boards(4,37,5,true);
  prop('bus',-4,1,2.86,10.62,2.9,1);prop('van',24,-7,2.32,5.5,2.55);
  prop('car',-10.4,-13,2.1,4.73,1.34);prop('car',1.4,7.26,4.87,1.96,1.45,1);
  prop('car',-9,33,2.12,4.86,1.42,3);prop('van',24,46,5.5,2.28,2.4);
  for(const [x,z] of [[-43,16],[-35,26],[-46,41],[-15,35],[-45,-17],[-12,-29],[-14,-8],[-29,47],[-1,-45],
    [6,-6],[18,30],[44,43],[41,9],[20,-17],[13,-44],[6,41],[46,-39],[47,-15],[33,-6],[-18,8],[11,12],[43,-1],[17,39]])prop('tree',x,z,1,1,5.6);
  for(const [x,z] of [[-12,13],[-1,-8],[13,9],[29,-18],[0,37],[-13,-38],[34,11]])prop('lamp',x,z,.48,.48,4.5);
  service('Evacuation bell','siren',-8.5,11,28,-13,[[-15.7,25],[13,-5],[38,-13]],[[2,19],[-19,-7],[28,-11],[19,27],[-32,34]],
    [[-9,18],[18,9],[-18,-31],[42,-37],[-43,33]]);
  mission([['Juniper House',-18,11],['Foster Place',-14,-18.8],['Pine Lodge',19,18.6]],['Willow Pavilion',-30,38]);
  a.echo={...rect(-7.9,1,4.3,11.4),floor:0,cue:'ignition',source:{x:-4,z:1}};
}

// The ballroom takes up the middle of the hotel. Guests can orbit it on
// either gallery while staff cut through the north and south service halls.
function vesper({a,house,hall,bridge,strip,prop,boards,mission,service}){
  a.starts=[[-13,21],[-15.2,21],[-11,20.5],[-14.3,23],[-12.1,23]];
  a.pads=perimeter([-20,-38,1,14,38],[-40,-17,0,21,40],[-36,-21,5,26,45],[-35,-13,3,18,36]);
  a.breaches=[[-40,-9],[-20,-32],[7,-21],[12,7],[44,-10],[17,40],[2,15],[-20,3],[-39,41],[42,37],[5,-42]];
  a.openings=hatches(-14,12,-35,35).slice(0,2);
  strip('carpet',-20,-1,5.4,89);strip('carpet',-2,14,50,5.4);strip('carpet',13,-10,4.2,68);
  strip('carpet',-1,-19,42,4.6);strip('carpet',-34,-4,26,5.4);strip('carpet',30,-12,31,5.4);
  strip('tile',-1,35,17,22);strip('tile',-2,-5,25,21);
  {
    const {partition:p,fit,place:t,ammo}=house('Ivory Wing',-46,-24,-40,-14,-1,1,-4.65,1,6,.1,3.4,['south',8]);
    p(false,9,.34,17,[4,13]);p(true,9,9.13,25.66,[13,21.5]);
    p(true,10,.34,22.6,[6,13.2,19.1],F);p(false,12,10.2,17,[13.1],F);
    fit('bar',1.1,14.8,'+u');t('dinner',12.2,18,2.52,2.52);
    fit('sofa',6.865,1.015,'+v',F);fit('bed',11.562,16.235,'+u',F);ammo(6,11.8,F);
    p(true,8,.34,8.88,[4.3]);fit('cases',12.82,1.105,'+v');
    p(false,18.83,.34,8.89,[5.61]);p(false,8,0.34,9.89,[6.1],F);
    p(false,19.8,10.1,17,[13.31],F);fit('desk',1.075,15.875,'+u',F);
  }
  {
    const {partition:p,fit,place:t,ammo}=house('West Lift',-46,-24,7,37,-1,1,-6.2,-1,23,1.73,3.2,['north',8]);
    p(true,8,6,29.66,[10,20.5]);p(false,14.8,.34,7.89,[4]);
    p(false,10.4,.34,15.56,[4,11.7],F);p(false,20.4,.34,15.56,[6,13.2],F);
    fit('cases',3.36,1.105,'+v');fit('sofa',12,1.1,'+v');
    t('dinner',4.36,16,2.52,2.52,F);fit('bar',14.44,28.985,'-v',F);ammo(12,12);
    // A sequence of check-in desks becomes a switchback toward the bridge.
    p(false,17.2,8.11,15.53,[12.05]);p(true,12.12,21.22,29.66,[25.4]);
    fit('bar',7.213,24.4,'-u');fit('sofa',14.925,19.115,'-u');
    p(true,7.84,.34,10.29,[4.03],F);p(true,8.23,20.51,29.66,[24.05],F);
    fit('bed',6.668,26.885,'-u',F);
  }
  {
    const {partition:p,fit,place:t,clue}=house('East Suites',17,45,-44,-21,1,1,-5.2,1,6.7,-1.2,3.6,['south',8]);
    p(true,10.6,.34,22.66,[5,16]);p(false,12,10.8,22.5,[15.6]);
    p(false,9,.34,22.5,[4,11,17],F);p(true,15,9.2,22.66,[15.7],F);
    fit('sofa',8.695,10.137,'+v');t('table',17,8,3,1.4);
    fit('bed',6.835,7.438,'-v',F);fit('bed',16.562,12.955,'+u',F);fit('desk',1.075,15.505,'+u',F);
    clue(19,18,'Room 214 key');
    a.echo={...rect(35, -27,8,10),floor:F,house:2,cue:'telephone',source:{x:39,z:-26}};
    p(false,9.35,.34,10.48,[4.8]);p(true,17.63,12.13,22.66,[16.8]);
    fit('bar',20.05,21.9,'-v');p(true,13.44,.34,8.87,[4.1],F);
    p(true,9.21,9.13,22.66,[14.3,20.22],F);fit('bed',18.895,1.79,'+v',F);
  }
  {
    const {partition:p,fit,place:t,ammo}=house('Rose Gallery',17,45,8,31,1,1,-6.32,-1,17,.6,3.28,['north',8]);
    p(false,7.4,7,21.4,[13.3]);p(false,15,.34,16,[5,11.4]);
    p(true,13,5,22.66,[9.8,17.3],F);
    fit('piano',1.785,14.313,'-v');fit('cases',18.12,8.192,'+v');
    fit('bar',1.015,15.43,'+u',F);fit('sofa',18.665,1.015,'+v',F);ammo(18,12,F);
    p(true,15.13,.34,7.29,[3.66]);p(true,8.93,15.1,22.66,[19.73]);
    fit('sofa',20.805,14.485,'-u');p(false,6,.34,12.88,[4.16,9.49],F);
    p(false,14.4,13.11,21.43,[17],F);t('dinner',17.2,18.3,2.52,2.52,F);
  }
  {
    const {partition:p,fit,place:t,ammo}=house('Grand Ballroom',-15,10,-15,6,-1,-1,-4.68,1,5.5,.1,4.24);
    p(true,15.4,.34,20.66,[4.6,16.5]);p(false,7.17,15.51,20,[17.93]);
    p(false,13.85,15.51,20,[17.48]);fit('cases',20.02,19.895,'-v');
    p(false,5.28,.34,15.28,[3.6,[10.28,4.18]]);p(false,15.72,.34,15.28,[[5.22,4.44],12.65]);
    fit('sofa',6.755,1.1,'+v');fit('piano',10.385,20.0,'-v');
    for(const u of [3.78,12.43])for(const v of [8,13.11])t('dinner',u,v,2.52,2.52);
    p(false,6,.34,19.9,[3.8,8.8,16],F);p(false,15.2,.34,19.9,[5.1,12.9,17.83],F);
    p(true,7,6.12,15.07,[10.25],F);
    fit('sofa',12.295,6.787,'+v',F);t('table',5.35,18.14,2.4,1.51,F);
    fit('piano',16.775,20.085,'-v',F);fit('bar',7.57,1.015,'+v',F);ammo(12.7,16,F);
  }
  bridge('Ivory Bridge',0,1);bridge('Rose Bridge',2,3);
  hall('Winter Garden',-1,35,16.6,21.3,5.35,1.18);
  for(const x of [-6,4])for(const z of [29.5,40.5])prop('palm',x,z,1.38,1.38,3.6);
  prop('fountain',-3,-32,6.5,6.5,1.5);prop('counter',-1,10,8,1.7,1.29);
  prop('counter',-4.4,8.36,1.21,1.58,1.29);
  for(const [x,z] of [[-17,-12],[-17,2],[-17,22],[-12,34],[-18,41],[-41,0],[-28,0],[18,2],[11,20],
    [8,-17],[8,-41],[-9,-24],[-9,-41],[40,-16],[40,-6],[29,34],[29,45],[19,35]])prop('column',x,z,1.28,1.28,11.7);
  for(const [x,z,w,d] of [[30,39,8,1],[39,44,1,8],[-27,43,1,8],[-16,43,1,8],[-43,-45,8,1],[6,-28,1,8],[12,-30,1,8],[-43,-6,7,1],
    [26,-5,8,1],[24,-18,6,1],[9,28,1,6]])prop('screen',x,z,w,d,3.72);
  boards(-37.6,-6,3.8);boards(20,-5,4);boards(9,23,4,true);
  for(const [x,z,w,d] of [[-29,-10,4.17,1.1],[1,21,5,1.36],[-17,12,1.32,4.8],[45,0,1.39,4.79],
    [22,45,4.3,1.3],[38,35,4.31,1.16],[8,-34,1.13,4.5],[-20,-40,4.8,1.25],[-40,44,4.9,1.11]])prop('sofa',x,z,w,d,1.12);
  for(const [x,z] of [[-10,11],[7,11],[14,-44],[38,4],[-44,-1],[-13,42],[-32,42],[44,42],[15,43],[-4,-23],[2,-39]])prop('palm',x,z,1.29,1.29,3.6);
  service('Dinner gong','chapel',-10,16,-4,-19,[[-19,27],[15,-12],[-33,-10]],[[8,-21],[-17,-5],[20,33],[-30,41],[5,32]],
    [[-17,18],[12,-3],[26,-9],[-43,40],[9,-37]]);
  mission([['Boiler Gallery',0,-1,-4],['West Lift',-21,14],['Grand Ballroom',0,-6,F]],['Winter Garden',-1,35]);
}

// Old Town has no straight cross street. Follow the awnings from south-west
// market stalls through a tight square and out past the north coach depot.
function town({a,house,structure,prop,boards,strip,mission,service}){
  a.starts=[[-17.3,34.6],[-19.3,35.7],[-15.3,35.7],[-16.2,37.7],[-18.4,37.7]];
  a.pads=perimeter([-20,-41,-7,2,36],[-41,-18,5,22,43],[37,28,4,-15,-37],[-37,-15,3,25,42]);
  a.breaches=[[-19,-30],[-27,-16],[-13,-8],[14,-18],[26,7],[8,19],[16,35],[-6,28],[-46,22],[-40,44],[35,-26],[-3,8]];
  a.openings=hatches(-6,2,-40,32).filter(r=>r.name!=='South');
  strip('brick',-8,6,28,19);strip('road',-17,25,6,45);strip('road',-1,17,37,5);
  strip('road',14,-3,6,45);strip('road',26,-19,28,6);strip('road',-21,-19,35,6);
  strip('road',-19,-25,6,42);strip('road',42,29,6,40);strip('road',21,39,45,5);
  {
    const {partition:p,fit,place:t,ammo}=house('Fire Hall',-43,-26,-43,-24,-1,-1,-4.64,1,4.15,.62,3);
    p(true,6.86,.34,13.3,[8]);p(false,8,.34,12.11,[3.2,9.4],F);
    fit('hose',1.125,8,'+u');t('table',8.27,12.5,3.91,1.6,F);ammo(3,4,F);
    p(false,8.64,6.98,12.1,[9.42]);fit('hose',7.672,4.7,'+u');
    p(true,6.02,.34,7.89,[4.45],F);fit('radio',9.31,1.025,'+v',F);
  }
  {
    const {partition:p,fit,place:t}=house('Fish Market',-43,-24,9,26,-1,1,-5.46,1,12,.66,3);
    p(false,9.27,5.6,13.3,[9]);p(true,8.34,.34,10.2,[5.7],F);
    t('fish',5.46,6.36,4.32,1.54);t('fish',10.88,12.4,1.81,3.59);
    t('table',3.84,11.3,1.55,4.2,F);
    // Counter aisles feed separate unloading and wash rooms.
    p(true,8.25,.34,5.88,[3.34]);p(true,7.47,9.38,16.66,[13.14]);
    t('fish',11.21,5.51,1.23,4.01);p(false,7.44,8.45,13.26,[10.63],F);
    p(false,10.32,5.42,13.18,[9.11],F);fit('rack',11,15.95,'-v',F);
  }
  {
    const {partition:p,fit,place:t,ammo}=house('Bell Court',-11,8,-24,-7,1,-1,-4.4,-1,5.7,0,3);
    // The old bell shaft anchors a four-sided ambulatory and a split choir.
    p(true,7.8,4.72,12.12,[8.37]);p(true,12.32,4.72,12.12,[8.37]);
    p(false,4.72,7.8,12.32,[]);p(false,12.12,7.8,12.32,[]);
    fit('seat',10.365,1.075,'+v',0,2.6);fit('seat',7.085,15.925,'-v',0,2.6);
    p(true,6.3,5.44,16.66,[10.82],F);p(false,5.33,.34,14.2,[4.32,10.2],F);
    p(false,12.08,6.4,14.2,[10.24],F);fit('seat',9.41,16.01,'-v',F,3.21);
    t('table',4.42,8.8,3.62,1.37);fit('radio',7.097,7.255,'+u',F);ammo(3,13,F);
  }
  {
    const {partition:p,fit,clue}=house('Grand Hotel',21,39,-15,3,1,1,-5.7,1,5,.1,3.1);
    p(false,8,.34,12,[3.7,9.1]);p(false,10.11,.34,12,[6.76],F);
    fit('luggage',9.21,16.91,'-v');fit('seat',0.99,6.655,'+u',F,3.82);
    clue(9.1,13,'Guest register');
    p(true,6.53,.34,7.89,[4.1]);p(true,4.31,8.11,17.66,[12.52]);
    p(true,7.6,.34,10,[4.65],F);p(true,4.36,10.24,17.65,[14.19],F);
    fit('luggage',9.345,1.005,'+v',F);
  }
  structure();
  // A narrow public arcade replaces the conventional line of storefronts.
  for(const [x,z,w,d] of [[-34,-10,11,5],[-25,-6,5,13],[-30,3,9,4],[-7,22,12,5],[3,24,5,11],
    [-34,41,9,5],[-8,40,6,11],[11,30,5,13],[25,14,14,6],[35,20,6,17],[24,29,11,6],
    [40,-34,6,15],[1,-36,5,13],[-12,-38,5,11],[21,45,10,5],[42,42,5,9],[-46,33,4,8]])prop('shop',x,z,w,d,2.89);
  prop('fountain',-9,6,5.8,5.8,1.28);prop('statue',6,5,2,2,5.4);
  for(const [x,z,w,d] of [[-17,2,4,2.2],[-16,11,5,2.2],[-22,30,5,2.2],[-35,32,5,2.2],[2,11,4.4,2.25],
    [20,22,2.12,5.31],[28,23,2.1,5],[39,-21,5,2.2],[41,11,2.21,5.28],[-32,-20,4.8,2.13]])prop('market',x,z,w,d,2.72);
  for(const [x,z,w,d] of [[-17,-8,1,9],[-17,-35,1,8],[27,36,9,1],[21,-22,10,1],[-39,-19,7,1],[7,41,1,8],
    [-12,32,1,6],[32,-36,1,13],[9,11,1,9]])prop('fence',x,z,w,d,2.12);
  boards(-17,-1.5,4,true);boards(9,4.5,4,true);boards(20.5,36,4);boards(14,-22,4);
  for(const [x,z] of [[-14,6],[-4,6],[-3,-3],[12,11],[-19,-15],[17,33],[31,31],[42,-6],[-39,29],[-17,45]])prop('tree',x,z,.9,.9,5.6);
  for(const [x,z] of [[-6,-1],[-12,14],[-20,22],[17,5],[17,-21],[31,10],[15,37],[-21,41],[-22,-20],[-41,-15]])prop('lamp',x,z,.43,.43,4.46);
  service('Chapel bell','chapel',-1,-4,15,17,[[-21,26],[16,-7],[-23,-37]],[[1,7],[-29,-16],[32,33],[7,-25],[-25,42]],
    [[-18,32],[-30,6],[11,-13],[35,-32],[15,43]]);
  mission([['Fish Market',-21,21],['Bell Court',-6,-4],['Grand Hotel',18,-10]],['Transit Depot',18,-36]);
}

// Pier 13. Two deep tidal cuts carve the dock into three fingers. Each
// checkpoint opens a shortcut across a rail line. The long way always works.
function pier({a,house,structure,prop,boards,strip,mission,service,basin}){
  a.starts=[[19,27],[21.3,27.5],[17,27.5],[18.3,29.5],[20.4,29.6]];
  a.pads=pierGates;a.openings=[];
  a.breaches=[[-15,30],[-24,44],[-44,3],[-8,-5],[-20,-28],[3,-26],[24,-35],[39,6],[25,15],[40,35],[2,20],[-10,3]];
  strip('rail',-8,21,70,3.2);strip('rail',-11,4,65,3.2);strip('rail',-10,-27,78,3.2);
  strip('road',20,-4,10,91);strip('road',-21,29,59,5);strip('road',-16,-35,68,6);
  basin(-30,14,44,8);basin(-22,-15,60,9);
  {
    const {partition:p,fit,place:t,ammo}=house('Port Rescue',-45,-27,23,42,-1,1,-5.1,1,4.5,.65,3);
    p(false,12.4,.34,12.6,[4.72,10]);t('lifeboat',7.8,7.44,5.36,2.45,0,1.4);
    fit('rack',6.322,2.19,'+u',F);ammo(3.1,14.2,F);
    p(true,4.17,.34,10.37,[5.4]);fit('rack',6.185,17.865,'-v');
    p(false,10.58,3.45,12.57,[6.41,10.61],F);p(true,5.5,.34,10.45,[5.32],F);
  }
  {
    const {partition:p,fit,place:t}=house('Cold Store',-32,-13,-8,8,-1,-1,-4.88,-1,4.5,0,3.16);
    p(true,7.44,.34,15.66,[3.2,12]);p(false,7.61,.34,13.83,[4.5,11.11],F);
    t('cooler',3.36,7.7,1.4,4.3,0,2.18);t('cooler',10.7,8.7,2.02,4.44,0,2.18);
    t('table',8.6,11.3,4.65,1.28,F);
    p(false,8.14,4.9,9.13,[7.11]);fit('rack',11.4,1.135,'+v');
    p(true,7.03,.34,7.49,[4.15],F);p(true,5.06,7.72,15.66,[12.2],F);
  }
  {
    const {partition:p,fit,clue}=house('Signal House',-44,-26,-43,-25,-1,-1,-5.63,1,13.5,.2,3);
    p(false,8,.34,12,[5.27]);p(true,7.2,.34,17.66,[4,11],F);
    fit('chart',4.255,16.79,'-v');fit('radio',1.025,8.91,'+u',F);
    clue(9.66,8.31,'Ferry radio');
    p(true,8.49,8.11,17.66,[12.98]);fit('radio',9.52,1.11,'+v');
    p(false,7.02,7.32,12.12,[9.69],F);p(false,13.08,.34,7.09,[4],F);
  }
  {
    const {partition:p,fit,place:t,ammo}=house('Ferry Hall',28,45,11,29,1,1,-4.47,-1,12.7,-.57,2.9);
    // Offset immigration booths split inbound and outbound passenger queues.
    p(true,5.15,.34,11.23,[3.32,8.37]);p(true,8.78,6.91,17.66,[10.67,15.61]);
    fit('luggage',1.09,8.42,'+u');fit('chart',11.545,9.5,'-u');
    for(const z of [3.7,6])t('seat',9.67,z,4.72,1.13);
    t('seat',4.59,14.43,4.23,1.23);p(true,8,4,17.64,[9.77],F);
    p(false,8.37,8.12,12.23,[10.18],F);p(false,13.26,.34,7.89,[4.72],F);
    fit('luggage',10.745,16.995,'-v',F);
    fit('luggage',1.005,9,'+u',F);ammo(10.75,5.3,F);
  }
  structure();
  function box(x,z,tall=false,along=false,color=0){
    prop('container',x,z,along?2.65:10,along?10:2.65,tall?5.42:2.71,color);
  }
  for(const [i,[x,z,tall,along]] of [[-16,25,1],[-16,36],[1,35,0,1],[6,44,1],[19,44,0,1],[33,36,1],[40,42],
    [-42,-6],[-43,8],[0,6],[4,-7,1],[18,-5,1,1],[23,3,0,1],[30,-6],[42,-12,1,1],[31,-13,1],
    [-13,-23,1],[-3,-23],[7,-23],[8,-38,0,1],[-4,-42,1],[-10,-32,0,1],[-21,-36,1,1],[-32,-47],[32,-45]].entries())box(x,z,tall,along,i%4);
  for(const [x,z,w,d] of [[-4,24,4,9],[26,41,4,10],[47,36,4,8],[46,-4,4,9],[13,-33,4,10],[-46,-32,4,10]])prop('shed',x,z,w,d,2.82);
  // Dedicated shortcuts are never the only link between two regions.
  for(const [index,[x,z,bottom,top]] of [[11,19,11,27],[12,-3,-12,7],[21,-27,-37,-18]].entries()){
    prop('fence',x,(bottom+z-2)/2,.62,z-2-bottom,2.35);
    prop('fence',x,(top+z+2)/2,.62,top-z-2,2.35);boards(x,z,4,true,index);
  }
  for(const [x,z] of [[-22,37],[-8,32],[5,22],[6,30],[23,10],[30,33],[-39,-23],[-16,-28],[1,-35],[-37,42],[25,-43],[-7,6],
    [31,2],[-4,-4],[37,-17],[27,-20],[23,-13],[-44,-2],[11,-46]])prop('crate',x,z,1.65,1.65,1.55);
  for(const [x,z] of [[-26,32],[36,33],[-37,-45],[8,3],[18,-19],[41,-22],[-7,42]])prop('barrel',x,z,1.72,.93,1.2);
  service('Fog horn','horn',16,23,-4,-30,[[25,28],[-5,1],[18,-39]],[[-22,32],[15,5],[24,-19],[-21,-29],[37,38]],
    [[15,30],[-21,20],[26,4],[-7,-28],[30,-23]]);
  mission([['Customs Gate',14,19],['Freight Gate',9,-3],['Ferry Gate',18,-27]],['Fish Auction',35,-34]);
}

// The marsh is split by broken levees. Long covered sight lines from the
// water lab contrast with the cypress paths through the lower slough.
function blackwater({a,house,structure,prop,boards,strip,mission,service,basin}){
  a.starts=[[-32,30],[-34,30.4],[-30,31],[-33.2,32.5],[-31,33]];
  a.pads=perimeter([9,-43,-18,-3,35],[-44,-20,-5,16,38],[-43,-30,-13,9,29,44],[-42,-23,3,21,36]);
  a.breaches=[[-41,17],[-32,-3],[-4,-45],[17,-21],[41,-20],[18,18],[-4,20],[-16,37],[13,41],[42,2],[-17,-6]];
  a.openings=hatches(-24,17,-36,37);
  for(const [x,z,w,d] of [[-33,31,23,16],[-4,30,22,25],[-30,-14,29,23],[1,-32,28,26],[31,-32,26,23],[34,24,27,26],[0,0,23,21]])strip('grass',x,z,w,d);
  for(const [x,z,w,d] of [[-33,6,6,47],[-26,14,33,5],[-12,19,6,18],[-14,-2,5,32],[-23,-26,6,35],[-9,-29,31,6],
    [0,-11,7,24],[12,-15,30,5],[27,-25,6,27],[16,1,6,49],[25,9,27,6],[38,1,5,27],
    [17,32,6,26],[2,44,37,6],[-22,37,27,7],[30,38,29,7]])strip('boardwalk',x,z,w,d);
  basin(-23,6.5,16,6);basin(-24,23,9,13);basin(3,14,22,5);basin(31,-9,19,5);
  basin(10,-29,6,23);basin(-13,-33,6,24);basin(11,30,5,17);basin(37,42,11,6);
  {
    const {partition:p,fit,place:t,clue}=house('Boiler House',-8,7,-42,-24,1,1,-4.36,1,13.5,.1,3);
    p(false,8,.34,10.32,[4.65]);t('pressure',6,12.6,2.52,2.52,0,2.83);
    fit('radio',6.383,8.305,'-u',F);clue(8.63,11.9,'Pressure log');
    p(true,7.56,.34,7.87,[4.34]);t('pressure',3.71,4.15,2.48,2.48,0,2.83);
    p(false,12.42,.34,7.18,[4.58],F);p(true,7.18,.34,10.6,[4.81],F);
  }
  {
    const {partition:p,fit,place:t,ammo}=house('Workshop',-42,-24,-24,-7,-1,-1,-4.93,-1,4.5,.17,3);
    p(true,7.47,5,16.66,[10.2]);p(false,7.51,.34,12.9,[4,10],F);
    t('lathe',4.04,8.5,1.9,4.63,0,1.71);fit('rack',12.16,7.945,'-u');
    t('table',6,12,4.36,1.29,F);ammo(8.83,5.2,F);
    p(false,4.41,.34,12.91,[3.75,10.26]);p(false,12.87,.34,7.35,[4.96]);
    p(true,7.16,.34,7.4,[3.21],F);p(true,9.24,7.63,16.66,[11.75],F);
    t('lathe',4.4,4.19,1.46,3.67,F,1.64);
  }
  {
    const {partition:p,fit,place:t}=house('Grid Control',-11,6,22,40,-1,1,-4.79,1,5.14,0,3);
    p(true,5.63,.34,17.66,[4.18,13],F);
    t('bank',6,6.62,4.52,1.48,0,2.32);t('bank',7.6,11.4,4.76,1.55,0,2.32);
    fit('radio',6.427,8.6,'+u',F);
    // A double dogleg forces a choice between the two switch aisles.
    p(false,4.84,.34,8.39,[4.36]);p(false,13.51,3.45,11.89,[7.53]);
    p(true,10.25,.34,8.48,[4.08]);fit('rack',1.135,9.325,'+u');
    p(false,5.64,5.74,11.93,[9.41],F);p(false,12.29,5.74,11.93,[8.12],F);
  }
  {
    const {partition:p,place:t,ammo}=house('Water Lab',23,42,14,32,1,-1,-5.17,-1,13.27,-.1,3);
    p(false,11.12,.34,13.6,[5.68,11]);p(false,6.22,.34,13.6,[6],F);
    t('sample',7.64,6,1.68,4.76,0,1.9);t('sample',7.45,11.3,4.35,1.57,F,1.9);
    ammo(3.15,14,F);
    p(true,5.04,.34,11,[3.93,8.39]);p(true,10.82,.34,11,[6.7]);
    t('sample',4.32,14.57,4.71,1.45,0,1.9);p(true,8.29,.34,6.11,[3.84],F);
    p(true,10.87,6.34,17.66,[9.28,15.29],F);t('bank',5.57,3.26,3.12,1.57,F,2.32);
  }
  structure();
  for(const [x,z,w,d] of [[-43,32,5,10],[-35,-32,9,5],[-25,0,10,4.1],[33,-28,5,9],[23,-36,11,5],
    [39,-39,8,5],[45,9,4,9],[0,47,9,4]])prop('shack',x,z,w,d,2.81);
  for(const [x,z] of [[-40,40],[-21,-15],[22,-27],[41,-30],[31,-38],[20,28],[-27,42],[-43,-42]])prop('tank',x,z,3.68,3.68,5.68);
  for(const [x,z] of [[-14,22],[-38,23],[-18,-22],[16,-35],[30,0],[35,-14],[21,41],[-45,-21]])prop('pump',x,z,2.73,2.06,1.73);
  for(const [x,z] of [[-46,-14],[-20,11],[-34,43],[-43,12],[-13,9],[20,-14],[22,5],[7,20],[-24,35],[-17,30],[16,-8],
    [-34,-45],[32,35],[-8,-17],[32,-20],[27,-45],[-43,20],[44,22],[21,15],[41,34]])prop('tree',x,z,.89,.89,6.35);
  for(const [x,z] of [[-36,20],[-12,-16],[-42,-28],[19,2],[5,-20],[28,-19],[37,12],[14,45],[-14,41],[-29,11]])prop('lamp',x,z,.5,.5,4.42);
  for(const [x,z,w,d] of [[-16,16,10,.64],[-28,16,6,.64],[17,-18,5,.64],[27,-18,7,.64],[19,23,7,.64],[-8,-12,6,.64],[4,-12,10,.64]])prop('fence',x,z,w,d,1.93);
  boards(-23,16,4);boards(21.5,-18,4);boards(-3,-12,4);
  service('Plant siren','siren',13,-6,25,-22,[[-27,33],[-18,-11],[21,13]],[[6,-16],[-15,18],[21,36],[31,-14],[-31,-27]],
    [[-34,26],[-28,12],[19,11],[-29,-36],[31,-43]]);
  mission([['Sluice One',-23,13],['Intake Works',0,0],['Sluice Two',21.5,-15]],['Pump Dock',27,-28]);
}
// Join a new way through each block to a specific doorway. The long
// gallery runs and ballroom crossover in Vesper draw on the circulation
// of the 1921 Ambassador Hotel plan, with independent game dimensions.
// [house, doorway, room, frontage, projection, offset, side exit, height].
const extensions={
  ashfield:[
    [0,2,'Potting shed',6.2,5.1,-1.3,-1,2.72],
    [1,2,'Music room',6.2,6.7,-1.3,1],[1,3,'Sunroom',11.4,3.4,-2.8,-1,2.76],
    [2,2,'Washhouse',5.1,5.1,0,0,2.68],
    [3,0,'Front parlor',9.2,6.7,0,1,2.92],
    [4,3,'Loggia',9.2,6.7,2.8,0,2.78],
    [5,3,'Workshop',9.4,4.2,0,-1]
  ],
  vesper:[
    [0,3,'Orangery',9.2,6.7,-2.8,0,2.92],
    [1,1,'Cloakroom',11.4,2.8,1.3,-1,2.8],
    [2,0,'Tea gallery',11.4,3.4,-1.3,-1],[2,5,'Palm court',9.2,6.6,1.3,0],
    [3,1,'Box office',11.4,4.2,1.3,1,2.77],
    [4,0,'Ballroom bar',6.2,5.1,1.3,-1],[4,4,'Service pass',7.3,2.8,0,1,2.73]
  ],
  town:[
    [0,0,'Engine bay',9.2,5.1,-1.3,1],[0,2,'Dispatch',9.2,3.4,2.8,-1,2.77],
    [1,2,'Ice room',6.2,3.4,-1.3,1,2.71],[1,4,'Arcade',9.2,3.4,0,0],
    [2,0,'Vestry',11.4,4.2,2.8,-1],
    [3,2,'Courtyard kitchen',7.3,6.7,1.3,1],[3,3,'Coach porch',11.4,5.1,0,0,2.81]
  ],
  pier:[
    [0,0,'Boat shed',6.2,4.2,-1.3,1,2.93],
    [1,2,'Blast chiller',5.1,3.4,0,-1,2.74],
    [2,3,'Radio room',9.2,4.2,0,0],
    [3,1,'Ticket hall',6.2,6.7,1.3,-1],[3,3,'Baggage claim',7.3,6.7,1.3,1,2.8]
  ],
  blackwater:[
    [0,4,'Ash pit',9.2,6.7,-1.3,0],
    [2,3,'Switch room',6.2,4.2,-1.3,-1,2.72],[2,4,'Meter gallery',9.2,3.4,0,1],
    [3,4,'Sample lock',11.4,6.7,0,-1,2.93]
  ]
};
export function blueprint(id){
  if(id==='fortress')return keepPlan();
  const plan=draftingTable(id);
  ({ashfield,vesper,town,pier,blackwater})[id](plan);
  for(const spec of extensions[id])annex(plan.a,...spec);
  const street=id==='ashfield'?[[0,0,'School pass'],[3,0,'Route ledger'],[4,0,'Cassette tape']]:
    id==='pier'?[[3,1,'Tide gauge'],[1,0,'Captain’s log'],[0,0,'Diver’s watch']]:[];
  plan.a.streetFinds=street.map(([i,j,name])=>{
    const wing=plan.a.houses[i].wings[j];
    return {x:wing.x,z:wing.z,floor:0,name,building:wing.name};
  });
  return plan.a;
}
