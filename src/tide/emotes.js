import {bindings,keyLabel} from 'tide/bindings.js';
import {Scene,Color,HemisphereLight,DirectionalLight,PerspectiveCamera,Vector4,Vector2} from 'three';
import {finishBy} from 'tide/finishes.js';
import {createActor} from 'tide/actors.js';
import {activeEmote,reactions,shownEmote,names,filterEmotes,sticker,replayBounds} from 'tide/emote-cards.js';

const css=`
#dt-reactions,#dt-replay{position:absolute;pointer-events:none;text-shadow:none;z-index:22;font:16px/1 Cond,sans-serif;letter-spacing:1px;color:#f0f9f6}
#dt-reactions[hidden],#dt-replay[hidden]{display:none!important}
#dt-reactions{inset:0;display:grid;place-items:center;background:radial-gradient(circle at center,#051010c9,#07151650 46%,transparent 90%)}
#dt-reactions nav{position:relative;width:min(68vh,84vw,430px);aspect-ratio:1;border-radius:50%;filter:drop-shadow(0 7px 24px #0007)}
#dt-reactions nav>svg{width:100%;height:100%}
#dt-reactions .wedge{fill:#0c2126ef;stroke:#76929391;stroke-width:.8;transition:fill .1s}
#dt-reactions .wedge.hot{fill:#e56130;stroke:#ffb285;stroke-width:1.4}
#dt-reactions .entry{position:absolute;transform:translate(-50%,-50%);display:grid;place-items:center;gap:2px;width:13%;text-align:center}
#dt-reactions .entry svg{width:84%;height:auto;filter:drop-shadow(0 2px 0 #0006);transition:transform .13s}
#dt-reactions .entry.hot svg{transform:scale(1.13) translateY(-3%)}
#dt-reactions kbd{background:#041013;border:1px solid #32484a;color:white;border-radius:3px;display:inline-flex;justify-content:center;align-items:center;font:clamp(10px,1.65vh,13px)/1 Mono,monospace;padding:2px 4px;line-height:1}
#dt-reactions .entry.hot kbd{color:#ffdaba;border-color:#ffad7a}
#dt-reactions .hub{display:grid;place-content:center;position:absolute;width:45%;height:45%;top:27.5%;left:27.5%;border:1px solid #65858475;border-radius:50%;text-align:center;background:#0a1618f7;box-shadow:inset 0 0 35px #30555661}
#dt-reactions .hub small,#dt-reactions footer{font-size:clamp(10px,1.6vh,14px);letter-spacing:.12em;text-transform:uppercase;color:#b6d3cf}
#dt-reactions .hub strong{font:clamp(15px,min(4.6vw,4vh),27px)/1.3 Cond,sans-serif;letter-spacing:1px;text-transform:uppercase;color:#ff986b;margin:3px 0}
#dt-reactions footer{position:absolute;left:0;bottom:5.5%;width:100%;display:block;text-align:center;text-shadow:0 1px 3px #000;color:#ecfefa}
#dt-reactions .needle{position:absolute;left:calc(50% - 5px);top:calc(50% - 5px);width:10px;height:10px;border:2px solid white;border-radius:50%;background:#ff8447;box-shadow:0 1px 4px #000}
#dt-replay{border:1px solid var(--crew,#6bd7c5ad);box-shadow:0 4px 12px #0006;background:linear-gradient(90deg,#1f5e674d,#1540441f);border-radius:4px}
#dt-replay svg{position:absolute;top:-6px;left:-11px;width:38px;height:38px;filter:drop-shadow(0 1px 3px #0009)}
#dt-replay small{position:absolute;top:4px;right:6px;font:11px/1 Mono,monospace;color:#80e2c9;letter-spacing:.08em}
#dt-replay b{position:absolute;top:100%;left:-1px;right:-1px;padding:5px 3px;background:#071819ee;border-bottom:2px solid #74ddca;text-transform:uppercase;font:14px/1 Cond,sans-serif;white-space:nowrap;text-align:center}
#dt-replay i{position:absolute;top:100%;margin-top:24px;left:-1px;width:calc(100% + 2px);height:2px;background:var(--crew,#ff814d);transform-origin:0 50%}
#dt-replay.icon-only{background:#06171be8}
#dt-replay.icon-only small{display:none}
#dt-replay.icon-only svg{top:3px;left:50%;width:36px;height:36px;transform:translateX(-50%)}
@media(prefers-reduced-motion:reduce){#dt-reactions .entry svg,#dt-reactions .wedge{transition:none}}
`;

