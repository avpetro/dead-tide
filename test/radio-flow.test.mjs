import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const {Match}=await import('match');
const {storeFor}=await import('tide/stores.js');
const {keepSites}=await import('tide/keep-sites.js');
const {tickKeep,keepState}=await import('tide/keep.js');
const {stockOrder,supplies}=await import('tide/stock.js');
hook.deregister();

const drop=keepSites().find(q=>q.type==='drop');
function squad(){
  const g=new Match('KEEP',false,'fortress');
  const players=['A','B','C','D'].map(id=>g.add(id,id));
  g.begin(players[0].id);
  const {x,z}=storeFor(g.arena);
  for(const p of players)Object.assign(p,{x,z});
  function collect(p){
    Object.assign(p,{x:drop.x,z:drop.z,floor:drop.floor});
    g.interact(p,{choice:'keep:'+drop.index+':collect'});
  }
  return {g,players,collect,advance(age){g.age=age;tickKeep(g)}};
}

test('A full bag cannot hide landed shared stock behind another incoming flight',()=>{
  const {g,players:[a,b,c,d],collect,advance}=squad();
  g.buy(c,'wire');g.remove(c.id);
  advance(12);
  g.buy(d,'med');g.remove(d.id);
  a.bag.wire=supplies.wire.max;
  const cash=b.points;
  collect(a);
  const [spare]=keepState(g).deliveries;
  assert.deepEqual(spare.items,['wire']);assert.equal(spare.eta,0);
  collect(b);
  assert.equal(b.bag.wire,1);
  collect(b);assert.equal(b.bag.med,0);
  advance(17);advance(29);collect(b);
  assert.equal(b.bag.med,1);assert.equal(b.points,cash);
  assert.deepEqual(keepState(g).deliveries,[]);
});

test('Shared orders that arrived together can be collected in the same tick',()=>{
  const {g,players:[a,b,c,d],collect,advance}=squad();
  g.buy(c,'wire');g.buy(d,'med');g.remove(c.id);g.remove(d.id);
  advance(12);
  collect(a);collect(b);
  assert.equal(a.bag.wire,1);assert.equal(b.bag.med,1);
  assert.deepEqual(keepState(g).deliveries,[]);
});

test('Repairs en route reduce the plate bill without voiding the delivery',()=>{
  const {g,players:[a,b],collect,advance}=squad();
  const cash=a.points;
  g.buy(a,'plate');g.buy(b,'plate');
  a.bag.plate=20;b.bag.plate=50;
  const due=stockOrder(a,'plate').cost;
  advance(12);collect(a);collect(b);collect(a);
  assert.equal(a.bag.plate,50);assert.equal(a.points,cash-due);
  assert.equal(b.bag.plate,50);assert.equal(b.points,cash);
  assert.deepEqual(keepState(g).deliveries,[]);
});

test('First aid includes a full plate even if its condition changes in transit',()=>{
  const {g,players:[a,b],collect,advance}=squad();
  b.bag.plate=30;
  for(const p of [a,b])g.buy(p,'deal:1:0');
  a.bag.plate=20;b.bag.plate=5;
  advance(12);
  for(const p of [a,b]){
    const cash=p.points;
    collect(p);
    assert.equal(p.bag.med,1);assert.equal(p.bag.plate,50);
    assert.equal(p.points,cash);
  }
});
