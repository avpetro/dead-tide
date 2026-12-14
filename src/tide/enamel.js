// One channel-packed stencil per finish. Red selects the second enamel,
// green is the luminous inlay and blue exposes the scuffed alloy beneath.
// The same stencils are used on the menu display, held prop and gloves.
import * as T from 'three';
import {finishBy} from 'tide/finishes.js';

const size=512,black='#000',alloy='#0000ff',gold='#ff0000',glow='#00ff00';
const {sin,cos,PI}=Math;
const stencilCache=new Map();
export function stencil(pattern){
  if(stencilCache.has(pattern))return stencilCache.get(pattern);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=black;ctx.fillRect(0,0,size,size);
  let seed=4319;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pigment=(r=0,g=0,b=0)=>'rgb('+Math.floor(r)+','+Math.floor(g)+','+Math.floor(b)+')';
  function path(coords,color,width){
    ctx.beginPath();ctx.moveTo(...coords[0]);
    for(let i=1;i<coords.length;i++)ctx.lineTo(...coords[i]);
    if(width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
    else{ctx.fillStyle=color;ctx.closePath();ctx.fill()}
  }
  function ring(x,y,r,color,width=0){
    ctx.beginPath();ctx.arc(x,y,r,0,PI*2);
    if(width){ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()}
    else{ctx.fillStyle=color;ctx.fill()}
  }
  function box(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  if(pattern==='tide'){
    // Closed waveforms join at the tile edges. Every fifth depth contour
    // is stronger, like the index lines on an ocean chart.
    for(let i=-5;i<=25;i++){
      const cut=[];
      const offset=i*size/20;
      for(let x=0;x<=size;x+=3.2){
        const t=x*2*PI/size;
        cut.push([x,offset+40*sin(t+.49*sin(i*PI*.2))+18*cos(2*t-i*PI*.1)+8*cos(t*5)])
      }
      path(cut,pigment(i%5?145:245),i%5?3.4:11);
      if(i%5===0)path(cut,glow,3.5)
    }
    const x=304,y=372;
    ring(x,y,87,'rgba(0,0,0,.88)');
    for(const r of [83,70,43,17])ring(x,y,r,gold,3);
    ring(x,y,8,glow);
    for(let i=0;i<32;i++){
      const a=i*PI/16;
      path([[x+cos(a)*71,y+sin(a)*71],[x+cos(a)*(i%4?78:98),y+sin(a)*(i%4?78:98)]],i%4?gold:glow,i%4?2:4)
    }
    path([[x,y],[x+50,y-48]],glow,4);
  }else if(pattern==='ember'||pattern==='frost'){
    const ice=pattern==='frost',cells=ice?6:5,s=size/cells;
    // Periodic triangulation with displaced vertices gives the rock and
    // crystal facets a shared seam-free substrate.
    const grid=Array.from({length:cells*cells},()=>[(random()-.5)*s*.8,(random()-.5)*s*.8]);
    function point(x,y){
      const [dx,dy]=grid[(x+cells)%cells+cells*((y+cells)%cells)];
      return [s*x+dx,s*y+dy]
    }
    for(let i=-1;i<=cells;i++)for(let j=-1;j<=cells;j++){
      const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);
      const v=grid[(i+cells)%cells+cells*((j+cells)%cells)];
      for(const [k,triangle] of (v[0]<0?[[a,b,c],[a,c,d]]:[[a,b,d],[b,c,d]]).entries()){
        const f=.5+v[k]/s;
        path(triangle,pigment(ice?f*f*320:16+f*f*117),0);
        path(triangle,pigment(ice?231:35,ice&&f>.46?155:0),ice?2.8:1.7);
      }
    }
    if(ice){
      for(let i=-3;i<7;i++){
        const x=128*i;
        path([[x-106,0],[x-134,259],[x+19,512],[x-64,276]],'rgba(0,230,0,.4)');
        path([[x,0],[x+22,97],[x+184,341],[x+32,99]],'rgba(0,0,255,.38)');
      }
      for(let i=0;i<31;i++)ring(12+random()*487,12+random()*487,1+random()*2,glow)
    }else{
      // Branching crack, copper penumbra, hot core.
      for(let i=-2;i<4;i++){
        let x=i*256+37;
        const fissure=[[x,0]];
        for(let j=1;j<16;j++){
          const y=j*32;
          x=i*256+37+y*.5+28*sin(j*3.87)+37*cos(j*1.71);
          fissure.push([x,y]);
          if(j%3===1)path([[x,y],[x+43,y-17],[x+65,y-11],[x+83,y-30]],'#9f8400',2.61)
        }
        fissure.push([i*256+293,size]);
        ctx.shadowBlur=17;ctx.shadowColor=gold;
        path(fissure,pigment(250,75),13);ctx.shadowBlur=0;
        path(fissure,glow,5.72);
      }
      for(let i=0;i<75;i++)ring(random()*size,random()*size,random()*2.83,random()<.4?glow:gold)
    }
  }else if(pattern==='royal'){
    for(let j=-1;j<=4;j++)for(let i=-1;i<=4;i++){
      const x=i*128+(j%2?64:0),y=j*128;
      // A layered Art Deco fan with mirrored leaves and inlaid lozenges.
      path([[x-64,y],[x,y-53],[x+64,y],[x,y+68]],black);
      for(const s of [-1,1]){
        for(let k=0;k<4;k++){
          const u=64-k*13;
          path([[x,y+63],[x+s*u,y+7-k*7],[x,y-49]],k===0?'#aa4000':gold,k===0?5:3.3)
        }
        path([[x+s*64,y],[x+s*64,y+34],[x+s*27,y+74]],gold,3)
      }
      path([[x,y-34],[x-9,y],[x,y+38],[x+9,y]],j%2?gold:'#e59200');
      ring(x,y,4,glow)
    }
  }else if(pattern==='ion'){
    for(let j=-1;j<3;j++){
      const row=256*j;
      for(let i=0;i<8;i++){
        const y=row+24+i*28,s=54-4*i,x=52+i*16;
        const wire=[[0,y],[x,y],[x+s,y-s],[302-i*4,y-s],[302+s-i*4,y],[512,y]];
        path(wire,gold,i%4?3.33:12);
        if(i%4===0)path(wire,glow,4.2);
        const px=i%2?198:388,py=i%2?y-s:y;
        ring(px,py,12,black);ring(px,py,10.5,gold,3);ring(px,py,4.9,i%3?glow:gold)
      }
      box(411,row+32,64,184,black);box(419,row+43,48,162,gold);box(422,row+47,42,154,black);
      for(let i=0;i<8;i++)box(429,row+61+i*17,28,7,i%3?gold:glow)
    }
  }else if(pattern==='signal'){
    for(let j=0;j<2;j++){
      const y=j*256;
      box(0,y,size,122,gold);
      box(0,y+8,size,106,'#19e000');
      for(let i=-1;i<5;i++){
        const x=i*128;
        path([[x,y+13],[x+63,y+13],[x+126,y+108],[x+63,y+108]],gold)
      }
      box(0,y+135,size,6,'#00dc00');
      for(let i=0;i<16;i++)box(i*32,y+151,17,4,gold);
      for(let i=0;i<3;i++){
        const x=223+i*54;
        path([[x,y+175],[x+31,y+206],[x,y+237]],gold,13)
      }
      const x=112+j*256;
      ring(x,y+198,45,black);ring(x,y+198,39,gold,5);
      box(x-24,y+189,48,18,glow);box(x-9,y+174,18,48,glow);
    }
  }
  // Small flecks and directional abrasion break up the printed surface.
  for(let i=0;i<1040;i++){
    ctx.save();
    ctx.translate(random()*size,random()*size);ctx.rotate((random()-.5)*1.3);
    ctx.globalAlpha=.26+random()*.66;
    box(0,0,1+random()**7*28,.49+random()*1.9,i%3?alloy:black);ctx.restore()
  }
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=2;
  stencilCache.set(pattern,map);
  return map
}

const original=new WeakMap(),layers=new Map(),models=new WeakMap();
// Direction, sweep rate and phase of secondary glints for each inlay.
// Slow glints on gold, travelling bands on circuits, a glowing fault on lava.
export const motion={
  tide:[.11,.73,.28,1.82],ember:[.42,-.74,.13,4.67],frost:[-.63,.24,.37,3.14],
  royal:[.29,.03,.11,1.36],ion:[1,.011,.54,5.86],signal:[0,.018,.17,3.51]
};
function skin(f){
  if(layers.has(f.id))return layers.get(f.id);
  const layer={
    materials:new WeakMap(),
    uniforms:{
      dtFlow:{value:new T.Vector4(...(motion[f.id]||motion.royal))},
      dtStencil:{value:stencil(f.pattern)},dtBase:{value:new T.Color(f.base)},dtTrim:{value:new T.Color(f.trim)},
      dtAccent:{value:new T.Color(f.accent)},dtFlare:{value:new T.Vector2()}
    }
  };
  layers.set(f.id,layer);return layer
}
function decorate(m,layer,cloth){
  // Surface coordinates already follow each panel of the object. Blend
  // with its original contact shadows and patina, retaining dark recesses.
  m.customProgramCacheKey=()=>cloth?'dt-fabric':'dt-enamel';
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,layer.uniforms);
    shader.fragmentShader=`
      uniform sampler2D dtStencil;
      uniform vec3 dtBase,dtTrim,dtAccent;
      uniform vec2 dtFlare;
      uniform vec4 dtFlow;
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      vec3 dtTexture=diffuseColor.rgb;
      #include <color_fragment>
      float dtLuma=max(vColor.r,max(vColor.g,vColor.b));
      vec2 dtUv=vMapUv*${cloth?'0.88':'0.70'};
      vec3 dtInk=texture2D(dtStencil,dtUv).rgb;
      float dtLine=dtInk.g;
      vec3 dtChip=vec3(0.48,0.47,0.44);
      float dtWave=fract(dot(dtUv,dtFlow.xy)-dtFlow.z*dtFlare.x);
      float dtSheen=pow(max(0.,1.-abs(dtWave-.5)*2.),18.);
      float dtPulse=.75+.17*sin(dtFlare.x*dtFlow.w)+.82*dtFlare.y;
      vec3 dtPattern=mix(dtBase,dtTrim,dtInk.r);
      dtPattern=mix(dtPattern,dtAccent,dtLine);
      dtPattern=mix(dtPattern,dtChip,dtInk.b);
      vec3 dtEmission=vec3(0.);
      ${cloth?`
        // Muted woven fabric, coloured fingertip pads and bright thread.
        float dtThread=smoothstep(.20,.31,dtLuma);
        float dtLeather=smoothstep(.046,.093,dtLuma);
        vec3 dtCanvas=mix(dtBase,dtTrim,.23+.34*dtInk.r);
        vec3 dtFabric=mix(dtCanvas*.41,dtPattern*.62,dtLeather);
        dtFabric=mix(dtFabric,dtAccent,dtThread);
        diffuseColor.rgb=mix(diffuseColor.rgb,dtFabric*dtTexture, .56*dtLeather+.29*dtThread+.15);
        dtEmission=dtAccent*(.12*dtThread+.048*dtLine*dtLeather);
      `:`
        float dtCover=smoothstep(.009,.054,dtLuma);
        float dtEdge=0.;
        #ifndef FLAT_SHADED
          dtEdge=pow(max(0.,1.-abs(vNormal.z)),3.);
        #endif
        float dtWear=1.-smoothstep(.16,.48,dot(dtTexture,vec3(.3333)));
        float dtPolish=.62+.5*smoothstep(.01,.44,dtLuma);
        vec3 dtCoat=mix(dtPattern,dtChip,dtWear*.49+dtEdge*.12);
        dtCoat*=dtTexture*dtPolish;
        diffuseColor.rgb=mix(diffuseColor.rgb,dtCoat,dtCover*.974);
        dtEmission=dtCover*(dtTrim*.036+dtAccent*(
          dtLine*dtPulse*.71+dtSheen*(.019+.51*dtLine+.167*dtInk.r)+.093*dtEdge*dtFlare.y));
      `}
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=dtEmission;
    `)
  };
}
// Finishes only replace local material references. Geometry, factory paint,
// other players' colours and the neutral display stands remain untouched.
export function applyFinish(root,shared,id){
  const finish=finishBy(id),layer=finish.id==='field'?null:skin(finish);
  if(layer)models.set(root,layer);else models.delete(root);
  root.traverse(node=>{
    if(!node.isMesh)return;
    const m=original.get(node.material)||node.material;
    const light=m===shared.light||m===shared.charge;
    const cloth=m===shared.weave;
    if(!cloth&&!light&&m!==shared.paint&&m!==shared.metal&&m!==shared.rubber&&m!==shared.wood)return;
    if(!layer){node.material=m;return}
    if(!layer.materials.has(m)){
      const coated=m.clone();
      if(light){
        coated.vertexColors=false;coated.color.setHex(finish.accent)
      }else decorate(coated,layer,cloth);
      original.set(coated,m);layer.materials.set(m,coated)
    }
    node.material=layer.materials.get(m)
  });
  return finish
}
export function updateFinish(model,time,action=0){
  const layer=models.get(model);
  if(layer)layer.uniforms.dtFlare.value.set(time,action)
}
