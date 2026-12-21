// Blender's bark and boughs remain separate, so only the leaf tips sway.
// The same atlas and painted vertices are used on all outdoor maps.
import * as T from 'three';
import {districtMesh} from 'tide/sculpt.js';
import {leafAtlas} from 'tide/leaf-atlas.js';

let texture;
export function canopyMaterial(hotel){
  if(!texture){
    texture=new T.TextureLoader().load(leafAtlas);
    texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=4;
  }
  // Blackwater's treeline reaches 100 m. Preserve branch coverage as the
  // leaf cutouts shrink to a few pixels, while keeping gaps at street level.
  return new T.MeshLambertMaterial({
    vertexColors:true,side:T.DoubleSide,shadowSide:T.DoubleSide,
    alphaTest:.29,map:texture,emissive:hotel?0x182617:0x090d06
  });
}

const unit=[0,0,1,1];
const bark=0xe9e2db;
const amber=[0xd4be79,0xe2c47a,0xd3a264,0xcfa970];
const greens=[0xece9c3,0xd5e6b9,0xe8e7c3,0xc3dbbc,0xeaf0d3,0xc9e5d4];

// Crop the growing space along each wall instead of snapping branches
// into it. The radius of the roots and contact point remain unchanged.
export function livingSpace(x,z,lots){
  let maxX=Infinity,maxZ=Infinity,minX=-Infinity,minZ=-Infinity;
  for(const b of lots){
    const x0=b.x0-x,x1=b.x1-x,z0=b.z0-z,z1=b.z1-z;
    const dx=Math.max(x0,-x1),dz=Math.max(z0,-z1);
    if(Math.max(dx,dz)>=6||Math.max(dx,dz)<.2)continue;
    if(dx>dz){
      if(x0>0)maxX=Math.min(maxX,x0-.26);
      else minX=Math.max(minX,x1+.26);
    }else{
      if(z0>0)maxZ=Math.min(maxZ,z0-.26);
      else minZ=Math.max(minZ,z1+.26);
    }
  }
  if(Math.min(maxX,maxZ,-minX,-minZ)>5.5)return null;
  function bend(q,min,max){
    const d=Math.max(.06,q>0?max:-min);
    if(Math.abs(q)<=.72*d)return q;
    return Math.sign(q)*d*(.72+.28*Math.tanh((Math.abs(q)/d-.72)/.28));
  }
  return (geo,yaw,s)=>{
    const co=Math.cos(yaw),si=Math.sin(yaw);
    const p=geo.attributes.position.clone();
    for(let i=0;i<p.count;i++){
      const a=p.getX(i)*s,b=p.getZ(i)*s;
      const dx=bend(a*co+b*si,minX,maxX),dz=bend(b*co-a*si,minZ,maxZ);
      p.setX(i,(dx*co-dz*si)/s);
      p.setZ(i,(dz*co+dx*si)/s);
    }
    // workshop.put copies the attributes into the district's world buffer.
    return {attributes:{...geo.attributes,position:p},index:geo.index};
  };
}

export function plant(k,species,x,y,z,w,h,yaw,tint,room){
  function place(part,color,material){
    let g=districtMesh('botany-'+species+'-'+part);
    if(room)g=room(g,yaw,w);
    k.put(g,x,y,z,w,h,w,color,material,yaw,0,0,unit);
  }
  if(species!=='reeds')place('wood',bark,'bark');
  if(species!=='snag')place('leaves',tint,'canopy');
}

export function treeColor(rnd,autumn=false){
  const tones=autumn?amber:greens;
  return tones[Math.floor(rnd()*tones.length)];
}

// Perimeter variants preserve the curved trunk and the crown from any
// rooftop angle but use only 203–232 triangles, about a tenth of close detail.
export function treeLine(ctx){
  const {a,k}=ctx;
  let state=831927;
  const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  function far(x,z,y,s,name,fall=false){
    plant(k,name+'-far',x,y,z,s*(.82+rnd()*.24),s,Math.PI*2*rnd(),treeColor(rnd,fall));
  }
  if(a.id==='ashfield'){
    for(let edge=0;edge<4;edge++){
      const theta=edge*Math.PI/2,c=Math.round(Math.cos(theta)),s=Math.round(Math.sin(theta));
      // Offset one row into the gaps between the backing houses. Add
      // another looser row uphill behind the rooftops to hide the map edge.
      for(let j=0;j<23;j++){
        const close=j<5;
        const u=close?j*22-55+rnd()*.76-.38:j*8-108+rnd()*5;
        const v=close?55+rnd()*2:78+rnd()*12;
        const species=j%5===2?'fir':j%3===1?'elm':'oak';
        const x=u*c-v*s,z=-u*s-v*c;
        if(Math.hypot(x+3,z+84)<6)continue;
        far(x,z,-.26,close?.82+rnd()*.36:1.05+rnd()*1.14,
          species,species!=='fir'&&rnd()<.26);
      }
    }
    // Low wooded ridges close the sightlines between lots from upper
    // floors. Keep the fir bases embedded in the turf at every scale.
    for(let i=0;i<52;i++){
      const t=i*Math.PI/26,x=Math.cos(t),z=Math.sin(t);
      const r=(94+rnd()*5)/Math.max(Math.abs(x),Math.abs(z)),h=2.6+rnd()*2.7;
      k.bulb(x*r,-1.28,z*r,14,h+1,14,0x95a87b,'turf',0,0,0,8);
      far(x*r,z*r,h-1.1,1.3+rnd()*1.23,i%4?'fir':'oak');
    }
  }else if(a.id==='town'){
    for(let i=0;i<8;i++)if(i%3!==2)far(54.32,i*13-46,-.24,.94+rnd()*.24,'elm',i%4===0);
    for(let i=0;i<10;i++)far(-55+i*12,-77-rnd()*7,-.26,1.13+rnd()*.86,i%3?'oak':'elm',i%4===0);
  }else if(a.id==='blackwater'){
    for(let i=0;i<189;i++){
      const t=i*2.39996,s=Math.sin(t),c=Math.cos(t),r=(57+rnd()*38)/Math.max(Math.abs(c),Math.abs(s));
      const x=c*r,z=s*r;
      if(x<-54&&z>-32&&z<25||x>54&&z>-31&&z<39||Math.hypot(x-17,z+63)<5)continue;
      far(x,z,-.72,.97+rnd()*1.6,i%6===2?'elm':'fir');
    }
  }else if(a.id==='pier'){
    // A planted embankment on the city side of the working port. Keep the
    // seaward horizon open and the trunks rooted on dry ground.
    for(let i=0;i<14;i++){
      const z=-52+8*i;
      k.bulb(84,-.17,z,8.3,1.63,8.44,0xbdb391,'turf',0,0,0,8);
      far(83+rnd()*3,z+.71*rnd(),.48,.93+rnd()*.76,i%4?'fir':'elm');
    }
  }
  k.flush('Horizon groves',false);
}
