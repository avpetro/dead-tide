// Baked tunnel lighting with a soft, camera-relative light on the scanned surfaces.
// This uses only the two existing batches. Tangents follow the world-space UVs
// on both sides of each corridor, including flipped faces of the ceiling.
import * as T from 'three';
const library=new Map();
function tiled(file){
  if(!library.has(file)){
    const t=new T.TextureLoader().load(window.art[file]);
    t.wrapT=t.wrapS=T.RepeatWrapping;t.anisotropy=4;
    if(!file.endsWith('N'))t.colorSpace=T.SRGBColorSpace;
    library.set(file,t);
  }
  return library.get(file);
}
export function tunnelMaterial(map,wall){
  const town=map==='town',dock=map==='pier',storm=map==='ashfield',hotel=map==='vesper';
  const stock=wall?(town||hotel?'stone':dock||storm?'concrete':'iron'):(dock?'iron':'concrete');
  const metal=stock==='iron';
  return new T.ShaderMaterial({
    vertexColors:true, toneMapped:false,
    uniforms:{
      surfaceTex:{value:tiled(stock)},bumpTex:{value:tiled(stock+'N')},
      warm:{value:new T.Color(town?0xffc383:dock?0x92e4ed:hotel?0xefa37c:storm?0x91c5ab:0xa5c4fe)},
      torchPower:{value:1},iron:{value:metal?1:0},repeatRate:{value:metal?1.55:town&&wall?1.4:1}
    },
    vertexShader:`
      varying vec3 tint,pos,N;
      varying vec2 st;
      uniform float repeatRate;
      void main(){
        st=uv*repeatRate;
        pos=(modelMatrix*vec4(position,1.)).xyz;
        N=normal;
        tint=color;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      varying vec3 tint,pos,N;
      varying vec2 st;
      uniform sampler2D surfaceTex,bumpTex;
      uniform vec3 warm;
      uniform float iron,torchPower;
      void main(){
        vec3 tex=texture2D(surfaceTex,st).rgb;
        vec3 ns=texture2D(bumpTex,st).xyz*2.-1.;
        vec3 T=abs(N.x)>.5?vec3(0.,0.,1.):vec3(1.,0.,0.);
        vec3 B=abs(N.y)>.5?vec3(0.,0.,1.):vec3(0.,1.,0.);
        vec3 n=normalize(N*max(ns.z,.42)+.85*(T*ns.x+B*ns.y));
        vec3 delta=cameraPosition-pos;
        float d=length(delta);
        vec3 V=delta/max(.001,d);
        float face=clamp((mat3(viewMatrix)*V).z,0.,1.);
        float beam=torchPower*smoothstep(.80,.992,face)/(1.+d*d*.031);
        float rim=max(0.,dot(V,n));
        float under=1.-smoothstep(-.32,.15,pos.y);
        float ambient=.58+.32*max(0.,dot(n,normalize(vec3(.4,.8,.3))));
        float ao=mix(1.,.36+.64*smoothstep(0.,.95,min(pos.y+4.,-pos.y)),1.-abs(N.y));
        float lamps=.48+.52*pow(.5+.5*cos(pos.x*.85)*cos(pos.z*.83),2.);
        vec3 albedo=tex*(.48+.8*sqrt(tint));
        vec3 rgb=albedo*(ambient*ao*(.29+.53*warm)*lamps+beam*(.51+1.31*rim));
        rgb+=warm*(.015+.16*iron)*pow(rim,24.)*beam;
        rgb+=vec3(.16,.20,.23)*iron*pow(1.-rim,4.)*.32;
        rgb=mix(tex*tint,rgb,under);
        rgb=mix(rgb,vec3(.034,.052,.059),smoothstep(11.,44.,d)*under*.83);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`
  });
}
