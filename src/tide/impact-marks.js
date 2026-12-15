// Cosmetic damage follows the host's confirmed contact point, never a local
// prediction. Look up the face in the same split district the actors walk in.
import * as T from 'three';
import {placeDeckMark} from 'tide/drawbridge-art.js';
import {roofHeight,platformHeight} from 'tide/roofs.js';

const metal=new Set(['bin','machine','alarm','girder','grille','service','equipment','vat','subRail','subBoiler','subCabinet','subPump']);
const wood=new Set(['barricade','bench','furniture','stairrail','subCask','subBunk']);
// A rail, a chair and a cluttered set all have holes in their visible mesh.
// Let them throw fragments without painting dark spots suspended in air.
const continuous=new Set(['wall','partition','transom','lintel','sill','stairwall','parapet','depotWall','subWall','subColumn','service','bin','barricade','post','girder']);
const forward=new T.Vector3(0,0,1);
const dims=['x','y','z'];
const edgeTolerance=.012;

export function impactFace(point,arena,bars){
  const [x,y,z]=point;
  if(!Number.isFinite(x+y+z))return null;
  let best=edgeTolerance,block=null,axis,sign,index=-1;
  for(const list of [arena.fixed,arena.bars,arena.floors]){
    for(let j=0;j<list.length;j++){
      const b=list[j];
      if(x<b.x0-best||x>b.x1+best||z<b.z0-best||z>b.z1+best||b.walkOnly)continue;
      const low=b.bottom||0,high=low+b.h;
      if(y<low-best||y>high+best||b.disabled||list===arena.bars&&bars?.[j]===0)continue;
      const dx=Math.abs(x-b.x0),ex=Math.abs(x-b.x1);
      const dy=Math.abs(y-low),ey=Math.abs(y-high);
      const dz=Math.abs(z-b.z0),ez=Math.abs(z-b.z1);
      const d=Math.min(dx,dy,dz,ex,ey,ez);
      if(d>=best)continue;
      best=d;block=b;index=list===arena.bars?j:-1;
      axis=d===dx||d===ex?0:d===dz||d===ez?2:1;
      sign=d===dx||d===dy||d===dz?-1:1;
      if(d<.00001)break;
    }
    if(best<.00001)break;
  }
  if(!block)return null;
  const b=block,kind=b.kind;
  const center=new T.Vector3(x,y,z),normal=new T.Vector3();
  normal[dims[axis]]=sign;
  const material=wood.has(kind)?'wood':metal.has(kind)?'metal':'stone';
  let paint=continuous.has(kind)||!kind,lip=.009;
  if(index>=0&&b.openInitially){
    // A full drawbridge stays intact across its entire height until it falls.
    const broad=normal.x*b.dx+normal.z*b.dz;
    const across=Math.abs((x-b.x)*b.dz-(z-b.z)*b.dx);
    paint=!!broad&&y>.1&&y<b.h-.1&&across<Math.max(b.w,b.d)*.5-.2;
    const face={center,normal,block,material,paint,index};
    if(broad)placeDeckMark(face,point);
    return face;
  }
  // Collision covers supports as well as boards. Only paint the surviving
  // planks, at their rendered depth. Opening the gate clears them for good.
  let row=0;
  if(index>=0){
    row=Math.round((y-.257)/.243);
    const across=b.w>b.d;
    paint=axis===(across?2:0)&&row>=0&&row<=3&&Math.abs(y-.257-.243*row)<.097&&row<Math.ceil((bars?.[index]??100)/25);
    lip=.006-Math.min(b.w,b.d)*(.5-.075/.78);
  }else if(axis===1&&sign>0){
    if(Math.abs(y)<.002)lip=arena.houses.some(h=>x>=h.x0&&x<=h.x1&&z>=h.z0&&z<=h.z1)?.053:.015;
    else if(Math.abs(y-7.82)<.002)lip=roofHeight-y+.007;
    else if(b.bottom===roofHeight&&!kind){
      // Convert the narrow collision strips of a roof to a smooth slope.
      const ridge=arena.rooftop.find(q=>q.slope&&x>=q.x0&&x<=q.x1&&z>=q.z0&&z<=q.z1);
      if(ridge){
        const a=ridge.slope;
        center.y=platformHeight(ridge,center);
        const grad=(platformHeight(ridge,{[a]:center[a]+.01})-platformHeight(ridge,{[a]:center[a]-.01}))/.02;
        normal[a]=-grad;normal.normalize();lip=.068;
      }
    }
  }else if(axis!==1){
    const v=y-(b.bottom||0);
    if(kind==='wall'||kind==='partition'){
      if(v<.225)lip=.064;
      else if(arena.id==='vesper'&&v<1.14)lip=v<1.02?.039:.131;
      else if(v>3.4&&v<3.58)lip=.131;
      else if(!b.bottom&&kind==='wall'&&b.outer&&arena.id!=='vesper'&&normal.x*b.dx+normal.z*b.dz>0){
        const len=b.dx?b.d:b.w;
        if(len>2.37&&v>.94&&v<2.74){
          const span=len/Math.max(1,Math.floor(len/3.7)),u=b.dx?z-b.z0:x-b.x0;
          if(Math.abs(u%span-span/2)<Math.min(1.79,span-.68)*.5)lip=.163;
        }
      }
    }else if(kind==='parapet')lip=v<.27?.083:v>.96?.035:.008;
    else if(kind==='service')lip=.027;
  }
  center.addScaledVector(normal,lip);
  return {center,normal,block,material,paint,index,row};
}

