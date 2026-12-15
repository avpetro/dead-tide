import {fieldMap} from 'tide/field-materials.js';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// Baked vertex colours let every fixed panel, light, rail and window share
// one draw. Wheels share a second draw with a per-axle rotation.
const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.27});
// The measured paint pattern stays in local space even on spinning wheels.
// The vertex finish distinguishes rubber, glass, chrome and enamel in one draw.
paint.userData.reflective=true;
paint.onBeforeCompile=s=>{
  s.uniforms.patina={value:fieldMap('rusty_painted_metal')};
  s.uniforms.agedMetal={value:fieldMap('rusty_painted_metal','-arm')};
  s.vertexShader='attribute vec2 finish;varying vec2 polish;varying vec3 panel,axis;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    panel=position;axis=normal;polish=finish;`);
  s.fragmentShader='uniform sampler2D patina,agedMetal;varying vec3 panel,axis;varying vec2 polish;\n'+s.fragmentShader
    .replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 w=pow(abs(axis),vec3(4.));w/=max(.0001,dot(w,vec3(1.)));
      vec3 dirt=texture2D(patina,panel.zy*.62).rgb*w.x+texture2D(patina,panel.xz*.62).rgb*w.y+
        texture2D(patina,panel.xy*.62).rgb*w.z;
      float wear=texture2D(agedMetal,(panel.xy+panel.z*vec2(.77,.35))*.64).g;
      float grime=(1.-smoothstep(.35,1.41,panel.y))*(.25+.75*wear);
      diffuseColor.rgb*=.66+.92*dirt;
      float faded=dot(diffuseColor.rgb,vec3(.25,.63,.12));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(faded),.13);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.081,.047),grime*.42);`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(polish.x+.22*(wear-.5)+.16*grime,.11,.98);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=polish.y;');
};
const rubber=0x161b20,trim=0x2d3942,chrome=0xafbfbe,glass=0x284757,sky=0x7498a5;
const bone=0xffe5b6,amber=0xf79a20,red=0xef3925,sea=0x176761,half=Math.PI/2;
const colors={pickup:amber,rig:0x427779,tractor:0x599344,combine:0xd94b21,atv:red,bus:0xf5a018,plane:bone,heli:0xe45922,boat:sea};
const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,20);
const corners=new RoundedBoxGeometry(1,1,1,1,.16);
const globe=new T.SphereGeometry(.5,24,12);
function builder(){
  const positions=[],normals=[],colors=[],finishes=[],indices=[];
  const v=new T.Vector3(),n=new T.Vector3(),matrix=new T.Matrix3(),c=new T.Color(),part=new T.Object3D();
  function add(geo,x,y,z,w,h,d,color,rx=0,ry=0,rz=0){
    part.position.set(x,y,z);part.rotation.set(rx,ry,rz,'YXZ');part.scale.set(w,h,d);
    part.updateMatrix();matrix.getNormalMatrix(part.matrix);
    const {position,normal}=geo.attributes,base=positions.length/3;
    c.setHex(color);
    const finish=color===glass||color===sky?[.13,.72]:color===rubber?[.92,.015]:
      color===chrome?[.29,.9]:color===trim?[.64,.34]:[.42,.38];
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(part.matrix);
      n.fromBufferAttribute(normal,i).applyNormalMatrix(matrix);
      positions.push(v.x,v.y,v.z);normals.push(n.x,n.y,n.z);
      const shade=.88+.12*n.y;
      colors.push(c.r*shade,c.g*shade,c.b*shade);finishes.push(...finish);
    }
    if(geo.index)for(const i of geo.index.array)indices.push(base+i);
    else for(let i=0;i<position.count;i++)indices.push(base+i);
  }
  function finish(){
    const geo=new T.BufferGeometry();
    for(const [key,list] of Object.entries({position:positions,normal:normals,color:colors})){
      geo.setAttribute(key,new T.Float32BufferAttribute(list,3));
    }
    geo.setAttribute('finish',new T.Float32BufferAttribute(finishes,2));
    geo.setIndex(indices);geo.computeBoundingSphere();
    return geo;
  }
  return {finish,add,box:(...a)=>add(cube,...a),panel:(...a)=>add(corners,...a),
    drum:(...a)=>add(cylinder,...a),oval:(...a)=>add(globe,...a)};
}
let tyre;
function wheel(){
  if(tyre)return tyre;
  const {add,drum,box,finish}=builder();
  add(new T.TorusGeometry(.76,.24,9,24),0,0,0,1,1,1,rubber,0,half);
  drum(0,0,0,1.36,.42,1.36,trim,0,0,half);
  for(const s of [-1,1]){
    drum(s*.22,0,0,1.11,.04,1.11,chrome,0,0,half);
    drum(s*.25,0,0,.89,.05,.89,trim,0,0,half);
    for(let i=0;i<3;i++)box(.278*s,0,0,.04,.92,.115,chrome,i*Math.PI/3);
    drum(s*.3,0,0,.37,.08,.37,amber,0,0,half);
  }
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10;
    box(0,.968*Math.cos(a),.968*Math.sin(a),.35,.09,.145,0x282b2e,a);
  }
  return tyre=finish();
}
function cabin(b,y,z,w,h,d,color,bars){
  const {panel,box}=b;
  panel(0,y,z,w,h,d,glass);
  panel(0,y+h*.52,z,w+.15,.16,d+.22,color);
  panel(0,y-h*.48,z,w+.06,.12,d+.1,trim);
  for(const s of [-1,1]){
    box(s*w*.493,y+h*.29,z,.03,.065,d*.89,sky);
    for(let i=0;i<=bars;i++){
      box(s*w*.49,y,z+d*(i/bars-.5)*.91,.105,h,.085,color);
    }
    box(0,y+h*.28,z+s*d*.494,w*.86,.075,.035,sky);
    box(s*w*.465,y,z+s*d*.47,.12,h,.1,trim);
  }
}
function land(b,kind,color,axles){
  const {box,panel,drum}=b;
  const bus=kind==='bus',quad=kind==='atv',tractor=kind==='tractor',combine=kind==='combine';
  const w=quad?1.27:2.32,l=quad?2.45:bus?8:5.5,nose=-l/2,tail=l/2;
  const cabZ=bus?0:tractor?.45:combine?-.83:-.36;
  const accent=tractor?amber:bus?rubber:kind==='rig'?bone:sea;
  const wheels=kind==='rig'?[-1.82,.58,1.96]:[-l*.32,l*.32];
  panel(0,.63,0,w*.87,.42,l-.16,rubber);
  panel(0,.99,0,w,.66,l,color);
  panel(0,.7,nose,w+.13,.31,.28,trim);
  panel(0,.64,tail,w+.12,.23,.29,chrome);
  panel(0,1.06,nose-.01,w*.52,.46,.15,rubber);
  for(let i=-2;i<=2;i++)box(0,1.06+i*.072,nose-.1,w*.45,.024,.035,chrome);
  panel(0,.81,tail+.055,.55,.19,.05,bone);
  for(const s of [-1,1]){
    const x=s*w/2;
    panel(x*.764,1.13,nose-.016,w*.19,.265,.16,trim);
    panel(x*.764,1.15,nose-.089,w*.145,.166,.081,0xfff4cc);
    panel(x*.77,1.12,tail-.016,.23,.39,.18,rubber);
    panel(x*.77,1.16,tail+.063,.175,.22,.06,red);
    box(x*.77,1,tail+.089,.16,.074,.03,amber);
    box(x,1.22,0,.039,.114,l*.92,accent);
    panel(x,.56,0,.29,.105,quad?.84:1.95,chrome);
    for(const z of wheels){
      const large=tractor&&z>0||combine&&z<0;
      const r=quad?.39:large?.86:bus?.61:.54;
      axles.push({x,y:r,z,r});
      panel(x,r*2+.094,z,r*.83,.14,r*2.45,tractor?color:trim);
    }
    if(!quad){
      const front=cabZ-(bus?3.39:.86);
      box(x*1.08,1.67,front,.44,.06,.06,trim);
      panel(x*1.23,1.81,front,.195,.36,.14,rubber);
      box(x*1.23,1.82,front+.08,.15,.27,.025,chrome);
      box(x,1.38,cabZ+.49,.095,.07,.245,trim);
    }
  }
  if(quad){
    panel(0,1.34,.27,.72,.24,1.34,trim,-.08);
    panel(0,1.45,-.62,.89,.43,.57,color,.3);
    drum(0,1.63,-.51,.08,.45,.08,trim,-.45);
    drum(0,1.81,-.4,.12,1.32,.12,rubber,0,0,half);
    for(let i=-2;i<=2;i++)box(i*.227,1.41,.95,.065,.065,.54,chrome);
    return;
  }
  const high=tractor||combine;
  panel(0,1.38,cabZ,w-.02,.33,bus?7.78:2.23,color);
  cabin(b,high?2.17:1.92,cabZ,w-.24,high?1.34:.91,bus?7.56:1.95,bus?bone:color,bus?8:2);
  if(bus){
    for(const s of [-1,1])for(let i=0;i<3;i++)box(s*1.16,.93+i*.16,0,.04,.059,7.65,rubber);
    for(let i=-2;i<=2;i++)panel(i*.35,2.39,-3.78,.18,.13,.18,red);
    for(const z of [-2,1.9])panel(0,2.54,z,1.75,.19,1.19,chrome);
  }else if(tractor){
    panel(0,1.51,-1.53,1.55,.74,2.33,color);
    drum(-.71,2.12,-1.28,.15,1.6,.15,trim);
    drum(0,2.99,cabZ,.26,.22,.26,amber);
    for(let i=0;i<6;i++)box(0,1.43+i*.064,-2.68,1.29,.041,.036,rubber);
  }else if(combine){
    panel(0,1.91,1.49,2.62,1.92,2.47,color);
    panel(0,2.86,1.49,2.79,.21,2.6,trim);
    panel(0,.64,-3.52,6.2,.49,1.74,color);
    drum(0,1.21,-3.66,.62,6.17,.62,trim,0,0,half);
    for(let i=-3;i<=3;i++)drum(i,1.21,-3.66,1.28,.094,1.28,amber,0,0,half);
    for(let i=0;i<6;i++)box(0,1.21+.54*Math.sin(i*1.047),-3.66+.54*Math.cos(i*1.047),6,.074,.074,chrome);
  }else{
    panel(0,1.36,-1.99,2.06,.23,1.57,color,.075);
    for(const s of [-1,1]){
      panel(s*1.034,1.42,1.64,.238,.5,2.13,color);
      panel(s*1.034,1.69,1.64,.242,.089,2.13,trim);
      box(s*.7,1.49,-1.99,.18,.04,1.17,accent,.075);
      for(let i=-1;i<=1;i++)box(s*1.16,1.36,i*.21-.74,.06,.32,.088,bone,-.38);
    }
    panel(0,1.42,tail-.11,2.19,.53,.23,color);
    panel(0,1.47,tail+.01,1.36,.24,.04,accent);
    panel(0,1.51,tail+.04,.36,.083,.06,chrome);
    drum(0,1.86,1.59,.8,1.34,.8,trim);
    for(let i=0;i<4;i++)drum(0,1.67+.25*i,1.59,.91,.09,.91,chrome);
    panel(0,2.52,-1.1,1.56,.13,.15,rubber);
    for(let i=-3;i<=3;i++)box(i*.208,2.52,-1.18,.17,.086,.04,0xfff4cc);
  }
}

// Elliptical sections along the hull or tail make one continuous curved skin.
function shell(b,rows,color){
  const geo=new T.BufferGeometry(),vertices=[],faces=[],count=24;
  rows.forEach(([z,y,w,h],j)=>{
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count;
      vertices.push(Math.cos(a)*w,y+h*Math.sin(a),z);
      if(j){
        const k=j*count+i,l=j*count+(i+1)%count;
        faces.push(k-count,l-count,k,l-count,l,k);
      }
    }
  });
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setIndex(faces);geo.computeVertexNormals();b.add(geo,0,0,0,1,1,1,color);
}
function launch(b){
  const {panel,oval,drum,box}=b;
  shell(b,[[-3.8,1,0,0],[-3.12,.66,.87,.48],[-2,.51,1.38,.7],[0,.44,1.51,.76],[3,.47,1.4,.67],[3.08,.58,0,0]],sea);
  oval(0,1,-.21,2.94,.46,6.97,bone);
  panel(0,1.06,.52,2.78,.26,5.15,bone);
  panel(0,1.51,-.54,2.31,.75,2.56,amber);
  cabin(b,2.05,-.54,2.26,.85,2.39,bone,2);
  for(const s of [-1,1]){
    panel(s*1.36,1.23,.32,.13,.27,5.5,sea);
    for(let i=-2;i<3;i++)drum(1.45*s,.88,i,.28,.73,.28,trim,s*.19);
    panel(.63*s,1.32,2.16,.85,.36,.64,sea);
    drum(.87*s,2.86,.36,.05,1.15,.05,chrome);
  }
  box(0,2.68,0,1.42,.12,.29,trim);
  panel(0,1,3.32,.88,1.32,.78,trim,.08);
}
function aircraft(b,plane,color,axles){
  const {panel,box,drum,oval}=b;
  const stripe=plane?red:bone;
  shell(b,[[-2.19,1.46,0,0],[-2.02,1.41,.56,.47],[-1.5,1.36,.84,.69],[-.4,1.34,.97,.89],
    [.62,1.36,.92,.81],[1.55,1.49,.68,.53],[3,1.65,.34,.29],[5.19,1.8,.156,.19],[5.39,1.79,0,0]],color);
  oval(0,1.79,-.62,1.84,1.29,2.93,glass,-.13);
  panel(0,2.35,-.29,1.58,.15,1.67,color);
  panel(0,1.87,-1.83,.086,1.44,.081,color,.47);
  panel(0,2.24,4.86,.14,1.67,.92,stripe,.34);
  panel(0,1.81,4.43,plane?3.92:1.83,.11,.92,color);
  for(const s of [-1,1]){
    panel(.9*s,1.43,-.19,.13,.17,2.09,stripe);
    panel(.9*s,1.95,-.48,.09,.8,.09,color,.21);
    panel(.437*s,1.63,2.37,.08,.12,2.1,stripe,0,-s*.207);
    if(plane){
      panel(s*2.84,2.46,-.23,5.78,.23,1.58,bone,0,-s*.036,s*.035);
      panel(s*5.49,2.56,-.13,.44,.24,1.52,red,0,-s*.036);
      box(s*3.67,2.48,.523,3.27,.04,.07,trim,0,-s*.036,s*.035);
      drum(s*2.34,1.76,-.04,.071,3.56,.071,trim,0,0,-s*1.16);
      drum(s*.87,.68,-.3,.122,1.1,.122,chrome,0,0,s*.59);
      axles.push({x:s*1.15,y:.36,z:-.3,r:.36});
    }else{
      panel(s*.85,.16,.05,.16,.23,3.98,trim);
      for(const z of [-.9,.9])drum(s*.68,.49,z,.12,.84,.12,trim,0,0,s*.48);
      oval(s*.48,2.18,.59,.62,.75,2.11,color);
      drum(s*.48,2.26,1.48,.41,.51,.41,trim,half);
    }
  }
  if(plane){
    oval(0,1.46,-2.04,1.24,1.1,.6,red);
    drum(0,.73,3.97,.096,1.66,.096,trim,-.26);
    axles.push({x:0,y:.23,z:4.13,r:.23});
  }else{
    drum(0,2.59,0,.2,.78,.2,trim);drum(0,2.91,0,.62,.18,.62,chrome);
    drum(.16,2.42,4.88,.68,.22,.68,trim,0,0,half);
  }
}
export function vehicleBody(kind){
  const b=builder(),root=new T.Group(),axles=[];
  if(kind==='plane'||kind==='heli')aircraft(b,kind==='plane',colors[kind],axles);
  else if(kind==='boat')launch(b);
  else land(b,kind,colors[kind],axles);
  const body=new T.Mesh(b.finish(),paint);
  body.castShadow=body.receiveShadow=true;root.add(body);
  let spin;
  if(axles.length){
    const wheels=new T.InstancedMesh(wheel(),paint,axles.length),part=new T.Object3D();
    root.add(wheels);wheels.castShadow=wheels.receiveShadow=true;
    wheels.instanceMatrix.setUsage(T.DynamicDrawUsage);
    spin=distance=>{
      for(let i=0;i<axles.length;i++){
        const a=axles[i];
        a.turn=((a.turn||0)-distance/a.r)%(2*Math.PI);
        part.position.set(a.x,a.y,a.z);part.scale.set(a.r*1.48,a.r,a.r);
        part.rotation.x=a.turn;part.updateMatrix();wheels.setMatrixAt(i,part.matrix);
      }
      wheels.instanceMatrix.needsUpdate=true;
    };
    spin(0);
  }
  return {root,spin,axles};
}
