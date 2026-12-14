// Baked, tileable surface masks for the locker, held props and squad outfits.
// RGB stores second dye, pale fiber and exposed metal. None emit light.
import * as T from 'three';
import {finishBy} from 'tide/finishes.js';

const stencilCache=new Map();
export function stencil(pattern){
  if(stencilCache.has(pattern))return stencilCache.get(pattern);
  const size=256,canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(size,size);
  let seed=4319;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const {sin,cos,PI}=Math;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=4*(y*size+x),u=x*2*PI/size,v=y*2*PI/size;
    const cloud=sin(3*u+sin(v*4))*cos(2*v+sin(4*u));
    const thread=sin(47*u+19*v)*cos(26*u-47*v);
    let dye=0,fiber=0;
    switch(pattern){
      case 'ember':{
        // Sawn walnut. Broad growth rings with very fine, broken pores.
        const grain=12*v+2*sin(2*u+sin(v*3))+.57*cos(8*v-3*u)+.4*cloud;
        dye=58+56*sin(grain)+37*cos(grain*2)+24*sin(grain*5);
        fiber=17*Math.max(0,cos(grain*3+sin(v)))**6;
        break;
      }
      case 'tide':dye=47+32*sin(26*(u+v))+28*thread;break;
      case 'frost':dye=64+55*cloud+22*cos(9*v+4*u);break;
      case 'royal':dye=37+18*cloud+24*thread+12*sin(26*u);break;
      case 'ion':dye=61+13*cloud+26*sin(46*v+sin(2*u));break;
      case 'signal':dye=54+19*cloud+55*thread;fiber=16*Math.max(0,thread);break;
    }
    pixels.data[i]=dye+random()*35;
    pixels.data[i+1]=fiber+5*random();
    pixels.data[i+2]=random()>.996?random()*129:0;
    pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  ctx.fillStyle='rgba(0,0,255,.23)';
  for(let i=0;i<118;i++){
    ctx.save();ctx.translate(random()*size,random()*size);ctx.rotate((random()-.5)*.6);
    ctx.fillRect(0,0,1+random()**7*16,.4+random()*.75);ctx.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=2;
  stencilCache.set(pattern,map);
  return map;
}

const original=new WeakMap(),layers=new Map();
function skin(f){
  if(layers.has(f.id))return layers.get(f.id);
  const layer={
    materials:new WeakMap(),
    uniforms:{
      dtStencil:{value:stencil(f.pattern)},dtBase:{value:new T.Color(f.base)},
      dtTrim:{value:new T.Color(f.trim)},dtAccent:{value:new T.Color(f.accent)}
    }
  };
  layers.set(f.id,layer);return layer;
}

function decorate(m,layer,cloth){
  m.customProgramCacheKey=()=>cloth?'dt-fabric':'dt-enamel';
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,layer.uniforms);
    shader.fragmentShader=`
      uniform sampler2D dtStencil;
      uniform vec3 dtBase,dtTrim,dtAccent;
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      vec3 dtTexture=diffuseColor.rgb;
      #include <color_fragment>
      float dtLuma=max(vColor.r,max(vColor.g,vColor.b));
      vec3 dtInk=texture2D(dtStencil,vMapUv).rgb;
      vec3 dtDye=mix(dtBase,dtTrim,dtInk.r);
      dtDye=mix(dtDye,dtAccent,dtInk.g);
      ${cloth?`
        // The twill stays visible through the dye, with natural tan stitching.
        float dtCanvas=smoothstep(.025,.085,dtLuma)*(1.-smoothstep(.13,.24,dtLuma));
        diffuseColor.rgb=mix(diffuseColor.rgb,dtDye*dtTexture,.63*dtCanvas);
      `:`
        // Leave fittings, panel seams and the original edge wear exposed.
        float dtCover=smoothstep(.014,.061,dtLuma)*(1.-smoothstep(.36,.58,dtLuma));
        vec3 dtCoat=mix(dtDye,vec3(.39,.37,.34),dtInk.b*.68);
        dtCoat*=dtTexture*(.68+.38*smoothstep(.03,.21,dtLuma));
        diffuseColor.rgb=mix(diffuseColor.rgb,dtCoat,.92*dtCover);
      `}
    `);
  };
}
// Keep rubber, wood grain and printed labels intact. Clones share the
// factory materials until a player chooses a different fabric or paint.
export function applyFinish(root,shared,id){
  const finish=finishBy(id),layer=finish.id==='field'?null:skin(finish);
  root.traverse(node=>{
    if(!node.isMesh)return;
    const m=original.get(node.material)||node.material,cloth=m===shared.weave;
    if(!cloth&&m!==shared.paint&&m!==shared.metal)return;
    if(!layer){node.material=m;return}
    if(!layer.materials.has(m)){
      const coated=m.clone();
      decorate(coated,layer,cloth);
      original.set(coated,m);layer.materials.set(m,coated);
    }
    node.material=layer.materials.get(m);
  });
  return finish;
}
