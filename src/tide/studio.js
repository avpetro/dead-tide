import * as T from 'three';
import {createActor} from 'tide/actors.js';
import {makePickup} from 'tide/gear.js';
import {sound,previewSound,prepareAudio} from 'tide/audio.js';
import {colors,guns} from 'tide/shared.js';
import {finishBy,finishes} from 'tide/finishes.js';

const hex=n=>'#'+n.toString(16).padStart(6,'0');
const num=v=>String(v).padStart(2,'0');
function tint(el,f){
  for(const k of ['base','trim','accent'])el.style.setProperty('--'+k,hex(f[k]));
  el.dataset.skin=f.id;
}
function portrait(canvas,zoom){
  // Lazy second context, capped resolution, zero draws while the locker is shut.
  const gl=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
  gl.setClearColor(0,0);
  gl.outputColorSpace=T.SRGBColorSpace;
  gl.toneMapping=T.ACESFilmicToneMapping;
  gl.toneMappingExposure=1.17;
  const scene=new T.Scene(),lens=new T.PerspectiveCamera(27,1,.01,12);
  const stand=new T.Group();
  scene.add(stand,new T.HemisphereLight(0xe8f3ff,0x664334,1.66));
  function lamp(x,y,z,color,strength){
    const o=new T.DirectionalLight(color,strength);o.position.set(x,y,z);scene.add(o);return o;
  }
  lamp(2,4,2,0xffecd4,3.42);lamp(-3,-1,4,0xc4d7ff,1.74);
  const rim=lamp(0,3,-4,0xffffff,3.84);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let model,actor,frame,grab,x,y,ax,ay,turn,tilt,kick=0,previous=0,dragged=false;
  let dirty=true,detail=false,focus=0;
  const person={hp:100};
  const fit=new T.Vector3();
  const focal=1/(2*Math.tan(Math.PI*lens.fov/360));
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    gl.setPixelRatio(Math.min(devicePixelRatio||1,1.7));
    gl.setSize(w,h,false);lens.aspect=w/h;
    if(!actor)lens.position.z=Math.max(fit.y*1.7,fit.z*1.35/lens.aspect,fit.x*1.5)*focal+.11;
    lens.updateProjectionMatrix();
    dirty=true;
  }
  function closeUp(on){
    detail=on;dirty=true;
    canvas.parentElement.classList.toggle('dt-detail',on);
    zoom.setAttribute('aria-pressed',String(on));
  }
  function reset(){
    ax=actor?.51:.21;ay=actor?.035:-.15;
    dragged=false;closeUp(false);
  }
  zoom.onclick=()=>closeUp(!detail);
  canvas.onpointerdown=e=>{
    if(grab!=null)return;
    grab=e.pointerId;canvas.setPointerCapture(grab);x=e.clientX;y=e.clientY;dragged=true;
  };
  canvas.onpointermove=e=>{
    if(grab!==e.pointerId)return;
    const limit=actor?.22:1.1;
    ax+=(e.clientX-x)*.012;ay=T.MathUtils.clamp(ay+(e.clientY-y)*.009,-limit,limit);
    x=e.clientX;y=e.clientY;dirty=true;
  };
  canvas.onlostpointercapture=()=>{grab=null};
  canvas.onkeydown=e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){ax+=e.key==='ArrowRight'?.25:-.25;dragged=true}
    else if(e.key==='Home')reset();
    else if(actor&&(e.key==='+'||e.key==='='||e.key==='-'))closeUp(e.key!=='-');
    else return;
    dirty=true;e.preventDefault();e.stopPropagation();
  };
  const observer=new ResizeObserver(resize);
  function loop(stamp){
    frame=requestAnimationFrame(loop);
    if(stamp-previous<31||document.hidden||motion.matches&&!dirty)return;
    const dt=Math.min(.08,(stamp-previous)*.001),t=motion.matches?0:stamp*.001;
    const ease=motion.matches?1:1-Math.exp(-13*dt);
    previous=stamp;dirty=false;
    turn+=(ax-turn)*ease;tilt+=(ay-tilt)*ease;kick=motion.matches?0:kick*Math.exp(-5*dt);
    const drift=motion.matches||dragged?0:Math.sin(t*.66)*.11;
    stand.rotation.set(tilt,turn+drift,actor?0:.085,'YXZ');
    if(actor){
      // Move the pivot up as the camera closes in. The head and shoulders
      // then stay in frame when rotating all the way around the outfit.
      focus+=(Number(detail)-focus)*ease;
      actor.root.position.y=-.91-.41*focus;
      lens.position.z=focal*Math.max(2.1-.92*focus,1.51/lens.aspect);
      actor.update(dt,t,0,0,0,0,0,0,undefined,0,person,t);
    }
    rim.intensity=4.3+kick*1.95;
    gl.render(scene,lens);
  }
  function clear(){
    actor?.dispose();actor=null;
    stand.clear();model=null;grab=null;
  }
  return {
    draw(id,f,slot){
      const survivor=id==='survivor',changed=survivor?!actor:!model;
      if(survivor){
        if(!actor||person.slot!==slot){
          clear();actor=createActor('player',slot);
          person.slot=slot;
          stand.add(actor.root);
        }
        person.finish=f.id;
      }else{
        clear();model=makePickup(id,f.id);
        const box=new T.Box3().setFromObject(model);
        model.position.sub(box.getCenter(new T.Vector3()));box.getSize(fit);
        const rot=new T.Group();rot.rotation.y=Math.PI/2;rot.add(model);stand.add(rot);
      }
      if(changed){reset();turn=ax;tilt=ay;focus=0}
      rim.color.setHex(f.accent);kick=1;dirty=true;
      resize();observer.observe(canvas);
      if(!frame)frame=requestAnimationFrame(loop);
    },
    pulse(){kick=1;dirty=true},
    close(){
      cancelAnimationFrame(frame);frame=null;observer.disconnect();clear();
      gl.renderLists.dispose();gl.setSize(4,4,false);
    }
  };
}

