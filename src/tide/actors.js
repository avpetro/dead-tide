// Quay workers and rescue crew. Rest pose is in metres, Y up, forward +Z.
// Each actor uses one skinned draw. All actors of a type share geometry.
import * as THREE from 'three';
import {panelFor,crewFinish} from 'tide/crew-finish.js';
import {activeEmote} from 'tide/emote-cards.js';
import {makePose,stepPose,actorPose} from 'tide/pose.js';

const {abs,cos,sin,max,min,PI,hypot,acos,atan2,exp} = Math;
const clamp = x=>max(0,min(1,x));
const mix = (a,b,k)=>a+(b-a)*k;
const smooth = (a,b,x)=>{ const t=clamp((x-a)/(b-a)); return t*t*(3-2*t); };
const V=(...v)=>new THREE.Vector3(...v);
const C=c=>new THREE.Color(c);
import {colors as palette} from 'tide/shared.js';
import {growMutation,mutations,driveMutation} from 'tide/mutations.js';
const templates=new Map();
const variants={walker:4,runner:3,sprinter:2,brute:2,player:5,wretch:1,blister:1,skitter:1,reel:1};
let head, distantHead, loading, material;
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
    s.vertexShader='attribute vec3 lamp; varying vec3 vLamp; varying vec3 vRest; varying vec3 vN;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vLamp=lamp; vRest=position; vN=normal;`);
    s.fragmentShader='uniform sampler2D weather; varying vec3 vLamp; varying vec3 vRest; varying vec3 vN;\n'+s.fragmentShader.replace('#include <color_fragment>',`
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
      roughnessFactor=clamp(.82-.31*wet+.15*(dirt.g-.5),.43,.91);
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
// Collapse vertices into 2.2 cm cells once when loading. Keep the same
// skull proportions, sockets and hairline at both distances.
function simplifyHead(source){
  const cells=new Map(), points=[], refs=[];
  for(let i=0;i<source.v.length;i+=3){
    const x=source.v[i],y=source.v[i+1],z=source.v[i+2];
    const cell=Math.round(x/205)+32*Math.round(z/205)+1024*Math.round(y/205);
    if(!cells.has(cell)){cells.set(cell,points.length);points.push([0,0,0,0])}
    const id=cells.get(cell),p=points[id];
    p[0]+=x;p[1]+=y;p[2]+=z;p[3]++;refs.push(id);
  }
  const triangles=[];
  for(let j=0;j<source.i.length;j+=3){
    const a=refs[source.i[j]],b=refs[source.i[j+1]],c=refs[source.i[j+2]];
    if(a!==b&&b!==c&&a!==c)triangles.push(a,b,c);
  }
  return {v:points.flatMap(([x,y,z,n])=>[x/n,y/n,z/n]),i:triangles};
}
export function prepareActors(){
  if (!loading) loading=(async()=>{
    material=fabric();
    try{
      const res=await fetch(window.art.head);
      if(!res.ok)throw Error(res.statusText);
      const buf=await res.arrayBuffer(), n=new DataView(buf).getUint32(0,true);
      if(n!==4238) throw Error('Bad mesh');
      head={v:new Int16Array(buf,4,n*3),i:new Uint16Array(buf,4+n*6)};
      distantHead=simplifyHead(head);
    }catch(e){console.warn('Using procedural head',e);}
    for (const k of Object.keys(variants)){
      for(let j=0;j<variants[k];j++){template(k,j);template(k,j,true)}
    }
  })();
  return loading;
}

function template(kind,seed,far=false){
  const player=kind==='player', sprinter=kind==='sprinter',runner=kind==='runner'||sprinter, brute=kind==='brute';
  const variant=Math.abs(seed|0)%(variants[kind]||1);
  const key=kind+variant+(far?'-far':'');
  if(templates.has(key)) return templates.get(key);
  const rng=randomSequence(variant+933+(brute?7:0));
  const positions=[], triangles=[], colors=[], lamps=[], bones=[], weights=[], rig=[];
  const panels=[];
  let joint=0,panel=0;
  function pivot(name,parent,x,y,z=0){
    rig.push({name,parent,x,y,z});
    return joint=rig.length-1;
  }
  function vert(x,y,z,c,light,ao=1,blend=0){
    if(player)panels.push(panel,Math.min(255,Math.round(ao*192)));
    positions.push(x,y,z);
    colors.push(c.r*ao,c.g*ao,c.b*ao);
    lamps.push(light?.r||0,light?.g||0,light?.b||0);
    bones.push(joint,rig[joint].parent??0,0,0);
    weights.push(1-blend,blend,0,0);
  }
  const sphere=new THREE.SphereGeometry(1,far?5:player?10:8,far?3:player?7:5);
  const cylinder=new THREE.CylinderGeometry(.925,1,1,6);
  const box=new THREE.BoxGeometry(1,1,1);
  const m=new THREE.Matrix4(), p=V(), q=new THREE.Quaternion(), r=new THREE.Euler();
  function stamp(g,col,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,light=null){
    if(player)panel=panelFor(rig[joint].name,col,light);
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
  function bar(col,x,y,z,X,Y,Z,w,d=w,light=null){
    const delta=V(X-x,Y-y,Z-z);
    const rot=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),delta.clone().normalize()));
    block(col,(x+X)/2,(y+Y)/2,(z+Z)/2,w,delta.length(),d,rot.x,rot.y,rot.z,light);
  }
  function digit(col,x,y,z,X,Y,Z,w){
    const delta=V(X-x,Y-y,Z-z);
    const rot=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),delta.clone().normalize()));
    stamp(cylinder,col,(x+X)/2,(y+Y)/2,(z+Z)/2,w,delta.length()+.006,w,rot.x,rot.y,rot.z);
  }
  // Each cross section is [height, radius X, radius Z, Z offset, AO, X offset,
  // parent joint influence, hem damage]. Ordered from bottom to top.
  function shell(col,x,rows,N=12,fold=.003,light=null){
    if(player)panel=panelFor(rig[joint].name,col,light);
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
  const black='#20242b', leather='#393734', steel='#72706b', mud='#584e44';
  const strain=mutations[kind];
  const skin=strain?.skin|| (player?'#adac94':(runner?['#9f917f','#85746b','#afa894']:brute?['#8c8075','#a69d86']:['#9c9c86','#88786b','#b0a997','#938e85'])[variant]);
  const shade='#5a504b';
  const cargo=strain?.rags|| (sprinter?'#342c28':player?'#3b505b':(runner?['#403c3b','#4d524a','#433f3a']:brute?['#393836','#4e4d47']:['#404447','#373c39','#474a47','#545149'])[variant]);
  const suit=sprinter?(variant?'#9c3b1d':'#b13921'):player?'#435565':(runner?['#5c3533','#555946','#414649']:brute?['#7a5d38','#384448']:['#895638','#424f56','#858379','#4b503f'])[variant];
  const highlight=player?palette[variant]:brute?'#98917c':'#b5baac';
  const trim=player?C(highlight).multiplyScalar(.84):null;
  if(player){
    const hip=pivot('hip',null,0,.94);
    shell(cargo,0,[[.818,.127,.105,0,.54],[.846,.185,.119,0,.77],[.901,.197,.138,-.01],[.976,.171,.108,0,.65]],16,.006);
    shell(leather,0,[[.942,.179,.126,0,.6],[.988,.182,.122,0,.88]],16);
    block(steel,0,.965,.125,.062,.04,.01);
    // The joke is a pair of novelty boxer shorts worn over the cargo suit.
    // Stamp every panel into the skinned mesh so no extra player draw is needed.
    pivot('boxers',hip,0,.895,-.023);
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
    for (const side of [-1,1]){
      const x=side*.102;
      const thigh=pivot('thigh'+side,hip,x,.94);
      shell(cargo,x,[[.465,.065,.064,.011,.7],[.512,.088,.09,.012,.89],[.54,.083,.087,.02,.69],[.555,.09,.093,.015,.96],[.58,.083,.088,.017,.72],[.598,.092,.087,.02],[.633,.09,.102,.012],[.74,.103,.117,.004],[.815,.109,.124,-.003],[.87,.106,.125,-.003,.85,0,.38],[.933,.078,.092,0,.6,0,.8]],12,.011);
      block(cargo,x+side*.099,.691,.001,.034,.133,.126,0,0,-.045*side);
      block(leather,x+side*.118,.743,.001,.017,.041,.133);
      block(steel,x+side*.128,.734,.001,.004,.011,.013);
      const shin=pivot('shin'+side,thigh,x,.52);
      shell(cargo,x,[[.166,.061,.07,-.006,.55],[.215,.081,.077],[.247,.07,.068,0,.68],[.264,.081,.075,.003],[.282,.071,.073,0,.6],[.315,.082,.082],[.386,.085,.086,-.008],[.482,.083,.083,0,.69,0,.22],[.526,.077,.083,.011,1,0,.69]],12,.009);
      shell(black,x,[[.396,.089,.091,-.009],[.43,.09,.09,-.007]],12);
      ball(black,x,.494,.092,.078,.099,.038);
      block(steel,x,.50,.121,.078,.044,.012);
      shell(leather,x,[[.078,.068,.074],[.176,.072,.078],[.195,.079,.085],[.22,.073,.082,0,.66]],12);
      pivot('boot'+side,shin,x,.1);
      shell(black,x,[[.003,.076,.149,.05,.7],[.032,.08,.152,.05]],12,.001);
      shell(leather,x,[[.03,.077,.143,.048,.65],[.057,.073,.145,.05],[.086,.072,.124,.043],[.123,.068,.081]],12);
      for(let j=0;j<4;j++) block(mud,x,.084+j*.01,.151-j*.019,.078,.009,.018,-.32);
      block(black,x,.051,-.074,.102,.04,.041);
    }
    const chest=pivot('chest',hip,0,1.015);
    shell(suit,0,[[.909,.191,.139,0,.56,0,.5,0],[.998,.185,.129,0,.76,0,.41],[1.013,.191,.131,0,.94,0,.32],[1.041,.176,.126,.006,.7],[1.059,.181,.13,.005],[1.107,.174,.127,.003],[1.168,.184,.133,0,.85],[1.249,.203,.147],[1.339,.222,.151],[1.405,.234,.145],[1.465,.237,.119,-.006],[1.502,.187,.107,-.003],[1.551,.089,.081,0,.68]],20,.012);
    shell(skin,0,[[1.472,.092,.075],[1.537,.069,.071,0,.57],[1.6,.053,.059,0,.58],[1.617,.046,.047,0]],12,.003);
    shell(leather,0,[[1.498,.137,.101],[1.534,.117,.101],[1.573,.101,.089,0,.62]],14,.005);
    const vest='#2d333e';
    shell(vest,0,[[1.077,.205,.15,0,.6],[1.134,.207,.157],[1.36,.235,.163],[1.415,.213,.154]],16,.005);
    for(const s of [-1,1]){
      bar(vest,.118*s,1.383,.134,.142*s,1.511,.067,.065,.05);
      bar(vest,.142*s,1.511,.067,.142*s,1.511,-.086,.065,.05);
      block(black,.111*s,1.392,.14,.076,.071,.045);
      block(highlight,.111*s,1.388,.164,.069,.024,.007,0,0,0,trim);
    }
    for(let i=-1;i<=1;i++){
      block(black,.086*i,1.21,.163-.013*abs(i),.079,.156,.052,0,.25*i);
      block(vest,.086*i,1.254,.186-.013*abs(i),.078,.048,.022,0,.25*i);
      block(steel,.086*i,1.246,.198-.013*abs(i),.012,.016,.006,0,.25*i);
    }
    block(black,0,1.301,-.17,.293,.334,.147);
    block(vest,0,1.363,-.223,.275,.088,.067);
    block(highlight,0,1.338,-.258,.239,.027,.006,0,0,0,trim);
    for(let j=0;j<3;j++)block(leather,0,1.168+j*.05,-.241,.25,.03,.021);
    for(const s of [-1,1]){
      const x=s*.233;
      const upper=pivot('upper'+s,chest,x,1.445);
      const cuff=1.152;
      shell(suit,x,[[cuff-.034,.081,.079,0,.55,0,0,0],[cuff+.043,.079,.082],[cuff+.059,.074,.079,0,.69],[1.324,.085,.091,0,.88],[1.405,.09,.1],[1.47,.084,.089,0,1,-s*.007,.23],[1.513,.056,.066,0,1,-s*.015,.49],[1.532,.022,.028,0,.83,-s*.031,.7]],14,.008);
      shell(highlight,x,[[1.276,.092,.094],[1.313,.092,.096]],14,.003,trim);
      ball(black,x+s*.045,1.4,.001,.066,.113,.099);
      const lower=pivot('lower'+s,upper,x,1.135);
      shell(suit,x,[[.833,.039,.032,0,.67],[.916,.043,.041],[1.016,.057,.062,.001],[1.076,.061,.063,0,.93],[1.119,.058,.059,0,.75,0,.14],[1.168,.048,.052,0,.68,0,.53]],12,.003);
      shell(suit,x,[[.886,.059,.057,0,.7],[.902,.065,.064],[1.015,.078,.073],[1.055,.073,.068,0,.7],[1.109,.079,.078],[1.164,.068,.068,0,.69,0,.56]],12,.008);
      shell(leather,x,[[.872,.05,.045],[.913,.063,.06]],12);
      const palm=pivot('palm'+s,lower,x,.861);
      ball(black,x,.813,.001,.05,.075,.05);
      for(let f=0;f<4;f++)block(leather,x+.018*(f-1.5),.775,.024,.017,.051,.041,.24);
      // The normal curled hand remains closed until a gesture opens it.
      pivot('fingers'+s,palm,x,.776,0);
      for(let f=0;f<4;f++){
        const u=x+.019*(f-1.5),y=.672+.015*abs(f-1.6);
        digit(black,u,.777,.013,u+.007*(f-1.5),y,.009,.011);
        digit(steel,u+.004*(f-1.5),y+.019,.011,u+.007*(f-1.5),y,.009,.01);
      }
      pivot('bird'+s,palm,x,.776,0);
      digit(black,x,.776,.017,x,.655,.012,.016);
      digit(highlight,x,.709,.014,x,.688,.013,.016);
      ball(steel,x,.65,.012,.014,.02,.014);
    }
    // Fictional crew tool, integrated with the rescue suit.
    pivot('light',chest,.112,1.345,.21);
    block(black,.112,1.358,.424,.089,.113,.574);
    block(highlight,.112,1.4,.423,.094,.014,.248,0,0,0,trim);
    block(steel,.112,1.377,.563,.093,.065,.221);
    block(black,.112,1.37,.709,.055,.055,.215);
    block(leather,.112,1.283,.339,.059,.146,.067,.103);
    block(black,.112,1.439,.4,.067,.063,.1);
    block(highlight,.112,1.391,.673,.069,.021,.013,0,0,0,trim);
    pivot('head',chest,0,1.585,.003);
    // Enclosed respirator, amber visor and color-coded team lamps.
    ball(black,0,1.682,.014,.104,.133,.106);
    ball('#182129',0,1.699,.077,.101,.052,.081);
    ball('#647982',0,1.702,.112,.093,.037,.054);
    block(highlight,0,1.701,.167,.104,.012,.004,0,0,0,trim);
    ball(leather,0,1.619,.105,.069,.061,.058);
    for(const s of [-1,1]){
      ball(black,s*.065,1.619,.13,.036,.036,.036);
      block(steel,s*.065,1.619,.166,.043,.034,.005);
      block(black,s*.102,1.687,.01,.034,.099,.071);
      block(highlight,s*.119,1.709,.009,.006,.024,.056,0,0,0,trim);
    }
  }else infected();
  // Individual layers of weathered fabric, with seams, hanging hems and a
  // different pattern of worn-through cloth on each side of the body.
  function infected(){
    const wound=C('#592b25'), old=C('#2d1c1c');
    const narrow=runner?.94:brute?1.06:[1.02,.96,1.05,.995][variant];
    const work=variant===0&&!runner;
    const trim=C(suit).multiplyScalar(.55),washed=C(suit).lerp(C('#a69c88'),.12);
    const under=brute?'#514439':runner?'#433632': ['#4b4844','#697363','#4c504c','#817970'][variant];
    const blood=(color,amount)=>color.clone().lerp(wound,clamp(amount*1.4)).lerp(old,clamp(amount-.19));
    function cloth(col,x,rows,{n=14,torn=0,stain=.25,open=0,rough=.005,bias=0}={}){
      const c=C(col),start=positions.length/3;
      if(far)n=Math.ceil(n*.53);
      const phase=rng()*PI*2,hem=Array.from({length:n+1},()=>rng()**3);
      const count=n+(open?1:0);
      rows.forEach(([y,w,d,z=0,ao=1,dx=0,blend=0,gap=0],j)=>{
        for(let i=0;i<count;i++){
          const f=hem[i], split=open?gap+.035*sin(y*18):0;
          const a=split+(2*PI-2*split)*i/n;
          const rip=(j===0?1:j===1?.31:0)*torn*f;
          const wrinkle=rough>.002?sin(5*a+phase+9*y)*sin(y*49+2*a+phase):0;
          const fold=rough*(.67*sin(7*a+phase+4*y)+.78*wrinkle+rng()-.5);
          const xx=x+dx+(w+fold)*sin(a),zz=z+(d+fold)*cos(a);
          const grime=sin(y*19+phase+a*1.25)+sin(zz*23+y*5-xx*17)+.6*sin(xx*28-y*32);
          const v=rip>0?clamp(rip*8):0;
          const color=blood(c,(smooth(.73,2,grime)*stain+v)*(.68+.59*rng()));
          // Wind-worn raised seams and grime in the compressed folds.
          const edge=open&&(i===0||i===n);
          if(rough>.002){
            color.multiplyScalar(.94+22*fold);
            if(j===0||edge)color.lerp(washed,.17);
          }
          vert(xx,y+fold-rip+bias*sin(a)+wrinkle*rough,zz,color,null,ao*(.82+.32*rng())*(1-v*.8)*(edge?.59:1),blend);
          if(j&&i<n){
            const a=start+j*count+i,b=start+j*count+((i+1)%count);
            triangles.push(a-count,b-count,b,a-count,b,a);
          }
        }
      });
      if(!open){
        const end=start+count*(rows.length-1);
        for(let j=1;j<n-1;j++)triangles.push(start,start+j+1,start+j,end,end+j,end+j+1);
      }
    }
    const hip=pivot('hip',null,0,.94);
    cloth(cargo,0,[[.791,.063,.069,-.015,.51],[.821,.132,.085,-.012,.64],[.862,.159,.111,-.012,.78],[.899,.177,.12,-.02],[.989,.141,.109]],{n:16});
    shell(leather,0,[[.893,.181,.14,-.009,.65],[.936,.178,.14,-.009,.79]],12);
    block(steel,0,.912,.132,.044,.027,.006);
    if(kind==='wretch'){
      // Torn netting trails from the belt when the body folds forward.
      cloth('#454743',0,[[.67,.213,.162,-.035,.7,0,0,.54],[.857,.195,.141,0,.8,0,0,.39],[.94,.186,.141,0,.83,0,0,.31]],{n:30,torn:.133,open:1,bias:.031,stain:.67});
    }
    for(const s of [-1,1]){
      const x=s*(kind==='blister'?.118:.089);
      const thigh=pivot('thigh'+s,hip,x,.94);
      cloth(cargo,x,[[.46,.057,.061,.012,.67],[.49,.069,.067,.013],[.526,.067,.069,.019,.77],[.548,.071,.077,.015],[.567,.064,.07,.012,.71],[.59,.069,.071,.01],[.635,.071,.077,.003],[.715,.081,.1,-.006],[.79,.091,.112,-.012],[.839,.093,.116,-.016,.9,0,.19],[.91,.086,.11,-.012,.68,-s*.007,.68],[.955,.072,.084,-.006,.49,-s*.007,.9]],{n:12,bias:s*.012});
      if(kind==='blister'){
        cloth(cargo,x,[[.46,.089,.097,.022,.64],[.548,.092,.085,.023],[.616,.109,.11,0,.73],[.704,.118,.126,0,.93],[.881,.119,.132,-.014,.79,0,.22],[.923,.106,.118,0,.62,0,.63]],{n:13,torn:.067,stain:.46});
      }
      if(!strain&&!far&&(brute||variant===3||s===1)){
        // Pleated pocket and flap running down the outside of the thigh.
        cloth(cargo,x+s*.074,[[.661,.009,.051,-.005,.56],[.681,.017,.056],[.742,.018,.06],[.753,.016,.057,0,.58],[.756,.022,.062],[.782,.021,.061],[.791,.012,.054,0,.67]],{n:8,rough:.002,bias:.004*s});
        block(steel,x+s*.096,.768,.002,.004,.008,.009);
      }
      const shin=pivot('shin'+s,thigh,x,.52);
      if(kind==='skitter'||kind==='wretch'){
        cloth(skin,x,[[.069,.042,.042],[.136,.04,.039,0,.72],[.253,.043,.039,-.012],[.361,.053,.061,-.017],[.405,.055,.057,-.014],[.477,.052,.051,0,.81,0,.18],[.524,.059,.059,.016,.87,0,.69]],{n:11,rough:.002,stain:.67});
        cloth(cargo,x,[[.386,.064,.069,-.018],[.432,.068,.066,-.008,.81],[.462,.065,.063,.008,.81,0,.19],[.517,.064,.065,.015,.73,0,.74]],{n:10,torn:.139,stain:.81});
        for(const q of [-1,1]){
          digit('#5e342d',x+q*.025,.398,.031,x+q*.014,.113,.034,.009);
          digit('#b19879',x+q*.017,.416,.04,x+q*.009,.116,.038,.005);
        }
        pivot('boot'+s,shin,x,.1);
        shell(skin,x,[[.011,.049,.092,.029,.47],[.033,.061,.096,.03,.71],[.079,.044,.064,.01,.86],[.122,.036,.046,0,.65,0,.41]],10);
        for(let i=-1;i<3;i++){
          const k=i-.5,z=.161-.019*abs(k);
          digit(skin,x+k*.021,.053,.073,x+k*.032,.029,z,.017);
          digit('#352426',x+k*.032,.029,z,x+k*.037,.014,z+(kind==='skitter'?.064:.032),.01);
        }
        continue;
      }
      if(kind==='blister'){
        cloth('#413c2d',x,[[.134,.079,.076],[.187,.081,.082],[.268,.089,.092],[.393,.103,.098,-.011],[.488,.086,.085,0,.71,0,.34],[.513,.085,.083,.012,.69,0,.75]],{n:13,stain:.39});
        for(const f of [0,1,2])ball(f===1?'#775128':'#b89d53',x+s*.067,.28+.051*f,.05,.039,.037,.041);
      }
      if(kind==='reel')for(let j=0;j<(s===1?3:5);j++){
        const y=.161+.056*j;
        ball('#5b3a51',x,y,-.012,.078,.034,.083,0,0,s*.52);
        ball('#a86a91',x+s*.036,y+.021,.055,.011,.012,.011,0,0,0,C('#4a2445'));
      }
      cloth(cargo,x,[[.146,.065,.067,0,.67],[.172,.068,.068,.003],[.189,.062,.066,.003,.72],[.208,.068,.066],[.234,.059,.061,0,.7],[.259,.063,.067,-.005],[.31,.061,.067,-.013],[.371,.068,.074,-.019],[.419,.063,.068,-.012],[.472,.06,.058,0,.73,0,.2],[.526,.065,.064,.01,.93,0,.77]],{n:11,bias:.008*s,torn:.03,stain:.32});
      cloth(leather,x,[[.07,.054,.063],[.149,.058,.062,0,.52],[.18,.059,.059]],{n:10});
      pivot('boot'+s,shin,x,.1);
      shell(black,x,[[.005,.061,.135,.051,.67],[.028,.067,.137,.051]],10,.002);
      shell(leather,x,[[.027,.066,.136,.052,.68],[.05,.064,.136,.053],[.072,.061,.129,.046],[.096,.06,.088,.023],[.126,.054,.058,.001,.61]],11);
      if(!far)for(let j=0;j<4;j++)block(mud,x,.081+j*.009,.137-j*.018,.075,.006,.011,-.48);
    }
    const chest=pivot('chest',hip,0,1.015);
    if(strain){
      growMutation({kind,strain,far,rng,C,V,positions,triangles,vert,shell,cloth,ball,pivot,chest});
    }else{
    const jacket=work||variant===1||variant===3;
    cloth(jacket?under:suit,0,[[.931,.174,.137,-.005,.56,0,.86],[.973,.169,.129,0,.76,0,.69],[.991,.153,.116,.002,1,0,.37],[1.021,.143,.11,.003,.78,0,.22],[1.051,.149,.116,.007],[1.098,.139,.111,.002,.81],[1.18,.152,.12],[1.23,.165,.126],[1.31,.179,.131],[1.365,.184,.128],[1.409,.182,.111,-.008],[1.458,.154,.095,-.012],[1.492,.109,.079,-.013],[1.522,.072,.079,0,.46]],{n:18,stain:.69,torn:.047});
    cloth(skin,0,[[1.46,.101,.072,-.01,.46],[1.509,.073,.069,0,.65],[1.551,.057,.065,.013,.67],[1.602,.054,.061,.019,.54],[1.627,.049,.049,.025,.64]],{n:14,stain:.93,rough:.002});
    if(jacket){
      // A loose shell left open in front, continuously narrowing into the collar.
      const gap=variant===1?.345:variant===3?.473:.198;
      cloth(suit,0,[[.901,.191,.149,0,.73,0,.62,gap*1.33],[.973,.175,.14,.003,.87,0,.43,gap*1.26],[1.019,.168,.13,-.004,1,0,.24,gap],[1.062,.164,.136,.005,.77,0,0,gap],[1.16,.17,.139,0,.88,0,0,gap*.87],[1.233,.184,.147,0,1,0,0,gap*.7],[1.292,.196,.152,0,.84,0,0,gap*.68],[1.349,.201,.152,0,1,0,0,gap*.85],[1.407,.196,.129,-.006,1,0,0,gap],[1.45,.185,.116,-.009,.92,0,0,gap*1.21],[1.482,.151,.103,-.009,1,0,0,gap*1.5],[1.523,.089,.084,0,.71,0,0,gap*1.5],[1.555,.097,.092,-.003,.79,0,0,gap*1.6]],{open:1,n:28,stain:.47,torn:.106,bias:.014,rough:.008});
      if(work){
        for(const s of [-1,1]){
          bar('#827864',s*.079,1.19,.136,s*.101,1.35,.134,.031,.012);
          bar('#827864',s*.101,1.35,.134,s*.105,1.41,.11,.031,.016);
          bar('#827864',s*.105,1.41,.11,s*.11,1.474,.066,.031,.012);
        }
        cloth('#867966',0,[[1.143,.174,.142,0,.83,0,0,.32],[1.17,.177,.145,0,.89,0,0,.32]],{open:1,n:24,bias:.009,stain:.73});
      }
    }else{
      cloth(suit,0,[[1.437,.156,.102,-.015,.68,0,0,.24],[1.487,.117,.091,-.003,.92,0,0,.46],[1.527,.085,.079,0,.83,0,0,.91]],{open:1,n:14,torn:.042});
    }
    // All accessories are stamped into the same skinned actor. Retain
    // only large silhouette features on the distance mesh.
    if(jacket){
      for(const s of [-1,1]){
        const gap=variant===1?.053:variant===3?.075:.032;
        bar(trim,gap*s,1.15,.136,gap*.83*s,1.34,.149,.008,.008);
        bar(trim,gap*.83*s,1.34,.149,gap*1.27*s,1.452,.103,.011,.007);
        bar(washed,gap*1.27*s,1.452,.103,.075*s,1.525,.076,.019,.009);
        if(!far&&s>0)for(let i=0;i<4;i++){
          block(steel,gap*(1.06-.04*i)*s,1.16+i*.047,.14+i*.004,.006,.006,.006);
        }
      }
    }
    if(sprinter){
      // Torn track jacket with contrasting reflective bands. Both
      // details remain visible on the low-detail model at a distance.
      const reflective='#c7c1a2';
      for(const s of [-1,1]){
        bar(reflective,s*.079,1.472,.082,s*.11,1.371,.114,.026,.008);
        bar(reflective,s*.11,1.371,.114,s*.08,1.228,.12,.026,.008);
        bar(reflective,s*.08,1.228,.12,s*.09,1.048,.1,.022,.009);
        bar(reflective,s*.085,1.45,-.087,s*.11,1.201,-.098,.026,.008);
      }
      block('#c5b594',-.017,1.314,.142,.12,.076,.007,0,0,-.108);
      if(!far)for(const n of [-.04,0,.04])block('#2a2422',n-.018,1.314,.147,.014,.047,.003,0,0,.102);
    }else if(runner){
      for(const s of [-1,1]){
        const y=1.29+s*.034;
        bar('#948c79',s*.072,1.496,.08,s*.066,1.39,.114,.005);
        bar('#8b8170',s*.066,1.39,.114,s*.064,y,.135,.005);
        if(!far)bar(leather,s*.064,y,.135,s*.065,y-.022,.137,.006);
      }
    }else if(jacket){
      const s=variant===3?-1:1;
      block(trim,s*.115,1.293,.123,.085,.087,.019,-.02,.48*s,.034*s);
      block(suit,s*.115,1.293,.128,.078,.081,.018,-.02,.48*s,.034*s);
      block(washed,s*.115,1.327,.139,.087,.025,.012,-.02,.48*s,.034*s);
      if(!far){
        block(steel,s*.119,1.325,.146,.009,.009,.005,0,.48*s);
        // Clip, sun-bleached pass, portrait and a faded stripe.
        block(black,-s*.106,1.341,.14,.021,.039,.01,0,-.49*s);
        block('#b2ab94',-s*.111,1.29,.141,.056,.077,.006,.012,-.49*s,.075*s);
        block('#4f5856',-s*.113,1.32,.145,.055,.012,.003,.012,-.49*s,.075*s);
        block('#605344',-s*.125,1.293,.14,.022,.027,.003,.012,-.49*s,.075*s);
        for(let i=0;i<3;i++)block('#6f6858',-s*.101,1.301-i*.008,.153,.017,.003,.003,0,-.49*s,.075*s);
      }
    }else{
      // A stained dressing crossing the shoulder of the unjacketed worker.
      const mark=C('#776e60');
      const strip=[
        [.117,1.46,.058,.162,1.431,.017],[.096,1.413,.097,.141,1.381,.072],
        [.045,1.356,.14,.087,1.32,.124],[.003,1.309,.146,.043,1.27,.14],
        [-.052,1.254,.136,-.014,1.216,.137],[-.102,1.202,.109,-.065,1.163,.121],
        [-.141,1.16,.064,-.112,1.12,.078],[-.156,1.131,.016,-.133,1.084,.041]
      ];
      for(let i=0;i<strip.length;i++){
        const [x,y,z,X,Y,Z]=strip[i],a=positions.length/3;
        const col=blood(mark,i===3?.61:i===4?.28:.07);
        vert(x,y,z,col,null,.63);vert((x+X)*.5,(y+Y)*.5,(z+Z)*.5+.006,col);
        vert(X,Y,Z,col,null,.76);
        if(i)triangles.push(a-3,a,a-2,a-2,a,a+1,a-2,a+1,a-1,a-1,a+1,a+2);
      }
    }
    for(const s of [-1,1]){
      const x=s*.187;
      const upper=pivot('upper'+s,chest,x,1.419);
      const longSleeve=!runner&&variant!==2&&(s<0||brute);
      const cuff=(longSleeve?1.106:runner?1.266:variant===2?1.237:1.149)+.049*rng();
      cloth(skin,x,[[1.072,.036,.039,0,.7],[1.105,.04,.043],[1.153,.043,.045,.003],[1.23,.049,.056],[1.323,.05,.057,0,.68]],{stain:.73,rough:.002,n:10});
      cloth(suit,x,[[cuff,.055,.06,0,.86],[cuff+.026,.058,.062],[cuff+.045,.054,.062,0,.69],[1.369,.066,.074,-.001,.92,-s*.005,.04],[1.413,.076,.081,-.003,1,-s*.013,.14],[1.451,.068,.076,-.004,.93,-s*.019,.37],[1.47,.056,.061,-.004,.93,-s*.028,.48],[1.488,.035,.048,-.004,.75,-s*.051,.8]],{n:13,torn:.065,stain:.5,rough:.007});
      const lower=pivot('lower'+s,upper,x,1.118);
      cloth(skin,x,[[.829,.027,.023,.004,.73],[.863,.029,.029,.003],[.901,.031,.028],[.962,.039,.037],[1.032,.047,.044,.001,.92],[1.071,.046,.045,.004],[1.113,.039,.04,0,.84,0,.24],[1.141,.037,.037,0,.68,0,.72]],{n:12,stain:.82,rough:.002});
      if(longSleeve){
        cloth(suit,x,[[.931,.046,.039,0,.66],[.951,.05,.044,0,.93],[.974,.045,.043,0,.69],[.996,.052,.047],[1.067,.055,.059],[1.115,.054,.052,0,.75,0,.21],[1.168,.054,.058,0,.89,0,.77],[1.234,.049,.056,0,.74,0,1]],{n:11,torn:.057,stain:.6});
      }
      if(!far&&(runner||variant===2)&&s===(variant===2?-1:1)){
        cloth('#7b7161',x,[[.868,.033,.031,0,.52],[.895,.034,.034],[.919,.037,.036,0,.59],[.946,.04,.039]],{n:9,rough:.002,torn:.017,stain:.84,bias:.015});
      }
      pivot('palm'+s,lower,x,.845);
      cloth(skin,x,[[.746,.035,.013,.008,.74],[.764,.041,.019,.006],[.8,.036,.022],[.84,.027,.026,0,.9,0,.23],[.861,.026,.025,0,.74,0,.7]],{n:9,rough:.001,stain:.8});
      for(let j=0;j<4;j++){
        const f=j-1.5,tip=.715+.005*f*f+.003*f;
        const xx=x+.017*f*s,X=x+.020*f*s;
        const z=.014+.01*rng(),curl=.012+.004*j+rng()*.008;
        if(far){digit(shade,xx,.761,.007,X,tip-.027,z+.022,.008);continue}
        // Tapered finger profiles follow bent knuckles and end in a
        // darkened, curled pad. Adjacent fingers close progressively.
        const lateral=X-xx;
        cloth(skin,xx,[[tip-.029,.005,.005,z+curl+.014,.59,lateral],[tip-.024,.0067,.008,z+curl+.008,.68,lateral],[tip-.019,.0073,.007,z+curl,.81,lateral],[tip,.009,.009,z,.9,lateral],[tip+.009,.008,.008,z-.003],[.752,.0097,.011,.008],[.761,.008,.009,.006,.72]],{n:6,stain:.7,rough:.00056});
      }
      digit(skin,x-.02*s,.816,.009,x-.05*s,.773,.036,.012);
      digit(shade,x-.05*s,.773,.036,x-.062*s,.746,.05,.009);
    }
    pivot('head',chest,0,1.581,.021);
    }
    // The facial mesh is weighted to a separate mandible. Upper and lower
    // enamel follow their respective joints independently as the mouth opens.
    const skull=joint;
    const jaw=pivot('jaw',skull,0,1.656,.055);
    const hairColor=C(variant===1?'#433832':variant===3?'#28292b':'#302924');
    const hair=!strain&&!runner&&!brute&&variant!==2,tufts=[];
    const opening=strain?strain.gape:brute?.018:runner?.017:[.011,.016,.009,.013][variant];
    const eye=strain?C(strain.light):C(runner?'#ba9c79':'#a3ad9d');
    const side=variant%2?-1:1;
    const bruise=C('#45373a'),rash=C('#683e31');
    const gauss=(a,b)=>exp(-a*a-b*b);
    const face=far?distantHead:head;
    if(face){
      const start=positions.length/3;
      const flesh=C(skin), hollow=C('#22171a'),blotches=C('#926154');
      for(let i=0;i<face.v.length;i+=3){
        const x=face.v[i]*.001,y=face.v[i+1]*.001,z=face.v[i+2]*.001;
        const a=abs(x),front=smooth(.4,1.2,z);
        const socket=gauss((a-.312)/.212,(y-7.283-.04*x)/.162)*front;
        const brow=gauss((a-.284)/.295,(y-7.452-.114*a)/.09)*front;
        const cheek=gauss((a-.491)/.181,(y-6.795)/.235)*front;
        const nose=gauss(a/.18,(y-6.929)/.067)*front;
        const mouth=gauss((x+.012)/.28,(y-6.602-x*.11)/.143)*front;
        const mandible=smooth(6.66,6.57,y-x*.04)*smooth(.17,1.25,z);
        const tear=gauss((a-.257)/.098,(y-7.09)/.36)*front;
        const cut=gauss((x*side+.37+.055*variant+.027*sin(27*y))/.071,(y-7.657+x*side*.38)/.31)*front;
        const bruisePatch=gauss((x*side-.41)/.28,(y-7.01-.063*variant)/.28)*front;
        const streak=gauss((x*side-.32-.051*sin(9*y+variant))/.034,(y-6.83)/.51)*front;
        const temple=gauss((x*side+.67)/.17,(y-7.1-.094*variant)/.39);
        const drag=gauss((x-.169-.04*sin(y*17))/.112,(y-6.395)/.348)*front;
        const pit=clamp(socket*1.58+.38*tear+.29*cheek+.98*nose+mouth*1.32+drag*.54+cut*.63);
        const c=flesh.clone().lerp(blotches,clamp(cut+drag+mouth+tear*.64+rng()*.13)).lerp(hollow,pit);
        c.lerp(bruise,.69*bruisePatch+.32*temple).lerp(rash,.96*streak+.64*cut);
        c.lerp(hollow,clamp(.31*brow+.84*gauss((a-.29)/.22,(y-7.406-.089*a)/.041)*front));
        if(hair){
          // Receding irregular temples and worn stubble on the chin.
          const line=6.99+(.75+.19*(variant===1))*smooth(.56,1.46,z)+a*.18+.071*sin(12*x+variant);
          c.lerp(hairColor,smooth(line-.11,line+.045,y+rng()*.08));
          if(!far&&y>line-.035&&(z<.92||a>.64)&&!(a>.735&&y<7.62))tufts.push([x,y,z]);
          c.lerp(hairColor,smooth(6.81,6.33,y)*(.24+.29*rng()+(variant===3?.38:0))*front);
        }
        const ao=(.78+.29*rng())*mix(.37,1,smooth(6.24,6.83,y));
        const X=.111*x*narrow*(1-.161*cheek+.086*mandible+.042*mouth)+mandible*.004*side-.003*temple;
        const Y=1.674+.107*(y-7.284)-mandible*opening-.005*brow+.003*mouth+.011*x*mouth*side;
        const Z=.108*(z-.31)+.027-.009*mandible-.011*cheek-.006*socket+.008*brow-.005*nose-.018*mouth;
        if(strain){
          const scar=.47+.24*sin(17*x+4*y)+.19*cos(y*11-8*x);
          c.lerp(hollow,clamp(.87*socket+.61*mouth+.33*cheek));
          c.lerp(rash,clamp(.56*scar*front+.16*mandible));
          c.lerp(hollow,.56*mandible);
        }
        vert(X,Y,Z,c,null,ao,1-mandible);
      }
      for(const i of face.i)triangles.push(start+i);
    }else{
      joint=skull;
      shell(skin,0,[[1.556,.037,.055,.087,.38],[1.614,.061,.089,.056,.69],[1.687,.078,.103,.041,.87],[1.728,.084,.103,.04],[1.794,.066,.081,.043],[1.807,.025,.038,.043]],9);
    }
    joint=jaw;
    ball('#250f13',0,1.604-opening*.43,.14,.028*narrow,.01+opening*.45,.013,0,0,.107);
    if(strain){
      // Stretched jaw and hollow oral cavity follow the separate lower joint.
      ball('#2a0e17',0,1.61-opening*.36,.119,.039,.029+opening*.66,.031,.04);
      for(const s of [-1,1])digit('#62222a',s*.039,1.629,.128,s*.029,1.58-opening,.124,.006);
      if(!far)for(const s of [-1,1]){
        const x=s*.026,h=1.598-opening;
        shell('#c5ad84',x,[[h-.009,.006,.006,.142,.61],[h,.004,.004,.148],[h+.022,.001,.001,.157]],6,.001);
      }
    }
    if(!far)for(let j=-4;j<=4;j++){
      const x=.0064*j*narrow,y=.0021*j-.00049*j*j,z=.155-.00069*j*j;
      const w=.0027+rng()*.00072;
      joint=skull;
      if((j+variant)!==3){
        const h=1.611+y,tooth=.005+rng()*.004;
        shell('#b7a483',x,[[h-tooth,w*.75,.002,z,.9],[h+.002-tooth,w,.0028,z,1.08],[h,w,.002,z-.001,.5],[h+.003,w*.71,.002,z-.004,.2]],5,.00072);
      }
      joint=jaw;
      if((j+variant)!==-1){
        const h=1.599+.00048*j*j+.00076*j-opening;
        shell('#a18c70',x+.0025,[[h-.003,w,.002,z-.009,.28],[h+.003,w,.0025,z-.007,.7],[h+.004+rng()*.003,w*.74,.002,z-.007]],5,.0007);
      }
    }
    joint=skull;
    for(const s of [-1,1]){
      const x=s*.034*narrow, y=1.675+s*.001;
      ball('#1c171a',x,y,.137,.0165,.008,.009,0,0,s*.21);
      if(strain){
        ball('#23171b',x,y,.14,.024,.014,.011,0,0,s*.29);
        ball(strain.light,x,y,.149,.0132,.0065,.005,0,0,s*.27,eye.clone().multiplyScalar(1.65));
        if(!far)ball('#fff6ee',x,y,.153,.0045,.0041,.002,0,0,0,eye.clone().multiplyScalar(3.1));
        continue;
      }
      const clouded=s===side;
      ball(clouded?'#847d68':'#635c52',x,y,.141,.0119,clouded?.0054:.0042,.0061,0,0,s*.13,eye.clone().multiplyScalar(far?.21:.047));
      if(!far){
        const focus=x+.0013*side;
        ball(clouded?'#a9ad9c':'#434940',focus,y,.146,.0046,.0042,.002,0,0,0,eye.clone().multiplyScalar(clouded?.18:.034));
        ball(clouded?'#707568':'#19191a',focus,y,.148,.002,.0022,.0007);
        ball('#bbc1bb',focus+.0013,y+.0016,.1486,.00085,.00085,.00055,0,0,0,C('#b7b6a4'));
      }
    }
    // Strands are rooted in the same skull vertices as the underlying stubble.
    for(const [x,y,z] of tufts){
      const X=.111*x*narrow,Y=1.674+.107*(y-7.284),Z=.108*(z-.31)+.027;
      const u=x*1.24,v=(y-7.42)*.91,w=(z-.56)*.96;
      const f=positions.length/3;
      const length=[.009,.016,.012,.013][variant]*(.4+.79*rng());
      const dx=rng()*.009-.0045,dz=rng()*.01-.005;
      const tx=.0017*w+.0007, tz=-.0017*u;
      const ao=.65+.65*rng();
      vert(X-tx,Y-.002,Z-tz,hairColor,null,.51);
      vert(X+tx,Y+.001,Z+tz,hairColor,null,.62);
      vert(X+.14*tx+length*(u*.42+.19)+dx,Y+length*(v*.66-.3),Z+.14*tz+length*(w*.5-.2)+dz,hairColor,null,ao);
      vert(X-.62*tx+length*u*.27+dx,Y+length*(v*.34-.19),Z-.65*tz+length*(w*.28-.23)+dz,hairColor,null,ao*.71);
      triangles.push(f,f+1,f+2,f,f+2,f+3);
    }
    if(runner){
      // Hood sectioned perpendicular to the face so the opening stays clear.
      const base=positions.length/3;
      const hood=[
        [-.127,.021,.022,1.691,.5],[-.084,.093,.126,1.692,.8],
        [-.027,.121,.148,1.692,1],[.043,.119,.147,1.69,.85],
        [.099,.098,.127,1.703,.93],[.126,.093,.117,1.703,1],
        [.125,.082,.107,1.693,.53],[.066,.076,.102,1.688,.21],
        [.023,.04,.071,1.688,.12]
      ];
      const cloth=C(suit);
      const n=far?13:22;
      hood.forEach(([z,w,h,y,ao],j)=>{
        for(let i=0;i<n;i++){
          const a=i*2*PI/n;
          const fold=.003*(rng()-.5);
          vert((w+fold)*cos(a),y+(h+fold)*sin(a),z+.025+(j>=4?.042:0)*sin(a),cloth,null,ao*(.8+.32*rng()));
          if(j>0){
            const l=base+j*n+i,r=base+j*n+(i+1)%n;
            triangles.push(l-n,r-n,r,l-n,r,l);
          }
        }
      });
      for(let i=1;i<n-1;i++)triangles.push(base,base+i+1,base+i);

      shell(suit,0,[[1.522,.107,.085,-.049],[1.568,.148,.137,-.071],[1.624,.139,.088,-.087],[1.67,.093,.077,-.063]],14,.006);
    }
  }
  if(player||brute){
    const helm=player?'#35495a':variant===0?'#715c40':'#7f7866';
    shell(helm,0,[[1.72,.116,.131,.028,.55],[1.739,.118,.132,.028],[1.774,.108,.124,.027],[1.807,.091,.108,.023],[1.833,.062,.077,.022],[1.845,.026,.042,.023]],16,.002);
    shell(helm,0,[[1.719,.123,.158,.047,.84],[1.73,.126,.16,.047]],16,.001);
    for(const s of [-1,1])bar(helm,.043*s,1.829,-.033,.043*s,1.828,.088,.017,.026);
    block(black,0,1.765,.151,.067,.044,.024);
    block(highlight,0,1.768,.164,.05,.023,.006,0,0,0,trim);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setIndex(triangles);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  if(player)geometry.setAttribute('panel',new THREE.Uint8BufferAttribute(panels,2));
  geometry.setAttribute('lamp',new THREE.Float32BufferAttribute(lamps,3));
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(bones,4));
  geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  geometry.computeVertexNormals();
  geometry.boundingSphere=new THREE.Sphere(V(0,.89,0),1.5);
  sphere.dispose();box.dispose();cylinder.dispose();
  const body={geometry,rig};
  templates.set(key,body);
  return body;
}

export function createActor(kind,seed=0){
  material??=fabric();
  const player=kind==='player',brute=kind==='brute',sprinter=kind==='sprinter',runner=kind==='runner'||sprinter;
  const {geometry,rig}=template(kind,seed);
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
    const key=player?activeEmote(person,age):'';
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
      b.light.scale.setScalar(max(.001,1-smooth(.03,.51,f)));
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
    if(motion.stance){
      const {hunch,brace,fury,latch,air}=motion.stance;
      const gasp=.5+.5*sin(t*6.7);
      b.jaw.rotation.x+=live*(.09*gasp+.4*fury+.13*brace+.24*latch+.155*air+.049*strike);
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
      const toe=roll*move;
      const dz=(length*plant*reachZ+.089*s*hipTwist)*move*(1-.53*crouch)+.038*s*(1-move)+backward;
      // Hold the heel/toe pivot still during stance. Blend the source
      // ankle's height in swing only, preventing drifting planted feet.
      const j=s===1?4:12;
      const ankle=clamp(motion.step[j+5]);
      const liftHeight=player?.084+.146*fast:mix(.084+.146*fast,ankle,.39+.18*fast);
      const clearance=liftHeight*lift*move*(1-limp*sign*s*5);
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
  const coarse=template(kind,seed,true).geometry;
  return {root,update,setFar(far){mesh.geometry=far?coarse:geometry},dispose(){finish?.dispose();mesh.skeleton.dispose()}};
}
