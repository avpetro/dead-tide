import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {Match,apply} from '../server/simulation.mjs';

const hooks=registerHooks({
  resolve(id,context,next){
    return id.startsWith('tide/')?{url:new URL('../src/'+id,import.meta.url).href,shortCircuit:true}:next(id,context);
  }
});
const {storeFor}=await import('tide/stores.js');
const {nextSlot}=await import('tide/controls.js');
const {guestView,GuestActions,advanceView}=await import('tide/guest-actions.js');
const {kitOf,parseKit}=await import('tide/loadouts.js');
const {stats}=await import('tide/shared.js');
hooks.deregister();

function setup(solo=true){
  const g=new Match('TEST34',solo,'ashfield',false,4);
  const host=g.add('a','A','battery');
  const p=solo?host:g.add('b','B','battery');
  if(!solo){g.add('c','C','repair');g.add('d','D','rescue')}
  g.begin(host.id);
  const {x,z}=storeFor(g.arena);
  Object.assign(p,{x,z,y:0,floor:0,points:5000});
  let seq=0;
  function input(fields={}){
    apply(g,p,{type:'input',seq:++seq,...fields});g.step();
  }
  function buy(item){apply(g,p,{type:'buy',item})}
  function wait(n){for(let j=0;j<n;j++)input()}
  return {g,p,input,buy,wait};
}

test('Comet charges keep both primaries and require a deliberate click after equipping',()=>{
  const {g,p,input,buy,wait}=setup();
  input({slot:3});buy('select:rocket');
  assert.equal(p.loadout.length,2);
  assert.equal(nextSlot(p,0,-1),2);
  input({slot:2});
  const primaries=p.loadout.slice();
  buy('rocket');buy('rocket');buy('rocket');
  assert.equal(p.points,4250);
  assert.equal(p.gun,'rocket');
  assert.deepEqual(p.loadout.slice(0,2),primaries);
  assert.equal(nextSlot(p),2);
  assert.equal(nextSlot(p,1,-1),3);
  assert.equal(nextSlot(p,2,1),3);
  assert.equal(nextSlot(p,0,1),1);
  assert.equal(nextSlot(p,0,-1),2);
  wait(10);
  input({item:'rocket'});
  input({fire:true,tap:false});
  assert.equal(p.bag.rocket,2);
  assert.equal(g.flying.length,0);
  input({fire:true,tap:true});
  assert.equal(p.bag.rocket,1);
  assert.equal(p.loadout[2].mag,0);
  input({load:true});
  assert.ok(p.reload>0);
  for(let i=0;i<84;i++)input({fire:true,tap:false});
  assert.equal(p.bag.rocket,1);
  assert.equal(p.loadout[2].mag,1);
  input({fire:true,tap:true});
  assert.equal(p.bag.rocket,0);
  assert.equal(nextSlot(p,1,-1),2);
  assert.equal(nextSlot(p,2,1),1);
  assert.equal(nextSlot(p,0,1),1);
  input({slot:1});
  assert.equal(p.gun,'spark');
  input({slot:3});
  assert.equal(p.gun,'rocket');
  assert.equal(p.bag.rocket,0);
});

test('supplies and the rotating bundle share slot 3, independent of kits and primary ammo',()=>{
  const {g,p,input,buy,wait}=setup();
  g.wave=2;
  const code=kitOf(p);
  input({slot:2});
  buy('deal:3:1');
  assert.equal(p.points,4690);
  assert.equal(p.bag.rocket,1);
  const comet=p.loadout[2];
  assert.equal(comet,p.inventory.rocket);
  assert.equal(kitOf(p),code);
  assert.equal(parseKit('kit:spark,rocket,-'),undefined);
  assert.equal(parseKit('kit:rocket,ripper,-'),undefined);
  buy('forge');buy('fit:rocket:magType:extended');buy('ammo');
  assert.equal(p.points,4690);
  assert.equal(stats(comet).mag,1);
  wait(10);
  input({fire:true,tap:true});
  p.loadout[0].stock-=1;
  buy('ammo');
  assert.equal(p.points,4605);
  assert.equal(comet.mag+comet.stock,0);
  buy('breaker');
  assert.deepEqual(p.loadout.map(q=>q.id),['spark','breaker','rocket']);
  buy(code);
  assert.deepEqual(p.loadout.map(q=>q.id),['spark','ripper','rocket']);
  assert.equal(p.loadout[2],comet);
  assert.equal(comet.mag+comet.stock,0);
  buy('rocket');
  const before=p.points;
  buy('select:rocket');
  assert.equal(p.points,before);
  assert.equal(p.gun,'rocket');
  assert.equal(comet.mag+comet.stock,1);
});

test('four-player guest predicts the same shot and confirmation without mutating the snapshot',()=>{
  const {g,p,input,buy,wait}=setup(false);
  buy('rocket');buy('rocket');
  input({slot:1});input({slot:3});wait(10);
  const s=g.state(),mine=s.players.find(q=>q.id===p.id);
  assert.equal(s.players.length,4);
  assert.equal(mine.gun,'rocket');
  assert.equal(mine.cooldown.length,3);
  const view=guestView(mine,s.age);
  const cues=[],feedback=new GuestActions(e=>cues.push(e));
  const fire={fire:true,tap:true,seq:mine.ack+1};
  const early=feedback.preview(view,fire);
  assert.equal(early.bag.rocket,1);
  assert.equal(view.bag.rocket,2);
  advanceView(view,fire,feedback.emit);
  assert.equal(mine.loadout[2].mag,1);
  assert.equal(mine.bag.rocket,2);
  assert.equal(cues.length,1);
  assert.equal(cues[0].type,'shot');
  input(fire);
  const events=g.state().events.filter(e=>e.id===p.id&&['shot','cast'].includes(e.type));
  assert.equal(events.length,1);
  assert.equal(events[0].type,'shot');
  assert.equal(events[0].gun,'rocket');
  assert.ok(feedback.confirm(events[0],p.id).alreadyPlayed);
  assert.equal(p.bag.rocket,view.bag.rocket);
  assert.equal(p.loadout[2].mag,view.loadout[2].mag);
});

test('each locker finish follows a survivor through purchases, slots and rematches without changing stats',async()=>{
  const {finishes}=await import('../src/tide/finishes.js');
  assert.equal(new Set(finishes.map(f=>f.id)).size,7);
  for(const f of finishes){
    const g=new Match('STYLE1',false,'pier',false,4);
    const p=g.add('a','Finisher','rescue',f.id);
    g.begin(p.id);
    const {x,z}=storeFor(g.arena);
    Object.assign(p,{x,z,y:0,floor:0,points:9999});
    for(const item of ['nova','rocket'])apply(g,p,{type:'buy',item});
    assert.deepEqual(p.loadout.map(q=>q.id),['nova','ripper','rocket']);
    for(const q of p.loadout){
      assert.equal(q.finish,f.id);
      const base=stats({...q,finish:'field'}),current=stats(q);
      for(const k of ['mag','stock','power','delay','reload'])assert.equal(base[k],current[k]);
    }
    g.phase='over';g.begin(p.id);
    assert.equal(g.state().players[0].finish,f.id);
    assert.ok(p.loadout.every(q=>q.finish===f.id));
  }
});
