import * as T from 'three';

// Keep the original terrain vertices, normals, colours and UVs. Rebuild only
// the index list, and only when a tile crosses the camera's field of view.
export function tiledSurface(mesh,span){
  const {geometry:g}=mesh,{position}=g.attributes,index=g.index,source=index.array;
  const tiles=new Map(),point=new T.Vector3();
  for(let i=0;i<source.length;i+=3){
    point.fromBufferAttribute(position,source[i]);
    const key=Math.floor(point.x/span)*65536+Math.floor(point.z/span);
    let tile=tiles.get(key);
    if(!tile)tiles.set(key,tile={box:new T.Box3(),ids:[]});
    for(let j=i;j<i+3;j++){
      tile.ids.push(source[j]);
      tile.box.expandByPoint(point.fromBufferAttribute(position,source[j]));
    }
  }
  const active=new T.BufferAttribute(new source.constructor(source.length),1).setUsage(T.DynamicDrawUsage);
  g.setIndex(active);
  g.computeBoundingSphere();
  return frustum=>{
    let changed=false;
    for(const t of tiles.values()){
      const visible=frustum.intersectsBox(t.box);
      if(t.visible!==visible){changed=true;t.visible=visible}
    }
    if(!changed)return;
    let n=0;
    for(const t of tiles.values())if(t.visible){active.array.set(t.ids,n);n+=t.ids.length}
    g.setDrawRange(0,n);
    upload(active,n);
  };
}

function upload(a,n){
  if(!n)return;
  a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true;
}

// Static placements in the county already use world-space transforms.
// Index small clusters once, then submit one draw per shared model/surface.
// A cluster behind the player can still cast a shadow into the camera.
export function sceneryBatches(scene){
  const sources=[],groups=new Map(),mat=new T.Matrix4(),box=new T.Box3(),center=new T.Vector3();
  scene.traverse(source=>{
    if(!source.isInstancedMesh)return;
    const {geometry,material,castShadow}=source;
    const id=geometry.id+'/'+material.id+'/'+castShadow;
    let group=groups.get(id);
    if(!group)groups.set(id,group={geometry,material,castShadow,name:source.name,tiles:[],size:0});
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    const layer=source.parent.userData.trees?1:source.name==='County treeline'?2:0;
    // A cluster uploads as part of one shared draw. Smaller cells keep
    // a single visible roof corner from submitting an entire city block.
    const local=new Map(),span=layer?16:12;
    for(let i=0;i<source.count;i++){
      source.getMatrixAt(i,mat);
      box.copy(geometry.boundingBox).applyMatrix4(mat).getCenter(center);
      if(layer||source.parent.userData.shrub)center.setFromMatrixPosition(mat);
      if(layer===2)box.expandByScalar(mat.elements[5]*.8);
      const col=Math.floor(center.x/span),row=Math.floor(center.z/span);
      const key=col*65536+row;
      let tile=local.get(key);
      if(!tile){
        local.set(key,tile={box:new T.Box3(),parent:source.parent,matrices:[],colors:[],layer,x:(col+.5)*span,z:(row+.5)*span});
        group.tiles.push(tile);
      }
      tile.box.union(box);
      mat.toArray(tile.matrices,tile.matrices.length);
      const rgb=source.instanceColor.array;
      tile.colors.push(rgb[i*3],rgb[i*3+1],rgb[i*3+2]);
      group.size++;
    }
    sources.push(source);
  });
  for(const source of sources)source.removeFromParent();
  for(const group of groups.values()){
    const {size,geometry,material,castShadow,name}=group;
    const mesh=group.mesh=new T.InstancedMesh(geometry,material,size);
    mesh.name=name;mesh.castShadow=castShadow;mesh.receiveShadow=true;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(size*3),3).setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;
    scene.add(mesh);
    for(const t of group.tiles){
      t.matrices=new Float32Array(t.matrices);t.colors=new Float32Array(t.colors);
    }
  }
  return (frustum,shadow,mask,eye,ready,lite=false)=>{
    for(const {mesh,tiles} of groups.values()){
      let dirty=false;
      for(const t of tiles){
        let active=t.parent.visible;
        if(t.layer){
          // A 16 m tile can extend 11.32 m beyond its centre. Both
          // representations cover the transition band for every tree.
          const d=(t.x-eye.x)**2+(t.z-eye.z)**2;
          const cut=lite?62:96;
          active=t.layer===1?!ready||d<(cut+25)**2:ready&&d>(cut-25)**2;
        }else if(t.parent.userData.range){
          const r=t.parent.userData.range;
          const range=lite?(r<65?r*.33:r*.7):r;
          const dist=(t.x-eye.x)**2+(t.z-eye.z)**2;
          active=dist<range**2;
          const variant=t.parent.userData.shrub;
          if(variant)active=active&&variant===(!lite&&dist<24**2?1:2);
        }
        const visible=active&&((frustum.intersectsBox(t.box)&&!mask.hidden(t.box))||
          !!(shadow&&mesh.castShadow&&shadow.intersectsBox(t.box)));
        if(visible!==t.visible){t.visible=visible;dirty=true}
      }
      if(!dirty)continue;
      let n=0;
      for(const t of tiles)if(t.visible){
        mesh.instanceMatrix.array.set(t.matrices,16*n);
        mesh.instanceColor.array.set(t.colors,3*n);
        n+=t.colors.length/3;
      }
      mesh.count=n;mesh.visible=n>0;
      upload(mesh.instanceMatrix,n);upload(mesh.instanceColor,n);
    }
  };
}

// Project each nearby, solid wall away from the eye. A box is occluded
// only if all eight corners are behind the SAME rectangle. Doorways and
// the gaps between walls therefore remain open from either direction.
export function wallMask(walls){
  const planes=[];
  let count=0;
  function update(eye){
    count=0;
    for(const wall of walls){
      if((eye.x-wall.x)**2+(eye.z-wall.z)**2>64**2)continue;
      const alongX=wall.d>wall.w;
      const d=alongX?wall.x-eye.x:wall.z-eye.z,r=Math.abs(d);
      if(r<.5)continue;
      const side=alongX?eye.z:eye.x;
      const center=(alongX?wall.z:wall.x)-side,half=(alongX?wall.d:wall.w)*.5-.02;
      const a=planes[count]??={};
      count++;
      a.alongX=alongX;a.x=eye.x;a.z=eye.z;a.y=eye.y;
      a.sign=Math.sign(d);a.distance=r+.02;
      a.left=(center-half)/r;a.right=(center+half)/r;
      const base=wall.base||0;
      a.bottom=(base+.02-eye.y)/r;a.top=(base+wall.h-.02-eye.y)/r;
    }
  }
  function hidden({min,max}){
    for(let i=0;i<count;i++){
      const a=planes[i];
      const n=a.sign>0?min:max,f=a.sign>0?max:min;
      const near=a.sign*(a.alongX?n.x-a.x:n.z-a.z);
      if(near<=a.distance)continue;
      const far=a.sign*(a.alongX?f.x-a.x:f.z-a.z);
      // The extrema of each linear inequality occur at one of the two
      // depth bounds, so no eight-corner loop or perspective divide.
      if((a.alongX?min.z-a.z:min.x-a.x)<=a.left*(a.left>0?far:near))continue;
      if((a.alongX?max.z-a.z:max.x-a.x)>=a.right*(a.right>0?near:far))continue;
      if(min.y-a.y<=a.bottom*(a.bottom>0?far:near))continue;
      if(max.y-a.y>=a.top*(a.top>0?near:far))continue;
      return true;
    }
    return false;
  }
  return {update,hidden};
}
