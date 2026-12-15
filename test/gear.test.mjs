import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {Match,apply} from '../server/simulation.mjs';

const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hooks=registerHooks({
  resolve(id,context,next){
    return Object.hasOwn(modules,id)?{url:'gear:'+id,shortCircuit:true}:next(id,context);
  },
  load(url,context,next){
    return url.startsWith('gear:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,context);
  }
});
const {storeFor}=await import('tide/stores.js');
const {squadShop}=await import('tide/squad-shop.js');
const {gifts,kitLeft}=await import('tide/field-kits.js');
const {stats,guns,traits,traitPower}=await import('tide/shared.js');
const {parts}=await import('tide/attachments.js');
const {sightView,effectiveZoom}=await import('tide/optics.js');
const {tickSupport}=await import('tide/support.js');
hooks.deregister();

function squad(map='ashfield'){
  const game=new Match('TEST34',false,map,false,4);
  const p=game.add('a','A','repair'),q=game.add('b','B','flare');
  game.begin(p.id);
  return {game,p,q};
}
function atPost(g,p){
  const {x,z}=storeFor(g.arena);
  Object.assign(p,{x,z,y:0,floor:0});
}
function activate(g,p){g.act(p,{item:'kit',yaw:0,pitch:0})}

test('all maps offer both mutually exclusive bundles and accept respec only during a break',()=>{
  for(const id of ['ashfield','vesper','blackwater','town','pier']){
    const {game:g,p}=squad(id);
    atPost(g,p);
    const s=g.state(),markup=squadShop(s,s.players[0],false);
    assert.match(markup,/data-field="deal:1:0"/);
    assert.match(markup,/data-field="deal:1:1"/);
    g.buy(p,'deal:2:0');
    assert.equal(p.buys,0);
    g.buy(p,'deal:1:0');
    assert.equal(p.bag.plate,50);
    assert.equal(p.bag.med,1);
    p.points=1000;
    g.buy(p,'deal:1:1');
    assert.equal(p.points,1000);
    assert.equal(p.buys,1);
    g.buy(p,'field:rescue');
    g.startWave(2);
    g.buy(p,'field:flare');
    assert.equal(p.kit,'rescue');
    assert.equal(p.points,1000);
  }
});
test('kits cross the normal input filter and only a successful rescue spends a charge',()=>{
  const {game:g,p,q}=squad();
  p.kit='rescue';g.startWave(2);
  activate(g,p);
  assert.equal(kitLeft(p,g.wave),1);
  q.x=p.x;q.z=p.z;q.hp=0;
  apply(g,p,{seq:1,type:'input',yaw:0,pitch:0,item:'kit'});
  g.step();
  assert.equal(q.hp,55);
  assert.equal(p.rescues,1);
  assert.equal(kitLeft(p,g.wave),0);
  g.age+=1;q.hp=0;activate(g,p);
  assert.equal(q.hp,0);
  g.startWave(2);
  assert.equal(kitLeft(p,g.wave),1);
});
test('a flare activates a longer diversion without consuming ordinary lures',()=>{
  const {game:g,q}=squad();
  g.startWave(2);
  q.bag.lure=2;activate(g,q);
  assert.equal(q.bag.lure,2);
  for(let i=0;i<120&&!g.lures.length;i++)g.step();
  assert.equal(g.lures[0]?.life,14);
  assert.equal(g.lures[0]?.flare,true);
});
test('repair rebuilds broken boards but never closes an unlocked cargo gate',()=>{
  const {game:g,p}=squad('pier');
  g.startWave(2);
  for(const gate of [false,true]){
    const j=g.arena.bars.findIndex(b=>(b.gate!=null)===gate);
    assert.ok(j>=0);
    const b=g.arena.bars[j];
    p.x=b.x+(b.w<b.d?1.5:0);p.z=b.z+(b.w<b.d?0:1.5);
    g.damageBar(j,1000);
    if(gate)g.op.gates|=1<<b.gate;
    p.kitSpent=0;g.age++;activate(g,p);
    assert.equal(g.bars[j],gate?0:100);
  }
  assert.equal(p.repairs,1);
});
test('a paid recall checks both the victim and wave and consumes a single ticket',()=>{
  const {game:g,p,q}=squad();atPost(g,p);
  g.startWave(2);q.hp=0;p.points=1500;
  g.buy(p,'recall:2:1');g.buy(p,'recall:1:0');
  assert.equal(p.points,1500);
  g.buy(p,'recall:1:1');
  assert.equal(q.hp,50);assert.equal(q.x,p.x);
  assert.equal(q.z,p.z);assert.equal(p.points,850);
  q.hp=0;g.buy(p,'recall:1:1');assert.equal(q.hp,0);
  assert.equal(p.rescues,1);
});
test('rare choices lock, gain effects, share assist credits and expire between waves',()=>{
  const {game:g,p,q}=squad();
  g.wave=2;
  assert.deepEqual(gifts(3),['heart','snap']);
  g.buy(p,'gift:0');g.buy(p,'gift:1');g.startWave(2);
  assert.equal(p.gift,'heart');p.hp=60;
  const target={x:p.x,z:p.z,floor:0,hp:50,kind:'walker'};
  const a=p.points,b=q.points;
  g.damage(q,target,10);g.damage(p,target,50);
  assert.equal(p.hp,64);
  assert.equal(p.points-a,30);
  assert.equal(q.points-b,25);
  assert.equal(q.assists,1);
  const s=g.state();assert.equal(s.players[1].assists,1);
  g.startWave(2);assert.equal(p.gift,'');
  g.phase='break';g.wave=5;g.buy(p,'gift:1');g.startWave(2);
  assert.equal(kitLeft(p,6),2);
});
test('sentry boost waits for contact and a battery can re-prime it only once',()=>{
  const {game:g,p,q}=squad();g.startWave(2);p.kit='battery';
  const device={id:7,kind:'sentry',owner:q.id,life:20,pulse:0,boost:5,primed:true,arrive:0,x:p.x,z:p.z,floor:0};
  g.supports=[device];
  const step=n=>{for(let i=0;i<n;i++)tickSupport(g,[p,q])};
  step(45);assert.equal(device.boost,5);
  g.foes=[{x:p.x,z:p.z,floor:0,hp:9999,kind:'walker'}];
  step(220);assert.equal(device.boost,0);
  const life=device.life;
  activate(g,p);assert.equal(device.boost,5);assert.equal(device.life,life+9);
  q.kit='battery';q.x=p.x;q.z=p.z;activate(g,q);
  assert.equal(device.life,life+9);
  assert.equal(kitLeft(q,1),1);
});
test('all twelve roles get true per-slot tradeoffs and fitting any cell preserves inventory',()=>{
  const {game:g,p}=squad();atPost(g,p);
  assert.deepEqual(Object.keys(guns),Object.keys(traits));
  p.points=100000;
  const primaries=Object.keys(guns).filter(id=>!guns[id].special);
  assert.equal(primaries.length,12);
  for(const id of primaries){
    g.buy(p,id);
    const clip=p.inventory[id],sum=clip.mag+clip.stock;
    const base=stats(clip);
    for(const style of ['ion','quick','extended','surge','dense','standard']){
      g.buy(p,'fit:'+id+':magType:'+style);
      assert.equal(clip.magType,style);
      assert.equal(clip.mag+clip.stock,sum);
      const spec=stats(clip);
      assert.ok(clip.mag<=spec.mag&&clip.stock<=spec.stock);
      if(style==='ion')assert.ok(spec.power>base.power&&spec.reload>base.reload&&spec.mag<base.mag);
      if(style==='quick')assert.ok(spec.reload<base.reload&&spec.mag<base.mag);
      if(style==='extended')assert.ok(spec.reload>base.reload&&spec.mag>base.mag);
      if(style==='surge')assert.ok(spec.reload>base.reload&&spec.mag<base.mag&&spec.delay<base.delay);
      if(style==='dense')assert.ok(spec.reload>base.reload&&spec.mag>base.mag&&spec.delay>base.delay);
    }
  }
});

test('all sights and magazines retain per-item ownership across a rack swap',()=>{
  const {game:g,p}=squad();atPost(g,p);
  p.points=20000;g.buy(p,'halo');
  const id=p.gun,clip=p.inventory[id],initial=p.points;
  let cost=0;
  for(let pass=0;pass<2;pass++){
    for(const [key,choices] of Object.entries(parts)){
      assert.equal(Object.keys(choices).length,6);
      for(const [name,part] of Object.entries(choices)){
        g.buy(p,'fit:'+id+':'+key+':'+name);
        assert.equal(clip[key]||'standard',name);
        if(pass===0)cost+=part.cost;
      }
    }
    assert.equal(p.points,initial-cost);
    g.buy(p,'spark');g.buy(p,id);
    assert.equal(p.inventory[id],clip);
    assert.equal(clip.sight,'prism');
    assert.equal(clip.magType,'dense');
  }
  assert.equal(effectiveZoom(4,'arc'),0);
  assert.equal(effectiveZoom(2,'prism'),3);
  assert.equal(sightView(stats(clip),1,'prism').zoom,3);
});

test('specialist bonuses are target-specific, work across the squad and expire',()=>{
  const e={},other={};
  const hit=(gun,time,target=e,speed=0)=>traitPower({gun,speed},target,{power:100},time);
  assert.equal(hit('pulse',1),100);
  assert.equal(hit('pulse',1,e,3),125);
  assert.equal(hit('echo',1),100);
  assert.equal(hit('echo',2),135);
  assert.equal(hit('echo',2,other),100);
  assert.equal(hit('echo',4),100);
  assert.equal(hit('nova',1),100);
  assert.equal(hit('nova',1,{burn:{left:1}}),140);
  assert.equal(hit('nova',1,{chillUntil:2}),140);
  assert.equal(hit('halo',6),100);
  assert.equal(hit('pulse',7),120);
  assert.equal(hit('pulse',7,other),100);
  assert.equal(hit('pulse',10),100);
});
