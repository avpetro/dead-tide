import {tapes,tapeNear,tapeCount} from 'tide/blackpine-tapes.js';
import {sound} from 'tide/audio.js';

export function tapeHint(s,p,solid){
  if(!s.keep)return '';
  const i=tapeNear(p,s.tapes,solid);
  if(i<0)return '';
  return '<kbd>E</kbd>Play ranger tape  /  '+tapes[i].time+'<small>The fifth voice · '+tapeCount(s.tapes)+'/3 recovered by your squad</small>';
}
export function playTape(e){
  const q=tapes[e.index];
  if(!q)return '';
  sound('tape',.94,0,e.index,!!e.bonus);
  const tag=e.bonus?'All tapes · +$'+e.bonus+' each':tapeCount(e.mask)+'/3 tapes';
  return q.time+' · '+q.log+'  /  '+tag;
}
