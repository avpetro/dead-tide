// One single-storey landmark in each district. Visuals, map, obstacles and
// simulated cover share these dimensions. Units are metres in world space.
export function placeHall(id,{blocks}){
  const town=id==='town',pier=id==='pier';
  const [name,x,z,w,d]=town?['Transit Depot',18,-36,22,18]:
    pier?['Fish Auction',37,-34,19,17]:['Intake Works',0,0,19,18];
  const pieces=[],doors=[];
  function box(kind,X,Z,W,D,h,bottom=0){
    const p={kind,x:x+X,z:z+Z,w:W,d:D,h,bottom,outer:true,localX:X,localZ:Z,
      x0:x+X-W/2,x1:x+X+W/2,z0:z+Z-D/2,z1:z+Z+D/2};
    pieces.push(p);blocks.push(p);
  }
  if(town){
    // A through lane, a stalled municipal coach and a waiting platform.
    for(const side of [-1,1]){
      const edge=8.8*side;
      for(const x of [-10.75,-3,2.36,10.75])box('post',x,edge,.38,.38,5.12);
      box('girder',0,edge,21.84,.46,1,4.12);
      doors.push({x,z:z+edge,dx:0,dz:side},{x:x-6.8,z:z+edge,dx:0,dz:side});
      for(const k of [-1,1])box('depotWall',10.75*side,5.24*k,.4,6.86,5.1);
      box('girder',10.75*side,0,.42,3.62,1.56,3.54);
      doors.push({x:x+10.75*side,z,dx:side,dz:0});
      box('bench',-6.87,side*3.75,3.6,.83,1.02);
    }
    box('coach',4.46,0,2.68,11.7,3.23);
    box('luggage',-3.45,-4.95,1.06,1.56,.89);
    box('ticket',-8.92,6.54,2.96,1.5,2.94);
  }else if(pier){
    for(const side of [-1,1]){
      for(let i=-2;i<=2;i++)box('arcade',9.25*side,4*i,.46,.46,5.8);
      box('auction',side*3.92,-side*3.6,4.62,1.55,1.15);
      box('auction',side*2.5,-side*6,3.35,1.22,1.04);
      doors.push({x,z:z+8*side,dx:0,dz:side});
    }
    box('auction',.29,.33,1.25,3,1.1);
  }else{
    for(const side of [-1,1]){
      for(const i of [-1,0,1])box('arcade',side*8.75,i*8.23,.8,.8,6.2);
      box('grille',side*8.75,side*4.1,.36,7.46,4.65);
      box('grille',side*5.08,8.23*side,6.72,.35,4.65);
      box('vat',side*4.3,-side*3.05,2.48,2.48,2.34);
      doors.push({x,z:z+8.23*side,dx:0,dz:side},{x:x+8.75*side,z:z-4*side,dx:side,dz:0});
    }
  }
  return {name,x,z,w,d,x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,pieces,doors};
}
