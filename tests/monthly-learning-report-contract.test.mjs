import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const read=path=>readFile(new URL(`../${path}`,import.meta.url),'utf8');

test('monthly report UI exposes period controls, trends, weak chapters, and study mix',async()=>{
  const ui=await read('js/platform-monthly-learning-report-ui.js');
  for(const id of ['monthlyLearningReportPanel','monthlyLearningReportWindow','monthlyLearningReportKpis','monthlyLearningReportComparison','monthlyLearningReportTimeline','monthlyLearningReportChapters','monthlyLearningReportMix'])assert.match(ui,new RegExp(id));
  assert.match(ui,/alp-learning-records-v1/);
  assert.match(ui,/alp-exam-history-v1/);
  assert.match(ui,/weeklyStudyPlanHistory/);
});

test('monthly report is mounted after weekly plan history and introduces no storage write',async()=>{
  const historyUi=await read('js/platform-study-plan-history-ui.js'),engine=await read('js/monthly-learning-report-engine.js'),ui=await read('js/platform-monthly-learning-report-ui.js');
  assert.match(historyUi,/mountMonthlyLearningReport/);
  assert.match(historyUi,/platform-monthly-learning-report-ui\.js/);
  assert.doesNotMatch(`${engine}\n${ui}`,/setItem\(|removeItem\(|clear\(\)/);
  assert.doesNotMatch(engine,/localStorage|sessionStorage/);
});

test('monthly report assets are included in the offline app shell',async()=>{
  const sw=await read('sw.js');
  for(const path of ['./css/monthly-learning-report.css','./js/monthly-learning-report-engine.js','./js/platform-monthly-learning-report-ui.js'])assert.ok(sw.includes(path),`${path} missing from service worker`);
});

for(const relative of ['../js/monthly-learning-report-engine.js','../js/platform-monthly-learning-report-ui.js','../js/platform-study-plan-history-ui.js'])test(`syntax checks ${relative}`,()=>{execFileSync(process.execPath,['--check',fileURLToPath(new URL(relative,import.meta.url))],{stdio:'pipe'});});
