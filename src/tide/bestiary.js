// The guide uses the same skinned models and calls the same audio cues as a
// match. Its renderer is created on first inspection and idle outside the guide.
import {keyHints} from 'tide/bindings.js';
import * as T from 'three';
import {createActor,prepareActors} from 'tide/actors.js';
import {createWarden} from 'tide/warden.js';
import {previewInfected} from 'tide/audio.js';

const files=[
  ['wretch','Wretch','Stalker',
    'She wanders, sobbing. Hurt her or get too close and her shriek carries across the map.',
    'Crouch to slip past. She can outrun you and take a beating. She hunts whoever woke her, even after a revive.'],
  ['blister','Blister','Rupture',
    'Watch for swollen sacs. Its 9 m blast damages the whole crowd and splashes your view with bile.',
    'Put a wall between you or stay over 9 m away. Let the horde surround it before it bursts.'],
  ['skitter','Skitter','Pounce',
    'It crawls low, then springs up to 28 m. Change direction as it springs or it will pin you down.',
    'Kill the Skitter or hold <kbd>E</kbd> by your teammate. When pinned, click rapidly or tap <kbd>Space</kbd> to break free.'],
  ['reel','Reel','Tether',
    'Look up. It can grab you from 38 m away and haul you from the street onto a roof.',
    'Duck behind solid cover during the cast. Tap <kbd>Space</kbd> repeatedly to break the tether.'],
  ['breaker','The Breaker','Ground slam',
    'A slam can knock you off a roof. In its final phase, a second slam follows the first.',
    'Leave the ring or jump as the arms come down. Hit it during recovery for 42% extra damage.'],
  ['brood','Broodmother','Summon',
    'Her slams can hatch up to three groups of infected. Watch for Skitters rising at her feet.',
    'Back out of the ring. Dodge the pounce and clear the path before you turn back to her.'],
  ['maw','The Maw','Vortex',
    'Its pull drags survivors toward the mouth. A slam catches anyone still on the ground nearby.',
    'Break the pull with solid cover. If you get drawn in, jump when it slams.'],
  ['walker','Walker','Swarm',
    'The first ones shamble. Later waves close the gap faster, and a wall can turn into a climbing route.',
    'Keep moving. Check the edges of a roof before you back up to reload.'],
  ['runner','Runner','Interception',
    'A runner can cut across your path instead of following your footsteps. Check the windows overhead.',
    'Change direction as it commits. Keep an escape route open on the other side.'],
  ['sprinter','Sprinter','Burst',
    'Its pace surges, then drops. Two sprinters can take turns closing the distance.',
    'Move across the rush. Use the pause between bursts to put more space between you.'],
  ['brute','Brute','Breach',
    'Broad shoulders, heavy steps. A brute can tear apart a fresh barricade in two blows.',
    'Move before the boards give way. Keep a second exit clear.'],
  ['canker','Canker','Wave 3+  /  Acid spit',
    'At Blackpine, watch for a green shoulder sac. A Canker can hit rooftop sentries from 40 m away and will turn on survivors.',
    'Hit the head or the swelling sac to interrupt the spit. Once the acid is airborne, get clear of the green ring.'],
  ['bloom','Bloom Canker','Wave 7+  /  Acid splash',
    'Orange spines crown its swollen shoulder. Its acid splashes everyone within 3.4 m of impact, almost twice the reach of a regular Canker.',
    'Spread out around your defenses. The orange ring stays where it first appears, so move out before you start repairs.'],
  ['quill','Quill','Wave 2+  /  Spine shot',
    'Violet spines glow as it lines up a shot from up to 38 m away.',
    'Sidestep when it glows. Hit it during the wind-up or get behind cover.']
];
const groups=[['Special infected',0,4],['Bosses',4,7],['The horde',7,11],['Ranged infected',11,14]];
const species=id=>id==='bloom'?'canker':id;
const serial=i=>String(i+1).padStart(2,'0');
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const css=`
#shell.dt-front .tools #dt-guide-open{display:flex;align-items:center;gap:9px;width:auto;padding:0 14px;font:17px Cond,sans-serif;text-transform:uppercase;letter-spacing:1.3px}
#dt-guide-open svg{color:var(--orange)}
#shell.dt-front:has(#home[hidden]) #dt-guide-open,#shell.dt-front.busy #dt-guide-open{display:none}
#dt-guide{
  position:fixed;inset:0;margin:auto;padding:0;max-height:95dvh;max-width:96vw;width:min(1150px,94vw);
  background:#0a1518;border:1px solid #98b5b658;color:#f6f2e8;box-shadow:0 20px 100px #000e;
  --line:#a5c9cd30;--lit:#ff8959;--muted:#abc0c2;--tint:#256064;
  overflow:auto;overscroll-behavior:contain;scrollbar-color:#516c6e #0a1518;scrollbar-width:thin
}
#dt-guide::backdrop{background:#010709cd;backdrop-filter:blur(9px)}
#dt-guide[data-boss=true]{--tint:#863c28}
#dt-guide button{padding:0;margin:0;width:auto;border:0;background:none;display:flex;align-items:center;justify-content:center;color:#d3dfdf;gap:8px}
#dt-guide button:hover,#dt-guide button[aria-pressed=true]{background:#ff895916;color:var(--lit)}
#dt-guide :focus-visible{outline:2px solid #ffd5a3;outline-offset:-2px}
#dt-guide .ig-head,#dt-guide .ig-short{display:flex;align-items:center;gap:10px;padding:12px 20px;border-bottom:1px solid var(--line)}
#dt-guide .ig-head{font:17px Cond,sans-serif;letter-spacing:2px;text-transform:uppercase}
#dt-guide .ig-head b{color:var(--lit);height:15px;width:20px;margin:0 4px 0 2px}
#dt-guide .ig-head span{font:11px Mono,monospace;color:var(--muted);letter-spacing:1px;margin-left:auto}
#dt-guide .ig-head button,#dt-guide .ig-short button{width:34px;height:34px;border:1px solid var(--line)}
#dt-guide .ig-head svg{height:18px;width:18px}
#dt-guide .ig-short{display:none}
#dt-guide .ig-prev svg{transform:rotate(180deg)}
#dt-guide .ig-grid{display:grid;grid-template-columns:19% 50% 31%;min-height:clamp(452px,71vh,662px)}
#dt-guide nav{display:flex;flex-direction:column;min-width:0;border-right:1px solid var(--line);background:#071113;padding:0 0 12px}
#dt-guide small{display:block;color:var(--muted);font:11px Mono,monospace;letter-spacing:1.25px;text-transform:uppercase}
#dt-guide nav small{margin:clamp(14px,2.6vh,27px) 0 5px 10%;letter-spacing:1px}
#dt-guide nav button{justify-content:flex-start;gap:9%;position:relative;padding:4px 5% 4px 10%;font-size:clamp(15px,1.36vw,20px);letter-spacing:.7px;flex:1;min-height:28px}
#dt-guide nav button i{font:11px Mono,monospace;color:#80989b;letter-spacing:.6px}
#dt-guide nav button[aria-pressed=true]{color:#fff9e9;box-shadow:inset 3px 0 var(--lit);background:linear-gradient(90deg,#a0412070,#6d2d1638)}
#dt-guide nav button[aria-pressed=true] i{color:var(--lit)}
#dt-guide .ig-stage{
  position:relative;isolation:isolate;overflow:hidden;min-height:0;
  background:radial-gradient(ellipse at 55% 46%,var(--tint) 0%,transparent 70%),#0a1518
}
#dt-guide .ig-stage:before{content:"";position:absolute;inset:0;background:radial-gradient(ellipse closest-side at 48% 34%,#bff4ed52,transparent),linear-gradient(0deg,#020809c9,transparent 23%);z-index:-2}
#dt-guide .ig-stage:after{content:"";position:absolute;inset:0;background:var(--wear);background-size:530px 330px;mix-blend-mode:overlay;opacity:.24;z-index:-1}
#dt-guide .ig-ruler{position:absolute;inset:0 6% 0 3%;mask-image:linear-gradient(90deg,black,transparent 48%,#0003);z-index:-1}
#dt-guide .ig-ruler i{display:flex;align-items:center;gap:6px;font:10px Mono,monospace;color:#aac4c5ba;position:absolute;transform:translateY(50%);width:100%}
#dt-guide .ig-ruler i:after{content:"";height:1px;flex:1;background:linear-gradient(90deg,#dbeee9b8 13px,#bdd4d932 13px)}
#dt-guide .ig-shadow{position:absolute;left:50%;bottom:var(--floor);width:55%;height:6%;transform:translate(-50%,50%);background:radial-gradient(ellipse closest-side,#000b 3%,transparent);z-index:-1}
#dt-guide .ig-stage canvas{display:block;position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}
#dt-guide .ig-stage canvas:active{cursor:grabbing}
#dt-guide .ig-rotate{pointer-events:none;position:absolute;inset:auto 0 12px;display:flex;gap:8px;align-items:center;justify-content:center;font-size:10px;letter-spacing:1.5px}
#dt-guide .ig-rotate svg{width:21px;height:15px}
#dt-guide .ig-stage:has(button[aria-pressed=true]) .ig-rotate{inset:auto 0 0;padding:22px 0 10px;background:linear-gradient(transparent,#03090bf2);color:#f1eddf}
#dt-guide .ig-stage button{position:absolute;right:14px;top:14px;height:36px;width:36px;border:1px solid #bfdbd954;background:#0711139c}
#dt-guide .ig-stage button svg{width:18px}
#dt-guide .ig-stage button[aria-pressed=true]{border-color:var(--lit)}
#dt-guide .ig-info{padding:clamp(14px,2.35vw,34px);display:flex;flex-direction:column;justify-content:center;align-items:flex-start}
#dt-guide .ig-info small{color:var(--lit);font:17px Cond,sans-serif;letter-spacing:2px}
#dt-guide h2{font:clamp(32px,4vw,55px)/1.12 Anton,Impact,sans-serif;color:#f5f2de;letter-spacing:-.012em;margin:8px 0;mask-image:var(--wear);mask-size:490px 240px}
#dt-guide h2.ig-long{font-size:clamp(26px,3.22vw,42px)}
#dt-guide .ig-info p{font:clamp(16px,1.4vw,19px)/1.43 Barlow,sans-serif;color:#d2dfdc;margin:7px 0 0}
#dt-guide .ig-info .ig-counter{color:#94e4d4;border-top:1px solid var(--line);width:100%;padding-top:clamp(13px,2.6vh,28px);margin-top:clamp(13px,2.6vh,28px)}
#dt-guide kbd{display:inline-block;vertical-align:2px;color:#dcf9f1;font-size:12px;padding:1px 5px}
#dt-guide .ig-info button{border:1px solid #a5c9cd67;padding:10px 15px;margin-top:clamp(15px,4.2vh,42px)}
#dt-guide .ig-calls{display:flex;gap:8px;flex-wrap:wrap}
#dt-guide .ig-calls button[hidden]{display:none}
#dt-guide .ig-calls:has(.ig-sob:not([hidden])) button{padding-inline:11px}
#dt-guide .ig-info button:disabled{opacity:.75}
#dt-guide .ig-info button svg{color:var(--lit);height:17px;width:21px}
#dt-guide .ig-info button[data-playing=true]{color:#b2f6de;border-color:#8ed1c6;background:#174242}
@media(max-width:980px){
 #dt-guide .ig-grid{grid-template-columns:21% 45% 34%}
 #dt-guide nav button{gap:6%;letter-spacing:.4px}
 #dt-guide nav small{font-size:10px}
 #shell.dt-front .tools #dt-guide-open{font-size:15px;padding-inline:8px;gap:5px}
}
@media(max-width:810px){
 #dt-guide .ig-grid{grid-template-columns:55% 45%;min-height:420px}
 #dt-guide nav{display:none}
 #dt-guide .ig-short{display:flex;padding:9px 15px}
 #dt-guide .ig-short select{flex:1;width:auto;font:17px Cond,sans-serif;letter-spacing:.8px;text-transform:uppercase;padding:6px 10px;background:#0b191e}
 #dt-guide h2.ig-long{font-size:clamp(26px,4.6vw,36px)}
}
@media(max-width:620px){
 #dt-guide{width:96vw}
 #dt-guide .ig-grid{grid-template-columns:100%}
 #dt-guide .ig-stage{height:clamp(236px,43dvh,380px)}
 #dt-guide .ig-head{font-size:15px;letter-spacing:1.2px;padding:9px 15px}
 #dt-guide .ig-head span{font-size:10px}
 #dt-guide .ig-info{padding:17px 20px 21px}
 #dt-guide .ig-info small{font-size:15px}
 #dt-guide .ig-info p{margin-top:4px}
 #dt-guide .ig-info .ig-counter{margin:12px 0 0;padding-top:12px}
 #dt-guide h2,#dt-guide h2.ig-long{font-size:32px;margin:6px 0 4px}
 #dt-guide .ig-rotate{bottom:4px}
 #dt-guide .ig-info button{margin-top:16px}
 #shell.dt-front>header{gap:5px}
 #shell.dt-front .location svg,#shell.dt-front .tools #dt-skins i{display:none}
 #shell.dt-front .tools #dt-guide-open svg{width:16px}
}
@media(max-width:425px){
 #shell.dt-front .tools #dt-guide-open svg{display:none}
 #shell.dt-front .tools #dt-skins,#shell.dt-front .tools #dt-guide-open{letter-spacing:.4px;padding-inline:6px}
 #shell.dt-front .location{font-size:13px;letter-spacing:.5px}
}
`;

