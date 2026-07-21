const DEFAULT_EXAM_OPTIONS = {
  questionCount: 40,
  timeLimitMinutes: 60,
  passMark: 75,
  shuffle: false,
  seed: 'alp-mock-exam'
};

export function createMockExamSession(questionBank, options = {}) {
  const settings = { ...DEFAULT_EXAM_OPTIONS, ...options };
  const activeQuestions = normalizeQuestions(questionBank).filter(question => question.status === 'active');
  const orderedQuestions = settings.shuffle ? seededShuffle(activeQuestions, settings.seed) : [...activeQuestions];
  const selectedQuestions = orderedQuestions.slice(0, settings.questionCount);

  return {
    id: `mock-${Date.now()}`,
    status: 'active',
    settings,
    questionIds: selectedQuestions.map(question => question.id),
    answers: {},
    currentIndex: 0,
    startedAt: new Date().toISOString(),
    submittedAt: null,
    completedHistory: []
  };
}

export function answerMockExamQuestion(session, questionId, selectedChoice) {
  assertActiveSession(session);
  if (!session.questionIds.includes(questionId)) throw new Error(`Question ${questionId} is not in the active mock exam.`);
  if (!Number.isInteger(selectedChoice) || selectedChoice < 0) throw new Error('selectedChoice must be a non-negative integer.');

  return {
    ...session,
    answers: {
      ...session.answers,
      [questionId]: { selectedChoice, answeredAt: new Date().toISOString() }
    }
  };
}

export function submitMockExamSession(session, questionBank) {
  assertActiveSession(session);
  const questionById = new Map(normalizeQuestions(questionBank).map(question => [question.id, question]));
  const results = session.questionIds.map(questionId => {
    const question = questionById.get(questionId);
    const answer = session.answers[questionId];
    const correctChoice = question?.answer?.correctChoice;
    const correct = Number.isInteger(answer?.selectedChoice) && answer.selectedChoice === correctChoice;
    return { questionId, selectedChoice: answer?.selectedChoice ?? null, correctChoice, correct };
  });
  const correctCount = results.filter(result => result.correct).length;
  const total = results.length;
  const scorePercent = total ? Math.round((correctCount / total) * 100) : 0;
  const completedRecord = {
    id: session.id,
    submittedAt: new Date().toISOString(),
    total,
    correct: correctCount,
    scorePercent,
    passed: scorePercent >= session.settings.passMark,
    results
  };

  return {
    activeSession: null,
    completedHistory: [...(session.completedHistory || []), completedRecord]
  };
}

export function restoreMockExamState(savedState = {}) {
  return {
    activeSession: savedState.activeSession ?? null,
    completedHistory: Array.isArray(savedState.completedHistory) ? savedState.completedHistory : []
  };
}

function normalizeQuestions(questionBank) {
  if (Array.isArray(questionBank)) return questionBank;
  return Array.isArray(questionBank?.questions) ? questionBank.questions : [];
}

function assertActiveSession(session) {
  if (!session || session.status !== 'active') throw new Error('A submitted or missing mock exam session cannot be changed.');
}

function seededShuffle(items, seed) {
  const copy = [...items];
  let value = hashSeed(String(seed));
  for (let index = copy.length - 1; index > 0; index -= 1) {
    value = (value * 1664525 + 1013904223) >>> 0;
    const swapIndex = value % (index + 1);
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

function hashSeed(seed) {
  return [...seed].reduce((hash, char) => ((hash << 5) - hash + char.charCodeAt(0)) >>> 0, 2166136261);
}
