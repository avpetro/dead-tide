// Shared by the room, the interaction prompt, the tactical map and 3D effects.
// All timers are in simulation seconds. Pausing never eats a combo window.
import {clear,dist} from 'tide/shared.js';

export const rescueGoal=3,sitePrize=200,useRadius=2.45;
export const travel=3,returnWindow=12,linkWindow=15,fenceTime=14,triangleTime=16,pealTime=6,pealRadius=21;
export const edges=[[0,1],[1,2],[2,0]];
export function siteIndex(p,id,m,solid){
  if(!p||p.hp<=0||p.held||p.pinned||p.shove||p.vault||p.post!=null||p.y>.84||Math.abs(p.floor)>.32)return -1;
  return m.nodes.findIndex((q,i)=>(id!=='aquarium'||i<2)&&dist(p,q)<=useRadius&&clear(p,q,0,solid));
}
export function siteTargets(m,id,s,viewer){
  if(!s||s.awarded||s.stage==='recharge')return [];
  if(id==='aquarium')return s.stage==='sweep'?[m.nodes[s.from^1]]:m.nodes.slice(0,2);
  if(id==='mesa')return m.nodes.filter((_,i)=>!(s.mask&(1<<i)));
  const list=m.nodes.slice(0,2).filter((_,i)=>!(s.mask&(1<<i))&&!s.carry[i]);
  if(s.carry.some(Boolean)&&(!viewer||s.carry.includes(viewer)||!list.length))list.push(m.nodes[2]);
  return list;
}
// Front position is identical online and offline. A second pump fired before
// the water arrives queues the return behind the first front.
export function washFront(m,s,time){
  if(s.stage!=='sweep'&&s.stage!=='backwash')return null;
  const back=s.stage==='backwash'&&time>=s.backAt;
  const at=back?s.backAt:s.at,age=time-at;
  if(age<0||age>travel)return null;
  const n=back?s.from^1:s.from;
  const start=m.nodes[n].z,end=m.nodes[n^1].z;
  return {z:start+(end-start)*age/travel,dir:Math.sign(end-start),back,at,age};
}
export function liveEdge(s,i,j){
  return (s.stage==='fence'||s.stage==='triangle')&&!!(s.mask&(1<<i))&&!!(s.mask&(1<<j));
}
