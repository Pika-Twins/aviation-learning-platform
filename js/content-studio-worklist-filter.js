export function assessAuthoringQuestion(question = {}, context = {}) {
  const en = question.content?.en || {};
  const ko = question.content?.ko || {};
  const source = question.source || {};
  const checks = {
    english: Boolean(en.question?.trim?.() && Array.isArray(en.choices) && en.choices.filter(Boolean).length >= 2 && en.explanation?.trim?.()),
    korean: Boolean(ko.question?.trim?.() && Array.isArray(ko.choices) && ko.choices.filter(Boolean).length >= 2 && ko.explanation?.trim?.()),
    answer: Number.isInteger(question.answer?.correctChoice),
    evidence: Boolean(source.publisher?.trim?.() && source.reference?.trim?.() && (source.pdfPage || source.printedPage || source.originalNumber)),
    concept: Boolean(question.pedagogy?.conceptId?.trim?.()),
    media: Array.isArray(question.media) ? question.media.length > 0 : Boolean(question.media)
  };
  const passed = Object.values(checks).filter(Boolean).length;
  const completionRate = Math.round((passed / Object.keys(checks).length) * 100);
  const review = context.reviewStatus || 'not-requested';
  const hasDraft = Boolean(context.hasDraft);
  let status = 'incomplete';
  if (review === 'approved') status = 'approved';
  else if (review === 'requested' || review === 'changes-requested') status = 'review';
  else if (completionRate === 100) status = 'ready';
  else if (hasDraft || completionRate > 0) status = 'draft';
  return { id: question.id || '', status, completionRate, checks, review, hasDraft };
}

export function filterAuthoringWorklist(items = [], options = {}) {
  const query = String(options.query || '').trim().toLowerCase();
  const status = options.status || 'all';
  return items.filter(item => {
    const matchesQuery = !query || [item.id, item.file, item.question?.learningObjective, item.question?.content?.en?.question, item.question?.content?.ko?.question]
      .some(value => String(value || '').toLowerCase().includes(query));
    const matchesStatus = status === 'all' || item.assessment.status === status || (status === 'incomplete' && item.assessment.completionRate < 100);
    return matchesQuery && matchesStatus;
  });
}

export function summarizeAuthoringWorklist(items = []) {
  return items.reduce((summary, item) => {
    summary.total += 1;
    summary[item.assessment.status] = (summary[item.assessment.status] || 0) + 1;
    return summary;
  }, { total: 0, incomplete: 0, draft: 0, ready: 0, review: 0, approved: 0 });
}

function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; }
}

async function loadWorklist() {
  const manifest = await fetch('data/golden/manifest.json', { cache: 'no-store' }).then(response => response.json());
  const documents = await Promise.all((manifest.files || []).map(async file => ({
    file,
    document: await fetch(`data/golden/${file}`, { cache: 'no-store' }).then(response => response.json())
  })));
  const reviewRequests = readJson('alp-content-studio-review-requests', []);
  return documents.flatMap(({ file, document }) => (document.questions || []).map(question => {
    const request = reviewRequests.filter(item => item.questionId === question.id).at(-1);
    const reviewStatus = request?.status === 'requested' ? 'requested' : request?.status === 'approved' ? 'approved' : request?.status;
    return {
      id: question.id,
      file,
      question,
      assessment: assessAuthoringQuestion(question, {
        hasDraft: Boolean(localStorage.getItem(`alp-content-studio-draft:${question.id}`)),
        reviewStatus
      })
    };
  }));
}

function boot() {
  const select = document.querySelector('#questionSelect');
  const queryInput = document.querySelector('#worklistSearch');
  const statusSelect = document.querySelector('#worklistStatus');
  const summary = document.querySelector('#worklistSummary');
  const nextButton = document.querySelector('#nextIncomplete');
  if (!select || !queryInput || !statusSelect || !summary || !nextButton) return;

  loadWorklist().then(items => {
    const byId = new Map(items.map(item => [item.id, item]));
    const totals = summarizeAuthoringWorklist(items);
    summary.textContent = `전체 ${totals.total} · 미완성 ${totals.incomplete + totals.draft} · 검수 ${totals.review} · 승인 ${totals.approved}`;

    const render = () => {
      const current = select.value;
      const filtered = filterAuthoringWorklist(items, { query: queryInput.value, status: statusSelect.value });
      select.innerHTML = filtered.map(item => `<option value="${item.id}">${item.id} · ${item.assessment.completionRate}% · ${item.assessment.status}</option>`).join('');
      if (filtered.some(item => item.id === current)) select.value = current;
      else if (filtered[0]) {
        select.value = filtered[0].id;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      summary.dataset.empty = String(filtered.length === 0);
      summary.textContent = filtered.length ? `${filtered.length}/${totals.total}개 표시 · 미완성 ${totals.incomplete + totals.draft} · 검수 ${totals.review} · 승인 ${totals.approved}` : '조건에 맞는 문제가 없습니다.';
    };

    queryInput.addEventListener('input', render);
    statusSelect.addEventListener('change', render);
    nextButton.addEventListener('click', () => {
      const candidates = filterAuthoringWorklist(items, { status: 'incomplete' });
      const index = candidates.findIndex(item => item.id === select.value);
      const next = candidates[(index + 1 + candidates.length) % candidates.length];
      if (!next) return;
      queryInput.value = '';
      statusSelect.value = 'incomplete';
      render();
      select.value = next.id;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    document.addEventListener('keydown', event => {
      if (!event.altKey || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
      const options = [...select.options];
      if (!options.length) return;
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      select.selectedIndex = (select.selectedIndex + delta + options.length) % options.length;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    render();
  }).catch(error => { summary.textContent = `Worklist 로딩 실패: ${error.message}`; });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
}
