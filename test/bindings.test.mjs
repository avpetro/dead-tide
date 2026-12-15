import {test} from 'node:test';
import assert from 'node:assert/strict';
import {keyMap,bindings,keyHints,moving,strideKeys} from '../src/tide/bindings.js';

test('arrows and WASD are independent movement keys, including quick taps and key swaps',()=>{
  const b=keyMap();
  for(const [primary,alt] of [['KeyW','ArrowUp'],['KeyS','ArrowDown'],['KeyA','ArrowLeft'],['KeyD','ArrowRight']]){
    const keys=new Set([b.resolve(primary),b.resolve(alt)]);
    assert.ok(strideKeys.has(primary)&&strideKeys.has(alt));
    assert.equal(+moving(keys,primary),1);
    keys.delete(primary);
    assert.equal(+moving(keys,primary),1);
    keys.delete(alt);
    assert.equal(+moving(keys,primary),0);
    assert.ok(moving(keys,primary,new Set([alt])));
  }
  b.bind('ArrowUp','KeyI');
  const restored=keyMap(b.json());
  assert.ok(moving(new Set([restored.resolve('KeyI')]),'KeyW'));
  assert.ok(moving(new Set([restored.resolve('KeyW')]),'KeyW'));
  assert.equal(restored.resolve('ArrowUp'),'KeyI');
});

test('changing a key swaps conflicts, frees unused keys, persists and resets',()=>{
  const b=keyMap();
  assert.ok(b.bind('KeyW','KeyU'));
  assert.equal(b.resolve('KeyU'),'KeyW');
  assert.equal(b.resolve('KeyW'),'KeyU');
  assert.ok(b.bind('Space','Enter'));
  assert.equal(b.resolve('Space'),'');
  assert.equal(b.resolve('NumpadEnter'),'Space');
  assert.ok(b.bind('KeyC','ShiftRight'));
  assert.equal(b.resolve('ShiftLeft'),'KeyC');
  assert.equal(b.resolve('KeyC'),'ShiftLeft');
  assert.ok(b.bind('KeyO','Numpad3'));
  const saved=keyMap(b.json());
  assert.equal(saved.resolve('Digit3'),'KeyO');
  assert.equal(saved.resolve('KeyO'),'Digit3');
  assert.equal(saved.resolve('Enter'),'Space');
  assert.equal(saved.bind('KeyW','Escape'),false);
  assert.equal(saved.bind('KeyW','MetaLeft'),false);
  assert.equal(saved.resolve('Escape'),'Escape');
  saved.reset();assert.equal(saved.resolve('KeyW'),'KeyW');
  assert.equal(keyMap('{"KeyW":"KeyU"}').resolve('KeyU'),'KeyU');
});

test('in-game key hints use the assigned key without rewriting names or prose',()=>{
  bindings.bind('KeyE','KeyJ');
  assert.equal(keyHints('<kbd>E</kbd>Help E <kbd>J</kbd> Lift'),'<kbd>J</kbd>Help E <kbd>E</kbd> Lift');
  bindings.reset();
});
