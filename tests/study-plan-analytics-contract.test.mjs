import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const read=path=>readFile(new URL(`../${path}`,import.meta.url),'utf8');

test('flashcard analytics bootstrap mounts weekly plan outcomes',async()=>{
  const ui=await read('js/platform-flashcard-analytics-ui.js');
  assert.match(ui,/mountStudyPlanAnalytics/);
  assert.match(ui,/platform-study-plan-analytics-ui\.js/);
});

test('study plan outcomes read existing settings learning records and unified sessions',async()=>{
  const ui=await read('js/platform-study-plan-analytics-ui.js'),engine=await read('js/platform-study-plan-analytics.js');
  for(const token of ['alp.platform.settings.v1','alp-learning-records-v1','readPlatformLearningState','loadQuestionBank'])assert.match(ui,new RegExp(token.replaceAll('.','\\.')));
  assert.match(engine,/normalizeWeeklyStudyPlan/);
  assert.match(engine,/normalizeLearningState/);
  assert.doesNotMatch(`${ui}\n${engine}`,/localStorage\.setItem|alp\.study-plan-analytics/);
});

test('analytics UI exposes empty result daily task chapter and recommendation states',async()=>{
  const ui=await read('js/platform-study-plan-analytics-ui.js');
  for(const id of ['studyPlanAnalyticsPanel','studyPlanAnalyticsEmpty','studyPlanAnalyticsKpis','studyPlanDailyResults','studyPlanTaskResults','studyPlanChapterResults','studyPlanRecommendationLink'])assert.match(ui,new RegExp(id));
  assert.match(ui,/study-plan\.html/);
  assert.match(ui,/index\.html\?mode=adaptive/);
});

test('offline shell includes study plan outcome assets',async()=>{
  const worker=await read('sw.js');
  for(const path of ['css/study-plan-analytics.css','js/platform-study-plan-analytics.js','js/platform-study-plan-analytics-ui.js'])assert.match(worker,new RegExp(path.replaceAll('.','\\.')));
});

for(const relative of ['../js/platform-study-plan-analytics.js','../js/platform-study-plan-analytics-ui.js','../js/platform-flashcard-analytics-ui.js'])test(`syntax checks ${relative}`,()=>{execFileSync(process.execPath,['--check',fileURLToPath(new URL(relative,import.meta.url))],{stdio:'pipe'});});
