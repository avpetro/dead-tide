import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,apply,DT} from '../server/simulation.mjs';
import {resultTitle,startLog,summary} from '../src/tide/ledger.js';

function setup(size=1){
  const g=new Match('KEEP20',false,'fortress',true,5);
  for(let i=0;i<size;i++)g.add('p'+i,'Player '+i);
  const p=g.players.get('p0');
  g.configure({endless:false,difficulty:'nightmare'});g.options.seed=52023;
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
  assert.equal(clip.mag,ammo);assert.equal(p.points,cash+30);assert.equal(p.kills,1);
  assert.ok(g.events.some(e=>e.type==='kill'&&e.kind==='walker'&&e.cause==='melee'&&e.bonus===30));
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
  assert.equal(p.points,2000);
  // Stand clear of the relay, workbench and ammo counters.
  for(const player of g.players.values())Object.assign(player,{x:0,z:5});
  g.foes=[enemy(100,0,2.2)];g.step();
  assert.ok(g.core.hp<1000&&g.state().core.underAttack);
  g.use(p);assert.equal(p.points,2000);
  Object.assign(p,{x:2.2,z:0});g.use(p);assert.equal(g.core.hp,1000);
  assert.equal(p.points,1900);g.use(p);assert.equal(p.points,1900);
  g.core.hp=1;g.foes[0].cool=0;g.step();assert.equal(g.phase,'over');
  const lost=g.state();
  assert.equal(lost.defeat,'generator');assert.equal(resultTitle(lost),'Generator destroyed');
  assert.ok(lost.players.every(q=>q.hp>0));
  g.begin(p.id);assert.equal(g.state().defeat,undefined);assert.equal(g.core.hp,1000);assert.equal(g.wave,0);assert.equal(g.state().keep.ordered,false);
});
test('Station reinforcement queue grows independently of the live limit and rescales mid-boss wave',()=>{
  const {g}=setup(4);
  function start(wave){
    g.wave=wave-1;g.startWave(4);
    return [g.total,g.hordeLimit()];
  }
  assert.deepEqual(start(1),[101,30]);
  assert.deepEqual(start(4),[297,32]);
  assert.deepEqual(start(13),[1182,48]);
  assert.deepEqual(start(24),[2232,64]);
  assert.deepEqual(start(52),[3122,64]);
  assert.deepEqual(start(500),[5497,64]);
  start(23);
  assert.equal(g.run.bossAt,Math.ceil(g.total/2));
  const full=g.total;
  g.spawned=100;g.left-=100;g.run.progress=100/full;
  for(let i=1;i<4;i++)g.remove('p'+i);
  g.step();
  assert.equal(g.hordeLimit(),48);
  assert.equal(g.run.base,806);
  assert.equal(g.left,Math.ceil(806*(1-100/full)));
  assert.equal(g.run.bossAt,100+Math.ceil(806*(.5-100/full)));
  for(let i=1;i<4;i++)g.add('p'+i,'Player '+i);
  g.step();
  assert.equal(g.total,full);
  assert.equal(g.run.bossAt,Math.ceil(full/2));
});

test('Broodmother clutches reserve both slots at the solo and squad limits',()=>{
  for(const [size,limit] of [[1,48],[4,64]]){
    const {g,p}=setup(size);
    g.wave=22;g.startWave(size);
    const alive=[...g.players.values()];
    const boss={...enemy(100,0,32),kind:'warden',strain:'brood',stage:2,hp:35,yaw:0,charge:.99,rest:0,shock:0};
    g.foes=[boss,...Array.from({length:limit-2},(_,i)=>enemy(101+i,-32,i-30))];
    g.special(boss,alive,p,30);
    assert.equal(g.foes.length,limit-1);
    g.foes.pop();
    Object.assign(boss,{charge:.99,rest:0});
    g.special(boss,alive,p,30);
    assert.equal(g.foes.length,limit);
    assert.equal(boss.clutches,1);
  }
});

test('Late-game assault uses all forest approaches, observes the 64-enemy ceiling and survives wave eight',()=>{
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
    assert.ok(g.foes.length<=64);
    if(n>1500&&n%15===0)g.foes.splice(0,2);
    if(n%50===0)g.events.length=0;
  }
  assert.equal(peak,64);
  assert.equal(gates.size,24);
  assert.ok([...gates].every(q=>q.kind==='gate'&&Math.abs(Math.hypot(q.x,q.z)-49.5)<.01));
});

test('One remaining teammate keeps fighting at the crowd limit with gates down and no roof defenses',()=>{
  const {g}=setup(4);
  const [a,b,c,last]=g.players.values();
  for(const q of [a,b,c])g.downPlayer(q);
  g.foes=Array.from({length:64},(_,i)=>({...enemy(100+i,22+i%8,25+Math.floor(i/8)),order:i}));
  g.timer=-100;g.left=90;g.core.hp=1;g.bars.fill(0);
  g.step();
  assert.equal(g.phase,'wave');assert.equal(g.state().defeat,undefined);
  assert.equal(g.foes.length,64);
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

test('Every endless wave grows and the preview tracks the actual roster before deployment',()=>{
  for(const map of ['fortress','town']){
    const g=new Match('GROW',false,map);
    g.configure({endless:true});
    const leader=g.add('p0','Player 0');
    g.begin(leader.id);
    for(let size=1;size<=4;size++){
      if(size>1)g.add('p'+size,'Player '+size);
      assert.equal(g.players.size,size);
      let previous=0;
      for(let wave=1;wave<=100;wave++){
        g.phase='break';g.wave=wave-1;
        const preview=g.state().pressure.incoming;
        assert.ok(preview>previous);
        g.startWave(size);
        assert.equal(g.total,preview);
        assert.equal(g.state().pressure.incoming,undefined);
        assert.ok(g.hordeLimit()<=64);
        previous=preview;
      }
    }
  }
});

test('Blackpine introduces ranged infected on wave three and alternates Bloom casts from seven',()=>{
  for(const wave of [2,3,6,7,12]){
    const {g}=setup(1);
    g.wave=wave-1;g.startWave(1);
    const seen=[];
    for(let tick=0;tick<80&&g.left;tick++){
      g.foes.length=0;g.next=0;g.step();
      for(const e of g.foes)if(e.kind==='canker')seen.push(!!e.bloom);
    }
    if(wave<3)assert.deepEqual(seen,[]);
    else if(wave<7)assert.ok(seen.length&&!seen.includes(true));
    else assert.deepEqual(seen.slice(0,2),[true,false]);
  }
});
