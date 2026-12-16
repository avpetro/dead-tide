import * as T from 'three';
import {fieldMap} from 'tide/field-materials.js';

// A resampled North Cascades survey surrounds the playable basin. The
// 1k slope map preserves gullies much smaller than the rendered triangles.
// Lower presets keep the full relief texture and reuse every second
// survey sample in each axis. No extra vertex buffers or shader changes.
export function ridgeLod(full){
  const low=new T.BufferGeometry(),side=full.parameters.widthSegments+1;
  const ids=[];
  for(let z=0;z<side-1;z+=2)for(let x=0;x<side-1;x+=2){
    const i=z*side+x,j=i+side*2;
    ids.push(i,j,i+2,j,j+2,i+2);
  }
  low.setAttribute('position',full.attributes.position);
  low.setAttribute('uv',full.attributes.uv);
  return low.setIndex(ids);
}

export function mountains(){
  const side=193;
  const data=atob(window.fieldArt['cascades.bin'].split(',')[1]);
  const height=new DataView(Uint8Array.from(data,s=>s.charCodeAt(0)).buffer);
  const geo=new T.PlaneGeometry(3660,3660,side-1,side-1);
  geo.rotateX(-Math.PI/2);geo.translate(320,0,320);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setY(i,height.getInt16(i*2,true)/48);
  const slope=fieldMap('cascades');
  slope.colorSpace=T.NoColorSpace;slope.wrapS=slope.wrapT=T.ClampToEdgeWrapping;
  const uniforms={slope:{value:slope},stone:{value:fieldMap('gray_rocks')},forest:{value:fieldMap('pine_bark')},
    bearing:{value:new T.Vector3()},air:{value:new T.Color()},key:{value:new T.Color()},sunlight:{value:1},overcast:{value:0}};
  const ridge=new T.Mesh(geo,new T.ShaderMaterial({
    side:T.DoubleSide,uniforms,
    vertexShader:`
      varying vec3 summit;
      varying vec2 survey;
      void main(){
        summit=position;survey=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D slope,stone,forest;
      uniform vec3 bearing,air,key;
      uniform float sunlight,overcast;
      varying vec3 summit;
      varying vec2 survey;
      void main(){
        vec3 data=texture2D(slope,survey).rgb;
        vec2 g=data.rg*2.-1.;
        vec3 n=normalize(vec3(g.x,sqrt(max(.003,1.-dot(g,g))),g.y));
        vec2 st=summit.xz*.0093;
        vec3 crag=texture2D(stone,st+summit.y*.001).rgb;
        float timber=texture2D(forest,summit.xz*.032+st.yx*.31).g;
        float cut=summit.y+(crag.g-.25)*84.+timber*120.;
        float high=max(smoothstep(238.,334.,cut),1.-smoothstep(.38,.76,n.y));
        float snow=smoothstep(333.,402.,cut+104.*(n.y-.74)-n.x*21.);
        vec3 rock=vec3(.071,.072,.076)+crag*.44;
        vec3 pine=vec3(.035,.086,.069)*(.59+5.4*timber);
        vec3 face=mix(mix(pine,rock,high),vec3(.81,.87,.95),snow);
        float sun=max(0.,dot(n,bearing));
        vec3 ambient=vec3(.32,.44,.59)*(.43+.57*n.y);
        vec3 direct=key*sun*1.48*(1.-.84*overcast);
        vec3 albedo=face*(ambient+direct)*data.b;
        float dist=length(summit-cameraPosition);
        float density=.000265+.00045*overcast;
        float mist=1.-exp(-dist*density);
        mist=mix(.99,mist,smoothstep(0.,140.,summit.y));
        vec3 blue=mix(air,air*vec3(.69,.87,1.12),smoothstep(25.,236.,summit.y));
        gl_FragColor=vec4(mix(albedo*sunlight,blue*.83,mist),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  ridge.name='County ridgeline';
  ridge.userData.light=(sun,haze,warm,day,storm)=>{
    uniforms.bearing.value.copy(sun);uniforms.air.value.copy(haze);uniforms.key.value.copy(warm);
    uniforms.sunlight.value=.062+day*.97;uniforms.overcast.value=storm;
  };
  return ridge;
}

// Eight radial slices baked from the native glTF twigs. Bend the panels
// slightly so that the crown has volume from above and between the trunks.
let crown;
export function firCrown(){
  if(crown)return crown;
  const p=[],n=[],uv=[],idx=[],color=[];
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,base=p.length/3;
    for(let j=0;j<=9;j++)for(const r of [0,1,2.5,4]){
      const t=j/9,f=a+.11*Math.sin(j*1.3+i),x=Math.cos(f),z=Math.sin(f);
      const h=1.1+18*t,d=Math.max(h-7,0);
      p.push(r*x+.009*h+.003*d**1.65,h-r*.12,r*z-.0043*d*d);
      n.push(x*.72,.68,z*.72);
      uv.push(((i%4)+.5+(i<4?1:-1)*r/8)/4,t);
      const b=.59+.25*t+.1*r;color.push(.92*b,.93*b,1.13*b);
      const k=p.length/3-1;
      if(j&&k>base&&r)idx.push(k-5,k-1,k,k-5,k,k-4);
    }
  }
  crown=new T.BufferGeometry();
  for(const [key,data,size] of [['position',p,3],['normal',n,3],['uv',uv,2],['color',color,3]])
    crown.setAttribute(key,new T.Float32BufferAttribute(data,size));
  crown.setIndex(idx);crown.computeBoundingBox();crown.computeBoundingSphere();
  return crown;
}

let stem,needles;
export function firStem(){
  if(stem)return stem;
  const data=atob(window.fieldArt['stem.bin'].split(',')[1]);
  const raw=Uint8Array.from(data,s=>s.charCodeAt(0)).buffer,count=new DataView(raw).getUint16(0,true);
  const verts=new Int16Array(raw,2,count*6),p=[],n=[];
  for(let i=0;i<verts.length;i+=6){
    p.push(verts[i]/1024,verts[i+1]/1024,verts[i+2]/1024);
    n.push(verts[i+3]/32767,verts[i+4]/32767,verts[i+5]/32767);
  }
  stem=new T.BufferGeometry();
  stem.setAttribute('position',new T.Float32BufferAttribute(p,3));
  stem.setAttribute('normal',new T.Float32BufferAttribute(n,3));
  stem.setAttribute('color',new T.Float32BufferAttribute(p.map(()=>.19),3));
  stem.setIndex(new T.BufferAttribute(new Uint16Array(raw,2+count*12),1));
  stem.computeBoundingBox();stem.computeBoundingSphere();
  return stem;
}

export function firMaterial(){
  if(needles)return needles;
  const map=fieldMap('silver-fir');
  map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
  needles=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,shadowSide:T.DoubleSide,alphaTest:.26});
  // Leaves lit from behind transmit a little of the incoming skylight.
  needles.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.rgb*=vec3(.91,1.02,1.06);
      totalEmissiveRadiance+=diffuseColor.rgb*.12;
    `);
  };
  return needles;
}
