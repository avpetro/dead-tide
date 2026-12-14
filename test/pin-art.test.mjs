import test from 'node:test';
import assert from 'node:assert/strict';
import {pinView} from '../src/tide/camera.js';
import {ChestRig} from '../src/tide/chest-rig.js';

const p=Object.freeze({id:3,x:4,z:-3,hp:80,speed:0,floor:8.04});
const look=Object.freeze({yaw:Math.PI-.04,pitch:-.12,steady:true});

test('the fallen camera faces the captor, remains inside the body and restores aim on rescue',()=>{
  const rig=new ChestRig();
  for(const yaw of [0,1.75,-1.41,Math.PI-.01]){
    const v=rig.update(p,look,1/60,0,1,0,0);
    pinView(v,p,{yaw},1,0,3,.3);
    const dx=p.x-.58*Math.sin(yaw)-v.x,dz=p.z-.58*Math.cos(yaw)-v.z;
    assert.ok(Math.hypot(p.x-v.x,p.z-v.z)<.32);
    assert.ok(v.y>p.floor+.15&&v.y<p.floor+.31);
    assert.ok(Math.abs(dx*Math.cos(v.yaw)-dz*Math.sin(v.yaw))<1e-9);
    assert.ok(dx*Math.sin(v.yaw)+dz*Math.cos(v.yaw)<0);
    assert.equal(v.roll,0);
    assert.ok(v.pitch>.8);
    const released=rig.update(p,look,1/60,0,1,0,0);
    assert.equal(released.yaw,look.yaw);
    assert.equal(released.pitch,look.pitch);
    assert.equal(released.y,p.floor+1.6);
  }
});

test('the knockdown turns by the short arc across the heading seam',()=>{
  const v=new ChestRig().update(p,look,1/60,0,1,0,0);
  pinView(v,p,{yaw:-Math.PI+.04},.5,1,3,.05);
  assert.ok(Math.abs(v.yaw-Math.PI)<1e-9);
  assert.ok(v.y<p.floor+1.6&&v.y>p.floor+.24);
});
