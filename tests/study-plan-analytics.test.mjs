import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStudyPlanAnalytics,collectLearningAttemptEvents,collectPlanExamEvents,collectPlanFlashcardEvents} from '../js/platform-study-plan-analytics.js';

const bank={dataset:{id:'plan-bank'},subjects:[{id:'ATPL',name:{ko:'ATPL'}}],chapters:[{id:'MET',subjectId:'ATPL',name:{ko:'기상'}},{id:'NAV',subjectId:'ATPL',name:{ko:'항법'}}],questions:[
  {id:'q1',status:'active',subjectId:'ATPL',chapterId:'MET'},
  {id:'q2',status:'active',subjectId:'ATPL',chapterId:'MET'},
  {id:'q3',status:'active',subjectId:'ATPL',chapterId:'NAV'}
]};
const plan={id:'weekly-plan-bank-2026-08-05',datasetId:'plan-bank',options:{startDate:'2026-08-05',days:2,dailyQuestions:10,includeMockExam:true},days:[
  {index:0,date:'2026-08-05',focus:'기상',tasks:[
    {id:'day-1-study',type:'adaptive',title:'기상 보완',count:2,questionIds:['q1','q2'],target:'index.html?ids=q1,q2'},
    {id:'day-1-flashcards',type:'flashcards',title:'어려운 카드',count:2,target:'flashcards.html'}
  ],total:4},
  {index:1,date:'2026-08-06',focus:'항법',tasks:[{id:'day-2-exam',type:'exam',title:'주간 모의시험',count:10,target:'exam.html'}],total:10}
],completions:{'day-1-study':'2026-08-05T13:00:00Z'},summary:{}};
const learningRecords={records:{
  q1:{questionId:'q1',history:[{at:'2026-08-05T01:00:00Z',mode:'study',correct:true,selected:1}]},
  q2:{questionId:'q2',history:[{at:'2026-08-05T02:00:00Z',mode:'study',correct:false,selected:2}]},
  q3:{questionId:'q3',history:[{at:'2026-07-01T00:00:00Z',mode:'study',correct:true}]}
}};
const state={sessions:[
  {id:'flash-1',type:'flashcards',datasetId:'plan-bank',completedAt:'2026-08-05T04:00:00Z',ratings:{q1:'known',q2:'hard'}},
  {id:'exam-1',type:'exam',bankId:'legacy-bank-id',completedAt:'2026-08-06T05:00:00Z',total:10,correct:8,score:80,passed:true,questionIds:['q1','q2','q3']}
]};

test('compares a weekly plan with study flashcard and exam evidence',()=>{
  const result=buildStudyPlanAnalytics({plan,state,learningRecords,bank,now:Date.parse('2026-08-06T12:00:00Z')});
  assert.equal(result.hasPlan,true);
  assert.equal(result.summary.plannedTasks,3);
  assert.equal(result.summary.completedTasks,1);
  assert.equal(result.summary.manualCompletionRate,33);
  assert.equal(result.summary.plannedItems,14);
  assert.equal(result.summary.fulfilledItems,14);
  assert.equal(result.summary.executionRate,100);
  assert.equal(result.summary.accuracy,71);
  assert.equal(result.summary.onTrackDays,2);
  assert.equal(result.summary.flashcardRatings,2);
  assert.equal(result.summary.examSessions,1);
  assert.equal(result.days[0].executionRate,100);
  assert.equal(result.days[1].executionRate,100);
  assert.equal(result.allTasks.find(row=>row.type==='adaptive').status,'verified');
  assert.equal(result.allTasks.find(row=>row.type==='flashcards').accuracy,50);
  assert.equal(result.allTasks.find(row=>row.type==='exam').score,80);
  assert.equal(result.chapters[0].chapter,'기상');
  assert.equal(result.chapters[0].attempted,2);
  assert.equal(result.chapters[0].accuracy,50);
});

test('isolates the saved plan from a different active dataset',()=>{
  const result=buildStudyPlanAnalytics({plan,state,learningRecords,bank:{...bank,dataset:{id:'other-bank'}},now:Date.parse('2026-08-06T12:00:00Z')});
  assert.equal(result.hasPlan,true);
  assert.equal(result.datasetMismatch,true);
  assert.equal(result.status.id,'dataset-mismatch');
  assert.equal(result.days.length,0);
});

test('marks expired unexecuted tasks and recommends the remaining work',()=>{
  const result=buildStudyPlanAnalytics({plan:{...plan,completions:{}},state:{sessions:[]},learningRecords:{records:{}},bank,now:Date.parse('2026-08-10T00:00:00Z')});
  assert.equal(result.summary.executionRate,0);
  assert.equal(result.summary.overdueTasks,3);
  assert.equal(result.status.id,'incomplete');
  assert.match(result.recommendation.detail,/3개/);
  assert.ok(result.allTasks.every(row=>row.status==='missed'));
});

test('returns an actionable empty state when a plan is unavailable',()=>{
  const result=buildStudyPlanAnalytics({bank,plan:{},now:Date.parse('2026-08-05T00:00:00Z')});
  assert.equal(result.hasPlan,false);
  assert.equal(result.status.id,'empty');
  assert.equal(result.recommendation.href,'study-plan.html');
});

test('collectors ignore malformed records and preserve supported evidence',()=>{
  const attempts=collectLearningAttemptEvents({records:{q1:{history:[{at:'bad',correct:true},{at:'2026-08-05T00:00:00Z',mode:'study',correct:true}]}}});
  const flashcards=collectPlanFlashcardEvents({sessions:[{type:'flashcards',completedAt:'2026-08-05T00:00:00Z',ratings:{q1:'known',q2:'invalid'}}]});
  const exams=collectPlanExamEvents({sessions:[{type:'exam',completedAt:'2026-08-05T00:00:00Z',total:20,correct:16,score:80},{type:'study'}]});
  assert.equal(attempts.length,1);
  assert.equal(flashcards.length,1);
  assert.equal(exams.length,1);
  assert.equal(exams[0].score,80);
});
