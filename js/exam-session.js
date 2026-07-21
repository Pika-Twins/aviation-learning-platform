const STORAGE_KEY = 'alp-v0.4-exam-session';

export class ExamSession {
  constructor({ questions, settings, durationSeconds }) {
    this.id = `exam-${Date.now()}`;
    this.questions = questions;
    this.settings = settings;
    this.durationSeconds = durationSeconds;
    this.startedAt = new Date().toISOString();
    this.currentIndex = 0;
    this.answers = {};
    this.flagged = [];
    this.submittedAt = null;
    this.lastSavedAt = null;
  }

  static load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!saved || saved.submittedAt) return null;
      return Object.assign(Object.create(ExamSession.prototype), saved);
    } catch {
      return null;
    }
  }

  save() {
    this.lastSavedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this));
    return this.lastSavedAt;
  }

  clear() { localStorage.removeItem(STORAGE_KEY); }

  elapsedSeconds(now = Date.now()) { return Math.max(0, Math.floor((now - Date.parse(this.startedAt)) / 1000)); }
  remainingSeconds(now = Date.now()) { return Math.max(0, this.durationSeconds - this.elapsedSeconds(now)); }
  currentQuestion() { return this.questions[this.currentIndex]; }

  answer(questionId, choiceIndex) { this.answers[questionId] = { selected: choiceIndex, answeredAt: new Date().toISOString() }; }
  skip() { delete this.answers[this.currentQuestion().id]; }
  toggleFlag() {
    const id = this.currentQuestion().id;
    this.flagged = this.flagged.includes(id) ? this.flagged.filter(item => item !== id) : [...this.flagged, id];
  }

  submit() { this.submittedAt = new Date().toISOString(); this.save(); return this.results(); }

  results() {
    const rows = this.questions.map((q, index) => {
      const answer = this.answers[q.id];
      const selected = Number.isInteger(answer?.selected) ? answer.selected : null;
      return { index, question: q, selected, correct: selected === q.answer.correctChoice, flagged: this.flagged.includes(q.id) };
    });
    const correctCount = rows.filter(row => row.correct).length;
    const percentage = rows.length ? Math.round((correctCount / rows.length) * 100) : 0;
    return { total: rows.length, correctCount, wrongCount: rows.length - correctCount, percentage, passed: percentage >= 70, rows };
  }
}
