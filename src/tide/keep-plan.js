// One fortified hall, with no secondary buildings, evacuation route or
// underground entrances. The forest is the sole source of attack waves.
import {groundPlan} from 'tide/places.js';
import {roofHeight} from 'tide/roofs.js';

const upper=3.8;
const sides=[[0,-1],[1,0],[0,1],[-1,0]];
function rect(x,z,w,d){
  return {x,z,w,d,x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2};
}

// The outer two walls of each room are already part of the station.
// Connect the other two to separate corridors so defenders always have
// an escape route, even when the courtyard-facing openings are sealed.
function interiors({b,run,prop}){
  b.rooms=[];
  const local=v=>v+13,edge=12.66;
  function room(name,floor,x,z,sideDoor,endDoor){
    const sx=Math.sign(x),sz=Math.sign(z);
    const x0=sx<0?-edge:x,x1=sx>0?edge:x;
    const z0=sz<0?-edge:z,z1=sz>0?edge:z;
    b.rooms.push({...rect((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0),name,floor});
    run(true,local(x),local(z0),local(z1),[[local(sideDoor[0]),sideDoor[1]]],floor);
    run(false,local(z),local(x0),local(x1),[[local(endDoor[0]),endDoor[1]]],floor);
  }
  const fit=(detail,floor,x,z,w,d,h,dir)=>prop(detail,local(x),local(z),w,d,floor,h,dir);
  // Ground floor. The west cross-passage loops around the main stairs.
  room('Stores',0,-3,-6.8,[-9,2.6],[-5.5,2.8]);
  fit('rack',0,-7.8,-12.08,3.1,.96,1.92,0);
  fit('cases',0,-12.08,-8.45,.9,2.1,1.33,1);
  room('Workshop',0,-3,6.8,[9.4,2.8],[-5.5,2.8]);
  fit('desk',0,-7.5,12,3.3,1.08,1.1,2);
  fit('rack',0,-12.08,8.4,.96,2.3,1.88,1);
  room('Signal room',0,2.5,-3,[-8.5,2.9],[4.3,2.85]);
  fit('radio',0,6.6,-12,3.2,1.06,1.53,0);
  fit('cases',0,12.08,-7.4,.92,2.6,1.28,3);
  room('Trading post',0,3.5,3,[6.5,3.4],[5.9,2.9]);
  fit('cases',0,7.8,12,3.15,1.08,1.31,2);

  // Upper floor. Leave all twelve sill landings and the hatch clear.
  room('Infirmary',upper,-3,-4.3,[-6.25,2.7],[-9.7,2.8]);
  fit('bed',upper,-4.56,-9.35,2.66,1.62,.86,3);
  fit('bed',upper,-6.7,-5.86,1.62,2.66,.86,2);
  room('Barracks',upper,-3,4.3,[6.5,2.8],[-5.5,3.5]);
  fit('bed',upper,-4.56,9.35,2.66,1.62,.86,3);
  fit('bed',upper,-8.45,5.86,1.62,2.66,.86,0);
  room('Roof access',upper,2.5,-2.8,[-5,2.85],[5,3.35]);
  fit('rack',upper,3.16,-9.2,.96,2.8,1.92,1);
  fit('radio',upper,9,-3.53,3.15,1.06,1.53,2);
  room('Mess hall',upper,3,3,[7,2.9],[8.1,2.8]);
  fit('kitchen',upper,3.7,10.2,1.05,2.84,1.1,1);
  fit('seat',upper,4.98,3.7,2.64,1,1.06,0);
  fit('table',upper,8.2,9.5,2.5,1.1,1,0);
}

export function keepPlan(){
  const {layout:a,add,building,station}=groundPlan('fortress');
  const home=building('Blackpine Station',-13,13,-13,13,1,1,6,9,1,3,8);
  const {b,face}=home;
  a.hall=b;
  a.goal=[0,2];
  a.bridges=[];a.openings=[];a.breaches=[];a.streetFinds=[];
  a.starts=[[0,4.5],[-2,5],[2,5],[-1.4,7],[1.4,7]];
  for(const side of ['north','south','front','back']){
    face(side,[[13,3.8,true]],[[6.4,3.2],[13,3.2],[19.6,3.2]]);
  }
  for(const piece of b.pieces)if(piece.kind==='barricade')piece.openInitially=true;
  interiors(home);
  add('relay',0,0,2.2,2.2,2.2,'generator');
  add('radio',4,-6,1.25,.95,1.1,'radio');
  station('ammo',-9,-9);
  station('ammo',7,7,upper);
  station('forge',-8.75,8);
  a.alarm={name:'Station bell',cue:'chapel',x:8.75,z:-8.5,target:{x:0,z:-18}};

  // Both the simulation and the tower silhouettes use these footprints.
  // Collision is sliced by floor, including the four roof projections.
  b.towers=[];
  for(const x of [-12,12])for(const z of [-12,12]){
    const tower={...rect(x,z,4.2,4.2),kind:'tower',outer:true,house:b.index};
    a.blocks.push({...tower,bottom:0,h:upper},{...tower,bottom:upper,h:roofHeight-upper});
    b.towers.push({...tower,bottom:roofHeight,h:4.6});
  }
  b.hatch={...rect(5,-5,2,2),floor:upper};
  // Leave the roof clear between the corner towers and ladder landings.
  b.roofAccess=sides.map(([dx,dz])=>{
    const x=dx*13+dz*4,z=dz*13+dx*4;
    return {x:x+.215*dx,z:z+.215*dz,dx,dz,house:b.index,
      low:{x:x+.71*dx,z:z+.71*dz,floor:0},high:{x:x-1.04*dx,z:z-1.04*dz,floor:roofHeight}};
  });
  // A shallow, traversable moat with a six-metre dry crossing at each
  // doorway. Each corner belongs to the north or south side exactly once.
  a.strips=[{...rect(0,0,104,104),detail:'grass'}];
  for(const [dx,dz] of sides){
    for(const sign of [-1,1]){
      const span=dx?17:21,offset=sign*(3+span/2);
      const bank=rect(dx*22+dz*offset,dz*22+dx*offset,dx?4:span,dz?4:span);
      a.strips.push({...bank,kind:'moat',detail:'water'});
    }
    a.strips.push({...rect(dx*22,dz*22,dx?4:6,dz?4:6),detail:'boardwalk'});
  }

  // Stagger three rows of solid trunks between the spawn lanes. Keep
  // every pack's full lateral spread clear all the way out of the woods.
  a.props=[];
  for(const [x,z] of [[34,0],[-28,27],[-14,-34]])add('set',x,z,.55,.55,1.8,'archive');
  const step=Math.PI/12;
  for(let i=0;i<24;i++){
    const angle=i*step;
    a.pads.push([46*Math.sin(angle),-46*Math.cos(angle)]);
    for(let row=0;row<3;row++){
      const seed=i*7+row*13,offset=[.28,.71,.46][row]+.06*Math.sin(seed);
      const theta=angle+offset*step,r=41.8+row*3.6+Math.cos(seed*3);
      const size=.53+.09*Math.cos(seed*2);
      a.props.push(add('set',r*Math.sin(theta),-r*Math.cos(theta),size,size,11+2*Math.sin(seed),'tree'));
    }
  }
  return a;
}
