const DEFAULT_EXAM_OPTIONS = {
  questionCount: 20,
  durationMinutes: 30,
  passingScore: 75,
  randomize: true,
  seed: 'alp-mock-exam',
  now: () => new Date()
};

function createSeededRandom(seed) {
  let hash = 2166136261;
  for (const char of String(seed)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return () => {
    hash += hash << 13;
    hash ^= hash >>> 7;
    hash += hash << 3;
    hash ^= hash >>> 17;
    hash += hash << 5;
    return (hash >>> 0) / 4294967296;
  };
}

function shuffle(items, random) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

export class MockExamEngine {
  constructor(questions, options = {}) {
    if (!Array.isArray(questions)) throw new TypeError('questions must be an array');
    this.questions = questions.filter(question => question?.id);
    this.options = { ...DEFAULT_EXAM_OPTIONS, ...options };
    this.random = createSeededRandom(this.options.seed);
  }

  createExam(overrides = {}) {
    const settings = { ...this.options, ...overrides };
    const pool = this.filterPool(settings);
    const ordered = settings.randomize ? shuffle(pool, createSeededRandom(settings.seed)) : [...pool];
    const selectedQuestions = ordered.slice(0, Math.min(settings.questionCount, ordered.length));
    const startedAt = settings.now().toISOString();
    const durationMs = settings.durationMinutes * 60 * 1000;

    return {
      id: `mock-${startedAt.replace(/[-:.TZ]/g, '')}`,
      status: 'in-progress',
      settings: {
        questionCount: settings.questionCount,
        durationMinutes: settings.durationMinutes,
        passingScore: settings.passingScore,
        subjectId: settings.subjectId || 'all',
        chapterId: settings.chapterId || 'all',
        difficulty: settings.difficulty || 'all'
      },
      questionIds: selectedQuestions.map(question => question.id),
      answers: {},
      startedAt,
      endsAt: new Date(settings.now().getTime() + durationMs).toISOString(),
      submittedAt: null,
      result: null
    };
  }

  filterPool({ subjectId = 'all', chapterId = 'all', difficulty = 'all', tag = 'all' } = {}) {
    return this.questions.filter(question => {
      if (subjectId !== 'all' && question.subjectId !== subjectId) return false;
      if (chapterId !== 'all' && question.chapterId !== chapterId) return false;
      if (difficulty !== 'all' && question.difficulty !== Number(difficulty)) return false;
      if (tag !== 'all' && !(question.tags || []).includes(tag)) return false;
      return true;
    });
  }

  answerQuestion(exam, questionId, selectedChoice) {
    if (exam.status !== 'in-progress') throw new Error('Cannot answer a submitted exam');
    if (!exam.questionIds.includes(questionId)) throw new Error('Question is not part of this exam');
    if (!Number.isInteger(selectedChoice) || selectedChoice < 0) throw new Error('selectedChoice must be a non-negative integer');
    return {
      ...exam,
      answers: {
        ...exam.answers,
        [questionId]: { selectedChoice, answeredAt: new Date().toISOString() }
      }
    };
  }

  submitExam(exam, submittedAt = new Date()) {
    const questionMap = new Map(this.questions.map(question => [question.id, question]));
    const details = exam.questionIds.map(questionId => {
      const question = questionMap.get(questionId);
      const selectedChoice = exam.answers[questionId]?.selectedChoice;
      const correctChoice = question?.answer?.correctChoice ?? question?.answer;
      const correct = selectedChoice === correctChoice;
      return { questionId, selectedChoice, correctChoice, correct };
    });
    const total = details.length;
    const correct = details.filter(item => item.correct).length;
    const score = total ? Math.round((correct / total) * 100) : 0;

    return {
      ...exam,
      status: 'submitted',
      submittedAt: submittedAt.toISOString(),
      result: {
        total,
        answered: details.filter(item => Number.isInteger(item.selectedChoice)).length,
        correct,
        incorrect: total - correct,
        score,
        passed: score >= exam.settings.passingScore,
        details
      }
    };
  }

  getRemainingSeconds(exam, now = new Date()) {
    return Math.max(0, Math.ceil((new Date(exam.endsAt).getTime() - now.getTime()) / 1000));
  }
}
