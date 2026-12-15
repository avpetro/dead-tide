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
