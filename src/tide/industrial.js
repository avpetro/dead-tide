// The yard offices and generator annexes use the same 3.8 m floor and stair
// profile as Old Town. Both simulation and rendering use these exact openings.
const sites={
  pier:[
    ['Customs',-20.6,-6.8,-25,-11],
    ['Dispatch',16.55,25,-5.5,9]
  ],
  blackwater:[
    ['Pump Control',-25,-14,-19,-4.75],
    ['Relay Hall',14,25,4.75,19]
  ]
};
export function addBuildings(id,layout){
  if(!sites[id])return;
  const {blocks,stations}=layout;
  const houses=layout.houses=[];
  for(const [skin,[name,x0,x1,z0,z1]] of sites[id].entries()){
    // Carve a walking lane around each building. Preserve the original arrays
    // because both map renderers iterate the same lists as the simulation.
    for(let i=blocks.length-1;i>=0;i--){
      const b=blocks[i];
      if(b.x1>x0-.86&&b.x0<x1+.86&&b.z1>z0-.86&&b.z0<z1+.86)blocks.splice(i,1);
    }
    const w=x1-x0,d=z1-z0,s=skin?1:-1;
    const pt=(u,v)=>({x:(s>0?x0:x1)+s*u,z:(s>0?z0:z1)+s*v});
    function rect(a,b,c,e){
      const p=pt(a,c),q=pt(b,e);
      return {x0:Math.min(p.x,q.x),x1:Math.max(p.x,q.x),z0:Math.min(p.z,q.z),z1:Math.max(p.z,q.z)};
    }
    const low=(d-6.6)/2,high=low+6.6,left=w-3.62,right=w-.86;
    const stair={...rect(left,right,low,high),dir:s};
    const h={name,x0,x1,z0,z1,skin,stair,doors:[],windows:[],parts:[]};
    houses.push(h);
    function add(kind,a,b,c,e,height=3.8,bottom=0){
      const box={kind,...pt((a+b)/2,(c+e)/2),...rect(a,b,c,e),w:b-a,d:e-c,h:height,bottom,skin};
      blocks.push(box);h.parts.push(box);
    }
    // Two doors face the central lanes. The end doors and the outer stair
    // entrance keep the building open to both flanking routes.
    function facade(vertical,side,doors,windows){
      const len=vertical?d:w,edge=side<0?0:(vertical?w:d)-.34;
      const build=(kind,a,b,height,bottom)=>vertical?
        add(kind,edge,edge+.34,a,b,height,bottom):add(kind,a,b,edge,edge+.34,height,bottom);
      for(const floor of [0,3.8]){
        let start=vertical?0:.34;
        for(const [mid,width] of floor?windows:doors){
          const a=mid-width*.5,b=mid+width*.5;
          build('wall',start,a,3.8,floor);
          const p=vertical?pt(edge+.17,mid):pt(mid,edge+.17);
          const gap={...p,width,dx:vertical?side*s:0,dz:vertical?0:side*s};
          if(floor){
            build('sill',a,b,.83,3.8);
            build('lintel',a,b,.56,7.04);
            h.windows.push(gap);
          }else{
            h.doors.push(gap);
            build('lintel',a,b,.6,3.2);
          }
          start=b;
        }
        build('wall',start,vertical?len:len-.34,3.8,floor);
      }
    }
    facade(true,-1,[[3.72,3.05],[d-3.72,3.05]],[[2.55,3.14],[d*.5,3.45],[d-2.55,3.14]]);
    facade(true,1,[[2.04,2.6]],[[2.04,2.52],[d-2.04,2.52]]);
    const axis=(left-.18)*.5+.14;
    for(const sign of [-1,1])facade(false,sign,[[axis,3]],[[Math.min(axis,3.4),3.24],[w-2.25,2.7]]);
    for(const [a,b] of [[left-.2,left],[right,w-.34]]){
      add('stairwall',a,b,low,high);
      add('stairrail',a,b,low,high,1.04,3.8);
    }
    add('stairwall',left,right,high,high+.17);
    add('stairrail',left,right,low-.17,low,1.04,3.8);
    // Cover splits the centre aisle into two loops on each floor.
    add('counter',axis-.61,axis+.61,d*.5-1.36,d*.5+1.36,1.03);
    add('desk',axis-.53,axis+.53,d*.5-1.22,d*.5+1.22,.95,3.8);
    stations.push({...pt(left-1.4,3.28),floor:3.8,id:'ammo',cost:80});
  }
  if(id==='pier'){
    const forge=stations.find(p=>p.id==='forge'&&p.x<0);
    Object.assign(forge,{x:-14.6,z:-20});
    Object.assign(stations.find(p=>p.id==='ammo'&&p.x>20),{x:18.08,z:7.22});
    Object.assign(stations.find(p=>p.id==='ranger'),{x:18,z:-3.85});
  }
}
