// Fixed geometry per landmark. Timing is from the room snapshot, so a late
// joiner sees the same wave and wires as the players who switched them on.
import * as T from 'three';
import {edges,liveEdge,travel,washFront,pealRadius} from 'tide/site-rules.js';

const field=`
varying vec2 q;
uniform float t,level;
float hash(vec2 p){
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float grain(vec2 p){
  vec2 a=floor(p),w=fract(p);
  w*=w*(3.-2.*w);
  return mix(mix(hash(a),hash(a+vec2(1,0)),w.x),
             mix(hash(a+vec2(0,1)),hash(a+1.),w.x),w.y);
}`;
function surface(scene,geometry,fragment,deform='',add=false){
  const material=new T.ShaderMaterial({
    uniforms:{t:{value:0},level:{value:1}},transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:add?T.AdditiveBlending:T.NormalBlending,
    vertexShader:field+'void main(){q=uv;vec3 p=position;'+deform+'gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader:field+fragment
  });
  material.forceSinglePass=true;
  const mesh=new T.Mesh(geometry,material);
  mesh.visible=false;scene.add(mesh);
  return mesh;
}
function show(mesh,t,level=1){
  mesh.visible=true;
  mesh.material.uniforms.t.value=t;
  mesh.material.uniforms.level.value=level;
}

function water(scene,m){
  // A curled wave with a low trailing skirt. Fine foam streaks flow down the
  // steep lip. The crest stays below eye level for a player inside the tunnel.
  const wave=surface(scene,new T.PlaneGeometry(m.tunnel.half*2,4.7,108,32),`
  void main(){
    float x=q.x,v=q.y;
    vec2 st=vec2(x*43.,v*19.-t*5.);
    st.x+=sin(8.*v+t+x*17.)*.76;
    float n=grain(st),fine=grain(st*3.32);
    float foam=clamp(exp(-abs(.67-v)*8.)*1.37+.27*n+.25*fine-.48,0.,1.);
    vec3 sea=mix(vec3(.014,.37,.52),vec3(.16,.86,.93),n*.63+fine*.15);
    vec3 color=mix(sea,vec3(.91,1.,1.),foam);
    float lace=smoothstep(.78,.91,n*.72+fine*.28);
    gl_FragColor=vec4(color+lace*.36,(.35+n*.18+foam*.32)*smoothstep(0.,.27,v)*(1.-smoothstep(.95,1.,v)));
  }`,`
    float x=q.x,v=q.y;
    float cap=pow(max(0.,sin(3.14159*v)),2.4)*v*1.91;
    float n=grain(vec2(47.*x,11.*v-t*4.));
    p.y=.084+level*cap*(.88+.10*sin(x*18.+2.8*t)+n*.21);
    p.z=-3.72+4.56*v+cap*.84+.12*n;
  `);
  wave.name='Tunnel surge';
  wave.geometry.computeBoundingSphere();wave.geometry.boundingSphere.radius+=2;
  // A shallow fan of ballistic froth rides just ahead of the crest.
  const count=192,points=new Float32Array(count*3);
  const geometry=new T.BufferGeometry(),positions=new T.BufferAttribute(points,3);
  positions.setUsage(T.DynamicDrawUsage);geometry.setAttribute('position',positions);
  geometry.boundingSphere=new T.Sphere(new T.Vector3(),6);
  const spray=new T.Points(geometry,new T.PointsMaterial({size:.036,color:0xcfedff,depthWrite:false,transparent:true,opacity:.8}));
  wave.add(spray);
  return (w,s,p,cam,steady)=>{
    const f=s&&washFront(m,s,w.age);
    if(!f){wave.visible=false;return}
    const power=(f.back?1.18:.79)*Math.min(1,f.age/.19,(travel-f.age)/.16);
    show(wave,steady?0:f.age,power);
    wave.position.set(m.tunnel.x,0,f.z);wave.rotation.y=f.dir===1?0:Math.PI;
    spray.visible=!steady;
    if(!steady){
      for(let i=0;i<count;i++){
        const u=(i*.61803+f.age*1.57)%1;
        points[3*i]=(i*.83937%1-.5)*(m.tunnel.half*1.97);
        points[3*i+1]=.09+power*Math.max(0,.94+(1.48+i%5*.22)*u-3.25*u*u);
        points[3*i+2]=.05+u*(1.29+i%4*.26);
      }
      positions.needsUpdate=true;
    }
  };
}

