/**
 * Offline-first scenery. All art is packaged locally so joining a room never
 * waits for a CDN. A map only decodes the models and surfaces it actually uses.
 * Credits, pack versions and asset sources are listed in CREDITS.md.
 */
import * as T from 'three';
import {models} from 'tide/pack-data.js';
import {rollingStock} from 'tide/rolling-stock.js';
import {textures} from 'tide/pack-textures.js';

const geometryCache=new Map(), queues=new WeakMap(), surfaces=new Map();
// Each record is a little-endian (vertices, faces, palette) count triple,
// int16 XYZ at 1/8192 object heights, faces of three u16 vertex indices and
// u16 (12-bit color index, 4-bit baked cavity), then an sRGB byte palette.
export function geometryFor(key){
  let geo=geometryCache.get(key);
  if(geo)return geo;
  const raw=atob(models[key]||rollingStock[key]);
  const data=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i);
  const view=new DataView(data.buffer);
  const u16=i=>view.getUint16(i,true);
  const nv=u16(0), nf=u16(2), nc=u16(4);
  const faces=6+nv*6, palette=faces+nf*8;
  if(!nf||palette+nc*3!==data.length)throw Error('Scenery data for '+key);
  const tones=[];
  for(let i=0;i<nc;i++){
    const a=palette+i*3;
    const ink=new T.Color().setRGB(data[a]/255,data[a+1]/255,data[a+2]/255,T.SRGBColorSpace);
    // Oxidised iron for the standards. Keep the lantern panes bright.
    if(key==='lamp'&&data[a+1]>data[a]&&data[a+2]<data[a+1])ink.set(0x384f46);
    if(key==='streetlamp'&&data[a]<240)ink.multiplyScalar(.29);
    tones.push(ink);
  }
  const pos=new Float32Array(nf*9), rgb=new Uint8Array(nf*9);
  let dst=0;
  for(let f=faces;f<palette;f+=8){
    const paint=u16(f+6), shade=tones[paint>>4];
    const light=255-(paint&15)*9;
    const r=Math.round(shade.r*light),g=Math.round(shade.g*light),b=Math.round(shade.b*light);
    for(let j=0;j<6;j+=2){
      const v=6+u16(f+j)*6;
      pos[dst]=view.getInt16(v,true)/8192;rgb[dst++]=r;
      pos[dst]=view.getInt16(v+2,true)/8192;rgb[dst++]=g;
      pos[dst]=view.getInt16(v+4,true)/8192;rgb[dst++]=b;
    }
  }
  geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(pos,3));
  geo.setAttribute('color',new T.BufferAttribute(rgb,3,true));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  geometryCache.set(key,geo);
  return geo;
}

// Queue placements against the scene under construction. Model pivots have
// been normalized to bottom center and height=1, with +Y up.
export function packProp(root,key,x,y,z,height,yaw=0){
  if(!Object.hasOwn(models,key)||height<=0||![x,y,z,height,yaw].every(Number.isFinite))return false;
  let queue=queues.get(root);
  if(!queue)queues.set(root,queue=new Map());
  let entries=queue.get(key);
  if(!entries)queue.set(key,entries=[]);
  entries.push([x,y,z,height,yaw]);
  return true;
}

// One instanced draw per unique asset. Keep normally culled bounds and a
// shared geometry per model, even as the player changes levels in a room.
export function installPacks(root,arena){
  const queue=queues.get(root);
  if(!queue)return;
  queues.delete(root);
  // Geometry is shared across levels. The light field belongs to this one.
  const material=new T.MeshStandardMaterial({
    color:0xffffff,metalness:.025,roughness:.91,vertexColors:true,side:T.DoubleSide,flatShading:true
  });
  const obj=new T.Object3D(), tint=new T.Color();
  for(const [key,entries] of queue){
    const mesh=new T.InstancedMesh(geometryFor(key),material,entries.length);
    mesh.name='pack/'+(arena?.id||'level')+'/'+key;
    mesh.receiveShadow=true;
    for(let i=0;i<entries.length;i++){
      const [x,y,z,h,yaw]=entries[i];
      obj.position.set(x,y,z);obj.rotation.set(0,yaw,0);obj.scale.setScalar(h);obj.updateMatrix();
      mesh.setMatrixAt(i,obj.matrix);
      const hue=Math.sin(x*4.951+z*3.127+yaw);
      mesh.setColorAt(i,tint.setRGB(.94+hue*.06,.94+hue*.03,.94-hue*.04));
      if(h>.68&&h<22)mesh.castShadow=true;
    }
    mesh.computeBoundingSphere();
    root.add(mesh);
  }
}

// Each surface can repeat independently while sharing one decoded image.
// Texture.clone() schedules an upload even when the source is still empty.
// Use a fresh wrapper so uploads wait for TextureLoader's onLoad callback.
export function packTexture(key,repeatX=1,repeatY=1){
  if(!Object.hasOwn(textures,key))return null;
  let group=surfaces.get(key);
  if(!group){
    const pending=[];
    const source=new T.TextureLoader().load('data:image/webp;base64,'+textures[key],()=>{
      for(const t of pending)t.needsUpdate=true;
      pending.length=0;
    });
    surfaces.set(key,group={source,pending});
  }
  const texture=new T.Texture();
  texture.source=group.source.source;
  texture.name='pack/'+key;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.anisotropy=4;
  texture.colorSpace=key.endsWith('Normal')?T.NoColorSpace:T.SRGBColorSpace;
  texture.repeat.set(repeatX,repeatY);
  if(group.source.image)texture.needsUpdate=true;
  else group.pending.push(texture);
  return texture;
}
