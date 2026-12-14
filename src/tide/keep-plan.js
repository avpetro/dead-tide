// One fortified hall, with no secondary buildings, evacuation route or
// underground entrances. The forest is the sole source of attack waves.
import {groundPlan} from 'tide/places.js';
import {roofHeight} from 'tide/roofs.js';

const upper=3.8;
const sides=[[0,-1],[1,0],[0,1],[-1,0]];
function rect(x,z,w,d){
  return {x,z,w,d,x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2};
}

export function keepPlan(){
  const {layout:a,add,building,station}=groundPlan('fortress');
  const {b,face}=building('Blackpine Keep',-15,15,-15,15,1,1,8,11,1,3,8);
  a.hall=b;
  a.goal=[0,2];
  a.bridges=[];a.openings=[];a.breaches=[];a.streetFinds=[];
  a.starts=[[0,4.5],[-2,5],[2,5],[-1.4,7],[1.4,7]];
  for(const side of ['north','south','front','back']){
    // East and west have repairable entry barriers. Each floor above
    // has three unobstructed sills per side, including over the doors.
    face(side,[[15,3.8,side==='front'||side==='back']],[[7,3.2],[15,3.2],[23,3.2]]);
  }
  add('relay',0,0,2.2,2.2,2.2,'generator');
  add('radio',4,-6,1.25,.95,1.1,'radio');
  station('ammo',-10,-9);
  station('ammo',7,7,upper);
  station('forge',-9.5,8);
  a.alarm={name:'Keep bell',cue:'chapel',x:10,z:-10,target:{x:0,z:-18}};

  // Both the simulation and the tower silhouettes use these footprints.
  // Collision is sliced by floor, including the four roof projections.
  b.towers=[];
  for(const x of [-14,14])for(const z of [-14,14]){
    const tower={...rect(x,z,4.2,4.2),kind:'tower',outer:true,house:b.index};
    a.blocks.push({...tower,bottom:0,h:upper},{...tower,bottom:upper,h:roofHeight-upper});
    b.towers.push({...tower,bottom:roofHeight,h:4.6});
  }
  b.hatch={...rect(5,-5,2,2),floor:upper};
  // Leave the roof clear between the corner towers and ladder landings.
  b.roofAccess=sides.map(([dx,dz])=>{
    const x=dx*15+dz*4,z=dz*15+dx*4;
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
