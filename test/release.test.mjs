import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('the playable clients, menu, docs, package and Cloudflare advertise the same version',()=>{
  const read=file=>readFileSync(file,'utf8');
  const {version}=JSON.parse(read('package.json'));
  const label=version.replace(/\.0$/,'');
  const lock=JSON.parse(read('package-lock.json'));
  assert.equal(lock.version,version);
  assert.equal(lock.packages[''].version,version);
  assert.ok(read('server/worker.mjs').includes("version:'"+label+"'"));
  assert.ok(read('README.md').startsWith('# Dead Tide v'+label+'\n'));
  for(const file of ['public/index.html','hosted/index.html']){
    const html=read(file);
    const data=JSON.parse(html.match(/const modules=(.+);/)[1]);
    assert.ok(html.includes('<title>Dead Tide v'+label+' •'));
    assert.ok(data['tide/front.js'].includes('>V'+label+'</strong>'));
    assert.ok(data['tide/client.js'].includes('Dead Tide v'+label+' •'));
  }
});

test('recovery reports survive a restart without exposing player, room or raw network details',async t=>{
  const db=new Map([['tide-records-13',JSON.stringify({
    'fortress/survival/survival':{runs:7,badges:['Warden hunter'],wave:11},
    'ashfield/survival/survival':{badges:42,wipes:null}
  })]]);
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{value:{
    getItem:k=>db.get(k)||null,setItem:(k,v)=>db.set(k,v)
  },configurable:true});
  t.after(()=>{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete globalThis.localStorage});
  const ledger=await import('../src/tide/ledger.js?recovery-test');
  assert.equal(ledger.connectionReport(),undefined);
  assert.deepEqual(ledger.records('ashfield').badges,[]);
  assert.deepEqual(ledger.records('fortress').badges,['Boss hunter']);
  const s={map:'fortress',wave:3,options:{},enemies:[],players:[{hp:100,id:'private_id',name:'private_name'}],code:'private_invite'};
  ledger.startLog(s,false);
  ledger.logStep({...s,wave:4});
  ledger.logRecovery('close 1006');
  const q=ledger.connectionReport();
  assert.ok(q.recovered);assert.equal(q.wave,4);assert.equal(q.reason,'close 1006');
  assert.equal(ledger.records(s.map).disconnect,0);
  ledger.interrupted(s,'unexpected private_token');ledger.interrupted(s,'timeout');
  const after=await import('../src/tide/ledger.js?after-restart');
  assert.equal(after.records(s.map).disconnect,1);
  assert.equal(after.records(s.map).runs,7);
  assert.equal(after.records(s.map).wave,11);
  assert.equal(after.connectionReport().recovered,false);
  assert.equal(after.connectionReport().reason,'connection lost');
  for(const value of db.values())assert.doesNotMatch(value,/private_/);
});
