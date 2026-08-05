import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read=path=>fs.readFileSync(new URL(`../${path}`,import.meta.url),'utf8');

test('Windows launcher checks Node and starts the loopback server script',()=>{
  const cmd=read('ALP-Local-Start.cmd');
  assert.match(cmd,/where node/i);
  assert.match(cmd,/node scripts\\start-alp-local\.mjs/i);
  assert.match(cmd,/이 창을 닫으면 로컬 서버가 종료/);
});

test('PC server is loopback-only with a stable default origin',()=>{
  const engine=read('scripts/lib/local-pc-server.mjs'),launcher=read('scripts/start-alp-local.mjs');
  assert.match(engine,/DEFAULT_LOCAL_PORT=4173/);
  assert.match(engine,/LOCAL_SERVER_HOST='127\.0\.0\.1'/);
  assert.doesNotMatch(engine,/0\.0\.0\.0/);
  assert.match(launcher,/findExistingLocalServer/);
  assert.match(launcher,/--no-open/);
  assert.match(launcher,/--check/);
});

test('launcher runtime state is ignored and PC instructions preserve the browser origin',()=>{
  assert.match(read('.gitignore'),/\.alp-local\//);
  const docs=read('docs/PC_LOCAL_LAUNCHER.md'),readme=read('README.md');
  assert.match(docs,/127\.0\.0\.1:4173/);
  assert.match(docs,/localhost:4173.*서로 다른 저장공간/s);
  assert.match(readme,/ALP-Local-Start\.cmd/);
  assert.match(readme,/문제은행과 모든 학습기록/);
});

test('local bank manager assets are in the official app shell and cached before links are exposed',()=>{
  const shell=read('js/local-edition-shell.js'),serviceWorker=read('sw.js');
  for(const asset of ['local-bank-manager.html','css/local-bank-manager.css','js/local-bank-manager.js','js/local-bank-manager-engine.js']){
    const pattern=new RegExp(asset.replaceAll('.','\\.'));
    assert.match(shell,pattern);
    assert.match(serviceWorker,pattern);
  }
  assert.match(shell,/await cache\.addAll\(LOCAL_BANK_MANAGER_ASSETS\);\s*managerReady=true;/);
  assert.match(shell,/managerReady\?` <a class=/);
});

test('retired canonical questions remain represented by the archived UI count',()=>{
  const engine=read('js/local-bank-manager-engine.js'),tests=read('tests/local-bank-manager-engine.test.mjs');
  assert.match(engine,/status==='retired'/);
  assert.match(engine,/archived:counts\.retired/);
  assert.match(tests,/counts retired canonical questions/);
});
