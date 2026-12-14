// Trackpad momentum can deliver dozens of wheel events for one gesture.
// A deliberate reversal still swaps immediately.
export function wheelSlot(wheel,now,direction,detent=false){
  const shouldSwap=now-wheel.last>105||wheel.direction!==direction&&now-wheel.lastSwap>55||
    detent&&now-wheel.last>45&&now-wheel.lastSwap>75;
  wheel.last=now;wheel.direction=direction;
  if(shouldSwap)wheel.lastSwap=now;
  return shouldSwap;
}
// Q remains a quick swap between primaries. The wheel includes a charged
// Comet. Start with a queued selection if several inputs reach the same tick.
export function nextSlot(p,queued=0,direction=0){
  const current=p.loadout[queued-1]?queued:p.loadout.findIndex(g=>g.id===p.gun)+1;
  if(!direction)return current===3?(p.primarySlot||1):3-current;
  const special=p.loadout[2];
  const count=special&&(special.mag||special.stock)?3:2;
  if(current>count)return direction>0?1:count;
  return (current-1+Math.sign(direction)+count)%count+1;
}
// Predict only the displayed slot. The simulation owns ammo and action timers.
export function selectSlot(p,n){
  if((n!==1&&n!==2&&n!==3)||!p.hp)return;
  const gun=p.loadout[n-1]?.id;
  if(gun&&p.gun!==gun){if(n!==3)p.primarySlot=n;p.gun=gun;p.reload=0}
}

export function actionEdge(i){
  return !!(i.tap||i.load||i.slot||i.switch||i.jump||i.buy||i.deploy||i.item);
}

// Compact stale movement first. Never combine two commands: a click followed
// by R needs two different ticks and the original sequence IDs for prediction.
// Keep the latest held/released state, plus a few distinct actions in a burst.
export function trimInputs(queue,limit){
  while(queue.length>limit){
    const index=queue.findIndex((q,j)=>j<queue.length-1&&!actionEdge(q.m??q));
    if(index<0&&queue.length<=Math.max(5,limit))break;
    queue.splice(index<0?0:index,1);
  }
}
export function queueInput(p,i,limit){
  if(i.seq<=p.ack||i.seq<=(p.queue.at(-1)?.seq??0))return;
  p.queue.push(i);
  trimInputs(p.queue,limit);
}
