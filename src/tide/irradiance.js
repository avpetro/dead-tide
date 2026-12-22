// Static diffuse transport on two metre-scale slices. Each floor gets its
// own occupancy, sky visibility and sunlit floor emitters. The field lives
// in world coordinates so an off-screen opening can still light a room.
const N=192,L=108,S=L/N,M=N*N;
const limit=x=>Math.min(1,Math.max(0,x));
const pigment={
  aquarium:[.53,.7,.9],mesa:[.98,.63,.38],abbey:[.78,.69,.59],
  evergreen:[.76,.84,1],eden:[.63,.84,.53],
  ashfield:[.82,.78,.62],vesper:[.88,.52,.24],
  town:[.97,.65,.43],pier:[.48,.73,.89],blackwater:[.88,.7,.44]
};
export function bakeLight(a,sun,palette=pigment[a.id]){
  const bytes=new Uint8Array(8*M);
  const occupied=new Float32Array(M*2),roof=new Uint8Array(2*M);
  function raster(b,fn,pass){
    const ix=x=>Math.max(0,Math.floor(x/S+N/2)),end=x=>Math.min(N,Math.ceil(x/S+N/2));
    const left=ix(b.x0),right=end(b.x1),north=ix(b.z0),south=end(b.z1);
    for(let z=north;z<south;z++)for(let x=left;x<right;x++)fn(z*N+x+pass*M);
  }
  for(const b of a.fixed){
    const y=b.bottom||0;
    if(y<0||y>6.7)continue;
    const pass=y>=3.8?1:0;
    if(y>pass*3.8+1.25)continue;
    raster(b,i=>{occupied[i]=Math.max(occupied[i],b.h+y-pass*3.8)},pass);
  }
  for(const h of a.houses)for(let i=0;i<2;i++)raster(h,j=>{roof[j]=1},i);
  if(a.id==='town')raster({x0:-6.5,x1:6.5,z0:-26,z1:-16.8},j=>{roof[j]=1},0);
  raster(a.hall,j=>{roof[j]=2},0);
  const deltaX=sun.x/sun.y,deltaZ=sun.z/sun.y;
  const step=.57/Math.max(1,Math.abs(deltaX),Math.abs(deltaZ));
  const sky=new Float32Array(M),lit=new Float32Array(M);
  const dirs=[-1,1,-N,N];
  for(let pass=0;pass<2;pass++){
    const base=M*pass;
    // Precompute illumination of the floor. Wall cells don't emit or
    // transport across a closed partition. Roofless upper cells represent open air.
    for(let i=0;i<M;i++){
      const j=i+base,inside=roof[j];
      const x=i%N,z=i/N|0;
      let direct=occupied[j]>.5?0:1;
      if(direct){
        for(let y=.23;y<8;y+=step){
          const u=Math.round(x+y*deltaX/S),v=Math.round(z+y*deltaZ/S);
          if(u<0||v<0||u>=N||v>=N)break;
          const k=u+N*v,layer=pass||y>3.8?M:0;
          if(occupied[k+layer]>y-(layer-M*pass?3.8:0)||
             (!pass&&y>3.62&&roof[k]===1)||
             (roof[k]===2&&y>5.6&&((u+v*3)%11>2))){direct=0;break}
        }
      }
      let open=0;
      for(const d of dirs)if(occupied[j+d]<.85)open++;
      sky[i]=(inside===1?.175:inside===2?.36:a.id==='blackwater'?.71:.93)*(.51+.1225*open);
      lit[i]=direct*(inside===2?1.25:1);
    }
    // Diffuse the floor return and indirect skylight over successive
    // neighbours. Unlit faces sample off the wall, along the face normal.
    let bounce=lit.slice(),air=sky.slice(),tmp=new Float32Array(M),tempAir=new Float32Array(M);
    for(let k=0;k<10;k++){
      for(let i=N+1;i<M-N-1;i++){
        if(occupied[base+i]>.85){tmp[i]=0;tempAir[i]=sky[i]*.43;continue}
        tmp[i]=.081*lit[i]+.222*(bounce[i-1]+bounce[i+1]+bounce[i-N]+bounce[i+N]);
        tempAir[i]=.113*sky[i]+.222*(air[i-1]+air[i+1]+air[i-N]+air[i+N]);
      }
      [bounce,tmp]=[tmp,bounce];[air,tempAir]=[tempAir,air];
    }
    for(let i=0;i<M;i++){
      const j=base+i,k=j*4;
      // Reflected skylight in the transit depot picks up the painted floor.
      const c=roof[j]===2&&a.id==='town'?[.71,.74,.66]:palette;
      for(let a=0;a<3;a++)bytes[k+a]=Math.round(255*limit(bounce[i]*c[a]));
      bytes[k+3]=Math.round(255*limit(air[i]*.74+sky[i]*.26));
    }
  }
  return {bytes,width:N,height:2*N};
}

