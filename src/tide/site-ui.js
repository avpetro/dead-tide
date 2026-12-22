// Read-only view of the shared snapshot. This is also used by spectators.
import {keyLabel} from 'tide/bindings.js';
import {siteMaps} from 'tide/map-list.js';
import {siteIndex,rescueGoal,returnWindow,linkWindow,fenceTime,triangleTime} from 'tide/site-rules.js';

export const siteColor={aquarium:'#7deaff',mesa:'#9bd3ff',abbey:'#ffce72'};
const seconds=(world,s)=>Math.max(0,Math.ceil(s.until-world.age));
const count=mask=>Number(!!(mask&1))+Number(!!(mask&2));
const has=(s,i)=>!!(s.mask&(1<<i));
export function siteGuide(world,p){
  const {map,operation:o}=world,s=o.site,info=siteMaps[map],endless=world.options?.endless;
  const E=keyLabel('E'),time=seconds(world,s);
  const title=info.power+' · '+o.done+(endless?' secured':'/'+rescueGoal+' for pickup');
  let percent=0,line='';
  if(world.phase==='break'){
    line=map==='aquarium'?'Pick a pump at either end':map==='mesa'?'Choose a starting pylon':'Find either lit brazier';
    percent=endless?0:o.done/rescueGoal;
  }else if(s.awarded){
    percent=1;
    line=map==='mesa'&&s.stage==='triangle'?'All wires live · '+time+'s':
      map==='aquarium'&&s.stage==='backwash'?'Return wave · safe to cross':
      map==='abbey'&&s.stage==='peal'?'Bell rung · squad restored':
      !endless&&o.done>=rescueGoal?'Clear wave for pickup':'Secured · clear the wave';
  }else if(s.stage==='recharge'){
    line='Try again in '+time+'s';percent=1-time/6;
  }else if(map==='aquarium'){
    line=s.stage==='ready'?E+' at either pump':E+' at '+(s.from===1?'north':'south')+' pump · '+time+'s';
    if(s.stage==='sweep')percent=(s.until-world.age)/returnWindow;
  }else if(map==='mesa'){
    if(s.stage==='ready')line=E+' to link three pylons';
    else{
      const missing=['A','B','C'].filter((_,i)=>!has(s,i)).join(' or ');
      line=E+' at '+missing+' · '+time+'s';
      percent=(s.until-world.age)/(s.stage==='prime'?linkWindow:fenceTime);
    }
  }else{
    const lit=count(s.mask),held=s.carry.filter(who=>who===p.id).length;
    const found=s.carry.filter(Boolean).length+lit;
    percent=(lit+found)/4;
    if(held)line='Carrying '+held+' · '+E+' at bell rope';
    else if(found===2)line='Cover the route to the bell';
    else line=E+' to take '+(found?'last ember':'embers')+' · '+lit+'/2 at bell';
  }
  if(s.stage==='triangle')percent=(s.until-world.age)/triangleTime;
  return {title,line,percent:Math.max(0,Math.min(1,percent)),color:siteColor[map]};
}
// Only fixed labels enter the interaction HTML. Player names never do.
export function siteHint(world,p,mission,solid){
  const s=world.operation?.site,id=world.map;
  // Once secured, leave the sight line and the weapon prompts unobstructed.
  if(!s||s.awarded)return '';
  const i=siteIndex(p,id,mission,solid);
  if(i<0)return '';
  const name=mission.nodes[i].name,button='<kbd>E</kbd>';
  if(world.phase!=='wave')return name+' · Ready when the wave starts';
  if(s.stage==='recharge')return 'Recharging · '+seconds(world,s)+'s';
  if(id==='aquarium'){
    if(s.stage==='ready')return button+'Flush tunnel<small>Use the opposite pump within '+returnWindow+'s</small>';
    if(s.from===i)return 'Use the opposite pump · '+seconds(world,s)+'s';
    return button+'Send return wave';
  }
  if(id==='mesa'){
    if(has(s,i))return 'Linked · Find another pylon';
    if(s.stage==='ready')return button+'Charge '+name+'<small>Link a second pylon within '+linkWindow+'s</small>';
    return button+(s.stage==='prime'?'Start electric fence':'Close the circuit');
  }
  if(i!==2){
    if(has(s,i))return 'Ember delivered';
    if(s.carry[i])return s.carry[i]===p.id?'Bring your ember to the bell':'A teammate has this ember';
    return button+'Take ember<small>Carry one or both to the bell</small>';
  }
  const held=s.carry.filter(q=>q===p.id).length;
  if(!held)return 'Bring embers · '+count(s.mask)+'/2 at bell';
  return button+(count(s.mask)+held===2?'Ring the bell<small>Revive and heal the squad</small>':'Leave ember at bell');
}