// Fit the current bones, rather than the large conservative collision spheres.
// This is done once per selection and keeps the scale marks in world metres.
function turntable(canvas,ruler){
  const gl=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  gl.setClearColor(0,0);
  gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.13;
  const scene=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,.1,40);
  const hemisphere=new T.HemisphereLight(0xe3f0f4,0x785749,1.45);
  scene.add(hemisphere);
  function light(x,y,z,color,power){
    const lamp=new T.DirectionalLight(color,power);lamp.position.set(x,y,z);scene.add(lamp);return lamp;
  }
  light(-3,4,3,0xffedcf,3.3);
  light(4,.7,3,0xa4d6ff,1.25);
  light(-2,1,-3,0xa0fff2,3.9);
  light(3,3,-2,0xff833e,5.3);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let model,pose,frame,grab,x,yaw,turn,prev=0,time=0,angle=0,close=false,dirty=true;
  const bounds=new T.Box3(),size=new T.Vector3(),point=new T.Vector3(),axis=new T.Vector3();
  let radius;
  function fit(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!model||!w||!h)return;
    const aspect=w/h;
    const span=close?Math.max(size.y*.46,size.x*.55/aspect):
      Math.max(size.y*1.2,radius*2.38/aspect);
    const center=close?bounds.max.y-.34*span:(bounds.min.y+bounds.max.y)*.5;
    lens.position.set(0,center,10);
    lens.top=span*.5;lens.bottom=-lens.top;lens.right=aspect*lens.top;lens.left=-lens.right;
    lens.updateProjectionMatrix();
    gl.setPixelRatio(Math.min(devicePixelRatio||1,1.65));
    gl.setSize(w,h,false);
    const base=.5-center/span;
    ruler.parentElement.style.setProperty('--floor',(100*base)+'%');
    ruler.replaceChildren();
    for(let i=0;i<10;i++){
      const pct=100*(base+i/span);
      if(pct<3||pct>97)continue;
      const line=document.createElement('i');
      line.textContent=i+' m';line.style.bottom=pct+'%';ruler.append(line);
    }
    dirty=true;
  }
  canvas.onpointerdown=e=>{
    if(grab!=null)return;
    grab=e.pointerId;canvas.setPointerCapture(grab);x=e.clientX;
  };
  canvas.onpointermove=e=>{
    if(grab!==e.pointerId)return;
    yaw+=(e.clientX-x)*.013;x=e.clientX;dirty=true;
  };
  canvas.onlostpointercapture=()=>{grab=null};
  canvas.onkeydown=e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      yaw+=e.key==='ArrowRight'?.26:-.26;dirty=true;e.preventDefault();e.stopPropagation();
    }else if(e.key==='Home'){yaw=angle;dirty=true;e.preventDefault();e.stopPropagation()}
  };
  const observer=new ResizeObserver(fit);
  let cryAt=-Infinity;
  function animate(dt){
    // Fit the full reach first. Rehearse only when the player asks to hear it.
    if(dt>0&&pose.kind==='wretch'){
      const elapsed=(performance.now()-cryAt)*.001;
      pose.act=elapsed<2.58?'rage':'roam';
      pose.wind=pose.act==='rage'?Math.min(1,elapsed/.78):0;
    }
    if(dt>0&&pose.kind==='canker'){
      const elapsed=(performance.now()-cryAt)*.001;
      pose.wind=elapsed/(pose.bloom?1.9:1.55);
      pose.act=pose.wind<1?'spit':'';
      if(!pose.act)pose.wind=0;
    }
    model.update(dt,time,pose.act==='roam'?.86:0,0,0,0,0,0,undefined,0,pose,time);
  }
  function loop(stamp){
    frame=requestAnimationFrame(loop);
    if(document.hidden||stamp-prev<32||!model)return;
    const dt=Math.min(.06,(stamp-prev)*.001);prev=stamp;
    if(motion.matches&&!dirty)return;
    if(!motion.matches){time+=dt;animate(dt)}
    turn=motion.matches?yaw:turn+(yaw-turn)*(1-Math.exp(-18*dt));
    model.root.rotation.y=turn+(motion.matches||grab!=null?0:.065*Math.sin(time*.63));
    const a=model.root.rotation.y;
    lens.position.x=axis.x*Math.cos(a)+axis.z*Math.sin(a);
    gl.render(scene,lens);dirty=false;
  }
  function clear(){
    if(!model)return;
    scene.remove(model.root);model.dispose();model=null;
  }
  return {
    show(id,boss,seed){
      clear();
      const kind=species(id),bloom=id==='bloom';
      model=boss?createWarden(id):createActor(kind,seed,bloom);
      pose=boss?{kind:'warden',strain:id}:{kind,bloom,act:({wretch:'rage',blister:'prime',reel:'cast',quill:'charge',canker:'spit'})[kind]||'',wind:id==='blister'?.63:id==='wretch'?.51:.7};
      cryAt=-Infinity;
      time=1.5;angle=yaw=turn=-.28;close=false;dirty=true;
      scene.add(model.root);animate(0);model.root.updateMatrixWorld(true);
      bounds.makeEmpty();radius=0;
      // The hands of a crouching Skitter extend far in front of its feet.
      // Centre the view on the whole body throughout the turn.
      const spans=[];
      model.root.traverse(mesh=>{
        if(!mesh.isSkinnedMesh)return;
        const span=new Float32Array(mesh.geometry.attributes.position.count*2);
        spans.push(span);
        for(let i=0;i<mesh.geometry.attributes.position.count;i++){
          mesh.getVertexPosition(i,point);
          bounds.expandByPoint(point.applyMatrix4(mesh.matrixWorld));
          span[2*i]=point.x;span[2*i+1]=point.z;
        }
      });
      bounds.getSize(size);
      bounds.getCenter(axis);
      for(const span of spans)for(let i=0;i<span.length;i+=2)
        radius=Math.max(radius,(span[i]-axis.x)**2+(span[i+1]-axis.z)**2);
      radius=Math.sqrt(radius);
      fit();observer.observe(canvas);
      if(!frame)frame=requestAnimationFrame(loop);
    },
    call(angry){cryAt=angry?performance.now():-Infinity},
    zoom(value){close=value;fit()},
    close(){
      cancelAnimationFrame(frame);frame=null;observer.disconnect();clear();grab=null;
      gl.renderLists.dispose();gl.setSize(4,4,false);
    }
  };
}

