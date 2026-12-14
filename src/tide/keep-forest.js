// A continuous mountain rim behind the tree line. Vertex heights and
// colours meet at the seam, even when looking back from outside the keep.
import * as T from 'three';
import {seed,TAU,H,clamp} from 'tide/scenery.js';
import {districtMesh} from 'tide/sculpt.js';
import {grove} from 'tide/vegetation.js';

function mountains(scene,random){
  const pos=[],rgb=[],index=[];
  for(let j=0;j<3;j++){
    const n=512,r=119-j*20,high=29-7*j,base=pos.length/3;
    const haze=scene.fog.color,rock=new T.Color([0x708399,0x596e81,0x3b525c][j]);
    for(let i=0;i<n;i++){
      const a=TAU*i/n,dx=Math.sin(a),dz=Math.cos(a);
      const u=a+2.1*j;
      const h=high*(1+.21*Math.sin(6*u)+.14*Math.sin(11*u)+.061*Math.sin(27*u)+.067*Math.cos(51*u)+.07*random());
      for(let k=0;k<3;k++){
        const d=r+8*k+random()*3,y=k===0?-3:k===1?.54*h:h;
        pos.push(dx*d,y,dz*d);
        const t=clamp(1.02-y/high*.84+.022*Math.sin(41*u)+.029*random());
        const c=rock.clone().lerp(haze,t);
        rgb.push(c.r,c.g,c.b);
      }
      const p=base+i*3,q=base+((i+1)%n)*3;
      for(let k=0;k<2;k++)index.push(p+k,q+k,p+k+1,q+k+1,p+k+1,q+k);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(index);
  const rim=new T.Mesh(g,new T.MeshBasicMaterial({fog:false,vertexColors:true,side:T.DoubleSide}));
  rim.name='Serrated ridge';scene.add(rim);
}

function woodline(scene,mats,k,random,arena){
  // A few dozen close trunks, then three denser bands of distant trees.
  // Each stand shares the original Blender geometry and per-instance tint.
  const groups=new Map(),v=new T.Object3D(),{hedge}=grove(k,random);
  function tree(x,z,size,name,close){
    v.position.set(x,-.09,z);
    v.rotation.set((random()-.5)*.075,TAU*random(),(random()-.5)*.08);
    const w=size*(.86+.34*random());
    v.scale.set(w,size,w);v.updateMatrix();
    if(!groups.has(name))groups.set(name,[]);
    groups.get(name).push({matrix:v.matrix.clone(),tint:[0xc8e1bf,0x88ab98,0xbfcfb1,0xe9e8c4,0xa2c0ac][Math.floor(random()*5)]});
    if(close){
      k.shade(x,.012,z,4*w,4*w);
      if(random()<.7)hedge(x+.85,.02,z,.82+random());
    }
  }
  const trunks=arena.props.filter(b=>b.detail==='tree');
  for(const [i,b] of trunks.entries())tree(b.x,b.z,b.h*.106,i%3===1?'fir':'fir-far',true);
  for(const [r,n] of [[52,85],[61,92],[72,119]]){
    for(let i=0;i<n;i++){
      const theta=(i+.8*random())*TAU/n,dist=r+random()*4;
      const x=Math.cos(theta)*dist,z=Math.sin(theta)*dist;
      const name=i%7===2?'elm-far':'fir-far';
      tree(x,z,(r>58?1.26:.88)+random()*.76,name,false);
    }
  }
  for(const [name,rows] of groups)for(const part of ['wood','leaves']){
    const g=districtMesh('botany-'+name+'-'+part),leaf=part==='leaves';
    const mesh=new T.InstancedMesh(g,mats.all[leaf?'canopy':'bark'],rows.length);
    mesh.name='Blackpine / '+name+' '+part;
    mesh.castShadow=true;mesh.receiveShadow=true;
    for(const [i,row] of rows.entries()){
      mesh.setMatrixAt(i,row.matrix);
      mesh.setColorAt(i,new T.Color(leaf?row.tint:0x978781));
    }
    scene.add(mesh);
  }
}

function ripples(mats){
  // Two independent drifting grain scales avoid a repeating grid. One
  // tiny linear noise texture is shared by every section of the moat.
  const rnd=seed(78304),noise=new T.DataTexture(Uint8Array.from({length:128*128},()=>rnd()*256),128,128,T.RedFormat);
  noise.minFilter=noise.magFilter=T.LinearFilter;
  noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.needsUpdate=true;
  const m=mats.all.moat=new T.ShaderMaterial({
    uniforms:{surface:{value:noise},clock:{value:0}},
    vertexShader:`varying vec3 local;
      void main(){
        local=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec3 local;
      uniform float clock;
      uniform sampler2D surface;
      void main(){
        vec2 uv=local.xz;
        vec2 b=uv*vec2(.019,.056)+vec2(.002,-.008)*clock;
        vec2 c=uv.yx*vec2(.097,.023)+vec2(.007,.003)*clock;
        vec2 waves=vec2(texture2D(surface,b).r,texture2D(surface,c).r)-.5;
        vec3 n=normalize(vec3(.17*waves.x,1.,.15*waves.y));
        vec3 v=normalize(cameraPosition-local);
        float sky=pow(1.-clamp(dot(v,n),0.,1.),3.);
        vec3 reflection=reflect(-v,n);
        float sun=pow(max(0.,dot(reflection,normalize(vec3(-58.,33.,-43.)))),64.);
        float bank=1.-smoothstep(1.55,2.05,abs(max(abs(uv.x),abs(uv.y))-22.));
        vec3 water=mix(vec3(.019,.09,.081),vec3(.32,.48,.6),sky)+sun*vec3(1.2,.74,.3);
        gl_FragColor=vec4(water*(.27+.73*bank)*(.77+.32*waves.y+.18*waves.x),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  return m.uniforms.clock;
}

function moat(k,light,random,banks){
  for(const b of banks)if(b.kind==='moat')k.plane(b.x,.006,b.z,b.w,b.d,0xffffff,'moat',0,-H);
  const {plane,box,at,cyl,shade}=k;
  for(let j=0;j<4;j++)at(0,0,0,j*H,()=>{
    for(const side of [-1,1]){
      for(let i=0;i<14;i++){
        const x=side*(3+i*1.48+random()*.85),z=(i%2?24:20)+random()*.43-.21;
        if(Math.abs(x)>19.9&&z<22)continue;
        const s=.071+random()*.24;
        k.bulb(x,.015,z,s*1.52,s*.61,s,0x8d9084,'cement',random()*H,0,0,5);
        if(random()>.33)k.put(districtMesh('botany-reeds-leaves'),x,-.064,z,.61,.47+random()*.35,.61,0xa5ae83,'canopy',random()*H);
      }
    }
    plane(0,.011,22,6,4.3,0x5b4b42,'iron',0,-H);
    for(let i=0;i<16;i++)box(0,.013,20.018+i*.264,6,.052,.251,i%3?0xc7a278:0xe6c198,'clapboard');
    for(const s of [-1,1]){
      box(s*2.82,.044,22,.23,.05,4.33,0x716553,'iron');
      for(const z of [20,24]){
        cyl(3*s,.31,z,.137,.62,0x816349,'bark',8);
        cyl(3*s,.63,z,.16,.104,0x674330,'iron',8);
        cyl(3*s,.695,z,.095,.05,0xffb257,'glow',8);
        light.lamp(3*s,.82,z,2.95,0xff9734,5.3);
        shade(3*s,.023,z,1.5,1.5);
      }
    }
  });
}

export function forest(scene,arena,mats,k,light){
  const random=seed(78261),{plane}=k,{shoot,hedge}=grove(k,random);
  mountains(scene,random);
  const water=ripples(mats);
  mats.all.shoot.emissive.set(0x283315);
  // Two complete rings of lawn separated by a shallow ford.
  for(let i=0;i<4;i++)k.at(0,0,0,i*H,()=>{
    const radius=arena.houses[0].x1;
    plane((20-radius)*.5,0,(20+radius)*.5,20+radius,20-radius,0xc3dcac,'turf',0,-H);
    plane(33,0,57,114,66,0xb2d7a8,'turf',0,-H);
  });
  k.flush('Clearing',false);
  moat(k,light,random,arena.strips);
  k.flush('Ford');
  woodline(scene,mats,k,random,arena);
  for(let i=0;i<2600;i++){
    const a=random()*TAU,r=16+random()*32,x=r*Math.cos(a),z=r*Math.sin(a);
    const d=Math.max(Math.abs(x),Math.abs(z));
    if(d<arena.houses[0].x1+.35||d>19.95&&d<24.06)continue;
    if(r>39&&random()>.67)hedge(x,0,z,.77+random()*1.23);
    else shoot(x,-.03,z,.25+random()*(r>34?1.11:.45));
  }
  k.flush('Bramble and fern',false);
  return water;
}