const tau=2*Math.PI;
const point=(r,a)=>[180+r*Math.sin(a),180-r*Math.cos(a)].map(v=>v.toFixed(2)).join(' ');
function wedge(i,count){
  const a=(i-.5)*tau/count+.014,b=(i+.5)*tau/count-.014;
  return '<path class="wedge" d="M'+point(85,a)+'L'+point(177,a)+'A177 177 0 0 1 '+point(177,b)+'L'+point(85,b)+'A85 85 0 0 0 '+point(85,a)+'Z"/>';
}

export function pickReaction(x,y,count){
  if(Math.hypot(x,y)<16)return -1;
  return (Math.round(count*Math.atan2(x,-y)/tau)+count)%count;
}

let wheel,replay,current='',cooling=false;
export function setupEmotes({send,enabled,friendly}){
  filterEmotes(friendly);
  const style=document.createElement('style');
  style.textContent=css;document.head.append(style);
  wheel=document.createElement('section');wheel.id='dt-reactions';wheel.hidden=true;
  wheel.setAttribute('aria-label','Squad reactions');
  replay=document.createElement('aside');replay.id='dt-replay';replay.hidden=true;
  replay.setAttribute('role','status');
  document.getElementById('hud').append(wheel,replay);
  let entries=[],slices=[],tiles=[],cursor,ring,label,action,index=-1,x=0,y=0,active=false,locked=false;
  function select(next){
    if(index===next)return;
    if(index>=0){slices[index].classList.remove('hot');tiles[index].classList.remove('hot')}
    if(next>=0){slices[next].classList.add('hot');tiles[next].classList.add('hot')}
    index=next;
    label.textContent=next<0?'Reactions':names[entries[next]];
    action.textContent=cooling?'On cooldown':next<0?'Mouse or number':'Release U';
    cursor.hidden=next<0;
    if(next>=0){
      const theta=next*tau/entries.length;
      cursor.style.transform='translate('+Math.round(Math.sin(theta)*ring*.237)+'px,'+Math.round(-Math.cos(theta)*ring*.237)+'px)';
    }
  }
  function open(){
    entries=reactions.filter(id=>shownEmote(id)===id);
    wheel.innerHTML='<nav><svg viewBox="0 0 360 360" aria-hidden="true">'+entries.map((_,i)=>wedge(i,entries.length)).join('')+'</svg>'+
      entries.map((id,i)=>{
        const a=tau*i/entries.length;
        return '<div class="entry" style="left:'+(50+36*Math.sin(a))+'%;top:'+(50-36*Math.cos(a))+'%" aria-label="'+names[id]+'">'+sticker(id)+'<kbd>'+keyLabel(String(i+1))+'</kbd></div>';
      }).join('')+
      '<div class="hub"><small>Squad</small><strong aria-live="polite"></strong><small></small></div><i class="needle"></i></nav>'+
      '<footer>Hold '+keyLabel('U')+' &nbsp; / &nbsp; Choose &amp; release &nbsp; · &nbsp; Right click to cancel</footer>';
    slices=wheel.querySelectorAll('.wedge');tiles=wheel.querySelectorAll('.entry');
    label=wheel.querySelector('.hub strong');action=label.nextElementSibling;
    cursor=wheel.querySelector('.needle');
    active=true;wheel.hidden=false;index=-2;x=0;y=0;
    locked=!!document.pointerLockElement;
    ring=wheel.querySelector('nav').clientWidth;
    select(-1);
  }
  function step(direction){
    const base=index<0?(direction>0?-1:0):index;
    select((base+direction+entries.length)%entries.length);
  }
  const cancel=()=>{active=false;wheel.hidden=true};
  function commit(n){
    if(!active)return;
    cancel();
    if(enabled()&&!cooling&&entries[n])send({type:'emote',emote:entries[n]});
  }
  const stop=e=>{e.preventDefault();e.stopImmediatePropagation()};
  window.addEventListener('keydown',e=>{
    const code=bindings.resolve(e.code)||(e.code==='Enter'?'Enter':'');
    if(code==='KeyU'&&enabled()&&!e.metaKey){
      stop(e);if(!e.repeat&&!active)open();return;
    }
    if(!active)return;
    if(!enabled()){cancel();return}
    if(code==='Escape'){stop(e);cancel();return}
    if(code==='Enter'){stop(e);commit(index);return}
    if(code==='ArrowLeft'||code==='ArrowRight'){
      stop(e);step(code==='ArrowLeft'?-1:1);return;
    }
    const n=/^(Digit|Numpad)([1-8])$/.exec(code);
    if(n){stop(e);if(!e.repeat)commit(+n[2]-1);return}
    if(!['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ControlLeft','ControlRight','Space'].includes(code))stop(e);
  },true);
  window.addEventListener('keyup',e=>{
    if(active&&bindings.resolve(e.code)==='KeyU'){stop(e);commit(index)}
  },true);
  window.addEventListener('mousemove',e=>{
    if(!active)return;
    if(!enabled()){cancel();return}
    stop(e);
    if(locked){
      x+=e.movementX;y+=e.movementY;
      const divisor=Math.max(1,Math.hypot(x,y)/70);
      x/=divisor;y/=divisor;
    }else{x=e.clientX-innerWidth/2;y=e.clientY-innerHeight/2}
    select(pickReaction(x,y,entries.length));
  },true);
  window.addEventListener('mousedown',e=>{
    if(!active)return;
    stop(e);if(e.button===0)commit(index);else cancel();
  },true);
  window.addEventListener('wheel',e=>{
    if(!active)return;
    stop(e);if(e.deltaY)step(e.deltaY>0?1:-1);
  },{capture:true,passive:false});
  window.addEventListener('blur',cancel);
  document.addEventListener('pointerlockchange',cancel);
  return {get active(){return active},cancel};
}

