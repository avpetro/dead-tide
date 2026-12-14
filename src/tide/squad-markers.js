import {activeEmote,sticker,names,replayBounds} from 'tide/emote-cards.js';
import {Vector3} from 'three';
import {colors,clamp} from 'tide/shared.js';
import {projectLens} from 'tide/camera.js';

// One small DOM node per teammate. Never query layout while projecting the
// frame, and keep these at UI resolution even when the world is downsampled.
const css=`
#tags .squad-marker{
  --ink:#071618;--accent:var(--slot);
  position:absolute;top:0;left:0;z-index:1;visibility:visible;will-change:transform;
  display:flex;align-items:center;gap:6px;height:24px;padding:1px 6px 1px 1px;
  border:1px solid var(--accent);border-radius:4px;background:#041219e8;
  color:white;text-shadow:none;white-space:nowrap;box-shadow:0 1px 4px #000a;
}
.squad-marker b,.squad-marker strong{
  display:grid;place-items:center;width:20px;height:20px;border-radius:50%;
  font:700 14px/1 Mono,monospace;color:var(--ink);background:var(--slot);
}
.squad-marker span{font:16px/1 Cond,sans-serif;letter-spacing:.35px;max-width:min(100px,13vw);overflow:hidden;text-overflow:ellipsis}
.squad-marker small{font:12px/1 Mono,monospace;color:var(--slot)}
.squad-marker strong{display:none;background:#ff655d;color:white;font:700 18px/1 Arial,sans-serif}
#tags .squad-marker.down{--accent:#ff655d;background:#2b0b10f5;z-index:2}
.squad-marker.down strong{display:grid}
.squad-marker.down small{color:white}
.squad-marker .reaction{display:grid;place-items:center;background:#061318;color:#fff;font:15px Cond,sans-serif;max-width:125px;letter-spacing:.35px}
.squad-marker .reaction svg{width:27px;height:27px;filter:drop-shadow(0 1px 2px #0009)}
.squad-marker .reaction[hidden]{display:none}
#tags .squad-marker.reacting{z-index:2;border-radius:12px 12px 3px 12px}
#tags .squad-marker.reacting .reaction{grid-auto-flow:column;gap:5px}
#tags .squad-marker.reacting .reaction svg{animation:dt-bounce .42s cubic-bezier(.3,.8,.2,1.5)}
#tags .squad-marker.reacting span,.squad-marker.reacting small,.squad-marker[data-edge] .reaction em,.scoped .reaction em{display:none}
#tags .squad-marker.reacting .reaction em{font-style:normal}
@keyframes dt-bounce{0%{transform:rotate(-15deg) scale(.24)}60%{transform:rotate(13deg) scale(1.24)}100%{transform:none}}
@media(prefers-reduced-motion:reduce){#tags .squad-marker.reacting .reaction svg{animation:none}}
.squad-marker i{position:absolute;left:50%;top:calc(100% + 6px);width:14px;height:11px;translate:-50% -50%;
  background:var(--accent);clip-path:polygon(0 0,100% 50%,0 100%,20% 50%)}
.squad-marker[data-edge=left] i{left:-10px;top:50%}
.squad-marker[data-edge=right] i{left:calc(100% + 10px);top:50%}
.squad-marker[data-edge=top] i{top:-10px}
.squad-marker[data-edge=bottom] i{top:calc(100% + 10px)}
.squad-marker[data-edge] span,.scoped .squad-marker span,.scoped .squad-marker:not([data-edge]) small{display:none}
#tags .squad-marker[data-edge]{gap:4px}
.scoped #tags .squad-marker:not([data-edge]){padding-right:1px;gap:2px}
@media(max-width:620px){.squad-marker span{display:none}}
`;

