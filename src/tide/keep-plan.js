// One fortified hall, with no secondary buildings, evacuation route or
// underground entrances. The forest is the sole source of attack waves.
import {innerBank,outerBank,deckWidth} from 'tide/moat.js';
import {groundPlan} from 'tide/places.js';
import {radioDesk} from 'tide/stores.js';
import {roofHeight} from 'tide/roofs.js';

const upper=3.8;
const sides=[[0,-1],[1,0],[0,1],[-1,0]];
function rect(x,z,w,d){
  return {x,z,w,d,x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2};
}

// Keep the same concrete treads and stepped masonry in the renderer and
// the 3D collision survey. Walking still uses a smooth ramp and side rails.
function stairs(b){
  const s=b.stair,count=20,depth=s.d/count;
  s.steps=[];s.curbs=[];
  for(let i=0;i<count;i++){
    const h=(i+1)*upper/count;
    s.steps.push({...rect(s.x,s.z0+(i+.5)*depth,s.w,depth),bottom:0,h});
  }
  for(const wall of b.pieces){
    if(wall.kind!=='stairwall'||wall.w>wall.d)continue;
    wall.walkOnly=true;
    for(let i=1;i<count;i+=2){
      const rise=s.steps[i].h;
      s.curbs.push({...rect(wall.x,s.z0+i*depth,wall.w,2*depth),
        bottom:0,h:i===count-1?rise-.08:rise,rise});
    }
  }
  return [...s.steps,...s.curbs];
}

// Workstations follow existing walls, leaving the entire east aisle clear.
function interiors({b,prop}){
  const local=v=>v+13,edge=12.66;
  b.rooms=[];
  function zone(name,floor,x0,x1,z0,z1){
    b.rooms.push({...rect((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0),name,floor});
  }
  zone('Stores',0,-edge,-3,-edge,-6.8);
  zone('Radio desk',0,radioDesk.x-2.35,radioDesk.x+2.35,4.3,8.0);
  zone('Switchboard',0,3,edge,-edge,-8);
  zone('Workshop',0,3,edge,8,edge);
  zone('Roof access',upper,3,7,-7,-3);
  zone('Gallery',upper,3,edge,3,edge);

  const fit=(detail,x,z,w,d,h,dir)=>prop(detail,local(x),local(z),w,d,0,h,dir);
  fit('rack',-7.8,-12.08,3.1,.96,1.92,0);
  fit('desk',7.5,12,3.3,1.08,1.1,2);
  fit('storage',6.6,-12,3.2,1.06,1.53,0);
}

export function keepPlan(){
  const {layout:a,add,building,station}=groundPlan('fortress');
  const home=building('Blackpine Station',-13,13,-13,13,1,1,6,9,1,3,8);
  const {b,face}=home;
  a.hall=b;
  a.lids=stairs(b);
  a.goal=[0,2];
  a.bridges=[];a.openings=[];a.breaches=[];a.streetFinds=[];
  a.starts=[[0,4.5],[-2,5],[2,5],[-1.4,7],[1.4,7]];
  for(const side of ['north','south','front','back']){
    face(side,[[13,3.8,true]],[[6.4,3.2],[13,3.2],[19.6,3.2]]);
  }
  // A closed drawbridge must fill the opening right up to the lintel.
  const clearance=3.55;
  for(const piece of b.pieces){
    if(piece.kind==='barricade'){
      piece.openInitially=true;
      piece.h=clearance;
    }
    if(piece.kind==='lintel'&&piece.bottom<upper){
      piece.bottom=clearance;
      piece.h=upper-clearance;
    }
  }
  interiors(home);
  add('relay',0,0,2.2,2.2,2.2,'generator');
  const {x,z,w,d,h}=radioDesk;
  add('radio',x,z,w,d,h,'radio');
  station('ammo',-9,-9);
  station('ammo',7,7,upper);
  a.alarm={name:'Station bell',cue:'chapel',x:9.14,z:-12,target:{x:0,z:-18}};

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
  // The four drawbridges meet fixed timber decks. Water stays passable
  // between them. Give each corner to just one bank on the tactical map.
  const inner=innerBank,outer=outerBank,width=deckWidth,depth=outer-inner,mid=(outer+inner)/2;
  a.strips=[{...rect(0,0,104,104),detail:'grass'}];
  for(const [dx,dz] of sides){
    for(const sign of [-1,1]){
      const span=(dx?inner:outer)-width/2,offset=sign*(width+span)/2;
      const bank=rect(dx*mid+dz*offset,dz*mid+dx*offset,dx?depth:span,dz?depth:span);
      a.strips.push({...bank,kind:'moat',detail:'water'});
    }
    a.strips.push({...rect(dx*mid,dz*mid,dx?depth:width,dz?depth:width),detail:'boardwalk'});
  }

  // Stagger three rows of solid trunks between the spawn lanes. Keep
  // every pack's full lateral spread clear all the way out of the woods.
  a.props=[];
  for(const [x,z] of [[34,0],[-28,27],[-14,-34]])add('set',x,z,.55,.55,1.8,'archive');
  const step=Math.PI/12,radius=49.5; // front of the pack enters up to 1.8 m farther out
  for(let i=0;i<24;i++){
    const angle=i*step;
    a.pads.push([radius*Math.sin(angle),-radius*Math.cos(angle)]);
    for(let row=0;row<3;row++){
      const seed=i*7+row*13,offset=[.28,.71,.46][row]+.06*Math.sin(seed);
      const theta=angle+offset*step,r=45.5+row*2.5+Math.cos(seed*3);
      const size=.53+.09*Math.cos(seed*2);
      a.props.push(add('set',r*Math.sin(theta),-r*Math.cos(theta),size,size,11+2*Math.sin(seed),'tree'));
    }
  }
  return a;
}
