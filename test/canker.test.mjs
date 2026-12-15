import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT} from '../server/simulation.mjs';

function station(wave=3,protectGenerator=true){
  const g=new Match('CANKER',false,'fortress');
  g.configure({protectGenerator});
  const p=g.add('a','Scout');
  g.begin(p.id);
  p.points=10000;p.grace=0;
  g.wave=wave-1;g.startWave(1);g.next=999;
  return g;
}
function add(g,x=-6.6,z=-47,bloom=false){
  const e={id:++g.uid,kind:'canker',order:1,x,z,floor:0,pace:2.65,hp:310,max:310,
    cool:0,repath:0,speed:0,hurt:0,attack:0,yaw:0,bloom};
  g.foes.push(e);
  return e;
}
function use(g,i,kind){
  const p=g.players.get('a');
  const {x,z,floor}=p;
  Object.assign(p,i===0?{x:-6.6,z:-12,floor:8.04}:{x:-6.5,z:-26,floor:0});
  g.interact(p,{choice:'keep:'+i+':'+kind});
  Object.assign(p,{x,z,floor});
  return g.keep.units[i];
}
function until(g,age){
  const ticks=Math.ceil((age-g.age-1e-6)/DT);
  for(let i=0;i<ticks;i++)g.step();
}
const cue=(g,action)=>g.events.filter(e=>e.type==='acid'&&e.action===action);

test('A Canker targets the sentry before the fence. Two restarts preserve a single telegraph and a single impact',()=>{
  let g=station();
  use(g,0,'sentry');use(g,9,'fence');
  const e=add(g);
  g.step();
  assert.equal(e.act,'spit');
  const [shot]=g.state().keep.acid;
  assert.equal(shot.kind,'sentry');
  assert.equal(shot.post,0);
  assert.equal(shot.id,e.id);
  assert.ok(shot.release-g.age>=1.54&&shot.impact-shot.release>1);
  assert.ok(!('unit' in shot));
  until(g,.8);
  assert.ok(e.wind>.45&&e.wind<.55);
  g=Match.restore(structuredClone(g.checkpoint()));
  assert.deepEqual(g.state().keep.acid,[shot]);
  until(g,shot.release);
  assert.equal(cue(g,'release').length,1);
  assert.equal(g.keep.units[0].hp,220);
  g=Match.restore(structuredClone(g.checkpoint()));
  g.damage(g.players.get('a'),g.foes[0],999);
  until(g,shot.impact+.1);
  assert.equal(cue(g,'impact').length,1);
  assert.equal(g.keep.units[0].hp,187);
  assert.equal(g.keep.units[9].hp,160);
  assert.equal(g.state().keep.acid,undefined);
});

test('A lethal hit or critical interrupt cancels an unreleased shot. Rebuilt posts do not inherit old targets',()=>{
  for(const reason of ['kill','critical','replace']){
    const g=station(),p=g.players.get('a');
    const unit=use(g,0,'sentry'),e=add(g);
    until(g,.5);
    assert.ok(e.spit);
    if(reason==='replace'){
      until(g,1.8);
      use(g,0,'remove');use(g,0,'sentry');
      assert.notEqual(unit,g.keep.units[0]);
    }else g.damage(p,e,reason==='kill'?999:10,true);
    until(g,3.32);
    assert.equal(cue(g,'cancel').length,1);
    assert.equal(cue(g,'impact').length,0);
    assert.equal(g.keep.units[0].hp,220);
  }
});

test('Dodge the locked spot. A Bloom Canker gives more warning and splashes a wider area',()=>{
  for(const [bloom,offset,hit] of [[false,0,true],[false,2.5,false],[true,2.5,true],[true,4,false]]){
    const g=station(bloom?7:3,false),p=g.players.get('a');
    Object.assign(p,{x:-6.6,z:-29});
    add(g,-6.6,-42,bloom);
    g.step();
    const [shot]=g.state().keep.acid;
    assert.equal(shot.kind,'player');
    assert.equal(shot.prey,p.id);
    assert.equal(shot.wide,bloom);
    assert.equal(shot.release-g.age,bloom?1.9:1.55);
    p.x+=offset;
    until(g,shot.impact+.1);
    assert.equal(p.hp<100,hit);
    assert.equal(cue(g,'impact').length,1);
    assert.equal(cue(g,'aim').length,0,'cooldown prevents follow-up');
  }
});

test('Canker sight lines respect closed bridges and solid floors. Only an enabled generator raises the alarm',()=>{
  for(const mode of ['open','closed','off','roof','closing']){
    let g=station(3,mode!=='off');
    Object.assign(g.players.get('a'),{x:7,z:5});
    add(g,0,-16);
    if(mode==='closed')g.bars.fill(100);
    if(mode==='roof')Object.assign(g.foes[0],{z:-10,floor:8.04});
    g=Match.restore(structuredClone(g.checkpoint()));
    g.step();
    if(mode==='off'){assert.equal(g.state().keep.acid[0].kind,'player');continue}
    if(mode==='closed'||mode==='roof'){
      assert.equal(g.state().keep.acid,undefined);
      continue;
    }
    const [shot]=g.state().keep.acid;
    assert.equal(shot.kind,'core');
    until(g,shot.release+.05);
    if(mode==='closing'){
      g.bars.fill(100);
      g=Match.restore(structuredClone(g.checkpoint()));
    }
    until(g,shot.impact+.1);
    assert.equal(g.core.hp,mode==='open'?977:1000);
    assert.equal(g.events.filter(e=>e.type==='breachCore').length,mode==='open'?1:0);
  }
});

test('No early volleys or wire attrition. Destroyed upgraded fences retain the paid tier',()=>{
  const early=station(2);
  use(early,0,'sentry');add(early);early.step();
  assert.equal(early.state().keep.acid,undefined);
  const g=station();
  use(g,9,'wire');add(g);g.step();
  assert.equal(g.state().keep.acid,undefined);
  use(g,9,'remove');use(g,9,'fence');
  const u=use(g,9,'upgrade1-fence');
  u.hp=10;
  until(g,1);
  assert.equal(g.state().keep.acid[0].kind,'fence');
  until(g,4);
  assert.equal(g.keep.units[9],null);
  assert.deepEqual(g.keep.rebuild.get(9),{kind:'fence',level:1});
  assert.ok(g.events.some(e=>e.type==='build'&&e.action==='destroy'&&e.post===9));
});
