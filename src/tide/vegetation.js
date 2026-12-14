// The crown cards use real cutout leaf clusters from the same species as
// the close branches. Branch bends are seeded so visual cover is repeatable.
import {PI,TAU,H,seed} from 'tide/scenery.js';
import {plant,livingSpace,treeColor} from 'tide/botany.js';

export function grove(k,random=seed(7245),houses=[]){
  const {plane,shade,cyl}=k;
  const lots=houses.flatMap(h=>[h,...(h.wings||[])]);
  function shoot(x,y,z,size=1){
    const ix=random()*4|0,iy=random()*3|0;
    for(let i=0;i<2;i++)plane(x,y+.23*size,z,.81*size,.553*size,0xc3cc83,'shoot',random()*PI,.25*random()-.09,random()*.3-.15,[ix*.25,iy/3,.25,.327]);
  }
  function tree(x,z,s=1,far=false,dead=false,type='oak'){
    const name=dead?'snag':type==='lace'?'elm':type==='leaf'?'oak':type;
    const species=name+(far&&!dead?'-far':'');
    const space=far?null:livingSpace(x,z,lots);
    const tint=treeColor(random,name!=='cypress'&&name!=='fir'&&random()<.14);
    plant(k,species,x,0,z,s*(.86+random()*.24),s,random()*TAU,tint,space);
    if(!far){
      shade(x,.011,z,2.55*s,2.38*s);
      shade(x,.014,z,1.44*s,1.31*s);
      if(name!=='cypress'&&!dead){
        for(let j=0;j<10;j++){
          const a=j*TAU/10,l=s*(.45+random()*.73);
          plane(x+Math.sin(a)*l,.006+.0007*j,z+Math.cos(a)*l,.119,.151,
            0x9d652e,'ivy',a,-H,0,[.027,.663,.164,.292]);
        }
      }
    }
  }
  function hedge(x,y,z,s=1){
    shade(x,y+.022,z,1.12*s,.98*s);
    for(let j=0;j<5;j++){
      const a=TAU*j/5;
      plane(x+.22*s*Math.cos(a),y+.56*s,z+.22*s*Math.sin(a),1.37*s,1.32*s,
        treeColor(random),'canopy',-a,.28,j*.31-.67,[j%2*.5,0,.5,.5]);
    }
  }
  function palm(x,z,s=1,pot=true,y=.033){
    if(pot){
      shade(x,y+.008,z,2.52*s,2.3*s);
      cyl(x,y+.43*s,z,.468*s,.87*s,0x643426,'leather',16,1.37);
      cyl(x,y+.835*s,z,.685*s,.141*s,0x9b672d,'brass',16,.97);
      cyl(x,y+.908*s,z,.601*s,.028*s,0x251b13,'paint',16);
    }
    plant(k,'palm',x,y+(pot?.83:0)*s,z,s*.94,s,TAU*random(),treeColor(random));
  }
  return {tree,shoot,hedge,palm};
}

export function verges(k,a){
  const random=seed(2901),{shoot,tree,hedge}=grove(k,random,a.houses);
  const lots=[...a.houses,a.hall,...a.ramps];
  const inGrass=(x,z,r=.25)=>Math.abs(x)>7.89&&Math.abs(z+19.79)>3.43&&Math.abs(z-9.12)>3.35&&
    !lots.some(b=>x>b.x0-r&&x<b.x1+r&&z>b.z0-r&&z<b.z1+r)&&
    !a.houses.some(b=>b.doors.some(q=>{
      const span=q.front&&!q.board?Math.min(q.width+2.77,b.d*.42):q.width;
      return q.dx?Math.abs(z-q.z)<span*.5+r&&Math.abs(x-q.x)<3.3+r:
        Math.abs(x-q.x)<span*.5+r&&Math.abs(z-q.z)<2.7+r;
    }));
  for(const b of a.blocks)if(b.detail==='tree'){
    tree(b.x,b.z,.872+random()*.446,false,b.z===-31.8,random()>.13?'leaf':'lace');
  }
  k.flush('Canopy');
  for(const x of [-1,1])for(let j=0;j<13;j++){
    const z=-62+j*10.45+random()*5;
    tree((61+random()*9)*x,z,1.21+random()*.72,true,j===3);
    tree(z,(64+random()*13)*x,1.04+random()*.84,true,false);
  }
  k.flush('Distant tree line',false);
  for(const h of a.houses){
    for(let z=h.z0+.8;z<h.z1-.5;z+=1.22){
      const x=(h.sx>0?h.x0:h.x1)-h.sx*.831;
      if(inGrass(x,z,.81)&&random()>.23)hedge(x,.02,z,.63+random()*.58);
    }
    for(const j of [-1,1])for(let i=0;i<2;i++){
      const x=h.x+(random()-.5)*h.w,z=(j<0?h.z0:h.z1)+j*.852;
      if(inGrass(x,z,.82))hedge(x,.014,z,.55+random()*.64);
    }
  }
  for(let i=0;i<4600;i++){
    const x=(random()-.5)*103,z=(random()-.5)*103;
    if(!inGrass(x,z))continue;
    shoot(x,-.027,z,random()*.93+.271);
    if(i%5===0&&Math.abs(x)<12.75)for(let j=0;j<3;j++){
      const v=x+random()*.459,u=z+random()*.453;
      k.cyl(v,.212,u,.008,.423,0x87914e,'paint',4);
      k.bulb(v,.428,u,.057,.032,.057,i%3?0xe9c44b:0xf4eaca,'paint',0,0,0,5);
    }
  }
  k.flush('Verge detail',false);
}
