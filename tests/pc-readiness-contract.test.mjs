import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');

test('PC readiness page exposes automatic checks, manual acceptance, and report export',async()=>{
  const html=await read('pc-readiness.html');
  for(const id of ['runChecks','exportReport','checkList','manualChecklist','readinessSummary'])assert.match(html,new RegExp(`id="${id}"`));
  assert.match(html,/js\/pc-readiness\.js/);assert.match(html,/127\.0\.0\.1:4173/);
});

test('Local Edition settings link to the readiness center and pre-cache its assets',async()=>{
  const shell=await read('js/local-edition-shell.js');
  for(const token of ['pc-readiness.html','css/pc-readiness.css','js/pc-readiness.js','js/pc-readiness-engine.js'])assert.match(shell,new RegExp(token.replaceAll('.','\\.')));
});

test('CI runs the real Chrome PC readiness rehearsal',async()=>{
  const workflow=await read('.github/workflows/ci.yml');assert.match(workflow,/rehearse-local-edition-pc-readiness\.mjs/);assert.match(workflow,/ci-pc-readiness-rehearsal\.log/);
});

test('new readiness modules and browser rehearsal pass direct syntax checks',()=>{
  for(const path of ['js/pc-readiness-engine.js','js/pc-readiness.js','scripts/rehearse-local-edition-pc-readiness.mjs'])execFileSync(process.execPath,['--check',fileURLToPath(new URL(path,root))]);
});
