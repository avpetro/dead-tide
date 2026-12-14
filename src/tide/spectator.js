// Only the simulation can revive a player. Choosing a camera never replaces
// the local survivor, their input queue or the authoritative player record.
export class Spectator {
  constructor(){this.reset()}
  reset(){this.id=null;this.slot=-1;this.pose=null}
  select(state,me,direction=0){
    if(me.hp>0||!['wave','break'].includes(state.phase)){
      if(this.id!==null)this.reset();
      return me;
    }
    const live=state.players.filter(q=>q.id!==me.id&&q.hp>0).sort((a,b)=>a.slot-b.slot);
    if(!live.length){this.reset();return me}
    let i=live.findIndex(q=>q.id===this.id);
    if(i<0){
      // Continue in squad order if a target falls or leaves the session.
      i=live.findIndex(q=>q.slot>this.slot);
      if(i<0)i=0;
    }else if(direction)i=(i+Math.sign(direction)+live.length)%live.length;
    const q=live[i];
    if(this.id!==q.id)this.pose=null;
    this.id=q.id;this.slot=q.slot;
    return q;
  }
  // Smooth between snapshots without simulating player movement or advancing
  // reload/health timers. Teleports, camera changes and blocked paths cut.
  frame(q,dt,clear,solid){
    const previous=this.pose;
    const view={...q};
    if(previous?.id===q.id&&dt<.15){
      const alpha=1-Math.exp(-31*Math.max(0,dt));
      const angle=q.yaw-previous.yaw;
      view.yaw=previous.yaw+Math.atan2(Math.sin(angle),Math.cos(angle))*alpha;
      view.pitch=previous.pitch+(q.pitch-previous.pitch)*alpha;
      const distance=Math.hypot(q.x-previous.x,q.z-previous.z,q.y+q.floor-previous.y-previous.floor);
      if(distance<1.85&&(distance<.02||clear(q,previous,.1,solid))){
        view.x=previous.x+(q.x-previous.x)*alpha;
        view.z=previous.z+(q.z-previous.z)*alpha;
        view.y=q.y+(previous.floor+previous.y-q.floor-q.y)*(1-alpha);
        view.crouch=(q.crouch||0)+((previous.crouch||0)-(q.crouch||0))*(1-alpha);
      }
    }
    this.pose=view;
    return view;
  }
}

export function cycleKey(code){
  if(code==='ArrowLeft'||code==='KeyA')return -1;
  if(code==='ArrowRight'||code==='KeyD'||code==='KeyJ')return 1;
  return 0;
}

export function spectatorLook(ctrl,target,me,board){
  // Include preferences explicitly. Never forward the watcher's fire, item,
  // movement, aiming or mouse deltas to the feed or back to the server.
  const {cameraFov,cameraMotion,steady,bodyLens,torch}=ctrl;
  return {cameraFov,cameraMotion,steady,bodyLens,torch,board,observer:me,
    yaw:target.yaw,pitch:target.pitch,aim:!!target.aim,fire:false,swayX:0,swayY:0};
}

export function resetLifeControls(ctrl,me){
  Object.assign(ctrl,{yaw:me.yaw,pitch:me.pitch,lookScale:1,swayX:0,swayY:0,
    slot:0,item:'',locate:0,board:false,sprint:false,crouch:false,deploy:false,
    jump:false,fire:false,tap:false,aim:false,switch:false,buy:false,load:false,loadAfterTap:false});
}

export function recovery(state,me){
  if(me.hp>0||!['wave','break'].includes(state.phase))return '';
  const self=me.recover||0,help=me.revive||0;
  if(help>self)return 'Being revived · '+Math.min(99,Math.round(help*50))+'%';
  if(me.bag?.life||self>0){
    // Round up to the next tenth so we never say 0.0 before the server agrees.
    return 'Self-revive · '+(Math.max(1,Math.ceil(20-self*10))/10).toFixed(1)+'s';
  }
  if(state.hunt||state.operation?.status==='evac'||state.phase==='break')return 'Awaiting a teammate revive';
  return 'Revive or return at wave clear';
}