export function finishStudio({initial,set,ready,audio,volume}){
  let fitted=finishBy(initial),pick=fitted,viewer,broken=false,mode='survivor',slot=0;
  const button=document.createElement('button');
  button.id='dt-skins';button.type='button';button.setAttribute('aria-label','Locker');
  button.innerHTML='<i></i>Locker';
  document.getElementById('sound').before(button);
  const card=document.createElement('dialog');
  card.id='dt-studio';card.setAttribute('aria-labelledby','dt-f-name');
  card.innerHTML='<header><div><span class="dt-bar"></span><span class="dt-locker-name">Field &nbsp; / &nbsp;</span>Locker</div>'+
    '<div class="dt-views" role="group" aria-label="Preview subject">'+
      '<button data-view="survivor" aria-controls="dt-inspect">Survivor</button>'+
      '<button data-view="gear" aria-controls="dt-inspect">Gear</button></div>'+
    '<button aria-label="Close preview" class="dt-x">×</button></header>'+
    '<section class="dt-display"><div class="dt-spot"></div>'+
      '<div class="dt-preview-label"><small id="dt-f-index"></small><h2 id="dt-f-name"></h2><span id="dt-f-motif"></span></div>'+
      '<div class="dt-model"><label for="dt-f-model">Preview</label><select id="dt-f-model"></select></div>'+
      '<button id="dt-f-closeup" aria-controls="dt-inspect" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.7"/><path d="m15 15 6 6M7 10h6"/><path d="M10 7v6"/></svg>Close-up</button>'+
      '<div class="dt-profiles" role="group" aria-label="Teammate preview">'+
        '<button aria-label="Preview previous teammate" aria-controls="dt-inspect" data-step="-1"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m13 4-6 6 6 6"/></svg></button>'+
        '<div role="status">Teammate preview<strong></strong></div>'+
        '<button aria-label="Preview next teammate" aria-controls="dt-inspect" data-step="1"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 4 6 6-6 6"/></svg></button>'+
      '</div>'+
      '<canvas id="dt-inspect" tabindex="0" aria-label="Drag to rotate. Left and right arrows also rotate. Home resets."></canvas>'+
      '<div class="dt-drag"><span aria-hidden="true">↔ &nbsp; </span>Drag to rotate</div><button id="dt-f-sound"><svg viewBox="0 0 24 18" aria-hidden="true"><path d="M2 6v6m5-9v12M12 0v18m5-14v10m5-8v6" stroke="currentColor" stroke-width="2"/></svg><span></span></button>'+
    '</section><div id="dt-swatches" role="group" aria-label="Finish options"></div>'+
    '<div class="dt-fit"><p>Choose a material for your outfit and gear. <span>Stats stay the same.</span></p><button id="dt-wear"></button></div>';
  document.body.append(card);
  const find=q=>card.querySelector(q),model=find('#dt-f-model'),sample=find('#dt-f-sound'),wear=find('#dt-wear');
  const views=card.querySelectorAll('[data-view]'),canvas=find('canvas'),zoom=find('#dt-f-closeup');
  const profiles=find('.dt-profiles'),number=find('.dt-profiles strong');
  for(const b of profiles.querySelectorAll('button'))b.onclick=()=>{
    slot=(slot+Number(b.dataset.step)+colors.length)%colors.length;
    inspect();
  };
  for(const b of views)b.onclick=()=>{if(mode!==b.dataset.view){mode=b.dataset.view;inspect()}};
  for(const [id,g] of Object.entries(guns))model.append(new Option(g.name,id));
  model.value='ranger';
  function badge(){tint(button,fitted);button.title='Locker · '+fitted.name}
  let request=0;
  function stopSample(){request++;previewSound()}
  function beep(){
    audio();if(volume())sound('click',.45);
  }
  sample.onclick=async()=>{
    stopSample();
    if(!volume())return;
    const token=request;
    audio();
    await prepareAudio();
    if(token!==request||!card.open||mode!=='gear'||!volume())return;
    previewSound(model.value==='rocket'?'launch':model.value);
    viewer?.pulse();
  };
  function inspect(){
    stopSample();
    if(broken)return;
    const survivor=mode==='survivor';
    for(const b of views)b.setAttribute('aria-pressed',String(b.dataset.view===mode));
    card.dataset.viewMode=mode;
    find('.dt-model').hidden=survivor;
    zoom.hidden=profiles.hidden=!survivor;
    sample.hidden=survivor;
    const count=num(slot+1)+' / '+num(colors.length);
    if(number.textContent!==count){
      number.textContent=count;
      number.style.setProperty('--slot',colors[slot]);
    }
    canvas.setAttribute('aria-label',(survivor?'Survivor '+count:guns[model.value].name)+' in '+pick.name+
      '. Drag or use left and right arrows to rotate. '+(survivor?'Plus and minus zoom. ':'')+'Home resets.');
    try{
      viewer??=portrait(canvas,zoom);
      viewer.draw(survivor?'survivor':model.value,pick,slot);
    }catch(e){
      console.warn('Model viewer unavailable',e);broken=true;
      viewer?.close();find('.dt-drag').textContent='Preview unavailable';model.disabled=true;
      for(const b of views)b.disabled=true;
      zoom.disabled=true;profiles.hidden=true;
    }
  }
  function choose(f,hear=true){
    pick=f;tint(card,pick);
    find('#dt-f-name').textContent=pick.name;
    find('#dt-f-index').textContent='Material   /   '+num(finishes.indexOf(pick)+1)+' of '+num(finishes.length);
    find('#dt-f-motif').textContent=pick.motif;
    const cue=volume()?'Preview sound':'Sound muted';
    sample.querySelector('span').textContent=cue;
    sample.setAttribute('aria-label',cue);
    sample.disabled=!volume();
    wear.textContent=fitted===pick?'Equipped  ✓':'Equip '+pick.name;
    for(const b of card.querySelectorAll('.dt-swatch')){
      b.setAttribute('aria-pressed',b.dataset.skin===pick.id);
      b.classList.toggle('worn',b.dataset.skin===fitted.id);
    }
    inspect();if(hear)beep();
  }
  for(const f of finishes){
    const b=document.createElement('button');b.className='dt-swatch';
    b.innerHTML='<i></i><span>'+f.name+'</span>';tint(b,f);b.onclick=()=>choose(f);
    find('#dt-swatches').append(b);
  }
  model.onchange=inspect;
  wear.onclick=()=>{fitted=pick;set(pick.id);badge();beep();card.close()};
  card.onclose=()=>{stopSample();viewer?.close()};
  card.onclick=e=>{if(e.target===card||e.target.closest('.dt-x'))card.close()};
  button.onclick=()=>{
    if(!ready())return;
    audio();card.showModal();card.scrollTop=0;choose(fitted,false);
  };
  badge();
  return {equip(id){fitted=finishBy(id);set(fitted.id);badge()},get current(){return fitted.id},get open(){return card.open}};
}
