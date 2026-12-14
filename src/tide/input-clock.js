// Timed input sampling keeps a slow display from setting the upload cadence.
// Both the timer and renderer drain this one clock, never separate tick counts.
export function inputClock(seconds,step,now=()=>performance.now(),schedule=setTimeout,cancel=clearTimeout){
  const period=seconds*1000;
  let last=null,timer;
  function pump(){
    if(last===null)return 0;
    const t=now();
    let ticks=Math.floor((t-last)/period);
    // Discard stale wall time after a suspended tab, GPU stall or debugger stop.
    // A single fresh sample is safer than replaying a held action for seconds.
    if(ticks>3){last=t-period;ticks=1}
    while(ticks-->0&&last!==null){
      last+=period;
      step();
    }
    return last===null?0:(t-last)/1000;
  }
  function wake(){
    pump();
    if(last!==null)timer=schedule(wake,Math.max(1,Math.ceil(last+period-now())));
  }
  // Sample the next slot as soon as the player presses a discrete action.
  // Its normal deadline remains consumed. Negative render time interpolates
  // movement over the remainder of that slot without jumping a frame ahead.
  function press(){
    if(last===null)return;
    const t=now();
    if(t<last)return;
    if(t>=last+period){pump();return}
    last+=period;
    step(true);
  }
  return {pump,press,
    start(){if(last===null){last=now();timer=schedule(wake,period)}},
    stop(){cancel(timer);last=null}
  };
}
