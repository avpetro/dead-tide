import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,apply,DT} from '../server/simulation.mjs';

// The victim is a guest. Go through a real leap and validated inputs so the
// pin tests include the order of attack, movement and squad interactions.
function squad({third=false,pair=false}={}){
  const g=new Match('PIN023',false,'ashfield',false,4);
  g.dedicated=true;
  const a=g.add('A','East'),p=g.add('P','Center'),b=third&&g.add('B','West');
  g.begin(a.id);g.timer=0;g.step();g.next=500;
  for(const q of g.players.values()){
    Object.assign(q,{x:q===p?-5:q===a?-3.2:-6.8,z:21,grace:0});
  }
  function attacker(q){
    const e={kind:'skitter',id:++g.uid,x:q.x,z:q.z-8,floor:0,yaw:0,hp:230,max:230,
      pace:8.6,speed:0,hurt:0,attack:0,cool:0,repath:0,focus:q.id};
    g.foes.push(e);
    return e;
  }
  const e=attacker(p),other=pair&&attacker(a);
  let seq=0;
  function tick(n=1,inputs={}){
    for(let i=0;i<n;i++){
      seq++;
      for(const q of g.players.values())apply(g,q,{type:'input',seq,...inputs[q.id]});
      g.step();
    }
  }
  for(let i=0;i<50&&!p.held;i++)tick();
  assert.equal(e.act,'pin');assert.equal(e.prey,p.id);
  assert.equal(p.held,e.id);assert.equal(p.pinned,true);
  const view=q=>g.state().players.find(v=>v.id===q.id);
  return {g,a,b,p,e,other,tick,view};
}
const help={use:true},jump={jump:true};
const duration=Math.round(.75/DT);

test('rescue needs an uninterrupted 750 ms even with two allies holding E',()=>{
  const {g,a,p,e,tick,view}=squad({third:true});
  const both={A:help,B:help};
  tick(duration/2,both);
  assert.equal(view(p).rescue,.5);assert.equal(view(p).escapeMax,6);
  tick();
  assert.equal(view(p).rescue,0);
  tick(duration-1,both);assert.equal(p.held,e.id);
  tick(1,both);
  assert.equal(p.held,0);assert.equal(view(p).pinned,false);
  assert.equal(p.rescue,0);assert.ok(p.safeUntil>g.age);
  assert.equal(e.act,'rest');assert.equal(e.prey,undefined);
  assert.ok(e.hp>0&&p.hp>0&&a.hp>0);
});

test('rescuers outside 2.5 m or on the far side of a wall cannot free a teammate',()=>{
  const {g,a,p,e,tick}=squad();
  a.x=p.x+2.51;
  tick(duration,{A:help});assert.equal(p.rescue,0);
  a.x=p.x+2.49;
  const clear=g.solid;
  const wall={x:-4,z:21,x0:-4.1,x1:-3.9,z0:20,z1:22};
  g.solid=Object.assign([...clear],clear,{ground:[...clear.ground,wall]});
  tick(duration,{A:help});assert.equal(p.rescue,0);assert.equal(p.held,e.id);
  g.solid=clear;
  tick(duration,{A:help});assert.equal(p.held,0);
});

test('a pinned guest cannot move, fire, swap, interact, heal or escape by holding the mouse',()=>{
  const {g,p,e,tick,view}=squad();
  const {x,z,gun}=p,mag=p.inventory[gun].mag;
  p.bag.med=1;
  Object.assign(g.op,{status:'offer',deadline:g.age+30});
  apply(g,p,{type:'interact'});
  assert.equal(g.op.votes.has(p.id),false);
  tick(90,{P:{tap:false,f:1,sprint:true,fire:true,aim:true,use:true,buy:true,item:'med'}});
  tick(1,{P:{slot:2}});
  assert.deepEqual([p.x,p.y,p.z,p.speed],[x,0,z,0]);
  assert.equal(p.gun,gun);assert.equal(p.inventory[gun].mag,mag);
  assert.equal(p.bag.med,1);assert.equal(view(p).aim,false);
  assert.equal(p.held,e.id);assert.equal(p.escape,0);
  assert.ok(!g.events.some(q=>q.type==='shot'&&q.id===p.id));
});

test('an unattended pin downs the victim and releases the Skitter',()=>{
  const {p,e,tick}=squad();
  const hp=p.hp;
  tick(120);assert.ok(p.hp>0&&p.hp<hp);assert.equal(p.held,e.id);
  for(let i=0;i<300&&p.hp;i++)tick();
  assert.equal(p.hp,0);assert.equal(p.held,0);assert.equal(p.pinned,false);
  assert.equal(e.act,'rest');assert.equal(e.prey,undefined);
});

test('a teammate killing the Skitter releases its victim immediately',()=>{
  const {g,a,p,e,tick}=squad();
  tick(12,{A:help});assert.ok(p.rescue>0);
  g.damage(a,e,e.hp);
  assert.equal(p.held,0);assert.equal(p.pinned,false);assert.equal(p.rescue,0);
  const z=p.z;
  tick(8,{P:{f:1}});assert.ok(p.z<z);
});

test('leaving a match releases the victim or enables the last survivor to struggle',()=>{
  const {g,a,p,e,tick,view}=squad();
  g.remove(a.id);
  assert.equal(view(p).escapeMax,6);
  tick(5,{P:jump});assert.equal(p.escape,1);
  tick(20,{P:jump});assert.equal(p.escape,5);assert.equal(p.held,e.id);
  tick(1,{P:jump});assert.equal(p.held,0);assert.equal(p.y,0);
  const next=squad();
  next.g.remove(next.p.id);
  assert.equal(next.e.act,'rest');assert.equal(next.e.prey,undefined);
  assert.equal(next.g.players.size,1);
});

test('simultaneous pins permit a struggle even after a teammate escapes and can rescue',()=>{
  const {a,p,e,other,tick,view}=squad({pair:true});
  assert.equal(a.held,other.id);
  assert.equal(view(a).escapeMax,6);assert.equal(view(p).escapeMax,6);
  tick(26,{A:jump,P:help});
  assert.equal(a.held,0);assert.equal(p.held,e.id);assert.equal(view(p).escapeMax,6);
  tick(duration,{A:help,P:jump});
  assert.equal(p.held,0);assert.equal(p.escape,0);
});

test('fast clicks beat a co-op pin, stale progress decays, no shot escapes with the final tap',()=>{
  const {p,e,tick,g,view}=squad();
  const click={P:{tap:true,fire:true}},before=p.inventory[p.gun].mag;
  tick(1,click);tick(3);tick(1,click);
  assert.equal(view(p).escape,2);
  tick(36);assert.equal(view(p).escape,0);
  for(let i=1;i<=6;i++){
    tick(1,click);
    if(i<6){
      assert.equal(view(p).escape,i);assert.equal(p.held,e.id);
      tick(4);
    }
  }
  assert.equal(p.held,0);assert.equal(p.y,0);
  assert.equal(before,p.inventory[p.gun].mag);
  assert.ok(!g.events.some(q=>q.type==='shot'&&q.id===p.id));
});
