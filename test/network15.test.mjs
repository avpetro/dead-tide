import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,apply} from '../server/simulation.mjs';
import {packInput,unpackInput,packFrame,unpackFrame} from '../src/tide/wire.js';
import {directFrame,restoreFrame} from '../src/tide/frames.js';
import {inputClock} from '../src/tide/input-clock.js';

const travel=m=>JSON.parse(JSON.stringify(m));
test('all combinations of control flags arrive unchanged with full orientation precision',()=>{
  const flags=['fire','tap','load','aim','sprint','crouch','jump','use','buy','deploy','switch'];
  for(let n=0;n<2048;n++){
    const msg={type:'input',round:4,seen:8,seq:281+n,slot:2,item:'kit',f:1,r:-1,yaw:235.754342137,pitch:-1.103};
    flags.forEach((f,k)=>msg[f]=!!(n&(1<<k)));
    assert.deepEqual(unpackInput(travel(packInput(msg))),msg);
  }
  for(const invalid of [null,{},[2],[2,1,3,1,2048,0,0,0,0],[2,1,1,null,8,0,1,0,0],[2,1,3,100,3,Infinity,1,0,0]])
    assert.equal(unpackInput(invalid),null);
});
test('compact frames preserve nested and future fields, events, keyframes and baseline checks',()=>{
  const base={type:'state',round:3,frame:39,phase:'wave',events:[],enemies:[[7,1,2,0,5]],
    players:[{id:'a',x:0,hp:100,finish:'onyx',loadout:[{id:'a',mag:6}]}]};
  const next=structuredClone(base);next.frame++;next.age=1;next.alarm=0;next.enemies[0][2]++;
  Object.assign(next.players[0],{hp:75,x:1.5,ack:48,emote:'hi',future:{hint:2}});
  next.players[0].loadout[0].mag=5;next.events.push({type:'shot',seq:48});next.forecast=[null,2];
  assert.equal(directFrame(base,next),next);
  const delta=directFrame(base,next,200);
  assert.equal(delta.type,'delta');
  const decoded=unpackFrame(travel(packFrame(delta)));
  assert.deepEqual(decoded,delta);
  assert.deepEqual(restoreFrame(base,decoded),next);
  assert.equal(restoreFrame({...base,frame:38},decoded),null);
  const key={...next,frame:200};
  assert.equal(packFrame(directFrame({...base,frame:199},key,200)),key);
  assert.throws(()=>unpackFrame([3,2,1,0,1]));
});
test('timer and render loops share the same clock at multiple display rates and cap stalls',()=>{
  for(const fps of [24,30,60,120,144]){
    let time=0,due=Infinity,callback;
    const samples=[];
    const clock=inputClock(.025,()=>samples.push(time),()=>time,
      (cb,delay)=>{due=time+delay;callback=cb},()=>due=Infinity);
    clock.start();clock.start();
    for(let n=1;n<=fps*2;n++){
      const frame=n*1000/fps;
      while(due<=frame){time=due;callback()}
      time=frame;
      const fraction=clock.pump();
      assert.ok(fraction>=0&&fraction<.025);
    }
    assert.deepEqual(samples,Array.from({length:80},(_,i)=>(i+1)*25));
    time+=1800;callback();clock.pump();assert.equal(samples.length,81);
    clock.stop();time+=60000;assert.equal(clock.pump(),0);
    clock.start();time+=24;clock.pump();assert.equal(samples.length,81);
    time++;callback();assert.equal(samples.length,82);
  }
});
test('one missing tick can be repaid during sustained fire and reload without advancing faster than the room',()=>{
  function play(delayed){
    const game=new Match('TEST11',false,'ashfield',false,4);
    game.dedicated=true;
    const p=game.add('one','One');game.begin(p.id);
    const controls=seq=>apply(game,p,{type:'input',seq,yaw:0,fire:seq<27||seq>105,tap:seq===1||seq===106,load:seq===30},12);
    const cues=[];
    for(let seq=1;seq<=159;seq++){
      if(delayed&&seq%4===3)controls(seq-1);
      if(!delayed||seq%4!==2)controls(seq);
      game.step();
      for(const e of game.state().events)if(['shot','load','release','seat','lock'].includes(e.type))cues.push([e.type,e.seq]);
      if(seq%4===3){assert.equal(p.ack,seq);assert.equal(p.missed,0)}
    }
    assert.ok(cues.some(([type])=>type==='load')&&cues.filter(([type])=>type==='shot').length>=2);
    return {cues,ack:p.ack,reload:p.reload,ammo:p.loadout[0].mag};
  }
  assert.deepEqual(play(true),play(false));
});
test('a discrete action takes the next regular slot immediately while travel stays continuous',()=>{
  let t=0,x=0,earlyDistance=0;
  const events=[];
  const clock=inputClock(.025,early=>{
    x+=.125;earlyDistance=early?.125:0;
    events.push(t);
  },()=>t,()=>{},()=>{});
  const draw=()=>{
    const dt=clock.pump();
    return x+(dt<0?earlyDistance*dt/.025:5*dt);
  };
  clock.press();assert.equal(events.length,0);
  clock.start();
  for(t=0;t<=1000;t++){
    if([4,8,9,49,80,99,200,413,540,806,984].includes(t))clock.press();
    assert.ok(Math.abs(draw()-t*.005)<1e-8);
    assert.ok(events.length<=Math.floor(t/25)+1);
  }
  assert.deepEqual(events.slice(0,5),[4,49,75,80,125]);
  assert.equal(events.length,40);
  assert.ok(events.includes(413)&&events.includes(984));
  clock.stop();clock.press();assert.equal(events.length,40);
});
