import * as T from 'three';
import {createActor} from 'tide/actors.js';
import {fieldKits} from 'tide/field-kits.js';
import {finishes,finishBy} from 'tide/finishes.js';
import {colors} from 'tide/shared.js';

// The variant order matches the five identities authored in survivors.blend.
// A character is cosmetic. The player's map marker always keeps its squad slot.
const crew=['Coastguard','Fire service','Dockworker','Medic','Salvage'];
const kits=['rescue','repair','flare','battery'];
const character=p=>Number.isInteger(p.character)&&crew[p.character]?p.character:p.slot;
const kit=p=>kits.includes(p.kit)?p.kit:kits[0];
const hex=n=>'#'+n.toString(16).padStart(6,'0');
function el(tag,cls,text){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!=null)node.textContent=text;
  return node;
}

// One offscreen context for all five portraits. Cache lit stills so readiness
// changes and network updates cost no 3D draws and never restart a render loop.
const stills=new Map();
let studio,unavailable=false,refocus;
function portraitStudio(){
  const width=448,height=560;
  const gl=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  gl.setSize(width,height,false);gl.setClearColor(0,0);
  gl.outputColorSpace=T.SRGBColorSpace;gl.toneMapping=T.ACESFilmicToneMapping;
  gl.toneMappingExposure=1.25;
  const scene=new T.Scene(),lens=new T.PerspectiveCamera(26,width/height,.01,15);
  lens.position.z=3.09;
  scene.add(new T.HemisphereLight(0xd6e9ff,0x673d34,1.47));
  function lamp(x,y,z,color,power){
    const light=new T.DirectionalLight(color,power);
    light.position.set(x,y,z);scene.add(light);return light;
  }
  lamp(3,5,3,0xffe2c0,3.5);lamp(-3,0,3,0xaacbff,1.59);
  const rim=lamp(-3,3,-3,0xffffff,5.6);
  const actors=new Map();
  return {
    render(index,f){
      if(!actors.has(index))actors.set(index,createActor('player',index));
      const actor=actors.get(index);
      scene.add(actor.root);
      try{
        rim.color.setHex(f.accent);
        actor.root.rotation.y=[.31,.13,-.11,-.27,-.44][index];
        actor.root.position.y=-1.25;
        actor.update(.025,1.4,0,0,0,0,0,0,undefined,0,{slot:index,hp:100,finish:f.id},1.4);
        gl.render(scene,lens);
        const image=el('canvas');image.width=width;image.height=height;
        image.getContext('2d').drawImage(gl.domElement,0,0);
        return image;
      }finally{
        scene.remove(actor.root);
      }
    },
    close(){
      for(const actor of actors.values())actor.dispose();
      gl.dispose();gl.forceContextLoss();
    }
  };
}
function portrait(index,f,mini=false){
  const id=index+'-'+f.id;
  if(!stills.has(id)&&!unavailable){
    try{
      studio??=portraitStudio();
      const image=studio.render(index,f);
      if(stills.size>=14)stills.delete(stills.keys().next().value);
      stills.set(id,image);
    }catch(e){
      unavailable=true;
      console.warn('Squad preview unavailable',e);
    }
  }
  const source=stills.get(id);
  if(!source)return el('span','sq-fallback',crew[index][0]);
  const canvas=el('canvas');canvas.setAttribute('aria-hidden','true');
  if(mini){
    canvas.width=140;canvas.height=126;
    canvas.getContext('2d').drawImage(source,110,5,228,205,0,0,140,126);
  }else{
    canvas.width=source.width;canvas.height=source.height;
    canvas.getContext('2d').drawImage(source,0,0);
  }
  return canvas;
}

