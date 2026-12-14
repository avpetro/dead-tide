import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {tapes} from 'tide/blackpine-tapes.js';
import {dist} from 'tide/shared.js';
import {sound} from 'tide/audio.js';

// Three trail recorders. Bake all of the bolts, reels, signal vanes and
// weathered timbers into a single draw per post plus a separate pilot light.
const installed=new WeakMap();
const bark=0x674e38,iron=0x303639,metal=0x929c9e,bone=0xf4dca3,paint=0xc65719;
const half=Math.PI/2;
function deck(index,shell){
  const parts=[];
  function add(g,c,x,y,z){
    g.translate(x,y,z);
    const rgb=new T.Color(c),data=new Float32Array(g.attributes.position.count*3);
    for(let j=0;j<data.length;j+=3)rgb.toArray(data,j);
    g.setAttribute('color',new T.BufferAttribute(data,3));
    parts.push(g);
  }
  function box(x,y,z,w,h,d,c,tilt=0){add(new T.BoxGeometry(w,h,d).rotateZ(tilt),c,x,y,z)}
  function dial(x,y,z,r,d,c){add(new T.CylinderGeometry(r,r,d,16).rotateX(half),c,x,y,z)}
  box(0,.85,0,.25,1.7,.25,bark);
  box(0,.12,0,.49,.24,.49,iron);
  for(const y of [.56,.65,1.52])box(0,y,0,.272,.044,.272,metal);
  for(const s of [-1,1])box(.163*s,.27,0,.063,.53,.092,iron,-s*.46);
  box(0,1.13,.133,.63,.65,.28,paint);
  box(0,1.14,.276,.56,.56,.035,iron);
  box(0,1.24,.293,.52,.279,.014,0x6c7470);
  for(const side of [-1,1]){
    const x=.129*side;
    dial(x,1.24,.315,.111,.045,bone);
    dial(x,1.24,.342,.076,.012,0x523327);
    dial(x,1.24,.353,.024,.027,metal);
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3+side;
      dial(x+.049*Math.sin(a),1.24+.049*Math.cos(a),.352,.016,.012,iron);
    }
    for(const y of [.886,1.39])dial(.252*side,y,.301,.009,.019,metal);
  }
  box(0,1.075,.328,.365,.02,.017,0x422e22);
  for(let i=-2;i<=2;i++)box(.082*i,.974,.315,.07,.089,.066,i===-2?paint:bone);
  box(0,1.469,.118,.74,.061,.49,iron);
  box(0,1.637,0,.27,.035,.27,iron);
  box(0,1.839,0,.27,.052,.27,iron);
  for(const x of [-.102,.102])for(const z of [-.102,.102])box(x,1.735,z,.018,.186,.018,iron);
  // The number of white aerial vanes matches the tape's place in the story.
  box(-.256,1.96,.055,.028,1.05,.028,metal);
  for(let i=0;i<=index;i++)box(-.256,2.39-.125*i,.055,.41,.04,.051,bone);
  const body=new T.Mesh(mergeGeometries(parts),shell);
  body.castShadow=true;body.receiveShadow=true;
  const lamp=new T.Mesh(new T.CylinderGeometry(.115,.115,.19,10),new T.MeshBasicMaterial({toneMapped:false}));
  lamp.position.y=1.736;body.add(lamp);
  const q=tapes[index];
  body.rotation.y=Math.atan2(-q.x,-q.z);
  body.position.set(q.x,0,q.z);
  return {body,lamp,near:false};
}
export function drawTapes(scene,s,p,label){
  let rows=installed.get(scene);
  if(!s.keep){
    if(rows)for(const r of rows){r.body.visible=false;r.near=false}
    return;
  }
  if(!rows){
    const shell=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:.18});
    rows=tapes.map((_,i)=>deck(i,shell));installed.set(scene,rows);
    scene.add(...rows.map(r=>r.body));
  }
  for(const [i,r] of rows.entries()){
    const q=tapes[i],found=!!(s.tapes&(1<<i)),distance=dist(p,q);
    r.body.visible=true;
    if(found){r.lamp.material.color.setHex(0x314342);continue}
    const glow=.73+.26*Math.sin(s.age*3.3+i);
    r.lamp.material.color.setRGB(.18*glow,1.7*glow,3.6*glow);
    if(distance>13){r.near=false;continue}
    if(distance<9&&!r.near&&p.hp>0&&!s.paused){
      r.near=true;
      sound('tapeSignal',.54);
    }
    if(distance<10&&distance>2.35)label('archive'+i,q.x,2.64,q.z,'RANGER TAPE   /   '+q.time,'#87ecff');
  }
}
