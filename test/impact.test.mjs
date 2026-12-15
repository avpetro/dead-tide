import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const hooks=registerHooks({
  resolve(id,context,next){
    return id.startsWith('tide/')?{url:new URL('../src/'+id,import.meta.url).href,shortCircuit:true}:next(id,context);
  }
});
const {impactFeedback}=await import('tide/impact.js');
const {advanceView,guestView,GuestActions}=await import('tide/guest-actions.js');
const {actionState,beginMelee}=await import('tide/action-clock.js');
const {damageText,forgedText,boostText}=await import('tide/power-readout.js');
const {stats}=await import('tide/shared.js');
const {workbench}=await import('tide/workbench.js');
hooks.deregister();

function snapshot(){
  return {id:1,hp:100,gun:'spark',loadout:[{id:'spark',level:0,mag:7,stock:25},{id:'ripper',level:0,mag:12,stock:38}],
    bag:{},swap:0,reload:1.2,reloadSeq:14,cooldown:[0,0]};
}

test('a guest can interrupt a reload with melee without predicting a hit or spending ammo',()=>{
  const mine=snapshot(),view=guestView(mine,5);
  const events=[],actions=new GuestActions(e=>events.push(e));
  const edge={seq:15,item:'melee',tap:true,fire:true,load:true,slot:2};
  const preview=actions.preview(view,edge);
  assert.equal(preview.reload,0);
  assert.equal(view.reload,1.2);
  advanceView(view,edge,actions.emit);
  assert.equal(view.meleeUntil,5.575);
  assert.equal(view.swap,.55);
  assert.equal(view.reloadSeq,0);
  assert.equal(view.gun,'spark');
  assert.deepEqual(mine,snapshot());
  const pending=actionState(view,view.actionAge);
  const replay=guestView({...mine,...pending},view.actionAge);
  for(let n=0;n<21;n++)advanceView(replay,{seq:16+n,slot:2,load:true,fire:true},actions.emit);
  assert.deepEqual(replay.loadout,mine.loadout);
  assert.equal(replay.gun,'spark');
  assert.equal(replay.reload,0);
  assert.equal(events.length,0);
  advanceView(replay,{seq:37,fire:true},actions.emit);
  assert.equal(events.length,1);
  assert.equal(events[0].type,'shot');
  assert.equal(replay.loadout[0].mag,6);
  assert.ok(!Object.hasOwn(actionState(replay,replay.actionAge),'meleeUntil'));
});

test('a rejected melee leaves the active action untouched',()=>{
  for(const reason of [{hp:0},{post:0},{held:1},{vault:{}},{swap:.2},{meleeUntil:7}]){
    const p={...snapshot(),...reason},before=structuredClone(p);
    assert.equal(beginMelee(p,6),false);
    assert.deepEqual(p,before);
  }
});

test('only confirmed local hits light the reticle and a burst has a single actual-dollar receipt',t=>{
  const nodes={},hud={append(){}};
  let now=1000;
  t.mock.method(performance,'now',()=>now);
  const original=globalThis.document;
  t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document});
  globalThis.document={
    getElementById:()=>hud,createElement:()=>({
      querySelector:key=>nodes[key]={style:{setProperty(){}},classList:{toggle(){}},
        animate(){this.plays=(this.plays||0)+1;return {cancel(){}}}}
    })
  };
  const p={id:1},send=(type,fields={})=>impactFeedback({id:1,type,...fields},p,{},p);
  send('start');
  send('shot',{hit:true,preview:true,damage:120});
  send('shot',{id:2,hit:true,damage:140});
  send('shot',{hit:false});
  send('kill',{id:2,bonus:19});
  assert.deepEqual(nodes,{});
  send('shot',{hit:true,alreadyPlayed:true,damage:164});
  assert.equal(nodes['.hit-number'].textContent,'164 DMG');
  const mark=nodes['.mark'],white=mark.style.color;
  assert.equal(mark.plays,1);
  send('kill',{bonus:19});
  assert.notEqual(mark.style.color,white);
  send('kill',{bonus:65,head:true,kind:'wretch'});
  send('shot',{hit:true,kills:2,critical:true,damage:246});
  assert.equal(nodes['.hit-number'].textContent,'246 DMG');
  assert.equal(nodes['.hit-number'].plays,2);
  assert.equal(mark.plays,3);
  assert.equal(nodes['.label'].textContent,'Wretch · Headshot');
  assert.equal(nodes['.count'].textContent,'×2');
  assert.equal(nodes['.payout'].textContent,'+$84');
  now+=1500;
  send('kill',{bonus:19,assisted:true});
  assert.equal(mark.plays,3);
  assert.equal(nodes['.label'].textContent,'Sentry');
  assert.equal(nodes['.count'].textContent,'');
  send('kill',{bonus:19,assisted:true,cause:'wire'});
  assert.equal(nodes['.label'].textContent,'Wire');
  send('wave');
  send('kill',{bonus:19,cause:'melee'});
  assert.equal(nodes['.label'].textContent,'Melee');
  assert.equal(nodes['.payout'].textContent,'+$19');
});

test('upgrade, saved boost and magazine previews use the equipped damage modifiers together',()=>{
  const clip={id:'spark',level:2,magType:'ion'},buffs={surge:18.6};
  const p={gun:'ripper',loadout:[{id:'ripper',level:0}],storedMags:{spark:'ion'},points:1000};
  assert.equal(damageText(stats(clip),{}),'82');
  assert.equal(damageText(stats(clip),buffs),'164');
  assert.equal(forgedText({gun:'spark',level:3},p,buffs),'Courier Lv 3 · 164 → 208 DMG');
  assert.equal(boostText({phase:'break',buffs}),'2× damage · 19s saved');
  assert.equal(boostText({phase:'wave',buffs}),'2× damage · 19s');
  assert.equal(boostText({phase:'wave',buffs:{surge:0}}),'');
  const bench=workbench({...p,loadout:[clip]},0,false,{},buffs);
  assert.match(bench,/164 DMG · 15 rounds/);
  assert.match(bench,/136 DMG · 21 rounds/);
});
