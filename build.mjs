import {createKnowledgeImageV5, parsePackV4} from '@knolo/core';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readdirSync, readFileSync, writeFileSync, mkdirSync} from 'node:fs';

export function makePack() {
  const policy = {version:1, default:'deny', rules:['query','read'].map(action =>
    ({effect:'allow', action, principal:'mcp:reader', kind:'chunk'}))};
  const names = readdirSync('profiles').filter(n => n.endsWith('.json')).sort();
  // knolo build emits V4. Preserve each complete block in the pinned V5 mount.
  execFileSync(process.execPath,['node_modules/@knolo/cli/bin/knolo.mjs','build'],{timeout:15000});
  const v4 = parsePackV4(Uint8Array.from(readFileSync('.run/source.knolo')).buffer);
  assert.deepEqual(v4.docIds, names.map(name => 'profiles/'+name), 'expected one block per card');
  const objects = v4.blocks.map((block,i) => {
    const source = v4.headings[i], namespace = v4.namespaces[i];
    assert.equal(source, names[i]);
    assert.equal(namespace, 'cuepatch');
    const content = block.replaceAll('\r\n','\n');
    assert.equal(content, readFileSync(v4.docIds[i],'utf8').replaceAll('\r\n','\n'));
    return {kind:'chunk',bytes:new TextEncoder().encode(content),meta:{namespace,source}};
  });
  const image = createKnowledgeImageV5({policy, objects});
  const sha256 = createHash('sha256').update(image.bytes).digest('hex');
  return {bytes:image.bytes, policy, pins:{sha256,stateRoot:image.stateRoot}};
}

if (import.meta.main) {
  const {bytes,policy,pins}=makePack();
  mkdirSync('pack',{recursive:true});
  writeFileSync('pack/desk.v5',bytes);
  for(const [file,data] of Object.entries({policy,pins}))
    writeFileSync('pack/'+file+'.json',JSON.stringify(data,null,2)+'\n');
  console.log(pins);
}
