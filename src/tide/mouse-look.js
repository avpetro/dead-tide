export function mouseSensitivity(value){
  const n=Number(value);
  return Number.isFinite(n)&&n>=.2&&n<=2.5?n:1;
}

export function mouseMode(saved){
  return saved==='cursor'?'cursor':'capture';
}

// A captured mouse can travel indefinitely. A blocked preview can only
// report positions inside its viewport. Fit one revolution in a sweep
// across that window, leaving a small margin at each edge.
export function lookRate(windowWidth=0){
  return windowWidth>0?Math.max(.0022,2*Math.PI/(windowWidth*.94)):.0022;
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
  function advance(dt,edgeTurns=false){
    // Only the optional Free cursor mode turns while the mouse is still.
    if(edgeTurns&&!captured())free.advance(dt);
  }
  return {move,advance,reset};
}

// In a free window use the actual cursor position. No pointer lock, button
// state or browser-provided movement deltas are required, even after firing.
export function cursorLook(turn){
  let edgeX=0,edgeY=0;
  function reset(e){
    motion.reset(e);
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
  const motion=mouseLook((dx,dy,e,width,height)=>{
    edgeX=edge(e.clientX,width,dx,edgeX);edgeY=edge(e.clientY,height,dy,edgeY);
    turn(dx,dy,width);
  },true);
  function advance(dt){
    if(edgeX||edgeY)turn(edgeX*1350*dt,edgeY*900*dt);
  }
  return {reset,move:motion.move,advance};
}

// Chrome can deliver several raw samples followed by a single pointermove
// and a compatibility mousemove. Both copies carry the last sample's time.
// Count each motion once, even when one of the streams is missing.
export function mouseLook(turn,absolute=false){
  let raw,pointer,x,y;
  function reset(e){
    raw=pointer=-Infinity;
    x=e?.clientX;y=e?.clientY;
  }
  reset();
  function move(e,width,height){
    if(e.pointerType&&e.pointerType!=='mouse')return;
    const t=e.timeStamp;
    if(t!=null&&e.type!=='pointerrawupdate'&&t===raw)return;
    if(t!=null&&e.type==='mousemove'&&t===pointer)return;
    // Some embedded views send relative motion before reporting lock.
    // Others send only coordinates. Accept either with all buttons up.
    const ax=(e.clientX-x)||0,ay=(e.clientY-y)||0;
    const usePosition=absolute&&(ax||ay);
    const dx=usePosition?ax:e.movementX||ax,dy=usePosition?ay:e.movementY||ay;
    x=e.clientX;y=e.clientY;
    if(!dx&&!dy)return;
    if(e.type==='pointerrawupdate')raw=t;
    if(e.type==='pointermove')pointer=t;
    if(absolute)turn(dx,dy,e,width,height);
    else turn(dx,dy);
  }
  return {move,reset};
}

// Standard pointer lock uses the system's mouse/trackpad deltas. A browser
// can grant unadjustedMovement yet send no usable deltas with all buttons up.
// Only pointerLockElement proves capture. A guest may need a fresh gesture.
export function mouseCapture(canvas,now=()=>performance.now()){
  const doc=canvas.ownerDocument;
  let serial=0,pending=0,attempts=0,denied=false,legacy=false;
  function reset(){
    serial++;pending=attempts=0;denied=legacy=false;
  }
  function status(){
    if(doc.pointerLockElement===canvas)return 'locked';
    if(!canvas.requestPointerLock)return 'unsupported';
    if(now()<pending)return 'pending';
    if(denied||attempts>=2)return 'blocked';
    return attempts?'retry':'ready';
  }
  function request(explicit=false){
    const mode=status();
    if(doc.hidden||doc.pointerLockElement||mode==='unsupported'||mode==='pending'||
       (mode==='blocked'&&!explicit)||doc.defaultView?.navigator.userActivation?.isActive===false)return;
    const id=++serial;
    attempts++;denied=legacy=false;
    // Bound the wait even if a webview never sends an event or settles.
    pending=now()+1600;
    const fail=error=>{
      if(id!==serial)return;
      pending=0;
      denied=error?.name==='SecurityError'||error?.name==='NotAllowedError';
    };
    canvas.focus({preventScroll:true});
    try{
      const result=canvas.requestPointerLock();
      if(result?.catch)result.catch(fail);
      else legacy=true;
    }catch(error){fail(error)}
  }
  // Older browsers signal failure only through pointerlockerror.
  function error(){if(legacy)pending=0}
  return {request,reset,error,status,get requested(){return attempts>0}};
}
