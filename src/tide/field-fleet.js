import * as T from 'three';
import {fieldMap} from 'tide/field-materials.js';

// CC BY 4.0, Scenario. The portable game embeds these same versioned files.
// Each asset has a static body and separate pivot groups for moving parts.
export function decodeFleet(buffer){
  const view=new DataView(buffer),size=view.getUint32(0,true);
  const records=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)));
  let at=4+size;
  return records.map(([count,n,y,z,r])=>{
    const geo=new T.BufferGeometry(),p=new Float32Array(count*3),normal=new Int8Array(count*3);
    const uv=new Float32Array(count*2),color=new Float32Array(count*3),finish=new Uint8Array(count*2);
    for(let i=0;i<count;i++,at+=18){
      for(let j=0;j<3;j++){
        p[i*3+j]=view.getInt16(at+j*2,true)/4096-(j===1?y:j===2?z:0);
        normal[i*3+j]=view.getInt8(at+6+j);
        color[i*3+j]=(view.getUint8(at+9+j)/255)**2;
      }
      for(let j=0;j<2;j++){
        finish[i*2+j]=view.getUint8(at+12+j);
        uv[i*2+j]=view.getInt16(at+14+j*2,true)/8192;
      }
    }
    geo.setAttribute('position',new T.BufferAttribute(p,3));
    geo.setAttribute('normal',new T.BufferAttribute(normal,3,true));
    geo.setAttribute('color',new T.BufferAttribute(color,3));
    geo.setAttribute('finish',new T.BufferAttribute(finish,2,true));
    geo.setAttribute('uv',new T.BufferAttribute(uv,2));
    const Index=count<65536?Uint16Array:Uint32Array,bytes=n*Index.BYTES_PER_ELEMENT;
    geo.setIndex(new T.BufferAttribute(new Index(buffer.slice(at,at+bytes)),1));at+=bytes;
    geo.computeBoundingSphere();
    return {geo,y,z,r};
  });
}
const assets=new Map();
export function streamFleet(){
  return Promise.allSettled(['pickup','rig','tractor','boat','plane'].map(async kind=>{
    if(assets.has(kind))return;
    const response=await fetch(window.fieldArt['fleet-'+kind+'.bin'],{signal:AbortSignal.timeout?.(10000)});
    if(!response.ok)throw new Error('Could not load '+kind);
    assets.set(kind,decodeFleet(await response.arrayBuffer()));
  }));
}
export function fieldVehicle(kind){
  const parts=assets.get(kind);
  if(!parts)return;
  const root=new T.Group(),axles=[],wheels=[];
  const paint=new T.MeshStandardMaterial({vertexColors:true,metalness:1,roughness:1,side:T.DoubleSide});
  paint.userData.reflective=true;
  if(kind==='rig'||kind==='tractor'){
    const k='fleet-'+kind;
    paint.map=fieldMap(k);paint.normalMap=fieldMap(k,'-nh');paint.normalScale.setScalar(.57);
    paint.metalnessMap=paint.roughnessMap=fieldMap(k,'-arm');
  }
  paint.onBeforeCompile=s=>{
    s.uniforms.wearMap={value:fieldMap('rusty_painted_metal','-arm')};
    s.vertexShader='attribute vec2 finish;varying vec2 surface;varying vec3 local;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n surface=finish;local=position;');
    s.fragmentShader='uniform sampler2D wearMap;varying vec2 surface;varying vec3 local;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float wear=texture2D(wearMap,(local.xy+local.z*vec2(.61,.46))*.44).g;
        float mud=(1.-smoothstep(.15,1.25,local.y))*smoothstep(.42,.92,wear);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.091,.056,.025),.28*mud);`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor*surface.x+.18*mud,.14,.96);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor*=surface.y;');
  };
  let rotor;
  for(const {geo,y,z,r} of parts){
    const mesh=new T.Mesh(geo,paint);
    root.add(mesh);mesh.position.set(0,y,z);
    mesh.castShadow=mesh.receiveShadow=true;
    if(r<0)rotor=mesh;
    else if(r){
      wheels.push({mesh,r});
      for(const side of [-1,1])axles.push({x:side*(kind==='plane'?1.48:kind==='tractor'?.96:.91),z,r});
    }
  }
  return {root,paint,rotor,axles,spin(d){for(const {mesh,r} of wheels)mesh.rotation.x-=d/r}};
}

// Two shared particle draws, regardless of the number of burning vehicles.
// Use age for buoyancy, dissipation and heat colour, without allocating
// temporary lights or newly compiled materials during a hit.
export function motorEffects(parent){
  const tex=document.createElement('canvas');tex.width=tex.height=96;
  const c=tex.getContext('2d'),grad=c.createRadialGradient(48,48,0,48,48,47);
  for(const [i,v] of [[0,1],[.38,.72],[.78,.21],[1,0]])grad.addColorStop(i,'rgba(255,255,255,'+v+')');
  c.fillStyle=grad;c.fillRect(0,0,96,96);
  const map=new T.CanvasTexture(tex),quad=new T.PlaneGeometry(),tmp=new T.Object3D(),tint=new T.Color();
  function particles(flame){
    const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:flame?.83:.35,
      blending:flame?T.AdditiveBlending:T.NormalBlending});
    const mesh=new T.InstancedMesh(quad,mat,384);
    mesh.frustumCulled=false;mesh.renderOrder=flame?4:3;parent.add(mesh);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    return mesh;
  }
  const smoke=particles(false),fire=particles(true);
  function add(group,cam,x,y,z,w,h,color){
    if(group.count>=384)return;
    tmp.position.set(x,y,z);tmp.scale.set(w,h,1);tmp.quaternion.copy(cam.quaternion);
    tmp.updateMatrix();group.setMatrixAt(group.count,tmp.matrix);group.setColorAt(group.count++,color);
  }
  return (g,cam,cars,seconds)=>{
    smoke.count=fire.count=0;
    for(const [i,v] of g.vehicles.entries()){
      const a=cars[i],pos=a.root.position;
      if(v.hp>55||!a.root.visible)continue;
      const heat=v.burning?1:v.wreck?.36:.15;
      const x=pos.x+Math.sin(v.yaw)*1.05,z=pos.z-Math.cos(v.yaw)*1.05;
      for(let j=0;j<16;j++){
        const t=(j/16+seconds*.43)%1;
        const size=(.66+t*2.5)*(.35+heat)*(1-t*t);
        tint.setScalar((v.burning?.017:.07)+.13*t);
        add(smoke,cam,x+2*t*t+.33*Math.cos(j),pos.y+.94+t*(3+3*heat),z+.47*Math.sin(j+t),size,size*1.13,tint);
        if(!v.burning)continue;
        const f=(j/16+seconds*1.4)%1;
        tint.setRGB(1,.45*(1-f)**2+.046,.012);
        add(fire,cam,x+Math.cos(j)*.51,pos.y+1+f*1.63,z+.42*Math.sin(j),1.33*(1-f),1.93*(1-f),tint);
      }
    }
    for(const m of [fire,smoke]){
      m.visible=m.count>0;
      if(m.visible){m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true}
    }
  };
}
