import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAdaptivePlanRecommendation,buildAdaptiveWeeklyStudyPlan,summarizeAdaptivePlan} from '../js/study-plan-adaptive-engine.js';
import {buildWeeklyStudyPlan,normalizeWeeklyStudyPlan} from '../js/study-plan-engine.js';

const bank={dataset:{id:'adaptive-bank'},subjects:[{id:'S1',name:{ko:'항공이론'}}],chapters:[{id:'MET',subjectId:'S1',name:{ko:'기상'}},{id:'NAV',subjectId:'S1',name:{ko:'항법'}}],questions:[
  {id:'q1',status:'active',subjectId:'S1',chapterId:'MET'},
  {id:'q2',status:'active',subjectId:'S1',chapterId:'MET'},
  {id:'q3',status:'active',subjectId:'S1',chapterId:'NAV'},
  {id:'q4',status:'active',subjectId:'S1',chapterId:'NAV'}
]};

function plan({startDate='2026-08-01',days=5,dailyQuestions=20,datasetId='adaptive-bank'}={}){
  return normalizeWeeklyStudyPlan({id:`weekly-${datasetId}-${startDate}`,datasetId,options:{startDate,days,dailyQuestions,includeMockExam:true},days:[
    {index:0,date:startDate,focus:'기상',tasks:[{id:'day-1-adaptive',type:'adaptive',title:'기상 보완',count:2,questionIds:['q1','q2'],target:'index.html?mode=adaptive'}],total:2},
    {index:1,date:'2026-08-02',focus:'항법',tasks:[{id:'day-2-practice',type:'practice',title:'항법 연습',count:2,questionIds:['q3','q4'],target:'index.html?mode=all'}],total:2}
  ],completions:{}});
}

const lowEvidence={records:{q1:{questionId:'q1',history:[{at:'2026-08-01T09:00:00Z',mode:'study',correct:false,selected:0}]}}};
const strongEvidence={records:{
  q1:{questionId:'q1',history:[{at:'2026-08-01T09:00:00Z',mode:'study',correct:true,selected:0}]},
  q2:{questionId:'q2',history:[{at:'2026-08-01T09:05:00Z',mode:'study',correct:true,selected:1}]},
  q3:{questionId:'q3',history:[{at:'2026-08-02T09:00:00Z',mode:'study',correct:true,selected:2}]},
  q4:{questionId:'q4',history:[{at:'2026-08-02T09:05:00Z',mode:'study',correct:true,selected:3}]}
}};

test('reduces daily load, extends duration, and prioritizes gaps after low execution',()=>{
  const result=buildAdaptivePlanRecommendation({plan:plan(),bank,learningRecords:lowEvidence,now:Date.parse('2026-08-10T00:00:00Z')});
  assert.equal(result.available,true);
  assert.equal(result.strategy.id,'recovery');
  assert.equal(result.options.dailyQuestions,15);
  assert.equal(result.options.days,8);
  assert.equal(result.options.includeMockExam,false);
  assert.equal(result.options.startDate,'2026-08-10');
  assert.deepEqual(result.options.preferredChapterIds,['NAV','MET']);
  assert.ok(result.changes.some(row=>row.field==='dailyQuestions'));
});

test('raises the daily target by one step only after strong execution and accuracy',()=>{
  const result=buildAdaptivePlanRecommendation({plan:plan({days:3}),bank,learningRecords:strongEvidence,now:Date.parse('2026-08-10T00:00:00Z')});
  assert.equal(result.strategy.id,'growth');
  assert.equal(result.options.dailyQuestions,25);
  assert.equal(result.options.days,3);
  assert.equal(result.options.includeMockExam,true);
  assert.equal(result.analytics.summary.executionRate,100);
  assert.equal(result.analytics.summary.accuracy,100);
});

test('keeps settings unchanged before a plan has execution evidence',()=>{
  const future=plan({startDate:'2026-08-20',days:7,dailyQuestions:30});
  future.days[0].date='2026-08-20';future.days[1].date='2026-08-21';
  const result=buildAdaptivePlanRecommendation({plan:future,bank,now:Date.parse('2026-08-10T00:00:00Z')});
  assert.equal(result.strategy.id,'evidence-wait');
  assert.equal(result.options.dailyQuestions,30);
  assert.equal(result.options.days,7);
});

test('creates a persisted adaptive plan with source evidence metadata',()=>{
  const next=buildAdaptiveWeeklyStudyPlan({plan:plan(),bank,state:{wrong:['q1']},learningRecords:lowEvidence,now:Date.parse('2026-08-10T00:00:00Z')});
  const summary=summarizeAdaptivePlan(next);
  assert.equal(summary.adaptive,true);
  assert.equal(summary.strategy.id,'recovery');
  assert.equal(summary.sourcePlanId,'weekly-adaptive-bank-2026-08-01');
  assert.deepEqual(summary.preferredChapterIds,['NAV','MET']);
  assert.equal(next.adaptation.previousSummary.executionRate,25);
});

test('preferred chapters are placed before the remaining question pool',()=>{
  const result=buildWeeklyStudyPlan({bank,state:{},options:{startDate:'2026-08-10',days:3,dailyQuestions:10,includeMockExam:false,preferredChapterIds:['NAV']},now:Date.parse('2026-08-10T00:00:00Z')});
  const assigned=result.days[0].tasks.flatMap(row=>row.questionIds||[]);
  assert.deepEqual(assigned.slice(0,2),['q3','q4']);
  assert.equal(result.summary.focus[0].chapterId,'NAV');
});

test('rejects an adaptive recommendation for a different active dataset',()=>{
  const result=buildAdaptivePlanRecommendation({plan:plan({datasetId:'old-bank'}),bank,learningRecords:lowEvidence,now:Date.parse('2026-08-10T00:00:00Z')});
  assert.equal(result.available,false);
  assert.equal(result.datasetMismatch,true);
});
