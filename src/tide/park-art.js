import {paving} from 'tide/street-kit.js';
import {PI,H,seed} from 'tide/scenery.js';
import {grove} from 'tide/vegetation.js';
import {entrances} from 'tide/director.js';
import {resort} from 'tide/resort.js';
import {gardens} from 'tide/gardens.js';

const snow=0xe6f2ff,iron=0x1a3b37,wine=0x9b3523,bronze=0xd6af57;
const finishes={
  piste:[0xd4e3f5,'plaster'],planks:[0x90664a,'clapboard'],ice:[0x9eddee,'ice'],
  limestone:[0xf3dfbc,'cement'],mosaic:[0xcee1cb,'pavers']
};
function paths({k,a,materials},ski){
  if(ski){
    const ice=materials.all.ice=materials.all.marble.clone();
    ice.roughness=.21;
  }
  const {plane,box,shade}=k;
  plane(0,-.024,0,240,240,ski?snow:0xb2ce83,ski?'plaster':'turf',0,-H);
  for(const [i,b] of a.strips.entries()){
    const [color,m]=finishes[b.detail],{x,z,w,d}=b;
    const y=-.016+i*.002;
    if(m==='ice')materials.all.ice.userData.waterLevel=y;
    plane(x,y,z,w,d,color,m,0,-H);
    if(b.detail==='piste'){
      for(let j=-4;j<=4;j++)for(const j2 of [-.093,.093]){
        const off=j*1.12+j2;
        plane(x+(w<d?off:0),y+.001,z+(w>d?off:0),w>d?w:.055,w>d?.055:d,0xc2d2e6,'plaster',0,-H);
      }
    }
    if(b.detail==='limestone'||b.detail==='mosaic'){
      for(const j of [-1,1]){
        if(d>w||b.detail==='mosaic')plane(x+j*(w/2-.18),y+.001,z,.22,d,0x506952,'pavers',0,-H);
        if(w>d||b.detail==='mosaic')plane(x,y+.001,z+j*(d/2-.18),w,.21,0x506952,'pavers',0,-H);
      }
    }
  }
  paving(k,a);
  k.flush('Park paths',false);
  for(const b of a.props){
    const {x,z,w,d,h}=b;
    if(b.detail!=='crate')continue;
    shade(x,.01,z,w*1.66,d*1.63,true);
    box(x,h*.5,z,w,h,d,0x98714b,'clapboard');
    for(const j of [-1,1]){
      for(const s of [-1,1])box(x+s*(w*.5-.16),h*.5,z+j*d*.5,.16,h,.064,iron,'trim');
      box(x,.62,z+j*(d*.5+.012),w*.78,.11,.07,0xc3945f,'wood',0,0,j*.42);
    }
    if(ski)box(x,h,z,w+.07,.086,d+.06,snow,'plaster');
  }
}

// Break the boundary at the exact pack entrances. Their numbered warning
// lamps align with the same gate transforms used by the horde director.
function boundary({k,a,light},ski,plants,rand){
  const {box,at,sign,rod,cyl,bulb}=k;
  const gates=entrances(a).gates;
  for(const g of gates)at(g.x,0,g.z,Math.atan2(g.dx,g.dz),()=>{
    const h=ski?3.45:3.73;
    for(const s of [-1,1]){
      box(s*2.51,h*.5,0,.41,h,.46,ski?0x714733:iron,ski?'wood':'trim');
      box(s*1.26,h,0,.21,.24,.27,0xff5523,'glow');
      rod([s*2.51,h-1.13,0],[s*1.63,h-.22,0],.087,ski?0x703c23:bronze,'trim');
    }
    box(0,h-.18,0,5.74,.42,.53,ski?wine:iron,'trim');
    sign(g.name.toUpperCase(),0,h-.17,.272,3.12,.382,ski?'#8c3227':'#144639','#fff4ca','Cond');
    if(ski)box(0,h+.08,0,5.83,.17,.66,snow,'plaster');
    light.lamp(0,h-.5,.4,4,0xff9f67,1.65);
  });
  for(let side=0;side<4;side++){
    const angle=side*H,sx=Math.round(Math.sin(angle)),sz=Math.round(Math.cos(angle));
    const gatesAt=gates.filter(g=>g.dx===sx&&g.dz===sz).map(g=>g.x*sz-g.z*sx).sort((a,b)=>a-b);
    at(0,0,0,angle,()=>{
      let left=-51.5;
      for(const stop of [...gatesAt,54]){
        const right=stop-2.5,x=.5*(left+right),w=right-left;
        if(w>.02){
          if(ski){
            for(const y of [.55,1.37])box(x,y,-51.36,w,.24,.17,0x724938,'wood');
            for(let u=left;u<=right;u+=2)box(u,.89,-51.41,.19,1.88,.23,0x643820,'wood');
            bulb(x,-.38,-52.32,w*.58,1.58,2,snow,'plaster');
          }else{
            box(x,.5,-51.39,w,1.1,.47,0xc9b382,'brick');
            box(x,1.06,-51.39,w,.16,.62,0xede2cd,'cement');
            box(x,2.43,-51.39,w,.095,.17,iron);
            for(let j=left;j<right;j+=.44)cyl(j,1.97,-51.39,.035,1.78,iron,'trim',5);
          }
        }
        left=stop+2.5;
      }
    });
    for(let j=0;j<42;j++){
      const u=rand()*138-69,v=-58-rand()*18;
      plants.tree(sz*u+sx*v,sz*v-sx*u,.73+rand()*.95,true,false,ski?'fir':j%3?'oak':'elm');
    }
  }
  k.flush('Tree line');
}

export function parkArt(ctx){
  const {k,a}=ctx,ski=a.id==='evergreen',rand=seed(ski?46122:24587);
  const plants=grove(k,rand,a.houses);
  paths(ctx,ski);
  boundary(ctx,ski,plants,rand);
  const animate=ski?resort(ctx,plants,rand):gardens(ctx,plants,rand);
  k.flush(a.name);
  return animate;
}

// Flushed into each destructible building so the eaves, fixtures and lettering
// disappear with the building they belong to.
export function parkFront({a,k,light},h){
  const ski=a.id==='evergreen';
  const {at,box,rod,sign,bulb}=k;
  at(h.x-h.sx*h.w/2,0,h.z,-h.sx*H,()=>{
    for(const y of [3.69,7.68]){
      box(0,y,.28,h.d+.43,.24,.54,ski?0x4a271a:iron,'trim');
      box(0,y+.15,.37,h.d+.52,.11,.47,ski?snow:bronze,ski?'plaster':'brass');
    }
    const name=h.name.toUpperCase(),width=Math.min(8.3,name.length*.47+1.5);
    box(0,7.72,.6,width+.14,1.17,.19,ski?0x583020:iron,'trim');
    sign(name,0,7.72,.702,width,1.07,ski?'#712f21':'#165545',ski?'#fff1c9':'#ffe4a1',ski?'Cond':'serif');
    if(ski)for(let j=0;j<3;j++){
      let last;
      for(let i=0;i<=10;i++){
        const x=h.d*((j+i*.1)/3-.5),y=3.68-.42*Math.sin(PI*i*.1),pt=[x,y,.57];
        if(last)rod(last,pt,.022,iron,'trim');
        last=pt;
        bulb(x,y-.074,.57,.061,.091,.061,i%3?0xffbe58:0xff6428,'glow',0,0,0,6);
        if(i===5)light.lamp(x,y-.2,.7,4.6,0xffac57,2.1);
      }
    }
  });
}
