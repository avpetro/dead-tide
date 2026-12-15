import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Match} from '../server/simulation.mjs';
import {storeFor} from '../src/tide/stores.js';

// Closed boards, hatches and railings count as obstructions. Test the
// shared simulation geometry, including solid props invisible on the map.
function route(a,points,radius=1.28){
  const obstacles=[...a.fixed.ground,...a.bars,...a.ramps];
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[u,v]=points[i];
    assert.ok(x===u||z===v);
    for(const b of obstacles){
      if(b.x0>=Math.max(x,u)+radius||b.x1<=Math.min(x,u)-radius||
         b.z0>=Math.max(z,v)+radius||b.z1<=Math.min(z,v)-radius)continue;
      assert.fail(a.name+' route '+[x,z]+' to '+[u,v]+' blocked by '+(b.detail||b.kind)+' at '+[b.x,b.z]);
    }
  }
}

test('Old Town has a clear circuit around Fountain Square and through the market boulevard',()=>{
  const a=new Match('ROUTES',true,'town').arena;
  route(a,[[-18.6,38],[-18.6,-42]]);
  route(a,[[-18.6,17],[13,17],[13,-.9],[-18.6,-.9]]);
  route(a,[[13,37],[13,-19]]);
});

test('Pier 13 keeps its cargo road and both dock turnoffs usable before the gates open',()=>{
  const a=new Match('ROUTES',true,'pier').arena;
  route(a,[[18,30],[18,-34],[-24,-34]]);
  route(a,[[-22,31],[18,31]]);
  route(a,[[-11,8.5],[18,8.5]]);
});

test('Blackwater has two approaches to Intake Works and an open south return',()=>{
  const a=new Match('ROUTES',true,'blackwater').arena;
  route(a,[[-32,32],[-32,13],[-12.5,13],[-12.5,-14.75],[17,-14.75],[17,27]]);
  route(a,[[-12.5,10.25],[-.35,10.25],[-.35,0]]);
  route(a,[[17,10.25],[-.35,10.25]]);
  route(a,[[17,28],[21.25,28],[21.25,46],[-17,46],[-17,37],[-32,37]]);
});

test('Squad spawns have direct paths to the supply counter and uncluttered restock points',()=>{
  for(const id of ['town','pier','blackwater']){
    const a=new Match('ROUTES',true,id).arena,{x,z}=storeFor(a);
    for(const [sx,sz] of a.starts){
      route(a,[[sx,sz],[sx,z],[x,z]],.82);
    }
    for(const q of a.stations.filter(s=>!s.floor&&s.id==='ammo')){
      route(a,[[q.x,q.z],[q.x,q.z]],.92);
    }
  }
});

test('New road markings and plank walks stay clear of interiors, shafts and water cuts',()=>{
  for(const id of ['town','pier','blackwater']){
    const a=new Match('ROUTES',true,id).arena;
    const reserved=[a.hall,...a.houses,...a.fixed.wings,...a.ramps,...a.props.filter(q=>q.detail==='basin')];
    for(const b of a.strips.filter(q=>['rail','road','boardwalk'].includes(q.detail))){
      for(const q of reserved){
        assert.ok(b.x0>=q.x1||b.x1<=q.x0||b.z0>=q.z1||b.z1<=q.z0,
          a.name+' '+b.detail+' overlaps '+(q.name||q.detail));
      }
    }
  }
});
