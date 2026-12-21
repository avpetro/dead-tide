import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameLook,mouseLook,captureMouse,cursorLook,mouseMode,mouseSensitivity} from '../src/tide/mouse-look.js';

test('button-free look can make repeated full turns while locked and at the edge when capture is unavailable',()=>{
  const canvas={ownerDocument:{pointerLockElement:null}};
  let yaw=0,pitch=0;
  const look=gameLook(canvas,(dx,dy)=>{yaw-=dx*.0022;pitch-=dy*.0022});
  const move=(clientX,movementX=0,movementY=0)=>look.move({
    type:'mousemove',buttons:0,clientX,clientY:350,movementX,movementY
  },1000,700);
  move(500);move(999);
  for(let i=0;i<300;i++)look.advance(1/60);
  assert.ok(yaw<-4*Math.PI);
  move(980);
  const stopped=yaw;
  look.advance(.1);
  assert.equal(yaw,stopped);
  canvas.ownerDocument.pointerLockElement=canvas;
  look.reset();
  for(let i=0;i<60;i++)move(500,-100);
  assert.ok(yaw-stopped>4*Math.PI);
  move(500,0,12);
  assert.ok(pitch<0);
  canvas.ownerDocument.pointerLockElement=null;
  look.reset();
  move(100);move(1);
  look.reset(); // Pause or open a shop while turning.
  const paused=yaw;
  look.advance(.1);
  assert.equal(yaw,paused);
});

test('pointer lock remains the default and free cursor is opt-in',()=>{
  for(const platform of ['MacIntel','macOS','Macintosh'])assert.equal(mouseMode('',platform),'capture');
  assert.equal(mouseMode('capture','MacIntel'),'capture');
  assert.equal(mouseMode('cursor','Win32'),'cursor');
  assert.equal(mouseMode('','Win32'),'capture');
  for(const old of ['0','',-1,null,'NaN','Infinity','10'])assert.equal(mouseSensitivity(old),1);
  for(const n of [.2,.45,1,2.5])assert.equal(mouseSensitivity(String(n)),n);
});

test('cursor movement tracks absolute positions even when the browser has no useful deltas',()=>{
  const turns=[];
  const mouse=cursorLook((x,y)=>turns.push([x,y]));
  mouse.reset({clientX:500,clientY:400});
  for(const type of ['pointerrawupdate','pointermove','mousemove'])
    mouse.move({type,buttons:0,clientX:450,clientY:380,movementX:0,movementY:0},1000,800);
  mouse.move({buttons:1,clientX:460,clientY:395,movementX:-110,movementY:7},1000,800);
  mouse.move({buttons:0,clientX:500,clientY:400},1000,800);
  mouse.advance(.1);
  assert.deepEqual(turns,[[-50,-20],[10,15],[40,5]]);
});

test('cursor turns continue at the boundary and stop on reverse, exit or a menu',()=>{
  const turns=[];
  const mouse=cursorLook((x,y)=>turns.push([x,y]));
  const at=(clientX,clientY)=>mouse.move({clientX,clientY,buttons:0},1000,800);
  at(500,400);at(995,400);mouse.advance(.1);
  assert.equal(turns.length,2);assert.ok(turns[1][0]>0&&turns[1][1]===0);
  at(992,400);mouse.advance(.1);
  assert.equal(turns.length,3);assert.deepEqual(turns[2],[-3,0]);
  at(500,2);mouse.advance(.1);
  assert.ok(turns.at(-1)[1]<0);
  mouse.reset();mouse.advance(.1);at(550,600);
  assert.equal(turns.length,5);
});

function recorder(){
  const turns=[];
  const {move,reset}=mouseLook((x,y)=>turns.push([x,y]));
  const send=(type,timeStamp,movementX,movementY,extra={})=>
    move({type,timeStamp,movementX,movementY,buttons:0,pointerType:'mouse',...extra});
  return {turns,send,reset};
}

test('button-free motion works on each stream, including a large first movement',()=>{
  for(const type of ['pointerrawupdate','pointermove','mousemove']){
    const {turns,send}=recorder();
    send(type,1,-145,17);
    send(type,2,0,20);
    assert.deepEqual(turns,[[-145,17],[0,20]]);
  }
});

test('raw samples, coalesced pointer events and compatibility mouse events turn only once',()=>{
  const {turns,send}=recorder();
  send('pointerrawupdate',1,-29,-12);
  send('pointerrawupdate',2,-21,-8);
  send('pointermove',2,-50,-20);
  send('mousemove',2,-50,-20);
  send('pointermove',3,8,5);
  send('mousemove',3,8,5);
  send('mousemove',4,42,15);
  assert.deepEqual(turns,[[-29,-12],[-21,-8],[8,5],[42,15]]);
});

test('absolute trackpad positions reset across menus and touch does not steer',()=>{
  const {turns,send,reset}=recorder();
  send('pointermove',1,0,0,{clientX:100,clientY:250});
  send('pointermove',2,0,0,{clientX:125,clientY:241});
  reset();
  send('pointermove',3,0,0,{clientX:600,clientY:100});
  send('pointermove',4,10,2,{pointerType:'touch'});
  assert.deepEqual(turns,[[25,-9]]);
});

test('capture tries raw input first and retries standard only while active',async()=>{
  for(const active of [true,false]){
    const calls=[];
    const canvas={requestPointerLock(options){
      calls.push(options);
      if(options)return Promise.reject(new DOMException('unsupported','NotSupportedError'));
    }};
    await captureMouse(canvas,()=>active);
    assert.deepEqual(calls,active?[{unadjustedMovement:true},undefined]:[{unadjustedMovement:true}]);
  }
});

test('denied, legacy and absent capture APIs do not block input or repeat permission requests',async()=>{
  let calls=0;
  await captureMouse({requestPointerLock(){calls++;throw new DOMException('blocked','SecurityError')}},()=>true);
  assert.equal(calls,1);
  await captureMouse({requestPointerLock(){calls++}},()=>true);
  await captureMouse({},()=>true);
  assert.equal(calls,2);
});
