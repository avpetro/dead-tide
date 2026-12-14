// Leviathans. All three share the host's hip, chest and skull transforms.
// The rest-space skin attributes move with one skinned draw per creature.
import * as T from 'three';
import {bossSculpt} from 'tide/sculpt.js';
import {makePose,stepPose,wardenPose,swimLimbs} from 'tide/pose.js';
const {sin,cos,hypot,min,max,PI,acos,atan2}=Math;
const unit=x=>min(1,max(0,x)),mix=(a,b,t)=>a+(b-a)*t;
const templates=new Map();
let texture,preparing=false;
function finish(){
  let idx=345438;
  const rand=()=>((idx=(Math.imul(1664525,idx)+1013904223)>>>0)/4294967296);
  const n=256,raw=new Uint8Array(n*n*4);
  const noise=[4,8,16,32,64,128].map(res=>{
    const lut=Float32Array.from({length:res*res},rand);
    return (x,y)=>{
      const u=(x%n)*res/n,t=(y%n)*res/n,a=u|0,b=t|0,c=(a+1)%res,d=(b+1)%res;
      return mix(mix(lut[b*res+a],lut[b*res+c],u-a),mix(lut[d*res+a],lut[d*res+c],u-a),t-b)
    }
  });
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4;
    const salt=noise.reduce((a,fn,j)=>a+fn(x,y)*[.22,.21,.2,.14,.13,.1][j],0);
    raw[i]=unit((salt-.5)*2.21+.5)*255;
    raw[i+1]=unit(noise[3](x,y)*.67+rand()*.33)*255;
    raw[i+2]=rand()*255;raw[i+3]=unit(noise[1](x*4,y)*.56+noise[3](x*2,y)*.44)*255;
  }
  const map=new T.DataTexture(raw,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.needsUpdate=map.generateMipmaps=true;
  return map
}
function tissue(light,pigment){
  texture??=finish();
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.5});
  m.onBeforeCompile=sh=>{
    sh.uniforms.skinTile={value:texture};sh.uniforms.flare=light;
    sh.uniforms.ichor={value:new T.Color(pigment)};
    const common='varying vec3 WN; varying vec3 WP; varying vec3 WM;\n';
    sh.vertexShader=common+'attribute vec3 tissue;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      WN=normal;WP=position;WM=tissue;
    `);
    sh.fragmentShader=common+'uniform vec3 ichor; uniform sampler2D skinTile; uniform float flare;\n'+sh.fragmentShader
    .replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 axis=pow(abs(WN),vec3(4.)); axis/=max(.001,dot(axis,vec3(1.)));
      vec3 tile=WP*1.38;
      vec4 grain=texture2D(skinTile,tile.yz)*axis.x+
       texture2D(skinTile,tile.xz)*axis.y+texture2D(skinTile,tile.xy)*axis.z;
      float fiber=grain.a*.37+grain.g*.22+grain.r*.41;
      float bruise=smoothstep(.535,.69,fiber);
      float vein=1.-smoothstep(.008,.039,abs(fiber-.572));
      float bone=WM.x;
      diffuseColor.rgb*=mix(vec3(.74,.72,.82),vec3(1.27,1.14,.98),grain.a);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.21,.22),bruise*(1.-.56*bone));
      diffuseColor.rgb*=mix(.56,1.32,smoothstep(.06,.84,grain.g+.38*grain.b-.18))*(1.-vein*.46);
      diffuseColor.rgb*=mix(.62,1.13,smoothstep(.14,.68,grain.r));
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(WM.y+.23*(grain.g-.5)-.095*bruise,.17,.89);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float relief=(grain.r+.31*grain.g+.19*grain.b-.21*vein)*.0017;
      vec3 tx=dFdx(-vViewPosition),ty=dFdy(-vViewPosition);
      vec3 tr=cross(ty,normal),ts=cross(normal,tx);
      float det=dot(tx,tr);
      vec3 grad=dFdx(relief)*tr+dFdy(relief)*ts;
      normal=normalize(normal-sign(det)*grad/max(abs(det),1e-6)*(1.-smoothstep(3.,12.,vViewPosition.z)));
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float hot=WM.z*flare*(grain.r*.89+.4)*(1.-.72*vein);
      totalEmissiveRadiance+=ichor*hot+vec3(1.,.7,.41)*max(0.,WM.z-1.)*.32*flare;
    `)
  };
  return m;
}
function buildModel(strain){
  const pigment=strain==='brood'?0xc1e64d:strain==='maw'?0xff2354:0xff6b21;
  return bossSculpt(strain,pigment);
}

// Prepare CPU-side skin data separately from the first encounter. A visit
// to the field guide can populate a template before its idle turn arrives.
export function prepareBosses(){
  if(preparing)return;
  preparing=true;
  const queue=['texture','breaker','brood','maw'];
  function schedule(){
    if(typeof requestIdleCallback==='function')requestIdleCallback(bake,{timeout:2400});
    else setTimeout(bake,180);
  }
  function bake(){
    const job=queue.shift();
    if(job==='texture')texture??=finish();
    else if(!templates.has(job))templates.set(job,buildModel(job));
    if(queue.length)schedule();
  }
  schedule();
}

