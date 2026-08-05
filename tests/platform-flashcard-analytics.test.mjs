import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFlashcardAnalytics,collectFlashcardRatingEvents,normalizeFlashcardAnalyticsOptions} from '../js/platform-flashcard-analytics.js';

const now=Date.parse('2026-08-05T12:00:00Z');
const bank={
  dataset:{id:'test-bank'},
  subjects:[{id:'MET',name:{ko:'기상학',en:'Meteorology'}},{id:'NAV',name:{ko:'항법',en:'Navigation'}}],
  chapters:[{id:'MET-A',subjectId:'MET',name:{ko:'대기',en:'Atmosphere'}},{id:'NAV-A',subjectId:'NAV',name:{ko:'항법 일반',en:'Navigation Basics'}}],
  questions:[
    {id:'q1',status:'active',subjectId:'MET',chapterId:'MET-A',content:{ko:{question:'기압에 관한 문제'}}},
    {id:'q2',status:'active',subjectId:'MET',chapterId:'MET-A',content:{en:{question:'Cloud question'}}},
    {id:'q3',status:'active',subjectId:'NAV',chapterId:'NAV-A',content:{ko:{question:'항법 문제'}}}
  ]
};
const state={sessions:[
  {id:'s1',type:'flashcards',datasetId:'test-bank',endedAt:'2026-07-12T10:00:00Z',ratings:{q1:'again',q2:'hard'}},
  {id:'s2',type:'flashcards',datasetId:'test-bank',endedAt:'2026-07-25T10:00:00Z',ratings:{q1:'hard',q2:'known',q3:'again'}},
  {id:'s3',type:'flashcards',datasetId:'test-bank',endedAt:'2026-08-04T10:00:00Z',ratings:{q1:'known',q2:'known',q3:'hard'}},
  {id:'other-bank',type:'flashcards',datasetId:'other-bank',endedAt:'2026-08-04T10:30:00Z',ratings:{q1:'again'}},
  {id:'study-1',type:'study',endedAt:'2026-08-04T11:00:00Z',ratings:{q1:'again'}},
  {id:'broken',type:'flashcards',endedAt:'invalid',ratings:{q1:'again'}}
]};

test('normalizes analytics windows and difficult-card limits',()=>{
  assert.deepEqual(normalizeFlashcardAnalyticsOptions({days:2,difficultLimit:200}),{days:7,difficultLimit:50});
  assert.deepEqual(normalizeFlashcardAnalyticsOptions({days:90,difficultLimit:3}),{days:90,difficultLimit:3});
});

test('collects only valid completed flashcard rating events',()=>{
  const events=collectFlashcardRatingEvents(state);
  assert.equal(events.length,9);
  assert.equal(events[0].sessionId,'s1');
  assert.equal(events.at(-1).sessionId,'other-bank');
});

test('builds recall summary daily trend and taxonomy breakdown for the active dataset',()=>{
  const result=buildFlashcardAnalytics({state,bank,options:{days:28,difficultLimit:10},now});
  assert.equal(result.datasetId,'test-bank');
  assert.equal(result.range.startDate,'2026-07-09');
  assert.equal(result.summary.sessions,3);
  assert.equal(result.summary.ratings,8);
  assert.equal(result.summary.excludedRatings,1);
  assert.equal(result.summary.known,3);
  assert.equal(result.summary.hard,3);
  assert.equal(result.summary.again,2);
  assert.equal(result.summary.recallRate,38);
  assert.equal(result.summary.difficultCards,1);
  assert.equal(result.summary.improvedCards,2);
  assert.equal(result.timeline.length,28);
  assert.equal(result.timeline.find(row=>row.date==='2026-08-04').total,3);
  assert.equal(result.chapters[0].chapterId,'NAV-A');
  assert.equal(result.chapters[0].difficultRate,100);
});

test('ranks currently difficult cards while retaining improvement history',()=>{
  const result=buildFlashcardAnalytics({state,bank,options:{days:28},now});
  assert.deepEqual(result.difficultCards.map(row=>row.questionId),['q3']);
  assert.equal(result.difficultCards[0].latestLabel,'어려움');
  assert.equal(result.difficultCards[0].trend,'hard');
  const q1=result.cards.find(row=>row.questionId==='q1');
  assert.equal(q1.trend,'improving');
  assert.equal(q1.label,'기압에 관한 문제');
  assert.equal(q1.chapter,'대기');
});

test('returns an explicit empty analytics model without fabricating activity',()=>{
  const result=buildFlashcardAnalytics({state:{sessions:[]},bank,options:{days:14},now});
  assert.equal(result.empty,true);
  assert.equal(result.summary.ratings,0);
  assert.equal(result.timeline.length,14);
  assert.equal(result.difficultCards.length,0);
});
