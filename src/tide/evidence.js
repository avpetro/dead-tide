import {district} from 'tide/ruins.js';
// Field cases are static, floor-anchored props. One draw per visible case.
// The latch and brass plates stay legible under each map's different light.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {entries} from 'tide/trail.js';
const material=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
const meshes=new Map();
function caseMesh(id){
  if(meshes.has(id))return meshes.get(id);
  const parts=[],seal=0x80ffd0,trim=0xbc965a,brass=0xe6bd69,ink=0x15262a;
  function put(g,x,y,z,c,tilt=0){
    g.rotateY(tilt).translate(x,y,z);
    const color=new T.Color(c),n=g.attributes.normal,floats=new Float32Array(n.count*3);
    for(let i=0;i<n.count;i++){
      const light=.68+.28*n.getY(i)+.13*n.getZ(i)+.11*n.getX(i);
      floats.set([color.r*light,color.g*light,color.b*light],3*i)
    }
    g.setAttribute('color',new T.BufferAttribute(floats,3));parts.push(g)
  }
  const box=(x,y,z,w,h,d,col,ry)=>put(new T.BoxGeometry(w,h,d),x,y,z,col,ry);
  const disc=(x,y,z,r,h,col)=>put(new T.CylinderGeometry(r,r,h,24),x,y,z,col);
  const hoop=(x,y,z,r,col)=>put(new T.TorusGeometry(r,.013,7,22).rotateX(-Math.PI/2),x,y,z,col);
  box(0,.245,0,.94,.45,.59,0x2a4141);
  box(0,.478,0,.96,.028,.61,seal);
  box(0,.544,0,.96,.1,.61,0x2a4645);
  box(0,.6,0,.82,.028,.48,ink);
  for(const k of [-1,1]){
    for(const x of [-.454,.454])box(x,.3,k*.281,.077,.592,.075,trim);
    for(const y of [.059,.42,.57])box(0,y,k*.297,.86,.04,.026,ink);
    for(const x of [-.315,.315]){
      box(x,.467,k*.319,.092,.166,.036,ink);
      box(x,.47,k*.345,.063,.119,.015,brass);
      box(x,.5,k*.35,.044,.036,.012,ink)
    }
    box(0,.26,k*.303,.39,.18,.025,ink);
    for(const x of [-.08,0,.08])box(x,.26,k*.321,.042,.12,.022,seal,.2);
  }
  // A map-specific keepsake sits in the felt recess.
  if(id==='Cellar key'||id==='Brass room key'){
    hoop(-.174,.65,0,.092,brass);box(.058,.65,0,.321,.032,.026,brass);
    for(const x of [.154,.211])box(x,.65,.04,.03,.032,.076,trim);
  }else if(id==='Bronze chalice'){
    disc(0,.653,0,.113,.046,trim);disc(0,.766,0,.036,.2,brass);
    put(new T.CylinderGeometry(.134,.058,.14,24),0,.903,0,trim);disc(0,.975,0,.11,.009,ink);
    hoop(0,.98,0,.132,brass);
  }else if(id==='Tide gauge'||id==='Diver’s watch'){
    box(0,.645,0,.56,.04,.124,0x966748);disc(0,.698,0,.14,.083,trim);
    disc(0,.744,0,.117,.02,0xffebbf);box(.015,.76,.025,.022,.012,.126,ink,.55);
  }else if(id==='Backup coil'){
    for(let i=0;i<7;i++)hoop(0,.644+i*.026,0,.145,i%2?brass:0xbe5c32);
  }else if(id==='Distress tape'){
    box(0,.653,0,.435,.078,.255,0x27221e);box(0,.699,0,.392,.012,.13,0xf6c57d);
    for(const x of [-.104,.104])disc(x,.706,0,.052,.019,ink)
  }else{
    box(0,.665,0,.36,.092,.326,0x803721,.15);box(0,.714,0,.302,.014,.282,0xe6d59a,.15);
    for(const z of [-.092,-.05,-.008,.034])box(-.03,.725,z,.19,.005,.011,ink,.15);
    disc(.092,.73,.056,.058,.016,id==='Wax seal'?0xbb271b:trim)
  }
  const mesh=new T.Mesh(mergeGeometries(parts),material);
  meshes.set(id,mesh);for(const g of parts)g.dispose();
  return mesh;
}
export function placeCases(scene,arena){
  const cases=entries(arena).map(q=>{
    const object=caseMesh(q.name).clone();
    object.position.set(q.x,q.floor,q.z);
    object.rotation.y=q.index*.78;object.visible=false;scene.add(object);
    return {object,q};
  });
  return (state,p,label)=>{
    const list=entries(district(arena.id,state.ruins));
    for(const {object,q:original} of cases){
      const q=list[original.index];
      object.position.y=q.floor;
      const d=Math.hypot(p.x-q.x,p.z-q.z);
      object.visible=!state.hunt&&!(state.found&(1<<q.index))&&d<32&&(p.floor<-.1)===(q.floor<0);
      if(!object.visible||d>8.5||d<2.15||Math.abs(p.floor-q.floor)>1)continue;
      label('case'+q.index,q.x,q.floor+1.24,q.z,'✧   '+q.name.toUpperCase(),'#94ffda');
    }
  }
}
