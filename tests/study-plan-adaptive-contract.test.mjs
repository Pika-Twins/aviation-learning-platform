import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {buildLocalEditionBackup,validateLocalEditionBackup} from '../js/local-edition-backup-engine.js';

const read=path=>readFile(new URL(`../${path}`,import.meta.url),'utf8');

test('weekly plan page exposes adaptive recommendation and generation controls',async()=>{
  const html=await read('study-plan.html'),script=await read('js/study-plan.js');
  for(const id of ['adaptivePlanPanel','adaptivePlanStrategy','adaptivePlanMetrics','adaptivePlanChanges','adaptivePlanFocus','generateAdaptivePlan'])assert.match(html,new RegExp(id));
  assert.match(script,/buildAdaptivePlanRecommendation/);
  assert.match(script,/buildAdaptiveWeeklyStudyPlan/);
  assert.match(script,/alp-learning-records-v1/);
});

test('adaptive planning introduces no new browser storage key',async()=>{
  const engine=await read('js/study-plan-adaptive-engine.js'),script=await read('js/study-plan.js');
  assert.doesNotMatch(engine,/localStorage|sessionStorage|setItem\(/);
  assert.match(script,/alp\.platform\.settings\.v1/);
  assert.doesNotMatch(`${engine}\n${script}`,/alp\.adaptive-plan|alp\.weekly-plan-adaptive/);
});

test('adaptive metadata and preferred chapters survive Local Edition backup normalization',()=>{
  const weeklyStudyPlan={id:'weekly-bank-2026-08-10',datasetId:'bank',options:{startDate:'2026-08-10',days:8,dailyQuestions:15,includeMockExam:false,preferredChapterIds:['NAV','MET']},days:[{index:0,date:'2026-08-10',focus:'항법',tasks:[{id:'day-1-adaptive',type:'adaptive',count:2,questionIds:['q1','q2']}],total:2}],completions:{},summary:{tasks:1},adaptation:{sourcePlanId:'weekly-bank-2026-08-01',strategy:{id:'recovery',label:'회복형 계획'},confidence:{id:'medium',label:'근거 보통'},preferredChapters:[{chapterId:'NAV',chapter:'항법'}],changes:[{field:'dailyQuestions',before:20,after:15}]}};
  const backup=buildLocalEditionBackup({settings:{weeklyStudyPlan}}),validation=validateLocalEditionBackup(backup);
  assert.equal(validation.valid,true);
  const restored=validation.normalized.settings.weeklyStudyPlan;
  assert.deepEqual(restored.options.preferredChapterIds,['NAV','MET']);
  assert.equal(restored.adaptation.sourcePlanId,'weekly-bank-2026-08-01');
  assert.equal(restored.adaptation.strategy.id,'recovery');
  assert.equal(restored.adaptation.changes[0].after,15);
});

test('adaptive plan assets are warmed for offline Local Edition use',async()=>{
  const sw=await read('sw.js'),shell=await read('js/local-edition-shell.js');
  assert.ok(sw.includes('./js/study-plan-adaptive-engine.js'));
  assert.ok(shell.includes('js/study-plan-adaptive-engine.js'));
});

for(const relative of ['../js/study-plan-adaptive-engine.js','../js/study-plan-engine.js','../js/study-plan.js'])test(`syntax checks ${relative}`,()=>{execFileSync(process.execPath,['--check',fileURLToPath(new URL(relative,import.meta.url))],{stdio:'pipe'});});
