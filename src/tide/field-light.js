import * as T from 'three';

// All six arenas share the same HDR lighting probe.
let environment;
export function environmentLight(scene){
  if(!globalThis.window?.arenaLight)return;
  environment??=fetch(window.arenaLight).then(r=>{
    if(!r.ok)throw Error('HDR unavailable');
    return r.arrayBuffer();
  }).then(buffer=>{
    if(buffer.byteLength!==512*256*8)throw Error('Invalid farm probe');
    const map=new T.DataTexture(new Uint16Array(buffer),512,256,T.RGBAFormat,T.HalfFloatType);
    map.flipY=true;map.mapping=T.EquirectangularReflectionMapping;
    map.colorSpace=T.LinearSRGBColorSpace;
    map.minFilter=map.magFilter=T.LinearFilter;
    map.needsUpdate=true;
    return map;
  });
  return environment.then(map=>{scene.environment=map}).catch(e=>console.warn(e.message));
}
