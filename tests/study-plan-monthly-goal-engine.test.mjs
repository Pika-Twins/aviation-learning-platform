import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMonthlyGoalLinkedAdaptiveRecommendation,buildMonthlyGoalLinkedAdaptiveWeeklyStudyPlan,buildMonthlyGoalLinkedWeeklyStudyPlan,buildMonthlyGoalPlanRecommendation,summarizeMonthlyGoalPlanLink} from '../js/study-plan-monthly-goal-engine.js';
import {normalizeWeeklyStudyPlan} from '../js/study-plan-engine.js';

const now=Date.parse('2026-08-06T00:00:00Z');
const questions=Array.from({length:120},(_,index)=>({id:`q${index+1}`,status:'active',subjectId:'S1',chapterId:index<60?'MET':'NAV'}));
const bank={dataset:{id:'goal-bank'},subjects:[{id:'S1',name:{ko:'항공이론'}}],chapters:[{id:'MET',subjectId:'S1',name:{ko:'기상'}},{id:'NAV',subjectId:'S1',name:{ko:'항법'}}],questions};
const forecast=({remainingQuestions=300,remainingActiveDays=10,status='behind'}={})=>({hasGoal:true,month:'2026-08',daysAvailable:26,goal:{id:'monthly-goal-goal-bank-2026-08',month:'2026-08',datasetId:'goal-bank'},status:{id:status,label:'현재 속도로 목표 미달 예상'},metrics:{questions:{remaining:remainingQuestions},activeDays:{remaining:remainingActiveDays},accuracy:{remaining:5}}});

test('raises weekly duration and daily volume to distribute the remaining monthly goal',()=>{
  const result=buildMonthlyGoalPlanRecommendation({options:{startDate:'2026-08-06',days:7,dailyQuestions:20,includeMockExam:true},forecast:forecast(),now});
  assert.equal(result.available,true);
  assert.equal(result.applied,true);
  assert.equal(result.bounded,false);
  assert.equal(result.options.days,10);
  assert.equal(result.options.dailyQuestions,30);
  assert.deepEqual(result.changes.map(row=>row.field),['dailyQuestions','days']);
});

test('keeps excessive monthly gaps inside the regular-plan safety bounds',()=>{
  const result=buildMonthlyGoalPlanRecommendation({options:{startDate:'2026-08-06',days:7,dailyQuestions:20},forecast:forecast({remainingQuestions:1000,remainingActiveDays:20}),now});
  assert.equal(result.status.id,'bounded');
  assert.equal(result.options.days,10);
  assert.equal(result.options.dailyQuestions,35);
  assert.equal(result.bounded,true);
  assert.ok(result.allocation.residualQuestions>0);
});

test('does not apply the current monthly goal to a plan starting next month',()=>{
  const result=buildMonthlyGoalPlanRecommendation({options:{startDate:'2026-09-01',days:7,dailyQuestions:20},forecast:forecast(),now});
  assert.equal(result.available,false);
  assert.equal(result.reason,'outside-month');
  assert.equal(result.options.dailyQuestions,20);
});

test('does not attach monthly metadata after the goal has already been achieved',()=>{
  const result=buildMonthlyGoalLinkedWeeklyStudyPlan({bank,state:{},options:{startDate:'2026-08-06',days:5,dailyQuestions:20,includeMockExam:false},forecast:forecast({remainingQuestions:0,remainingActiveDays:0,status:'achieved'}),now});
  assert.equal(result.recommendation.reason,'achieved');
  assert.equal(result.plan.monthlyGoal,undefined);
});

test('records actual objective workload and excludes flashcard counts from monthly contribution',()=>{
  const state={sessions:[{type:'flashcards',ratings:{q1:'hard'}}]};
  const result=buildMonthlyGoalLinkedWeeklyStudyPlan({bank,state,options:{startDate:'2026-08-06',days:3,dailyQuestions:20,includeMockExam:false},forecast:forecast({remainingQuestions:100,remainingActiveDays:3}),now});
  const summary=summarizeMonthlyGoalPlanLink(result.plan),actual=result.plan.days.flatMap(day=>day.tasks).filter(task=>task.type!=='flashcards').reduce((sum,task)=>sum+task.count,0),cards=result.plan.days.flatMap(day=>day.tasks).filter(task=>task.type==='flashcards').reduce((sum,task)=>sum+task.count,0);
  assert.ok(cards>0);
  assert.equal(summary.plannedQuestions,actual);
  assert.equal(summary.residualQuestions,Math.max(0,100-actual));
  assert.equal(summary.bounded,false);
});

function priorPlan(){return normalizeWeeklyStudyPlan({id:'weekly-goal-bank-2026-08-01',datasetId:'goal-bank',options:{startDate:'2026-08-01',days:5,dailyQuestions:20,includeMockExam:true},days:[{index:0,date:'2026-08-01',focus:'기상',tasks:[{id:'day-1-adaptive',type:'adaptive',title:'기상 보완',count:2,questionIds:['q1','q2'],target:'index.html'}],total:2},{index:1,date:'2026-08-02',focus:'항법',tasks:[{id:'day-2-practice',type:'practice',title:'항법 연습',count:2,questionIds:['q61','q62'],target:'index.html'}],total:2}],completions:{}})}
const lowEvidence={records:{q1:{questionId:'q1',history:[{at:'2026-08-01T09:00:00Z',mode:'study',correct:false,selected:0}]}}};

test('nudges a recovery plan by only one daily step and two days',()=>{
  const result=buildMonthlyGoalLinkedAdaptiveRecommendation({plan:priorPlan(),bank,learningRecords:lowEvidence,forecast:forecast({remainingQuestions:1000,remainingActiveDays:20}),now:Date.parse('2026-08-10T00:00:00Z')});
  assert.equal(result.strategy.id,'recovery');
  assert.equal(result.options.dailyQuestions,20);
  assert.equal(result.options.days,10);
  assert.equal(result.monthlyGoal.bounded,true);
  assert.ok(result.changes.some(row=>row.field==='dailyQuestions'&&row.before===20&&row.after===20)===false);
});

test('creates an adaptive plan carrying both adaptation and monthly-goal evidence',()=>{
  const result=buildMonthlyGoalLinkedAdaptiveWeeklyStudyPlan({plan:priorPlan(),bank,state:{wrong:['q1']},learningRecords:lowEvidence,forecast:forecast({remainingQuestions:1000,remainingActiveDays:20}),now:Date.parse('2026-08-10T00:00:00Z')});
  assert.equal(result.plan.adaptation.strategy.id,'recovery');
  assert.equal(summarizeMonthlyGoalPlanLink(result.plan).linked,true);
  assert.equal(result.plan.monthlyGoal.bounded,true);
});
