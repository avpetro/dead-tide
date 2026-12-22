import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bindMouse} from '../src/tide/fps-mouse.js';

// Deliver DOM event sequences, including locks which *succeed* but lose hover.
// Test the real handlers, not just the arithmetic for a movement sample.
function fixture(){
  const win=new EventTarget(),doc=new EventTarget(),surface=new EventTarget();
  const target={};
  let time=0;
  win.innerWidth=1024;
  win.navigator={userActivation:{isActive:true}};
  doc.body=target;doc.defaultView=win;doc.pointerLockElement=null;
  surface.ownerDocument=doc;surface.focus=()=>{};
  function dispatch(root,type,props={}){
    const e=new Event(type,{cancelable:true});
    for(const [name,value] of Object.entries(props))
      Object.defineProperty(e,name,{value});
    root.dispatchEvent(e);
    return e.defaultPrevented;
  }
  function lock(){
    doc.pointerLockElement=target;
    dispatch(doc,'pointerlockchange');
  }
  doc.exitPointerLock=()=>{
    doc.pointerLockElement=null;
    dispatch(doc,'pointerlockchange');
  };
  const state={enabled:true,alive:true,speed:1,pauses:0,requests:0,buttons:[],swaps:[],yaw:0,pitch:0,request:lock};
  target.requestPointerLock=()=>{state.requests++;return state.request()};
  const input=bindMouse(surface,{
    enabled:()=>state.enabled,alive:()=>state.alive,speed:()=>state.speed,
    pause(){state.pauses++;input.stop()},
    turn(x,y){state.yaw+=x;state.pitch+=y},
    press(n){state.buttons.push('down'+n)},
    releaseButton(n){state.buttons.push('up'+n)},
    releaseButtons(){state.buttons.push('release')},
    wheel(d){state.swaps.push(d)}
  },()=>time);
  const at=(clientX,clientY=250,buttons=0)=>dispatch(doc,'mousemove',{clientX,clientY,buttons});
  const delta=(movementX,movementY=0,buttons=0)=>dispatch(doc,'mousemove',{
    clientX:120,clientY:350,buttons,movementX,movementY
  });
  function start(){
    input.play(true,true);
    at(500);at(508);
    assert.equal(doc.pointerLockElement,target);
  }
  return {win,doc,surface,state,input,at,delta,start,lock,dispatch,tick(ms){time+=ms;input.tick()}};
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9, a+' differs from '+b);

test('the menu never takes the mouse; the first movement in the world steers before capture',()=>{
  const t=fixture();
  t.at(140);t.at(310);
  assert.equal(t.state.requests,0);
  assert.equal(t.state.yaw,0);
  t.start();
  assert.ok(t.state.yaw<0);
  assert.equal(t.state.requests,1);
  assert.deepEqual(t.state.buttons,[]);
});

test('a menu-to-world cursor warp cannot throw the camera up at the sky',()=>{
  const t=fixture();
  t.input.play(true,true);
  t.dispatch(t.doc,'mousemove',{clientX:520,clientY:300,movementX:-890,movementY:-500,buttons:0});
  near(t.state.yaw,0);near(t.state.pitch,0);
  t.at(522,300);
  assert.ok(t.state.yaw<0);
  near(t.state.pitch,0);
});

test('stationary cursor coordinates, unlimited turns both ways, no clicks or keys',()=>{
  const t=fixture();
  t.start();
  const from=t.state.yaw;
  for(let i=0;i<80;i++)t.delta(-110,-1);
  assert.ok(t.state.yaw-from>6*Math.PI);
  assert.ok(t.state.pitch>0);
  for(let i=0;i<80;i++)t.delta(110,1);
  near(t.state.yaw,from);
  near(t.state.pitch,0);
  assert.equal(t.input.report().mode,'360°');
  assert.equal(t.input.report().heldMoves,0);
  assert.deepEqual(t.state.buttons,[]);
  t.tick(30000);
  assert.equal(t.doc.pointerLockElement,t.doc.body,'idle mouse keeps a verified lock');
});

test('drag-only capture automatically releases and restores button-free steering without pausing',()=>{
  const t=fixture();t.start();
  t.delta(5,3,1);t.delta(-10,0,2);
  t.tick(1300);
  assert.equal(t.doc.pointerLockElement,null);
  assert.equal(t.state.pauses,0);
  assert.match(t.input.report().mode,/silent/);
  const from=t.state.yaw;
  t.at(1012);t.at(12);
  assert.ok(t.state.yaw-from>2*Math.PI);
  t.at(1012);near(t.state.yaw,from);
  t.input.gesture();t.tick(5000);
  assert.equal(t.state.requests,1,'walking never silently restores a failed lock');
  near(t.state.yaw,from);
});

test('a lock with no events at all recovers without any click or hold',()=>{
  const t=fixture();t.start();t.tick(1500);
  assert.equal(t.doc.pointerLockElement,null);
  t.at(20);t.at(990);
  assert.ok(t.input.report().right>=360);
  assert.deepEqual(t.state.buttons,[]);
});

