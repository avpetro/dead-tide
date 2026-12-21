import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT} from '../server/simulation.mjs';

function room(map){
  const game=new Match('TESTER',false,map,false,4);
  const host=game.add('a','Host','repair');
  const friend=game.add('b','Friend','flare');
  game.begin('a');
  return {game,host,friend};
}
function step(game,seconds){
  for(let i=0;i<Math.ceil(seconds/DT);i++)game.step();
}

test('opposite lift seats replicate, permit aiming and firing, and land on the ground',()=>{
  const {game,host,friend}=room('evergreen');
  game.use(host);assert.equal(host.vault,null);
  Object.assign(host,{x:-1.3,z:32});
  Object.assign(friend,{x:1.3,z:-32});
  game.use(host);game.use(friend);
  step(game,4.85);
  for(const p of game.state().players){
    assert.equal(p.vault.lift,true);
    assert.ok(Math.abs(p.z)<.2&&Math.abs(p.y-6.8)<.01);
  }
  const gun=host.loadout.find(c=>c.id===host.gun),before=gun.mag;
  game.act(host,{yaw:Math.PI*2,pitch:-.35,aim:true,fire:true,tap:true,seq:1});
  assert.equal(gun.mag,before-1);
  assert.equal(host.yaw,Math.PI*2);
  step(game,4.6);
  for(const [p,z] of [[host,-32],[friend,32]]){
    assert.equal(p.vault,null);
    assert.ok(Math.abs(p.z-z)<.01);
    assert.equal(p.floor,0);assert.equal(p.y,0);
  }
});

test('infected cut a permanent passage through Eden glass until the match restarts',()=>{
  const {game,host,friend}=room('eden');
  const panels=game.arena.bars.filter(b=>b.glass);
  assert.equal(panels.length,4);
  const panel=panels[0],index=game.arena.bars.indexOf(panel);
  assert.ok(game.solid.ground.includes(panel));
  assert.ok(!game.solid.vaults.includes(panel));
  const sign=Math.sign(panel.x);
  Object.assign(host,{x:panel.x-sign*2,z:panel.z});
  Object.assign(friend,{x:panel.x-sign*3,z:panel.z});
  game.startWave(2);game.next=1000;
  game.addInfected({x:panel.x+sign*.66,z:panel.z,floor:0},host.id,'walker');
  step(game,1.3);
  assert.equal(game.state().bars[index],0);
  assert.ok(!game.solid.ground.includes(panel));
  game.foes=[];
  game.act(host,{item:'kit',yaw:0,pitch:0});
  game.mend(host,new Set());
  assert.equal(game.repair[index],0);
  assert.equal(game.bars[index],0);
  assert.equal(game.bars.filter((hp,i)=>game.arena.bars[i].glass&&hp===100).length,3);
  game.phase='over';
  game.begin('a');
  assert.equal(game.bars[index],100);
});

test('park scenery stays clear of rooms, boarding points and supply machines',()=>{
  for(const id of ['evergreen','eden']){
    const {arena:a}=new Match('TESTER',true,id);
    const footprints=[...a.props,...a.houses,...a.fixed.wings,...a.hall.pieces,...a.bars.filter(b=>b.house==null),
      ...a.fixed.filter(b=>['machine','alarm','vendor'].includes(b.kind))];
    const label=b=>b.name||b.detail||b.kind;
    for(const [i,b] of footprints.entries())for(const q of footprints.slice(i+1)){
      const w=Math.min(b.x1,q.x1)-Math.max(b.x0,q.x0);
      const d=Math.min(b.z1,q.z1)-Math.max(b.z0,q.z0);
      assert.ok(w<=.02||d<=.02,id+' '+label(b)+' overlaps '+label(q));
    }
  }
});
