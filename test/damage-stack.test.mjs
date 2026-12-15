import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {Match,DT} from '../server/simulation.mjs';
import {storeFor} from '../src/tide/stores.js';

// Compare the server's actual hit events against the client's rated damage.
const hook=registerHooks({
  resolve(id,ctx,next){
    return id.startsWith('tide/')?{url:new URL('../src/'+id,import.meta.url).href,shortCircuit:true}:next(id,ctx);
  }
});
const {stats,guns,forgeCosts,boostedDamage,traitPower}=await import('tide/shared.js');
const {keepSites}=await import('tide/keep-sites.js');
const {tickKeep}=await import('tide/keep.js');
hook.deregister();

function room(map='fortress'){
  const g=new Match('BONUS',false,map),p=g.add('host','Host'),q=g.add('guest','Guest');
  g.begin(p.id);p.points=15000;
  return {g,p,q};
}
function pickup(g,p,kind){
  g.items.push({id:++g.uid,kind,x:p.x,z:p.z,floor:p.floor,life:19});
  g.step();
}
function hit(g,p,extra={}){
  const foe={id:++g.uid,kind:'walker',x:0,z:2.5,floor:0,hp:2000,max:2000,...extra};
  g.foes=[foe];
  Object.assign(p,{x:0,z:4.5,floor:0});
  const before=foe.hp;
  g.act(p,{fire:true,tap:true,seq:1,yaw:0,pitch:-.28});
  g.foes=[];
  const shot=g.events.at(-1);
  assert.ok(shot?.type==='shot'&&shot.hit&&!shot.critical);
  assert.equal(shot.damage,Math.round(before-foe.hp));
  return shot.damage;
}

test('each tier raises damage for all primary variants and keeps every earlier upgrade',()=>{
  const ticks=g=>Math.ceil((g.delay-.0001)/DT);
  for(const [id,gun] of Object.entries(guns)){
    if(gun.special)continue;
    for(const magType of ['standard','quick','extended','ion','surge','dense']){
      let previous=stats({id,magType});
      for(let level=1;level<=forgeCosts.length;level++){
        const current=stats({id,level,magType});
        assert.ok(current.power>previous.power*1.2,id+' '+magType+' '+level);
        assert.ok(current.reload<=previous.reload&&current.mag>=previous.mag&&current.stock>=previous.stock);
        assert.ok(level===3?ticks(current)<ticks(previous):ticks(current)<=ticks(previous),id+' '+magType);
        assert.equal(boostedDamage(current.power,{surge:2}),2*current.power);
        previous=current;
      }
    }
  }
});

test('five roof deliveries upgrade the intended primary, stack with Ion and survive rack changes',()=>{
  const {g,p,q}=room();
  const desk=storeFor(g.arena),drop=keepSites().find(q=>q.type==='drop');
  const atDesk=()=>Object.assign(p,{x:desk.x,z:desk.z,floor:0});
  assert.equal(hit(g,p),38);
  for(const [index,cost] of forgeCosts.entries()){
    atDesk();
    const cash=p.points;
    g.buy(p,'forge');g.buy(p,'forge');
    assert.equal(p.points,cash-cost);
    if(index===0)g.buy(p,'fit:spark:magType:ion');
    assert.equal(p.inventory.spark.level,index);
    g.buy(p,'ripper');
    g.age=p.shipment.at;tickKeep(g);
    Object.assign(p,{x:drop.x,z:drop.z,floor:drop.floor});
    g.interact(p,{choice:'keep:'+drop.index+':collect'});
    assert.equal(g.events.findLast(e=>e.type==='forged')?.gun,'spark');
    assert.equal(p.inventory.ripper.level,0);
    atDesk();g.buy(p,'spark');
    for(let n=0;n<10;n++)g.step();
    const clip=g.state().players[0].loadout.find(c=>c.id==='spark');
    assert.equal(clip.level,index+1);
    assert.equal(clip.magType,'ion');
    const expected=[64,82,104,137,182][index];
    assert.equal(stats(clip).power,expected);
    assert.equal(hit(g,p),expected);
  }
  g.age++;pickup(g,q,'surge');
  assert.equal(hit(g,p),364);
  g.age++;
  assert.equal(hit(g,p,{haloUntil:g.age+2}),437);
  assert.equal(hit(g,q),76);
  atDesk();const cash=p.points;g.buy(p,'forge');
  assert.equal(p.points,cash);
  g.age++;p.hp=35;
  assert.equal(hit(g,p),491);
});

