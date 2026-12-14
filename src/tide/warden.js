// Leviathans. All three share the host's hip, chest and skull transforms.
// The rest-space skin attributes move with one skinned draw per creature.
import * as T from 'three';
import {makePose,stepPose,wardenPose} from 'tide/pose.js';
const {sin,cos,hypot,min,max,PI,exp,acos,atan2}=Math,TAU=2*PI;
const v=(...a)=>new T.Vector3(...a),unit=x=>min(1,max(0,x)),mix=(a,b,t)=>a+(b-a)*t;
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
  const brood=strain==='brood',maw=strain==='maw',breaker=!brood&&!maw;
  const pigment=brood?0xc1e64d:maw?0xff2354:0xff6b21;
  const pos=[],idx=[],rgb=[],props=[],bones=[],weights=[],rig=[];
  let joint=0,seed=brood?730343:maw?480277:395330;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const pivot=(name,parent,x,y,z=0)=>{
    joint=rig.length;rig.push({name,parent,x,y,z});return joint;
  };
  const mat=(c,rough=.43,hot=0,hard=0)=>[...new T.Color(c).toArray(),hard,rough,hot];
  const skin=mat(brood?0x768173:maw?0x635760:0x725a53,.53),
    hide=mat(brood?0x575153:maw?0x413648:0x44312c,.47),
    pink=mat(brood?0xa87657:0x763638,.36),tendon=mat(0xc57358,.35),
    red=mat(0x522229,.34),raw=mat(0x441723,.29),black=mat(0x170e13,.26),
    shell=mat(brood?0x42473b:0x433239,.54,0,1),bone=mat(brood?0xb8ba95:0xd0b795,.61,0,1),
    tooth=mat(0xd1b994,.42,0,1),ivory=mat(0x907562,.58,0,1),
    spark=mat(pigment,.24,2.7),ember=mat(pigment,.31,.42),vein=mat(pigment,.38,.095),
    sac=mat(0x82622a,.3,.138);
  const a=v(),b=v(),c=v(),rot=new T.Quaternion(),angles=new T.Euler();
  function vertex(x,y,z,m,ao=1){
    pos.push(x,y,z);rgb.push(m[0]*ao,m[1]*ao,m[2]*ao);
    props.push(m[3],m[4],m[5]);bones.push(joint,0,0,0);weights.push(1,0,0,0)
  }
  // Imperfect skin lobes and interlocking shell plates. A shared seam
  // avoids a crease in the normals around either side of the silhouette.
  function flesh(m,x,y,z,w,h,d,rx=0,ry=0,rz=0,n=10,wobble=.05){
    const start=pos.length/3,k=max(4,Math.floor(.68*n));
    rot.setFromEuler(angles.set(rx,ry,rz));
    for(let i=0;i<=k;i++){
      const theta=i*PI/k,ny=cos(theta),radius=sin(theta);
      for(let j=0;j<(i===0||i===k?1:n);j++){
        const phi=j*TAU/n,f=1+wobble*(2*random()-1);
        a.set(cos(phi)*radius*w,ny*h,sin(phi)*radius*d).multiplyScalar(f).applyQuaternion(rot);
        vertex(a.x+x,a.y+y,a.z+z,m,.86+.16*ny+.14*random());
        if(!i)continue;
        if(i===k){
          const last=pos.length/3-1;
          for(let u=0;u<n;u++)idx.push(last,last-n+u,last-n+(u+1)%n);
        }else{
          const p=start+1+(i-1)*n+j,q=start+1+(i-1)*n+(j+1)%n;
          if(i===1)idx.push(start,q,p);
          else idx.push(p,p-n,q,q,p-n,q-n)
        }
      }
    }
  }
  // [x,y,z,radius] knots. Parallel transport keeps hooked claws and
  // coiled tendrils continuous even through a reversal at their tips.
  function cord(m,pts,n=7,uneven=.06){
    // Round the long muscle cords, leaving short spines sharply faceted.
    if(pts.length>=5&&n>=7){
      const smooth=[pts[0]];
      for(let j=1;j<pts.length;j++){
        const p=pts[max(j-2,0)],q=pts[j-1],r=pts[j],s=pts[min(j+1,pts.length-1)];
        smooth.push(p.map((_,k)=>(9*(q[k]+r[k])-p[k]-s[k])/16),r)
      }
      pts=smooth
    }
    const first=pos.length/3;
    for(let i=0;i<pts.length;i++){
      const [x,y,z,r]=pts[i],p=pts[max(0,i-1)],q=pts[min(i+1,pts.length-1)];
      a.set(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize();
      if(!i)b.set(0,0,1);
      if(Math.abs(a.dot(b))>.97)b.set(1,0,0);
      b.addScaledVector(a,-a.dot(b)).normalize();
      c.crossVectors(a,b);
      for(let j=0;j<n;j++){
        const u=j*TAU/n,f=r*(1+uneven*(2*random()-1)),w=f*cos(u),h=f*sin(u);
        vertex(x+b.x*w+c.x*h,y+b.y*w+c.y*h,z+b.z*w+c.z*h,m,.77+.23*(i+1)/pts.length+.08*random());
        if(i){
          const l=first+(i-1)*n+j,k=first+(i-1)*n+(j+1)%n;
          idx.push(l,k,l+n,k,k+n,l+n);
        }
      }
    }
  }
  function thorn(m,base,tip,r,curve=.02,n=7){
    const [x,y,z]=base,[u,w,d]=tip;
    cord(m,[[x,y,z,r],[mix(x,u,.33),mix(y,w,.36),mix(z,d,.36)+curve,r*.72],
      [mix(x,u,.77),mix(y,w,.8),mix(z,d,.79)+curve*.58,r*.31],[u,w,d,.001]],n)
  }
  // A branching medusa sac with a darker calyx, veins and a hot nucleus.
  function cyst(x,y,z,r,s,front=1){
    flesh(raw,x,y,z,r*1.13,r*1.13,r*.84,0,0,0,9);
    flesh(sac,x,y+.008,z+front*r*.35,r,r*1.06,r,.02,0,0,11,.025);
    flesh(ember,x+s*r*.17,y-r*.3,z+front*r*1.1,r*.44,r*.38,r*.233,0,0,0,9);
    for(let i=0;i<3;i++)flesh(hide,x+s*r*(.15+i*.163),y-r*.29+.071*r*sin(i*4),z+front*r*1.33,r*.051,r*.053,r*.042,0,0,0,6);
    for(let i=0;i<4;i++){
      const phi=TAU*i/4+random()*.53;
      const line=[];
      for(let j=0;j<5;j++){
        const ang=j*.31,dir=phi+.13*sin(j*1.1);
        line.push([x+r*cos(dir)*cos(ang),y+.008+r*1.06*sin(dir)*cos(ang),
          z+front*r*(.35+sin(ang)),r*(.058-.010*j)])
      }
      cord(hide,line,4)
    }
  }
  const hip=pivot('hips',null,0,1.242);
  flesh(hide,0,1.23,0,.472,.292,.333,0,0,0,15);
  for(const s of [-1,1]){
    flesh(skin,s*.303,1.24,-.052,.236,.219,.322,0,s*.17,-s*.14);
    for(let i=0;i<4;i++){
      const x=s*(.041+i*.085),y=1.29+.036*i,z=.33-.04*i;
      thorn(i%2?hide:raw,[x,y,z],[x+.032*s,y-.24-.22*random(),z+.074],.077,.046,5)
    }
  }
  const chest=pivot('chest',hip,0,1.402);
  const bulk=breaker?1:maw?.8:.72;
  flesh(hide,0,1.79,-.054,.594*bulk,.626,.418,-.063,0,0,19);
  flesh(skin,0,2.04,-.08,.76*bulk,.34,.42,0,0,0,17);
  flesh(raw,0,1.637,.172,.43*bulk,.474,.287,0,0,0,14);
  flesh(red,0,2.327,0,.29,.367,.32,.32,0,0,12);
  for(const s of [-1,1]){
    const w=s*bulk;
    // Exposed obliques, intercostals, shoulders and straining neck cords.
    flesh(pink,w*.331,1.753,.139,.182*bulk,.401,.211,0,.06*s,-s*.28,13);
    flesh(skin,w*.396,1.874,-.178,.295*bulk,.472,.27,.22,0,-.28*s,14);
    flesh(skin,w*.329,2.237,-.095,.513*bulk,.211,.254,.1,.24*s,-.37*s,13);
    flesh(breaker?skin:hide,w*.32,2.025,.283,.361*bulk,brood?.173:.25,.207,.18,.23*s,s*.16,15);
    if(brood){
      for(let i=0;i<3;i++){
        cord(i===2?ivory:shell,[[s*.419,2.12+.066*i,.092,.058],[s*.44,2.007+.072*i,.345,.061],
          [s*.342,1.956+.077*i,.471,.059],[s*.188,1.916+.085*i,.508,.039],
          [s*.058,1.831+.084*i,.523,.004]],8)
      }
    }
    cord(tendon,[[s*.42,2.039,.36,.072],[s*.24,2.237,.307,.071],[s*.16,2.37,.291,.065],[s*.213,2.544,.144,.038]]);
    for(let i=0;i<4;i++){
      const y=1.59+.118*i,span=bulk*(.435+.046*i),z=.31+.021*i;
      cord(breaker?ivory:bone,[[s*span,y+.132,.009,.038],[s*span,y+.088,.182,.06],
        [s*span*.84,y+.021,z,.063],[s*span*.58,y-.043,z+.071,.038],
        [s*span*.37,y-.021,z+.073+.055*random(),.004]],8)
    }
    if(breaker){
      for(let i=0;i<3;i++){
        flesh(i===2?bone:ivory,w*(.323+.037*i),1.953+.113*i,.443-.028*i,.322-.02*i,.114,.086,.29,s*.31,s*(.18+.11*i),10,.111);
        thorn(ivory,[w*(.439+.048*i),1.976+.117*i,.335],[w*(.624+.087*i),2.14+.102*i,.347],.081)
      }
      cord(vein,[[s*.053,1.787,.466,.011],[s*.061,1.956,.492,.026],[s*.152,2.034,.513,.019],[s*.139,2.086,.509,.003]],6);
    }
  }
  for(let i=0;i<9;i++){
    const y=1.316+i*.127,z=-.361-.147*sin(i*.34);
    flesh(ivory,0,y,z,.106,.097,.081,.34,0,0,8);
    thorn(breaker?bone:shell,[0,y,z],[.034*sin(i),y+.036+.022*i,z-.127-.024*i],.087,-.005)
  }
  if(brood){
    // The whole abdomen inflates with a double heartbeat. Each cluster has
    // its own swivel, so the loaded side lags behind the rest of the torso.
    pivot('clutch',chest,0,1.63,.28);
    flesh(hide,0,1.59,.312,.39,.473,.28,0,0,0,14);
    cyst(.055,1.55,.488,.272,1);cyst(-.196,1.737,.445,.15,-1);
    cyst(.226,1.804,.433,.128,1);cyst(-.212,1.394,.46,.098,-1);
    for(const s of [-1,1]){
      pivot('sacs'+s,chest,s*.38,2.01,-.254);
      const f=s<0?1:.69;
      flesh(hide,s*.435,2.152,-.387,.447*f,.627*f,.354*f,.07,.1,-s*.36,11);
      for(let i=0;i<10;i++){
        const u=i*2.4,r=f*(.113+.041*(i%4));
        cyst(s*(.5+f*.272*cos(u)),2.163+f*(.135+.382*sin(u)),f*(-.47+.148*cos(u+.71)),r,s,-1)
      }
      cyst(s*.668,2.267,-.06,.224*f,s);
      cyst(s*.775,2.397,-.139,.142*f,s);
      cyst(s*.532,2.44,-.078,.153*f,s);
      for(let i=0;i<3;i++){
        const x=s*(.383+i*.16),h=2.53+.314*f-.081*i;
        thorn(shell,[x,h-.488,-.293],[x+.224*s,h+.13,-.28],.08,-.065);
      }
      const spur=pivot('spur'+s,chest,s*.51,2,-.28);
      cord(hide,[[s*.44,1.972,-.28,.153],[s*.783,2.101,-.344,.103],[s*1.036,2.32,-.232,.082],[s*1.344,2.534,-.112,.064]],9);
      flesh(ivory,s*1.344,2.534,-.112,.099,.127,.085,.24,0,.11,9);
      thorn(shell,[s*1.311,2.508,-.138],[s*1.469,2.845,-.179],.08);
      pivot('hook'+s,spur,s*1.344,2.534,-.112);
      cord(shell,[[s*1.344,2.534,-.112,.065],[s*1.525,2.37,.082,.083],[s*1.617,2.094,.355,.07],
        [s*1.598,1.971,.636,.034],[s*1.504,1.787,.732,.002]],8);
      for(let i=0;i<3;i++){
        const y=2.404-.09*i,z=.082+.115*i;
        thorn(bone,[s*(1.488+.042*i),y,z],[s*(1.365+.036*i),y-.193,z+.192],.048)
      }
    }
  }
  if(maw){
    // The ventral slit is a second, vertical mouth.
    joint=chest;
    flesh(black,0,1.868,.424,.255,.475,.074,.1,0,0,17);
    for(const s of [-1,1]){
      joint=chest;
      const lip=[];
      for(let i=0;i<11;i++){
        const y=1.442+i*.085,x=s*(.069+.17*sin(i*.308)),z=.488+.051*sin(i*.202);
        lip.push([x,y,z,.051+.026*sin(i*.3)]);
        thorn(i%3?tooth:bone,[x,y,z],[x*.34,y-.048+random()*.073,z+.085],.032,.038,5)
      }
      cord(pink,lip,8);
      for(let i=0;i<4;i++){
        const x=s*(.41+.058*i);
        cord(shell,[[s*.23,1.699+.107*i,-.35,.109],[x,1.888+.13*i,-.42,.097],
          [x+s*.193,2.085+.136*i,-.498,.06],[x+s*.209,2.231+.14*i,-.396,.004]])
      }
      for(let i=0;i<2;i++){
        const name='whip'+s+'_'+i,x=s*(.427+.092*i),y=2.15-.23*i,z=-.346;
        const whip=pivot(name,chest,x,y,z);
        cord(raw,[[x,y,z,.11],[x+s*.31,y+.19,z,.086],[x+s*.566,y+.358,z+.027,.069],[x+s*.77,y+.379,z+.199,.058]],8);
        pivot(name+'Tip',whip,x+s*.77,y+.379,z+.199);
        cord(pink,[[x+s*.77,y+.379,z+.199,.058],[x+s*.964,y+.285,z+.376,.061],
          [x+s*1.038,y+.151,z+.622,.049],[x+s*1.061,y-.03,z+.852,.042],[x+s*1.002,y-.241,z+1.087,.036],
          [x+s*.929,y-.275,z+1.297,.017],[x+s*.911,y-.197,z+1.45,.002]],8);
        for(let k=0;k<4;k++){
          const u=x+s*(1.009+.027*sin(k)),w=y+.121-k*.108,d=z+.612+k*.147;
          thorn(bone,[u,w,d],[u-s*.145,w-.065,d+.096],.039);
          flesh(ember,u,w,d,.046,.046,.048,0,0,0,6)
        }
      }
    }
  }
  // Skull center matches the shared head volume. The light sits behind
  // the supraorbital ridge and remains readable even in a blacked-out room.
  const head=pivot('head',chest,0,2.337,.048);
  const face=brood?.74:maw?1:.96;
  flesh(hide,0,2.56,.07,.367*face,.382,.349,.19,0,0,17);
  flesh(breaker?ivory:skin,0,2.691,.168,.347*face,.291,.287,.25,0,0,17);
  flesh(raw,0,2.48,.287,.292*face,.214,.145,0,0,0,16);
  flesh(black,0,2.408,.424,.246*face,maw?.261:.159,.067,0,0,0,15);
  for(const s of [-1,1]){
    joint=head;
    flesh(pink,s*.219*face,2.489,.266,.083,.204,.15,.1,s*.1,s*.25,12);
    flesh(breaker?bone:hide,s*.238*face,2.563,.31,.099,.099,.12,.14,s*.18,s*.37,10);
    const eyeY=(maw?2.747:2.661)+(s<0?.008:-.009);
    for(let i=0;i<4;i++){
      const u=s*face*(.196+.017*i),y=2.592-i*.046,z=.392-.004*i;
      cord(i===2?raw:pink,[[s*face*.17,y-.043,z+.042,.018],[u,y,z,.026],[u+s*.042,y+.029,z-.019,.023],[u+s*.065,y+.045,z-.1,.006]],6)
    }
    flesh(black,s*.138*face,eyeY,.397,.128*face,.093,.073,.1,s*.26,s*.215,13);
    flesh(spark,s*.134*face,eyeY-.013,.456,(maw?.019:.026)*face,brood?.023:.016,.021,.16,s*.25,s*.228,10,.01);
    cord(raw,[[s*.06*face,eyeY-.028,.458,.012],[s*.122*face,eyeY-.065,.448,.023],
      [s*.212*face,eyeY-.064,.434,.022],[s*.256*face,eyeY-.032,.378,.011]]);
    if(maw){
      for(let i=0;i<3;i++){
        const x=s*face*(.187+.027*i),y=eyeY-.011+.014*i,z=.452-.012*i;
        flesh(ember,x,y,z,.011,.009,.016,0,0,0,7)
      }
    }
    cord(breaker?bone:hide,[[s*.011*face,eyeY+.029,.428,.04],[s*.104*face,eyeY+.046,.433,.048],
      [s*.188*face,eyeY+.053,.421,.042],[s*.29*face,eyeY+.041,.342,.061],[s*.32*face,eyeY+.056,.243,.027]],9);
    if(!breaker){
      // Frayed strands grow directly out of an uneven line along the crown.
      for(let i=0;i<(brood?26:9);i++){
        const x=face*(.229+.036*random()),y=2.769+random()*.099,z=.278-.454*random(),w=.027*random(),len=.153+.419*random();
        cord(i%5===3?raw:black,[[s*x,y,z,.021],[s*(x+.074),y-.069,z+.043,.019],
          [s*(x+.113),y-.164,z+.066,.021],[s*(x+.112+2*w),y-.272,z+.077,.016],
          [s*(x+.097+3*w),y-.312-len*.41,z+.082,.007],[s*(x+.088+3*w),y-.312-len,z+.146,.001]],4)
      }
    }
    if(breaker){
      for(let i=0;i<3;i++){
        flesh(i===1?ivory:bone,s*(.128+.057*i),2.788+.069*i,.208-.059*i,.197,.097,.21,-.31,.31*s,.38*s,9,.13);
        thorn(i%2?bone:ivory,[s*(.217+.033*i),2.663+.085*i,.149],[s*(.414+.06*i),2.783+.129*i,.014-.044*i],.106,-.03)
      }
      cord(raw,[[0,2.673,.467,.017],[s*.042,2.766,.45,.012],[s*.016,2.855,.371,.008],[s*.079,2.909,.295,.003]],5);
    }
    if(brood){
      for(let i=0;i<2;i++){
        const x=s*(.168+.029*i),y=2.718+.059*i,z=.394-.045*i;
        flesh(black,x,y,z,.041,.036,.055,0,0,0,9);
        flesh(ember,x,y,z+.042,.022,.018,.026,0,0,0,9)
      }
      cord(shell,[[s*.165,2.78,.128,.083],[s*.241,2.961,.135,.071],[s*.374,3.098,.145,.047],
        [s*.48,3.261,.259,.032],[s*.49,3.318,.408,.013],[s*.432,3.352,.472,.002]]);
      for(let i=0;i<5;i++){
        const x=s*(.171+i*.026),z=.207-i*.086;
        cord(hide,[[x,2.792,z,.062],[x+s*.097,2.641,z-.057,.054],[x+s*.129,2.387,z-.096,.045],
          [x+s*.223,2.19-.056*i,z-.084,.011],[x+s*.199,2.112-.048*i,z+.032,.001]],6);
      }
    }
    if(maw){
      for(let i=0;i<3;i++){
        const x=s*(.217+.027*i),y=2.671-.082*i;
        cord(pink,[[x,y,.315,.106],[x+s*.044,y-.036,.416,.072],[x+s*.09,y-.119,.505,.048],
          [x+s*.112,y-.232,.612,.039],[x+s*.058,y-.325,.641,.006]]);
      }
    }
  }
  if(!maw){
    flesh(breaker?bone:skin,0,2.602,.411,.085,.121,.075,.46,0,0,10);
    for(const s of [-1,1])flesh(black,s*.032,2.55,.469,.025,.044,.021,-.324,0,.22*s,8);
  }else{
    cord(hide,[[0,2.888,.138,.072],[.019,3.085,.194,.048],[-.034,3.157,.354,.027],
      [-.049,3.131,.521,.024],[-.022,3.046,.604,.013]]);
    flesh(ember,-.022,3.028,.604,.044,.073,.045,0,0,0,11);
  }
  const mouthY=maw?2.616:brood?2.499:2.471;
  for(let i=-5;i<=5;i++){
    const u=i/5,x=u*face*.222,y=mouthY-.058*u*u,z=.503-.064*u*u;
    flesh(raw,x,y+.018,z-.046,.058,.039,.055,0,0,0,7);
    const l=(maw?.135:.032)+random()*.068+(Math.abs(i)===4?.066:0);
    thorn(i%3?tooth:ivory,[x,y,z],[x*(.72+random()*.32),y-l,z+.029],maw?.032:.025,.024,6)
  }
  pivot('jaw',head,0,2.412,.169);
  const jawY=maw?2.172:brood?2.232:2.291;
  flesh(breaker?ivory:hide,0,jawY,.359,.246*face,.103,.166,-.134,0,0,13);
  flesh(red,0,jawY+.041,.396,.221*face,.087,.133,0,0,0,12);
  for(const s of [-1,1]){
    cord(breaker?bone:pink,[[s*.222*face,2.466,.244,.101],[s*.247*face,jawY+.081,.285,.077],[s*.192*face,jawY,.429,.07],[s*.045,jawY,.452,.066]]);
    if(!brood)thorn(breaker?bone:tooth,[s*.193*face,jawY+.02,.492],[s*(maw?.283:.242)*face,jawY+(maw?.269:.194)+.037*s,.567],.041,.024);
    else cord(shell,[[s*.147,jawY+.028,.417,.056],[s*.184,jawY-.008,.527,.044],
      [s*.137,jawY-.109,.619,.03],[s*.047,jawY-.132,.639,.007]]);
  }
  for(let i=-4;i<=4;i++){
    const u=i/4,x=u*face*.164,y=jawY+.087+.025*u*u,z=.507-.032*u*u;
    thorn(i%2?bone:tooth,[x,y,z],[x*(.76+random()*.34),y+random()*.071+(maw?.137:.025),z+.017],.022,.013,5)
  }
  for(const s of [-1,1]){
    const x=s*.265,k=breaker?1.19:brood?.76:.85;
    const thigh=pivot('thigh'+s,hip,x,1.242);
    flesh(skin,x,1,0,.235*k,.393,.238*k,-.11,0,-s*.117,15);
    flesh(hide,x+s*.137*k,1.017,-.038,.149*k,.304,.206,.149,0,-s*.243,10);
    flesh(pink,x,.953,.154*k,.147*k,.292,.101,.17,0,s*.14,12);
    cord(tendon,[[x+s*.142*k,1.174,.146*k,.045],[x+s*.147*k,.991,.179*k,.038],[x+s*.078*k,.808,.204*k,.021],[x,.692,.181*k,.012]]);
    const shin=pivot('shin'+s,thigh,x,.702);
    flesh(skin,x,.664,0,.184*k,.177,.169*k);
    flesh(breaker?bone:ivory,x,.7,.127*k,.148*k,.16,.087,.069,s*.22,0,9,.112);
    flesh(hide,x,.435,-.012,.151*k,.339,.151*k,.054,0,0,13);
    flesh(skin,x+s*.052*k,.486,-.092*k,.145*k,.231,.13*k,-.26);
    cord(ivory,[[x,.707,.149*k,.092*k],[x,.594,.141*k,.081*k],[x,.408,.124*k,.057*k],[x-s*.028,.157,.09*k,.031*k]]);
    for(let i=0;i<3;i++){
      const y=.376+.119*i;
      thorn(breaker?bone:shell,[x+s*.114*k,y,-.044],[x+s*(.21+.044*i)*k,y+.146,-.112],.063);
    }
    const boot=pivot('boot'+s,shin,x,.162);
    flesh(hide,x,.146,.069,.184*k,.143,.27,.147,0,0,11);
    for(let i=0;i<4;i++){
      const u=x+s*(i-1.5)*.097*k,w=.307-i*.022;
      flesh(skin,u,.089,w,.071*k,.081,.137,.06,.063*s,0,8);
      thorn(bone,[u,.099,w+.08],[u+.029*s,.028,w+.211],.053*k,.026)
    }
    // The breaker leads with one massively overgrown arm. The maw's
    // hanging palms nearly brush the ground before it spreads its fingers.
    const ax=s*(breaker?.722:brood?.523:.592),mass=breaker?(s<0?1.39:1.05):brood?.68:.78;
    const elbow=maw?1.345:1.522,wrist=maw?.627:breaker?.858:1.018;
    const upper=pivot('upper'+s,chest,ax,2.065);
    flesh(skin,ax,2.017,-.021,.278*mass,.334*mass,.326*mass,.11,0,-.212*s,14);
    flesh(hide,ax,1.681,0,.194*mass,.383,.191*mass,0,0,0,13);
    flesh(pink,ax,(2+elbow)*.5,.099*mass,.173*mass,(2.15-elbow)*.5,.145*mass,.08,0,s*.09,13);
    cord(tendon,[[ax+s*.118,2,.176*mass,.066],[ax+s*.139,1.786,.149*mass,.044],
      [ax+s*.075,elbow+.06,.139*mass,.035],[ax,elbow,.136*mass,.019]]);
    if(breaker){
      flesh(ivory,ax,2.128,-.058,.313*mass,.287*mass,.341*mass,.17,0,.18*s,13,.1);
      for(let i=0;i<6;i++){
        const u=i*.75+.09,y=2.061+.13*sin(u),z=.258*mass*cos(u);
        const w=ax+s*mass*(.208+.057*sin(u)),len=(.214+.172*random())*mass;
        flesh(i%2?bone:ivory,w,y,z,.119*mass,.21*mass,.178*mass,.06,s*u,-s*.39,9,.13);
        thorn(bone,[w,y,z],[w+s*len*(.56+.29*sin(u)),y+len*1.11,z*(1.51+random()*.32)],.122*mass,.008)
      }
      for(let i=0;i<3;i++){
        thorn(ivory,[ax-s*.083,2.18,-.056-.112*i],[ax+s*(.049+.096*i),2.829-.091*i,-.13-.237*i],.125*mass,-.07)
      }
    }else{
      for(let i=0;i<3;i++){
        const y=1.876+i*.118;
        thorn(shell,[ax+s*.123,y,.01],[ax+s*(.283+i*.11),y+.229,.012-.118*i],.106)
      }
    }
    const fore=pivot('fore'+s,upper,ax,elbow);
    flesh(hide,ax,elbow,0,.183*mass,.19*mass,.189*mass);
    cord(skin,[[ax,elbow,0,.183*mass],[ax,elbow-.104,.018,.233*mass],
      [ax,elbow-.217,.023,.221*mass],[ax,wrist+.122,0,.144*mass],[ax,wrist-.054,0,.12*mass]],13);
    for(let i=0;i<4;i++){
      const u=(i-1.5)*.491,dx=s*sin(u)*mass,dz=mass*cos(u);
      cord(i===1?pink:tendon,[[ax+dx*.16,elbow,dz*.15,.031*mass],[ax+dx*.23,elbow-.177,dz*.246,.038*mass],
        [ax+dx*.142,wrist+.136,dz*.141,.027*mass],[ax+dx*.09,wrist,dz*.119,.015*mass]],6)
    }
    if(breaker){
      for(let i=0;i<4;i++){
        const y=wrist+.128+.121*i;
        flesh(i%2?ivory:bone,ax+s*.11*mass,y,-.015,.203*mass,.148,.279*mass,.06,.12,-s*.298,10,.117);
        thorn(ivory,[ax+s*.232*mass,y,-.061],[ax+s*(.341+.07*i)*mass,y+.101+.039*i,-.166],.095*mass)
      }
    }else{
      thorn(shell,[ax,elbow,-.09],[ax+s*.182,elbow+.25,-.372],.104,-.02);
      if(brood)cyst(ax+s*.091,elbow-.097,.081,.102,s)
    }
    const palm=pivot('palm'+s,fore,ax,wrist);
    const m=breaker?mass:1,h=breaker?.215:.19;
    flesh(hide,ax,wrist-.103,0,.171*m,h,.201*m,.06,0,0,13);
    flesh(breaker?ivory:skin,ax+s*.104*m,wrist-.147,-.019,.097*m,.156,.187*m,.12,.096,.079,10,.086);
    for(let i=0;i<4;i++){
      const z=m*(.16-.105*i),y=wrist-.167,l=breaker?.203:maw?.379:.292,f=.85+.143*sin(i);
      const u=ax+s*m*.119,knuckle=breaker?bone:skin;
      flesh(knuckle,u,y,z,.089*m,.112,.075*m,0,0,-s*.18,8);
      cord(skin,[[u,y,z,.078*m],[u+s*.049,y-l*.42,z*1.2,.066*m],[u-s*.014,y-l*f*.84,z*1.33,.051*m],
        [u-s*.099,y-l*f,z*1.4,.033*m]],7);
      thorn(tooth,[u-s*.052,y-l*f*.914,z*1.36],[u-s*(breaker?.202:.257),y-l*f+.072,z*1.5],.046*m,.02)
    }
    cord(skin,[[ax,wrist-.029,.095*m,.094*m],[ax-s*.109*m,wrist-.172,.231*m,.072*m],
      [ax-s*.179*m,wrist-.26,.224*m,.043*m],[ax-s*.201*m,wrist-.311,.179*m,.004]],8)
  }
  const geo=new T.BufferGeometry();
  function attr(key,array,n,Type=T.Float32BufferAttribute){geo.setAttribute(key,new Type(array,n))}
  attr('position',pos,3);attr('color',rgb,3);attr('tissue',props,3);
  attr('skinIndex',bones,4,T.Uint16BufferAttribute);attr('skinWeight',weights,4);
  geo.setIndex(idx);geo.computeVertexNormals();
  geo.boundingSphere=new T.Sphere(v(0,1.56,0),3.3);
  return {geo,rig,pigment}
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
