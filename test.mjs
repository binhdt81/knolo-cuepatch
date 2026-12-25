import {test} from 'node:test';
import assert from 'node:assert/strict';
import {check,suggest} from './check.mjs';
import {bind} from './evidence.mjs';
import {json} from './host.mjs';
import {readdirSync} from 'node:fs';
const cards=new Map(readdirSync('profiles').map(f=>{
  const card=json('profiles/'+f); return [card.key,card];
}));
const f=(id,start,profile='emberwash',universe=1,link)=>({id,start,profile,universe,link});
const state=plan=>check(plan,cards).status;

for(const {name,plan,expected,move,nearest} of json('examples.json')) test(name,()=>{
  assert.equal(state(plan),expected);
  if(move) assert.equal(suggest(plan,cards,move),nearest);
});
test('a valid receipt for Wash does not certify Scene',()=>{
  const wash=json('evidence/emberwash.json');
  const hit={...wash.receipt.queryResult.hits[0],...wash.receipt.queryResult};
  assert.doesNotThrow(()=>bind(wash,'emberwash',hit));
  assert.throws(()=>bind(wash,'emberscene',hit),/different lookup/);
});
test('two intact receipts cannot exchange object IDs',()=>{
  const a=json('evidence/glowwash.json'),b=json('evidence/emberwash.json');
  assert.throws(()=>bind(a,'glowwash',{...a.receipt.queryResult,...b.receipt.queryResult.hits[0]}),
    {code:'ERR_ASSERTION'});
});
test('reports the exact first channel and functions on both fixtures',()=>{
  const plan=json('show.json');
  assert.deepEqual(check(plan,cards).conflicts,[{pair:['house','guest'],universe:1,first:101,
    last:104,roles:['level','red']}]);
  assert.equal(suggest(plan,cards,'guest'),97);
  assert.equal(plan[1].start,101);
});
test('link tags alone cannot hide nested or third-party overlaps',()=>{
  const plan=[f('a',1,'emberscene',1,'L'),f('b',1,'emberscene',1,'L'),f('c',6,'pinspot')];
  const result=check(plan,cards);
  assert.deepEqual(result.links,[['a','b']]);
  assert.deepEqual(result.conflicts.map(x=>x.roles),[['reserved','level'],['reserved','level']]);
  assert.equal(suggest(plan,cards,'a'),null);
});
test('bad input never authorizes a patch',()=>{
  for(const bad of [null,[],[f('x','1')],[f('x',1.5)],[f('x',2),f('x',7)],
    [f('x',1,'pinspot',0)],[f('x',1,'pinspot',1,' ')],[null]])
      assert.equal(state(bad),'HOLD');
  assert.equal(state([f('x',0)]),'BLOCK');
});
test('other conflicts cannot be repaired by moving a bystander',()=>{
  assert.equal(suggest([f('a',1),f('b',1),f('c',10)],cards,'c'),null);
});
test('interval checker agrees with a slot occupancy oracle across every start and boundary probe',()=>{
  for(const profile of ['emberwash','emberscene','glowwash','pinspot']) {
    const width=cards.get(profile).slots.length;
    for(let first=1;first<=513;first++) {
      const occupied=new Set(Array.from({length:width},(_,i)=>first+i));
      for(const probe of [1,first-1,first,first+width-1,first+width,512]) {
        if(probe<1||probe>512) continue;
        const expected=occupied.has(probe)||occupied.has(513)?'BLOCK':'CLEAR';
        const plan=[f('a',first,profile),f('b',probe,'pinspot')];
        assert.equal(state(plan),expected);
        assert.equal(state(plan.reverse()),expected);
      }
    }
  }
});
test('citation files agree with the CLI schema',()=>{
  for(const [key,{verify,cite}] of Object.entries(json('evidence/outputs.json'))) {
    assert.equal(verify.receiptId,json('evidence/'+key+'.json').receipt.receiptId);
    assert.equal(cite.version,'knolo-verified-answer-v1');
    assert.equal(cite.pack.byteSha256,verify.byteSha256);
  }
});
