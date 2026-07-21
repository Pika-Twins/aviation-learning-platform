export class QuestionEngine {
  constructor(rawBank) {
    this.raw = rawBank;
    this.errors = [];
    this.subjects = new Map((rawBank.subjects || []).map(item => [item.id, item]));
    this.chapters = new Map((rawBank.chapters || []).map(item => [item.id, item]));
    this.questions = this.validateBank(rawBank);
  }

  validateBank(bank) {
    if (bank.schemaVersion !== '1.0.0') this.errors.push('Unsupported schemaVersion');
    const ids = new Set();
    const valid = [];
    for (const [index, q] of (bank.questions || []).entries()) {
      const prefix = `questions[${index}]`;
      const problems = [];
      if (!q?.id || typeof q.id !== 'string') problems.push('id');
      if (ids.has(q.id)) problems.push('duplicate id');
      if (!this.subjects.has(q.subjectId)) problems.push('subjectId');
      if (!this.chapters.has(q.chapterId) || this.chapters.get(q.chapterId)?.subjectId !== q.subjectId) problems.push('chapterId');
      if (!Number.isInteger(q.difficulty) || q.difficulty < 1 || q.difficulty > 5) problems.push('difficulty');
      if (q.type !== 'single-choice') problems.push('type');
      if (!['active', 'draft', 'retired'].includes(q.status)) problems.push('status');
      for (const lang of ['en', 'ko']) {
        const content = q.content?.[lang];
        if (!content?.question || !Array.isArray(content?.choices) || content.choices.length !== 4 || content.choices.some(choice => !choice) || !content?.explanation) problems.push(`content.${lang}`);
      }
      const answer = q.answer?.correctChoice;
      if (!Number.isInteger(answer) || answer < 0 || answer > 3) problems.push('answer.correctChoice');
      if (problems.length) this.errors.push(`${prefix} (${q?.id || 'unknown'}): ${problems.join(', ')}`);
      else { ids.add(q.id); if (q.status === 'active') valid.push(q); }
    }
    return valid;
  }

  getSubject(id) { return this.subjects.get(id); }
  getChapter(id) { return this.chapters.get(id); }

  filter({ subjectId = 'all', chapterId = 'all', difficulty = 'all', tag = 'all', query = '', ids = null } = {}) {
    const normalized = query.trim().toLowerCase();
    return this.questions.filter(q => {
      if (ids && !ids.includes(q.id)) return false;
      if (subjectId !== 'all' && q.subjectId !== subjectId) return false;
      if (chapterId !== 'all' && q.chapterId !== chapterId) return false;
      if (difficulty !== 'all' && q.difficulty !== Number(difficulty)) return false;
      if (tag !== 'all' && !q.tags.includes(tag)) return false;
      if (!normalized) return true;
      const haystack = [q.id, q.learningObjective, ...q.tags, q.content.en.question, q.content.ko.question].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(normalized);
    });
  }

  getTags() { return [...new Set(this.questions.flatMap(q => q.tags))].sort(); }
}
