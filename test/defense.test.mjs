import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT} from '../server/simulation.mjs';
import {weekly} from '../src/tide/schedule.js';

function open(map='pier',size=1,opts={},hunt=false){
  const g=new Match('DEFEND',size===1,map,hunt,4);
  g.configure(opts);
  for(let i=0;i<size;i++)g.add('p'+i,'Player '+i);
  g.begin('p0');
  return g;
}
const defense=g=>g.state().operation.defense;
const step=(g,s)=>{for(let i=0;i<Math.round(s/DT);i++)g.step()};
const place=(p,q)=>Object.assign(p,{x:q.x,z:q.z,floor:q.floor||0});
function start(g){
  g.startWave(g.players.size);g.next=999;
}
function clear(g){
  g.foes=[];g.left=0;g.step();
}

for(const map of ['ashfield','vesper','town','pier','blackwater','evergreen','eden']){
  test(map+' previews every building, supplies it indoors and pays only on a complete hold',()=>{
    const g=open(map,2,{endless:true}),[a,b]=g.players.values(),names=new Set();
    for(let i=0;i<g.arena.houses.length;i++){
      const q=defense(g),h=g.arena.houses.find(h=>h.index===q.index);
      assert.equal(q.wave,i+1);assert.equal(q.hp,100);assert.equal(q.floor,0);
      assert.equal(h.name,q.name);assert.ok(!names.has(q.name));names.add(q.name);
      assert.ok(q.x>h.x0&&q.x<h.x1&&q.z>h.z0&&q.z<h.z1);
      place(a,q);
      const startCash=b.points;
      a.loadout[0].stock=0;g.use(a);
      assert.ok(a.loadout[0].stock>0);
      start(g);step(g,12);
      const held=defense(g);
      assert.equal(held.index,q.index);assert.equal(held.control,100);assert.ok(held.inside);
      assert.equal(b.points,startCash);assert.equal(g.op.done,i);
      assert.deepEqual(held.used,[a.id]);
      clear(g);
      assert.equal(g.phase,'break');assert.equal(g.op.done,i+1);
      assert.equal(b.points,startCash+q.prize+350);
      assert.equal(defense(g).used.length,0);
      assert.ok(g.state().operation.lastHold.includes('+$'+q.prize));
    }
  });
}
test('a single living intruder keeps the wave open, and leaving before the final kill forfeits the bonus',()=>{
  const g=open(),p=g.players.get('p0'),q=defense(g),cash=p.points;
  const outside={x:p.x,z:p.z};
  place(p,q);start(g);step(g,12);
  g.spawn([p]);g.left=0;g.step();
  assert.equal(g.phase,'wave');assert.equal(g.op.done,0);assert.equal(p.points,cash);
  place(p,outside);clear(g);
  assert.equal(g.phase,'break');assert.equal(g.op.done,0);assert.equal(p.points,cash+350);
});
test('a visit at the end or a long abandonment cannot recover lost control',()=>{
  for(const seconds of [12,35]){
    const g=open(),p=g.players.get('p0'),q=defense(g);
    start(g);step(g,seconds);
    assert.equal(defense(g).hp===0,seconds===35);
    place(p,q);step(g,2);
    assert.equal(defense(g).qualified,false);
    clear(g);
    assert.equal(g.op.done,0);assert.equal(g.phase,'break');assert.notEqual(defense(g).index,q.index);
  }
});
test('ordinary infected divert to the abandoned cache and return to pursuit on occupation',()=>{
  const g=open(),p=g.players.get('p0'),q=defense(g);
  start(g);g.step();
  const e={id:100,kind:'walker',floor:0,x:q.x,z:q.z,hp:90,pace:2,hurt:0,attack:0,cool:0,repath:0};
  g.foes=[e];g.step();
  assert.equal(e.distracted,true);
  const hp=defense(g).hp;step(g,2);assert.ok(defense(g).hp<hp-6);
  place(p,q);g.step();assert.equal(e.distracted,false);
});
test('refill is per survivor and wave, cannot charge at full ammo or from upstairs, and respects funds',()=>{
  const g=open('town',2),[a,b]=g.players.values(),q=defense(g);
  for(const p of [a,b]){
    place(p,q);p.points=85;g.use(p);
    assert.ok(!defense(g).used.includes(p.id));
    for(const c of p.loadout.slice(0,2))c.stock=0;
    p.floor=3.8;g.use(p);assert.equal(p.loadout[0].stock,0);
    p.floor=0;g.use(p);
    assert.ok(p.loadout.slice(0,2).every(c=>c.stock>0));
    assert.equal(p.points,85);assert.ok(defense(g).used.includes(p.id));
    p.loadout[0].stock=0;g.use(p);assert.equal(p.points,0);assert.ok(p.loadout[0].stock);
    p.loadout[0].stock=0;g.use(p);assert.equal(p.points,0);assert.equal(p.loadout[0].stock,0);
  }
});
test('campaign still extracts, rematches reset, and weekly and Hunt runs retain their rules',()=>{
  const g=open('ashfield'),p=g.players.get('p0');
  for(let i=0;i<8;i++){
    place(p,defense(g));start(g);step(g,1);clear(g);
    if(i===5){g.step();assert.equal(g.op.status,'offer');step(g,13);assert.equal(g.op.status,'defend')}
  }
  assert.equal(g.op.done,8);assert.equal(g.op.status,'evac');assert.ok(!defense(g));
  place(p,g.arena.mission.exit);step(g,5.25);assert.equal(g.phase,'won');
  g.begin(p.id);assert.equal(g.op.done,0);assert.equal(defense(g).wave,1);
  const w=weekly();
  assert.ok(!defense(open(w.map,1,{weekly:w.id})));
  assert.equal(open('pier',1,{},true).state().operation,null);
});
test('the whole building counts, including a roof handoff to a teammate',()=>{
  const g=open('ashfield',2),[a,b]=g.players.values(),q=defense(g);
  const roof=g.arena.roofs.find(r=>r.house===q.index);
  place(a,roof.access[0].high);start(g);step(g,3);
  assert.equal(defense(g).inside,1);assert.equal(defense(g).control,100);
  place(a,b);place(b,q);step(g,3);
  assert.equal(defense(g).control,100);clear(g);assert.equal(g.op.done,1);
});
test('a collapsed site moves the preview, but a mid-wave collapse forfeits that hold',()=>{
  const g=open('town');
  function collapse(){
    const lost=defense(g).index;
    g.arena={...g.arena,houses:g.arena.houses.filter(h=>h.index!==lost)};
    g.step();return lost;
  }
  const original=collapse();
  assert.notEqual(defense(g).index,original);
  start(g);g.step();const active=collapse();
  assert.equal(defense(g).hp,0);clear(g);
  assert.equal(g.op.done,0);
  assert.ok(![original,active].includes(defense(g).index));
});
