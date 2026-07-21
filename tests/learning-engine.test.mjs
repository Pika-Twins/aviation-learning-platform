import test from 'node:test';
import assert from 'node:assert/strict';
import { LearningEngine } from '../js/learning-engine.js';

class MemoryStorage {
  constructor() { this.map = new Map(); }
  getItem(key) { return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key, value) { this.map.set(key, String(value)); }
  removeItem(key) { this.map.delete(key); }
}

test('records study and exam attempts in one learning record', () => {
  const engine = new LearningEngine(new MemoryStorage());
  engine.recordAttempt({ questionId: 'Q1', correct: false, mode: 'study', at: '2026-07-21T00:00:00.000Z', selected: 1 });
  engine.recordAttempt({ questionId: 'Q1', correct: true, mode: 'exam', at: '2026-07-22T00:00:00.000Z', selected: 2, correctChoice: 2 });
  const record = engine.get('Q1');
  assert.equal(record.attempts, 2);
  assert.equal(record.correct, 1);
  assert.equal(record.wrong, 1);
  assert.equal(record.studyAttempts, 1);
  assert.equal(record.examAttempts, 1);
  assert.equal(record.lastMode, 'exam');
  assert.equal(record.history.length, 2);
});

test('mastery grows with repeated correct attempts and resets correct streak on error', () => {
  const engine = new LearningEngine(new MemoryStorage());
  const first = engine.recordAttempt({ questionId: 'Q1', correct: true });
  const second = engine.recordAttempt({ questionId: 'Q1', correct: true });
  const third = engine.recordAttempt({ questionId: 'Q1', correct: true });
  assert.ok(second.mastery >= first.mastery);
  assert.ok(third.mastery >= second.mastery);
  const wrong = engine.recordAttempt({ questionId: 'Q1', correct: false });
  assert.equal(wrong.streakCorrect, 0);
  assert.ok(wrong.mastery < third.mastery);
});

test('legacy migration avoids duplicate imported attempts', () => {
  const storage = new MemoryStorage();
  const engine = new LearningEngine(storage);
  const studyState = { answers: { Q1: { checked: true, correct: true, answeredAt: '2026-07-21T00:00:00.000Z', selected: 0 } } };
  const examHistory = [{ submittedAt: '2026-07-22T00:00:00.000Z', result: { rows: [{ questionId: 'Q2', correct: false, selected: 1, correctChoice: 0 }] } }];
  engine.migrate({ studyState, examHistory });
  engine.migrate({ studyState, examHistory });
  assert.equal(engine.get('Q1').attempts, 1);
  assert.equal(engine.get('Q2').attempts, 1);
});

test('recommendations prioritize lowest mastery', () => {
  const engine = new LearningEngine(new MemoryStorage());
  engine.recordAttempt({ questionId: 'Q1', correct: true });
  engine.recordAttempt({ questionId: 'Q1', correct: true });
  engine.recordAttempt({ questionId: 'Q2', correct: false });
  const map = new Map([['Q1', {}], ['Q2', {}]]);
  assert.equal(engine.recommendations(map, 1)[0].questionId, 'Q2');
});
