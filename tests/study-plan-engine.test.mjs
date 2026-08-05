import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStudyPools,buildWeeklyStudyPlan,normalizeWeeklyStudyPlan,summarizeStudyPlanProgress,toggleStudyPlanTask} from '../js/study-plan-engine.js';

const now=Date.parse('2026-08-05T00:00:00Z');
const bank={dataset:{id:'weekly-bank'},chapters:[{id:'MET-A',name:{ko:'기상 기초'}},{id:'NAV-A',name:{ko:'항법 기초'}}],questions:[
  {id:'q1',status:'active',type:'single-choice',chapterId:'MET-A'},
  {id:'q2',status:'active',type:'single-choice',chapterId:'MET-A'},
  {id:'q3',status:'active',type:'single-choice',chapterId:'NAV-A'},
  {id:'q4',status:'active',type:'single-choice',chapterId:'NAV-A'},
  {id:'draft',status:'draft',type:'single-choice',chapterId:'MET-A'}
]};
const state={answers:{q1:{correct:false,answeredAt:'2026-08-01T00:00:00Z'},q2:{correct:true,answeredAt:'2026-07-20T00:00:00Z'}},wrong:['q1'],favorites:[],flags:['q2'],resume:{},sessions:[{type:'flashcards',ratings:{q2:'hard',q3:'again'}}]};

test('builds due weak difficult and unseen pools from active questions',()=>{
  const pools=buildStudyPools(bank,state,now);
  assert.deepEqual(pools.active.map(row=>row.id),['q1','q2','q3','q4']);
  assert.ok(pools.due.includes('q1'));
  assert.deepEqual(pools.weak,['q1','q2']);
  assert.deepEqual(pools.difficult,['q2','q3']);
  assert.deepEqual(pools.unseen,['q3','q4']);
  assert.equal(pools.focus[0].label,'기상 기초');
});

test('creates a deterministic multi-day plan with a final mock exam',()=>{
  const plan=buildWeeklyStudyPlan({bank,state,options:{startDate:'2026-08-05',days:7,dailyQuestions:10,includeMockExam:true},now});
  assert.equal(plan.days.length,7);
  assert.equal(plan.days.at(-1).tasks[0].type,'exam');
  assert.match(plan.days.at(-1).tasks[0].target,/exam\.html/);
  assert.equal(plan.datasetId,'weekly-bank');
  const assigned=plan.days.slice(0,-1).flatMap(day=>day.tasks.flatMap(task=>task.questionIds||[]));
  assert.equal(new Set(assigned).size,assigned.length);
  assert.ok(plan.days.some(day=>day.tasks.some(task=>task.type==='flashcards')));
});

test('toggles tasks and calculates progress without changing plan tasks',()=>{
  const plan=buildWeeklyStudyPlan({bank,state,options:{startDate:'2026-08-05',days:5,dailyQuestions:10,includeMockExam:false},now});
  const taskId=plan.days[0].tasks[0].id;
  const completed=toggleStudyPlanTask(plan,taskId,true,now+1000);
  assert.equal(summarizeStudyPlanProgress(completed).completed,1);
  assert.equal(completed.days[0].tasks[0].id,taskId);
  const reopened=toggleStudyPlanTask(completed,taskId,false,now+2000);
  assert.equal(summarizeStudyPlanProgress(reopened).completed,0);
});

test('normalizes persisted plan options and completion map',()=>{
  const normalized=normalizeWeeklyStudyPlan({id:'saved',datasetId:'weekly-bank',options:{startDate:'2026-08-05',days:99,dailyQuestions:0},days:[{date:'2026-08-05',tasks:[{id:'t1',count:5,questionIds:['q1','q1']}]}],completions:{t1:'2026-08-05T01:00:00Z'}});
  assert.equal(normalized.options.days,14);
  assert.equal(normalized.options.dailyQuestions,5);
  assert.deepEqual(normalized.days[0].tasks[0].questionIds,['q1']);
  assert.ok(normalized.completions.t1);
});
