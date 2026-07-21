import assert from 'node:assert/strict';
import test from 'node:test';
import {
  answerMockExamQuestion,
  createMockExamSession,
  restoreMockExamState,
  submitMockExamSession
} from '../js/mock-exam.js';

const bank = {
  questions: [
    { id: 'Q1', status: 'active', answer: { correctChoice: 1 } },
    { id: 'Q2', status: 'active', answer: { correctChoice: 0 } },
    { id: 'Q3', status: 'draft', answer: { correctChoice: 2 } }
  ]
};

test('creates an active mock exam from active questions only', () => {
  const session = createMockExamSession(bank, { questionCount: 5, passMark: 50 });

  assert.equal(session.status, 'active');
  assert.deepEqual(session.questionIds, ['Q1', 'Q2']);
  assert.deepEqual(session.answers, {});
  assert.deepEqual(session.completedHistory, []);
});

test('keeps active session separate from completed history on submit', () => {
  let session = createMockExamSession(bank, { questionCount: 2, passMark: 75 });
  session = answerMockExamQuestion(session, 'Q1', 1);
  session = answerMockExamQuestion(session, 'Q2', 1);

  const state = submitMockExamSession(session, bank);

  assert.equal(state.activeSession, null);
  assert.equal(state.completedHistory.length, 1);
  assert.equal(state.completedHistory[0].correct, 1);
  assert.equal(state.completedHistory[0].scorePercent, 50);
  assert.equal(state.completedHistory[0].passed, false);
});

test('restores active session and completed history as independent collections', () => {
  const restored = restoreMockExamState({ completedHistory: [{ id: 'old' }] });

  assert.equal(restored.activeSession, null);
  assert.deepEqual(restored.completedHistory, [{ id: 'old' }]);
});
