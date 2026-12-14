import {DT} from 'tide/shared.js';
import {selectSlot} from 'tide/controls.js';
import {advanceActions,beginMelee,useActions} from 'tide/action-clock.js';

// Detached view of a host snapshot. Inventory and cooldowns must never leak
// into the acknowledged state used by the shop, collisions, and other players.
function copy(p){
  return {...p,bag:{...p.bag},loadout:p.loadout.map(g=>({...g})),readyAt:{...p.readyAt}};
}

export function guestView(mine,age){
  const p=copy(mine);
  // Older hosts didn't publish cooldowns or label events. Preserve their
  // normal feedback until everyone reloads the updated page.
  if(Array.isArray(mine.cooldown)){
    p.actionAge=age;
    p.loadout.forEach((q,n)=>{p.readyAt[q.id]=age+(mine.cooldown[n]||0)});
  }
  return p;
}

export function advanceView(p,i,emit){
  if(p.held)return;
  if(p.actionAge===undefined||!p.hp){selectSlot(p,i.slot);return}
  p.actionAge+=DT;
  advanceActions(p,emit);
  if(p.meleeUntil>p.actionAge+.0001)return;
  if(i.item==='melee'){beginMelee(p,p.actionAge);return}
  if(i.item==='post'||(p.post!=null&&!i.f&&!i.r&&!i.jump&&!i.slot&&!i.use&&!i.item))return;
  const previous=p.gun;
  selectSlot(p,i.slot);
  if(previous!==p.gun){p.swap=.175;p.reloadSeq=0}
  if(useActions(p,i,p.actionAge,emit))emit?.('shot',{id:p.id,gun:p.gun,seq:i.seq,held:!i.tap});
}

const localTypes=new Set(['shot','load','release','seat','lock']);
const key=e=>[e.id,e.type,e.gun,e.seq].join(':');

// An edge can be rendered before the next fixed tick, then replayed against
// several snapshots. Play local effects once. Never predict the outcome.
export class GuestActions {
  constructor(play){
    this.played=new Map();
    this.emit=(type,fields)=>{
      const event={...fields,type,preview:true};
      if(this.played.has(key(event)))return;
      this.record(event,true);
      play(event);
    };
  }
  reset(){this.played.clear()}
  record(event,predicted){
    this.played.set(key(event),{event,predicted});
    if(this.played.size>256)this.played.delete(this.played.keys().next().value);
  }
  // Show a click or R on the very next drawn frame, even when the 40 Hz
  // simulation hasn't reached its next tick. No commands are sent here.
  preview(p,i){
    if(!p.hp||p.actionAge===undefined)return {...p};
    const view=copy(p);
    advanceView(view,i,this.emit);
    return view;
  }
  confirm(e,id){
    if(e.id!==id||!localTypes.has(e.type)||!Number.isSafeInteger(e.seq))return e;
    let entry=this.played.get(key(e));
    // A held action can land a tick or two earlier or later on a jittery
    // connection. Never use the nearby match for a separate, deliberate tap.
    if(!entry&&e.type==='shot'&&e.held){
      for(const candidate of this.played.values()){
        const q=candidate.event;
        if(candidate.predicted&&q.type==='shot'&&q.id===id&&q.gun===e.gun&&q.held&&
            Math.abs(e.seq-q.seq)<=2){entry=candidate;break}
      }
    }
    const played=!!entry;
    if(entry)entry.predicted=false;
    this.record(e,false);
    return played?{...e,alreadyPlayed:true}:e;
  }
}
