import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPlatformDashboard,readPlatformLearningState,PLATFORM_BANKS} from '../js/platform-dashboard-model.js';

test('normalizes learning records from stored answers',()=>{
  const state=readPlatformLearningState({
    answers:{q1:{correct:true},q2:{correct:false},q3:true},
    wrongIds:['q2'],bookmarks:['q1'],flags:['q3']
  });
  assert.equal(state.answered,3);
  assert.equal(state.correct,2);
  assert.equal(state.accuracy,67);
  assert.equal(state.wrong,1);
  assert.equal(state.favorites,1);
  assert.equal(state.flags,1);
});

test('builds SU6 completion and review summary',()=>{
  const answers=Object.fromEntries(Array.from({length:52},(_,index)=>[`q${index+1}`,{correct:index%2===0}]));
  const model=buildPlatformDashboard({learning:{answers,wrongIds:['q2','q4'],bookmarks:['q1']}});
  assert.equal(model.completion,50);
  assert.equal(model.kpis.answered,52);
  assert.equal(model.review.wrong,2);
  assert.equal(model.review.favorites,1);
  assert.equal(model.banks.find(bank=>bank.id==='FAA-SU6').progress,50);
});

test('maps completed exam sessions into recent activity',()=>{
  const model=buildPlatformDashboard({learning:{sessions:[{
    id:'exam-1',type:'exam',score:82,passed:true,total:50,durationSeconds:1800,completedAt:'2026-07-28T04:00:00.000Z'
  }]}});
  assert.equal(model.recent.length,1);
  assert.equal(model.recent[0].title,'모의시험');
  assert.equal(model.recent[0].score,'82%');
  assert.equal(model.recent[0].status,'합격');
  assert.equal(model.recent[0].detail,'30분 · 50문제');
});

test('exposes reusable question bank catalog',()=>{
  assert.equal(PLATFORM_BANKS[0].id,'FAA-SU6');
  assert.equal(PLATFORM_BANKS[0].questions,104);
  assert.ok(PLATFORM_BANKS.some(bank=>bank.id==='ATPL'));
  assert.ok(PLATFORM_BANKS.some(bank=>bank.id==='EPTA'));
});
