// Forest Service archive. Only the room decides which deck was reached.
// The three reels can be found in any order by different squad members.
import {clear,dist} from 'tide/shared.js';

export const tapeBonus=450;
export const tapes=[
  {x:34,z:0,floor:0,time:'22:10',name:'Roll call',hint:'Cross the east bridge. Find a blue light.',
    log:'Four rangers on duty. Five voices answered roll call.'},
  {x:-28,z:27,floor:0,time:'23:42',name:'Watch change',hint:'Search the southwest corner of the moat.',
    log:'The fifth voice was mine. I had not keyed the radio.'},
  {x:-14,z:-34,floor:0,time:'02:04',name:'The echo',hint:'North of the moat, west of the bridge.',
    log:'I took the batteries out. My voice kept calling from the trees.'}
];
export const tapeCount=mask=>(mask&1)+((mask>>1)&1)+((mask>>2)&1);
export const nextTape=mask=>tapes.find((_,i)=>!(mask&(1<<i)));

export function tapeNear(p,mask,solid){
  if(mask===7||p.hp<=0||p.post!=null||p.held||p.vault||p.shove||Math.abs(p.floor)>.1||p.y>=.8)return -1;
  return tapes.findIndex((q,i)=>{
    if(mask&(1<<i))return false;
    const d=dist(p,q);
    if(d>2.35||d<.43)return false;
    // Stop the sight line at the front of the cabinet's own collider.
    const f=.43/d;
    return clear(p,{x:q.x+(p.x-q.x)*f,z:q.z+(p.z-q.z)*f},.01,solid);
  });
}
export function useTape(g,p){
  if(!g.keep||g.paused||g.shopping||!['wave','break'].includes(g.phase))return false;
  const index=tapeNear(p,g.tapes,g.solid);
  if(index<0)return false;
  g.tapes|=1<<index;
  const bonus=g.tapes===7?tapeBonus:0;
  if(bonus)for(const member of g.players.values())member.points+=bonus;
  g.emit('tape',{index,mask:g.tapes,bonus});
  const tape=tapes[index];
  g.op.events.push({at:Math.floor(g.age),wave:g.wave,text:tape.time+' · '+tape.log+(bonus?' +$'+bonus+' each':'')});
  return true;
}
