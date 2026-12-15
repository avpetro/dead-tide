import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,directFrame,restoreFrame,encodeHorde} from '../server/simulation.mjs';
import {compactPacket,readPacket,roomSnapshot} from '../src/tide/wire.js';

const json=v=>JSON.parse(JSON.stringify(v));
function snapshot(frame,enemies){
  return {type:'state',frame,age:frame/40,round:1,phase:'wave',players:[{id:'a',ack:frame}],
    enemies,events:[{id:1,type:'assist',post:4}]};
}
test('motion packets retain precision, order, effects and actor identity through spawn and despawn',()=>{
  const actor=i=>[i,'runner',-23.875,47,0,-3.1,2.33,0,0,.999,undefined];
  const base=snapshot(10,[1,2,3,4,5,6,7,8].map(actor));
  const old=json(base);
  const next=snapshot(14,[actor(1),actor(4),actor(2),actor(5),actor(6),actor(7),actor(9)]);
  Object.assign(next.enemies[0],{2:-24.002,3:48,5:3.141,6:3,9:.012});
  next.enemies[1].push(3);
  next.enemies[3][10]=-.942;
  next.enemies[4][9]=undefined;
  next.enemies[5][5]=.112345;
  const packet=compactPacket(directFrame(base,next,200,true),base,next);
  assert.ok(packet instanceof ArrayBuffer);
  const delta=readPacket(packet,old);
  assert.deepEqual(restoreFrame(old,delta),json(next));
  assert.deepEqual(json(base),old);
  assert.throws(()=>readPacket(packet.slice(0,5),old));
  const stale={...old,frame:8};
  assert.equal(restoreFrame(stale,readPacket(packet,stale)),null);
});

test('1,500 actors survive full and compact packets plus a checkpoint with the same precision as solo',()=>{
  const g=new Match('PACKET',false,'fortress');
  g.configure({swarm:{amount:1500,density:1500}});
  g.begin(g.add('a','Scout').id);
  g.wave=1;g.startWave(1);g.next=0;
  let base,client;
  for(const frame of [1,2,6,10,14,200]){
    g.step();
    const s=g.state(true);s.round=1;s.frame=frame;
    assert.equal(s.enemies.length,1500);
    assert.deepEqual(s.enemies,encodeHorde(g.state().enemies));
    const world=roomSnapshot(s,s.enemies);
    const msg=directFrame(base,world,200,true);
    const packet=compactPacket(msg,base,world);
    if(frame===2)assert.ok(packet.byteLength<JSON.stringify(directFrame(base,world)).length/2);
    client=restoreFrame(client,readPacket(packet,client));
    assert.deepEqual(client,json(world));
    base=world;
  }
  const copy=Match.restore(structuredClone(g.checkpoint()));
  assert.equal(copy.foes.length,1500);
  assert.deepEqual(copy.state(true).enemies,g.state(true).enemies);
});
