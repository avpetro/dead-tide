import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,apply,DT} from '../server/simulation.mjs';
import {resultTitle,startLog,summary} from '../src/tide/ledger.js';

function setup(size=1){
  const g=new Match('KEEP20',false,'fortress',true,5);
  for(let i=0;i<size;i++)g.add('p'+i,'Player '+i);
  const p=g.players.get('p0');
  g.configure({endless:false,difficulty:'nightmare'});
  g.begin(p.id);g.startWave(size);
  return {g,p};
}
const enemy=(id,x,z,floor=0)=>({x,z,floor,hp:70,max:70,id,kind:'walker',order:0,attack:0,cool:0,speed:0,hurt:0,repath:0,pace:1.6});
test('Confirmed melee has limited reach, one victim, a recovery interval and one actual payout',()=>{
  const {g,p}=setup();
  const [near,far,behind,above]=g.foes=[enemy(101,0,3),enemy(102,0,1.6),enemy(103,0,5.4),enemy(104,0,4,3.8)];
  const clip=p.loadout[0],ammo=clip.mag,cash=p.points;
  apply(g,p,{type:'input',seq:1,item:'melee',fire:true,tap:true});
  g.step();
  assert.ok(near.hp<=0);
  assert.deepEqual([far.hp,behind.hp,above.hp],[70,70,70]);
  assert.equal(clip.mag,ammo);assert.equal(p.points,cash+19);assert.equal(p.kills,1);
  assert.ok(g.events.some(e=>e.type==='kill'&&e.kind==='walker'&&e.cause==='melee'&&e.bonus===19));
  assert.ok(g.events.some(e=>e.type==='melee'&&e.hit&&e.kills===1&&e.seq===1));
  far.z=3.2;
  g.act(p,{item:'melee',yaw:0,pitch:0});
  assert.equal(far.hp,70);
  assert.equal(g.events.filter(e=>e.type==='melee').length,1);
});
test('A melee action cannot pass through a keep wall, hit on a different floor, or hit behind you',()=>{
  const {g,p}=setup();
  const wall=g.arena.hall.z0;
  Object.assign(p,{x:4,z:wall+1});
  g.foes=[enemy(1,4,wall-.8),enemy(2,4,wall+.4,3.8),enemy(3,4,wall+1.5)];
  g.act(p,{item:'melee',yaw:0,pitch:0});
  assert.ok(g.foes.every(e=>e.hp===70));
  assert.equal(g.events.at(-1).hit,false);
});
test('Keep locks the squad to four and endless, takes damage, repairs only nearby, loses on blackout and resets',()=>{
  const {g,p}=setup(4);
  assert.equal(g.add('extra','Fifth'),false);
  assert.equal(g.hunt,false);assert.equal(g.options.endless,true);
  assert.equal(p.points,1100);
  // Stand clear of the relay, workbench and ammo counters.
  for(const player of g.players.values())Object.assign(player,{x:0,z:5});
  g.foes=[enemy(100,0,2.2)];g.step();
  assert.ok(g.core.hp<1000&&g.state().core.underAttack);
  g.use(p);assert.equal(p.points,1100);
  Object.assign(p,{x:2.2,z:0});g.use(p);assert.equal(g.core.hp,1000);
  assert.equal(p.points,1000);g.use(p);assert.equal(p.points,1000);
  g.core.hp=1;g.foes[0].cool=0;g.step();assert.equal(g.phase,'over');
  const lost=g.state();
  assert.equal(lost.defeat,'generator');assert.equal(resultTitle(lost),'Generator destroyed');
  assert.ok(lost.players.every(q=>q.hp>0));
  g.begin(p.id);assert.equal(g.state().defeat,undefined);assert.equal(g.core.hp,1000);assert.equal(g.wave,0);assert.equal(g.state().keep.ordered,false);
});
test('Late-game assault uses all forest approaches, observes the 32-enemy ceiling and survives wave eight',()=>{
  const {g}=setup(4);g.wave=8;g.left=0;g.foes=[];g.step();
  assert.equal(g.phase,'break');assert.ok(!g.extracting);
  g.wave=23;g.timer=DT;g.step();
  assert.equal(g.wave,24);assert.ok(g.left>600);
  const gates=new Set();
  let peak=0;
  for(let n=0;n<40*110;n++){
    g.step();
    if(g.director?.site)gates.add(g.director.site);
    for(const p of g.players.values()){p.grace=1;p.hp=100}
    g.core.hp=1000;
    peak=Math.max(peak,g.foes.length);
    assert.ok(g.foes.length<=32);
    if(n>1500&&n%15===0)g.foes.splice(0,2);
    if(n%50===0)g.events.length=0;
  }
  assert.ok(peak>=18);
  assert.equal(gates.size,24);
  assert.ok([...gates].every(q=>q.kind==='gate'&&Math.abs(Math.hypot(q.x,q.z)-46)<.01));
});

test('One remaining teammate keeps fighting at the crowd limit with gates down and no roof defenses',()=>{
  const {g}=setup(4);
  const [a,b,c,last]=g.players.values();
  for(const q of [a,b,c])g.downPlayer(q);
  g.foes=Array.from({length:32},(_,i)=>({...enemy(100+i,22+i%8,25+Math.floor(i/8)),order:i}));
  g.timer=-100;g.left=90;g.core.hp=1;g.bars.fill(0);
  g.step();
  assert.equal(g.phase,'wave');assert.equal(g.state().defeat,undefined);
  assert.equal(g.foes.length,32);
  g.remove(a.id);g.step();assert.equal(g.phase,'wave');
  g.downPlayer(last);g.step();
  const s=g.state();assert.equal(s.phase,'over');assert.equal(s.defeat,'squad');
  assert.equal(resultTitle(s),'Squad eliminated');
  startLog(s,false);
  const result=summary(s,b.id);
  assert.match(result,/Generator 1% · 0 of 3 standing/);
  assert.doesNotMatch(result,/Overrun|wins|all safe|No downs/);
});

test('A solo defender gets the full automatic recovery before a lethal down ends the run',()=>{
  const g=new Match('LAST',true,'fortress'),p=g.add('solo','Solo');
  g.begin(p.id);g.startWave(1);g.left=0;g.foes=[];
  p.bag.life=1;g.downPlayer(p);
  for(let i=0;i<79;i++)g.step();
  assert.equal(g.phase,'wave');assert.equal(p.hp,0);assert.equal(g.state().defeat,undefined);
  g.step();assert.equal(p.bag.life,0);assert.equal(g.phase,'break');
  g.startWave(1);g.downPlayer(p);g.step();
  const s=g.state();
  assert.equal(s.defeat,'squad');assert.equal(resultTitle(s),'You died');
  assert.equal(s.core.hp,1000);
});

test('An active rescue field still saves the last defender. Generator destruction overrides recovery',()=>{
  const {g,p}=setup();
  g.supports=[{id:12,x:p.x,z:p.z,floor:p.floor,kind:'rescue',owner:p.id,arrive:0,life:5,pulse:0}];
  g.downPlayer(p);g.step();
  assert.equal(g.phase,'wave');assert.ok(p.hp>0);
  p.bag.life=1;g.downPlayer(p);g.core.hp=0;g.step();
  assert.equal(g.phase,'over');assert.equal(g.state().defeat,'generator');
});
