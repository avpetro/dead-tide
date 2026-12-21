// Blender street furniture shares the same world-space material batches as
// the roads. One authored module is reused for a whole run of pavers.
import {districtMesh} from 'tide/sculpt.js';

const H=Math.PI/2,white=0xffffff;
const warm=[0xffefdf,0xe8f0f2,0xf4e8cb,0xf5faf1];
const mesh=id=>districtMesh('street-'+id);
export function streetLamp(k,light,a,x,z,h){
  const city=a.id==='town',marsh=a.id==='blackwater';
  const key=city?'coach':marsh?'cage':'swan';
  // Curve the neck towards the roadway at each surveyed pole, preserving
  // the existing stem and collision centre, even at a T junction.
  let heading=0;
  if(!city&&!marsh){
    let distance=Infinity;
    for(const s of a.strips){
      if(s.detail!=='road')continue;
      const alongX=s.w>s.d;
      const dx=alongX?Math.max(s.x0,Math.min(s.x1,x))-x:s.x-x;
      const dz=alongX?s.z-z:Math.max(s.z0,Math.min(s.z1,z))-z;
      const d=Math.hypot(dx,dz);
      if(d<distance){
        distance=d;heading=alongX?(dz>0?-H:H):(dx>0?0:Math.PI);
      }
    }
  }
  const scale=h/mesh(key).boundingBox.max.y;
  k.at(0,0,0,heading,()=>{
    k.put(mesh(key),0,0,0,1,scale,1,white,'trim');
    k.put(mesh(key+'-lit'),0,0,0,1,scale,1,white,'glow');
    light.lamp(city||marsh?0:1.329,(city?3.71:marsh?3.75:3.506)*scale,0,7.13,
      city?0xffb458:marsh?0xffcf90:0xffdeac,2.9);
  });
}

export function galleryDoor(k,x){
  k.put(mesh('gallery'),x,6.101,-51.869,1,1,1,white,'brass');
  k.put(mesh('gallery-lit'),x,6.101,-51.869,1,1,1,white,'glow');
}

// Use an enclosed front, rear and pitched attic even on the far side of
// the fence. Vary height and hue within the same architectural vocabulary.
export function backLot(k,id,x,z,yaw,style,r){
  const ash=id==='ashfield',row=id==='town',city=id==='pier';
  // Mix the older sawtooth mills in with the modern office towers. Turn
  // adjacent blocks so their rooftop plant and lit windows don't repeat.
  const mill=city&&style%5===2;
  const key=ash?'house'+(style%3):row?'row'+(style%3):city&&!mill?'office':'works';
  const tint=warm[style%4];
  const width=ash?.951+.098*r:row?.983:mill?.718:1;
  const height=city&&!mill?.65+(style%4)*.19+r*.31:1+(r-.5)*.21;
  const y=city||id==='blackwater'?-.65:-.247;
  if(city||id==='blackwater')k.box(x,-.517,z,city?14.53:20.7,.5,city?14.5:21.7,0x85817b,'cement');
  k.put(mesh(key),x,y,z,width,height,mill?width:1,tint,'plaster',city?yaw+H*(style%4):yaw);
  if(ash||row)k.shade(x,y+.017,z,ash?21:18,ash?16:14,true,yaw);
}

export function waterTank(k,x,z,scale=1){
  if(scale<1)k.box(x,-.56,z,8.4,.71,8.4,0x91938b,'cement');
  k.put(mesh('tower'),x,-.244,z,scale,scale,scale,white,'trim');
  k.shade(x,-.226,z,11*scale,11*scale,true);
}

export function paving(k,a){
  // Project obstacles into each road's local coordinates, cutting complete
  // runs at intersections and basement openings before laying the slabs.
  const laid=[],fixed=[...a.ramps,...a.houses,...a.houses.flatMap(h=>h.wings||[])];
  if(a.hall)fixed.push(a.hall);
  const town=a.id==='town',pier=a.id==='pier';
  let number=0;
  for(const [index,b] of a.strips.entries()){
    const rug=b.detail==='carpet',timber=b.detail==='boardwalk'||b.detail==='planks';
    if(b.detail!=='road'&&b.detail!=='limestone'&&!rug&&!timber)continue;
    const across=b.w>b.d,span=across?b.w:b.d,half=(across?b.d:b.w)/2;
    const width=rug?.44:timber?.37:b.detail==='limestone'?.62:town?1.41:pier?1.02:1.62;
    const blockers=[...fixed,...laid,...a.strips.filter((s,i)=>i!==index&&
      (rug||timber?i>index:s.detail!=='grass'))];
    for(const side of [-1,1]){
      const v=side*(half+(rug?-.43:timber?-.19:width*.5));
      const x=b.x-(across?0:v),z=b.z+(across?v:0);
      const yaw=(across?0:-H)+(side<0?Math.PI:0);
      const centre=across?x:z;
      let runs=[[Math.max(-52,centre-span/2),Math.min(52,centre+span/2)]];
      for(const q of blockers){
        const lo=across?q.z0:q.x0,hi=across?q.z1:q.x1,m=across?z:x;
        if(lo>=m+width/2-.001||hi<=m-width/2+.001)continue;
        const left=across?q.x0:q.z0,right=across?q.x1:q.z1;
        runs=runs.flatMap(([start,end])=>{
          if(left>=end||right<=start)return [[start,end]];
          const keep=[];
          if(start<left)keep.push([start,left]);
          if(right<end)keep.push([right,end]);
          return keep;
        });
      }
      for(const [left,right] of runs){
        const length=right-left;
        if(length<.86)continue;
        const n=Math.max(1,Math.round(length/(rug?2.39:timber?3.66:1.87))),step=length/n;
        const rect=across?{x0:left,x1:right,z0:z-width/2,z1:z+width/2}:
          {x0:x-width/2,x1:x+width/2,z0:left,z1:right};
        laid.push(rect);
        for(let i=0;i<n;i++){
          const u=left+(i+.5)*step,dx=across?u:x,dz=across?z:u;
          if(rug)k.put(mesh('brass'),dx,0,dz,.58,1,width,0xffe4b7,'brass',yaw);
          else if(timber)k.put(mesh('timber'),dx,.011,dz,step,1,width,0xe8e3cf,b.detail==='planks'?'clapboard':'board',yaw);
          else{
            const key=number%11===5?'grate':town?'stone':'curb';
            k.put(mesh(key),dx,-.006,dz,step,1,width,warm[number%4],'cement',yaw);
          }
          number++;
        }
      }
    }
  }
}