test('shared pickups extend through resupply and expire exactly on the wave clock',()=>{
  const {g,p,q}=room();
  pickup(g,p,'surge');pickup(g,q,'freeze');
  const saved=g.state();
  assert.deepEqual(saved.buffs,{surge:20,freeze:9});
  for(let j=0;j<200;j++)g.step();
  assert.equal(g.phase,'break');
  assert.deepEqual(g.buffs,saved.buffs);
  g.startWave(2);g.next=1000;
  for(let j=0;j<2/DT;j++)g.step();
  assert.deepEqual(g.buffs,{surge:18,freeze:7});
  pickup(g,q,'surge');pickup(g,p,'freeze');
  assert.deepEqual(g.buffs,{surge:37.95,freeze:15.95});
  assert.deepEqual(saved.buffs,{surge:20,freeze:9});
  g.left=0;g.step();
  assert.equal(g.phase,'break');
  for(let j=0;j<3;j++){pickup(g,p,'surge');pickup(g,q,'freeze')}
  assert.deepEqual(g.buffs,{surge:60,freeze:27});
  g.startWave(2);g.next=1000;
  for(let j=0;j<60/DT;j++)g.step();
  assert.deepEqual(g.buffs,{surge:0,freeze:0});
  assert.equal(hit(g,p),38);
});

test('Kestrel recognizes a squad freeze and field slowdown, without counting both twice',()=>{
  const p={gun:'nova'},spec={power:100};
  assert.equal(traitPower(p,{},spec,1,{freeze:1}),140);
  assert.equal(traitPower(p,{slowUntil:2},spec,1,{}),140);
  assert.equal(traitPower(p,{slowUntil:2,chillUntil:3},spec,1,{freeze:1}),140);
  assert.equal(traitPower(p,{slowUntil:2,chillUntil:3},spec,4,{freeze:0}),100);
});

test('district purchases follow the item through a saved kit and a return to the rack',()=>{
  const {g,p}=room('ashfield');
  const {x,z}=storeFor(g.arena);
  Object.assign(p,{x,z});
  g.buy(p,'fit:spark:magType:ion');
  for(let level=1;level<=3;level++){
    g.buy(p,'forge');
    const e=g.events.at(-1);
    assert.deepEqual([e.type,e.gun,e.level],['forged','spark',level]);
  }
  g.buy(p,'kit:breaker,ripper,-');
  assert.equal(p.gun,'breaker');
  assert.equal(g.state().players[0].storedMags.spark,'ion');
  g.buy(p,'spark');
  for(let j=0;j<10;j++)g.step();
  assert.equal(p.inventory.spark.level,3);
  assert.equal(p.inventory.spark.magType,'ion');
  pickup(g,p,'surge');
  assert.equal(hit(g,p),208);
});

test('lighting the hotel and marsh contracts extend existing boosts instead of shortening them',()=>{
  for(const [map,kind,carry,seconds,gain] of [['vesper','surge',33,6,15],['blackwater','freeze',17,5,7]]){
    const {g,p}=room(map);
    // Use the weekly contract branch and leave the wave clear for the timer.
    g.holdRoute=null;g.wave=1;
    g.startWave(2);g.next=1000;
    g.buffs[kind]=carry;
    Object.assign(p,g.arena.mission.nodes[0]);
    for(let j=0;j<seconds/DT;j++)g.step();
    assert.equal(g.op.done,1);
    assert.equal(g.buffs[kind],carry-seconds+gain);
  }
});
