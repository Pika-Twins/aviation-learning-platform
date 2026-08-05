import test from 'node:test';
import assert from 'node:assert/strict';
import {buildResumeCards,selectPrimaryResume} from '../js/platform-resume-engine.js';

test('builds study resume from legacy-compatible FAA payload',()=>{
  const [card]=buildResumeCards({resume:{bankId:'faa-atp-su6',questionIds:['q1','q2','q3'],currentIndex:1,updatedAt:'2026-07-28T01:00:00Z'}});
  assert.equal(card.type,'study');
  assert.equal(card.title,'FAA ATP · Study Unit 6');
  assert.equal(card.subtitle,'Question 2 / 3');
  assert.equal(card.href,'index.html?resume=1');
  assert.equal(card.progress,67);
});

test('labels non-FAA study progress as the personal Local Edition bank',()=>{
  const [card]=buildResumeCards({resume:{bankId:'alp-atpl-sample',questionIds:['local-1'],currentIndex:0,updatedAt:'2026-08-05T01:00:00Z'}});
  assert.equal(card.title,'내 문제은행 · 학습');
  assert.equal(card.subtitle,'Question 1 / 1');
});

test('builds active exam resume with remaining time',()=>{
  const now=Date.parse('2026-07-28T02:10:00Z');
  const cards=buildResumeCards({resume:{exam:{sessionId:'exam-1',questionIds:['q1','q2','q3','q4'],currentIndex:2,startedAt:'2026-07-28T02:00:00Z',durationSeconds:1800,updatedAt:'2026-07-28T02:09:00Z'}}},now);
  const exam=cards.find(card=>card.type==='exam');
  assert.equal(exam.subtitle,'Question 3 / 4');
  assert.equal(exam.remainingSeconds,1200);
  assert.equal(exam.remainingLabel,'20분 남음');
  assert.equal(exam.href,'exam.html?resume=1');
});

test('selects the most recently updated resume card',()=>{
  const primary=selectPrimaryResume([{type:'study',updatedAt:'2026-07-28T01:00:00Z'},{type:'exam',updatedAt:'2026-07-28T02:00:00Z'}]);
  assert.equal(primary.type,'exam');
});
