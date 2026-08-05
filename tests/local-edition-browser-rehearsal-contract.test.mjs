import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';

const read=path=>fs.readFileSync(new URL(`../${path}`,import.meta.url),'utf8');

test('browser rehearsal scripts pass Node syntax checks',()=>{
  for(const path of ['scripts/lib/chrome-cdp.mjs','scripts/rehearse-local-edition-browser.mjs']){
    const result=spawnSync(process.execPath,['--check',path],{cwd:new URL('..',import.meta.url),encoding:'utf8'});
    assert.equal(result.status,0,`${path}: ${result.stderr||result.stdout}`);
  }
});

test('rehearsal uses a real Chrome CDP workflow without external browser dependencies',()=>{
  const harness=read('scripts/lib/chrome-cdp.mjs'),runner=read('scripts/rehearse-local-edition-browser.mjs'),lock=read('package-lock.json');
  assert.match(harness,/--headless=new/);assert.match(harness,/DOM\.setFileInputFiles/);assert.match(harness,/Browser\.setDownloadBehavior/);assert.match(harness,/Emulation\.setDeviceMetricsOverride/);
  assert.match(runner,/import\.html/);assert.match(runner,/index\.html/);assert.match(runner,/exam\.html/);assert.match(runner,/platform\.html#settings/);assert.match(runner,/localStorage\.clear/);assert.match(runner,/setIPadViewport/);
  assert.doesNotMatch(lock,/playwright|puppeteer/i);
});

test('CI blocks release readiness on the Chrome browser rehearsal',()=>{
  const workflow=read('.github/workflows/ci.yml');
  assert.match(workflow,/browser-rehearsal:/);assert.match(workflow,/Rehearse Local Edition in Chrome/);assert.match(workflow,/node scripts\/rehearse-local-edition-browser\.mjs/);assert.match(workflow,/alp-browser-rehearsal-/);assert.match(workflow,/needs: \[validate, browser-rehearsal\]/);
});

test('study and exam runtimes plus complete backup are connected to the local imported bank',()=>{
  const loader=read('js/content-loader.js'),bootstrap=read('js/content-bootstrap.js'),exam=read('js/exam-engine.js'),backup=read('js/local-edition-backup-engine.js'),shell=read('js/local-edition-shell.js');
  assert.match(loader,/LOCAL_QUESTION_BANK_KEY/);assert.match(loader,/readLocalQuestionBank/);assert.match(bootstrap,/내 문제은행/);
  assert.match(exam,/import \{loadQuestionBank\} from '\.\/content-loader\.js'/);assert.match(exam,/loadQuestionBank\(\{storage:localStorage\}\)/);assert.doesNotMatch(exam,/fetch\('data\/questions\.json'\)/);
  assert.match(backup,/LOCAL_EDITION_BACKUP_SCHEMA_VERSION=2/);assert.match(backup,/questionBank/);assert.match(shell,/buildLocalEditionBackup/);assert.match(shell,/readLocalQuestionBank/);
});

test('review synchronization preserves the requested merge status across its reload replay',()=>{
  const sync=read('js/import-review-sync.js');
  assert.match(sync,/REPLAY_STATUS_KEY/);assert.match(sync,/VALID_MERGE_STATUSES/);assert.match(sync,/sessionStorage\.setItem\(REPLAY_STATUS_KEY,status\)/);assert.match(sync,/restoreReplayStatus\(\)/);assert.match(sync,/document\.getElementById\('mergeStatus'\)/);
});
