import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const read=path=>readFile(new URL(`../${path}`,import.meta.url),'utf8');

test('study plan page exposes generator progress and daily task controls',async()=>{
  const html=await read('study-plan.html');
  for(const id of ['contentSource','planStartDate','planDays','planDailyQuestions','planIncludeExam','generatePlan','resetPlan','planOverview','planDaysContainer'])assert.match(html,new RegExp(`id="${id}"`));
  assert.match(html,/js\/study-plan\.js/);
  assert.match(html,/css\/study-plan\.css/);
});

test('Local Edition links and pre-caches the weekly plan workspace',async()=>{
  const shell=await read('js/local-edition-shell.js');
  for(const path of ['study-plan.html','css/study-plan.css','js/study-plan.js','js/study-plan-engine.js'])assert.match(shell,new RegExp(path.replaceAll('.','\\.')));
  assert.match(shell,/data-study-plan-link/);
});

test('weekly plan uses the existing platform settings key',async()=>{
  const ui=await read('js/study-plan.js');
  assert.match(ui,/alp\.platform\.settings\.v1/);
  assert.doesNotMatch(ui,/alp\.study-plan|alp\.weekly-plan/);
});

for(const relative of ['../js/study-plan-engine.js','../js/study-plan.js'])test(`syntax checks ${relative}`,()=>{execFileSync(process.execPath,['--check',fileURLToPath(new URL(relative,import.meta.url))],{stdio:'pipe'});});
