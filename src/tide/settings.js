import {mouseMode,mouseSensitivity} from 'tide/mouse-look.js';
import {editBindings} from 'tide/bindings.js';

// The arena and county clients have independent render loops but share the
// same controls, preference keys and settings dialog.
export function preferences(read,county=false){
  const flag=(key,fallback='0')=>read(key,fallback)==='1';
  const number=(key,fallback,min,max)=>{
    const n=Number(read(key,fallback));
    return Number.isFinite(n)?Math.min(max,Math.max(min,n)):fallback;
  };
  const quality=+read('quality',1);
  const resolution=+read('resolution',county?read('county-resolution',0):0);
  return {
    volume:number('volume',.6,0,1),hitVolume:number('feedback',1,0,1.5),
    quality:[0,1,2,3].includes(quality)?quality:1,
    resolution:[1,.85,.75,.65,.5].includes(resolution)?resolution:0,
    sensitivity:mouseSensitivity(read('sens',1)),lookMode:mouseMode(read('mouse-mode','')),
    adsSpeed:number('ads-speed',1.08,.4,1.7),cameraMotion:number('motion-level',1,0,1),
    cameraFov:number('camera-fov',county?73:68,58,89),
    visibility:[180,250,350,500,800,1100].includes(+read('visibility',0))?+read('visibility',0):0,
    prioritize:flag('prioritize'),showFPS:flag('fps'),lowData:flag('low-data'),
    autoSprint:flag('autosprint'),toggleCrouch:flag('crouch-mode','1'),polite:flag('polite'),
    bodyLens:flag('lens','1'),steady:flag('steady')
  };
}
export function openPreferences(dialog,type,prefs,{save,changed,hosted,county=false}){
  dialog.className=type==='keys'?'keys':'settings';
  if(type==='keys')editBindings(dialog,county);
  else{
    dialog.innerHTML=`<h3>Settings</h3><div class="dt-preferences">
      <section><h4>Controls &amp; camera</h4>
        <label for="mouseMode">Mouse look</label>
        <select id="mouseMode">
          <option value="cursor">Free cursor</option>
          <option value="capture">Pointer lock</option>
        </select>
        <p id="mouseInfo" class="dt-quality-info"></p>
        <label for="sens">Mouse sensitivity</label><input id="sens" type="range" min=".2" max="2.5" step=".05" value="${prefs.sensitivity}">
        <label for="aimSpeed">Aim sensitivity <output id="aimPercent"></output></label>
        <input id="aimSpeed" type="range" min=".4" max="1.7" step=".02" value="${prefs.adsSpeed}">
        <label class="check"><input type="checkbox" id="lensEnabled"> Body camera lens</label>
        <label class="check"><input type="checkbox" id="steady"> Reduce camera motion</label>
        <label class="check"><input type="checkbox" id="autosprint"> Always sprint forward</label>
        <label class="check"><input type="checkbox" id="tCrouch"> Toggle crouch</label>
        <label class="check"><input type="checkbox" id="polite"> Friendly emotes only</label>
      </section><section><h4>Performance</h4>
        <label for="quality">Graphics</label><select id="quality">
          <option value="0">Performance</option><option value="1">Adaptive (recommended)</option>
          <option value="2">High</option><option value="3">Ultra · cinematic</option>
        </select>
        <p class="dt-quality-info" id="qualityInfo"></p>
        <label for="resolution">Render resolution</label>
        <select id="resolution">
          <option value="0">Use graphics preset</option>
          <option value="1">100%</option><option value="0.85">85%</option>
          <option value="0.75">75%</option><option value="0.65">65%</option><option value="0.5">50%</option>
        </select>
        <label id="autoPixels" class="check"><input type="checkbox" id="prioritize"> Adjust resolution to keep gameplay smooth</label>
        <label class="check"><input type="checkbox" id="showfps"> Show FPS and ping</label>
        <div id="dt-network"></div>
        <h4>Audio</h4>
        <label for="volume">Master volume</label><input id="volume" type="range" min="0" max="1" step=".05" value="${prefs.volume}">
        <label for="feedback">Hit and kill sounds</label><input id="feedback" type="range" min="0" max="1.5" step=".05" value="${prefs.hitVolume}">
      </section></div>`;
    const $=id=>dialog.querySelector('#'+id);
    function set(name,key,value){
      prefs[name]=value;
      save(key,typeof value==='boolean'?+value:value);
      changed(name);
    }
    function check(id,name,key){
      $(id).checked=prefs[name];
      $(id).onchange=e=>set(name,key,e.target.checked);
    }
    function line(id,label,min,max,value,unit,fn){
      $('lensEnabled').parentElement.insertAdjacentHTML('beforebegin','<label for="'+id+'">'+label+' <output id="'+id+'-value"></output></label><input id="'+id+'" type="range" min="'+min+'" max="'+max+'" step="1" value="'+value+'">');
      const input=$(id),update=()=>$(id+'-value').textContent=input.value+unit;
      update();input.oninput=()=>{update();fn(Number(input.value))};
    }
    line('cameraFov','Vertical field of view',58,89,prefs.cameraFov,'°',v=>set('cameraFov','camera-fov',v));
    line('motionLevel','Camera movement',0,100,Math.round(prefs.cameraMotion*100),'%',v=>set('cameraMotion','motion-level',v/100));
    if(county){
      for(const id of ['polite','lensEnabled'])$(id).parentElement.remove();
      $('resolution').insertAdjacentHTML('afterend','<label for="visibility">County view distance</label><select id="visibility"><option value="0">Automatic</option>'+
        [180,250,350,500,800,1100].map(n=>'<option value="'+n+'">'+n+' m</option>').join('')+'</select>');
      $('visibility').value=prefs.visibility;
      $('visibility').onchange=e=>set('visibility','visibility',+e.target.value);
    }else{
      check('lensEnabled','bodyLens','lens');check('polite','polite','polite');
    }
    check('steady','steady','steady');check('autosprint','autoSprint','autosprint');
    check('tCrouch','toggleCrouch','crouch-mode');check('showfps','showFPS','fps');
    check('prioritize','prioritize','prioritize');
    if(hosted){
      $('dt-network').innerHTML='<label class="check"><input type="checkbox" id="lowData"> Low bandwidth for co-op</label><p class="dt-quality-info">Uses less data. Other players may move less smoothly.</p>';
      check('lowData','lowData','low-data');
    }
    $('volume').oninput=e=>{
      const value=+e.target.value;
      if(value)save('lastVolume',value);
      set('volume','volume',value);
    };
    $('feedback').oninput=e=>set('hitVolume','feedback',+e.target.value);
    const describeMouse=()=>$('mouseInfo').textContent=prefs.lookMode==='cursor'?
      'Move to look. Stay near an edge to keep turning.':'Keeps the mouse centered. If the view freezes, try Free cursor.';
    $('mouseMode').value=prefs.lookMode;describeMouse();
    $('mouseMode').onchange=e=>{set('lookMode','mouse-mode',e.target.value);describeMouse()};
    $('sens').oninput=e=>set('sensitivity','sens',mouseSensitivity(e.target.value));
    const aimLabel=()=>$('aimPercent').textContent=Math.round(prefs.adsSpeed*100)+'%';
    aimLabel();$('aimSpeed').oninput=e=>{set('adsSpeed','ads-speed',+e.target.value);aimLabel()};
    const describe=()=>{
      $('autoPixels').hidden=prefs.quality<2||!!prefs.resolution;
      $('qualityInfo').textContent=[
        'For older hardware. Lower resolution with the lightest effects.',
        prefs.resolution?'Fixed resolution with adaptive graphics.':'Adjusts resolution during busy waves.',
        county?'Sharper surfaces and detailed shadows.':'Sharper surfaces, contact shading and detailed shadows.',
        county?'Up to 4K with finer shadows.':'Up to 4K with finer shadows and richer shading.'
      ][prefs.quality];
    };
    for(const key of ['quality','resolution']){
      $(key).value=prefs[key];
      $(key).onchange=e=>{set(key,key,+e.target.value);describe()};
    }
    describe();
  }
  dialog.insertAdjacentHTML('beforeend','<button class="done">Done</button>');
  const title=dialog.querySelector('h3');
  title.tabIndex=-1;title.autofocus=true;
  dialog.setAttribute('aria-label',title.textContent);
  dialog.querySelector('.done').onclick=()=>dialog.close();
  dialog.showModal();dialog.scrollTop=0;
}
