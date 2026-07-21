const LEARNING_KEY = 'alp-learning-records-v1';
const SCHEMA_VERSION = 1;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function readJson(storage, key, fallback) {
  try {
    return JSON.parse(storage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function emptyStore() {
  return { version: SCHEMA_VERSION, updatedAt: null, records: {} };
}

function defaultRecord(questionId) {
  return {
    questionId,
    attempts: 0,
    correct: 0,
    wrong: 0,
    studyAttempts: 0,
    examAttempts: 0,
    streakCorrect: 0,
    lastSeen: null,
    lastMode: null,
    lastCorrect: null,
    mastery: 0,
    history: []
  };
}

function calculateMastery(record) {
  if (!record.attempts) return 0;
  const accuracy = record.correct / record.attempts;
  const confidence = Math.min(1, record.attempts / 5);
  const recencyBonus = record.streakCorrect >= 3 ? 0.08 : record.streakCorrect === 2 ? 0.04 : 0;
  return Math.max(0, Math.min(100, Math.round((accuracy * 0.82 + confidence * 0.1 + recencyBonus) * 100)));
}

export class LearningEngine {
  constructor(storage = localStorage) {
    this.storage = storage;
    this.store = this.load();
  }

  load() {
    const value = readJson(this.storage, LEARNING_KEY, emptyStore());
    if (!value || typeof value !== 'object' || !value.records) return emptyStore();
    return { ...emptyStore(), ...value, records: { ...value.records } };
  }

  save() {
    this.store.updatedAt = new Date().toISOString();
    this.storage.setItem(LEARNING_KEY, JSON.stringify(this.store));
    return this.store.updatedAt;
  }

  get(questionId) {
    return clone(this.store.records[questionId] || defaultRecord(questionId));
  }

  all() {
    return Object.values(this.store.records).map(clone);
  }

  recordAttempt({ questionId, correct, mode = 'study', at = new Date().toISOString(), selected = null, correctChoice = null }) {
    if (!questionId) throw new Error('questionId is required.');
    const record = { ...defaultRecord(questionId), ...(this.store.records[questionId] || {}) };
    record.attempts += 1;
    record.correct += correct ? 1 : 0;
    record.wrong += correct ? 0 : 1;
    record.studyAttempts += mode === 'study' ? 1 : 0;
    record.examAttempts += mode === 'exam' ? 1 : 0;
    record.streakCorrect = correct ? record.streakCorrect + 1 : 0;
    record.lastSeen = at;
    record.lastMode = mode;
    record.lastCorrect = Boolean(correct);
    record.history = [
      { at, mode, correct: Boolean(correct), selected, correctChoice },
      ...(Array.isArray(record.history) ? record.history : [])
    ].slice(0, 30);
    record.mastery = calculateMastery(record);
    this.store.records[questionId] = record;
    this.save();
    return clone(record);
  }

  importLegacyStudy(state = {}) {
    Object.entries(state.answers || {}).forEach(([questionId, answer]) => {
      if (!answer?.checked || this.get(questionId).attempts > 0) return;
      this.recordAttempt({
        questionId,
        correct: Boolean(answer.correct),
        mode: 'study',
        at: answer.answeredAt || new Date().toISOString(),
        selected: Number.isInteger(answer.selected) ? answer.selected : null
      });
    });
  }

  importExamHistory(history = []) {
    history.forEach(record => {
      (record.result?.rows || []).forEach(row => {
        const existing = this.get(row.questionId);
        const duplicate = existing.history.some(item => item.mode === 'exam' && item.at === record.submittedAt);
        if (duplicate) return;
        this.recordAttempt({
          questionId: row.questionId,
          correct: Boolean(row.correct),
          mode: 'exam',
          at: record.submittedAt || new Date().toISOString(),
          selected: row.selected,
          correctChoice: row.correctChoice
        });
      });
    });
  }

  migrate({ studyState = null, examHistory = [] } = {}) {
    if (studyState) this.importLegacyStudy(studyState);
    if (Array.isArray(examHistory)) this.importExamHistory(examHistory);
    return this.all();
  }

  recommendations(questionMap, limit = 20) {
    return this.all()
      .filter(record => questionMap.has(record.questionId))
      .sort((a, b) => a.mastery - b.mastery || b.wrong - a.wrong || new Date(a.lastSeen || 0) - new Date(b.lastSeen || 0))
      .slice(0, limit);
  }

  summary(questionMap) {
    const rows = this.all().filter(record => questionMap.has(record.questionId));
    const attempts = rows.reduce((sum, row) => sum + row.attempts, 0);
    const correct = rows.reduce((sum, row) => sum + row.correct, 0);
    return {
      questionsSeen: rows.length,
      attempts,
      correct,
      accuracy: attempts ? Math.round((correct / attempts) * 100) : 0,
      averageMastery: rows.length ? Math.round(rows.reduce((sum, row) => sum + row.mastery, 0) / rows.length) : 0
    };
  }
}

export const learningStorageKeys = Object.freeze({ records: LEARNING_KEY });
