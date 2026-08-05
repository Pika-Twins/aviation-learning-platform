import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';

const read=path=>fs.readFileSync(new URL(`../${path}`,import.meta.url),'utf8');

test('local bank operations scripts pass Node syntax checks',()=>{
  for(const path of ['js/local-bank-operations-engine.js','js/snapshot-browser.js']){
    const result=spawnSync(process.execPath,['--check',path],{cwd:new URL('..',import.meta.url),encoding:'utf8'});
    assert.equal(result.status,0,`${path}: ${result.stderr||result.stdout}`);
  }
});

test('operations console exposes snapshot, comparison, import, export and guarded rollback controls',()=>{
  const html=read('snapshot.html');
  for(const token of ['currentBankSummary','openSnapshotDialog','exportCurrentBank','importSnapshotInput','snapshotList','comparisonPanel','operationHistory','rollbackConfirmed'])assert.match(html,new RegExp(`id=["']${token}["']`));
  assert.match(html,/안전 Snapshot 생성 후 복원/);
});

test('controller uses Local Edition storage and never calls network APIs',()=>{
  const controller=read('js/snapshot-browser.js');
  assert.match(controller,/alp-v0\.3-editor-bank/);
  assert.match(controller,/alp-local-bank-snapshots-v1/);
  assert.match(controller,/alp-local-bank-operations-v1/);
  assert.match(controller,/executeLocalBankRollback/);
  assert.match(controller,/readPlatformLearningState/);
  assert.doesNotMatch(controller,/\bfetch\s*\(|XMLHttpRequest|WebSocket/);
});

test('rollback engine requires confirmation and creates a pre-rollback safety snapshot',()=>{
  const engine=read('js/local-bank-operations-engine.js');
  assert.match(engine,/auto-before-rollback/);
  assert.match(engine,/복원 확인 체크/);
  assert.match(engine,/analyzeLearningImpact/);
  assert.match(engine,/orphanedLearningRecords/);
  assert.match(engine,/LOCAL_BANK_SNAPSHOT_LIMIT=30/);
});

test('Local Edition navigation, app shell and release package expose the operations console',()=>{
  const platform=read('platform.html'),advanced=read('advanced-tools.html'),sw=read('sw.js'),manifest=read('release-manifest.json'),pkg=read('package.json');
  assert.match(platform,/snapshot\.html/);
  assert.match(advanced,/내 문제은행 운영 콘솔/);
  assert.match(sw,/\.\/snapshot\.html/);
  assert.match(sw,/\.\/js\/local-bank-operations-engine\.js/);
  assert.ok(JSON.parse(manifest).entryPoints.includes('snapshot.html'));
  assert.match(pkg,/node --check js\/local-bank-operations-engine\.js/);
});

test('operations documentation states browser-local and non-destructive learning boundaries',()=>{
  const doc=read('docs/LOCAL_BANK_OPERATIONS.md');
  assert.match(doc,/브라우저 LocalStorage/);
  assert.match(doc,/학습기록을 삭제하지/);
  assert.match(doc,/fingerprint/);
  assert.match(doc,/자동 안전 Snapshot/);
});
