// The simulation and the guest preview use the same 25 ms timing rules.
// Only Match has the world, so only Match can award a hit or change a score.
import {DT,stats} from 'tide/shared.js';

const beats=[[.22,'release'],[.60,'seat'],[.83,'lock']];
const precise=n=>Math.round(n*1e6)/1e6;

export function advanceActions(p,emit){
  p.swap=Math.max(0,(p.swap||0)-DT);
  if(!(p.reload>0))return;
  const clip=p.loadout.find(q=>q.id===p.gun),spec=stats(clip);
  const before=p.reload;
  p.reload=Math.max(0,precise(before-DT));
  for(const [at,beat] of beats){
    const threshold=precise(spec.reload*(1-at));
    if(before>threshold&&p.reload<=threshold)emit?.(beat,{id:p.id,gun:p.gun,seq:p.reloadSeq});
  }
  if(!p.reload){
    const take=Math.min(clip.stock,spec.mag-clip.mag);
    clip.stock-=take;clip.mag+=take;
  }
}

// Both sides predict only the recovery and interruption. Contact and
// damage are decided once, by the host, and never inferred from a keypress.
export function beginMelee(p,age){
  if(!p.hp||p.held||p.vault||p.post!=null||p.swap>.001||p.meleeUntil>age+.0001)return false;
  p.swap=.55;
  p.meleeUntil=precise(age+p.swap);
  p.reload=p.reloadSeq=0;
  return true;
}

export function useActions(p,i,age,emit){
  const clip=p.loadout.find(q=>q.id===p.gun);
  const spec=stats(clip);
  if((i.load||(!clip.mag&&i.fire))&&clip.mag<spec.mag&&clip.stock>0&&p.reload<=0){
    p.reload=precise(spec.reload);
    p.reloadSeq=i.seq;
    emit?.('load',{id:p.id,gun:p.gun,seq:i.seq});
  }
  // A held click across a swap or a reload must never spend a charge.
  if(i.fire&&(!spec.special||i.tap)&&clip.mag>0&&age+.0001>=(p.readyAt[p.gun]||0)&&p.reload<=0&&p.swap<=.0001){
    clip.mag--;
    if(spec.special)p.bag.rocket=clip.mag+clip.stock;
    p.readyAt[p.gun]=age+spec.delay;
    return spec;
  }
  return null;
}

// Remaining times travel with the acknowledged input, independent of the two
// computers' wall clocks. Serialize only equipped slots.
export function actionState(p,age){
  return {
    primarySlot:p.primarySlot||1,swap:precise(Math.max(0,p.swap)),
    ...(p.meleeUntil>age+.0001?{meleeUntil:p.meleeUntil}:{}),
    cooldown:p.loadout.map(q=>precise(Math.max(0,(p.readyAt[q.id]||0)-age))),
    reload:precise(p.reload),reloadSeq:p.reload>0?p.reloadSeq:0
  };
}