// A jagged pit with a dark centre, fractured aggregate, dust and fine radial
// cracks. Stable procedural texture, one upload, no external art or font.
function crater(){
  const size=128,data=new Uint8Array(size*size*4);
  let seed=731;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const cracks=Array.from({length:7},(_,i)=>({a:i*.9+noise()*.45,length:.57+noise()*.39}));
  for(let i=0;i<data.length;i+=4){
    const x=(i/4%size+.5)*2/size-1,y=(Math.floor(i/4/size)+.5)*2/size-1;
    const a=Math.atan2(y,x),r=Math.hypot(x,y),grain=noise();
    const d=r*(1+.073*Math.sin(5*a)+.084*Math.sin(9*a+1)+.052*Math.cos(17*a)+.041*Math.sin(31*a)+.142*grain);
    let shade=58,alpha=Math.max(0,.87-r)**2*.81;
    if(d<.241){shade=10+grain*13;alpha=1}
    else if(d<.34){shade=32+grain*40+Math.max(0,y)*180;alpha=.99}
    else if(d<.48+grain*.084){shade=109+grain*98-y*58;alpha=1.39-d}
    else if(r<.81&&grain>.955){shade=109+noise()*92;alpha=.63}
    if(d>.27)for(const c of cracks){
      if(r>c.length)continue;
      const w=a-c.a+.044*Math.sin(c.a+35*r)+.019*Math.cos(63*r);
      if(Math.cos(w)>0&&Math.abs(r*Math.sin(w))<.005+.022*(c.length-r)){shade=21;alpha=.84;break}
    }
    data[i]=data[i+1]=data[i+2]=Math.min(255,shade);data[i+3]=Math.round(alpha*255);
  }
  const map=new T.DataTexture(data,size,size);
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true;map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
  return map;
}

