// The crown cards use real cutout leaf clusters from the same species as
// the close branches. Branch bends are seeded so visual cover is repeatable.
import {PI,TAU,H,seed} from 'tide/scenery.js';

export function grove(k,random=seed(7245),houses=[]){
  // Bound each cluster by the nearest façade. A card that reaches through
  // a window from outside is especially distracting while climbing up.
  function clearance(x,z){
    let nearest=Infinity;
    for(const b of houses){
      const dx=Math.max(0,b.x0-x,x-b.x1),dz=Math.max(0,b.z0-z,z-b.z1);
      nearest=Math.min(nearest,dx*dx+dz*dz);
    }
    return Math.sqrt(nearest);
  }
  const {rod,box,plane,shade,cyl,bulb,at}=k;
  const shades=[0x91b45e,0xa5ba71,0xb3bf7a,0x72894d,0xa9c66f,0x7ea456,0xd1c371];
  const color=()=>shades[Math.floor(random()*shades.length)];
  function shoot(x,y,z,size=1){
    const ix=random()*4|0,iy=random()*3|0;
    for(let i=0;i<2;i++)plane(x,y+.23*size,z,.81*size,.553*size,0xc3cc83,'shoot',random()*PI,.25*random()-.09,random()*.3-.15,[ix*.25,iy/3,.25,.327]);
  }
  function crown(x,y,z,size,m='leaf',far=false){
    const count=far?6:10;
    for(let j=0;j<count;j++){
      const a=j*2.399963,span=size*(.66+random()*.45),r=size*Math.sqrt(random())*.42;
      const dy=(random()-.51)*size*.63;
      const u=x+r*Math.cos(a),v=z+r*Math.sin(a),s=Math.min(span,(clearance(u,v)-.25)*1.2);
      const tint=dy<-.14?0x79905a:color(),tilt=(random()-.56)*2.58,spin=random()*TAU;
      if(s>.346)plane(u,y+dy,v,s*1.11,s*1.17,tint,m,a+1.26,tilt,spin,
        m==='leaf'?undefined:[.04,.023,.89,.954]);
    }
  }
  function tree(x,z,s=1,far=false,dead=false,type='leaf'){
    const b=0x978576;
    const dx=(random()-.5)*1.16,dz=(random()-.5)*1.08;
    const a=[x,-.144,z],base=[x+.14*dx,s*1.55,z+.1*dz],fork=[x+.57*dx,s*3.52,z+.51*dz],end=[x+dx,s*6.44,z+dz];
    rod(a,base,.394*s,b,'bark',.694,10);
    rod(base,fork,.289*s,b,'bark',.68,10);rod(fork,end,.209*s,b,'bark',.53,8);
    if(!far){
      for(let j=0;j<5;j++){
        const theta=j*1.256+random()*.48;
        rod([x,.491,z],[x+.97*s*Math.cos(theta),.012,z+.97*s*Math.sin(theta)],.183*s,b,'bark',.1,6);
      }
      // Uneven organic rings of leaf litter under each mature tree.
      for(let j=0;j<12;j++){
        const a=j*TAU/12,l=.39+s*.26,dx=Math.sin(a)*l,dz=Math.cos(a)*l;
        plane(x+dx,-.021+.0021*j,z+dz,1.23*s,.84*s,0xb39658,'mulch',a,-H);
      }
      shade(x,.011,z,3.86*s,3.33*s);
      shade(x-.22,.01,z-.27,2.71*s,2.48*s);
      for(let j=0;j<14;j++){
        const a=random()*TAU,r=.41+random()*.72;
        shoot(x+r*Math.cos(a),-.061,z+r*Math.sin(a),.52+random()*.94);
      }
    }
    function trim(p){
      if(far)return;
      for(const h of houses){
        if(p[0]<h.x0-.55||p[0]>h.x1+.55||p[2]<h.z0-.55||p[2]>h.z1+.55)continue;
        if(x<h.x0-.55)p[0]=h.x0-.55;
        else if(x>h.x1+.55)p[0]=h.x1+.55;
        else if(z<h.z0-.55)p[2]=h.z0-.55;
        else if(z>h.z1+.55)p[2]=h.z1+.55;
      }
    }
    const n=far?6:12;
    for(let j=0;j<n;j++){
      const theta=j*2.4+random()*.34,level=j/n,cs=Math.cos(theta),sn=Math.sin(theta);
      const r=(1.5+random()*1.74)*(1-.44*level)*s;
      const start=fork.map((v,i)=>v+(end[i]-v)*level);
      const q=[start[0]+r*.54*cs,start[1]+(.48+random()*1.03)*s,start[2]+r*.54*sn];
      const f=[start[0]+r*cs,q[1]+(.48+random()*1.52)*s,start[2]+r*sn];
      trim(q);trim(f);
      const radius=s*(.128-level*.067);
      rod(start,q,radius,b,'bark',.62,6);rod(q,f,radius*.66,b,'bark',.258,5);
      if(!dead)crown(...f,(2.31+random()*1.17)*s,type,far);
      if(!far){
        for(const a of [theta-1,theta+1.29]){
          const v=[q[0]+s*1.37*Math.cos(a),q[1]+s*(.7+random()*.99),q[2]+s*1.37*Math.sin(a)];
          trim(v);rod(q,v,radius*.49,b,'bark',.19,5);
          if(!dead)crown(...v,(1.08+random()*1.1)*s,type,true);
        }
      }
    }
    if(!dead)crown(end[0],end[1]+s*2.01,end[2],s*3.11,type,far);
  }
  function hedge(x,y,z,s=1){
    const count=9;
    shade(x,y+.022,z,2.38*s,2.32*s);
    for(let j=0;j<count;j++){
      const a=TAU*j/count,r=s*(.148+random()*.49),v=s*(.48+random()*.63);
      const px=x+r*Math.cos(a),pz=z+r*Math.sin(a);
      const s0=Math.min(v,clearance(px,pz)*1.2),tint=color(),angle=random()*.76-.38;
      if(s0>.16)plane(px,y+.38*s0,pz,1.1*s0,1.13*s0,tint,'leaf',-a,.34,angle);
    }
  }
  function palm(x,z,s=1,pot=true,y=.033){
    if(pot){
      shade(x,y+.008,z,2.52*s,2.3*s);
      cyl(x,y+.43*s,z,.468*s,.87*s,0x643426,'leather',16,1.37);
      cyl(x,y+.835*s,z,.685*s,.141*s,0x9b672d,'brass',16,.97);
      cyl(x,y+.908*s,z,.601*s,.028*s,0x251b13,'paint',16);
    }
    const top=y+(pot?1.56:.95)*s;
    rod([x,y+.63*s,z],[x,top+.08*s,z],.118*s,0x75614a,'bark',.65,7);
    for(let i=0;i<23;i++){
      const a=i*2.3999,q=.395+1.26*(i/23),length=(1.28+.75*random())*s;
      const r=Math.sin(q)*length*.43,dy=Math.cos(q)*length*.43;
      const mid=[x+r*Math.sin(a),top+dy,z+r*Math.cos(a)];
      rod([x,top,z],mid,.024,0x6b7846,'paint',.57,5);
      const uv=[[.046,.141,.22,.793],[.264,.15,.218,.855],[.457,0,.225,.69],[.691,.581,.19,.413]][i%4];
      plane(...mid,.44*length,length,0xacc685,'frond',a,q,0,uv);
    }
  }
  return {tree,crown,shoot,hedge,palm};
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
