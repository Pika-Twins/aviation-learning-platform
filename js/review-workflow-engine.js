export const REVIEW_KEY = 'alp-content-review-v1';
export const REVIEW_STATES = Object.freeze(['draft','in-review','changes-requested','approved']);

export function normalizeReviewRecord(input = {}) {
  const state = REVIEW_STATES.includes(input.state) ? input.state : 'draft';
  return {
    state,
    reviewer: String(input.reviewer || ''),
    note: String(input.note || ''),
    updatedAt: input.updatedAt || new Date().toISOString(),
    history: Array.isArray(input.history) ? input.history.slice(0, 50) : []
  };
}

export function readReviewStore(storage = localStorage) {
  try {
    const parsed = JSON.parse(storage.getItem(REVIEW_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writeReviewStore(store, storage = localStorage) {
  storage.setItem(REVIEW_KEY, JSON.stringify(store));
  return store;
}

export function transitionReview(store, questionId, nextState, { reviewer = '', note = '', at = new Date().toISOString() } = {}) {
  if (!questionId) throw new Error('questionId is required.');
  if (!REVIEW_STATES.includes(nextState)) throw new Error('Invalid review state.');
  const current = normalizeReviewRecord(store[questionId]);
  const entry = { from: current.state, to: nextState, reviewer: String(reviewer), note: String(note), at };
  return {
    ...store,
    [questionId]: {
      state: nextState,
      reviewer: String(reviewer),
      note: String(note),
      updatedAt: at,
      history: [entry, ...current.history].slice(0, 50)
    }
  };
}

export function bulkTransitionReview(store, questionIds = [], nextState, options = {}) {
  const ids = [...new Set(questionIds.filter(Boolean))];
  return ids.reduce((next, questionId) => transitionReview(next, questionId, nextState, options), store);
}

export function buildReviewRows(questions = [], store = {}) {
  return questions.map(question => {
    const review = normalizeReviewRecord(store[question.id]);
    const completeness = calculateCompleteness(question);
    return {
      id: question.id,
      question,
      review,
      completeness,
      ready: completeness === 100,
      sourceStatus: question.status || 'draft'
    };
  });
}

export function calculateCompleteness(question = {}) {
  const checks = [
    question.id,
    question.subjectId,
    question.chapterId,
    question.learningObjective,
    question.content?.ko?.question,
    question.content?.en?.question,
    question.content?.ko?.explanation,
    question.content?.en?.explanation,
    Array.isArray(question.content?.ko?.choices) && question.content.ko.choices.length === 4 && question.content.ko.choices.every(Boolean),
    Array.isArray(question.content?.en?.choices) && question.content.en.choices.length === 4 && question.content.en.choices.every(Boolean),
    Number.isInteger(question.answer?.correctChoice),
    Array.isArray(question.tags) && question.tags.length > 0
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export function summarizeReview(rows = []) {
  const summary = { total: rows.length, draft: 0, 'in-review': 0, 'changes-requested': 0, approved: 0, ready: 0 };
  rows.forEach(row => {
    summary[row.review.state] += 1;
    if (row.ready) summary.ready += 1;
  });
  summary.approvalRate = summary.total ? Math.round((summary.approved / summary.total) * 100) : 0;
  summary.readyRate = summary.total ? Math.round((summary.ready / summary.total) * 100) : 0;
  return summary;
}
