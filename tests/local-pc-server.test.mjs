import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {mkdtemp,mkdir,rm,writeFile} from 'node:fs/promises';
import {
  DEFAULT_LOCAL_PORT,
  LOCAL_SERVER_CLIENT_CLOSE_PATH,
  LOCAL_SERVER_CLIENT_PING_PATH,
  LOCAL_SERVER_HOST,
  buildBrowserCommand,
  createLocalClientTracker,
  findExistingLocalServer,
  probeLocalServer,
  readLocalServerState,
  startLocalPcServer,
  validateLocalPort
} from '../scripts/lib/local-pc-server.mjs';

const execFileAsync=promisify(execFile),REPO_ROOT=fileURLToPath(new URL('../',import.meta.url));
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function createFixtureRoot(){
  const root=await mkdtemp(path.join(os.tmpdir(),'alp-pc-server-test-'));
  await mkdir(path.join(root,'css'),{recursive:true});
  await writeFile(path.join(root,'platform.html'),'<!doctype html><title>ALP Platform</title><h1>Local Edition</h1>');
  await writeFile(path.join(root,'local-bank-manager.html'),'<!doctype html><title>ALP Manager</title><h1>Bank Manager</h1>');
  await writeFile(path.join(root,'css','test.css'),'body{display:block}');
  return root;
}

test('serves the Local Edition shell on loopback and removes runtime state on close',async()=>{
  const root=await createFixtureRoot(),instance=await startLocalPcServer({root,port:0,writeState:true});
  try{
    assert.equal(instance.health.host,LOCAL_SERVER_HOST);
    const health=await probeLocalServer(instance.origin);assert.equal(health.root,path.resolve(root));assert.equal(health.pid,process.pid);
    const home=await fetch(`${instance.origin}/`);assert.equal(home.status,200);assert.match(await home.text(),/Local Edition/);
    const manager=await fetch(`${instance.origin}/local-bank-manager.html`);assert.equal(manager.status,200);assert.match(await manager.text(),/Bank Manager/);
    const traversal=await fetch(`${instance.origin}/%2e%2e%2foutside.txt`);assert.equal(traversal.status,403);
    const state=await readLocalServerState(root);assert.equal(state.origin,instance.origin);
  }finally{await instance.close();assert.equal(await readLocalServerState(root),null);await rm(root,{recursive:true,force:true});}
});

test('tracks stale clients and waits through the empty grace period',()=>{
  let timestamp=1000;
  const tracker=createLocalClientTracker({clientTimeoutMs:100,emptyGraceMs:50,nowImpl:()=>timestamp});
  assert.equal(tracker.shouldShutdown(),false);
  assert.equal(tracker.touch('tab-one'),true);
  assert.equal(tracker.snapshot().activeClients,1);
  timestamp=1101;
  assert.equal(tracker.shouldShutdown(),false);
  assert.equal(tracker.snapshot().activeClients,0);
  timestamp=1150;
  assert.equal(tracker.shouldShutdown(),false);
  timestamp=1151;
  assert.equal(tracker.shouldShutdown(),true);
});

test('injects lifecycle tracking and closes after the last browser client exits',async()=>{
  const root=await createFixtureRoot(),instance=await startLocalPcServer({root,port:0,writeState:true,autoCloseOnLastClient:true,clientTimeoutMs:200,emptyGraceMs:30,lifecyclePollMs:10});
  try{
    const home=await fetch(`${instance.origin}/platform.html`),html=await home.text();
    assert.match(html,/\/js\/local-pc-lifecycle\.js/);
    const clientId='test-browser-tab';
    const ping=await fetch(`${instance.origin}${LOCAL_SERVER_CLIENT_PING_PATH}?id=${clientId}`,{method:'POST'});
    assert.equal(ping.status,200);
    const close=await fetch(`${instance.origin}${LOCAL_SERVER_CLIENT_CLOSE_PATH}?id=${clientId}`,{method:'POST'});
    assert.equal(close.status,200);
    const outcome=await Promise.race([instance.closed,wait(1000).then(()=>({reason:'timeout'}))]);
    assert.equal(outcome.reason,'last-client');
    assert.equal(await readLocalServerState(root),null);
  }finally{await instance.close();await rm(root,{recursive:true,force:true});}
});

test('keeps the local server alive while another browser client is active',async()=>{
  const root=await createFixtureRoot(),instance=await startLocalPcServer({root,port:0,writeState:false,autoCloseOnLastClient:true,clientTimeoutMs:500,emptyGraceMs:30,lifecyclePollMs:10});
  try{
    await fetch(`${instance.origin}${LOCAL_SERVER_CLIENT_PING_PATH}?id=tab-a`,{method:'POST'});
    await fetch(`${instance.origin}${LOCAL_SERVER_CLIENT_PING_PATH}?id=tab-b`,{method:'POST'});
    await fetch(`${instance.origin}${LOCAL_SERVER_CLIENT_CLOSE_PATH}?id=tab-a`,{method:'POST'});
    await wait(80);
    assert.equal(instance.server.listening,true);
    await fetch(`${instance.origin}${LOCAL_SERVER_CLIENT_CLOSE_PATH}?id=tab-b`,{method:'POST'});
    const outcome=await Promise.race([instance.closed,wait(1000).then(()=>({reason:'timeout'}))]);
    assert.equal(outcome.reason,'last-client');
  }finally{await instance.close();await rm(root,{recursive:true,force:true});}
});

test('detects an existing server for the same project root',async()=>{
  const root=await createFixtureRoot(),instance=await startLocalPcServer({root,port:0,writeState:true});
  try{const found=await findExistingLocalServer(root,{port:instance.port});assert.equal(found.origin,instance.origin);assert.equal(found.health.root,path.resolve(root));}
  finally{await instance.close();await rm(root,{recursive:true,force:true});}
});

test('keeps the default workspace origin stable and validates explicit ports',()=>{
  assert.equal(DEFAULT_LOCAL_PORT,4173);
  assert.equal(validateLocalPort('4173'),4173);
  assert.throws(()=>validateLocalPort('80'));
  assert.throws(()=>validateLocalPort('not-a-port'));
});

test('builds platform-specific browser commands without a shell URL',()=>{
  assert.deepEqual(buildBrowserCommand('http://127.0.0.1:4173/platform.html','darwin'),{command:'open',args:['http://127.0.0.1:4173/platform.html']});
  assert.deepEqual(buildBrowserCommand('http://127.0.0.1:4173/platform.html','linux'),{command:'xdg-open',args:['http://127.0.0.1:4173/platform.html']});
  const windows=buildBrowserCommand('http://127.0.0.1:4173/platform.html','win32');assert.equal(windows.command,'cmd');assert.equal(windows.args.at(-1),'http://127.0.0.1:4173/platform.html');
});

test('launcher check mode serves the real PC workspace and exits cleanly',async()=>{
  const result=await execFileAsync(process.execPath,['scripts/start-alp-local.mjs','--check'],{cwd:REPO_ROOT,timeout:15000,windowsHide:true});
  assert.match(result.stdout,/PC 로컬 실행기 점검 성공/);
  assert.equal(result.stderr,'');
});
