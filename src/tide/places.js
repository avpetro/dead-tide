// The floor plans below are also the source of the render meshes, navigation,
// acoustic zones, tactical maps and wall damage. +u is away from the street
// (or atrium) and +v runs along the frontage, in metres.
import {storeFor} from 'tide/stores.js';

const storey=3.8;
const bounds=(x0,x1,z0,z1)=>({x0,x1,z0,z1,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0});
export const local=(h,u,v)=>({x:(h.sx>0?h.x0:h.x1)+h.sx*u,z:(h.sz>0?h.z0:h.z1)+h.sz*v});

export function groundPlan(id){
  const blocks=[storeFor(id).body].filter(Boolean),stations=[],houses=[],pads=[];
  const layout={blocks,stations,houses,pads};
  function add(kind,x,z,w,d,h,detail){
    const obj={...bounds(x-w/2,x+w/2,z-d/2,z+d/2),kind,h,bottom:0,detail,outer:true};
    blocks.push(obj);
    return obj;
  }
  function station(id,x,z,floor=0){
    stations.push({id,x,z,floor,cost:id==='forge'?450:80});
  }
  function building(name,x0,x1,z0,z1,sx,sz,ax,az,direction=1,width=2.76,length=6.8){
    const style=houses.length;
    const b={...bounds(x0,x1,z0,z1),outer:true,skin:style,style,name,sx,sz,
      index:style,wings:[],doors:[],windows:[],passages:[],pieces:[],ax,az};
    const {w,d}=b,at=(u,v)=>local(b,u,v);
    function rect(u0,u1,v0,v1){
      const p=at(u0,v0),q=at(u1,v1);
      return bounds(Math.min(p.x,q.x),Math.max(p.x,q.x),Math.min(p.z,q.z),Math.max(p.z,q.z));
    }
    function part(kind,a,c,e,f,h=storey,bottom=0,opts={}){
      if(c-a<.005||f-e<.005)throw Error(name+' has an invalid '+kind+' span '+[a,c,e,f]);
      const piece={...rect(a,c,e,f),kind,h,bottom,outer:true,house:style,part:b.pieces.length,...opts};
      blocks.push(piece);b.pieces.push(piece);
      return piece;
    }
    const end=ax+width,top=az+length;
    b.stair={...rect(ax,end,az,top),dir:sz*direction};
    for(const [l,r] of [[ax-.2,ax],[end,end+.2]]){
      part('stairwall',l,r,az,top);
      part('stairrail',l,r,az,top,1.02,storey);
    }
    const tail=[az-.2,az],head=[top,top+.2];
    part('stairwall',ax,end,...(direction===1?head:tail));
    part('stairrail',ax,end,...(direction===1?tail:head),1.02,storey);
    // Openings are [centre, width, boarded/rail]. The same gap object
    // drives storefront trim, vaults, climber attacks and defensive wire.
    function run(vertical,line,start,finish,holes,floor=0,out=0){
      const t=out?.17:.112,normal=out||1;
      const dx=vertical?normal*sx:0,dz=vertical?0:normal*sz;
      const segment=(kind,a,z,h=storey,y=floor,rail=false)=>{
        const span=vertical?[line-t,line+t,a,z]:[a,z,line-t,line+t];
        return part(kind,...span,h,y,{dx,dz,rail});
      };
      let prev=start;
      for(const [m,span,option] of holes){
        const a=m-span*.5,c=m+span*.5;
        if(a<prev-.001||c>finish+.001)throw Error(name+' invalid doorway '+[m,a,c,prev,finish]);
        if(a-prev>.001)segment(out?'wall':'partition',prev,a);
        const gap={...(vertical?at(line,m):at(m,line)),width:span,dx,dz,floor,
          board:option===true,front:vertical&&out===-1,rail:option==='rail',bridge:option==='bridge'};
        if(floor&&out&&!gap.bridge){
          segment('sill',a,c,.83,floor,gap.rail);
          if(!gap.rail)segment('lintel',a,c,.57,7.03);
          b.windows.push(gap);
        }else{
          segment(out?'lintel':'transom',a,c,.6,floor+3.2);
          if(option===true)segment('barricade',a,c,1.18);
          (out&&!gap.bridge?b.doors:b.passages).push(gap);
        }
        prev=c;
      }
      if(finish-prev>.001)segment(out?'wall':'partition',prev,finish);
    }
    function face(side,doors,windows){
      const vertical=side==='front'||side==='back',out=side==='front'||side==='north'?-1:1;
      const line=out===1?(vertical?w:d)-.17:.17,start=vertical?0:.34,finish=vertical?d:w-.34;
      run(vertical,line,start,finish,doors,0,out);
      run(vertical,line,start,finish,windows,storey,out);
    }
    function prop(detail,x,z,w,d,y=0,h=1.1,dir=0){
      return part('furniture',x-w/2,x+w/2,z-d/2,z+d/2,h,y,{detail,dir});
    }
    function ammo(u,v,y=0){const p=at(u,v);station('ammo',p.x,p.z,y)}
    function clue(u,v,title){layout.surfaceFind={...at(u,v),floor:storey,building:name,name:title}}
    houses.push(b);
    return {b,w,d,face,run,prop,ammo,clue};
  }
  // Freestanding one-storey shelter. Apertures line up with all four paths.
  function hall(name,x,z,w,d,span,height){
    const h=layout.hall={...bounds(x-w/2,x+w/2,z-d/2,z+d/2),name,doors:[],pieces:[]};
    for(const dx of [-1,0,1])for(const dz of [-1,0,1]){
      if(Math.abs(dx)+Math.abs(dz)!==1)continue;
      const cx=x+dx*(w*.5-.25),cz=z+dz*(d*.5-.25),width=dx?span:span+1.3;
      h.doors.push({x:cx,z:cz,dx,dz,width});
      const length=((dx?d:w)-(dx?0:1)-width)/2;
      for(const sign of [-1,1]){
        const t=sign*(width+length)*.5;
        h.pieces.push(add('pavilion',cx+t*dz,cz+t*dx,dx?.5:length,dz?.5:length,height));
      }
    }
    layout.goal=[x,z];
  }
  return {layout,add,station,building,hall};
}

