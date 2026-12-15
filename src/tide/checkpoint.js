// This is a private simulation checkpoint. A network frame loses precision,
// inventory aliases, pending actions and the attack state of each infected.
import {district} from 'tide/ruins.js';
import {solids} from 'tide/shared.js';
import {entries} from 'tide/trail.js';
import {buildGraph} from 'tide/paths.js';
import {entrances} from 'tide/director.js';
import {landmarks} from 'tide/stalking.js';
import {makePose} from 'tide/pose.js';

// Ladder reservations, wall wear and spawn selection depend on reference
// equality. Refer to the current, possibly damaged map by index. Never
// store its visual assets, visibility graphs or per-room collision lists.
const tables=new WeakMap();
function geometry(a){
  if(!tables.has(a)){
    const {gates,ground,below}=entrances(a);
    const parts=[a,...a.fixed,...a.bars,...a.ladders,...a.roofs,...a.rooftop,
      ...a.fixed.platforms,...gates,...ground,...below,...landmarks(a)];
    if(a.alarm?.target)parts.push(a.alarm.target);
    const index=new WeakMap();
    parts.forEach((part,i)=>index.set(part,i));
    tables.set(a,{parts,index});
  }
  return tables.get(a);
}

// Copy the graph once, including cycles and shared objects. A player can be
// a live chase goal, and their loadout refers to the actual inventory clips.
function copy(value,g,saving){
  const {parts,index}=geometry(g.arena);
  const memo=new Map();
  if(saving){
    memo.set(g,{$room:true});
    memo.set(g.solid,{$solid:true});
    // These arrays are scratch space for sampling a clip. The rig constants
    // depend only on kind and id. Retain the moving parts of each pose.
    for(const e of g.foes)if(e.pose){
      const {cycle,move,rate,shock,fast,length,swim,synced,duck,stance}=e.pose;
      memo.set(e.pose,{cycle,move,rate,shock,fast,length,swim,synced,duck,stance:stance&&{...stance}});
    }
  }else{
    memo.set(value.ruins,g.ruins);
    memo.set(value.wires,g.wires);
  }
  function visit(v){
    if(v===null||typeof v!=='object')return v;
    if(memo.has(v))return memo.get(v);
    if(saving&&index.has(v))return {$part:index.get(v)};
    if(!saving){
      if(v.$room)return g;
      if(v.$solid)return g.solid;
      if(v.$part!=null){
        if(!parts[v.$part])throw Error('Incompatible map checkpoint');
        return parts[v.$part];
      }
    }
    const out=v instanceof Map?new Map():v instanceof Set?new Set():
      Array.isArray(v)?new Array(v.length):{};
    memo.set(v,out);
    if(v instanceof Map){for(const [key,item] of v)out.set(visit(key),visit(item))}
    else if(v instanceof Set){for(const item of v)out.add(visit(item))}
    else for(const key of Object.keys(v)){
      // After a bridge or building changes, an old Reel survey, pull or
      // shortcut must be retested against current geometry on the next tick.
      if(saving&&(key==='solid'&&v[key]!==g.solid||key==='surveyMap'&&v[key]!==g.arena))continue;
      out[key]=visit(v[key]);
    }
    return out;
  }
  return visit(value);
}

export function saveMatch(game){
  const {arena,route,cases,solid,emitAction,events,...state}=game;
  return {version:1,map:arena.id,state:copy(state,game,true)};
}

export function restoreMatch(Match,data){
  const s=data?.state;
  if(data?.version!==1||!(s?.players instanceof Map)||!Array.isArray(s.foes)||
    !Array.isArray(s.ruins)||!Array.isArray(s.wires))throw Error('Invalid match checkpoint');
  const g=new Match(s.code,s.solo,data.map,s.hunt,s.capacity);
  if(g.arena.id!==data.map||s.bars?.length!==g.arena.bars.length)throw Error('Incompatible map checkpoint');
  g.ruins=structuredClone(s.ruins);g.wires=structuredClone(s.wires);
  g.arena=district(data.map,g.ruins);
  g.cases=entries(g.arena);
  g.route=buildGraph(g.arena);
  g.solid=solids(g.arena,s.bars,g.wires);
  Object.assign(g,copy(s,g,false));
  for(const e of g.foes)if(e.pose)e.pose=Object.assign(makePose(e.kind,e.id),e.pose);
  return g;
}
