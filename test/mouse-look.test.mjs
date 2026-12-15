import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mouseLook,captureMouse} from '../src/tide/mouse-look.js';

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
