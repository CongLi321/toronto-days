import assert from 'node:assert/strict';
import test from 'node:test';

test('entering rooms adds no continuous noise; short cues stop when the player leaves', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval','setTimeout'] });
  const input = new EventTarget(), document = Object.assign(new EventTarget(), {hidden:false});
  let notes = 0, stopped = 0;
  const level = {value:1, setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){}};
  class Audio {
    state = 'running'; currentTime = 1; destination = {};
    addEventListener() {}
    createGain() { return {gain:level, connect(){return this;},disconnect(){}}; }
    createBufferSource() { throw Error('A room started a noise source'); }
    createOscillator() { return { frequency:level, connect:(out:unknown)=>out, start(){notes++;}, stop(){stopped++;} }; }
  }
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis,'window'), oldDocument = Object.getOwnPropertyDescriptor(globalThis,'document');
  Object.defineProperty(globalThis,'window',{value:Object.assign(input,{AudioContext:Audio}),configurable:true});
  Object.defineProperty(globalThis,'document',{value:document,configurable:true});
  try {
    const s = await import('./sfx');
    s.setBgm(false);
    input.dispatchEvent(new Event('pointerdown'));
    for (const room of s.AMBS) {
      s.setAmb(room); t.mock.timers.tick(250); s.setAmb(null);
    }
    s.setAmb('machine'); t.mock.timers.tick(60000);
    assert.equal(notes,0);
    s.setAmb('train'); s.setAmb('train'); t.mock.timers.tick(16000);
    assert.equal(notes,2); assert.equal(stopped,2);
    s.setAmb('quiet'); t.mock.timers.tick(60000); assert.equal(notes,2);
    s.setAmb('train'); s.setMuted(true); t.mock.timers.tick(60000); assert.equal(notes,2);
    s.setAmb(null);
  } finally {
    if (oldWindow) Object.defineProperty(globalThis,'window',oldWindow); else Reflect.deleteProperty(globalThis,'window');
    if (oldDocument) Object.defineProperty(globalThis,'document',oldDocument); else Reflect.deleteProperty(globalThis,'document');
  }
});