const electricity=`
float thread(float seed,float sag){
  float x=q.x;
  float n=grain(vec2(x*38.,seed+t*6.8))-.5;
  n+=(grain(vec2(131.*x,seed+75.-t*11.))-.5)*.61;
  float d=abs(q.y-.5+4.*x*(1.-x)*(sag+n*.103));
  float px=max(.0045,fwidth(q.y));
  return exp(-40.*d)*.6+(1.-smoothstep(0.,px*2.,d));
}
void main(){
  float v=thread(4.,.021)+thread(85.,.279)*.78;
  if(level>1.)v+=thread(37.,.15)*.58;
  float pearl=pow(.5+.5*cos(q.x*38.-t*10.),12.);
  vec3 tint=mix(vec3(.28,.39,.99),vec3(.62,1.,1.),min(1.,v*.58+pearl*.72));
  gl_FragColor=vec4(tint,min(.98,v));
}`;
const star=`
void main(){
  vec2 d=abs(q-.5)*2.;
  float r=length(d);
  float f=exp(-r*6.)+.64*exp(-65.*min(d.x,d.y)-r*4.);
  gl_FragColor=vec4(.44+f,.8+f,1.,min(1.,f*2.3));
}`;
function circuit(scene,m){
  const links=edges.map(([i,j])=>{
    const a=m.tips[i],b=m.tips[j],dx=b.x-a.x,dz=b.z-a.z;
    const g=new T.PlaneGeometry(Math.hypot(dx,dz),2.33);
    const wire=surface(scene,g,electricity,'',true);
    const base=surface(scene,g,`void main(){
      float a=exp(-abs(.5-q.y)*7.)*(.13+.22*pow(.5+.5*cos(q.x*39.-t*10.),6.));
      gl_FragColor=vec4(.16,.48,1.,a);
    }`,'',true);
    wire.name='Live wire '+i+j;
    wire.position.set((a.x+b.x)/2,a.y,(a.z+b.z)/2);
    wire.rotation.y=-Math.atan2(dz,dx);
    base.position.copy(wire.position);base.position.y=.087;
    base.quaternion.copy(wire.quaternion);base.rotateX(-Math.PI/2);
    return {i,j,wire,base};
  });
  const tips=m.tips.map(q=>{
    const g=surface(scene,new T.PlaneGeometry(2.15,2.15),star,'',true);
    g.position.copy(q);return g;
  });
  return (w,s,p,cam,steady)=>{
    const t=steady?0:w.age%128;
    for(const {i,j,wire,base} of links){
      if(!s||!liveEdge(s,i,j)){wire.visible=base.visible=false;continue}
      show(wire,t+i,s.stage==='triangle'?2:1);show(base,t+i);
    }
    for(let i=0;i<tips.length;i++){
      const g=tips[i];
      g.visible=!!s&&(s.stage==='prime'||s.stage==='fence'||s.stage==='triangle')&&!!(s.mask&(1<<i));
      if(g.visible)g.quaternion.copy(cam.quaternion);
    }
  };
}

const fire=`
void main(){
  float y=q.y;
  vec2 a=vec2(q.x*8.,y*4.-t*2.7);
  float n=.72*grain(a)+.28*grain(a*2.);
  float x=abs(.5-q.x+(n-.5)*(.16+y*.31));
  float c=1.-x*3.5-y*1.9+(n-.5)*.72;
  float glow=exp(-3.2*length(vec2((q.x-.5)*2.3,y-.19)));
  vec3 light=vec3(1.,.29,.055)*.63*glow+
             mix(vec3(1.,.35,.04),vec3(1.,.98,.56),smoothstep(.01,.5,c))*smoothstep(-.21,.04,c);
  vec2 fleck=vec2(q.x*11.,y*10.-t*5.);
  float spark=step(.91,hash(floor(fleck)))*max(0.,1.-7.*length(fract(fleck)-.5));
  gl_FragColor=vec4(light+spark*vec3(1.,.62,.25),smoothstep(0.,.09,y)*(1.-smoothstep(.69,1.,y)));
}`;
function vigil(scene,m){
  const rope=m.nodes[2],flames=m.flames.map((q,i)=>{
    const f=surface(scene,new T.PlaneGeometry(1,1),fire,'',true);
    f.name='Votive flame '+(i+1);return f;
  });
  const circle=surface(scene,new T.PlaneGeometry(pealRadius*2,pealRadius*2),`
  void main(){
    float r=2.*length(q-.5);
    if(r>1.)discard;
    float wave=fract(t/.84)-r;
    float d=abs(wave);
    float ring=exp(-d*177.)+exp(-d*29.)*.39;
    float rim=exp(-180.*(1.-r))*.54;
    gl_FragColor=vec4(1.,.76,.28,level*min(1.,(ring+rim)*.87));
  }`,'',true);
  circle.name='Bell peal';circle.position.set(rope.x,.11,rope.z);circle.rotation.x=-Math.PI/2;
  return (w,s,p,cam,steady)=>{
    const age=w.age-(s?.at||0);
    circle.visible=s?.stage==='peal'&&age>=0&&age<4;
    if(circle.visible)show(circle,steady?.838:age,Math.min(1,(4-age)*.88));
    flames.forEach((f,i)=>{
      const who=s?.carry?.[i],delivered=s&&(s.mask&(1<<i));
      if(who===p.id){f.visible=false;return}
      const bearer=who&&w.players.find(v=>v.id===who);
      const small=delivered||bearer,sign=i===0?-1:1;
      const b=m.flames[i];
      if(bearer)f.position.set(bearer.x+sign*.32,(bearer.y||0)+1.59,bearer.z);
      else if(delivered)f.position.set(rope.x+sign*.49,1.61,rope.z);
      else f.position.set(b.x,b.y+.69,b.z);
      f.rotation.y=Math.atan2(cam.position.x-f.position.x,cam.position.z-f.position.z);
      f.scale.set(small?.62:1.97,small?.71:1.63,1);
      show(f,steady?1:w.age%128+i*7);
    });
  };
}
export function siteEffects(scene,a){
  const make={aquarium:water,mesa:circuit,abbey:vigil}[a.id];
  if(!make)return;
  const draw=make(scene,a.mission);
  const motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  return (w,p,cam,ctrl)=>draw(w,w.operation?.site,p,cam,ctrl.steady||motion?.matches);
}
