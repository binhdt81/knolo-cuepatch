import {evidence} from './evidence.mjs';
import {check,suggest} from './check.mjs';
import {json} from './host.mjs';
import assert from 'node:assert/strict';

const cards=await evidence();
console.log('Verified and replayed all',cards.size,'queries. Saved citations match.');
if(process.argv[2]) {
  const plan=json(process.argv[2]);
  const result=check(plan,cards);
  if(process.argv[3]) result.suggestedStart=suggest(plan,cards,process.argv[3]);
  console.log(JSON.stringify(result,null,2));
  if(result.status!=='CLEAR') process.exitCode=2;
} else {
  for (const example of json('examples.json')) {
    const actual=check(example.plan,cards);
    assert.equal(actual.status,example.expected,example.name);
    if(example.move) assert.equal(suggest(example.plan,cards,example.move),example.nearest);
    console.log(actual.status.padEnd(6),example.name,actual.conflicts?.[0]??actual.reason??'');
  }
}
