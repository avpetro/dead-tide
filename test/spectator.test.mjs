import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT,apply} from '../server/simulation.mjs';
import {Spectator,cycleKey,spectatorLook,resetLifeControls,recovery} from '../src/tide/spectator.js';

function match(size=4){
  const room=new Match('FOLLOW',false,'town',false,4);
  for(let i=1;i<=size;i++)room.add(i,'Player '+i,'repair');
  room.begin(1);room.timer=0;room.step();room.next=30;
  return room;
}
function down(room,id){
  const p=room.players.get(id);
  p.grace=0;room.hit(p,p,1000);
  assert.equal(p.hp,0);
  return p;
}
const survivor=(s,id)=>s.players.find(q=>q.id===id);

for(const [label,id,dedicated] of [['host',1,false],['guest',3,false],['server host',1,true]]){
  test(label+' can follow living teammates, auto-switch and return on wave clear',()=>{
    const room=match(),camera=new Spectator();
    room.dedicated=dedicated;
    const me=down(room,id),others=[1,2,3,4].filter(n=>n!==id);
    let s=room.state();
    assert.equal(camera.select(s,me).id,others[0]);
    assert.equal(camera.select(s,me,cycleKey('ArrowLeft')).id,others[2]);
    assert.equal(camera.select(s,me,cycleKey('KeyJ')).id,others[0]);
    assert.equal(camera.select(s,me,cycleKey('ArrowRight')).id,others[1]);
    down(room,others[1]);
    s=room.state();
    assert.equal(camera.select(s,me).id,others[2]);
    room.remove(others[2]);s=room.state();
    assert.equal(camera.select(s,me).id,others[0]);
    assert.equal(camera.select(s,me,1).id,others[0]);
    assert.match(recovery(s,me),/wave clear/);
    room.foes=[];room.left=0;room.step();
    s=room.state();
    assert.equal(s.phase,'break');assert.equal(me.hp,100);
    assert.equal(camera.select(s,me),me);assert.equal(camera.id,null);
    assert.equal(recovery(s,me),'');
  });
}

test('read-only feed tracks aim, suppresses local actions, and keeps help on the downed body',()=>{
  const room=match(2),camera=new Spectator(),me=down(room,2),target=room.players.get(1);
  const origin={x:target.x,z:target.z};
  apply(room,target,{type:'input',seq:1,yaw:.73,pitch:-.12,aim:true});
  apply(room,me,{type:'input',seq:1,yaw:1,fire:true,jump:true,load:true,f:1});
  assert.equal(me.queue.length,0);
  room.step();
  const s=room.state();
  const live=camera.select(s,survivor(s,2));
  assert.equal(live.aim,true);
  const ctrl={cameraFov:70,cameraMotion:.7,yaw:2,fire:true,tap:true,load:true,item:'kit',jump:true,sprint:true};
  const look=spectatorLook(ctrl,live,me,true);
  assert.equal(look.aim,true);assert.equal(look.yaw,live.yaw);assert.equal(look.fire,false);
  assert.equal(look.load,undefined);assert.equal(look.board,true);assert.equal(look.cameraFov,70);
  assert.equal(ctrl.yaw,2);assert.equal(ctrl.fire,true);
  apply(room,me,{type:'mark'});
  assert.equal(room.signals[0].slot,me.slot);assert.equal(room.signals[0].label,'Revive');
  assert.deepEqual({x:target.x,z:target.z},origin);
  resetLifeControls(ctrl,me);
  for(const field of ['fire','tap','load','jump','sprint','item','slot','aim','buy'])assert.ok(!ctrl[field]);
  assert.equal(ctrl.yaw,me.yaw);assert.equal(ctrl.cameraMotion,.7);
});

test('self-revive, last survivor and squad wipe use the authoritative clock',()=>{
  const room=match(2),camera=new Spectator(),me=down(room,1);
  me.bag.life=1;
  assert.equal(camera.select(room.state(),me).id,2);
  down(room,2);
  for(let i=0;i<Math.round(2/DT)-1;i++)room.step();
  let s=room.state();
  assert.equal(s.phase,'wave');assert.equal(me.hp,0);
  assert.equal(camera.select(s,me),me);assert.equal(camera.id,null);
  assert.match(recovery(s,me),/0\.1s/);
  room.step();s=room.state();
  assert.equal(me.hp,60);assert.equal(recovery(s,me),'');
  down(room,1);room.step();s=room.state();
  assert.equal(s.phase,'over');assert.equal(recovery(s,me),'');
});

test('a rescue returns control immediately, even before the wave ends',()=>{
  const room=match(2),me=down(room,1),other=room.players.get(2),camera=new Spectator();
  Object.assign(other,{x:me.x+.6,z:me.z,floor:me.floor});
  for(let i=0;i<15;i++){
    apply(room,other,{type:'input',seq:i+1,use:true});room.step();
  }
  assert.match(recovery(room.state(),me),/Being revived/);
  assert.equal(camera.select(room.state(),me).id,other.id);
  for(let i=15;i<70&&!me.hp;i++){
    apply(room,other,{type:'input',seq:i+1,use:true});room.step();
  }
  assert.equal(me.hp,80);assert.equal(room.phase,'wave');assert.equal(camera.select(room.state(),me),me);
});

test('camera smooths wrapped angles without changing a snapshot, cuts on blocked paths and swaps',()=>{
  const camera=new Spectator();
  const q=Object.freeze({id:2,hp:80,yaw:Math.PI-.02,pitch:0,x:0,y:0,z:0,floor:0,crouch:0});
  const next=Object.freeze({...q,yaw:-Math.PI+.02,x:.65,crouch:1});
  camera.frame(q,1/60,()=>true);
  const view=camera.frame(next,1/60,()=>true);
  assert.ok(view.x>0&&view.x<.65);assert.ok(view.crouch>0&&view.crouch<1);
  assert.ok(Math.abs(view.yaw)>3.1);
  assert.equal(q.x,0);assert.equal(next.crouch,1);
  assert.equal(camera.frame(q,1/60,()=>false).x,0);
  assert.equal(camera.frame({...next,id:3},1/60,()=>true).x,.65);
  assert.equal(camera.frame({...next,id:3,x:11},1/60,()=>true).x,11);
});
