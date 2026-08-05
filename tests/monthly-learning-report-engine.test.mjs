import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMonthlyLearningReport,normalizeMonthlyLearningReportOptions} from '../js/monthly-learning-report-engine.js';

const now=Date.parse('2026-08-05T12:00:00Z');
const bank={dataset:{id:'monthly-bank'},subjects:[{id:'ATPL',name:{ko:'ATPL'}}],chapters:[{id:'MET',subjectId:'ATPL',name:{ko:'기상'}},{id:'NAV',subjectId:'ATPL',name:{ko:'항법'}}],questions:[{id:'q1',status:'active',subjectId:'ATPL',chapterId:'MET'},{id:'q2',status:'active',subjectId:'ATPL',chapterId:'NAV'}]};
const learningRecords={records:{q1:{questionId:'q1',history:[{at:'2026-06-10T01:00:00Z',correct:false,mode:'study'},{at:'2026-07-05T01:00:00Z',correct:true,mode:'study'},{at:'2026-08-02T01:00:00Z',correct:true,mode:'study'}]},q2:{questionId:'q2',history:[{at:'2026-07-06T01:00:00Z',correct:false,mode:'study'},{at:'2026-08-03T01:00:00Z',correct:false,mode:'study'}]},outside:{questionId:'outside',history:[{at:'2026-07-04T01:00:00Z',correct:true,mode:'study'}]}}};
const state={answers:{q1:{correct:true,answeredAt:'2026-08-02T01:00:00Z',bankId:'monthly-bank'},q2:{correct:false,answeredAt:'2026-08-03T01:00:00Z',bankId:'monthly-bank'}},wrong:['q2'],favorites:[],flags:[],resume:{},sessions:[{id:'cards-1',type:'flashcards',datasetId:'monthly-bank',questionIds:['q1','q2'],ratings:{q1:'known',q2:'hard'},endedAt:'2026-07-07T01:00:00Z'},{id:'exam-1',type:'exam',datasetId:'monthly-bank',questionIds:['q1','q2'],completedAt:'2026-07-08T01:00:00Z',total:2,correct:1,score:50,passed:false},{id:'exam-outside',type:'exam',datasetId:'other-bank',questionIds:['outside'],completedAt:'2026-07-09T01:00:00Z',total:1,correct:1,score:100,passed:true}]};
const examHistory=[{id:'exam-1',submittedAt:'2026-07-08T01:00:00Z',questionIds:['q1','q2'],result:{total:2,correctCount:1,percentage:50,passed:false}}];
const planHistory=[{id:'history-june',planId:'plan-june',datasetId:'monthly-bank',archivedAt:'2026-06-08T00:00:00Z',range:{startDate:'2026-06-01',endDate:'2026-06-07'},options:{startDate:'2026-06-01',days:7,dailyQuestions:20,includeMockExam:true},summary:{plannedTasks:4,completedTasks:2,manualCompletionRate:50,verifiedTasks:2,plannedItems:20,fulfilledItems:12,executionRate:60,correctItems:6,gradedItems:10,accuracy:60,activeDays:3,onTrackDays:2,overdueTasks:2,remainingItems:8},focusChapters:[{chapterId:'MET',chapter:'기상',subjectId:'ATPL',subject:'ATPL',planned:10,attempted:8,remaining:2,executionRate:80,accuracy:63}]},{id:'history-july',planId:'plan-july',datasetId:'monthly-bank',archivedAt:'2026-07-08T00:00:00Z',range:{startDate:'2026-07-01',endDate:'2026-07-07'},options:{startDate:'2026-07-01',days:7,dailyQuestions:20,includeMockExam:true},summary:{plannedTasks:4,completedTasks:3,manualCompletionRate:75,verifiedTasks:3,plannedItems:20,fulfilledItems:16,executionRate:80,correctItems:7,gradedItems:10,accuracy:70,activeDays:4,onTrackDays:3,overdueTasks:1,remainingItems:4},focusChapters:[{chapterId:'MET',chapter:'기상',subjectId:'ATPL',subject:'ATPL',planned:8,attempted:7,remaining:1,executionRate:88,accuracy:71},{chapterId:'NAV',chapter:'항법',subjectId:'ATPL',subject:'ATPL',planned:8,attempted:5,remaining:3,executionRate:63,accuracy:40}]}];

test('combines monthly study evidence without double counting or cross-bank leakage',()=>{
  const report=buildMonthlyLearningReport({state,learningRecords,examHistory,planHistory,bank,options:{months:3},now});
  assert.equal(report.monthly.length,3);
  assert.equal(report.summary.questions,5);
  assert.equal(report.summary.correct,2);
  assert.equal(report.summary.accuracy,40);
  assert.equal(report.summary.flashcards,2);
  assert.equal(report.summary.recallRate,50);
  assert.equal(report.summary.exams,1);
  assert.equal(report.summary.examAverage,50);
  assert.equal(report.summary.plans,2);
  assert.equal(report.summary.planExecution,70);
  assert.equal(report.evidence.attempts,5);
  assert.equal(report.evidence.exams,1);
  assert.equal(report.monthly.find(row=>row.key==='2026-07').questions,2);
  assert.equal(report.monthly.find(row=>row.key==='2026-08').questions,2);
});

test('uses elapsed-day pace for the current month and identifies persistent weak chapters',()=>{
  const report=buildMonthlyLearningReport({state,learningRecords,examHistory,planHistory,bank,options:{months:3},now});
  assert.equal(report.comparison.available,true);
  assert.equal(report.comparison.latestKey,'2026-08');
  assert.equal(report.comparison.previousKey,'2026-07');
  assert.equal(report.comparison.latestPace.elapsedDays,5);
  assert.equal(report.comparison.deltas.questionPace,100);
  assert.equal(report.comparison.trend.id,'improving');
  assert.equal(report.chapterTrends[0].chapterId,'NAV');
  assert.equal(report.chapterTrends[0].latestAccuracy,0);
  assert.ok(report.chapterTrends.some(row=>row.chapterId==='MET'&&row.planOccurrences===2));
});

test('clamps report windows and returns an empty report for unrelated evidence',()=>{
  assert.deepEqual(normalizeMonthlyLearningReportOptions({months:99,chapterLimit:1}),{months:12,chapterLimit:3});
  const report=buildMonthlyLearningReport({state:{answers:{outside:{correct:true,answeredAt:'2026-08-01T00:00:00Z'}},sessions:[]},bank,options:{months:3},now});
  assert.equal(report.empty,true);
  assert.equal(report.summary.questions,0);
  assert.equal(report.comparison.available,false);
});
