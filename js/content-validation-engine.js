export function inspectQuestion(question = {}) {
  const missing = [];
  const requireValue = (ok, key) => { if (!ok) missing.push(key); };
  requireValue(question.id, 'id');
  requireValue(question.subjectId, 'subject');
  requireValue(question.chapterId, 'chapter');
  requireValue(question.learningObjective, 'learningObjective');
  for (const lang of ['ko', 'en']) {
    requireValue(question.content?.[lang]?.question, `${lang}.question`);
    requireValue(Array.isArray(question.content?.[lang]?.choices) && question.content[lang].choices.length === 4 && question.content[lang].choices.every(Boolean), `${lang}.choices`);
    requireValue(question.content?.[lang]?.explanation, `${lang}.explanation`);
  }
  requireValue(Number.isInteger(question.answer?.correctChoice) && question.answer.correctChoice >= 0 && question.answer.correctChoice <= 3, 'answer');
  requireValue(Array.isArray(question.tags) && question.tags.length > 0, 'tags');
  return { id: question.id || '(missing id)', score: Math.round(((12 - missing.length) / 12) * 100), missing };
}

export function inspectMedia(asset = {}) {
  const missing = [];
  if (!asset.id) missing.push('id');
  if (!asset.title?.en || !asset.title?.ko) missing.push('title');
  if (!asset.source?.publisher) missing.push('source.publisher');
  if (!asset.delivery?.path) missing.push('delivery.path');
  if (!asset.delivery?.alt?.en || !asset.delivery?.alt?.ko) missing.push('delivery.alt');
  if (!(asset.usage?.questionIds || []).length) missing.push('questionLinks');
  if (!(asset.usage?.conceptIds || []).length) missing.push('conceptLinks');
  return { id: asset.id || '(missing id)', score: Math.round(((7 - missing.length) / 7) * 100), missing, status: asset.status || 'draft' };
}

export function buildContentValidationReport({ questions = [], reviewStore = {}, mediaAssets = [] } = {}) {
  const questionRows = questions.map(inspectQuestion);
  const mediaRows = mediaAssets.map(inspectMedia);
  const approved = questions.filter(question => reviewStore[question.id]?.state === 'approved').length;
  const readyQuestions = questionRows.filter(row => row.score === 100).length;
  const readyMedia = mediaRows.filter(row => row.score === 100 && row.status === 'ready').length;
  const issueCount = questionRows.reduce((sum, row) => sum + row.missing.length, 0) + mediaRows.reduce((sum, row) => sum + row.missing.length, 0);
  return {
    summary: {
      questions: questions.length,
      readyQuestions,
      approved,
      media: mediaAssets.length,
      readyMedia,
      issueCount,
      questionReadiness: questions.length ? Math.round((readyQuestions / questions.length) * 100) : 0,
      approvalRate: questions.length ? Math.round((approved / questions.length) * 100) : 0,
      mediaReadiness: mediaAssets.length ? Math.round((readyMedia / mediaAssets.length) * 100) : 0
    },
    questionRows,
    mediaRows
  };
}

export function filterValidationRows(rows = [], { query = '', issue = 'all' } = {}) {
  const needle = String(query).trim().toLowerCase();
  return rows.filter(row => {
    const matchesText = !needle || `${row.id} ${row.missing.join(' ')}`.toLowerCase().includes(needle);
    const matchesIssue = issue === 'all' || (issue === 'ready' ? row.missing.length === 0 : row.missing.includes(issue));
    return matchesText && matchesIssue;
  });
}