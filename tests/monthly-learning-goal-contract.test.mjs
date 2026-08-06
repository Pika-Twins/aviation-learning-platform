import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');

test('monthly goal UI mounts from analytics and writes only existing settings storage',async()=>{
  const [historyUi,goalUi]=await Promise.all([read('js/platform-study-plan-history-ui.js'),read('js/platform-monthly-learning-goal-ui.js')]);
  assert.match(historyUi,/platform-monthly-learning-goal-ui\.js/);
  assert.match(historyUi,/mountMonthlyLearningGoalForecast\(\)/);
  assert.match(goalUi,/id="monthlyLearningGoalPanel"/);
  assert.match(goalUi,/id="monthlyLearningGoalQuestions"/);
  assert.match(goalUi,/id="monthlyLearningGoalDays"/);
  assert.match(goalUi,/id="monthlyLearningGoalAccuracy"/);
  assert.match(goalUi,/추천 목표 적용/);
  assert.match(goalUi,/alp\.platform\.settings\.v1/);
  assert.match(goalUi,/monthlyLearningGoals/);
  assert.match(goalUi,/localStorage\.setItem\(SETTINGS_KEY/);
  assert.doesNotMatch(goalUi,/localStorage\.setItem\(['"][^'"]+/);
});

test('platform settings save preserves weekly plans, history, and monthly goals',async()=>{
  const source=await read('js/platform-app.js');
  assert.match(source,/const current=readJson\(SETTINGS_KEY,\{\}\),settings=\{\.\.\.current,/);
  assert.match(source,/localStorage\.setItem\(SETTINGS_KEY,JSON\.stringify\(settings\)\)/);
});

test('monthly goal UI provides responsive and print-safe forecast styling',async()=>{
  const css=await read('css/monthly-learning-goal.css');
  assert.match(css,/monthly-learning-goal-form/);
  assert.match(css,/monthly-learning-goal-metrics/);
  assert.match(css,/@media\(max-width:680px\)/);
  assert.match(css,/@media print/);
  assert.match(css,/data-monthly-report-print=true/);
  assert.match(css,/page-break-inside:avoid/);
});

test('monthly goal assets and backup normalization are part of the offline contract',async()=>{
  const [worker,backup]=await Promise.all([read('sw.js'),read('js/local-edition-backup-engine.js')]);
  assert.match(worker,/\.\/js\/monthly-learning-goal-engine\.js/);
  assert.match(worker,/\.\/js\/platform-monthly-learning-goal-ui\.js/);
  assert.match(worker,/\.\/css\/monthly-learning-goal\.css/);
  assert.match(backup,/normalizeMonthlyLearningGoals/);
  assert.match(backup,/monthlyLearningGoals/);
});
