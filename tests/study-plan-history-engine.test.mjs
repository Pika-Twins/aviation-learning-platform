import test from 'node:test';
import assert from 'node:assert/strict';
import {archiveStudyPlan,buildStudyPlanHistoryReport,compareStudyPlanEntries,normalizeStudyPlanHistory,studyPlanHistoryLimit} from '../js/study-plan-history-engine.js';

const bank={dataset:{id:'history-bank'},subjects:[{id:'OPS',name:{ko:'운항'}}],chapters:[{id:'NAV',subjectId:'OPS',name:{ko:'항법'}}],questions:[{id:'q1',status:'active',subjectId:'OPS',chapterId:'NAV'},{id:'q2',status:'active',subjectId:'OPS',chapterId:'NAV'}]};
const plan=(id,date,completions={})=>({id,type:'weekly-study-plan',schemaVersion:1,datasetId:'history-bank',createdAt:`${date}T00:00:00Z`,updatedAt:`${date}T00:00:00Z`,options:{startDate:date,days:3,dailyQuestions:10,includeMockExam:false},days:[{index:0,date,focus:'항법',tasks:[{id:`${id}-task`,type:'adaptive',title:'항법 보완',count:2,questionIds:['q1','q2'],target:'index.html'}],total:2}],completions});
const records={records:{q1:{questionId:'q1',history:[{at:'2026-08-01T02:00:00Z',mode:'study',correct:true},{at:'2026-08-08T02:00:00Z',mode:'study',correct:true}]},q2:{questionId:'q2',history:[{at:'2026-08-01T03:00:00Z',mode:'study',correct:false},{at:'2026-08-08T03:00:00Z',mode:'study',correct:true}]}}};

test('archives a compact outcome snapshot from the current weekly plan',()=>{
  const history=archiveStudyPlan([],{plan:plan('week-1','2026-08-01',{'week-1-task':'2026-08-01T04:00:00Z'}),state:{},learningRecords:records,bank,now:Date.parse('2026-08-04T00:00:00Z')});
  assert.equal(history.length,1);
  assert.equal(history[0].planId,'week-1');
  assert.equal(history[0].summary.executionRate,100);
  assert.equal(history[0].summary.accuracy,50);
  assert.equal(history[0].summary.manualCompletionRate,100);
  assert.equal(history[0].focusChapters[0].chapter,'항법');
});

test('keeps repeated snapshots distinct and caps retained history',()=>{
  let history=[];
  for(let index=0;index<studyPlanHistoryLimit+5;index+=1){
    history=archiveStudyPlan(history,{plan:plan('same-week','2026-08-01'),state:{},learningRecords:records,bank,now:Date.parse('2026-08-04T00:00:00Z')+index*1000});
  }
  assert.equal(history.length,studyPlanHistoryLimit);
  assert.equal(new Set(history.map(row=>row.id)).size,studyPlanHistoryLimit);
});

test('compares current and archived plans and reports improvement',()=>{
  const history=archiveStudyPlan([],{plan:plan('week-1','2026-08-01'),state:{},learningRecords:records,bank,now:Date.parse('2026-08-04T00:00:00Z')});
  const report=buildStudyPlanHistoryReport({history,currentPlan:plan('week-2','2026-08-08'),state:{},learningRecords:records,bank,now:Date.parse('2026-08-10T00:00:00Z')});
  assert.equal(report.entries.length,2);
  assert.equal(report.entries[0].current,true);
  assert.equal(report.comparison.available,true);
  assert.equal(report.comparison.deltas.accuracy,50);
  assert.equal(report.comparison.trend.id,'improving');
  assert.equal(report.average.accuracy,75);
  assert.equal(report.chapterTrends[0].occurrences,2);
});

test('filters archived plans from another active dataset',()=>{
  const history=normalizeStudyPlanHistory([{id:'foreign@1',planId:'foreign',datasetId:'other-bank',archivedAt:'2026-08-01T00:00:00Z',range:{startDate:'2026-08-01'},options:{days:7,dailyQuestions:20},summary:{executionRate:100,accuracy:100}}]);
  const report=buildStudyPlanHistoryReport({history,currentPlan:{},state:{},learningRecords:{},bank,now:Date.parse('2026-08-10T00:00:00Z')});
  assert.equal(report.empty,true);
  assert.equal(report.summary.archived,0);
});

test('classifies stable and declining comparisons',()=>{
  const row=(executionRate,accuracy,remainingItems=0)=>({summary:{executionRate,accuracy,manualCompletionRate:50,activeDays:3,remainingItems,plannedItems:100}});
  assert.equal(compareStudyPlanEntries(row(80,80),row(80,80)).trend.id,'stable');
  assert.equal(compareStudyPlanEntries(row(50,50,30),row(90,90,0)).trend.id,'declining');
});
