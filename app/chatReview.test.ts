import assert from 'node:assert/strict';
import test from 'node:test';
import { checkText } from '../server/moderation.mjs';
import { reviewChat } from '../server/chat-review.mjs';
import { POST } from './api/chat-review/route';

test('explicit messages are rejected before classification, in both languages', async () => {
  for (const text of ['fuck me', 'I want you to FUCK ME', 'f.u.c.k me', 'Ｆｕｃｋ me', 'Send me your nudes', '跟我做愛', '发裸照给我', "You're an idiot, add me on Instagram", '你是个废物，给我你的ins']) {
    assert.equal(checkText(text).ok,false,text);
    assert.equal(await reviewChat(text),'block');
  }
  for (const text of ['I baked fudge for the picnic.', '下班一起去吃饭吗？', '这个饼干我喜欢。']) assert.equal(checkText(text).ok,true,text);
});

test('consensual contact exchange survives public chat checks; mixed abuse is still blocked', () => {
  const chat = {max:400, strict:true, chat:true};
  for (const text of ['可以加你ins吗？', 'Add me on Instagram @day.light', 'My IG is https://www.instagram.com/day.light/?igsh=abc', '微信加我 sunny123', 'My number is 416 555 0138']) {
    assert.deepEqual(checkText(text, chat), {ok:true, text});
  }
  for (const text of ["You're an idiot, what's your IG?", '你这个傻逼，加我微信', 'send nudes on instagram', 'https://example.com/ig']) assert.equal(checkText(text,chat).ok,false,text);
  assert.equal(checkText('Your idea needs work',chat).ok,true);
});

test('local and network chat review distinguish contextual refusals, approvals and outages', async () => {
  const originalFetch = globalThis.fetch, originalKey = process.env.CHAT_REVIEW_KEY;
  const posts: string[] = [];
  process.env.CHAT_REVIEW_KEY = 'unit-test';
  const post = (text: string) => POST(new Request('http://localhost/api/chat-review',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text})}));
  try {
    let answer = 'BLOCK';
    globalThis.fetch = async (_,init) => {
      const body = JSON.parse(String(init?.body)); posts.push(body.messages[0].content);
      return Response.json({content:[{type:'text',text:answer}]});
    };
    assert.equal((await post('fuck me')).status,403);
    assert.equal(posts.length,0);
    assert.equal((await post('Send a very private picture, just between us.')).status,403);
    answer = 'ALLOW';
    assert.equal((await post('可以加你的 Instagram 吗？')).status,204);
    assert.equal(await reviewChat('可以加你的 Instagram 吗？'),'allow');
    assert.equal(posts.length,2);
    answer = 'could not classify';
    assert.equal((await post('Is the rink open tomorrow evening?')).status,503);
    globalThis.fetch = async () => { throw new Error('offline'); };
    assert.equal((await post('Another message during an outage')).status,503);
    assert.equal((await post(' ')).status,400);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.CHAT_REVIEW_KEY; else process.env.CHAT_REVIEW_KEY = originalKey;
  }
});
