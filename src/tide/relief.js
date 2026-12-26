// A single repeating, linear tile supplies close-range relief. RG is the
// slope of the same aggregate that darkens B and roughens A. All four
// channels average toward neutral at distance, including across tile edges.
import * as T from 'three';
import {seed,clamp} from 'tide/scenery.js';

let tile;
export function aggregate(){
  if(tile)return tile;
  const n=256,random=seed(683553),data=new Uint8ClampedArray(n*n*4);
  const at=(x,y)=>(x&255)+((y&255)<<8);
  const height=new Float32Array(n*n);
  for(let i=0;i<n*n;i++)height[i]=(random()-.5)*.44;
  // Inclusions span a few millimetres, with occasional larger pores.
  for(let i=0;i<5100;i++){
    const x=random()*n,y=random()*n,r=1.27+random()**3*4.55;
    const sign=random()<.5?-1:1,gain=sign*(.19+.36*random());
    for(let j=Math.floor(y-r);j<=y+r;j++)for(let k=Math.floor(x-r);k<=x+r;k++){
      const t=clamp(1-((k-x)**2+(j-y)**2)/(r*r));
      height[at(k,j)]+=gain*t*t;
    }
  }
  for(let i=0;i<n*n;i++){
    const x=i&255,y=i>>8,h=height[i];
    data[4*i]=127.5+199*(height[at(x-1,y)]-height[at(x+1,y)]);
    data[4*i+1]=127.5+199*(height[at(x,y-1)]-height[at(x,y+1)]);
    data[4*i+2]=127.5+197*h;
    data[4*i+3]=127.5-164*h+61*(random()-.5);
  }
  tile=new T.DataTexture(new Uint8Array(data.buffer),n,n);
  tile.wrapS=tile.wrapT=T.RepeatWrapping;
  tile.minFilter=T.LinearMipmapLinearFilter;
  tile.magFilter=T.LinearFilter;
  tile.generateMipmaps=true;tile.anisotropy=4;tile.needsUpdate=true;
  return tile;
}

// Repeats per metre, normal strength, pigment. Stretch long-grain timber
// and brushed metal along one axis. Preserve printed detail and water.
const grain={
  road:[.76,.76,.83,.92],quay:[.86,.86,.66,.73],cement:[1,1,.56,.61],
  brick:[1.21,1.21,.55,.62],cobble:[.78,.78,.61,.78],lithic:[1.18,1.18,.42,.48],
  turf:[.59,.59,.81,.69],mulch:[.54,.54,.64,.69],slate:[.73,1,.47,.46],
  board:[.31,1.78,.56,.45],wood:[.49,2.15,.37,.31],clapboard:[.33,1.8,.42,.44],
  wainscot:[1.8,.51,.35,.31],bark:[1.7,.39,.64,.63],
  iron:[.44,2.2,.44,.39],brass:[.35,2.86,.24,.21],trim:[.67,2.25,.29,.29],
  leather:[1.7,1.7,.43,.4],carpet:[1.32,2.23,.71,.75],wall:[1.73,1.73,.42,.43],
  marble:[1.66,1.66,.17,.23],lacquer:[1.9,1.9,.12,.16]
};
const exempt=new Set(['water','pond','trace','print','painting']);
export function surfaceProfile(name){
  return new T.Vector4(...(exempt.has(name)?[1,1,0,0]:grain[name]||[1.21,1.21,.4,.39]));
}

// Dominant-axis projection in metres avoids texture stretching on trims,
// prop instances and newly exposed edges. Use the geometric normal to
// select the face, never the bump-mapped normal or the camera heading.
export const relief=`
float poreAO=1.;
if(sceneDetail>.5&&finishGrain.z>0.){
  vec3 axes=abs(nonPerturbedNormal*mat3(viewMatrix));
  bool horizontal=axes.y>=max(axes.x,axes.z);
  vec3 u=(!horizontal&&axes.x>axes.z)?vec3(0.,0.,1.):vec3(1.,0.,0.);
  vec3 v=horizontal?vec3(0.,0.,1.):vec3(0.,1.,0.);
  vec2 st=vec2(dot(posSite,u),dot(posSite,v))*finishGrain.xy;
  vec4 pore=texture2D(aggregateMap,st)-.5;
  float nearby=1.-smoothstep(4.,sceneDetail>1.5?27.:14.,length(vViewPosition));
  // Break up repeated patches at a second scale. Shadows in the pits
  // follow the same height field as the pigment and the micro-normals.
  if(sceneDetail>1.5){
    vec4 chips=texture2D(aggregateMap,st*.267+vec2(.23,.46))-.5;
    pore+=chips*vec4(.38,.38,.52,.62);
  }
  vec3 slope=mat3(viewMatrix)*(u*pore.x+v*pore.y);
  normal=normalize(normal+slope*(nearby*finishGrain.z));
  float depth=nearby*finishGrain.w;
  poreAO=1.-depth*.36*smoothstep(.05,.5,-pore.b);
  diffuseColor.rgb*=1.+pore.b*depth;
  roughnessFactor=clamp(roughnessFactor+nearby*(pore.a*.27+(.5-grit.r)*.24),.17,1.);
  // Oxide fills the recesses of exposed metal. The exposed ridges retain
  // their stronger, narrower specular lobe.
  if(metalnessFactor>.08){
    float rust=smoothstep(.08,.45,.5-grit.r+.23*pore.a+.13*skirt)*weatherStrength;
    rust*=smoothstep(.08,.32,metalnessFactor);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.064,.027),.49*rust);
    metalnessFactor*=1.-.86*rust;
    roughnessFactor=mix(roughnessFactor,.92,rust);
  }
}
`;
