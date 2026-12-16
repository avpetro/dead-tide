// Logical actions keep their original IDs. A physical key belongs to at most
// one action, even when the player swaps two keys between different groups.
export const groups={
  Movement:{KeyW:'Forward',ArrowUp:'Forward (alt)',KeyS:'Back',ArrowDown:'Back (alt)',
    KeyA:'Left',ArrowLeft:'Left (alt)',KeyD:'Right',ArrowRight:'Right (alt)',
    ShiftLeft:'Sprint',KeyC:'Crouch',Space:'Jump / vault'},
  Combat:{KeyF:'Fire',KeyO:'Aim',KeyR:'Reload',KeyQ:'Switch slots',KeyX:'Melee',KeyG:'Grenade / shop speed',KeyZ:'Lure',
    Digit1:'Slot 1',Digit2:'Slot 2',Digit3:'Comet',KeyP:'Mount / dismount'},
  Field:{KeyE:'Interact / revive',KeyB:'Find supplies',KeyH:'Medkit',KeyK:'Reinforce',KeyV:'Deploy support',
    KeyT:'Kit / shop ammo',KeyL:'Flashlight',KeyI:'Shop armor',KeyJ:'Lift / vote',Digit4:'Lift power',Digit5:'Lights',Digit6:'Shutters'},
  Squad:{KeyM:'Map',Tab:'Scoreboard',KeyN:'Ready / skip break',KeyY:'Ping / call for help',KeyU:'Emotes / shop upgrade',
    Digit7:'First perk',Digit8:'Second perk'}
};
// Keep separate bindings and held states so releasing W while ↑ is still
// down keeps moving forward. Both keys together still count as one step.
const alternate={KeyW:'ArrowUp',KeyS:'ArrowDown',KeyA:'ArrowLeft',KeyD:'ArrowRight'};
export const strideKeys=new Set([...Object.keys(alternate),...Object.values(alternate)]);
export function moving(keys,primary,taps){
  const other=alternate[primary];
  return keys.has(primary)||keys.has(other)||!!(taps&&(taps.has(primary)||taps.has(other)));
}
const actions=Object.keys(Object.assign({},...Object.values(groups)));
const aliases={ShiftRight:'ShiftLeft',ControlRight:'ControlLeft',AltRight:'AltLeft',NumpadEnter:'Enter'};
const normalize=k=>Object.hasOwn(aliases,k)?aliases[k]:/^Numpad\d$/.test(k)?'Digit'+k.at(-1):k;
const allowed=/^(?:Key[A-Z]|Digit\d|Arrow(?:Up|Down|Left|Right)|Space|Tab|ShiftLeft|ControlLeft|AltLeft|Enter|Backspace|CapsLock|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Backquote|Comma|Period|Slash|Home|End|PageUp|PageDown|Delete|Insert|Numpad(?:Add|Subtract|Multiply|Divide|Decimal))$/;
const labels={ShiftLeft:'Shift',ControlLeft:'Ctrl',AltLeft:'Alt',ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',
  BracketLeft:'[',BracketRight:']',Comma:',',Period:'.',Slash:'/',Minus:'-',Equal:'=',Semicolon:';',Backslash:'\\',Backquote:'`',Quote:"'"};
