// One movement stream. The camera consumes each mousemove immediately.
// Buttons and the wheel have separate handlers and cannot enable steering.
export function bindMouse(surface,game,now=()=>performance.now()){
  const doc=surface.ownerDocument,win=doc.defaultView,target=doc.body;
  const captured=()=>doc.pointerLockElement===target;
  const playing=()=>active&&!doc.hidden&&game.enabled();
  const looking=()=>playing()&&game.alive();
  let active=false,auto=false,pending=0,serial=0,rejected=false,releasing=false;
  let locked=false,verified=false,silent=false,deadline=0,samples=0,zeroes=0;
  let previous,travel=0,lockedTravel=0;
  let left=0,right=0,freeMoves=0,heldMoves=0;

  function resetPosition(){
    previous=undefined;
    travel=0;
  }
  function play(automatic,fresh=false){
    active=true;auto=automatic;pending=0;rejected=false;
    if(fresh){left=right=freeMoves=heldMoves=0;silent=false}
    resetPosition();
    surface.focus({preventScroll:true});
  }
  function unlock(){
    if(!captured())return;
    // A programmatic fallback must keep playing. Escape still pauses.
    releasing=true;
    doc.exitPointerLock();
  }
  function stop(){
    active=false;serial++;pending=0;
    resetPosition();
    unlock();
  }

  // The menu can cover the canvas for several seconds while assets load.
  // Request relative input only once the player is in the rendered game.
  function capture(){
    if(!auto||silent||!looking()||doc.pointerLockElement||releasing||
       pending||rejected||!target.requestPointerLock)return;
    if(win.navigator.userActivation?.isActive===false)return;
    const id=++serial;
    pending=now()+1800;
    const fail=()=>{if(serial===id){rejected=true;pending=0}};
    try{
      // Standard pointer lock supports adjusted trackpad and mouse motion.
      target.requestPointerLock()?.catch(fail);
    }catch{fail()}
  }
  function change(){
    const wasLocked=locked,ours=releasing;
    locked=captured();releasing=false;pending=0;
    verified=false;samples=zeroes=lockedTravel=0;resetPosition();
    if(locked){
      if(!active||doc.hidden||!auto||silent){unlock();return}
      deadline=now()+1200;
    }else if(wasLocked&&active&&!ours){
      game.pause();
    }
  }
  doc.addEventListener('pointerlockchange',change);
  doc.addEventListener('pointerlockerror',()=>{
    if(pending&&!captured()){pending=0;rejected=true}
  });

  // A lock can succeed but deliver zero deltas, or only deliver drags.
  // An inactive player is harmless. Start the probe during real movement
  // and never mistake idle time after a successful probe for a failure.
  function tick(){
    if(pending&&now()>pending){pending=0;rejected=true}
    if(!looking()){resetPosition();deadline=now()+1200;return}
    if(locked&&!releasing&&((!verified&&now()>deadline)||zeroes>=16)){
      silent=true;unlock();
    }
  }
  function motion(e){
    if(!looking()){resetPosition();return}
    const relative=captured();
    let dx,dy;
    if(relative){
      dx=e.movementX;dy=e.movementY;
    }else{
      // Establish a fresh origin on entry and unlock. The first delta
      // otherwise includes the trip from the menu or the cursor warp.
      const last=previous;
      previous={x:e.clientX,y:e.clientY};
      if(!last)return;
      dx=e.clientX-last.x;dy=e.clientY-last.y;
    }
    if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
    if(!dx&&!dy){
      if(relative&&!e.buttons)zeroes++;
      return;
    }
    // With no lock, fit a complete revolution inside one window sweep.
    const rate=relative ? .0022 : Math.max(.0022,2*Math.PI/(.94*win.innerWidth));
    const speed=rate*game.speed();
    game.turn(-dx*speed,-dy*speed,dx,dy);

    // Check for working, button-free input AFTER applying motion.
    if(e.buttons){heldMoves++;return}
    freeMoves++;
    if(dx<0)left-=dx*speed;
    if(dx>0)right+=dx*speed;
    if(relative){
      zeroes=0;
      lockedTravel+=Math.abs(dx)+Math.abs(dy);
      if(++samples>=3&&lockedTravel>=6)verified=true;
    }else{
      travel+=Math.abs(dx)+Math.abs(dy);
      if(travel>=4)capture();
    }
  }
  doc.addEventListener('mousemove',motion,true);

  // A late co-op guest may have exhausted the lobby gesture. Ordinary
  // walking gives the browser a fresh activation. No click is required.
  function gesture(){
    if(travel>=4&&!rejected)capture();
  }
  function outside(){
    if(!captured()){
      resetPosition();
      game.releaseButtons();
    }
  }
  surface.addEventListener('mouseleave',outside);
  win.addEventListener('blur',()=>{resetPosition();game.releaseButtons()});
  doc.addEventListener('contextmenu',e=>{if(playing())e.preventDefault()});
  doc.addEventListener('mousedown',e=>{
    if(!playing()||(!captured()&&e.target!==surface))return;
    e.preventDefault();
    game.press(e.button);
  });
  win.addEventListener('mouseup',e=>game.releaseButton(e.button));
  win.addEventListener('wheel',e=>{
    if(!looking()||e.ctrlKey||e.metaKey||!e.deltaY)return;
    e.preventDefault();
    game.wheel(e.deltaY,e.deltaMode);
  },{capture:true,passive:false});

  function report(){
    const mode=silent?'Window · capture silent':captured()?
      (verified?'360°':'Checking motion'):rejected?'Window · capture denied':'Window';
    return {mode,left:Math.round(left*180/Math.PI),right:Math.round(right*180/Math.PI),freeMoves,heldMoves};
  }
  return {play,stop,resetPosition,gesture,tick,report};
}
