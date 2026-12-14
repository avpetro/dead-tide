import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {Match,apply} from '../server/simulation.mjs';

const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const {crankOffset}=await import('tide/shared.js');
const {storeFor}=await import('tide/stores.js');
const {keepSites,deliveryFor}=await import('tide/keep-sites.js');
hook.deregister();

function setup(){
  const g=new Match('KEEP',false,'fortress');
  const host=g.add('a','Host'),guest=g.add('b','Guest');
  g.begin(host.id);
  for(const p of [host,guest])p.points=2000;
  return {g,host,guest};
}
function turn(g,users,n){
  for(let i=0;i<n;i++){
    for(const p of g.players.values())apply(g,p,{type:'input',seq:p.ack+1,use:users.includes(p)});
    g.step();
  }
}
function atWheel(g){
  const b=g.arena.bars[0];
  for(const p of g.players.values())Object.assign(p,
    {x:b.x-b.dx-b.dz*crankOffset,z:b.z-b.dz+b.dx*crankOffset,floor:0});
}
function stand(p,{x,z,floor=0}){Object.assign(p,{x,z,floor,y:0})}
function interact(g,p,i,id){apply(g,p,{type:'interact',choice:'keep:'+i+':'+id})}

test('A host joining mid-turn cannot steal the guest’s wheel, progress or bill',()=>{
  const {g,host,guest}=setup();atWheel(g);
  turn(g,[guest],75);turn(g,[host,guest],25);
  assert.equal(g.bars[0],100);
  assert.equal(guest.points,1850);assert.equal(host.points,2000);
  g.damageBar(0,25);turn(g,[host,guest],90);
  assert.equal(g.bars[0],75,'continuing to hold E cannot buy another repair');
});

test('When the operator leaves the wheel a waiting teammate starts a fresh turn',()=>{
  const {g,host,guest}=setup();atWheel(g);
  turn(g,[host,guest],30);turn(g,[guest],75);
  assert.equal(g.bars[0],0);
  turn(g,[guest],26);
  assert.equal(g.bars[0],100);
  assert.equal(guest.points,1850);assert.equal(host.points,2000);
});

test('A landed shared order can be collected while a personal order is airborne',()=>{
  const {g,host,guest}=setup();
  stand(host,storeFor(g.arena));stand(guest,storeFor(g.arena));
  apply(g,guest,{type:'buy',item:'med'});g.remove(guest.id);
  g.age=12;g.step();g.age=13;apply(g,host,{type:'buy',item:'wire'});
  g.age=14;g.step();stand(host,keepSites()[25]);
  const cash=host.points;
  assert.equal(deliveryFor(g.state().keep,host).id,null);
  interact(g,host,25,'collect');
  assert.equal(host.bag.med,1);assert.equal(host.bag.wire,0);
  assert.equal(deliveryFor(g.state().keep,host).id,host.id);
  g.age=29;g.step();interact(g,host,25,'collect');
  assert.equal(host.bag.wire,1);assert.equal(host.points,cash);
  assert.equal(g.state().keep.deliveries.length,0);
});

test('Perimeter damage is reported and paid defenses count towards the correct player’s record',()=>{
  const {g,host,guest}=setup(),site=keepSites()[8];
  stand(host,site);stand(guest,site);
  interact(g,host,8,'fence');interact(g,guest,8,'upgrade1-fence');
  assert.deepEqual([host.buys,guest.buys],[1,1]);
  Object.assign(g,{wave:1,phase:'wave',left:10});
  g.foes=[{x:site.x,z:site.z,floor:0,id:101,order:0,kind:'walker',hp:120,max:120,
    hurt:0,pace:4,cool:0,repath:0,speed:0,attack:0}];
  g.step();
  assert.equal(g.state().keep.units[8].attacked,true);
  interact(g,guest,8,'repair');interact(g,guest,8,'repair');
  interact(g,host,8,'remove');
  assert.equal(g.keep.units[8],null);
  assert.deepEqual([host.buys,guest.buys,host.repairs,guest.repairs],[1,2,0,1]);
});
