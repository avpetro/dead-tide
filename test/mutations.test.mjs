import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';

// Compare the actual skinned head to host hit tests through each ability.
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
const sets={wretch:['sleep','roam','rage'],reel:['cast','pull'],blister:['prime'],skitter:['stride','crouch','leap','pin']};
const dt=.025;
for(const name of [...Object.keys(sets),'breaker','maw','brood']){
  test(name+' uses one skinned draw with a critical zone on the animated face',t=>{
    const boss=!sets[name],kind=boss?'warden':name;
    const e={kind,id:21,x:2,z:-3,yaw:.63,wind:.8,strain:boss?name:undefined,floor:3.8};
    const actor=boss?createWarden(name):createActor(kind,e.id);
    t.after(()=>actor.dispose());
    const [mesh]=actor.root.children;
    assert.equal(actor.root.children.length,1);
    assert.equal(mesh.isSkinnedMesh,true);
    const head=mesh.skeleton.getBoneByName('head');
    const near=mesh.geometry.index.count;
    for(const far of boss?[false]:[false,true]){
      actor.setFar?.(far);
      const g=mesh.geometry;
      assert.ok(g.attributes.position.array.every(Number.isFinite));
      assert.ok(g.attributes.skinIndex.array.every(i=>i<mesh.skeleton.bones.length));
      if(far)assert.ok(g.index.count<near);
      for(const act of sets[name]||['stride','windup','duck','low']){
        e.duck=act==='duck'?11:act==='low'?15:0;
        e.act=act;e.air=act==='leap'?1.16:0;e.charge=act==='windup'?.76:0;
        e.speed=act==='roam'?.89:act==='rage'?5.5:act==='stride'?2.8:0;
        actor.root.position.set(e.x,e.floor+e.air,e.z);actor.root.rotation.y=e.yaw;
        for(let i=0;i<20;i++){
          advanceEnemy(e,dt);
          actor.update(dt,i*dt,e.speed,0,0,0,e.charge,0,undefined,0,e);
        }
        actor.root.updateMatrixWorld();
        const face=head.localToWorld(boss?new Vector3(0,name==='maw'?.385:.31,.37):new Vector3(0,.094,.128));
        if(e.duck)assert.ok(face.y-e.floor<(e.duck===15?2.56:3.58),'clear face under roof');
        const dx=Math.sin(e.yaw),dz=Math.cos(e.yaw),from={x:face.x+dx*6,z:face.z+dz*6};
        const hit=traceEnemy(e,19*dt,from,face.y,-dx,0,-dz,10);
        assert.equal(hit?.head,true,name+' / '+act);
        assert.equal(traceEnemy(e,19*dt,from,face.y,-dx,0,-dz,3),undefined);
        if(e.air)assert.equal(traceEnemy(e,19*dt,from,e.floor+.32,-dx,0,-dz,10),undefined);
      }
    }
  });
}
test('Wretch recoils, throws back her head and lifts both claws before the rush',t=>{
  const actor=createActor('wretch',17);
  t.after(()=>actor.dispose());
  const bone=name=>actor.root.children[0].skeleton.getBoneByName(name);
  const y=name=>bone(name).getWorldPosition(new Vector3()).y;
  function pose(act,wind,speed){
    actor.update(dt,2+wind*.78,speed,0,0,0,0,0,undefined,0,{act,wind});
    actor.root.updateMatrixWorld();
  }
  for(let i=0;i<60;i++)pose('roam',0,.9);
  const quiet=y('head'),tilt=bone('chest').rotation.x+bone('head').rotation.x;
  for(const side of [-1,1])assert.ok(y('palm'+side)<y('hip'));
  for(let i=0;i<=4;i++)pose('rage',i/31,0);
  assert.ok(y('head')<quiet);
  for(let i=5;i<=16;i++)pose('rage',i/31,0);
  assert.ok(bone('chest').rotation.x+bone('head').rotation.x<tilt-.5);
  assert.ok(bone('jaw').rotation.x>.65);
  for(const side of [-1,1])assert.ok(y('palm'+side)>y('head'));
  for(let i=17;i<=31;i++)pose('rage',i/31,0);
  pose('rage',1,6.5);
  for(const side of [-1,1])assert.ok(y('palm'+side)<y('head'));
  assert.ok(bone('jaw').rotation.x<.65);
});

test('Skitter bounds low, alternating which hand reaches the ground during pursuit',t=>{
  const actor=createActor('skitter',4);
  t.after(()=>actor.dispose());
  const bones=actor.root.children[0].skeleton;
  const y=name=>bones.getBoneByName(name).getWorldPosition(new Vector3()).y;
  const contact=new Set();
  for(let n=0;n<40;n++){
    actor.update(.025,n*.025,11.45,0,0,0,0,0,undefined,0,{});
    actor.root.updateMatrixWorld();
    if(n<12)continue;
    assert.ok(y('head')<1);
    for(const side of [1,-1]){
      const palm=y('palm'+side);
      assert.ok(palm>-.03);
      if(palm<.13)contact.add(side);
    }
  }
  assert.equal(contact.size,2);
});
