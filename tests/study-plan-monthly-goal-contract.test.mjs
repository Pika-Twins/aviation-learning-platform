import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');

test('study plan page exposes monthly goal preview and opt-out controls',async()=>{
  const html=await read('study-plan.html');
  assert.match(html,/css\/study-plan-monthly-goal\.css/);
  assert.match(html,/id="monthlyGoalPlanPanel"/);
  assert.match(html,/id="monthlyGoalPlanMetrics"/);
  assert.match(html,/id="monthlyGoalPlanChanges"/);
  assert.match(html,/id="monthlyGoalPlanResidual"/);
  assert.match(html,/id="planUseMonthlyGoal"/);
  assert.match(html,/월간 목표 확인/);
  assert.match(html,/최대 15문제·3일/);
  assert.match(html,/최대 5문제·2일/);
});

test('study plan controller derives goals from existing report and settings data',async()=>{
  const source=await read('js/study-plan.js');
  assert.match(source,/monthly-learning-report-engine\.js/);
  assert.match(source,/monthly-learning-goal-engine\.js/);
  assert.match(source,/study-plan-monthly-goal-engine\.js/);
  assert.match(source,/settings\.monthlyLearningGoals/);
  assert.match(source,/buildMonthlyGoalLinkedWeeklyStudyPlan/);
  assert.match(source,/buildMonthlyGoalLinkedAdaptiveWeeklyStudyPlan/);
  assert.match(source,/goalLinkEnabled\(\)/);
  assert.match(source,/EXAM_HISTORY_KEY/);
  assert.doesNotMatch(source,/localStorage\.setItem\(['"][^'"]+/);
});

test('adaptive replacement archives the stored previous plan before saving the new plan',async()=>{
  const source=await read('js/study-plan.js');
  assert.match(source,/const sourcePlan=normalizeWeeklyStudyPlan\(settings\.weeklyStudyPlan\|\|plan\|\|\{\}\)/);
  assert.match(source,/archiveStudyPlan\([^;]+\{plan:sourcePlan/);
  assert.match(source,/archiveCurrentPlan\(now\);\s*plan=result\.plan;\s*savePlan\(\)/s);
});

test('monthly goal plan styles are responsive and hidden from printing',async()=>{
  const css=await read('css/study-plan-monthly-goal.css');
  assert.match(css,/monthly-goal-plan-metrics/);
  assert.match(css,/monthly-goal-plan-residual/);
  assert.match(css,/@media\(max-width:680px\)/);
  assert.match(css,/@media print/);
  assert.match(css,/display:none!important/);
});

test('offline assets include the monthly goal plan engine and stylesheet',async()=>{
  const worker=await read('sw.js');
  assert.match(worker,/\.\/js\/study-plan-monthly-goal-engine\.js/);
  assert.match(worker,/\.\/css\/study-plan-monthly-goal\.css/);
});
