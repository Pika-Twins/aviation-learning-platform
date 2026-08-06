import test from 'node:test';
import assert from 'node:assert/strict';
import {buildLocalEditionBackup,restoreLocalEditionBackup} from '../js/local-edition-backup-engine.js';
import {normalizeWeeklyStudyPlan} from '../js/study-plan-engine.js';

const goal={id:'monthly-goal-goal-bank-2026-08',month:'2026-08',datasetId:'goal-bank',questions:500,activeDays:20,accuracy:85,createdAt:'2026-08-01T00:00:00.000Z',updatedAt:'2026-08-06T00:00:00.000Z'};
const plan=normalizeWeeklyStudyPlan({id:'weekly-goal-bank-2026-08-06',datasetId:'goal-bank',options:{startDate:'2026-08-06',days:10,dailyQuestions:35,includeMockExam:true},days:[{index:0,date:'2026-08-06',focus:'기상',tasks:[{id:'day-1-practice',type:'practice',title:'혼합 문제',count:35,questionIds:['q1'],target:'index.html'}],total:35}],monthlyGoal:{schemaVersion:1,linkedAt:'2026-08-06T00:00:00.000Z',status:{id:'bounded',label:'안전 범위 내 일부 반영'},bounded:true,applied:true,changes:[{field:'dailyQuestions',before:20,after:35,unit:'문제'}],allocation:{month:'2026-08',goalId:goal.id,remainingQuestions:400,remainingActiveDays:15,plannedQuestions:35,plannedInMonthDays:1,residualQuestions:365,residualActiveDays:14}}});

test('weekly plan normalization retains monthly goal link evidence',()=>{
  const normalized=normalizeWeeklyStudyPlan(plan);
  assert.equal(normalized.monthlyGoal.allocation.goalId,goal.id);
  assert.equal(normalized.monthlyGoal.allocation.residualQuestions,365);
  assert.equal(normalized.monthlyGoal.bounded,true);
});

test('complete Local Edition backup and restore preserve linked plan metadata',()=>{
  const payload=buildLocalEditionBackup({settings:{weeklyStudyPlan:plan,monthlyLearningGoals:[goal]}});
  assert.equal(payload.schemaVersion,2);
  assert.equal(payload.settings.monthlyLearningGoals[0].id,goal.id);
  assert.equal(payload.settings.weeklyStudyPlan.monthlyGoal.allocation.goalId,goal.id);
  const values=new Map(),storage={setItem:(key,value)=>values.set(key,value),getItem:key=>values.get(key)||null,removeItem:key=>values.delete(key)};
  restoreLocalEditionBackup(payload,storage);
  const restored=JSON.parse(values.get('alp.platform.settings.v1'));
  assert.equal(restored.weeklyStudyPlan.monthlyGoal.allocation.residualActiveDays,14);
  assert.equal(restored.monthlyLearningGoals.length,1);
});
