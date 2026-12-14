import * as T from 'three';
import {makePickup,updateFinish} from 'tide/gear.js';
import {playFinish} from 'tide/audio.js';
import {guns} from 'tide/shared.js';
import {finishBy,finishes} from 'tide/finishes.js';

const hex=n=>'#'+n.toString(16).padStart(6,'0');
const num=v=>String(v).padStart(2,'0');
function tint(el,f){
  for(const k of ['base','trim','accent'])el.style.setProperty('--'+k,hex(f[k]));
  el.dataset.skin=f.id;
}
function portrait(canvas){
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
  let model,frame,grab,x,y,ax=.21,ay=-.15,turn=.21,tilt=-.15,kick=0,previous=0,dragged=false;
  const fit=new T.Vector3();
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    gl.setPixelRatio(Math.min(devicePixelRatio||1,1.7));
    gl.setSize(w,h,false);lens.aspect=w/h;
    lens.position.z=Math.max(fit.y*1.7,fit.z*1.35/lens.aspect,fit.x*1.5)/(2*Math.tan(Math.PI*27/360))+.11;
    lens.updateProjectionMatrix();
  }
  canvas.onpointerdown=e=>{
    grab=e.pointerId;canvas.setPointerCapture(grab);x=e.clientX;y=e.clientY;dragged=true;
  };
  canvas.onpointermove=e=>{
    if(grab!==e.pointerId)return;
    ax+=(e.clientX-x)*.012;ay=T.MathUtils.clamp(ay+(e.clientY-y)*.009,-1.1,1.1);
    x=e.clientX;y=e.clientY;
  };
  canvas.onlostpointercapture=()=>{grab=null};
  canvas.onkeydown=e=>{
    if(e.code==='ArrowRight'||e.code==='ArrowLeft'){ax+=e.code==='ArrowRight'?.25:-.25;dragged=true;e.preventDefault()}
    if(e.code==='Home'){ax=.21;ay=-.15;dragged=false}
  };
  const observer=new ResizeObserver(resize);
  function loop(stamp){
    frame=requestAnimationFrame(loop);
    if(stamp-previous<31||document.hidden)return;
    const t=stamp*.001;previous=stamp;
    turn+=(ax-turn)*.32;tilt+=(ay-tilt)*.32;kick*=.86;
    const drift=motion.matches||dragged?0:Math.sin(t*.66)*.11;
    stand.rotation.set(tilt,turn+drift,.085,'YXZ');
    updateFinish(model,motion.matches?0:t,motion.matches?0:kick);
    rim.intensity=4.3+kick*1.95;
    gl.render(scene,lens);
  }
  return {
    draw(id,f){
      stand.clear();
      model=makePickup(id,f.id);
      const box=new T.Box3().setFromObject(model);
      model.position.sub(box.getCenter(new T.Vector3()));box.getSize(fit);
      const rot=new T.Group();rot.rotation.y=Math.PI/2;rot.add(model);stand.add(rot);
      rim.color.setHex(f.accent);kick=1;
      resize();observer.observe(canvas);
      if(!frame)frame=requestAnimationFrame(loop);
    },
    pulse(){kick=1},
    close(){
      cancelAnimationFrame(frame);frame=null;observer.disconnect();stand.clear();model=null;
      gl.renderLists.dispose();gl.setSize(4,4,false);
    }
  };
}

export function finishStudio({initial,set,ready,audio,volume}){
  let fitted=finishBy(initial),pick=fitted,viewer,broken=false;
  const button=document.createElement('button');
  button.id='dt-skins';button.type='button';button.setAttribute('aria-label','Skins');
  button.innerHTML='<i></i>Skins';
  document.getElementById('sound').before(button);
  const card=document.createElement('dialog');
  card.id='dt-studio';card.setAttribute('aria-labelledby','dt-f-name');
  card.innerHTML='<header><div><span class="dt-bar"></span>Squad locker &nbsp; / &nbsp; Skins</div>'+
    '<button aria-label="Close preview" class="dt-x">×</button></header>'+
    '<section class="dt-display"><div class="dt-spot"></div>'+
      '<div class="dt-preview-label"><small id="dt-f-index"></small><h2 id="dt-f-name"></h2><span id="dt-f-motif"></span></div>'+
      '<div class="dt-model"><label for="dt-f-model">Preview</label><select id="dt-f-model"></select></div>'+
      '<canvas id="dt-inspect" tabindex="0" aria-label="Drag to rotate. Left and right arrows also rotate. Home resets."></canvas>'+
      '<div class="dt-drag">↔ &nbsp; Drag to rotate</div><button id="dt-f-sound"><svg viewBox="0 0 24 18" aria-hidden="true"><path d="M2 6v6m5-9v12M12 0v18m5-14v10m5-8v6" stroke="currentColor" stroke-width="2"/></svg><span></span></button>'+
    '</section><div id="dt-swatches" role="group" aria-label="Finish options"></div>'+
    '<div class="dt-fit"><p>Applies to your outfit, gloves, weapons, effects and sound. <span>Cosmetic only.</span></p><button id="dt-wear"></button></div>';
  document.body.append(card);
  const find=q=>card.querySelector(q),model=find('#dt-f-model'),sample=find('#dt-f-sound'),wear=find('#dt-wear');
  for(const [id,g] of Object.entries(guns))model.append(new Option(g.name,id));
  model.value='ranger';
  function badge(){tint(button,fitted);button.title='Skins · '+fitted.name}
  function beep(){
    audio();if(volume())playFinish(pick.id);
    viewer?.pulse();
  }
  function inspect(){
    if(broken)return;
    try{
      viewer??=portrait(find('canvas'));
      viewer.draw(model.value,pick);
    }catch(e){
      console.warn('Model viewer unavailable',e);broken=true;
      viewer?.close();find('.dt-drag').textContent='Preview unavailable';model.disabled=true;
    }
  }
  function choose(f,hear=true){
    pick=f;tint(card,pick);
    find('#dt-f-name').textContent=pick.name;
    find('#dt-f-index').textContent='Collection   /   '+num(finishes.indexOf(pick)+1)+' of '+num(finishes.length);
    find('#dt-f-motif').textContent=pick.motif;
    sample.querySelector('span').textContent=volume()?'Play '+f.cue:'Sound muted';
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
  model.onchange=inspect;sample.onclick=beep;
  wear.onclick=()=>{fitted=pick;set(pick.id);badge();beep();card.close()};
  card.onclose=()=>viewer?.close();
  card.onclick=e=>{if(e.target===card||e.target.closest('.dt-x'))card.close()};
  button.onclick=()=>{
    if(!ready())return;
    audio();card.showModal();card.scrollTop=0;choose(fitted,false);
  };
  badge();
  return {get current(){return fitted.id},get open(){return card.open}};
}
