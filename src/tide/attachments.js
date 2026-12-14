import {stats} from 'tide/shared.js';

// A compact per-weapon ownership mask travels with the two equipped slots.
// The same quote drives the price shown at the counter and host settlement.
export const parts={
  sight:{
    standard:{name:'Factory',cost:0,bit:0},
    dot:{name:'Red dot',cost:150,bit:1},
    holo:{name:'Holo ring',cost:225,bit:2},
    scope:{name:'2× scope',cost:325,bit:4},
    arc:{name:'Arc',cost:275,bit:64},
    prism:{name:'3× prism',cost:525,bit:128}
  },
  magType:{
    standard:{name:'Standard',cost:0,bit:0},
    quick:{name:'Quick',cost:350,bit:8},
    extended:{name:'Extended',cost:450,bit:16},
    ion:{name:'Ion cell',cost:675,bit:32},
    surge:{name:'Surge',cost:725,bit:256},
    dense:{name:'Dense',cost:575,bit:512}
  }
};
export function quote(p,item){
  if(typeof item!=='string'||item.length>36)return;
  const [prefix,id,key,value,...extra]=item.split(':');
  if(prefix!=='fit'||extra.length||!Object.hasOwn(parts,key)||!Object.hasOwn(parts[key],value))return;
  const clip=p.loadout.find(g=>g.id===id);
  if(!clip||clip.id==='rocket')return;
  const part=parts[key][value];
  const equipped=(clip[key]||'standard')===value;
  const cost=(clip.unlocked&part.bit)?0:part.cost;
  return {clip,key,value,cost,equipped,part};
}
export function fit(p,q){
  const {clip,key,value,cost,equipped,part}=q;
  if(equipped||p.points<cost)return false;
  p.points-=cost;
  clip.unlocked=(clip.unlocked||0)|part.bit;
  clip[key]=value;
  if(key==='magType'){
    const total=clip.mag+clip.stock,spec=stats(clip);
    clip.mag=Math.max(total-spec.stock,Math.min(spec.mag,clip.mag));
    clip.stock=total-clip.mag;
    if(clip.id===p.gun)p.reload=0;
  }
  return true;
}
