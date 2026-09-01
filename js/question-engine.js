import {validateQuestionBank} from './question-bank-schema.js';
import {isAlpBankRuntimeBank,validateAlpBankRuntimeBank} from './alpbank-runtime.js';

function validateRuntimeBank(rawBank){return isAlpBankRuntimeBank(rawBank)?validateAlpBankRuntimeBank(rawBank):validateQuestionBank(rawBank);}

export class QuestionEngine {
  constructor(rawBank) {
    this.raw = rawBank;
    this.subjects = new Map((rawBank.subjects || []).map(item => [item.id, item]));
    this.chapters = new Map((rawBank.chapters || []).map(item => [item.id, item]));
    this.validation = validateRuntimeBank(rawBank);
    this.errors = [...this.validation.errors];
    this.questions = this.validation.questionResults.filter(row => row.valid && row.question.status === 'active').map(row => row.question);
  }

  validateBank(bank) {
    const validation = validateRuntimeBank(bank);
    this.validation = validation;
    this.errors = [...validation.errors];
    return validation.questionResults.filter(row => row.valid && row.question.status === 'active').map(row => row.question);
  }

  getSubject(id) { return this.subjects.get(id); }
  getChapter(id) { return this.chapters.get(id); }

  filter({ subjectId = 'all', chapterId = 'all', difficulty = 'all', tag = 'all', query = '', ids = null } = {}) {
    const normalized = query.trim().toLowerCase();
    const idSet = ids ? new Set(ids) : null;
    return this.questions.filter(q => {
      if (idSet && !idSet.has(q.id)) return false;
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