export function installGuide({audio,volume}){
  const style=document.createElement('style');style.textContent=css;document.head.append(style);
  const button=document.createElement('button');button.type='button';button.id='dt-guide-open';
  button.innerHTML=icon('skull')+'Infected';button.title='Infected field guide';
  document.getElementById('sound').before(button);
  const guide=document.createElement('dialog');
  guide.id='dt-guide';guide.setAttribute('aria-labelledby','ig-title');
  guide.innerHTML=`
    <div class="ig-head"><b class="slashes"></b><div id="ig-title">Infected field guide</div><span></span>
      <button type="button" aria-label="Close guide" class="ig-close"><svg viewBox="0 0 24 24"><path d="m5 5 14 14M19 5 5 19"/></svg></button></div>
    <div class="ig-short"><button type="button" aria-label="Previous infected" class="ig-prev">${icon('next')}</button>
      <select aria-label="Choose infected"></select><button type="button" aria-label="Next infected" class="ig-next">${icon('next')}</button></div>
    <div class="ig-grid">
      <nav aria-label="Infected types"></nav>
      <div class="ig-stage">
        <div class="ig-ruler" aria-hidden="true"></div><div class="ig-shadow"></div>
        <canvas tabindex="0"></canvas>
        <small class="ig-rotate"><svg viewBox="0 0 30 18"><path d="M8 15C-4 11 2 4 15 4S34 11 21 15m2-5-3 5 7 1"/></svg>Drag to rotate</small>
        <button type="button" class="ig-zoom" aria-pressed="false" aria-label="Inspect up close" title="Inspect up close">
          <svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7.5"/><path d="m16 16 6 6M6 10h8"/><path class="ig-plus" d="M10 6v8"/></svg>
        </button>
      </div>
      <div class="ig-info">
        <div aria-live="polite" aria-atomic="true">
          <small class="ig-attack"></small><h2></h2><p class="ig-description"></p>
          <small class="ig-counter">Survival tip</small><p class="ig-tip"></p>
        </div>
        <div class="ig-calls">
        <button type="button" class="ig-sob"><span>Sobs</span></button>
        <button type="button" class="ig-cue">
          <svg viewBox="0 0 24 18"><path d="M2 6v6m5-9v12M12 1v16m5-14v12m5-9v6"/></svg>
          <span>Listen</span>
        </button>
        </div>
      </div>
    </div>`;
  document.body.append(guide);
  const q=selector=>guide.querySelector(selector);
  const nav=q('nav'),select=q('select'),zoom=q('.ig-zoom'),cue=q('.ig-cue'),sob=q('.ig-sob'),canvas=q('canvas');
  let viewer,index=0,broken=false,timeout;
  const picks=[];
  for(const [category,start,end] of groups){
    const label=document.createElement('small');label.textContent=category;nav.append(label);
    const group=document.createElement('optgroup');group.label=category;select.append(group);
    for(let i=start;i<end;i++){
      const item=document.createElement('button');
      item.type='button';item.innerHTML='<i aria-hidden="true">'+serial(i)+'</i>'+files[i][1];
      item.onclick=()=>choose(i);nav.append(item);picks.push(item);
      group.append(new Option(files[i][1],String(i)));
    }
  }
  function resetCue(){
    clearTimeout(timeout);cue.dataset.playing='false';
    cue.disabled=!volume?.();
    sob.hidden=index>3||cue.disabled;
    sob.querySelector('span').textContent=index===0?'Sobs':'Roam';
    sob.dataset.playing='false';
    cue.querySelector('span').textContent=cue.disabled?'Sound muted':species(files[index][0])==='canker'?'Spit':['Shriek','Swell','Leap','Cast'][index]||'Listen';
  }
  function magnify(on){
    zoom.setAttribute('aria-pressed',String(on));
    zoom.querySelector('.ig-plus').style.display=on?'none':'';
    zoom.title=on?'Show full body':'Inspect up close';
    zoom.setAttribute('aria-label',zoom.title);
  }
  function choose(i){
    index=(i+files.length)%files.length;
    const [id,name,attack,description,tip]=files[index],boss=index>=4&&index<7;
    select.value=String(index);guide.dataset.boss=String(boss);
    q('.ig-head span').textContent=serial(index)+' / '+files.length;
    q('h2').textContent=name;q('h2').classList.toggle('ig-long',name.length>=10);
    q('.ig-attack').textContent=(boss?'Wave '+[3,5,8][index-4]+' boss  /  ':'')+attack;
    q('.ig-description').textContent=description;q('.ig-tip').innerHTML=keyHints(tip);
    canvas.setAttribute('aria-label',name+' model. Drag or use left and right arrow keys to rotate. Home resets the view.');
    picks.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===index)));
    previewInfected();resetCue();magnify(false);
    if(broken)return;
    try{
      viewer??=turntable(canvas,q('.ig-ruler'));viewer.show(id,boss,index+2);
    }catch(error){
      console.warn('Infected preview unavailable',error);
      viewer?.close();broken=true;zoom.hidden=true;
      canvas.hidden=true;q('.ig-rotate').textContent='3D preview unavailable';
    }
  }
  select.onchange=()=>choose(Number(select.value));
  q('.ig-prev').onclick=()=>choose(index-1);q('.ig-next').onclick=()=>choose(index+1);
  zoom.onclick=()=>{
    const on=zoom.getAttribute('aria-pressed')!=='true';
    magnify(on);viewer?.zoom(on);
  };
  function hear(button,act,duration){
    if(button.dataset.playing==='true')return;
    const [id]=files[index],kind=species(id);
    resetCue();audio?.();previewInfected(kind,act);
    if(kind==='wretch'||kind==='canker')viewer?.call(act==='preview');
    if(kind==='canker')duration=id==='bloom'?1900:1550;
    button.dataset.playing='true';
    timeout=setTimeout(resetCue,duration);
  }
  cue.onclick=()=>hear(cue,'preview',index===0?3100:index>=4&&index<7?2040:1460);
  sob.onclick=()=>hear(sob,'prowl',2840);
  guide.onkeydown=e=>{
    e.stopPropagation();
    if(e.target===select||e.altKey||e.ctrlKey||e.metaKey)return;
    if(['ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].includes(e.key)){
      e.preventDefault();
      if(e.repeat)return;
      choose(index+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1));
      if(nav.contains(e.target))picks[index].focus();
    }
  };
  guide.onclick=e=>{
    if(e.target.closest('.ig-close'))guide.close();
    if(e.target!==guide)return;
    const r=guide.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)guide.close();
  };
  guide.onclose=()=>{viewer?.close();previewInfected();clearTimeout(timeout)};
  button.onclick=async()=>{
    try{await prepareActors()}catch(error){console.warn('Actor preparation failed',error)}
    if(document.getElementById('home').hidden||document.getElementById('shell').classList.contains('busy')||guide.open)return;
    guide.showModal();guide.scrollTop=0;choose(index);
  };
}