function seat(p,i,state,id){
  const self=p?.id===id,host=p?.id===state.host,ready=state.ready?.includes(p?.id);
  const n=String(i+1).padStart(2,'0');
  const panel=el('article','sq-seat');
  panel.dataset.number=n;
  if(!p){
    panel.classList.add('sq-empty');
    panel.append(el('i','', '+'),el('span','','Open slot'));
    return panel;
  }
  const f=finishBy(p.finish),index=character(p);
  panel.style.setProperty('--crew',colors[i]);panel.style.setProperty('--finish',hex(f.accent));
  if(self)panel.classList.add('sq-self');
  const head=el('div','sq-badges');
  head.append(el('span','',self?'You':n),
    el('span',host?'sq-host':ready?'sq-ready':'',host?'Host':ready?'✓ Ready':'Joined'));
  const pic=el('div','sq-pic');pic.append(portrait(index,f));
  const plate=el('div','sq-name');
  const badge=el('span','sq-loadout');
  badge.append(el('i'),document.createTextNode(f.name+'  ·  '+fieldKits[kit(p)].name));
  const name=el('strong','',p.name);
  name.title=p.name;
  plate.append(el('small','',crew[index]),name,badge);
  panel.append(pic,head,plate);
  return panel;
}
function selector(key,label,current,choices,select){
  const group=el('section','sq-select sq-'+key);
  const heading=el('div','sq-label',label);
  heading.append(el('span','',choices.find(c=>c.value===current).name));
  const options=el('div','sq-options');
  options.setAttribute('role','group');options.setAttribute('aria-label',label);
  for(const {name,value,desc,face} of choices){
    const b=el('button');b.type='button';
    b.title=desc?name+' · '+desc:name;
    b.dataset[key]=value;b.setAttribute('aria-label',name);
    b.setAttribute('aria-pressed',String(value===current));
    b.append(face());
    b.onclick=()=>{
      if(current===value)return;
      refocus=b.matches(':focus-visible')?key+'-'+value:null;
      select({[key]:value});
    };
    options.append(b);
  }
  group.append(heading,options);
  return group;
}
function loadout(me,select){
  const editor=el('div','sq-editor');
  editor.append(
    selector('character','Survivor',character(me),crew.map((name,value)=>({
      name,value,face:()=>portrait(value,finishes[0],true)
    })),select),
    selector('kit','Support kit',kit(me),kits.map(value=>({
      ...fieldKits[value],value,face(){
        const box=el('span');
        const icon=document.querySelector('#dt-kits [data-dtkit="'+value+'"] svg');
        if(icon)box.append(icon.cloneNode(true));
        box.append(document.createTextNode(fieldKits[value].name));
        return box;
      }
    })),select),
    selector('finish','Finish',finishBy(me.finish).id,finishes.map(f=>({
      name:f.name,value:f.id,face(){
        const swatch=el('span');
        for(const key of ['base','trim','accent'])swatch.style.setProperty('--'+key,hex(f[key]));
        return swatch;
      }
    })),select)
  );
  return editor;
}
export function squadRoom(state,id,{select,summary,listed,code,fileOnly}){
  const shell=document.getElementById('shell'),panel=document.getElementById('panel');
  const me=state.players.find(p=>p.id===id);
  if(!me)return;
  const find=q=>panel.querySelector(q);
  const copy=find('[data-do=copy]'),link=find('#share'),back=find('[data-do=leave]');
  const action=find('[data-do=start],[data-do=standby]');
  const n=Math.max(state.capacity||5,...state.players.map(p=>p.slot+1));
  const title=el('div','sq-title');
  title.append(el('h2','','Squad lobby'),el('div','sq-summary',summary));
  const invite=el('div','sq-invite');
  const access=el('div');
  access.append(el('small','',listed?'Public room':'Room code'),el('strong','',code));
  link.classList.add('copybuffer');link.tabIndex=-1;
  invite.append(access,copy,link);
  const header=el('div','sq-heading');header.append(title,invite);
  const list=el('div','sq-lineup');list.id='list';
  list.style.setProperty('--seats',n);
  list.setAttribute('aria-label','Squad members');
  for(let i=0;i<n;i++)list.append(seat(state.players.find(p=>p.slot===i),i,state,id));
  const controls=el('div','sq-controls');
  const count=el('span','sq-count',state.players.length+' / '+n+' in squad');
  const note=state.host!==id?'Waiting for host':fileOnly?'Friends can join with the room code':
    listed?'Open to other players':'Invite only';
  controls.append(back,count,el('span','sq-note',note),action);
  shell.classList.add('dt-squad');
  panel.replaceChildren(header,list,loadout(me,select),controls);
  if(refocus){
    const [key,value]=refocus.split('-');
    find('[data-'+key+'="'+value+'"]')?.focus({preventScroll:true});
    refocus=null;
  }
}
export function closeSquadRoom(){
  document.getElementById('shell').classList.remove('dt-squad');
  refocus=null;stills.clear();studio?.close();studio=null;unavailable=false;
}
