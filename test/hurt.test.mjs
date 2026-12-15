import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hitEdge,hurtOpacity} from '../src/tide/hurt.js';

test('Damage splashes face the source relative to the camera, including when facing west',()=>{
  const p={x:4,z:6,yaw:0};
  assert.deepEqual(hitEdge(p,{x:4,z:4}),[.5,0]);
  assert.deepEqual(hitEdge(p,{x:4,z:7}),[.5,1]);
  assert.deepEqual(hitEdge(p,{x:5,z:6}),[1,.5]);
  assert.deepEqual(hitEdge(p,{x:3,z:6}),[0,.5]);
  p.yaw=Math.PI/2;
  const [x,y]=hitEdge(p,{x:3,z:6});
  assert.ok(Math.abs(x-.5)<.0001&&y===0);
  assert.deepEqual(hitEdge(p,p),[.5,1]);
});

test('Impact stays readable, fades, and clears on recovery or a spectator transition',()=>{
  assert.equal(hurtOpacity(79,150),1);
  assert.ok(hurtOpacity(79,780)>.5);
  assert.equal(hurtOpacity(79,1450),0);
  assert.ok(hurtOpacity(12,5000)>hurtOpacity(28,5000));
  assert.equal(hurtOpacity(100,5000),0);
  assert.equal(hurtOpacity(0,15),0);
});