const declaration=`
  uniform sampler2D bounceMap, weatherMap;
  varying vec3 dtPoint;
`;
const bounce=`
  #include <lights_fragment_end>
  vec3 dtN=normalize((vec4(normal,0.)*viewMatrix).xyz);
  vec2 coord=clamp((dtPoint.xz+dtN.xz*.55)/108.+.5,.006,.994);
  coord.y*=.5;
  vec4 irradianceField=mix(texture2D(bounceMap,coord),texture2D(bounceMap,coord+vec2(0.,.5)),
    smoothstep(3.56,4.12,dtPoint.y));
  float ambient=mix(.28,1.06,irradianceField.a);
  float height=dtPoint.y-3.8*step(3.79,dtPoint.y);
  float base=1.-smoothstep(.02,1.05,abs(height));
  float side=1.-abs(dtN.y);
  // Project dirt and storm runoff in metres, independent of the source mesh UVs.
  vec2 wallUV=vec2(dtPoint.x*.178+dtPoint.z*.182,dtPoint.y*.155);
  vec3 grimeTex=texture2D(weatherMap,mix(dtPoint.xz*.16,wallUV,side)).rgb;
  float age=clamp(.74+.39*grimeTex.g-.22*base*side,.46,1.14);
  reflectedLight.directDiffuse*=age;
  reflectedLight.indirectDiffuse*=age*ambient;
  reflectedLight.indirectSpecular*=ambient;
  vec3 dtV=normalize(vViewPosition);
  float torch=smoothstep(.846,.996,dtV.z)*max(.0,dot(normal,dtV))/
             (1.+dot(vViewPosition,vViewPosition)*.046);
  reflectedLight.indirectDiffuse+=age*diffuseColor.rgb*(
     irradianceField.rgb*(.078+.23*side+.125*max(0.,-dtN.y))
     +vec3(.57,.66,.71)*torch*(1.-smoothstep(.20,.65,irradianceField.a)));
`;

export function lightDistrict(T,scene,arena){
  const sun=scene.children.find(o=>o.isDirectionalLight);
  const hemi=scene.children.find(o=>o.isHemisphereLight);
  if(!sun||!hemi)return;
  sun.intensity*=arena.id==='pier'?1.12:1.24;
  hemi.intensity*=arena.id==='town'?.81:.87;
  const {bytes,width,height}=bakeLight(arena,sun.position);
  const light=new T.DataTexture(bytes,width,height);
  light.minFilter=light.magFilter=T.LinearFilter;light.needsUpdate=true;
  const file='Roughness',weather=new T.TextureLoader().load(window.art[file]);
  weather.wrapS=weather.wrapT=T.RepeatWrapping;
  const seen=new Set();
  scene.traverse(o=>{
    const m=o.material;
    if(!m||seen.has(m)||!(m.isMeshStandardMaterial||m.isMeshLambertMaterial)||m.transparent)return;
    seen.add(m);
    const before=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'-bounce-1';
    m.onBeforeCompile=function(s,r){
      before.call(this,s,r);
      s.uniforms.bounceMap={value:light};s.uniforms.weatherMap={value:weather};
      s.vertexShader='varying vec3 dtPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 point4=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          point4=instanceMatrix*point4;
        #endif
        dtPoint=(modelMatrix*point4).xyz;`);
      s.fragmentShader=declaration+s.fragmentShader.replace('#include <lights_fragment_end>',bounce);
    };
  });
}
