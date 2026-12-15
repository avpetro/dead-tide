import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT,apply} from '../server/simulation.mjs';

function squad(){
  const g=new Match('WALLET',false,'fortress');
  const a=g.add('a','Medic','rescue'),p=g.add('p','Guest','repair');
  g.begin(a.id);
  g.startWave(2);
  g.next=999;
  Object.assign(a,{x:p.x+.6,z:p.z,floor:p.floor});
  g.state();
  return {g,a,p};
}
function lethal(g,p){
  p.grace=0;
  g.hit(p,p,1000);
}
function earnShare(g,a){
  g.damage(a,{id:++g.uid,x:25,z:25,floor:0,hp:50,kind:'walker'},50,false,true,'sentry');
}
const wallet=p=>[p.points,p.cashAtRisk];

test('Only a knockout reserves 75% of held cash, once, excluding later squad earnings',()=>{
  const {g,a,p}=squad();
  p.points=1002;
  p.perks.push('chance');
  lethal(g,p);
  assert.equal(p.hp,35);
  assert.deepEqual(wallet(p),[1002,null]);
  lethal(g,p);
  assert.equal(p.hp,0);
  assert.deepEqual(wallet(p),[250,752]);
  earnShare(g,a);
  lethal(g,p);
  g.downPlayer(p);
  const state=g.state();
  assert.deepEqual(wallet(state.players.find(q=>q.id===p.id)),[260,752]);
  assert.deepEqual(state.events.filter(e=>e.type==='down').map(e=>e.loss),[752]);
});

test('A zero-dollar knockout still blocks duplicate charges after earnings and a restart',()=>{
  const {g,a,p}=squad();
  p.points=0;
  lethal(g,p);
  earnShare(g,a);
  const resumed=Match.restore(structuredClone(g.checkpoint()));
  const down=resumed.players.get(p.id);
  resumed.downPlayer(down);
  assert.deepEqual(wallet(down),[10,0]);
  assert.deepEqual(resumed.state().events,[]);
});

for(const reason of ['manual','rescue']){
  test(reason+' revival refunds the reserve once after a checkpoint and preserves later earnings',()=>{
    const before=squad();
    lethal(before.g,before.p);
    earnShare(before.g,before.a);
    const g=Match.restore(structuredClone(before.g.checkpoint()));
    const a=g.players.get('a'),p=g.players.get('p');
    assert.deepEqual(wallet(p),[510,1500]);
    assert.deepEqual(g.state().events,[]);
    const kit=reason==='rescue';
    for(let seq=1;seq<=Math.ceil(2/DT);seq++){
      apply(g,a,{type:'input',seq,use:!kit,item:kit&&seq===1?'kit':''});
      g.step();
    }
    assert.equal(p.hp,kit?55:80);
    assert.deepEqual(wallet(p),[2010,null]);
    assert.equal(a.points,2030+(kit?65:115));
    const revives=g.state().events.filter(e=>e.type==='revived');
    assert.deepEqual(revives.map(e=>[e.id,e.reason,e.saved]),[[p.id,reason,1500]]);
  });
}

test('Self-recovery returns the original reserve only when recovery completes',()=>{
  const {g,a,p}=squad();
  p.bag.life=1;
  lethal(g,p);
  earnShare(g,a);
  for(let i=1;i<Math.round(2/DT);i++)g.step();
  assert.equal(p.hp,0);
  assert.deepEqual(wallet(p),[510,1500]);
  g.step();
  assert.equal(p.hp,60);
  assert.equal(p.bag.life,0);
  assert.deepEqual(wallet(p),[2010,null]);
  assert.deepEqual(g.state().events.filter(e=>e.self).map(e=>e.saved),[1500]);
});

test('An unrevived player forfeits only the original reserve and keeps the entire wave bonus',()=>{
  const {g,a,p}=squad();
  lethal(g,p);
  earnShare(g,a);
  g.left=0;
  g.step();
  assert.equal(g.phase,'break');
  const recap=g.state().events.find(e=>e.type==='clear');
  assert.deepEqual(recap.losses,{[p.slot]:1500});
  assert.equal(recap.bonus,550);
  assert.equal(p.hp,100);
  assert.deepEqual(wallet(p),[1060,null]);
  g.startWave(2);
  lethal(g,p);
  assert.deepEqual(wallet(p),[265,795]);
  lethal(g,a);
  g.step();
  assert.equal(g.phase,'over');
  g.begin(a.id);
  assert.deepEqual(wallet(p),[2000,null]);
});
