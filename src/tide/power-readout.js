// The card and HUD show one ordinary hit, before target-specific bonuses.
// The reticle separately displays the match's confirmed total for the shot.
import {boostedDamage,stats} from 'tide/shared.js';

export function damageText(spec,buffs){
  const power=Math.round(boostedDamage(spec.power,buffs));
  return spec.pellets?power+'×'+spec.pellets:String(power);
}

export function upgradeText(clip,level,buffs){
  const before=stats({...clip,level:level-1}),after=stats({...clip,level});
  return damageText(before,buffs)+' → '+damageText(after,buffs)+' DMG';
}

// A radio order may land after the player switched slots or stored the weapon.
export function forgedText(event,p,buffs){
  if(!event.gun)return event.text;
  const clip=p.loadout.find(c=>c.id===event.gun)||{id:event.gun,magType:p.storedMags?.[event.gun]};
  return stats(clip).name+' Lv '+event.level+' · '+upgradeText(clip,event.level,buffs);
}

export function boostText(s){
  const left=Math.ceil(s.buffs?.surge||0);
  return left>0?'2× damage · '+left+'s'+(s.phase==='break'?' saved':''):'';
}
