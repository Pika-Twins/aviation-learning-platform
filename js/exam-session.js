import { readPlatformLearningState, writePlatformLearningState } from './platform-learning-store.js';
import { applyExamRecordToPlatformState, createActiveExamResume } from './exam-platform-sync.js';

const ACTIVE_KEY = 'alp-active-exam-v1';
const HISTORY_KEY = 'alp-exam-history-v1';
const HISTORY_LIMIT = 50;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function readJson(storage, key, fallback) {
  try {
    const value = JSON.parse(storage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

function syncActiveExam(session,storage){
  const platform=readPlatformLearningState(storage);
  writePlatformLearningState({...platform,resume:{...platform.resume,exam:createActiveExamResume(session)}},storage);
}

export class ExamSession {
  constructor({ questions, settings, durationSeconds, now = Date.now() }) {
    if (!Array.isArray(questions) || questions.length === 0) throw new Error('At least one question is required.');
    this.id = `exam-${now}`;
    this.status = 'active';
    this.questions = clone(questions);
    this.settings = {
      subjectId: settings?.subjectId ?? 'all',
      chapterId: settings?.chapterId ?? 'all',
      questionCount: questions.length,
      passPercent: Number.isFinite(settings?.passPercent) ? settings.passPercent : 70
    };
    this.durationSeconds = Math.max(1, Number(durationSeconds) || 1);
    this.startedAt = new Date(now).toISOString();
    this.submittedAt = null;
    this.currentIndex = 0;
    this.answers = {};
    this.flagged = [];
    this.lastSavedAt = null;
  }

  static restore(storage = localStorage) {
    const saved = readJson(storage, ACTIVE_KEY, null);
    if (!saved || saved.status !== 'active' || !Array.isArray(saved.questions) || saved.questions.length === 0) return null;
    return Object.assign(Object.create(ExamSession.prototype), saved);
  }

  static history(storage = localStorage) {
    const history = readJson(storage, HISTORY_KEY, []);
    return Array.isArray(history) ? history : [];
  }

  save(storage = localStorage) {
    if (this.status !== 'active') return null;
    this.lastSavedAt = new Date().toISOString();
    storage.setItem(ACTIVE_KEY, JSON.stringify(this));
    syncActiveExam(this,storage);
    return this.lastSavedAt;
  }

  clearActive(storage = localStorage) {
    storage.removeItem(ACTIVE_KEY);
  }

  currentQuestion() {
    return this.questions[this.currentIndex] ?? null;
  }

  elapsedSeconds(now = Date.now()) {
    return Math.max(0, Math.floor((now - Date.parse(this.startedAt)) / 1000));
  }

  remainingSeconds(now = Date.now()) {
    return Math.max(0, this.durationSeconds - this.elapsedSeconds(now));
  }

  answer(questionId, choiceIndex) {
    if (this.status !== 'active') return;
    this.answers[questionId] = {
      selected: choiceIndex,
      answeredAt: new Date().toISOString()
    };
  }

  clearAnswer(questionId) {
    if (this.status === 'active') delete this.answers[questionId];
  }

  toggleFlag(questionId) {
    if (this.status !== 'active') return;
    this.flagged = this.flagged.includes(questionId)
      ? this.flagged.filter(id => id !== questionId)
      : [...this.flagged, questionId];
  }

  results(now = Date.now()) {
    const rows = this.questions.map((question, index) => {
      const selected = Number.isInteger(this.answers[question.id]?.selected)
        ? this.answers[question.id].selected
        : null;
      return {
        index,
        questionId: question.id,
        selected,
        correctChoice: question.answer.correctChoice,
        correct: selected === question.answer.correctChoice,
        flagged: this.flagged.includes(question.id)
      };
    });
    const correctCount = rows.filter(row => row.correct).length;
    const percentage = rows.length ? Math.round((correctCount / rows.length) * 100) : 0;
    return {
      total: rows.length,
      correctCount,
      wrongCount: rows.length - correctCount,
      unansweredCount: rows.filter(row => row.selected === null).length,
      percentage,
      passed: percentage >= this.settings.passPercent,
      elapsedSeconds: Math.min(this.durationSeconds, this.elapsedSeconds(now)),
      rows
    };
  }

  submit({ storage = localStorage, now = Date.now(), reason = 'manual' } = {}) {
    if (this.status !== 'active') return null;
    const result = this.results(now);
    this.status = 'submitted';
    this.submittedAt = new Date(now).toISOString();
    const record = {
      id: this.id,
      startedAt: this.startedAt,
      submittedAt: this.submittedAt,
      reason,
      settings: clone(this.settings),
      durationSeconds: this.durationSeconds,
      answers: clone(this.answers),
      flagged: [...this.flagged],
      questionIds: this.questions.map(q => q.id),
      wrongQuestionIds: result.rows.filter(row => !row.correct).map(row => row.questionId),
      result
    };
    const history = ExamSession.history(storage);
    storage.setItem(HISTORY_KEY, JSON.stringify([record, ...history].slice(0, HISTORY_LIMIT)));
    const platform=applyExamRecordToPlatformState(readPlatformLearningState(storage),record);
    writePlatformLearningState(platform,storage);
    this.clearActive(storage);
    return record;
  }
}

export const examStorageKeys = Object.freeze({ active: ACTIVE_KEY, history: HISTORY_KEY });
