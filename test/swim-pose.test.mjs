import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';

// Compare the actual skinned bones with shared movement and host collisions.
const html=readFileSync('public/index.html','utf8');
const modules=JSON.parse(html.match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'skin:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('skin:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const {Vector3}=await import('three');
const {createActor,prepareActors}=await import('tide/actors.js');
const {createWarden}=await import('tide/warden.js');
const {advanceEnemy,traceEnemy}=await import('tide/precise.js');
hook.deregister();
globalThis.window={art:{head:html.match(/"head":"(data:application\/octet-stream;base64,[^"]+)"/)[1]}};
await prepareActors();
delete globalThis.window;

const dt=.025;
for(const name of ['walker','runner','sprinter','brute','skitter','reel','blister','wretch','breaker','brood','maw']){
  test(name+' swims with its head exposed, alternating strokes and matching contacts',t=>{
    const boss=['breaker','brood','maw'].includes(name);
    const e={kind:boss?'warden':name,id:21,x:3,z:5,floor:0,yaw:.63,speed:3,strain:boss?name:undefined};
    const actor=boss?createWarden(name):createActor(name,e.id);
    t.after(()=>actor.dispose());
    actor.root.position.set(e.x,0,e.z);actor.root.rotation.y=e.yaw;
    const bones=actor.root.children[0].skeleton;
    const point=(joint,y=0,z=0)=>bones.getBoneByName(joint).localToWorld(new Vector3(0,y,z));
    const dx=Math.sin(e.yaw),dz=Math.cos(e.yaw);
    let left=false,right=false,kick=false,last;
    for(let i=0;i<130;i++){
      e.swim=Math.min(1,i/16,(129-i)/16);
      if(i===60)actor.setFar?.(true);
      advanceEnemy(e,dt);
      actor.update(dt,i*dt,e.speed,0,0,0,0,0,undefined,0,e);
      actor.root.updateMatrixWorld();
      const face=boss?point('head',name==='maw'?.365:.29,.30):
        e.pose.stance?point('head',.111,.108):point('head',.139,.075);
      if(last)assert.ok(last.distanceTo(face)<.3,'continuous movement into and out of water');
      last=face;
      const from={x:face.x+dx*4,z:face.z+dz*4};
      assert.equal(traceEnemy(e,i*dt,from,face.y,-dx,0,-dz,8)?.head,true,'visible face');
      if(e.swim!==1)continue;
      assert.ok(face.y>(boss?.75:.14)&&face.y<(boss?1.5:.48),'head above water');
      assert.ok(point(boss?'hips':'hip').y<0,'pelvis submerged');
      assert.equal(traceEnemy(e,i*dt,from,boss?2.9:.81,-dx,0,-dz,8),undefined,'empty space above the swimmer');
      const a=point('palm-1').y,b=point('palm1').y;
      left||=a>.08&&b<-.1;right||=b>.08&&a<-.1;
      kick||=Math.abs(point('boot-1').y-point('boot1').y)>.2;
    }
    assert.ok(left&&right&&kick,'each arm reaches in turn while legs kick');
    assert.equal(e.pose.swim,0);
  });
}
