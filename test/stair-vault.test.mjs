import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const hooks=registerHooks({
  resolve(id,ctx,next){
    if(id==='match')return {url:new URL('../src/match.js',import.meta.url).href,shortCircuit:true};
    return id.startsWith('tide/')?{url:new URL('../src/'+id,import.meta.url).href,shortCircuit:true}:next(id,ctx);
  }
});
const {arenaFor,clear,inside,move,solids,storey,toBox,traversalPlan,DT,R}=await import('tide/shared.js');
const {Match,idle}=await import('../src/match.js');
const {apply}=await import('../src/link.js');
const {directFrame,restoreFrame}=await import('tide/frames.js');
const {packFrame,unpackFrame}=await import('tide/wire.js');
hooks.deregister();

const station=arenaFor('fortress'),solid=solids(station),a=station.houses[0].stair;
const start=(x,z)=>({x,z,floor:storey,y:0,vy:0,hp:100});
const side=start(a.x0-.56,0);

function checkVault(h,walls,p,yaw,run){
  const s=h.stair,low=s.dir>0?s.z0:s.z1;
  const rails=walls.upper.filter(b=>b.kind==='stairrail'&&b.house===h.index);
  const input={...idle,yaw,f:run?1:0,jump:true};
  const plan=traversalPlan(p,-Math.sin(yaw),-Math.cos(yaw),walls);
  assert.ok(plan?.stair,h.name);
  assert.equal(plan.house,h.index);
  move(p,input,walls);
  assert.ok(p.vault?.stair);
  let peak=0;
  for(let tick=0;p.vault&&tick<1.4/DT;tick++){
    const y=p.floor+p.y;
    peak=Math.max(peak,y);
    if(y>=storey)for(const rail of rails)assert.ok(y>=storey+rail.h||toBox(p,rail)>=R-.001);
    if(y<storey&&y>storey-2){
      // The whole body must remain in the well while passing the slab.
      assert.ok(p.x>=s.x0+R&&p.x<=s.x1-R&&p.z>=s.z0+R&&p.z<=s.z1-R);
    }
    if(!p.floor)assert.ok(y>=(p.z-low)*s.dir*storey/(s.z1-s.z0));
    move(p,idle,walls);
    assert.ok(Math.abs(p.floor+p.y-y)<.42);
  }
  assert.ok(peak>storey+1.05);
  assert.equal(p.vault,null);
  assert.equal(p.floor+p.y,0);
  assert.ok(inside(p,h)&&!inside(p,s));
  assert.ok(clear(p,p,R-.001,walls));
  move(p,idle,walls);
  assert.equal(p.floor+p.y,0);
}

test('Station side rails and the low end allow a standing or running jump to the first floor',()=>{
  const h=station.houses[0];
  checkVault(h,solid,{...side},-Math.PI/2,false);
  checkVault(h,solid,start(a.x1+.56,2.9),Math.PI/2,true);
  checkVault(h,solid,start((a.x0+a.x1)/2,a.z0-.56),Math.PI,false);
});

test('Reversed stairs drop toward their own ground-floor exit',()=>{
  const town=arenaFor('town'),h=town.houses.find(h=>h.stair.dir<0),s=h.stair;
  checkVault(h,solids(town),start(s.x0-.56,(s.z0+s.z1)/2),-Math.PI/2,true);
  checkVault(h,solids(town),start((s.x0+s.x1)/2,s.z1+.56),0,false);
});

test('Walking, jumping away, lower floors, blocked approaches and blocked landings cannot cross a rail',()=>{
  const p={...side};
  for(let tick=0;tick<24;tick++)move(p,{...idle,f:1,yaw:-Math.PI/2},solid);
  assert.ok(!p.vault&&p.x<a.x0&&p.floor===storey);
  assert.ok(!traversalPlan(p,-1,0,solid)?.stair);
  assert.ok(!traversalPlan({...p,floor:0},1,0,solid)?.stair);
  const {tx,tz}=traversalPlan(p,1,0,solid);
  for(const [layer,x,z] of [['upper',a.x0-.65,0],['ground',tx,tz]]){
    const block={x0:x-.1,x1:x+.1,z0:z-.1,z1:z+.1,kind:'partition'};
    const obstructed={...solid,[layer]:[...solid[layer],block]};
    assert.ok(!traversalPlan(start(a.x0-1.3,0),1,0,obstructed)?.stair);
  }
  move(p,{...idle,jump:true,r:1},solid);
  assert.ok(p.vault?.stair);
});

test('A co-op jump survives packed snapshots and predicts the same landing and one landing event',()=>{
  const g=new Match('VAULT',false,'fortress'),host=g.add('host','Host'),p=g.add('p','Guest');
  g.begin(host.id);
  Object.assign(p,side);
  let prev,drawn,landings=0;
  for(let n=1;n<=55;n++){
    const input={...idle,type:'input',seq:p.ack+1,jump:n===1,yaw:-Math.PI/2};
    const prediction=drawn?{...drawn.players.find(o=>o.id===p.id)}:{...p};
    move(prediction,input,g.solid);
    apply(g,p,input);
    g.step();
    const cur={...g.state(),round:1,frame:n};
    drawn=restoreFrame(drawn,unpackFrame(JSON.parse(JSON.stringify(packFrame(directFrame(prev,cur))))));
    prev=cur;
    assert.ok(drawn);
    if(n===1)assert.ok(p.vault?.stair);
    landings+=drawn.events.filter(e=>e.type==='land'&&e.id===p.id).length;
    for(const key of ['x','z','floor','y'])assert.ok(Math.abs(prediction[key]-p[key])<.002,key+' at '+n);
  }
  assert.equal(p.floor+p.y,0);
  assert.equal(landings,1);
});
