// x,z mark where a customer stands. The clerk and counter are behind that
// point along the negative normal. The desk is solid on every map.
function counter(x,z,dx,dz,name){
  const cx=x-dx*2,cz=z-dz*2,w=dx?2.1:4.5,d=dx?4.5:2.1;
  return {x,z,dx,dz,name,floor:0,
    body:{kind:'vendor',outer:true,h:3.14,bottom:0,x:cx,z:cz,w,d,x0:cx-w/2,x1:cx+w/2,z0:cz-d/2,z1:cz+d/2}};
}
// The radio sits against the south end of the enclosed staircase. The
// shopping marker and recall position are in the aisle in front of it.
export const radioDesk={x:-5.5,z:4.85,w:2.76,d:1.1,h:1.42};
const stores={
  abbey:counter(-7,25,1,0,'Brother Luc'),
  mesa:counter(11,28,-1,0,'Luz'),
  aquarium:counter(7,30,-1,0,'Pearl'),
  evergreen:counter(-6,21,1,0,'Finn'),
  eden:counter(7,34,-1,0,'Iris'),
  fortress:{x:radioDesk.x,z:radioDesk.z+1.8,floor:0,dx:0,dz:1,name:'Supply radio',radio:true},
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
  // No opening through the staircase behind the radio. Allow two players
  // to use the desk from its ends as well as directly from the front.
  if(q.radio)return p.post==null&&!p.held&&!p.shove&&p.z>=radioDesk.z-radioDesk.d/2&&
    Math.hypot(p.x-radioDesk.x,p.z-radioDesk.z)<2.35;
  const x=p.x-q.x,z=p.z-q.z;
  const forward=q.dx*x+q.dz*z,lateral=q.dz*x-q.dx*z;
  return forward>=-.77&&forward<=1.16&&Math.abs(lateral)<1.84;
}