test('persistent zero deltas after a healthy lock cause cursor recovery',()=>{
  const t=fixture();t.start();t.delta(8);t.delta(-3);t.delta(5);
  assert.equal(t.input.report().mode,'360°');
  for(let i=0;i<16;i++)t.delta(0,0);
  t.tick(100);
  assert.equal(t.doc.pointerLockElement,null);
  assert.equal(t.state.pauses,0);
});

test('a guest awaiting a browser gesture can turn either way immediately',()=>{
  const t=fixture();
  t.win.navigator.userActivation.isActive=false;
  t.input.play(true,true);
  t.at(10);t.at(1014);t.at(10);
  assert.ok(t.input.report().left>=360&&t.input.report().right>=360);
  assert.equal(t.state.requests,0);
  t.win.navigator.userActivation.isActive=true;t.input.gesture();
  t.delta(2);t.delta(3);t.delta(-2);assert.equal(t.input.report().mode,'360°');
});

test('denied capture keeps tracking, and a fresh match can acquire lock',async()=>{
  const t=fixture();
  t.state.request=()=>Promise.reject(new DOMException('denied','SecurityError'));
  t.input.play(true,true);t.at(20);t.at(1000);
  await Promise.resolve();
  for(let n=0;n<20;n++){t.input.gesture();t.at(300+n)}
  assert.equal(t.state.requests,1);
  assert.match(t.input.report().mode,/denied/);
  t.input.stop();t.state.request=t.lock;t.start();
  assert.equal(t.state.requests,2);
});

test('missing, non-promise and silent APIs cannot leave the camera frozen',()=>{
  for(const behavior of ['absent','never','throws','event']){
    const t=fixture();
    if(behavior==='absent')delete t.doc.body.requestPointerLock;
    else t.state.request=()=>{
      if(behavior==='throws')throw new Error('unavailable');
      if(behavior==='event')t.dispatch(t.doc,'pointerlockerror');
    };
    t.input.play(true);t.at(18);t.at(1010);t.tick(3000);t.at(18);
    near(t.state.yaw,0);
    assert.equal(t.state.pauses,0);
    assert.ok(t.input.report().left>=360);
  }
});

test('an optional windowed mouse never requests capture or rotates at rest',()=>{
  const t=fixture();t.input.play(false);
  t.at(2);t.at(1022);
  const end=t.state.yaw;
  t.tick(10000);t.input.gesture();
  near(t.state.yaw,end);
  t.at(2);
  near(t.state.yaw,0);
  assert.equal(t.state.requests,0);
});

test('neither firing nor aiming changes which motion steers the camera',()=>{
  const t=fixture();t.start();const from=t.state.yaw;
  t.delta(50);
  for(const button of [0,2]){
    t.dispatch(t.doc,'mousedown',{button});t.delta(50,0,button===0?1:2);
    t.dispatch(t.win,'mouseup',{button});t.delta(50);
  }
  near(t.state.yaw,from-250*.0022);
  assert.deepEqual(t.state.buttons,['down0','up0','down2','up2']);
  assert.equal(t.input.report().heldMoves,2);
  assert.equal(t.state.requests,1);
});

test('the browser may send more than one type of event for a single movement',()=>{
  const t=fixture();t.start();
  const from=t.state.yaw;
  for(const type of ['pointerrawupdate','pointermove','mousemove'])
    t.dispatch(t.doc,type,{buttons:0,movementX:70,movementY:0});
  near(t.state.yaw,from-70*.0022);
});

test('a lost lock pauses, intentionally releasing for a menu does not',()=>{
  const t=fixture();t.start();t.input.stop();
  assert.equal(t.state.pauses,0);
  const from=t.state.yaw;
  t.at(15);t.at(150);near(t.state.yaw,from);
  t.start();t.doc.exitPointerLock();
  assert.equal(t.state.pauses,1);
});

test('a delayed grant after leaving the game is released',()=>{
  const t=fixture();t.state.request=()=>{};
  t.input.play(true);t.at(120);t.at(150);
  t.input.stop();t.lock();
  assert.equal(t.doc.pointerLockElement,null);
  assert.equal(t.state.pauses,0);
});

test('a menu, a hidden tab and a downed player cannot steer or change weapons by scrolling',()=>{
  const t=fixture();t.start();const from=t.state.yaw;
  for(const [obj,name,disabled] of [[t.state,'enabled',false],[t.doc,'hidden',true],[t.state,'alive',false]]){
    obj[name]=disabled;
    t.delta(22);t.tick(2000);
    t.dispatch(t.win,'wheel',{deltaY:100,deltaMode:0});
    obj[name]=!disabled;
  }
  near(t.state.yaw,from);
  assert.deepEqual(t.state.swaps,[]);
  t.dispatch(t.win,'wheel',{deltaY:100,ctrlKey:true});
  t.dispatch(t.win,'wheel',{deltaY:-100});
  assert.deepEqual(t.state.swaps,[-100]);
});

test('sensitivity is read live and both axes use the same scale',()=>{
  const t=fixture();t.start();const from=t.state.yaw;
  t.state.speed=.6;t.delta(100,100);
  t.state.speed=1.2;t.delta(-50,-50);
  near(t.state.yaw,from);near(t.state.pitch,0);
});
