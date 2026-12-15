import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const hooks=registerHooks({
  resolve(id,ctx,next){
    const file=id.startsWith('tide/')?'../src/'+id:
      id==='three'||id==='three-core'?'../vendor/'+id+'.js':null;
    return file?{url:new URL(file,import.meta.url).href,shortCircuit:true}:next(id,ctx);
  }
});
const T=await import('three');
const {workshop}=await import('tide/scenery.js');
const {stationInterior}=await import('tide/keep-art.js');
const {arenaFor,storey,slide,solids,clear}=await import('tide/shared.js');
const {Match}=await import('../src/match.js');
hooks.deregister();

const a=arenaFor('fortress'),s=a.hall.stair,walls=solids(a);
const scene=new T.Scene(),material=new T.MeshBasicMaterial({side:T.DoubleSide});
const k=workshop(scene,{all:new Proxy({},{get:()=>material})});
stationInterior(k,a.hall,{lamp(){}});
k.flush('Stairs');
function stair(z,x=s.x){
  const p={x,z,floor:0};
  slide(p,0,0,.36,walls);
  assert.ok(p.floor>0&&p.floor<storey);
  return p;
}
function shot(from,to,solo=true){
  const g=new Match('STAIRS',solo,'fortress');
  const host=g.add('h','Host'),p=solo?host:g.add('g','Guest');
  g.begin(host.id);
  const origin=new T.Vector3(from.x,from.floor+1.6,from.z);
  const aim=new T.Vector3(to.x,to.floor+1.13,to.z).sub(origin);
  const ray=new T.Raycaster(origin,aim.clone().normalize(),0,aim.length());
  const mesh=ray.intersectObjects(scene.children)[0];
  const foe={...to,id:100,kind:'walker',hp:100,max:100};
  g.foes=[foe];
  Object.assign(p,from,{yaw:Math.atan2(-aim.x,-aim.z),pitch:Math.atan2(aim.y,Math.hypot(aim.x,aim.z))});
  g.act(p,{yaw:p.yaw,pitch:p.pitch,seq:1,fire:true,tap:true});
  const event=g.events.find(e=>e.type==='shot');
  assert.ok(event);
  assert.equal(event.hit,foe.hp<100);
  return {event,mesh};
}

test('Station lower and upper rail openings allow hits in both directions, on both sides',()=>{
  for(const side of [-1,1])for(const z of [-3.12,-.72,1.58]){
    const step=stair(z),aisle={x:s.x+side*3.5,z,floor:z>0?storey:0};
    // The same rail still blocks walking directly off the side.
    assert.ok(!clear(aisle,step,.01,walls));
    for(const [from,to] of [[aisle,step],[step,aisle]]){
      const {event,mesh}=shot(from,to,side===1),where=JSON.stringify([from,to]);
      assert.ok(!mesh,'rendered obstruction at '+where);
      assert.ok(event.hit&&!event.surface,'missed visible target at '+where+' impact '+event.point);
    }
  }
});

test('Station low-end rail and open flights allow hits up and down the staircase',()=>{
  const x=s.x+.21,low={x,z:s.z0-.55,floor:0},high={x,z:s.z1+1,floor:storey};
  for(const [a,b] of [[{x,z:s.z0-5,floor:storey},stair(.95,x)],[low,stair(1.8,x)],
    [high,stair(-1.5,x)],[stair(-3,x),stair(3,x)]]){
    for(const [from,to] of [[a,b],[b,a]]){
      const {event,mesh}=shot(from,to);
      assert.ok(!mesh,'rendered obstruction at '+JSON.stringify([from,to]));
      assert.ok(event.hit&&!event.surface,'blocked at '+event.point);
    }
  }
});

test('solid steps, side masonry, back wall and the gallery floor still intercept shots',()=>{
  for(const [from,to] of [
    [{x:s.x0-2,z:.89,floor:0},{x:s.x1+2,z:.89,floor:0}],
    [{x:s.x,z:s.z0-1,floor:0},{x:s.x,z:s.z1+1,floor:0}],
    [{x:s.x,z:s.z1+2,floor:0},{x:s.x,z:s.z0-1,floor:0}],
    [{x:s.x0-4,z:1,floor:storey},stair(-1)]
  ]){
    const {event,mesh}=shot(from,to);
    assert.ok(mesh,'fixture must be behind visible cover');
    assert.ok(!event.hit&&event.surface);
    assert.ok(mesh.point.distanceTo(new T.Vector3(...event.point))<.055,'impact outside visible surface '+event.point);
  }
});
