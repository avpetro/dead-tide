import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT,encodeHorde,decodeHorde,directFrame,restoreFrame} from '../server/simulation.mjs';
import {spatialVoice,createChorus} from '../src/tide/chorus.js';
import {hordeVoices} from '../src/tide/horde-voices.js';
import {wretchVoices} from '../src/tide/wretch-voices.js';

function setup(map='ashfield'){
  const g=new Match('SHRIEK',false,map,false,4);
  const a=g.add('a','Ada'),b=g.add('b','Bea');
  g.begin(a.id);g.timer=0;g.step();g.next=999;
  const e={kind:'wretch',id:++g.uid,x:a.x,z:a.z-8,floor:0,yaw:0,pace:3.75,hp:600,max:600,
    cool:0,speed:0,repath:0,charge:0,rest:0,shock:0,hurt:0,attack:0};
  g.foes=[e];g.events=[];
  a.grace=b.grace=0;
  function chase(n){
    for(let i=0;i<n;i++){g.age+=DT;g.chase(e,[a,b].filter(q=>q.hp>0))}
  }
  return {g,a,b,e,chase};
}
test('the final Wretch still patrols on every map, even with lures and alarms',()=>{
  for(const map of ['ashfield','blackwater','pier','town','vesper']){
    const {g,a,b,e,chase}=setup(map);
    g.left=0;g.alarm=30;g.lures.push({...e,attractor:true,life:40,z:e.z-6});
    a.floor=b.floor=8.04;
    [e.x,e.z]=g.arena.breaches[0];
    let travel=0,max=0;
    for(let tick=0;tick<40*30;tick++){
      const {x,z}=e;chase(1);
      const step=Math.hypot(x-e.x,z-e.z);
      travel+=step;max=Math.max(max,step);
    }
    assert.ok(travel>13&&travel<30,map+' walked '+travel);
    assert.ok(max<.045,map+' largest step '+max);
    assert.equal(e.act,'roam');assert.equal(e.lock,undefined);
    assert.equal(g.events.length,0);
  }
});
test('only a visible survivor in startle range triggers a shriek',()=>{
  const {g,a,b,e,chase}=setup();
  Object.assign(a,{x:e.x,z:e.z+3.3,crouch:1});
  Object.assign(b,{x:e.x,z:e.z+1,floor:3.8});
  chase(2);assert.equal(e.act,'roam');
  const save=g.solid;
  g.solid=[{x:e.x,z:e.z+1,x0:e.x-2,x1:e.x+2,z0:e.z+.8,z1:e.z+1.2}];
  a.crouch=0;chase(2);assert.equal(e.act,'roam');g.solid=save;
  a.z=e.z+6;chase(1);assert.equal(e.act,'roam');
  a.speed=8;chase(1);
  assert.equal(e.prey,a.id);assert.equal(e.act,'rage');
  assert.equal(g.events.filter(q=>q.act==='rage').length,1);
});
test('first hit wins even in one tick, persists across downs, revives and distractions',()=>{
  const {g,a,b,e,chase}=setup();
  b.x=e.x;b.z=e.z+1;
  g.damage(a,e,2);g.damage(b,e,4);
  g.alarm=40;g.lures.push({...b,attractor:true,life:25});
  chase(160);
  assert.equal(e.prey,a.id);assert.ok(a.hp<100);assert.equal(b.hp,100);
  g.downPlayer(a);Object.assign(b,{x:e.x,z:e.z+1});
  g.damage(b,e,1);chase(170);
  assert.equal(e.prey,a.id);assert.equal(b.hp,100);assert.equal(e.victim,null);
  a.hp=100;a.grace=0;chase(80);
  assert.ok(a.hp<100);assert.equal(b.hp,100);
  assert.deepEqual(g.events.filter(q=>q.act==='rage').map(q=>q.prey),[a.id]);
  g.remove(a.id);g.damage(b,e,1);chase(110);
  assert.equal(b.hp,100);assert.equal(e.lock,'a');
  g.damage(b,e,999);assert.ok(e.hp<=0);
  assert.equal(g.events.filter(q=>q.act==='hush').length,1);
});
test('a lethal first hit and unowned damage never falsely name a bystander',()=>{
  const {g,a,e,chase}=setup();
  e.hp-=20;chase(1);assert.equal(e.act,'roam');
  g.damage(a,e,999);chase(1);assert.equal(g.events.some(q=>q.act==='rage'),false);
});
test('one wake event and its owner survive full and delta frames for each listener',()=>{
  const {g,a,e,chase}=setup();
  const copy=q=>JSON.parse(JSON.stringify(q));
  let seq=0;
  function snapshot(){
    const s=g.state();
    return copy({...s,frame:++seq,round:1,enemies:encodeHorde(s.enemies)});
  }
  chase(1);
  const base=snapshot();g.damage(a,e,4);chase(1);
  const alert=snapshot();chase(1);
  const after=snapshot();
  for(let i=0;i<4;i++){
    const v=restoreFrame(base,copy(directFrame(base,alert)));
    const [who]=decodeHorde(v.enemies);
    assert.equal(who.act,'rage');assert.equal(who.prey,a.id);
    assert.deepEqual(v.events.map(q=>q.act),['rage']);
    assert.equal(restoreFrame(v,copy(directFrame(v,after))).events.length,0);
  }
});
test('scream carries from B1 to the opposite rooftop, moaning and other calls stay local',()=>{
  const e={kind:'wretch',x:51,z:51,floor:-4},p={x:-51,z:-51,floor:8.04,yaw:0};
  const global=spatialVoice(e,p,'rage');assert.ok(global.alert&&global.level>=.75&&global.stereo>0);
  p.yaw=Math.PI;assert.ok(spatialVoice(e,p,'rage').stereo<0);
  for(const act of ['prowl','spawn','hush','pursuit'])assert.equal(spatialVoice(e,p,act),null);
  assert.equal(spatialVoice({...e,kind:'walker'},p,'snarl'),null);
  assert.equal(spatialVoice({...e,x:NaN},p,'rage'),null);
});
test('chorus follows real enemies, leaves space for a scream and never cuts it off on a kill',()=>{
  const heard=[],ended=[];
  const c=createChorus((e,p,act)=>{heard.push(act);return ()=>ended.push(act)},()=>.35);
  const p={x:0,z:0},e={id:9,kind:'wretch',x:12,z:9,act:'roam'};
  const s={phase:'wave',enemies:[e]};
  c.update(.1,s,p);assert.deepEqual(heard,['prowl']);
  c.event({...e,type:'horror',act:'rage'},p);c.event({...e,type:'horror',act:'hush'},p);
  assert.deepEqual(ended,['prowl']);
  s.enemies=[{...p,id:1,kind:'runner'}];
  for(let i=0;i<100;i++)c.update(.025,s,p);
  assert.deepEqual(heard,['prowl','rage','hush']);assert.ok(!ended.includes('rage'));
  for(let i=0;i<30;i++)c.update(.025,s,p);
  assert.equal(heard.at(-1),'snarl');
  c.reset();s.enemies=[];
  c.update(99,s,p);assert.equal(heard.length,4);
});
test('embedded performances have distinct windups, impacts and boss voices within budget',()=>{
  const clips=Object.values({...wretchVoices,...hordeVoices});
  assert.equal(new Set(clips).size,29);
  for(const name of ['crouch','leap','pin','cast','pull','swell','breaker','maw','brood'])assert.ok(hordeVoices[name]);
  assert.equal(Object.keys(wretchVoices).filter(k=>k.startsWith('mourn')).length,3);
  assert.ok(clips.every(s=>Buffer.from(s,'base64').length>4000));
  assert.ok(clips.join('').length<1100000);
});

test('a rooftop cast stays audible to its marked survivor near the range limit',()=>{
  const e={kind:'reel',x:38,z:0,floor:8.04,prey:5},p={id:5,x:0,z:0,yaw:0,floor:0};
  const target=spatialVoice(e,p,'cast'),other=spatialVoice(e,{...p,id:2},'cast');
  assert.ok(target.level>=.6&&other.level<target.level);
  assert.ok(target.stereo>.65&&target.distance<other.distance);
});
test('an enraged Wretch outruns max mobility even immediately after taking damage',()=>{
  const {g,a,e,chase}=setup();
  g.damage(a,e,10);chase(24);
  g.damage(a,e,10);chase(1);
  assert.ok(e.speed>7.45*1.25);
});
