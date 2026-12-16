// Voices are picked locally from actual enemies. No extra position packets or
// off-map fake zombies. A scream, unlike a local snarl, is a squad event.
const common=new Set(['walker','runner','sprinter','brute']);
const clamp=x=>Math.min(1,Math.max(0,x));
export function spatialVoice(e,p,act){
  const x=e.x-p.x,z=e.z-p.z,y=(e.floor??e.y??0)-(p.floor||0)-(p.y||0);
  const d=Math.hypot(x,y,z),yaw=p.yaw||0;
  if(!Number.isFinite(d))return null;
  const side=(x*Math.cos(yaw)-z*Math.sin(yaw))/Math.max(1,d);
  const wretch=e.kind==='wretch',boss=!!e.strain||e.kind==='warden';
  if(wretch&&act==='rage'){
    // Retain the dry attack in both ears even at opposite corners or in B1.
    const far=clamp(d/88);
    return {level:1.27-.48*far,stereo:side*(.62-.29*far),distance:far*.38,alert:true};
  }
  const quiet=act==='prowl'||act==='spawn';
  const range=boss?84:wretch?(act==='hush'?32:43):common.has(e.kind)?(act==='snarl'?15:32):quiet?33:49;
  if(d>=range)return null;
  const scale=wretch?(act==='pursuit'?1.04:act==='hush'?.79:.97):
    act==='snarl'?.97:quiet?(common.has(e.kind)?.64:.74):boss?.87:1.1;
  const level=scale*(1-clamp((d-2)/(range-2)))**1.15;
  // The marked survivor must hear the windup, even across a long street.
  const warning=e.prey===p.id&&p.id!=null&&(act==='aim'||act==='cast'||act==='crouch'||act==='leap');
  return {level:Math.max(warning?.64:0,level*(Math.abs(y)>2.1?.62:1)),
    stereo:side*.87,distance:Math.min(warning?.51:1,d/range)};
}

export function createChorus(play,random=Math.random){
  const voices=new Map(),cooldown=new Map();
  let local=0,far=0,special=0,quietUntil=0,alarm;
  function stop(id){
    voices.get(id)?.end();voices.delete(id);
  }
  function event(e,p){
    const act=e.type==='horror'?e.act:e.type;
    if(!['horror','windup','shock'].includes(e.type))return;
    stop(e.id);
    if(act==='shock')return;
    const end=play(e,p,act);
    if(!end)return;
    // Keep the map-wide cue separate: killing the Wretch in her windup
    // must not silence a scream already sent to the other three players.
    if(e.kind==='wretch'&&act==='rage'){
      alarm?.();alarm=end;quietUntil=2.65;
    }else if(act!=='burst'&&act!=='hush'){
      voices.set(e.id,{end,left:3.05});
    }
    if(act!=='spawn')special=Math.max(special,1.45);
  }
  function update(dt,s,p){
    if(s.paused||s.phase!=='wave')return;
    for(const [id,v] of voices){
      if((v.left-=dt)<=0||!s.enemies.some(q=>q.id===id))stop(id);
    }
    for(const [id,left] of cooldown){
      if(left<=dt)cooldown.delete(id);
      else cooldown.set(id,left-dt);
    }
    if((quietUntil-=dt)>0)return;
    local-=dt;far-=dt;special-=dt;
    if(local>0&&far>0&&special>0)return;
    let near,away,other,witch,n=15,f=32,b=33,count=0;
    for(const e of s.enemies){
      const d=Math.hypot(e.x-p.x,e.z-p.z,(e.floor??e.y??0)-(p.floor||0));
      if(d>43)continue;
      if(common.has(e.kind)&&d<15)count++;
      if(voices.has(e.id)||cooldown.has(e.id))continue;
      if(e.kind==='wretch'){
        if(e.act==='roam'||e.act==='sleep'||e.act==='rage'&&e.wind>=1)witch=e;
      }else if(common.has(e.kind)){
        if(d<n){near=e;n=d}
        else if(d>=15&&d<f){away=e;f=d}
      }else if(e.act==='pin'&&d<9){
        call(e,'pin',1.89);
      }else if(!e.act&&d<b){other=e;b=d}
    }
    function call(e,act,time){
      const end=play(e,p,act);
      cooldown.set(e.id,time);
      if(end)voices.set(e.id,{end,left:Math.min(time,2.98)});
    }
    if(witch){
      const angry=witch.act==='rage';
      call(witch,angry?'pursuit':'prowl',(angry?2.4:4.25)+random()*1.3);
      special=Math.max(special,1.45);local=Math.max(local,.49);far=Math.max(far,.93);
    }else if(special<=0&&other){
      call(other,'prowl',3.6+random()*1.7);special=1.64+random()*.95;
      local=Math.max(local,.32);far=Math.max(far,.67);
    }
    if(local<=0){
      if(near){
        call(near,n<5.8||near.attack>0?'snarl':'prowl',1.42+random()*.67);
        local=(count>=4?.63:.96)+random()*.62;far=Math.max(far,.32);
      }else local=.14;
    }
    if(far<=0){
      if(away){
        call(away,'prowl',3.4+random()*1.7);
        far=(count>=4?2.6:1.52)+random()*1.28;
      }else far=.31;
    }
    if(special<=0)special=.22;
  }
  function reset(){
    for(const v of voices.values())v.end();
    alarm?.();alarm=null;
    voices.clear();cooldown.clear();quietUntil=0;local=.14;far=.54;special=0;
  }
  return {update,event,reset};
}
