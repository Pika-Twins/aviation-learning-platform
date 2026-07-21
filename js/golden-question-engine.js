export const GOLDEN_REVIEW_STATES = ['draft','bilingual-draft','reviewed','approved'];

export function normalizeGoldenQuestion(question) {
  return {
    ...question,
    terminology: [...new Set(question.terminology || [])],
    pedagogy: {
      conceptId: question.pedagogy?.conceptId || '',
      reviewState: question.pedagogy?.reviewState || 'draft',
      easyExplanation: question.pedagogy?.easyExplanation || { en: '', ko: '' },
      wrongChoiceExplanations: question.pedagogy?.wrongChoiceExplanations || { en: [], ko: [] },
      relatedQuestions: [...new Set(question.pedagogy?.relatedQuestions || [])]
    }
  };
}

export function validateGoldenQuestion(question) {
  const q = normalizeGoldenQuestion(question);
  const errors = [];
  const warnings = [];
  const choiceCount = q.content?.en?.choices?.length || 0;

  if (!q.pedagogy.conceptId) errors.push('pedagogy.conceptId');
  if (!GOLDEN_REVIEW_STATES.includes(q.pedagogy.reviewState)) errors.push('pedagogy.reviewState');
  if (!Array.isArray(q.terminology)) errors.push('terminology');
  if (!Array.isArray(q.pedagogy.relatedQuestions)) errors.push('pedagogy.relatedQuestions');

  for (const lang of ['en', 'ko']) {
    const easy = q.pedagogy.easyExplanation?.[lang];
    const wrong = q.pedagogy.wrongChoiceExplanations?.[lang];
    if (!easy) warnings.push(`pedagogy.easyExplanation.${lang}`);
    if (!Array.isArray(wrong) || (wrong.length && wrong.length !== choiceCount)) {
      warnings.push(`pedagogy.wrongChoiceExplanations.${lang}`);
    }
  }

  if (q.pedagogy.relatedQuestions.includes(q.id)) errors.push('relatedQuestions.self');
  return { valid: errors.length === 0, errors, warnings, question: q };
}

export function buildConceptIndex(questions = []) {
  const index = new Map();
  for (const raw of questions) {
    const q = normalizeGoldenQuestion(raw);
    const id = q.pedagogy.conceptId;
    if (!id) continue;
    if (!index.has(id)) index.set(id, []);
    index.get(id).push(q.id);
  }
  return index;
}