export function createSquadMarkers(parent){
  const style=document.createElement('style');
  style.textContent=css;document.head.append(style);
  const markers=new Map(),local=new Vector3(),screen=new Vector3();
  const mission=document.getElementById('mission'),objective=document.getElementById('objective');
  let frame=0;
  function make(id){
    const el=document.createElement('aside');
    el.className='squad-marker';
    el.innerHTML='<b></b><strong>+</strong><span></span><small></small><i></i><div class="reaction" hidden></div>';
    const [number,,name,range,arrow,reaction]=el.children;
    const marker={el,number,name,range,arrow,reaction};
    parent.append(el);markers.set(id,marker);
    return marker;
  }
  function reset(){
    for(const m of markers.values())m.el.remove();
    markers.clear();
  }
  function update(players,me,actors,camera,curve,scoped,age){
    if(players.length<2){if(markers.size)reset();return}
    frame++;
    const w=innerWidth,h=innerHeight,cx=w/2,cy=h/2;
    // Keep the edge indicators clear of the roster, radar and lower stats.
    const preview=activeEmote(me,age)&&replayBounds(w,h,scoped);
    const compact=w<=820||h<=630;
    const roster=(mission?.hidden?68:objective?.hidden?85:h<=600?131:153)+(compact?27:34)*(players.length-1);
    const radar=(compact?122:clamp(h*.18,132,184))+76;
    for(const q of players){
      if(q.id===me.id)continue;
      const m=markers.get(q.id)||make(q.id);
      const action=activeEmote(q,age);
      if(m.action!==action){
        m.action=action;m.reaction.hidden=!action;
        m.reaction.innerHTML=action?sticker(action)+'<em>'+names[action]+'</em>':'';
        m.el.classList.toggle('reacting',!!action);
      }
      const down=q.hp<=0,dy=(q.floor||0)-(me.floor||0);
      const meters=Math.round(Math.hypot(q.x-me.x,q.z-me.z,dy));
      const range=(dy>1.1?'↑ ':dy<-1.1?'↓ ':'')+meters+'m';
      if(m.slot!==q.slot){
        m.el.style.setProperty('--slot',colors[q.slot]);
        m.number.textContent=String(q.slot+1);m.slot=q.slot;
      }
      if(m.name.textContent!==q.name)m.name.textContent=q.name;
      if(m.range.textContent!==range)m.range.textContent=range;
      if(m.down!==down){m.el.classList.toggle('down',down);m.down=down}

      // Follow the interpolated avatar when available. A culled avatar can
      // have a stale transform or no model yet, so use its live position.
      const root=actors.get(q.id)?.root;
      if(root?.visible)local.copy(root.position);
      else local.set(q.x,(q.floor||0)+(q.y||0),q.z);
      local.y+=down?.87:2.18-.58*(q.crouch||0);
      local.applyMatrix4(camera.matrixWorldInverse);
      const front=local.z<-.05;
      if(front)projectLens(screen.copy(local).applyMatrix4(camera.projectionMatrix),curve);
      let x=cx*screen.x,y=-cy*screen.y,angle=Math.PI/2,edge='';
      const outside=!front||Math.abs(x)>cx-16||Math.abs(y)>cy-20||
        (scoped&&Math.hypot(x,y)>.425*Math.min(w,h));
      if(outside){
        // Perspective projection mirrors points behind the camera. Use their
        // unprojected side and depth instead, rotating toward six o'clock.
        const dx=local.x,dy=front?-local.y:Math.max(.001,local.z);
        angle=Math.atan2(dy,dx);
        x=(cx-68)*Math.cos(angle);y=(cy-Math.min(90,cy*.32))*Math.sin(angle);
        edge=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'top':'bottom');
      }else y-=19;
      if(edge!==m.edge){
        if(edge)m.el.dataset.edge=edge;
        else delete m.el.dataset.edge;
        m.edge=edge;
      }
      const half=outside?54:scoped?24:w<=620?54:down?106:94;
      x=clamp(x,-cx+half+6,cx-half-6);
      let top=-cy+24,bottom=cy-24;
      if(Math.abs(x)+half>cx-Math.min(w*.25,240)){
        top=Math.min(-36,-cy+h*.04+(x<0?roster:radar)+24);
        bottom=Math.max(54,cy-190);
      }
      // Spread grouped teammates vertically. Reserve the crosshair even when
      // the player looks straight at a friendly through a magnified optic.
      const ideal=clamp(y,top,bottom);
      y=ideal;
      // On small screens, use the outer margins only if the safe band fills up.
      search:for(let attempt=0;attempt<2;attempt++){
        for(let i=0;i<16;i++){
          const candidate=ideal+Math.ceil(i/2)*(i%2?-34:34);
          if(candidate<top||candidate>bottom||Math.abs(x)<half+18&&Math.abs(candidate)<42)continue;
          if(preview&&cx+x+half>preview.left-14&&cy+candidate>=preview.top-26&&cy+candidate<preview.top+preview.h+48)continue;
          let overlaps=false;
          for(const other of markers.values())if(other.frame===frame&&
            Math.abs(other.x-x)<half+other.half+8&&Math.abs(other.y-candidate)<33){overlaps=true;break}
          if(!overlaps){y=candidate;break search}
        }
        top=-cy+24;bottom=cy-24;
      }
      m.x=x;m.y=y;m.half=half;m.frame=frame;
      m.el.style.transform='translate3d('+Math.round(cx+x)+'px,'+Math.round(cy+y)+'px,0) translate(-50%,-50%)';
      m.arrow.style.transform='rotate('+angle.toFixed(3)+'rad)';
    }
    for(const [id,m] of markers)if(m.frame!==frame){m.el.remove();markers.delete(id)}
  }
  return {update,reset}
}
