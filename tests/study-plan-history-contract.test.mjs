import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {buildLocalEditionBackup,validateLocalEditionBackup} from '../js/local-edition-backup-engine.js';

const read=path=>readFile(new URL(`../${path}`,import.meta.url),'utf8');

test('weekly plan generation archives the current plan before replacement and reset',async()=>{
  const script=await read('js/study-plan.js');
  assert.match(script,/archiveStudyPlan/);
  assert.match(script,/weeklyStudyPlanHistory/);
  assert.match(script,/archiveCurrentPlan\(now\).*buildWeeklyStudyPlan/s);
  assert.match(script,/buildAdaptiveWeeklyStudyPlan[\s\S]*archiveCurrentPlan\(now\)/);
  assert.match(script,/resetPlan[\s\S]*archiveCurrentPlan\(Date\.now\(\)\)/);
});

test('history panel is mounted from the Local Edition analytics chain',async()=>{
  const flashcardUi=await read('js/platform-flashcard-analytics-ui.js'),historyUi=await read('js/platform-study-plan-history-ui.js');
  assert.match(flashcardUi,/mountStudyPlanHistoryAnalytics/);
  for(const id of ['studyPlanHistoryPanel','studyPlanHistoryKpis','studyPlanHistoryComparison','studyPlanHistoryTimeline','studyPlanHistoryChapters'])assert.match(historyUi,new RegExp(id));
});

test('weekly plan history survives Local Edition backup normalization without a schema bump',()=>{
  const history=[{id:'week-1@2026-08-08T00:00:00.000Z',planId:'week-1',datasetId:'bank',archivedAt:'2026-08-08T00:00:00.000Z',range:{startDate:'2026-08-01',endDate:'2026-08-07'},options:{startDate:'2026-08-01',days:7,dailyQuestions:20,includeMockExam:true},summary:{executionRate:80,accuracy:75,plannedItems:100,fulfilledItems:80},focusChapters:[{chapterId:'NAV',chapter:'항법',remaining:4,accuracy:60}]}];
  const payload=buildLocalEditionBackup({settings:{weeklyStudyPlanHistory:history}}),validation=validateLocalEditionBackup(payload);
  assert.equal(payload.schemaVersion,2);
  assert.equal(validation.valid,true);
  assert.equal(validation.normalized.settings.weeklyStudyPlanHistory.length,1);
  assert.equal(validation.normalized.settings.weeklyStudyPlanHistory[0].summary.executionRate,80);
  assert.equal(validation.normalized.summary.weeklyPlanHistory,1);
});

test('history analytics assets are part of the offline application shell',async()=>{
  const sw=await read('sw.js');
  for(const asset of ['./css/study-plan-history.css','./js/study-plan-history-engine.js','./js/platform-study-plan-history-ui.js'])assert.ok(sw.includes(asset),asset);
});

test('history engine introduces no new browser storage key',async()=>{
  const engine=await read('js/study-plan-history-engine.js'),ui=await read('js/platform-study-plan-history-ui.js');
  assert.doesNotMatch(engine,/localStorage|sessionStorage|setItem\(/);
  assert.match(ui,/alp\.platform\.settings\.v1/);
  assert.doesNotMatch(`${engine}\n${ui}`,/alp\.study-plan-history|alp\.weekly-plan-history/);
});

for(const relative of ['../js/study-plan-history-engine.js','../js/platform-study-plan-history-ui.js','../js/study-plan.js','../js/local-edition-backup-engine.js'])test(`syntax checks ${relative}`,()=>{execFileSync(process.execPath,['--check',fileURLToPath(new URL(relative,import.meta.url))],{stdio:'pipe'});});
