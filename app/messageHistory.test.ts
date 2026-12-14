import test from 'node:test';
import assert from 'node:assert/strict';
import { chatStorageKey, hasLocalThread, rememberInPerson, rememberMail } from './localConversations';
import { chatWithResident, clearResident, closeResident, getResidentChat, loadResidentChat, sayToResident } from './residentChat';

test('Messages keeps old resident conversations, manually started chats, mail threads and a reply received after closing', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = Object.create({
    getItem(this: Record<string,string>, key: string) { return this[key] ?? null; },
    setItem(this: Record<string,string>, key: string, value: string) { this[key] = value; },
    removeItem(this: Record<string,string>, key: string) { delete this[key]; },
  });
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable:true });
  try {
    const legacy = Array.from({length:30}, (_,i) => ['r'+i,Array.from({length:16},(_,j)=>({role:'user',content:'Old message '+j}))]);
    storage.setItem(chatStorageKey('resident/r40'),JSON.stringify([{role:'assistant',content:'Welcome!',intro:true}]));
    storage.setItem(chatStorageKey('resident/r41'),JSON.stringify([{role:'assistant',content:'Welcome!',intro:true},{role:'user',content:'My own words'}]));
    storage.setItem('szlife3d_residents',JSON.stringify(Object.fromEntries(legacy)));
    loadResidentChat();
    assert.equal(Object.keys(getResidentChat().logs).length,31);
    assert.equal(getResidentChat().logs.r40,undefined);
    assert.deepEqual(getResidentChat().logs.r41.map(t=>t.content),['My own words']);
    assert.equal(getResidentChat().logs.r0.length,16);
    chatWithResident(55,true);
    const key = chatStorageKey('resident/r55');
    assert.equal(storage.getItem(key),null);
    assert.equal(getResidentChat().logs.r55,undefined);
    const work = sayToResident('Are you a real player?', '', [], async () => new Response('I am a game character.'),{pause:async()=>{}});
    assert.equal(JSON.parse(storage.getItem(key)).at(-1).role,'user');
    closeResident();
    await work;
    const log = JSON.parse(storage.getItem(key));
    assert.equal(log[0].role,'user');
    assert.equal(log[0].content,'Are you a real player?');
    assert.equal(log.at(-1).unread,true);
    chatWithResident(55,true);
    assert.equal(JSON.parse(storage.getItem(key)).at(-1).unread,false);
    // Direct messages always reach the model. An outage keeps one copy for retry.
    const offline = async () => new Response('{"error":"upstream"}', { status: 502 });
    assert.equal(await sayToResident('And Saturday?', '', [], offline, { decide: () => false, pause: async () => {} }), 'unavailable');
    assert.equal(getResidentChat().logs.r55.at(-1)?.retryable, true);
    const retried = await sayToResident('And Saturday?', '', [], async body => {
      const { messages } = body as {messages: {content: string}[]};
      assert.equal(messages.at(-1)?.content, 'And Saturday?');
      assert.ok(messages.some(m => m.content === 'Are you a real player?'));
      return new Response('I have the day off.');
    }, { retry: true, pause: async () => {} });
    assert.equal(retried, 'ok');
    assert.equal(getResidentChat().logs.r55.filter(m => m.content === 'And Saturday?').length, 1);
    assert.ok(!getResidentChat().logs.r55.some(m => m.retryable));
    clearResident(55);
    assert.equal(storage.getItem(key),null);

    const name = 'Mrs. Kowalski (Landlord)';
    rememberInPerson(name,'The keys are ready.');
    const mail = {id:7,t:620,at:Date.now()+1,from:name,text:'Thank you!',me:true};
    rememberMail([mail]); rememberMail([mail]);
    const guest = JSON.parse(storage.getItem(chatStorageKey('thread/mail:'+name)));
    assert.deepEqual(guest.lines.map((m: {text:string})=>m.text),['The keys are ready.','Thank you!']);
    storage.setItem('szlife3d_id',JSON.stringify({id:'a'}));
    assert.ok(hasLocalThread('mail:'+name));
    storage.setItem('szlife3d_id',JSON.stringify({id:'b'}));
    assert.equal(hasLocalThread('mail:'+name),false);
  } finally {
    if (original) Object.defineProperty(globalThis,'localStorage',original);
    else Reflect.deleteProperty(globalThis,'localStorage');
  }
});
