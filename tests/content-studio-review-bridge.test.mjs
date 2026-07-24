import test from 'node:test';
import assert from 'node:assert/strict';
import {cancelStudioReview,detectStudioReviewConflict,enqueueStudioReview,fingerprintStudioQuestion,upsertStudioQuestionBank} from '../js/content-studio-review-bridge.js';

const question={id:'FAA-ATP-SU6-016',subjectId:'FAA',chapterId:'AIRSPACE',learningObjective:'Class C',tags:['class-c'],content:{en:{question:'Q?',choices:['A','B','C','D'],explanation:'E'},ko:{question:'문제?',choices:['가','나','다','라'],explanation:'해설'}},answer:{correctChoice:0}};

test('upserts content studio question without mutating source bank',()=>{
  const bank={questions:[{id:'OLD'}]};
  const next=upsertStudioQuestionBank(bank,question,{file:'batch.json',requestedAt:'2026-07-24T00:00:00.000Z'});
  assert.equal(bank.questions.length,1);
  assert.equal(next.questions.length,2);
  assert.equal(next.questions[1].meta.goldenFile,'batch.json');
  assert.equal(next.questions[1].status,'draft');
});

test('enqueues review into editor bank and review store',()=>{
  const result=enqueueStudioReview({bank:{questions:[]},reviewStore:{},requests:[],question,file:'batch.json',note:'ready',at:'2026-07-24T00:00:00.000Z'});
  assert.equal(result.bank.questions[0].id,question.id);
  assert.equal(result.reviewStore[question.id].state,'in-review');
  assert.equal(result.requests[0].status,'requested');
  assert.equal(result.request.baseFingerprint,fingerprintStudioQuestion(question));
});

test('detects source conflicts after review request',()=>{
  const request={baseFingerprint:fingerprintStudioQuestion(question)};
  assert.equal(detectStudioReviewConflict(request,question).conflict,false);
  assert.equal(detectStudioReviewConflict(request,{...question,learningObjective:'Changed'}).conflict,true);
});

test('cancels an active review request',()=>{
  const queued=enqueueStudioReview({bank:{questions:[]},reviewStore:{},requests:[],question,at:'2026-07-24T00:00:00.000Z'});
  const cancelled=cancelStudioReview({reviewStore:queued.reviewStore,requests:queued.requests,questionId:question.id,at:'2026-07-24T01:00:00.000Z'});
  assert.equal(cancelled.reviewStore[question.id].state,'draft');
  assert.equal(cancelled.requests[0].status,'cancelled');
});
