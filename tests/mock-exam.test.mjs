import assert from 'node:assert/strict';
import {
  ACTIVE_EXAM_STORAGE_KEY,
  EXAM_HISTORY_STORAGE_KEY,
  MAX_EXAM_HISTORY,
  MOCK_EXAM_PASS_PERCENT,
  attachMockExamBeforeUnload,
  calculateMockExamResult,
  clearActiveExam,
  createMockExamSession,
  loadActiveExam,
  loadExamHistory,
  saveActiveExam,
  saveExamHistory,
  submitMockExam
} from '../js/mock-exam.js';

class MemoryStorage {
  constructor() { this.data = new Map(); }
  getItem(key) { return this.data.has(key) ? this.data.get(key) : null; }
  setItem(key, value) { this.data.set(key, String(value)); }
  removeItem(key) { this.data.delete(key); }
}

const questions = new Map([
  ['q1', { answer: 0 }],
  ['q2', { answer: 1 }],
  ['q3', { answer: 2 }]
]);

{
  const storage = new MemoryStorage();
  const session = createMockExamSession({ questionIds: ['q1', 'q2'], startedAt: '2026-07-21T00:00:00.000Z', now: 1 });
  session.answers.q1 = { selected: 0, answeredAt: '2026-07-21T00:01:00.000Z' };
  saveActiveExam(storage, session);
  assert.deepEqual(loadActiveExam(storage).answers, session.answers);
  assert.equal(storage.getItem(EXAM_HISTORY_STORAGE_KEY), null);
}

{
  const storage = new MemoryStorage();
  const session = createMockExamSession({ questionIds: ['q1', 'q2'], settings: { durationMinutes: 30 }, startedAt: '2026-07-21T00:00:00.000Z', now: 2 });
  session.elapsedSeconds = 120;
  session.flags = ['q2'];
  session.answers = { q1: { selected: 0 }, q2: { selected: 0 } };
  const result = submitMockExam(storage, session, questions, '2026-07-21T00:02:00.000Z');
  assert.equal(loadActiveExam(storage), null);
  assert.deepEqual(loadExamHistory(storage), [result]);
  assert.equal(result.startedAt, session.startedAt);
  assert.equal(result.submittedAt, '2026-07-21T00:02:00.000Z');
  assert.equal(result.elapsedSeconds, 120);
  assert.equal(result.settings.durationMinutes, 30);
  assert.equal(result.score.correct, 1);
  assert.equal(result.percentage, 50);
  assert.deepEqual(result.flags, ['q2']);
  assert.deepEqual(result.wrongQuestionIds, ['q2']);
}

{
  const storage = new MemoryStorage();
  const session = createMockExamSession({ questionIds: ['q1'], now: 3 });
  session.status = 'submitted';
  saveActiveExam(storage, session);
  assert.equal(storage.getItem(ACTIVE_EXAM_STORAGE_KEY), null);
  storage.setItem(ACTIVE_EXAM_STORAGE_KEY, JSON.stringify(session));
  assert.equal(loadActiveExam(storage), null);
}

{
  const result = calculateMockExamResult(createMockExamSession({ questionIds: ['q1', 'q2', 'q3'], settings: { passPercent: MOCK_EXAM_PASS_PERCENT }, now: 4 }), questions);
  assert.equal(result.settings.passPercent, MOCK_EXAM_PASS_PERCENT);
  assert.equal(result.passed, false);
  const custom = createMockExamSession({ questionIds: ['q1'], settings: { passPercent: 80 }, now: 5 });
  custom.answers.q1 = { selected: 0 };
  assert.equal(calculateMockExamResult(custom, questions).passed, true);
}

{
  const storage = new MemoryStorage();
  const session = createMockExamSession({ questionIds: ['q1'], now: 6 });
  session.elapsedSeconds = session.settings.durationMinutes * 60;
  const result = submitMockExam(storage, session, questions, '2026-07-21T02:00:00.000Z');
  assert.equal(result.submittedAt, '2026-07-21T02:00:00.000Z');
  assert.equal(result.elapsedSeconds, 7200);
}

{
  const session = createMockExamSession({ questionIds: ['q1', 'q2', 'q3'], now: 7 });
  session.answers.q1 = { selected: 0 };
  session.answers.q2 = { selected: 0 };
  session.flags = ['q3'];
  const result = calculateMockExamResult(session, questions);
  assert.equal(result.score.correct, 1);
  assert.deepEqual(result.wrongQuestionIds, ['q2', 'q3']);
  assert.deepEqual(result.flags, ['q3']);
}

{
  const storage = new MemoryStorage();
  for (let index = 0; index < MAX_EXAM_HISTORY + 5; index += 1) saveExamHistory(storage, { id: `r${index}` });
  assert.equal(loadExamHistory(storage).length, MAX_EXAM_HISTORY);
  assert.equal(loadExamHistory(storage)[0].id, `r${MAX_EXAM_HISTORY + 4}`);
}

{
  const storage = new MemoryStorage();
  let handler;
  const win = { localStorage: storage, addEventListener: (type, callback) => { if (type === 'beforeunload') handler = callback; } };
  const session = createMockExamSession({ questionIds: ['q1'], now: 8 });
  attachMockExamBeforeUnload(win, () => session);
  handler();
  assert.ok(loadActiveExam(storage));
  clearActiveExam(storage);
  session.status = 'submitted';
  handler();
  assert.equal(loadActiveExam(storage), null);
}
