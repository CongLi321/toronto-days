import test from 'node:test';
import assert from 'node:assert/strict';
import {opening, forecast, settleTea} from './trialRules';
import {cleanSave} from './store';

test('未知实验回到原始开局，旧存档不要求手记字段',()=>{
  assert.equal(opening('unknown'),'control');
  assert.equal(cleanSave({money:100}).money,100);
  assert.equal(cleanSave({trialNotes:[4]}).trialNotes,undefined);
  assert.deepEqual(cleanSave({trialNotes:['verified|第1天|收到工钱']}).trialNotes,['verified|第1天|收到工钱']);
});

test('天气改变选址优劣，相同预算可产生亏损',()=>{
  const street=(rain:boolean)=>settleTea(12,8,false,false,false,{rain,rush:true});
  const shelter=(rain:boolean)=>settleTea(12,8,false,true,false,{rain,rush:true});
  assert.ok(street(false).net>shelter(false).net);
  assert.ok(street(true).net<shelter(true).net);
  assert.ok(street(true).net<0);
  assert.ok(forecast(0,'longzhou').rain);
});

test('降价换客流，慢捶换回头客，存货和流水守恒',()=>{
  const w={rain:false,rush:true};
  const fast=settleTea(12,8,false,false,false,w);
  const slow=settleTea(12,8,true,false,false,w);
  assert.ok(fast.sold>slow.sold);
  assert.ok(slow.returning && !fast.returning);
  assert.ok(settleTea(12,12,false,false,false,w).sold<fast.sold);
  for(const result of [slow,fast]){
    assert.equal(result.sold+result.leftover,12);
    assert.equal(result.revenue-result.cost,result.net);
  }
});
