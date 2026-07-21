import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptivePriority, masteryBand, selectAdaptiveQuestions } from '../js/adaptive-engine.js';

class FakeLearning {
  constructor(records={}){this.records=records;}
  get(id){return this.records[id]||{questionId:id,attempts:0,correct:0,wrong:0,mastery:0,lastSeen:null,lastCorrect:null};}
}

test('mastery bands use published thresholds',()=>{
  assert.equal(masteryBand(0).id,'very-weak');
  assert.equal(masteryBand(30).id,'needs-review');
  assert.equal(masteryBand(60).id,'learning');
  assert.equal(masteryBand(80).id,'mastered');
});

test('unseen and weak recent-wrong questions receive high priority',()=>{
  const now=Date.parse('2026-07-21T00:00:00Z');
  const unseen=adaptivePriority({attempts:0},now);
  const mastered=adaptivePriority({attempts:8,mastery:95,wrong:0,lastSeen:'2026-07-20T00:00:00Z',lastCorrect:true},now);
  const weak=adaptivePriority({attempts:5,mastery:25,wrong:4,lastSeen:'2026-07-20T00:00:00Z',lastCorrect:false},now);
  assert.ok(unseen>mastered);
  assert.ok(weak>mastered);
});

test('adaptive selection respects filters and count',()=>{
  const questions=[
    {id:'Q1',subjectId:'MET',chapterId:'FOG'},
    {id:'Q2',subjectId:'MET',chapterId:'FOG'},
    {id:'Q3',subjectId:'NAV',chapterId:'RADIO'}
  ];
  const learning=new FakeLearning({Q1:{questionId:'Q1',attempts:3,mastery:20,wrong:2,lastSeen:null,lastCorrect:false},Q2:{questionId:'Q2',attempts:5,mastery:90,wrong:0,lastSeen:new Date().toISOString(),lastCorrect:true}});
  const rows=selectAdaptiveQuestions({questions,learningEngine:learning,count:1,subjectId:'MET',chapterId:'FOG'});
  assert.equal(rows.length,1);
  assert.equal(rows[0].question.id,'Q1');
});
