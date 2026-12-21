export function mouseSensitivity(value){
  const n=Number(value);
  return Number.isFinite(n)&&n>=.2&&n<=2.5?n:1;
}

export function mouseMode(saved){
  return saved==='cursor'?'cursor':'capture';
}

// The setting controls whether we request lock. The browser decides whether
// we actually get relative input, sometimes well after the match starts.
export function gameLook(canvas,turn){
  const relative=mouseLook(turn),free=cursorLook(turn);
  const captured=()=>canvas.ownerDocument.pointerLockElement===canvas;
  function reset(){
    relative.reset();
    free.reset();
  }
  function move(e,width,height){
    if(captured())relative.move(e);
    else free.move(e,width,height);
  }
  function advance(dt){
    if(!captured())free.advance(dt);
  }
  return {move,advance,reset};
}

// In a free window use the actual cursor position. No pointer lock, button
// state or browser-provided movement deltas are required, even after firing.
export function cursorLook(turn){
  let x,y,edgeX=0,edgeY=0;
  function reset(e){
    x=e?.clientX;y=e?.clientY;
    edgeX=edgeY=0;
  }
  // Pushing into the outer 5% of the window allows a full turn. Reversing
  // direction, opening a menu or leaving the window stops it immediately.
  function edge(pos,size,delta,previous){
    const width=Math.min(size*.05,56);
    if(!width||pos<0||pos>size)return 0;
    const amount=pos<width?pos/width-1:pos>size-width?(pos-size)/width+1:0;
    return amount*(delta||previous)>0?amount:0;
  }
  function move(e,width,height){
    if(e.pointerType&&e.pointerType!=='mouse')return;
    const dx=x==null?e.movementX||0:e.clientX-x;
    const dy=y==null?e.movementY||0:e.clientY-y;
    x=e.clientX;y=e.clientY;
    if(!dx&&!dy)return;
    edgeX=edge(x,width,dx,edgeX);edgeY=edge(y,height,dy,edgeY);
    turn(dx,dy);
  }
  function advance(dt){
    if(edgeX||edgeY)turn(edgeX*1350*dt,edgeY*900*dt);
  }
  return {reset,move,advance};
}

// Chrome can deliver several raw samples followed by a single pointermove
// and a compatibility mousemove. Both copies carry the last sample's time.
// Count each motion once, even when one of the streams is missing.
export function mouseLook(turn){
  let raw,pointer,x,y;
  function reset(){
    raw=pointer=-Infinity;
    x=y=undefined;
  }
  reset();
  function move(e){
    if(e.pointerType&&e.pointerType!=='mouse')return;
    const t=e.timeStamp;
    if(e.type!=='pointerrawupdate'&&t<=raw)return;
    if(e.type==='mousemove'&&t<=pointer)return;
    // Uncaptured trackpads may only change client coordinates.
    const dx=e.movementX||(e.clientX-x)||0,dy=e.movementY||(e.clientY-y)||0;
    x=e.clientX;y=e.clientY;
    if(!dx&&!dy)return;
    if(e.type==='pointerrawupdate')raw=t;
    if(e.type==='pointermove')pointer=t;
    turn(dx,dy);
  }
  return {move,reset};
}

// Request raw input inside the start/resume gesture. Older implementations
// may return void or reject options. Looking never depends on capture.
export async function captureMouse(canvas,stillPlaying){
  if(!canvas.requestPointerLock)return;
  try{
    await canvas.requestPointerLock({unadjustedMovement:true});
  }catch(err){
    if(err?.name==='NotAllowedError'||err?.name==='SecurityError'||!stillPlaying())return;
    try{await canvas.requestPointerLock()}catch{/* Keep ordinary pointer movement. */}
  }
}
