import test from 'node:test';
import assert from 'node:assert/strict';
import {ChestRig,cameraFov} from '../src/tide/chest-rig.js';
import {createCameraPass,projectLens,lensFov} from '../src/tide/camera.js';

const player=Object.freeze({id:'me',hp:100,x:1,y:0,z:-2,floor:4,speed:0});
const look=Object.freeze({yaw:0,pitch:0});
const close=(a,b,tolerance=1e-9)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b}`);
const tick=(rig,p=player,c=look,dt=1/60)=>rig.update(p,c,dt,0,1,0,0);

test('tags invert the scene lens through the full frame, without altering depth',()=>{
  for(const k of [0,.042,.082,.097]){
    for(const x of [-1,-.38,0,.9,1])for(const y of [-1,-.31,0,.66,1]){
      const scale=(1+k*(x*x+y*y))/(1+2*k);
      const pos=projectLens({x:x*scale,y:y*scale,z:.3},k);
      close(pos.x,x);close(pos.y,y);close(pos.z,.3);
    }
  }
});

test('the selected center magnification is independent of lens curvature and FOV',()=>{
  const tan=angle=>Math.tan(angle*Math.PI/360);
  for(const degrees of [58,68,81,89])for(const zoom of [1,1.35,2,4]){
    for(const k of [0,.097]){
      const output=tan(lensFov(cameraFov(degrees,zoom),k))/(1+2*k);
      close(output,tan(degrees)/zoom);
    }
  }
});

test('steady and zero motion both preserve stance and jump height on a roof',()=>{
  for(const settings of [{steady:true},{cameraMotion:0}]){
    const rig=new ChestRig();
    const c=Object.freeze({yaw:.74,pitch:-.18,...settings});
    for(const crouch of [0,.3,.7,1]){
      const p=Object.freeze({...player,y:.56,vy:4,vx:4,speed:4,crouch});
      const view=rig.update(p,c,1/60,0,1,.6,.1);
      close(view.y,p.floor+p.y+1.6-.58*crouch);
      close(view.x,p.x);close(view.z,p.z);
      close(view.pitch,c.pitch);close(view.yaw,c.yaw);close(view.roll,0);
    }
  }
});

test('view direction is immediate on a fast turn and wraps smoothly at ±π',()=>{
  const rig=new ChestRig();
  tick(rig,player,{...look,yaw:-Math.PI+.001});
  const body=tick(rig,player,{...look,yaw:Math.PI-.001});
  assert.ok(body.turn>0&&body.turn<.02);
  close(body.yaw,Math.PI-.001);
  for(const yaw of [1,-.1,-2,3]){
    const c={yaw,pitch:yaw/4};
    const ads=rig.update({...player,speed:7.5,vx:7.5},c,1/30,1,4,0,.8);
    close(ads.yaw,yaw);close(ads.pitch,c.pitch);close(ads.roll,0);
    close(ads.x,player.x);close(ads.z,player.z);close(ads.y,player.floor+1.6);
  }
});

test('sprint eases out in the air and touchdown is a single, frame-independent spring',()=>{
  const results=[];
  for(const hz of [30,60,120]){
    const rig=new ChestRig(),dt=1/hz;
    const sprint={...player,speed:7.8,vz:-7.8};
    for(let i=0;i<hz;i++){
      const body=tick(rig,sprint,look,dt);
      close(body.y,player.floor+1.6,.08);
      assert.ok(Math.abs(body.roll)<.03);
    }
    assert.ok(rig.rush>.99);
    for(let i=0;i<hz/2;i++)tick(rig,{...sprint,y:1,vy:-10},look,dt);
    assert.ok(rig.rush<.02);
    const first=tick(rig,player,look,dt);
    assert.ok(first.landing>0);
    const v=rig.contactSpeed;
    rig.land(1);
    close(rig.contactSpeed,v);
    for(let i=1;i<hz/10;i++)tick(rig,player,look,dt);
    results.push(rig.contact);
    for(let i=0;i<hz;i++)tick(rig,player,look,dt);
    close(rig.contact,0,.0001);
  }
  assert.ok(results[0]<-.05);
  for(const d of results)close(d,results[0]);
});

test('renderer without float targets skips all optional postprocessing',()=>{
  const pass=createCameraPass({}, {extensions:{has:()=>false}});
  assert.equal(pass.available,false);
  pass.begin();pass.end();pass.reset();
});
