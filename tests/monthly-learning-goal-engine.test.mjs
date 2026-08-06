import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMonthlyLearningGoalForecast,findMonthlyLearningGoal,normalizeMonthlyLearningGoal,normalizeMonthlyLearningGoals,suggestMonthlyLearningGoal,upsertMonthlyLearningGoal} from '../js/monthly-learning-goal-engine.js';

const august10=new Date(2026,7,10,9,0,0).getTime();

test('normalizes, deduplicates, and bounds monthly goals',()=>{
  const bounded=normalizeMonthlyLearningGoal({month:'2026-02',datasetId:'bank-a',questions:20000,activeDays:40,accuracy:20,createdAt:'2026-02-01T00:00:00.000Z'},{now:august10});
  assert.equal(bounded.questions,10000);
  assert.equal(bounded.activeDays,28);
  assert.equal(bounded.accuracy,50);
  const rows=Array.from({length:26},(_,index)=>({month:`202${4+Math.floor(index/12)}-${String(index%12+1).padStart(2,'0')}`,datasetId:'bank-a',questions:100+index,updatedAt:new Date(2024,0,index+1).toISOString()}));
  rows.push({month:'2026-08',datasetId:'bank-a',questions:200,updatedAt:'2026-08-01T00:00:00.000Z'},{month:'2026-08',datasetId:'bank-a',questions:350,updatedAt:'2026-08-02T00:00:00.000Z'});
  const normalized=normalizeMonthlyLearningGoals(rows,{now:august10});
  assert.equal(normalized.length,24);
  assert.equal(findMonthlyLearningGoal(normalized,{month:'2026-08',datasetId:'bank-a',now:august10}).questions,350);
  const updated=upsertMonthlyLearningGoal(normalized,{month:'2026-08',datasetId:'bank-a',questions:420,activeDays:18,accuracy:82,updatedAt:'2026-08-03T00:00:00.000Z'},{now:august10});
  assert.equal(findMonthlyLearningGoal(updated,{month:'2026-08',datasetId:'bank-a',now:august10}).questions,420);
  assert.equal(updated.length,24);
});

test('suggests a monthly goal from recent completed activity months',()=>{
  const report={monthly:[
    {key:'2026-06',current:false,questions:290,activeDays:16,accuracy:82},
    {key:'2026-07',current:false,questions:310,activeDays:18,accuracy:78},
    {key:'2026-08',current:true,questions:80,activeDays:5,accuracy:75,elapsedDays:10}
  ]};
  const goal=suggestMonthlyLearningGoal({report,datasetId:'bank-a',now:august10});
  assert.equal(goal.month,'2026-08');
  assert.equal(goal.datasetId,'bank-a');
  assert.equal(goal.questions,300);
  assert.equal(goal.activeDays,17);
  assert.equal(goal.accuracy,82);
});

test('projects month-end results and required daily pace',()=>{
  const report={monthly:[{key:'2026-08',current:true,questions:100,activeDays:6,accuracy:76,elapsedDays:10,questionPace:10}]};
  const goal={month:'2026-08',datasetId:'bank-a',questions:310,activeDays:18,accuracy:80};
  const forecast=buildMonthlyLearningGoalForecast({report,goal,datasetId:'bank-a',now:august10});
  assert.equal(forecast.totalDays,31);
  assert.equal(forecast.daysAvailable,22);
  assert.equal(forecast.metrics.questions.projected,310);
  assert.equal(forecast.metrics.questions.requiredPerDay,10);
  assert.equal(forecast.metrics.activeDays.projected,19);
  assert.equal(forecast.metrics.accuracy.remaining,4);
  assert.equal(forecast.status.id,'attention');
  assert.match(forecast.actions.join(' '),/정답률 4%p 보완/);
});

test('isolates goals by current month and dataset',()=>{
  const report={monthly:[{key:'2026-08',current:true,questions:0,activeDays:0,accuracy:0,elapsedDays:10}]};
  const datasetMismatch=buildMonthlyLearningGoalForecast({report,goal:{month:'2026-08',datasetId:'bank-b'},datasetId:'bank-a',now:august10});
  assert.equal(datasetMismatch.status.id,'dataset-mismatch');
  const monthMismatch=buildMonthlyLearningGoalForecast({report,goal:{month:'2026-07',datasetId:'bank-a'},datasetId:'bank-a',now:august10});
  assert.equal(monthMismatch.status.id,'month-mismatch');
  const waiting=buildMonthlyLearningGoalForecast({report,goal:{month:'2026-08',datasetId:'bank-a',questions:300,activeDays:20,accuracy:80},datasetId:'bank-a',now:august10});
  assert.equal(waiting.status.id,'evidence-wait');
  assert.equal(waiting.metrics.accuracy.status,'evidence-wait');
});
