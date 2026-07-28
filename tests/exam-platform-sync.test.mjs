import test from 'node:test';
import assert from 'node:assert/strict';
import { applyExamRecordToPlatformState, createActiveExamResume } from '../js/exam-platform-sync.js';

test('applies submitted exam rows to answers, wrong list, flags, and sessions',()=>{
  const state={answers:{old:{correct:false}},wrong:['old'],favorites:['fav'],flags:[],sessions:[],resume:{exam:{sessionId:'active'}}};
  const record={
    id:'exam-1',startedAt:'2026-07-28T00:00:00.000Z',submittedAt:'2026-07-28T00:10:00.000Z',
    settings:{chapterId:'LAW-AIRSPACE'},flagged:['q2'],questionIds:['q1','q2'],
    answers:{q1:{selected:1,answeredAt:'2026-07-28T00:01:00.000Z'},q2:{selected:0,answeredAt:'2026-07-28T00:02:00.000Z'}},
    result:{total:2,correctCount:1,wrongCount:1,unansweredCount:0,percentage:50,passed:false,elapsedSeconds:600,rows:[
      {questionId:'q1',selected:1,correct:true},{questionId:'q2',selected:0,correct:false}
    ]}
  };
  const next=applyExamRecordToPlatformState(state,record);
  assert.equal(next.answers.q1.correct,true);
  assert.equal(next.answers.q2.correct,false);
  assert.deepEqual(next.wrong.sort(),['old','q2']);
  assert.deepEqual(next.flags,['q2']);
  assert.equal(next.sessions.at(-1).type,'exam');
  assert.equal(next.sessions.at(-1).score,50);
  assert.equal(next.resume.exam,null);
});

test('creates compact resume metadata from active session',()=>{
  const resume=createActiveExamResume({id:'exam-2',status:'active',currentIndex:3,questions:[{id:'a'},{id:'b'}],startedAt:'2026-07-28T00:00:00.000Z',durationSeconds:5400,lastSavedAt:'2026-07-28T00:05:00.000Z'});
  assert.equal(resume.sessionId,'exam-2');
  assert.equal(resume.currentIndex,3);
  assert.deepEqual(resume.questionIds,['a','b']);
});
