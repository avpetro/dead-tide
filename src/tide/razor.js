// The serialized "wire" slot holds one wooden barricade per window.
// Shared geometry and one instanced draw cover every plank in the district.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {plankCount} from 'tide/climbers.js';
import {windowBands,windowInset} from 'tide/shared.js';

let grainMap;
export function pine(){
  if(grainMap)return grainMap;
  // Longitudinal grain bends around knots. The last texel is reserved
  // for metal fittings, which use the same draw as the rough-sawn timber.
  const width=512,height=96,bytes=new Uint8Array(width*height*4);
  let seed=2647;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const x=i/width,y=j/height;
    let grain=y+.021*Math.sin(8*x+y*3)+.026*Math.sin(17*x+y*5),shade=1;
    for(const [a,b] of [[.29,.37],[.823,.76]]){
      const d=Math.hypot((x-a)*6,y-b);
      grain+=(y-b)*Math.exp(-14*d*d);
      shade*=1-.61*Math.exp(-135*d*d);
    }
    const g=grain*125+.33*Math.sin(27*x+y*6);
    const ring=Math.abs(Math.sin(g*.47+.27*Math.sin(g*.19)));
    const fiber=.08*Math.sin(g*1.45+x*6)+.08*Math.sin(g*3.7);
    const edge=Math.min(y,1-y,x*8,(1-x)*8);
    const wear=(edge<.055?.89+random()*.47:.95)+.1*Math.cos(18*x+7*y);
    const value=wear*shade*(.84+fiber+random()*.22-(ring<.14?.23:0));
    const ind=(i+j*width)*4;
    bytes[ind]=166*value;bytes[ind+1]=126*value;bytes[ind+2]=88*value;bytes[ind+3]=255;
  }
  bytes.fill(255,bytes.length-4);
  const tex=new T.DataTexture(bytes,width,height);
  tex.colorSpace=T.SRGBColorSpace;
  tex.generateMipmaps=tex.needsUpdate=true;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  grainMap=tex;return tex;
}

function plank(){
  const profile=new T.Shape();
  profile.moveTo(-.5,-.133);
  // Check splits and chipped corners read from either side of the opening.
  for(const [x,y] of [[-.09,-.132],[-.07,-.122],[.11,-.134],[.495,-.133],
    [.498,-.04],[.402,-.029],[.5,-.019],[.497,.105],[.49,.13],[.2,.133],
    [-.12,.126],[-.49,.132],[-.5,.09],[-.498,.045],[-.368,.037],[-.5,.029]]){
    profile.lineTo(x,y);
  }
  profile.closePath();
  const wood=new T.ExtrudeGeometry(profile,{depth:.064,bevelSize:.003,bevelThickness:.003,
    bevelSegments:1}).translate(0,0,-.032);
  const {position,uv,normal}=wood.attributes;
  const tint=new T.BufferAttribute(new Float32Array(position.count*3),3);
  for(let i=0;i<position.count;i++){
    uv.setXY(i,.499+position.getX(i)*.977,.5+position.getY(i)*3.55);
    const k=Math.abs(normal.getZ(i))>.88?1:.69;
    tint.setXYZ(i,k,k,k);
  }
  wood.setAttribute('color',tint);
  const parts=[wood];
  for(const face of [-1,1])for(const end of [-1,1])for(const y of [-.064,.07]){
    const cap=new T.CylinderGeometry(.016,.022,.012,7).toNonIndexed()
      .rotateX(face*Math.PI*.5).scale(.32,1,1).translate(end*(.454+y*.065),y,face*.036);
    const n=cap.attributes.position.count;
    const colors=new T.BufferAttribute(new Float32Array(n*3),3);
    for(let i=0;i<n;i++){
      cap.attributes.uv.setXY(i,1,1);
      colors.setXYZ(i,.164,.148,.133);
    }
    cap.setAttribute('color',colors);parts.push(cap);
  }
  const g=mergeGeometries(parts);
  for(const part of parts)part.dispose();
  return g;
}

