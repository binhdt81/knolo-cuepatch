import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync, mkdirSync, readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {start, json} from './host.mjs';
import {makePack} from './build.mjs';

const cli = (...args) => execFileSync(process.execPath, [
  'node_modules/@knolo/cli/bin/knolo.mjs','receipt',...args
], {encoding:'utf8', timeout:15000}).replaceAll('\r\n','\n');

export function bind(bundle,key,liveHit) {
  assert.equal(bundle.receipt.query,key,'receipt belongs to a different lookup');
  assert.equal(bundle.receipt.imageId,'desk');
  assert.equal(bundle.receipt.hitCount,1);
  assert.equal(bundle.receipt.queryResult.hits[0].objectId,liveHit.objectId);
  assert.equal(bundle.receipt.queryResult.resultRoot,liveHit.resultRoot);
  assert.equal(bundle.receipt.queryResult.planRoot,liveHit.planRoot);
  assert.equal(bundle.pack.stateRoot,liveHit.stateRoot);
}

// In replay mode nothing in pack/ or evidence/ is rewritten.
export async function evidence(capture=false) {
  const {bytes,policy,pins}=makePack();
  assert.ok(Buffer.from(bytes).equals(readFileSync('pack/desk.v5')),'image differs from profiles');
  assert.deepEqual(pins,json('pack/pins.json'));
  assert.deepEqual(policy,json('pack/policy.json'));
  if(capture) mkdirSync('evidence',{recursive:true});
  const host=start(), cards=new Map(), results={};
  try {
    await host.init();
    for(const file of readdirSync('profiles').filter(f=>f.endsWith('.json')).sort()){
      const expected=json('profiles/'+file);
      const key=expected.key;
      assert.match(key,/^[a-z]+$/);
      assert.ok(!cards.has(key));
      const search=await host.call('knolo_search',{query:key,imageIds:['desk']});
      assert.equal(search.hits.length,1,key);
      const hit=search.hits[0];
      const {imageId,objectId,stateRoot,receiptId}=hit;
      const path='evidence/'+key+'.json';
      if(capture) writeFileSync(path,cli('export',receiptId,'--config',host.config,'--redact'));
      const args=[path,'--pack','pack/desk.v5'];
      const verify=JSON.parse(cli('verify',...args));
      const cite=JSON.parse(cli('cite',...args));
      assert.equal(verify.ok,true);
      assert.equal(verify.decision,'allow');
      assert.equal(verify.redactedCaller,true);
      assert.equal(verify.integrity,'record-and-replay');
      assert.equal(verify.byteSha256,pins.sha256);
      const bundle=json(path);
      bind(bundle,key,hit);
      const card=await host.call('knolo_get',{imageId,objectId,stateRoot});
      assert.equal(card.objectId,objectId);
      assert.equal(card.stateRoot,stateRoot);
      const data=JSON.parse(card.content);
      assert.deepEqual(data,expected);
      cards.set(key,data);
      results[key]={verify,cite};
    }
    if(capture) writeFileSync('evidence/outputs.json',JSON.stringify(results,null,2)+'\n');
    else assert.deepEqual(results,json('evidence/outputs.json'),'saved verify/cite outputs differ');
    return cards;
  } finally { host.close(); }
}
