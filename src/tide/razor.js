import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Merged once for the match. A single instanced draw represents every
// installed window on a map, with its own wear tint and remaining height.
function wireMesh(){
  const parts=[];
  function shade(g,col){
    const n=g.attributes.position.count,color=new T.Color(col),arr=new Float32Array(3*n);
    for(let i=0;i<n;i++)color.toArray(arr,i*3);
    g.setAttribute('color',new T.BufferAttribute(arr,3));
    parts.push(g);
  }
  const tau=Math.PI*2;
  for(const row of [0,1]){
    const shape=[];
    for(let i=0;i<=120;i++){
      const u=i/120,theta=tau*(10*u+row*.3);
      const x=u-.5,y=.32+.55*row+.291*Math.sin(theta)-.079*Math.sin(Math.PI*u);
      const z=.14*Math.cos(theta);
      shape.push(new T.Vector3(x*3,y,z));
      if(i%5===0){
        for(const dir of [-1,1])shade(new T.BoxGeometry(.005,.14,.014).rotateZ(.27*dir).translate(x,y,z),0x887e6e);
      }
    }
    // Normalize the channel after bending it so the facade's width
    // scales the loop spacing without inflating the wire diameter.
    shade(new T.TubeGeometry(new T.CatmullRomCurve3(shape),160,.011,4,false).scale(1/3,1,1),0x8d8c82);
    shade(new T.BoxGeometry(1,.027,.025).translate(0,.26+.57*row,.119),0x74706a);
  }
  for(const s of [-1,1]){
    shade(new T.BoxGeometry(.021,1.19,.063).translate(.493*s,.58,0),0x665a4d);
    for(const y of [.18,.79,.90])shade(new T.BoxGeometry(.022,.065,.065).translate(.493*s,y,0),0xd69343);
  }
  shade(new T.BoxGeometry(.116,.16,.025).translate(0,.805,.15),0xd59a53);
  for(const side of [-1,1]){
    for(let i=-1;i<=1;i++)shade(new T.BoxGeometry(.014,.133,.01).rotateZ(.241).translate(i*.029,.805,.15+.016*side),0x3a352e);
  }
  const g=mergeGeometries(parts);
  for(const p of parts)p.dispose();
  return g;
}
let shape;
const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.26,roughness:.51,emissive:0x17130c});
export function buildWire(scene,arena){
  let mesh,last='';
  const transform=new T.Object3D(),color=new T.Color();
  return function update(t,state){
    const wires=state.wires||[];
    if(!wires.length&&!mesh)return;
    const signature=wires.map(w=>w.key+'@'+w.hp).join(';');
    if(last===signature)return;
    last=signature;
    if(!mesh){
      mesh=new T.InstancedMesh(shape??=wireMesh(),material,arena.fixed.upper.filter(b=>b.kind==='sill').length);
      mesh.frustumCulled=false;scene.add(mesh);
    }
    mesh.visible=wires.length>0;mesh.count=wires.length;
    for(let i=0;i<wires.length;i++){
      const w=wires[i],wear=(100-w.hp)/100;
      transform.rotation.set(0,Math.atan2(w.dx,w.dz),.09*wear);
      transform.position.set(w.x,w.floor+.85,w.z);
      transform.scale.set(w.width,1-.36*wear,1);
      transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);
      mesh.setColorAt(i,color.setRGB(1,1-wear*.78,1-wear*.87));
    }
    mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
}