export function createWarden(strain='breaker'){
  const brood=strain==='brood',maw=strain==='maw',breaker=!brood&&!maw;
  if(!templates.has(strain))templates.set(strain,buildModel(strain));
  const {geo,rig,pigment}=templates.get(strain);
  const light={value:1},bodyMaterial=tissue(light,pigment);
  const root=new T.Group(),body=new T.SkinnedMesh(geo,bodyMaterial);
  root.add(body);body.receiveShadow=body.castShadow=true;body.boundingSphere=geo.boundingSphere;
  const bones=[],j={};
  for(const pt of rig){
    const bone=new T.Bone(),parent=rig[pt.parent];
    bone.name=pt.name;bones.push(bone);j[pt.name]=bone;
    if(parent){
      bones[pt.parent].add(bone);
      bone.position.set(pt.x-parent.x,pt.y-parent.y,pt.z-parent.z)
    }else{body.add(bone);bone.position.set(pt.x,pt.y,pt.z)}
  }
  const motion=makePose('warden');
  body.bind(new T.Skeleton(bones));body.scale.set(...motion.scale);
  const sides=[-1,1].map(s=>({s,thigh:j['thigh'+s],shin:j['shin'+s],boot:j['boot'+s],upper:j['upper'+s],fore:j['fore'+s],palm:j['palm'+s]}));
  function update(dt,t,speed=0,attack=0,hurt=0,dead=0,charge=0,climb=0,gait,rest=0,state){
    stepPose(motion,dt,speed,hurt,gait,state);
    const {fall,alive,slam,lifted,strike,flinch,movement,stride,swing,sway,hipHeight,lean,
      position,hip,chest,head,pull,tuck}=wardenPose(motion,t,attack,charge,rest,dead,climb);
    j.hips.position.set(...position);
    j.hips.rotation.set(...hip);
    j.chest.rotation.set(...chest);
    j.head.rotation.set(...head);
    const beat=sin(t*5.86)*.5+.5,pulse=beat**5+.41*(.5+.5*sin(t*11.72+.62))**6;
    j.jaw.rotation.x=alive*((maw?.105:.03)+.064*sin(t*(brood?8:4))+.31*strike+.32*lifted-.057*slam)+fall*.28;
    if(brood)j.clutch.scale.setScalar(1+alive*(pulse*.058+.205*lifted-.082*slam));
    for(const s of [-1,1]){
      if(brood){
        j['sacs'+s].scale.setScalar(1+alive*(pulse*.04+.178*lifted-.068*slam));
        j['sacs'+s].rotation.z=.055*sin(t*3.35+s)+s*.061*sway*movement;
        j['spur'+s].rotation.set(-.109+.18*sin(t*2.04+s),-s*(.17+.166*swing*movement+.52*strike),s*(.085+.116*cos(t*2.09+s)+.368*lifted-.473*slam-.768*fall));
        j['hook'+s].rotation.x=-.28+.21*sin(t*3.74+s)-.668*strike+.366*lifted;
      }
      if(maw)for(let i=0;i<2;i++){
        const key='whip'+s+'_'+i,u=t*3.25+i*PI+s;
        j[key].rotation.set(.19*cos(u),-s*(.235+.193*sin(u*.7)+.318*strike+.484*slam),
          s*(.03+.139*sin(u)+.318*lifted-i*.417-.442*fall));
        j[key+'Tip'].rotation.set(.296*sin(u+.85)-.764*lifted+.257*slam,-s*(.268+.33*cos(u+.73)+.467*slam),.16*sin(u*.77))
      }
    }
    for(const {s,thigh,shin,boot,upper,fore,palm} of sides){
      const lift=max(0,s*sway)*movement,dz=stride*s*swing+s*.08*(1-movement),dy=hipHeight-.162-.136*lift+s*.01*sway*movement;
      const bend=acos(unit(hypot(dz,dy)/1.08)),a=-atan2(dz,dy)-bend;
      thigh.rotation.set(mix(a,.083,fall),s*.066,s*(.048+.067*slam+.2*fall));
      shin.rotation.x=mix(2*bend,.083,fall);
      boot.rotation.set(mix(-a-2*bend+.319*lift,-.027,fall),s*.069,-s*.05);
      const slant=s*((breaker?.234:maw?.279:.184)+.15*lifted-.1*slam+.27*fall);
      const armSwing=(breaker?.25:maw?.48:.36)*s*swing*movement;
      const armX=mix(-.223+.134*s+armSwing+.062*sin(t*2.21+s)-1.52*strike-.32*flinch-.5*(motion.duck||0),-2.69+.21*(motion.duck||0), lifted);
      upper.rotation.set(mix(mix(armX,-lean-.12,slam),.15,fall),-s*(.12+.1*strike),slant,'YXZ');
      fore.rotation.set(mix(mix(-.49-.082*sin(t*2.08+s)-.24*lifted,-.09,slam),.07,fall),-s*.046,-s*.074);
      palm.rotation.set(.08+.052*sin(2*t),s*.1,s*.051);
      if(motion.swim)swimLimbs(motion,s,thigh,shin,boot,upper,fore,palm,alive,strike,lifted);
      if(pull){
        const grip=.5+.5*s*cos(8*PI*unit(climb/.74));
        thigh.rotation.x=mix(thigh.rotation.x,-1.49+grip*.81,pull)-.29*tuck;
        shin.rotation.x=mix(shin.rotation.x,1.52-grip*.62,pull);
        boot.rotation.x=mix(boot.rotation.x,.17,pull);
        upper.rotation.x=mix(upper.rotation.x,-1.12-grip*1.32,pull)+tuck*.82;
        fore.rotation.x=mix(fore.rotation.x,-1.12+grip*.59,pull);
      }
    }
    light.value=alive*(.57+(.061+.115*brood)*pulse+.016*sin(t*24)+1.79*charge+.9*slam+.52*flinch);
  }
  update(0,0);
  return {root,update,dispose(){body.skeleton.dispose();bodyMaterial.dispose()}}
}
