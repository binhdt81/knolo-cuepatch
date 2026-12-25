import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {resolve} from 'node:path';
import {mkdirSync, readFileSync, writeFileSync, mkdtempSync} from 'node:fs';

export const json = file => JSON.parse(readFileSync(file,'utf8'));
export function start() {
  mkdirSync('.run',{recursive:true});
  const dir=mkdtempSync(resolve('.run','desk-'));
  const config=resolve(dir,'mcp.json');
  writeFileSync(config, JSON.stringify({agentId:'mcp',auditDir:resolve(dir,'audit'),mounts:[
    {id:'desk',path:resolve('pack/desk.v5'),policyPath:resolve('pack/policy.json'),
     ...json('pack/pins.json'),agents:['mcp'],principal:'mcp:reader'}
  ]}));
  const child=spawn(process.execPath,['node_modules/@knolo/mcp/bin/knolo-mcp.mjs','--config',config],
    {stdio:['pipe','pipe','inherit'],windowsHide:true,timeout:60000});
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
  let id=0;
  function send(message) {
    child.stdin.write(JSON.stringify({jsonrpc:'2.0',...message})+'\n');
  }
  async function rpc(method,params) {
    send({id:++id,method,params});
    for(;;) {
      const line=await lines.next();
      if(line.done) throw Error('MCP disconnected');
      const msg=JSON.parse(line.value);
      if(msg.id!==id) continue;
      if(msg.error) throw Error(JSON.stringify(msg.error));
      return msg.result;
    }
  }
  return {config, rpc, close:()=>child.stdin.end(),
    async init(){
      await rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'cuepatch',version:'1.0.0'}});
      send({method:'notifications/initialized'});
    },
    async call(name,args){
      const result=await rpc('tools/call',{name,arguments:args});
      if(result.isError) throw Error(result.content[0].text);
      return result.structuredContent ?? JSON.parse(result.content[0].text);
    }
  };
}
