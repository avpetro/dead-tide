import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const hook=registerHooks({
  resolve(id,ctx,next){
    return id.startsWith('tide/')?{url:new URL('../src/'+id,import.meta.url).href,shortCircuit:true}:next(id,ctx);
  }
});
const {remotePose}=await import('tide/remote-motion.js');
const {GuestCamera}=await import('tide/smoothing.js');
hook.deregister();

const open={fixed:[],bars:[]};
const create=()=>({root:{position:{x:0,z:0,y:0}},dead:0});
const person=(x,vx=6)=>({x,z:0,floor:0,y:0,hp:100,speed:Math.abs(vx),vx,vz:0});
const wall=x=>({x0:x,x1:x+.15,z0:-1,z1:1});

// Drive a 40 Hz server against independent variable-rate displays. Snapshot
// arrivals are ordered, including bursts arriving within one display frame.
function replay(hz,profile,player){
  const a=create(),pos=a.root.position;
  let seed=144;
  const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  let packet=0,index=0,time=0,age=0,pose=0,previous=-30;
  let count=0,squaredError=0,squaredSpeedError=0;
  for(let j=1;time<10;j++){
    const dt=(1+Math.sin(11.6*j)*.12)/hz;
    time+=dt;
    while(packet<=time){
      age=index++*.025;
      const delay=profile==='bursts'?(index%12===3?.115:rand()*.012):
        profile==='batches'?(index%5===1?.135:.005):rand()*.027;
      packet=Math.max(packet,index*.025+delay);
    }
    const p=player?person(age*6-30):{x:age*6-30,z:0,floor:0,speed:6};
    const now=remotePose(a,Object.freeze(p),{age,bars:[]},dt,open);
    assert.ok(now>=pose&&now<=age+.14,'bounded, monotonic animation time');
    pose=now;
    if(time>.4){
      const speed=(pos.x-previous)/dt;
      assert.ok(speed>=0,'no backward frames on a steady run');
      squaredError+=(time*6-30-pos.x)**2;
      squaredSpeedError+=(speed-6)**2;
      count++;
    }
    previous=pos.x;
  }
  return {position:Math.sqrt(squaredError/count),speed:Math.sqrt(squaredSpeedError/count)};
}
for(const player of [true,false]){
  test((player?'teammate':'infected')+' motion remains smooth at 30, 60 and 144 Hz during jitter and bursts',()=>{
    for(const hz of [30,60,144])for(const profile of ['jitter','bursts','batches']){
      const {position,speed}=replay(hz,profile,player);
      assert.ok(position<(profile==='batches'?.3:.1),profile+' rms tracking error '+position+' m at '+hz+' Hz');
      assert.ok(speed<(profile==='jitter'?.12:.22),profile+' rms speed error '+speed+' m/s at '+hz+' Hz');
    }
  });
}

test('skipped and batched ground inputs keep the observed teammate running at a steady speed',()=>{
  const a=create();
  let speedError=0,last=0;
  for(let i=0;i<160;i++){
    const age=i*.025;
    const p=person(6*(age-(i%7===4?.025:0)));
    remotePose(a,p,{age,bars:[]},.025,open);
    const x=a.root.position.x;
    if(i>10)speedError=Math.max(speedError,Math.abs((x-last)/.025-6));
    last=x;
  }
  assert.ok(speedError<2.25,'worst speed error '+speedError+' m/s');
});

test('a frozen stream comes to a bounded stop, then resumes exactly on a reconnect',()=>{
  const a=create();
  for(let i=0;i<=10;i++)remotePose(a,person(.2*i,8),{age:.025*i,bars:[]},.025,open);
  for(let i=0;i<150;i++)remotePose(a,person(2,8),{age:.25,bars:[]},.01,open);
  assert.ok(a.root.position.x>2&&a.root.position.x<=2.82);
  assert.equal(a.remote.gait,0);
  remotePose(a,person(2.2),{age:.275,bars:[]},.01,open);
  assert.equal(a.root.position.x,2.2);
  remotePose(a,{...person(-8),floor:8.04},{age:.3,bars:[]},.01,open);
  assert.deepEqual(a.root.position,{x:-8,z:0,y:8.04});
  remotePose(a,{...person(-8.2),floor:8.04,hp:0},{age:.325,bars:[]},.01,open);
  assert.equal(a.root.position.x,-8.2);
});

test('coasting stops before walls and intact boards, then responds to a breach',()=>{
  for(const boards of [false,true]){
    const a=create(),w=wall(.81),g={fixed:boards?[]:[w],bars:boards?[w]:[]};
    const advance=(i)=>remotePose(a,person(.4),{age:.05,bars:[i]},.01,g);
    remotePose(a,person(.1),{age:0,bars:[100]},.01,g);
    for(let i=0;i<12;i++)advance(100);
    assert.ok(a.root.position.x<=.631,'crossed solid object');
    g.fixed=[];
    for(let i=0;i<10;i++)advance(0);
    assert.ok(a.root.position.x>.81,'stuck at old collision geometry');
  }
});

test('climbs do not coast, guest camera input stays immediate and a blocked correction cuts',()=>{
  const a=create(),p=person(1),q=person(1.1);
  remotePose(a,p,{age:0,bars:[]},.025,open);
  for(let i=0;i<12;i++)remotePose(a,{...q,vault:{}},{age:.025,bars:[]},.025,open);
  assert.ok(a.root.position.x<=q.x);
  const camera=new GuestCamera();
  const mine=Object.freeze({...q,id:7,yaw:2});
  camera.reconcile({...p,id:7},mine);
  assert.equal(camera.view(mine,.02,()=>true).yaw,2);
  assert.equal(camera.view(mine,.02,()=>false),mine);
});
