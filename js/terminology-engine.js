const normalize = value => String(value ?? '').trim().toLowerCase();

export class TerminologyEngine {
  constructor(raw = {}) {
    this.raw = raw;
    this.terms = Array.isArray(raw.terms) ? raw.terms : [];
    this.byId = new Map(this.terms.map(term => [term.id, term]));
  }

  get(id) {
    return this.byId.get(id) || null;
  }

  search(query = '', { category = 'all', status = 'all' } = {}) {
    const needle = normalize(query);
    return this.terms.filter(term => {
      if (category !== 'all' && term.category !== category) return false;
      if (status !== 'all' && term.review?.status !== status) return false;
      if (!needle) return true;
      const haystack = [
        term.id,
        term.abbreviation,
        term.english,
        term.korean?.recommended,
        term.korean?.sourceTranslation,
        ...(term.korean?.alternatives || []),
        ...(term.aliases || []),
        term.definition?.en,
        term.definition?.ko,
        ...(term.tags || [])
      ].map(normalize).join(' ');
      return haystack.includes(needle);
    });
  }

  detectTerms(text = '') {
    return linkTerms(text, this).map(id => this.get(id)).filter(Boolean);
  }

  categories() {
    return [...new Set(this.terms.map(term => term.category).filter(Boolean))].sort();
  }

  validate() {
    const errors = [];
    const ids = new Set();
    for (const [index, term] of this.terms.entries()) {
      const prefix = `terms[${index}]`;
      if (!term?.id) errors.push(`${prefix}: id`);
      if (ids.has(term?.id)) errors.push(`${prefix}: duplicate id`);
      if (!term?.english) errors.push(`${prefix}: english`);
      if (!term?.korean?.recommended) errors.push(`${prefix}: korean.recommended`);
      if (!['draft', 'reviewed', 'verified'].includes(term?.review?.status)) errors.push(`${prefix}: review.status`);
      ids.add(term?.id);
    }
    return errors;
  }
}

export function linkTerms(text, engine) {
  const source = String(text ?? '');
  const matches = [];
  for (const term of engine?.terms || []) {
    const candidates = [term.abbreviation, term.english, ...(term.aliases || [])].filter(Boolean);
    if (candidates.some(candidate => source.toLowerCase().includes(String(candidate).toLowerCase()))) matches.push(term.id);
  }
  return [...new Set(matches)];
}