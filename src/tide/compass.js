import {stationGuide} from 'tide/station-guide.js';
import {nextTape} from 'tide/blackpine-tapes.js';
import {projectLens} from 'tide/camera.js';
import {Vector3} from 'three';
import {missions,powers,availableObjectives} from 'tide/operations.js';
import {colors,dist,clamp} from 'tide/shared.js';
import {fieldKits} from 'tide/field-kits.js';
import {siteGuide,siteColor} from 'tide/site-ui.js';
const $=id=>document.getElementById(id);
const node=document.createElement('div'),hints=document.createElement('div');
node.id='dt-waypoints';hints.id='dt-training';
$('hud').append(node,hints);
const slots=[],v=new Vector3();
let training=false;
const goals=$('objective'),target=$('target'),goal=$('goal'),bar=$('goalbar');
function set(el,s){if(el.textContent!==s)el.textContent=s}
const floor=q=>q.floor<-.8?'B1':q.floor>6?'Roof':q.floor>2.8?'2F':'1F';
export function resetView(){
  goals.hidden=true;hints.hidden=true;
  try{training=!localStorage.getItem('tide-schooled')}catch{training=true}
}
function coach(s,p,arena){
  if(!p.hp||p.held||p.post!=null||s.players.some(q=>q.pinned))return '';
  const o=s.operation;
  if(o?.status==='offer')return (o.lastHold?o.lastHold+'   ·   ':'')+'J '+(o.votes.includes(p.id)?'cancel vote':'vote for early pickup')+'   ·   '+o.votes.length+'/'+s.players.filter(q=>q.hp>0&&!q.bot).length+'   ·   No full win';
  if(o?.status==='evac')return 'Stay inside the pickup zone   ·   Faster with the whole squad';
  if(o?.site){
    if(s.phase==='break'&&(!s.wave||s.timer<10)){
      if(s.map==='aquarium')return 'Line up at opposite pumps. The water only hits infected.';
      if(s.map==='mesa')return 'Split up between pylons. Anyone can cross a live wire safely.';
      return 'Split up or carry both embers yourself. The second delivery rings the bell.';
    }
    return '';
  }
  if(s.map==='fortress'&&s.keep){
    if(s.phase==='break'){
      const clue=nextTape(s.tapes);
      if(!s.wave&&s.age<7)return 'Hold E at bridge wheels   ·   K boards windows';
      if(s.wave===1&&s.timer>9)return 'E to build or upgrade   ·   H on the roof marks the drone pad';
      if(s.wave>1&&clue&&s.timer>12)return 'Ranger tapes   /   '+clue.hint+'   ·   Hold M for the log';
    }
    return '';
  }
  const d=o?.defense;
  if(d?.hp&&s.phase==='break'&&(s.wave||!training||s.age>6))
    return 'Hold any floor or roof through the last kill   ·   E for free ammo downstairs';
  if(d?.hp&&s.phase==='wave'&&(!d.inside||!d.qualified))
    return 'Keep a survivor inside for 2/3 of the wave and the final kill   ·   '+d.control+'% held';
  if(o&&s.map==='vesper'){
    const i=arena.mission.nodes.findIndex(q=>dist(q,p)<=2.7&&Math.abs((q.floor||0)-p.floor)<1.1);
    if(i>=0&&o.index===i&&o.status==='active')return '4 Lift   ·   5 Lights   ·   6 Shutters   /   '+powers[o.choice].toUpperCase();
    if(i>=0&&o.power==='lift')return 'J   /   Ride to '+arena.mission.nodes[(i+1)%3].name;
  }
  if(o?.status==='brief')return missions[s.map][2];
  if(!training)return '';
  if(s.age<5)return 'WASD or arrows to move   ·   Mouse to look   ·   Left click to fire';
  if(s.age<10)return 'Hold M for the map   ·   B locate trader   ·   E interact';
  if(s.age<15)return 'Y or middle click ping   ·   T use '+(fieldKits[p.kit]?.name||'kit');
  if(s.age<23)return 'Right click aim   ·   R reload   ·   Scroll to switch';
  if(s.age<35&&s.players.some(q=>!q.hp))return 'Hold E beside a downed teammate to revive';
  if(s.age<28)return 'C crouch   ·   Jump toward a ledge to climb';
  if(s.age<32)return 'Hold U for reactions   ·   Release to send';
  if(s.age<40&&s.age>32)return 'Hold E to repair barricades   ·   K board or repair windows';
  if(!s.keep&&s.age<47&&s.age>=40)return 'Miniguns   ·   M2 upstairs   ·   MR on roofs   ·   P to mount or leave';
  if(s.age>55){
    training=false;try{localStorage.setItem('tide-schooled','1')}catch{}
  }
  return '';
}
export function overlay(s,p,view,arena,cam,hidden,mouseTip=''){
  node.hidden=hidden;hints.hidden=true;$('help').hidden=hidden;
  const o=s.operation,mode=o?.status;
  const list=availableObjectives(arena.mission,s.map,o,view.id);
  const keep=s.map==='fortress'&&s.keep;
  const hold=mode==='defend'?o.defense:null;
  goals.hidden=!list.length&&!keep&&!hold&&!o?.site;
  bar.style.background='';
  let guide;
  if(keep){
    guide=stationGuide(s,p,arena);
    const {hp,active,urgent,info}=guide;
    const objective=hp===null?'Stay alive':'Generator '+hp+'%';
    set(target,objective+' · '+active+'/8 roof pads');
    set(goal,info);
    bar.style.width=(hp??active/8*100)+'%';
    bar.style.background=urgent?'#ff795d':hp!==null&&hp<70?'#ffcc4e':'#7df6cc';
  }else if(o?.site){
    const status=siteGuide(s,view);
    set(target,status.title);set(goal,status.line);
    bar.style.background=status.color;
    bar.style.width=(status.percent*100)+'%';
  }else if(hold){
    const prep=s.phase==='break';
    set(target,(hold.hp?(prep?'Next · ':'Hold · '):'Lost · ')+hold.name+(hold.hp?' · +$'+hold.prize:''));
    set(goal,!hold.hp?'No bonus · clear the wave':prep?o.lastHold||'Any floor or roof · ammo on 1F':
      hold.hp+'% intact · '+(hold.inside?hold.inside+' holding':'Return now')+' · '+hold.invaders+' infected');
    bar.style.width=hold.hp+'%';
    bar.style.background=!prep&&(!hold.inside||hold.hp<=30)?'#ff795d':hold.invaders?'#ffcc4e':'#7df6cc';
  }else if(list.length){
    const title=mode==='offer'?'Early pickup':mode==='evac'?'Extract now':missions[s.map][1];
    const bonus=[180,240,320][o.index];
    set(target,title+' · '+(mode==='brief'?'next wave':o.seconds+'s'));
    let info=mode==='offer'?'J vote · Unanimous only':mode==='evac'?arena.mission.exit.name:
      (s.map==='town'&&o.carrier?'Deliver to ':s.map==='town'?'Collect at ':'')+(list.length>1?'Pick a porch':list[0].name)+' · +$'+bonus;
    set(goal,info);bar.style.width=(o.progress*100)+'%';
  }
  if(hidden)return;
  const hint=mouseTip||((keep||o?.site)&&$('prompt').textContent?'':coach(s,p,arena));
  hints.hidden=!hint;$('help').hidden=!!hint;set(hints,hint);
  let n=0;
  const used=[],w=innerWidth,h=innerHeight;
  function marker(q,title,color,channel){
    if(!q||!cam)return;
    const trapped=!!q.held,height=(q.floor||0)+(trapped?q.y||0:0);
    const distance=Math.round(Math.hypot(view.x-q.x,view.z-q.z,view.floor-height));
    let item=slots[n++];
    if(!item){item=document.createElement('span');slots.push(item);node.append(item)}
    item.hidden=false;
    item.classList.toggle('rescue',trapped);
    v.set(q.x,height+(q.pinned?1.15:1.45),q.z).applyMatrix4(cam.matrixWorldInverse);
    const behind=v.z>=-.05,right=v.x>=0;
    if(!behind)projectLens(v.applyMatrix4(cam.projectionMatrix),cam.userData?.curve||0);
    const out=behind||Math.abs(v.x)>.8||Math.abs(v.y)>.73;
    const dir=!out?'◇':behind?right?'›':'‹':Math.abs(v.x)>.8?v.x>0?'›':'‹':v.y>0?'↑':'↓';
    const x=clamp(behind?right?w:0:(v.x+1)*w/2,80,w-80);
    let y=clamp(behind?h*.50:(1-v.y)*h/2,h*.18,h*.76);
    if(x<230||x>w-215)y=clamp(y,h*.45,h*.68);
    // Keep the rescue marker above the interaction prompt, even while
    // looking down at the survivor on a short landscape screen.
    if(trapped&&Math.abs(x-w/2)<210&&y>h*.57)y=h*.57;
    if(Math.abs(x-w/2)<95&&Math.abs(y-h/2)<53)y=h/2-(trapped?clamp(h*.08,28,62):62);
    for(let i=0;i<7&&used.some(a=>Math.abs(a.x-x)<150&&Math.abs(a.y-y)<23);i++)y+=y<h*.72?24:-96;
    used.push({x,y});
    set(item,dir+' '+(channel||'')+title+' · '+(floor(q)!==floor(view)?floor(q)+' ':'')+distance+'m');
    item.style.color=color;item.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0) translate(-50%,-50%)';
    item.style.opacity=mode==='brief'&&!channel?'.77':'1';
  }
  // A lost ping or an off-screen attack must never hide a rescue target.
  for(const q of s.players)if(q.held&&q.hp&&q.id!==view.id)
    marker(q,q.pinned?'PINNED':'SNARED','#fff2df',(q.slot+1)+' / ');
  for(const q of s.signals||[])marker(q,q.label,colors[q.slot],(q.slot+1)+' / ');
  if(guide)for(const {q,title,color} of guide.markers)marker(q,title,color);
  if(hold?.hp){
    if(dist(hold,view)>3.2||floor(hold)!==floor(view))
      marker(hold,dist(hold,view)<9?'Ammo':hold.name,hold.inside?'#ffda85':'#ffaf78');
  }else if(o?.site){
    // Show a single useful bearing. All alternatives remain on M and the radar.
    const returning=o.site.carry?.includes(view.id);
    const q=returning?arena.mission.nodes[2]:list.reduce((a,b)=>!a||dist(view,b)<dist(view,a)?b:a,null);
    if(q&&(dist(q,view)>2.45||floor(q)!==floor(view)))marker(q,q.name,siteColor[s.map]);
  }else for(const q of list)marker(q,q.name||'Case',mode==='evac'?'#74ffdb':'#ffda85');
  if(mode==='offer'&&o.defense?.hp)marker(o.defense,'Next · '+o.defense.name,'#ffda85');
  while(n<slots.length)slots[n++].hidden=true;
}