const pretty=k=>labels[k]||k.replace(/^(Key|Digit)/,'');
export function keyMap(saved){
  let byKey;
  const map={
    revision:0,
    reset(){byKey=new Map(actions.map(k=>[k,k]));map.revision++},
    resolve(code){return code==='Escape'?'Escape':byKey.get(normalize(code))||''},
    physical(action){for(const [k,a] of byKey)if(a===action)return k},
    bind(action,code){
      const k=normalize(code),previous=map.physical(action);
      if(!previous||!allowed.test(k))return false;
      const other=byKey.get(k);
      byKey.delete(previous);
      if(other)byKey.set(previous,other);
      byKey.set(k,action);map.revision++;return true;
    },
    json(){return JSON.stringify(Object.fromEntries([...byKey].map(([k,a])=>[a,k])))}
  };
  map.reset();
  try{
    const data=JSON.parse(saved);
    if(actions.every(a=>typeof data[a]==='string'&&allowed.test(data[a]))&&new Set(actions.map(a=>data[a])).size===actions.length)
      byKey=new Map(actions.map(a=>[data[a],a]));
  }catch{}
  return map;
}
let stored;
try{stored=localStorage.getItem('tide-bindings')}catch{}
export const bindings=keyMap(stored);
const names=Object.fromEntries(actions.map(k=>[pretty(k),k]));
export function keyLabel(k){
  return Object.hasOwn(names,k)?pretty(bindings.physical(names[k])):k;
}
export function keyHints(html){
  return html.replace(/<kbd>([^<]+)<\/kbd>/g,(_,k)=>'<kbd>'+keyLabel(k)+'</kbd>');
}

export function editBindings(dialog,county=false){
  const tabs=county?{
    Movement:{...groups.Movement,KeyC:'Crouch / descend',Space:'Jump / climb'},
    Combat:{KeyF:'Fire',KeyO:'Aim',KeyR:'Reload'},
    Field:{KeyE:'Interact / board',KeyB:'Repair / recover',KeyH:'Heal',KeyK:'Recruit',KeyT:'Support kit',KeyY:'Shelter role'},
    Squad:{KeyM:'Map'}
  }:groups;
  dialog.innerHTML='<h3>Controls</h3><div class="bind-tabs">'+Object.keys(tabs).map((name,i)=>
    '<button type="button" data-group="'+name+'" aria-pressed="'+!i+'">'+name+'</button>').join('')+'</div>'+
    '<p id="bind-tip" role="status"></p><div class="bindings"></div>'+
    '<p>Move the mouse to look · Left click to fire · Right click to aim'+(county?'':' · Wheel to switch')+' · Esc to pause</p>'+
    '<button type="button" id="bind-reset">Restore defaults</button>';
  const tip=dialog.querySelector('#bind-tip'),grid=dialog.querySelector('.bindings');
  let pending;
  function refresh(text='Choose an action, then press a key. Shared keys swap places.'){
    pending=null;tip.textContent=text;
    for(const b of grid.querySelectorAll('button')){
      b.setAttribute('aria-pressed','false');
      b.querySelector('kbd').textContent=pretty(bindings.physical(b.dataset.bind));
    }
  }
  function tab(name){
    grid.innerHTML=Object.entries(tabs[name]).map(([code,label])=>
      '<button type="button" data-bind="'+code+'"><span>'+label+'</span><kbd></kbd></button>').join('');
    refresh();
  }
  for(const b of dialog.querySelectorAll('[data-group]'))b.onclick=()=>{
    for(const other of b.parentNode.children)other.setAttribute('aria-pressed',String(other===b));
    tab(b.dataset.group);
  };
  grid.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const cancel=pending===b;refresh();if(cancel)return;
    pending=b;b.setAttribute('aria-pressed','true');b.querySelector('kbd').textContent='…';
    tip.textContent='Press a key for '+b.firstChild.textContent+' or Esc to cancel.';
  };
  function save(){
    try{localStorage.setItem('tide-bindings',bindings.json());refresh('Controls saved on this device.')}
    catch{refresh('Applied for this session. Browser storage is unavailable.')}
  }
  dialog.querySelector('#bind-reset').onclick=()=>{bindings.reset();save()};
  dialog.onkeydown=e=>{
    if(!pending)return;
    e.preventDefault();e.stopPropagation();
    if(e.repeat)return;
    if(e.code==='Escape'){refresh();return}
    if(!bindings.bind(pending.dataset.bind,e.code)){tip.textContent='Choose another key or press Esc to cancel.';return}
    save();
  };
  dialog.addEventListener('close',()=>{dialog.onkeydown=null},{once:true});
  tab('Movement');
}
