import { ExamSession } from './exam-session.js';
import { LearningEngine } from './learning-engine.js';

const learningEngine = new LearningEngine(localStorage);
const originalSubmit = ExamSession.prototype.submit;

ExamSession.prototype.submit = function submitWithLearningRecords(options = {}) {
  const record = originalSubmit.call(this, options);
  if (!record) return record;

  (record.result?.rows || []).forEach(row => {
    learningEngine.recordAttempt({
      questionId: row.questionId,
      correct: Boolean(row.correct),
      mode: 'exam',
      at: record.submittedAt,
      selected: row.selected,
      correctChoice: row.correctChoice
    });
  });

  return record;
};