const heights=[1.04,2.76,2.12,1.37],tilts=[.02,-.056,.035,-.013];
const colors=[0xe5c8ac,0xad9e8c,0xe4dcd2,0xf9e9d8];
// A steel strap and rivets stay attached to each reinforced plank. It
// disappears with that plank when the second hit breaks it loose.
function straps(){
  const parts=[];
  for(const face of [-1,1])for(const end of [-1,1]){
    const x=end*.405;
    parts.push(new T.BoxGeometry(.036,.24,.025).translate(x,0,face*.043));
    for(const y of [-.075,.075]){
      parts.push(new T.CylinderGeometry(.012,.014,.019,6).rotateX(face*Math.PI/2)
        .scale(.6,1,1).translate(x,y,face*.063));
    }
  }
  const g=mergeGeometries(parts);
  for(const part of parts)part.dispose();
  return g;
}
let shared,material;
export function buildWire(scene,arena,dressProp){
  const fortress=arena.id==='fortress',rows=fortress?windowBands:heights,inset=fortress?windowInset:.454;
  let mesh,shards,braces,last='',previous=new Map(),lastAge=-1;
  const impacts=[],transform=new T.Object3D(),color=new T.Color();
  function breakAt(w,row,t){
    if(!shards){
      shards=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial({color:0xac7848}),96);
      shards.frustumCulled=false;scene.add(shards);
    }
    if(impacts.length>=8)impacts.shift();
    impacts.push({w,row,t});
  }
  function splinters(t){
    if(!impacts.length)return;
    let n=0;
    while(impacts.length&&t-impacts[0].t>.49)impacts.shift();
    for(const {w,row,t:start} of impacts){
      const u=t-start;
      for(let i=0;i<12;i++){
        const a=i*11.4+row;
        const across=(.32+u*1.7)*Math.sin(a),away=.475+u*(.5+i*.098);
        transform.position.set(w.x+across*w.dz-away*w.dx,
          w.floor+rows[row]+u*(1.5*Math.cos(a)-7.5*u),w.z-across*w.dx-away*w.dz);
        transform.rotation.set(a+4.9*u,7*u,a*.65);
        const k=1-u/.5;
        transform.scale.set((.11+.018*i)*k,.044*k,.027*k);
        transform.updateMatrix();shards.setMatrixAt(n++,transform.matrix);
      }
    }
    shards.count=n;shards.visible=n>0;
    if(n)shards.instanceMatrix.needsUpdate=true;
  }
  return function update(t,state){
    const wires=state.wires||[];
    if(state.age<lastAge){
      impacts.length=0;
      if(shards)shards.visible=false;
      previous.clear();last='reset';
    }
    lastAge=state.age;
    if(!wires.length&&!mesh)return;
    const signature=wires.map(w=>w.key+'@'+w.hp+(w.reinforced?'r':'')).join(';');
    if(last!==signature){
      last=signature;
      if(!mesh){
        material??=new T.MeshStandardMaterial({map:pine(),vertexColors:true,roughness:.88});
        const finish=fortress?material.clone():material;
        if(fortress){finish.emissive.setHex(0x21180f);dressProp?.(finish)}
        mesh=new T.InstancedMesh(shared??=plank(),finish,4*arena.fixed.upper.filter(b=>b.kind==='sill').length);
        mesh.frustumCulled=false;mesh.receiveShadow=true;
        scene.add(mesh);
      }
      let n=0,m=0;
      const next=new Map();
      for(const w of wires){
        const count=plankCount(w);
        if(count)next.set(w.key,{w,count});
        const angle=Math.atan2(w.dx,w.dz);
        for(let i=0;i<count;i++){
          const j=(i+Math.abs(Math.floor(w.x+w.z)))%4;
          transform.rotation.set(0,angle,fortress?tilts[i]*.08:tilts[i],'YXZ');
          transform.position.set(w.x-w.dx*inset,w.floor+rows[i],w.z-w.dz*inset);
          transform.scale.set(w.width+.46,fortress?2.22:i===2?1.18:1,1);
          transform.updateMatrix();mesh.setMatrixAt(n,transform.matrix);
          mesh.setColorAt(n++,color.setHex(colors[j]));
          if(w.reinforced){
            if(!braces){
              braces=new T.InstancedMesh(straps(),new T.MeshStandardMaterial({
                color:0x91a6af,metalness:.42,roughness:.6,emissive:0x101317}),mesh.instanceMatrix.count);
              dressProp?.(braces.material);braces.frustumCulled=false;scene.add(braces);
            }
            braces.setMatrixAt(m++,transform.matrix);
          }
        }
      }
      for(const [key,{w,count}] of previous){
        const left=next.get(key)?.count||0;
        if(count>left&&!state.ruins?.[w.house]?.down)breakAt(w,count-1,t);
      }
      previous=next;
      if(braces){
        braces.visible=m>0;braces.count=m;braces.instanceMatrix.needsUpdate=true;
      }
      mesh.visible=n>0;mesh.count=n;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
    splinters(t);
  }
}
