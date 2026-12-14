import {aimHeight} from 'tide/moat.js';
import {devices,footprint,lifetime} from 'tide/loadouts.js';
import {restoreAlly} from 'tide/field-actions.js';
import {dist,sameLevel,clear,layer,stats,DT} from 'tide/shared.js';

export function deploy(game,p){
  const kind=p.cargo;
  if(p.hp<=0)return;
  if(game.supports.some(d=>d.owner===p.id)){
    game.emit('notice',{id:p.id,text:kind?'One active support at a time  ·  Charge kept':'Support is already active'});return
  }
  if(!kind){game.emit('notice',{id:p.id,text:game.keep?'Order support by radio  ·  B to locate':'Get support at the trader  ·  B to locate'});return}
  const q=footprint(p,game.arena,game.solid,game.supports);
  if(!q){game.emit('notice',{id:p.id,text:'Find open, flat ground  ·  Support kept'});return}
  const life=lifetime(kind,p);
  const s={...q,kind,life,id:++game.uid,owner:p.id,yaw:p.yaw,arrive:kind==='rescue'?1.25:.27,pulse:0};
  if(kind==='sentry'){s.boost=5;s.primed=true}
  game.supports.push(s);p.cargo='';
  game.emit('deployed',{...q,id:p.id,kind});
}

// Resolve an active rescue field before declaring the last survivor lost.
export function rescueWipe(game,players){
  for(const s of game.supports){
    if(s.kind!=='rescue'||s.arrive>0||s.life<=0)continue;
    for(const q of players){
      if(!q.hp&&!q.vault&&q.y<.1&&sameLevel(s,q)&&dist(s,q)<=devices.rescue.reach&&clear(s,q,0,game.solid)){
        restoreAlly(game,game.players.get(s.owner),q,50,'drone');s.pulse=.5;
      }
    }
  }
}
export function tickSupport(game,all){
  for(const s of game.supports){
    if(s.arrive>0){s.arrive=s.arrive<=DT+1e-6?0:s.arrive-DT;continue}
    // Only deployed devices expire at wave end. Preparation time is free.
    if(game.phase!=='wave')continue;
    s.life=s.life<=DT+1e-6?0:s.life-DT;s.pulse-=DT;
    if(s.boost>0&&!s.primed)s.boost=Math.max(0,s.boost-DT);
    if(s.pulse>1e-6||s.life<=0)continue;
    const owner=game.players.get(s.owner);
    if(!owner){s.life=0;continue}
    const field=layer(s,game.solid),range=devices[s.kind].reach;
    const near=b=>sameLevel(s,b)&&dist(s,b)<=range&&clear(s,b,0,field);
    if(s.kind==='sentry'){
      let victim,best=Infinity;
      for(const e of game.foes){
        if(e.hp<=0||e.gate||e.rise||e.crossing||e.kind==='wretch'&&!e.awake)continue;
        const d=dist(s,e);
        if(d<best&&near(e)){victim=e;best=d}
      }
      s.pulse=victim?(s.boost>0?.175:.35):.12;
      if(victim){
        s.primed=false;
        s.yaw=Math.atan2(s.x-victim.x,s.z-victim.z);
        game.emit('assist',{device:s.id,x:s.x,z:s.z,floor:s.floor,point:[victim.x,aimHeight(victim)+victim.floor+(victim.air||0),victim.z]});
        game.damage(owner,victim,(s.boost>0?1.4:.75)*(32+Math.min(26,game.wave*2)),false,true);
      }
    }else if(s.kind==='rescue'){
      s.pulse=.5;
      for(const q of all){
        if(!near(q))continue;
        if(q.hp>0){q.hp=Math.min(100,q.hp+6);continue}
        if(!q.vault&&q.y<.1)restoreAlly(game,owner,q,50,'drone');
      }
    }else{
      s.pulse=4;
      for(const q of all)if(q.hp&&near(q)){
        let changed=false;
        for(const g of q.loadout.slice(0,2)){
          const spec=stats(g);
          if(g.stock<spec.stock){g.stock=Math.min(spec.stock,g.stock+spec.mag);changed=true}
        }
        if(changed)game.emit('notice',{id:q.id,text:'Supply cache  ·  Reserves replenished'});
      }
    }
  }
  game.supports=game.supports.filter(s=>s.life>0);
}