// An annex shares a doorway with the original ground floor. Local U runs
// out from the existing wall, V along it. One set of edges drives the
// meshes, collision, building damage, map, and the walkable roof above.
export function annex(layout,owner,entry,name,span,length,offset,side,height=2.9){
  const home=layout.houses[owner],door=home.doors[entry],{x,z,dx,dz}=door;
  const pos=(u,v)=>({x:x+dx*(u+.17)+dz*(v+offset),z:z+dz*(u+.17)+dx*(v+offset)});
  function box(a,b,c,d){
    const l=pos(a,c),r=pos(b,d);
    return bounds(Math.min(l.x,r.x),Math.max(l.x,r.x),Math.min(l.z,r.z),Math.max(l.z,r.z));
  }
  const wing=home.wings.length,half=span*.5;
  const room={...box(0,length,-half,half),dx,dz,name,house:owner,wing,kind:'wing',h:height,
    climb:true,doors:[],pieces:[]};
  home.wings.push(room);
  door.covered=true;
  function edge(outer,k,start,end,centre,width){
    const line=outer?length-.12:k*(half-.12);
    const nx=outer?dx:dz*k,nz=outer?dz:dx*k;
    function strip(a,b,bottom=0){
      if(b-a<.025)return;
      const dims=outer?box(line-.12,line+.12,a,b):box(a,b,line-.12,line+.12);
      const block={...dims,dx:nx,dz:nz,h:height-.16-bottom,bottom,outer:true,kind:bottom?'lintel':'wall',
        house:owner,wing,part:home.pieces.length,climb:true};
      room.pieces.push(block);home.pieces.push(block);layout.blocks.push(block);
    }
    if(!width){strip(start,end);return}
    const l=centre-width/2,r=centre+width/2;
    room.doors.push({...(outer?pos(line,centre):pos(centre,line)),floor:0,dx:nx,dz:nz,width});
    strip(start,l);strip(l,r,2.29);strip(r,end);
  }
  const opening=Math.min(3.6,span*.44);
  edge(true,1,-half,half,side*Math.min(span*.19,half-opening*.5-.4),opening);
  for(const k of [-1,1]){
    const end=length-.24;
    edge(false,k,0,end,end*.5,k===side||!side?Math.min(2.62,end-.72):0);
  }
  return room;
}
