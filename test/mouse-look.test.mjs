import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameLook,lookRate,mouseLook,mouseCapture,cursorLook,mouseMode,mouseSensitivity} from '../src/tide/mouse-look.js';

test('automatic look stops when the mouse stops, even while waiting for capture',()=>{
  const canvas={ownerDocument:{pointerLockElement:null}};
  let yaw=0,pitch=0;
  const look=gameLook(canvas,(dx,dy)=>{yaw-=dx*.0022;pitch-=dy*.0022});
  const move=(clientX,movementX=0,movementY=0)=>look.move({
    type:'mousemove',buttons:0,clientX,clientY:350,movementX,movementY
  },1000,700);
  move(500);move(999);
  for(let i=0;i<300;i++)look.advance(1/60);
  assert.equal(yaw,-499*.0022);
  // Only an explicit Free cursor selection turns at the edge.
  for(let i=0;i<300;i++)look.advance(1/60,true);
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

test('standard capture turns twice each way with all buttons up and constant screen coordinates',()=>{
  const canvas={ownerDocument:{}};
  // Test both normal lock and a host that reports it after motion begins.
  for(const lock of [canvas,null]){
    canvas.ownerDocument.pointerLockElement=lock;
    let yaw=0,pitch=0,t=0;
    const look=gameLook(canvas,(dx,dy)=>{yaw-=dx*.0022;pitch-=dy*.0022});
    const move=(movementX,movementY,buttons=0)=>{
      ++t;
      for(const type of ['pointerrawupdate','pointermove','mousemove'])
        look.move({type,buttons,timeStamp:t,clientX:500,clientY:350,movementX,movementY},1000,700);
    };
    for(let i=0;i<60;i++)move(100,-1);
    assert.ok(yaw < -4*Math.PI && Math.abs(yaw+13.2)<1e-10);
    assert.ok(pitch>0);
    for(let i=0;i<60;i++)move(-100,1);
    assert.ok(Math.abs(yaw)<1e-10&&Math.abs(pitch)<1e-10);
    move(15,0,1);move(-15,0);
    assert.ok(Math.abs(yaw)<1e-10);
  }
});

test('when capture is blocked a narrow preview can still sweep a full circle without dragging or drifting',()=>{
  for(const width of [640,1024,1440,1920,2560,3440]){
    const canvas={ownerDocument:{}};
    let yaw=0;
    const look=gameLook(canvas,(dx,dy,w)=>{yaw-=dx*lookRate(w)});
    const at=clientX=>look.move({type:'mousemove',buttons:0,clientX,clientY:350},width,700);
    at(width*.02);at(width*.98);
    const end=yaw;
    assert.ok(yaw<-2*Math.PI);
    look.advance(1);
    assert.equal(yaw,end);
    at(width*.02);assert.equal(yaw,0);
    canvas.ownerDocument.pointerLockElement=canvas;
    look.reset();
    look.move({type:'mousemove',buttons:0,movementX:40},width,700);
    assert.equal(yaw,-40*.0022,'capture uses the same sensitivity at every window size');
  }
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

test('an empty raw sample cannot mask useful mousemove deltas',()=>{
  const {turns,send}=recorder();
  send('pointerrawupdate',1,0,0);
  send('pointermove',1,0,0);
  send('mousemove',1,100,30);
  assert.deepEqual(turns,[[100,30]]);
});

function device(request){
  let time=0;
  const active={isActive:true},calls=[];
  const doc={defaultView:{navigator:{userActivation:active}},pointerLockElement:null};
  const canvas={ownerDocument:doc,focus(){},requestPointerLock(...args){
    calls.push(args);
    return request?.(calls.length);
  }};
  return {active,canvas,doc,calls,advance:ms=>time+=ms,mouse:mouseCapture(canvas,()=>time)};
}

test('standard lock is requested inside the gesture without raw input, and waits for actual lock',()=>{
  const {mouse,doc,canvas,calls}=device();
  mouse.request(true);mouse.request();
  assert.deepEqual(calls,[[]]);
  assert.equal(mouse.status(),'pending');
  doc.pointerLockElement=canvas;
  mouse.request(true);
  assert.equal(mouse.status(),'locked');
  assert.deepEqual(calls,[[]]);
});

test('a late guest or a temporarily unfocused window can recover on the next movement key',async()=>{
  const {mouse,active,calls}=device(n=>n===1?Promise.reject(new DOMException('inactive','WrongDocumentError')):undefined);
  active.isActive=false;mouse.request();
  assert.equal(mouse.status(),'ready');
  active.isActive=true;mouse.request();await Promise.resolve();
  assert.equal(mouse.status(),'retry');
  mouse.request();
  assert.equal(mouse.status(),'pending');
  assert.deepEqual(calls,[[],[]]);
});

test('browser permission refusals wait for an explicit retry and cannot affect a later match',async()=>{
  const {mouse,calls}=device(()=>Promise.reject(new DOMException('blocked','SecurityError')));
  mouse.request();await Promise.resolve();
  assert.equal(mouse.status(),'blocked');
  mouse.request();mouse.request();assert.equal(calls.length,1);
  mouse.request(true);assert.equal(calls.length,2);
  mouse.reset();await Promise.resolve();
  assert.equal(mouse.status(),'ready');
});

test('legacy failure events, silent failures and missing APIs never leave capture pending forever',()=>{
  const {mouse,canvas,advance}=device();
  mouse.request();mouse.error();
  assert.equal(mouse.status(),'retry');
  mouse.request();advance(2500);
  assert.equal(mouse.status(),'blocked');
  canvas.requestPointerLock=undefined;
  mouse.request(true);assert.equal(mouse.status(),'unsupported');
});