// A tiny portrait shows the exact multiplayer animation to its own player,
// including in solo. Use the main WebGL context and restore the viewport.
// The overlay never rotates or pulls the first-person camera away from play.
let preview=null,layout='',timer,trim='',finishId;
function makePreview(){
  const scene=new Scene(),camera=new PerspectiveCamera(33,1,.1,10);
  scene.background=new Color(0x10252c);
  camera.position.set(.28,1.28,3.77);camera.lookAt(0,1.03,0);
  const sky=new HemisphereLight(0xe4f8ff,0x94654c,2.28);
  const key=new DirectionalLight(0xfff5ea,2.84),rim=new DirectionalLight(0xb7efff,3.26);
  key.position.set(2,3,3);rim.position.set(-2,2,-2);scene.add(sky,key,rim);
  return {scene,camera,view:new Vector4(),scissor:new Vector4(),size:new Vector2(),actor:null,slot:-1};
}

export function drawEmotes(state,p,actors,cam,curve,scoped,renderer,dt){
  if(!replay)return;
  const active=activeEmote(p,state.age);
  const wasCooling=cooling;
  cooling=!!active;
  if(!active||!wheel.hidden){
    replay.hidden=true;current='';
    if(wasCooling&&!cooling&&!wheel.hidden)wheel.querySelector('.hub small:last-child').textContent='Choose & release';
    return;
  }
  if(active!==current){
    replay.innerHTML=sticker(active)+'<small>YOU</small><b>'+names[active]+'</b><i></i>';
    timer=replay.querySelector('i');current=active;
  }
  replay.hidden=false;
  const {compact,w,h,left,top}=replayBounds(innerWidth,innerHeight,scoped||!renderer?.getViewport);
  if(finishId!==p.finish){
    finishId=p.finish;
    const f=finishBy(finishId);
    trim=f.id==='field'?'':'--crew:#'+f.accent.toString(16).padStart(6,'0')+';';
  }
  const css=trim+'left:'+left+'px;top:'+top+'px;width:'+w+'px;height:'+h+'px;';
  if(layout!==css){
    replay.classList.toggle('icon-only',compact);
    replay.style.cssText=layout=css;
  }
  timer.style.transform='scaleX('+Math.max(0,1-(state.age-p.emoteAt)/2.8)+')';
  if(compact)return;
  const v=preview??=makePreview();
  if(v.slot!==p.slot){
    if(v.actor){v.scene.remove(v.actor.root);v.actor.dispose()}
    v.slot=p.slot;v.actor=createActor('player',p.slot);v.scene.add(v.actor.root);
  }
  const before=renderer.getScissorTest();
  renderer.getViewport(v.view);renderer.getScissor(v.scissor);renderer.getSize(v.size);
  const scaleX=v.size.x/innerWidth,scaleY=v.size.y/innerHeight;
  const x=left*scaleX,y=(innerHeight-top-h)*scaleY;
  try{
    renderer.setScissorTest(true);
    renderer.setScissor(x,y,w*scaleX,h*scaleY);renderer.setViewport(x,y,w*scaleX,h*scaleY);
    v.camera.aspect=w/h;v.camera.updateProjectionMatrix();
    v.actor.update(dt,state.age,0,0,0,0,0,0,undefined,0,p,state.age);
    renderer.clearDepth();renderer.render(v.scene,v.camera);
  }finally{
    renderer.setViewport(v.view);renderer.setScissor(v.scissor);renderer.setScissorTest(before);
  }
}