function batch(geometry,material,count){
  const mesh=new T.InstancedMesh(geometry,material,count);
  mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return mesh;
}
const hue={wood:0xfbc289,metal:0xa6bcc5,stone:0xf4e4d5};
const limit=256,maxPieces=128;
export function createImpacts(onMaterial){
  const root=new T.Group();
  root.name='Surface impacts';
  const marks=batch(new T.PlaneGeometry(),new T.MeshLambertMaterial({
    map:crater(),transparent:true,depthWrite:false,alphaTest:.018,
    polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-1
  }),limit);
  const chips=batch(new T.IcosahedronGeometry(1),new T.MeshLambertMaterial({flatShading:true}),maxPieces);
  root.add(marks,chips);
  const angles=[],pending=[],records=[],pieces=Array.from({length:maxPieces},()=>({
    p:new T.Vector3(),v:new T.Vector3(),size:new T.Vector3(),color:new T.Color(),life:0
  }));
  const pose=new T.Object3D(),tint=new T.Color();
  let next=0,cursor=0,previous,levels=0;
  function reset(){
    marks.visible=chips.visible=false;
    marks.count=chips.count=records.length=pending.length=next=cursor=0;
    for(const c of pieces)c.life=0;
    previous=null;levels=angles.length=0;
  }
  function confirm(event,viewer){
    if(event.preview||!event.surface&&event.hit||!Array.isArray(event.point)||pending.length>=48)return;
    const [x,y,z]=event.point;
    if(!Number.isFinite(x+y+z))return;
    pending.push({point:event.point,near:(x-viewer.x)**2+(z-viewer.z)**2<36**2});
  }
  function scatter(face){
    const {material,normal,center}=face;
    const n=material==='metal'?5:8;
    for(let i=0;i<n;i++){
      const c=pieces[cursor++%maxPieces];
      const rand=Math.random;
      c.life=.31+.46*rand();c.p.copy(center);
      c.v.set(rand()*2-1,rand()*2-1,rand()*2-1).multiplyScalar(1.62);
      c.v.addScaledVector(normal,1.1+rand()*2.5-c.v.dot(normal));
      c.v.y+=.32+rand()*.98;
      c.spin=(rand()-.5)*41;
      const r=.009+rand()*.024;
      c.size.set(r*(material==='wood'?2.4:1.24),r*.61,r*.81);
      c.color.setHex(hue[material]).multiplyScalar(.31+rand()*.67);
      if(material==='metal'&&i<3){c.color.setRGB(3.4,1.18,.19);c.size.set(r*.38,r*.38,r*1.67);c.life*=.45}
    }
  }
  function refresh(moving){
    let changed=false;
    marks.count=records.length;marks.visible=!!marks.count;
    for(let i=0;i<records.length;i++){
      const {face,point,angle,size}=records[i];
      if(moving&&(face.index<0||!(moving&(1<<face.index))))continue;
      if(face.block.openInitially)placeDeckMark(face,point,angles[face.index]);
      changed=true;
      pose.position.copy(face.center);
      pose.quaternion.setFromUnitVectors(forward,face.normal);
      pose.rotateZ(angle);
      pose.scale.set(size,size*(face.material==='wood'?1.3:.91),1);pose.updateMatrix();
      marks.setMatrixAt(i,pose.matrix);marks.setColorAt(i,tint.setHex(hue[face.material]));
    }
    if(changed){
      marks.instanceMatrix.needsUpdate=true;
      if(!moving)marks.instanceColor.needsUpdate=true;
    }
  }
  function update(dt,arena,state,decks){
    // Only re-evaluate marks on actual topology changes, not each snapshot.
    let mask=0,moving=0;
    for(let i=0;i<arena.bars.length;i++){
      const hp=state.bars?.[i]??100;
      mask=mask*5+(arena.bars[i].openInitially?Number(hp>0):Math.ceil(hp/25));
      const angle=decks?.[i]?.rotation.x;
      if(angles[i]!==angle){angles[i]=angle;moving|=1<<i}
    }
    let dirty=false;
    if(previous!==arena||mask!==levels){
      const cut=previous!==arena;
      for(let i=records.length-1;i>=0;i--){
        const m=records[i],f=m.face;
        if(!cut&&(f.index<0||f.block.openInitially&&state.bars?.[f.index]))continue;
        if(cut&&f.index<0&&(arena.fixed.includes(f.block)||arena.floors.includes(f.block)))continue;
        const now=impactFace(m.point,arena,state.bars);
        // An intact strip above a breach changes from wall to lintel. Keep
        // its marks if the same material and face still exist at that point.
        if(!now?.paint||now.index!==f.index||now.material!==f.material||now.block.house!==f.block.house||now.normal.dot(f.normal)<.999){
          records.splice(i,1);dirty=true;
        }else{m.face=now;dirty=true}
      }
      previous=arena;levels=mask;
    }
    for(const m of pending){
      const face=impactFace(m.point,arena,state.bars);
      if(!face)continue;
      if(face.paint&&face.block.openInitially)placeDeckMark(face,m.point,angles[face.index]);
      onMaterial?.(face.material,face.center);
      if(m.near)scatter(face);
      if(!face.paint)continue;
      m.face=face;m.angle=Math.random()*Math.PI*2;
      m.size=(face.material==='metal'?.151:face.material==='wood'?.178:.235)*(.84+.36*Math.random());
      if(records.length<limit)records.push(m);
      else records[next++%limit]=m;
      dirty=true;
    }
    pending.length=0;
    if(dirty||moving)refresh(dirty?0:moving);
    let count=0;
    for(const c of pieces){
      if(c.life<=0||(c.life-=dt)<=0)continue;
      c.v.y-=10.8*dt;c.p.addScaledVector(c.v,dt);
      pose.position.copy(c.p);pose.rotation.set(c.life*17,c.life*c.spin,c.spin*.37);
      pose.scale.copy(c.size).multiplyScalar(Math.min(1,c.life*8));pose.updateMatrix();
      chips.setMatrixAt(count,pose.matrix);chips.setColorAt(count++,c.color);
    }
    chips.visible=count>0;chips.count=count;
    if(count)chips.instanceMatrix.needsUpdate=chips.instanceColor.needsUpdate=true;
  }
  return {root,reset,confirm,update};
}
