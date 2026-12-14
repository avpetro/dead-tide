// x,z mark where a customer stands. The clerk and counter are behind that
// point along the negative normal. The desk is solid on every map.
function counter(x,z,dx,dz,name){
  const cx=x-dx*2,cz=z-dz*2,w=dx?2.1:4.5,d=dx?4.5:2.1;
  return {x,z,dx,dz,name,floor:0,
    body:{kind:'vendor',outer:true,h:3.14,bottom:0,x:cx,z:cz,w,d,x0:cx-w/2,x1:cx+w/2,z0:cz-d/2,z1:cz+d/2}};
}
const stores={
  fortress:{x:4,z:-4.8,floor:0,dx:0,dz:1,name:'Supply radio',radio:true},
  ashfield:counter(-12,22,1,0,'June'),
  vesper:counter(-20,21,1,0,'Porter'),
  town:counter(-28,34,1,0,'Mara'),
  pier:counter(21,32,0,-1,'Ellis'),
  blackwater:counter(-36,33,1,0,'Dani')
};
export const storeFor=a=>stores[typeof a==='string'?a:a.id];
export function atStore(p,arena){
  if(!p||p.hp<=0||p.vault||Math.abs(p.y||0)>.06||Math.abs(p.floor||0)>.06)return false;
  const q=storeFor(arena);
  if(!q)return false;
  // x,z point to the walkable spot in front of the radio desk.
  if(q.radio)return p.post==null&&!p.held&&!p.shove&&Math.hypot(p.x-4,p.z+6)<2.35;
  const x=p.x-q.x,z=p.z-q.z;
  const forward=q.dx*x+q.dz*z,lateral=q.dz*x-q.dx*z;
  return forward>=-.77&&forward<=1.16&&Math.abs(lateral)<1.84;
}
