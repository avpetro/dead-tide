// Quay workers and rescue crew. Rest pose is in metres, Y up, forward +Z.
// Each actor uses one skinned draw. All actors of a type share geometry.
import * as THREE from 'three';
import {panelFor,crewFinish} from 'tide/crew-finish.js';
import {activeEmote} from 'tide/emote-cards.js';
import {makePose,stepPose,actorPose,swimLimbs} from 'tide/pose.js';
import {colors as palette} from 'tide/shared.js';
import {driveMutation} from 'tide/mutations.js';
import {actorSculpt,distantSkin} from 'tide/sculpt.js';

const {cos,sin,max,min,PI,hypot,acos,atan2} = Math;
const clamp = x=>max(0,min(1,x));
const mix = (a,b,k)=>a+(b-a)*k;
const smooth = (a,b,x)=>{ const t=clamp((x-a)/(b-a)); return t*t*(3-2*t); };
const V=(...v)=>new THREE.Vector3(...v);
const C=c=>new THREE.Color(c);
const templates=new Map();
const variants={walker:4,runner:3,sprinter:2,brute:2,player:5,wretch:1,blister:1,skitter:1,reel:1};
let material;
function randomSequence(seed) {
  let s=seed|0;
  return ()=>((s=Math.imul(1664525,s)+1013904223|0)>>>0)/4294967296;
}
function fabric(){
  const rng=randomSequence(9443);
  const size=256, pixels=new Uint8Array(size*size*4);
  const octaves=[4,8,16,32,64,128,256].map(n=>{
    const data=Float32Array.from({length:n*n},rng);
    return (u,v)=>{
      const x=u*n/size,y=v*n/size,i=x|0,j=y|0;
      const a=i%n,b=(i+1)%n,c=j*n,d=((j+1)%n)*n;
      return mix(mix(data[c+a],data[c+b],x-i),mix(data[d+a],data[d+b],x-i),y-j);
    };
  });
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const index=(y*size+x)*4;
    const f=octaves.reduce((t,noise,i)=>t+noise(x,y)*[.18,.18,.15,.12,.12,.12,.13][i],0);
    pixels[index]=clamp(f*1.9-.44)*255;
    pixels[index+1]=clamp(.63+sin(x*PI/2)*sin(y*PI/2)*.14+.19*rng())*255;
    pixels[index+2]=rng()*255;
    // Long, irregular rivulets occupy the unused alpha channel of the
    // existing mipmapped tile, with no additional texture fetches.
    pixels[index+3]=255*clamp(.61*octaves[2](x*4,y)+.39*octaves[1](x*4,y));
  }
  const t=new THREE.DataTexture(pixels,size,size);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.magFilter=THREE.LinearFilter;
  t.minFilter=THREE.LinearMipmapLinearFilter;
  t.generateMipmaps=t.needsUpdate=true;
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.83,metalness:.035,side:THREE.DoubleSide});
  mat.onBeforeCompile=s=>{
    s.uniforms.weather={value:t};
    s.vertexShader='attribute float surface; attribute vec3 lamp; varying float vWet; varying vec3 vLamp; varying vec3 vRest; varying vec3 vN;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vWet=surface; vLamp=lamp; vRest=position; vN=normal;`);
    s.fragmentShader='uniform sampler2D weather; varying float vWet; varying vec3 vLamp; varying vec3 vRest; varying vec3 vN;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 weights=pow(abs(vN),vec3(3.)); weights/=max(.001,dot(weights,vec3(1.)));
      vec3 tile=vRest*2.05;
      vec4 dirt=texture2D(weather,tile.xy)*weights.z + texture2D(weather,tile.zy)*weights.x + texture2D(weather,tile.xz)*weights.y;
      float drip=smoothstep(.49,.78,dirt.a);
      float stain=smoothstep(.6,.84,dirt.r+.089*drip);
      #ifdef CREW_SURFACES
        if(styleIndex>.5&&vPanel>.5)stain*=.19;
      #endif
      float wet=smoothstep(.53,.8,dirt.r*.61+dirt.a*.39)+(1.-smoothstep(.07,.46,vRest.y+.23*dirt.a))*.48;
      diffuseColor.rgb*=mix(vec3(.86,.84,.83),vec3(.44,.18,.147),stain)*(dirt.g+.41)*(dirt.b*.46+.77);
      diffuseColor.rgb*=(.78+.46*dirt.r)*(1.-.31*wet);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.86-.24*wet-.45*vWet+.14*(dirt.g-.5),.23,.93);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Fine relief in view space follows the same deformed surface as
      // the albedo. Fade it before microdetail can shimmer at distance.
      float relief=(dirt.r+.39*dirt.g+.18*dirt.b)*.00066;
      vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition);
      vec3 u=cross(sy,normal), v=cross(normal,sx);
      float det=dot(sx,u);
      vec3 grad=dFdx(relief)*u+dFdy(relief)*v;
      normal=normalize(normal-sign(det)*grad/max(abs(det),1e-6)*(1.-smoothstep(1.5,6.,vViewPosition.z)));
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance += vLamp;
    `);
  };
  return mat;
}

export async function prepareActors(){
  material??=fabric();
  template('walker',0);
  template('runner',0);
  template('player',0);
}

function template(kind,seed,far=false,bloom=false){
  const canker=kind==='canker';
  const variant=canker?Number(bloom):Math.abs(seed|0)%(variants[kind]||1);
  const key=kind+variant+(far?'-far':'');
  if(templates.has(key))return templates.get(key);
  let body;
  if(far){
    const near=template(kind,seed,false,bloom);
    body=kind==='player'?near:{rig:near.rig,geometry:distantSkin(near.geometry)};
  }else{
    body=actorSculpt(canker?'brute':kind==='quill'?'walker':kind,variant,C(palette[variant]).toArray());
    if(canker){
      // Extend a private copy, never the brute rig shared by the other actors.
      const gland={name:'gland',parent:body.rig.findIndex(q=>q.name==='chest'),x:-.194,y:1.52,z:-.04};
      body.rig=[...body.rig,gland];
      attachProps(body.geometry,body.rig,variant,true);
    }
    if(kind==='quill')attachProps(body.geometry,body.rig,variant,'quill');
    if(kind==='player')attachProps(body.geometry,body.rig,variant);
  }
  templates.set(key,body);
  return body;
}

// A festering growth spreading out of the left clavicle. All the nodules
// share a joint so inflation follows the same chest motion as hit detection.
function growCanker(ball,shell,bloom){
  const acid=bloom?'#ff793d':'#c7ff42',meat=bloom?'#803425':'#633b34';
  const hot=C(acid).multiplyScalar(.79),dim=C(acid).multiplyScalar(.21);
  const x=-.194,y=1.52,z=-.04;
  ball(meat,x,y,z,.154,.183,.141,-.24,.06,.18);
  ball('#502227',-.16,1.42,.099,.109,.161,.07,.13,0,-.45);
  // Irregular clumps of fluid, with a torn collar around each opening.
  for(const [dx,dy,dz,r] of [
    [-.048,.079,.036,.098],[-.021,.012,.096,.083],[-.102,-.03,.032,.068],
    [-.063,.044,-.083,.069],[.052,.111,-.047,.057],[.055,-.07,.17,.046],
    [-.078,-.082,-.067,.05],[.05,-.147,.204,.031],[.089,-.119,.18,.021]
  ]){
    const u=x+dx,v=y+dy,w=z+dz,f=r*(bloom?1.12:1);
    ball('#521c24',u,v,w,f*1.08,f*1.19,f,.12,.4,-.22);
    ball(bloom?'#ce572c':'#99a839',u-.11*f,v+.32*f,w+.21*f,f,1.04*f,.95*f,.12,.4,-.22,dim);
    ball(acid,u-.34*f,v+.57*f,w+.79*f,.51*f,.54*f,.45*f,.3,.7,.35,hot);
  }
  // The elite has a split, flared crown instead of a second unrelated skin.
  for(let j=0;j<7;j++){
    const a=j*PI*2/7,u=x+.118*sin(a),v=z+.121*cos(a),dx=.04*sin(a),dz=.04*cos(a);
    const h=(bloom?.125:.073)+.035*sin(7*a+j);
    shell(meat,u,[[1.438,.023,.021,v,.43],[1.538,.032,.031,v,1,dx],
      [1.59,.016,.022,v+dz,.93,dx],[1.585+h,.002,.002,v+dz*2,1.3,dx*1.5]],6,.003,dim);
  }
}

// Use one skinned draw per actor, including the crew props or infected sacs.
function attachProps(g,rig,variant,growth=false){
  const rng=randomSequence(variant+933);
  const positions=[],triangles=[],colors=[],lamps=[],bones=[],weights=[],panels=[];
  let joint=0,panel=0;
  function vert(x,y,z,c,light,ao=1,blend=0){
    panels.push(panel,Math.min(255,Math.round(ao*192)));
    positions.push(x,y,z);
    colors.push(c.r*ao,c.g*ao,c.b*ao);
    lamps.push(light?.r||0,light?.g||0,light?.b||0);
    bones.push(joint,rig[joint].parent??0,0,0);
    weights.push(1-blend,blend,0,0);
  }
  const sphere=growth?new THREE.SphereGeometry(1,8,6):new THREE.SphereGeometry(1,10,7);
  const box=new THREE.BoxGeometry(1,1,1);
  const m=new THREE.Matrix4(), p=V(), q=new THREE.Quaternion(), r=new THREE.Euler();
  function stamp(g,col,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,light=null){
    panel=panelFor(rig[joint].name,col,light);
    const c=C(col), start=positions.length/3;
    m.compose(p.set(x,y,z),q.setFromEuler(r.set(rx,ry,rz)),V(sx,sy,sz));
    const pos=g.attributes.position;
    for(let j=0;j<pos.count;j++){
      p.fromBufferAttribute(pos,j).applyMatrix4(m);
      vert(p.x,p.y,p.z,c,light,.90+pos.getY(j)*.12+rng()*.06);
    }
    for(const i of g.index.array) triangles.push(start+i);
  }
  const ball=(...args)=>stamp(sphere,...args);
  const block=(...args)=>stamp(box,...args);
  // Each cross section is [height, radius X, radius Z, Z offset, AO, X offset,
  // parent joint influence, hem damage]. Ordered from bottom to top.
  function shell(col,x,rows,N=12,fold=.003,light=null){
    panel=panelFor(rig[joint].name,col,light);
    const c=C(col), start=positions.length/3;
    rows.forEach(([h,w,d,z=0,ao=1,dx=0,parent=0,tear=0],j)=>{
      for(let i=0;i<N;i++){
        const a=i*2*PI/N;
        const v=(rng()-.5)*fold, rag=tear*rng()**3;
        vert(x+dx+(w+v)*sin(a),h+v+rag,z+(d+v)*cos(a),c,light,ao*(.81+.3*rng())*(1-rag*6),parent);
        if(j>0){
          const a=start+j*N+i,b=start+j*N+(i+1)%N;
          triangles.push(a-N,b-N,b,a-N,b,a);
        }
      }
    });
    const last=start+(rows.length-1)*N;
    for(let i=1;i<N-1;i++)triangles.push(start,start+i+1,start+i,last,last+i,last+i+1);
  }
  if(growth==='quill'){
    // A fan of bioluminescent spines above the shoulders. Its vertices use
    // the existing chest bone and material, including on the distant mesh.
    joint=rig.findIndex(b=>b.name==='chest');
    for(const side of [-1,1])for(let i=0;i<4;i++){
      const x=side*(.09+i*.052),y=1.38-i*.025,tip=side*(.1+i*.063);
      ball('#592e59',x,y,-.09,.078,.085,.088);
      shell('#e9a3ff',x,[[y,.052,.054,-.09,.38],[y+.19,.034,.039,-.15,1,tip*.3],
        [y+.65-i*.064,.002,.002,-.29,1.18,tip]],7,.002,C('#bb44ff').multiplyScalar(.72));
    }
  }else if(growth){
    joint=rig.length-1;
    growCanker(ball,shell,variant===1);
  }else crewProps();
  function crewProps(){
    const black='#20242b', leather='#393734', steel='#72706b';

    const highlight=palette[variant],trim=C(highlight).multiplyScalar(.84);
    joint=rig.findIndex(b=>b.name==='boxers');
    const redInk=C('#ff304f').multiplyScalar(.23),fruit=C('#ff7249').multiplyScalar(.69);
    shell('#eb2248',0,[[.732,.246,.174,-.019],[.825,.253,.188,-.015],[.917,.243,.188,-.014],[.993,.203,.15,-.004]],20,.002,redInk);
    shell('#fff4d4',0,[[.963,.229,.17,-.01],[1.008,.20,.154,-.006]],20,.002,C('#ecb686').multiplyScalar(.18));
    shell('#faefc5',0,[[.73,.252,.181,-.019],[.75,.254,.185,-.019]],20,.001,redInk);
    for(const side of [-1,1]){
      ball('#ff8652',.059*side,.845,-.19,.081,.09,.033,.05,0,-side*.33,fruit);
      ball('#ffe1ac',.092*side,.891,-.22,.012,.019,.004,0,0,side*.31,fruit);
      ball('#94f571',.028*side,.943,-.212,.044,.017,.009,0,0,side*.32,C('#499323'));
      for(const [x,y,z] of [[.17,.902,-.157],[.17,.791,-.153],[.224,.84,-.1],[.233,.916,.021],[.232,.78,.029]]){
        for(const arm of [-1,1]){
          ball('#fafffb',x*side+.008*arm,y,z,.014,.021,.014,0,0,-arm*.5,C('#ad787e'));
        }
      }
    }
    joint=rig.findIndex(b=>b.name==='light');
    block(black,.112,1.358,.424,.089,.113,.574);
    block(highlight,.112,1.4,.423,.094,.014,.248,0,0,0,trim);
    block(steel,.112,1.377,.563,.093,.065,.221);
    block(black,.112,1.37,.709,.055,.055,.215);
    block(leather,.112,1.283,.339,.059,.146,.067,.103);
    block(black,.112,1.439,.4,.067,.063,.1);
    block(highlight,.112,1.391,.673,.069,.021,.013,0,0,0,trim);
  }

  const prop=new THREE.BufferGeometry();
  prop.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  prop.setIndex(triangles);
  prop.computeVertexNormals();
  const n=g.attributes.position.count;
  g.setIndex([...g.index.array,...triangles.map(i=>i+n)]);
  const extra={position:positions,normal:prop.attributes.normal.array,color:colors,
    lamp:lamps,skinIndex:bones,skinWeight:weights,surface:new Float32Array(positions.length/3)};
  if(growth)extra.surface.fill(.88);
  else extra.panel=panels;
  for(const [key,tail] of Object.entries(extra)){
    const {array,itemSize}=g.attributes[key];
    const out=new array.constructor(array.length+tail.length);
    out.set(array);out.set(tail,array.length);
    g.setAttribute(key,new THREE.BufferAttribute(out,itemSize));
  }
  sphere.dispose();box.dispose();prop.dispose();
}

export function createActor(kind,seed=0,bloom=false){
  material??=fabric();
  const player=kind==='player',brute=kind==='brute'||kind==='canker',sprinter=kind==='sprinter',runner=kind==='runner'||sprinter;
  const {geometry,rig}=template(kind,seed,false,bloom);
  const root=new THREE.Group(), mesh=new THREE.SkinnedMesh(geometry,material);
  root.add(mesh);
  const bones=[], b={};
  for(const {name,parent,x,y,z} of rig){
    const bone=new THREE.Bone();
    bone.name=name; bones.push(bone); b[name]=bone;
    if(parent==null){mesh.add(bone);bone.position.set(x,y,z);}
    else{
      bones[parent].add(bone);
      const a=rig[parent];
      bone.position.set(x-a.x,y-a.y,z-a.z);
    }
  }
  mesh.bind(new THREE.Skeleton(bones));
  mesh.receiveShadow=true;
  mesh.boundingSphere=geometry.boundingSphere;
  const motion=makePose(kind,seed),{sign,limp}=motion;
  const tracked=new THREE.Quaternion();
  // One quaternion per shoulder and one elbow flexion track, sampled
  // from the original 66-bone clip in the body's local shoulder plane.
  function blendArm(upper,lower,s,track,amount,mirror=false){
    const j=(mirror?-s:s)===1?4:12;
    const side=mirror?-1:1;
    tracked.set(track[j],track[j+1]*side,track[j+2]*side,track[j+3]).normalize();
    upper.quaternion.slerp(tracked,amount);
    lower.rotation.x=mix(lower.rotation.x,track[j+4],amount);
  }
  mesh.scale.set(...motion.scale);
  const sides=[-1,1].map((s,i)=>({s,thigh:b['thigh'+s],shin:b['shin'+s],boot:b['boot'+s],upper:b['upper'+s],lower:b['lower'+s],palm:b['palm'+s],reach:motion.reach[i]}));
  // A wrist target in chest space determines shoulder yaw and both bend
  // angles. The forearm follows the elbow throughout each reach and return.
  function emoteArm(s,upper,lower,palm,key,u,f){
    const a=sin(12*u),w=sin(7*u);
    let x=s*.087,y=-.51,z=.146,roll=0,open=0,finger=0,angle=1.44;
    if((key==='wave'||key==='flip'||key==='salute')&&s<0){
      if(key==='wave'){
        x=-.153+.096*a;y=.304+.019*w;z=.174;roll=.58*a;angle=PI;open=1;
      }else if(key==='flip'){
        x=-.094;y=.064+.027*w;z=.383;angle=PI-.037;finger=1;
      }else{
        x=.106;y=.237;z=.208;angle=2.7;roll=.59;open=1;
      }
    }else if(key==='heart'){
      x=-.156*s;y=-.037;z=.325+.033*w;angle=1.91;roll=-s*.6;
    }else if(key==='panic'){
      x=-.094*s;y=.219+.03*a;z=.107;angle=PI-.15;roll=.4*s;open=1;
    }else if(key==='moon'){
      x=s*.149;y=-.418;z=.069;angle=.8;open=1;
    }else if(key==='laugh'){
      if(s<0){x=.187;y=.125;z=.205;angle=3.0;open=1}
      else{x=-.27;y=-.205;z=.218;angle=1.6}
    }else if(key==='dance'){
      const reach=.5+.5*w*s;
      x=.22*s;y=-.347+.797*reach;z=.16+.12*(1-reach);angle=1.7+1.45*reach;open=1;roll=s*.45;
    }
    const horiz=hypot(x,z),distance=min(.583,max(.039,hypot(horiz,y)));
    const elbow=acos(max(-1,min(1,(distance*distance-.31*.31-.274*.274)/(.62*.274))));
    const shoulder=atan2(horiz,-y)-atan2(.274*sin(elbow),.31+.274*cos(elbow));
    upper.rotation.x=mix(upper.rotation.x,-shoulder,f);
    upper.rotation.y=mix(upper.rotation.y,atan2(x,z),f);
    lower.rotation.x=mix(lower.rotation.x,-elbow,f);
    palm.rotation.set(mix(.22,shoulder+elbow-angle,f),0,roll*f);
    b['fingers'+s].scale.setScalar(max(.001,f*open));
    b['bird'+s].scale.setScalar(max(.001,f*finger));
  }
  let finish;
  function update(dt,time,speed=0,attack=0,hurt=0,dead=0,charge=0,climb=0,gait,rest,person,age=0){
    stepPose(motion,dt,speed,hurt,gait,person);
    const {cycle,move,fast,length}=motion,plant=.555-(sprinter?.274:.218)*fast;
    const {t,fall,live,flinch,wave,back,lead,weight,breath,pull,hips,hipTwist,hipRoll,strike,draw,
      position,hip,chest,head}=actorPose(motion,time,attack,climb,dead);
    if(player&&person)(finish??=crewFinish(mesh)).update(person,age);
    const pinned=(motion.pinned||0)*live;
    const key=player&&!person?.pinned?activeEmote(person,age):'';
    const u=key?age-person.emoteAt:0;
    const f=key?smooth(.015,.33,u)*(1-smooth(2.39,2.8,u))*live:0;
    const crouch=player?clamp(person?.crouch||0)*live*(1-pull):0;
    let drop=0,backward=0;
    if(player){
      const moon=key==='moon'?f:0,dance=key==='dance'?f:0;
      const sway=sin(7*u),pulse=sin(14*u);
      drop=crouch*.51+(1-crouch)*(.143*moon+(.092+.059*pulse)*dance);
      backward=crouch*.12+.102*moon;
      position[1]-=drop;position[2]-=backward;
      position[0]+=sway*(.081*moon+.057*dance);
      hip[1]+=moon*.225*sway;
      chest[0]+=.392*crouch+moon*.956*(1-.32*crouch)+dance*.127;
      chest[1]+=dance*.34*sway;
      chest[2]+=moon*.125*sway+dance*.165*sway;
      head[0]-=.346*crouch+.58*moon;
      head[1]+=moon*.66+dance*.39*sway;
      if(key==='laugh'){chest[0]+=f*(.289+.089*pulse);head[0]-=f*(.29+.138*pulse)}
      if(key==='panic'){head[1]+=f*.59*sway;chest[2]+=f*.11*sway}
      if(key==='salute')head[0]+=f*.14;
      if(key==='flip')head[2]+=f*.24;
      if(key==='heart')head[2]-=f*.21;
      // Rotate the skinned character inside its network transform. Position,
      // collision and the first-person camera never turn with the pantomime.
      mesh.rotation.y=PI*moon;
      b.boxers.scale.setScalar(max(.001,smooth(.54,.98,moon)));
      b.light.scale.setScalar(max(.001,1-smooth(.03,.51,f)-pinned));
      if(pinned){
        // Recline around the pelvis. Keep the shoulders above the ground
        // and angle the head toward the creature during the struggle.
        position[1]=mix(position[1],.182,pinned);
        position[2]=mix(position[2],.34,pinned);
        hip[0]=mix(hip[0],-1.59,pinned);
        chest[0]=mix(chest[0],.1+.034*sin(9*t),pinned);
        chest[2]=mix(chest[2],.088*sin(6*t),pinned);
        head[0]=mix(head[0],.32,pinned);
      }
    }
    b.hip.position.set(...position);
    b.hip.rotation.set(...hip);
    b.chest.rotation.set(...chest);
    b.head.rotation.set(...head);
    if(player)b.light.rotation.set(1.46*fall,0,-.23*fall,'YXZ');
    else{
      b.jaw.rotation.x=.031+.024*sin(t*3.8)+.011*back*move+.086*strike+.077*draw+.061*flinch+.033*fall;
      b.jaw.rotation.z=sign*(.023+.014*sin(t*3.12)+.034*strike);
    }
    if(b.gland){
      const spit=person?.act==='spit'?clamp(person.wind||0)*live:0;
      const pressure=.95+.022*breath+.15*spit+.037*spit*sin(t*25);
      b.gland.scale.setScalar(pressure);
      b.jaw.rotation.x+=spit*(.53+.052*sin(t*27));
    }
    if(motion.stance){
      const {hunch,brace,fury,latch,air,shriek}=motion.stance;
      const gasp=.5+.5*sin(t*6.7);
      b.jaw.rotation.x+=live*(.09*gasp+.4*fury+.13*brace+.24*latch+.155*air+.049*strike+shriek*(.33+.036*sin(37*t)));
      b.jaw.rotation.z+=live*(.057+.06*hunch);
      if(b.sacs)b.sacs.scale.setScalar(1+.021*breath+brace*(.16+.059*sin(t*29)));
      if(b.siphon)b.siphon.scale.setScalar(1+.027*breath+.204*brace+.105*latch*sin(t*17));
    }
    for(const {s,thigh,shin,boot,upper,lower,palm,reach} of sides){
      // A planted foot tracks backwards at ground speed. During recovery
      // it rolls off the toe, lifts and extends before the next heel strike.
      const cycleSide=(cycle+(s===1?0:.5))%1;
      const stance=cycleSide/plant, swing=clamp((cycleSide-plant)/(1-plant));
      const lift=sin(PI*swing)**2;
      const reachZ=stance<=1?.5-stance:swing-.5-.215*sin(2*PI*swing);
      const roll=mix(-.198*(1-smooth(0,.25,stance)),.49+.14*fast,smooth(.62,1,stance))*(1-smooth(.32,.93,swing))-.198*smooth(.68,.96,swing);
      // Let one foot skim the pavement when roaming. Keep the same
      // planted-foot travel and ankle targets as the ordinary walk.
      const drag=kind==='wretch'&&s===sign?motion.stance.roam*(1-pull)*live:0;
      const toe=roll*move*(1-.77*drag);
      const dz=(length*plant*reachZ+.089*s*hipTwist)*move*(1-.53*crouch)+.038*s*(1-move)+backward;
      // Hold the heel/toe pivot still during stance. Blend the source
      // ankle's height in swing only, preventing drifting planted feet.
      const j=s===1?4:12;
      const ankle=clamp(motion.step[j+5]);
      const liftHeight=player?.084+.146*fast:mix(.084+.146*fast,ankle,.39+.18*fast);
      const clearance=liftHeight*lift*move*(1-limp*sign*s*5)*(1-.84*drag);
      const dy=hips-drop+.089*s*hipRoll-.099-clearance-(toe>0?.16:-.081)*sin(toe);
      const bend=acos(clamp(hypot(dz,dy)/.84));
      const angle=-atan2(dz,dy)-bend;
      thigh.rotation.set(mix(angle,-.22,fall),.053*s-hipTwist*.76,.024*s-hipRoll-.033*wave*weight+.15*fall*s);
      shin.rotation.x=mix(bend*2,.31,fall);
      boot.rotation.x=mix(-angle-2*bend+toe,.11,fall);
      if(player){
        const dx=.112-.233*s,dz=s>0?.34:.536,dy=s>0?.17:.115;
        const length=hypot(dx,dz), D=min(.582,hypot(length,dy));
        const elbow=acos((D*D-.31*.31-.274*.274)/(.62*.274));
        const shoulder=atan2(length,dy)-atan2(.274*sin(elbow),.31+.274*cos(elbow));
        upper.rotation.set(mix(-shoulder,-.437,fall),atan2(dx,dz),0,'YXZ');
        lower.rotation.x=mix(-elbow,-.27,fall);
        palm.rotation.set(.22,0,0);
        if(pinned){
          const push=sin(6*t+s),kick=.5+.5*sin(7*t+1.5*s);
          thigh.rotation.x=mix(thigh.rotation.x,-.24-.33*kick,pinned);
          thigh.rotation.z+=s*.12*pinned;
          shin.rotation.x=mix(shin.rotation.x,.71+.61*kick,pinned);
          boot.rotation.x=mix(boot.rotation.x,-.32,pinned);
          upper.rotation.set(mix(upper.rotation.x,-.78-.34*push,pinned),mix(upper.rotation.y,.19*s,pinned),.26*s*pinned,'YXZ');
          lower.rotation.x=mix(lower.rotation.x,-1.18+.16*push,pinned);
        }
        if(f>0)emoteArm(s,upper,lower,palm,key,u,f);
        else{
          b['bird'+s].scale.setScalar(.001);
          b['fingers'+s].scale.setScalar(.001);
        }
      }else{
        const leading=s===sign;
        const base=runner?.453:brute?(leading?.91:.37):(leading?.94:.297);
        const sweep=runner?.74:leading?.24+.11*fast:.42+.12*fast;
        const elbow=runner?.931:leading?.55:.28;
        const effort=leading?1:.26;
        const sway=sin(t*3.1+s);
        const shoulder=-base+reach-.11+s*sweep*lead*move+.086*sway;
        const hang=sin(cycle*2*PI-1.08)*s*weight;
        upper.rotation.set(
          mix(mix(shoulder+.21*draw*effort,-1.91,effort*strike)+.39*flinch,-.12,fall),
          s*(-.18+.076*breath+.34*draw*effort+.19*strike*effort)*live,
          s*(.16+.035*back+.1*flinch+.48*draw*effort+.31*fall),'YXZ'
        );
        lower.rotation.set(-mix(elbow+.095*breath+.39*draw+.12*hang,.16,effort*strike)*live-.24*fall,-s*.118,0);
        palm.rotation.set(.257+.076*sin(4*t+s)-.18*strike-.14*hang+.24*flinch,-s*(1.95+.236*sway+.266*strike),s*.115);
      }
      if(!player){
        const sway=mix(brute?.3:.49,runner?.85:.62,fast);
        blendArm(upper,lower,s,motion.step,sway*live*(1-.77*strike-.41*flinch));
        if(attack>0)blendArm(upper,lower,s,motion.action,.58*sin(PI*clamp(attack))*live,sign>0);
      }
      if(motion.stance)driveMutation(kind,motion.stance,b,s,upper,lower,palm,thigh,shin,boot,t,weight,lead,breath,draw,strike,live);
      if(motion.swim)swimLimbs(motion,s,thigh,shin,boot,upper,lower,palm,live,strike,motion.stance?.shriek);
      if(pull>0){
        // Alternating grips on approach. Bring one knee over the rim
        // while the opposite arm presses down and lets the torso pass.
        const grip=.5+.5*s*cos(8*PI*clamp(climb/.81));
        const plant=1-grip;
        upper.rotation.x=mix(upper.rotation.x,-1.07-1.48*grip,pull);
        upper.rotation.y=mix(upper.rotation.y,-.13*s,pull);
        upper.rotation.z=mix(upper.rotation.z,s*.19,pull);
        lower.rotation.x=mix(lower.rotation.x,-1.13+.66*grip,pull);
        thigh.rotation.x=mix(thigh.rotation.x,-.62-1.09*plant,pull);
        shin.rotation.x=mix(shin.rotation.x,.86+.81*plant,pull);
        boot.rotation.x=mix(boot.rotation.x,.25,pull);
        const reach=player?0:smooth(.56,.75,climb)*pull;
        if(reach>0){
          blendArm(upper,lower,s,motion.action,.84*reach);
          thigh.rotation.x=mix(thigh.rotation.x,motion.action[j+6],reach);
          shin.rotation.x=mix(shin.rotation.x,motion.action[j+7],reach);
        }
      }
    }
  }
  update(0,0);
  const coarse=template(kind,seed,true,bloom).geometry;
  return {root,update,setFar(far){mesh.geometry=far?coarse:geometry},dispose(){finish?.dispose();mesh.skeleton.dispose()}};
}
