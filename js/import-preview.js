import { stageImport, importSummary, mergeStagedQuestions, createBankSnapshot } from './import-preview-engine.js';

const EDITOR_KEY = 'alp-v0.3-editor-bank';
const SNAPSHOT_KEY = 'alp-v0.12-bank-snapshot';
const STAGING_KEY = 'alp-v0.12-import-staging';
const $ = id => document.getElementById(id);
const escapeHtml = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');

let bank;
let rows = [];

async function init() {
  bank = JSON.parse(localStorage.getItem(EDITOR_KEY) || 'null') || await fetch('data/questions.json').then(response => {
    if (!response.ok) throw new Error('문제은행을 불러올 수 없습니다.');
    return response.json();
  });
  assertShape(bank);
  bind();
  restoreStaging();
  render();
  registerServiceWorker();
}

function bind() {
  $('importPreviewInput').addEventListener('change', loadImportFile);
  $('importClassFilter').addEventListener('change', renderList);
  $('importSearch').addEventListener('input', renderList);
  $('selectVisibleImports').addEventListener('change', event => {
    visibleRows().forEach(row => { if (!row.errors.length && row.classification !== 'duplicate') row.selected = event.target.checked; });
    persistStaging();
    render();
  });
  $('selectImportable').addEventListener('click', () => {
    rows.forEach(row => { row.selected = !row.errors.length && row.classification !== 'duplicate'; });
    persistStaging();
    render();
  });
  $('mergeSelected').addEventListener('click', mergeSelected);
  $('restoreSnapshot').addEventListener('click', restoreSnapshot);
}

async function loadImportFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const questions = Array.isArray(data) ? data : data.questions;
    if (!Array.isArray(questions)) throw new Error('questions 배열이 없습니다.');
    rows = stageImport(bank, questions);
    persistStaging();
    render();
    toast(`${rows.length}개 문제를 스테이징했습니다.`);
  } catch (error) {
    console.error(error);
    toast('가져오기 실패: ALP 문제 배열 또는 문제은행 JSON을 확인하세요.');
  } finally {
    event.target.value = '';
  }
}

function visibleRows() {
  const classification = $('importClassFilter').value;
  const query = $('importSearch').value.trim().toLowerCase();
  return rows.filter(row => {
    if (classification !== 'all' && row.classification !== classification) return false;
    const q = row.question || {};
    const haystack = `${q.id || ''} ${q.content?.ko?.question || ''} ${q.content?.en?.question || ''}`.toLowerCase();
    return !query || haystack.includes(query);
  });
}

function render() {
  const summary = importSummary(rows);
  $('importTotal').textContent = summary.total;
  $('importNew').textContent = summary.new;
  $('importReview').textContent = summary.review;
  $('importDuplicate').textContent = summary.duplicate;
  $('importError').textContent = summary.error;
  $('importSelected').textContent = summary.selected;
  renderList();
}

function renderList() {
  const visible = visibleRows();
  $('importVisibleCount').textContent = `${visible.length}개 표시`;
  const selectable = visible.filter(row => !row.errors.length && row.classification !== 'duplicate');
  $('selectVisibleImports').checked = selectable.length > 0 && selectable.every(row => row.selected);
  $('selectVisibleImports').indeterminate = selectable.some(row => row.selected) && !selectable.every(row => row.selected);

  $('importPreviewList').innerHTML = visible.length ? visible.map(row => {
    const q = row.question || {};
    const title = q.content?.ko?.question || q.content?.en?.question || '질문 없음';
    const disabled = row.errors.length || row.classification === 'duplicate';
    const duplicateText = row.duplicateIds.length ? `기존 중복: ${row.duplicateIds.join(', ')}` : '';
    return `<article class="import-row class-${escapeHtml(row.classification)}">
      <input type="checkbox" data-stage-key="${escapeHtml(row.key)}" ${row.selected ? 'checked' : ''} ${disabled ? 'disabled' : ''} aria-label="${escapeHtml(q.id || row.key)} 선택" />
      <div class="import-row-main"><strong>${escapeHtml(q.id || `행 ${row.index + 1}`)}</strong><span>${escapeHtml(title)}</span><small>${escapeHtml(q.subjectId || '-')} · ${escapeHtml(q.chapterId || '-')} · ${'★'.repeat(Number(q.difficulty || 0))}</small>
        <div class="import-row-notes">${row.errors.map(error => `<em>오류 · ${escapeHtml(error)}</em>`).join('')}${row.warnings.map(warning => `<i>검토 · ${escapeHtml(warning)}</i>`).join('')}${duplicateText ? `<i>${escapeHtml(duplicateText)}</i>` : ''}</div>
      </div>
      <div class="import-row-meta"><span class="import-badge ${escapeHtml(row.classification)}">${label(row.classification)}</span>${row.idConflict ? '<span class="import-badge duplicate">ID 충돌</span>' : ''}</div>
    </article>`;
  }).join('') : '<div class="empty-state">조건에 맞는 스테이징 항목이 없습니다.</div>';

  document.querySelectorAll('[data-stage-key]').forEach(input => input.addEventListener('change', () => {
    const row = rows.find(item => item.key === input.dataset.stageKey);
    if (row) row.selected = input.checked;
    persistStaging();
    render();
  }));
}

function mergeSelected() {
  const summary = importSummary(rows);
  if (!summary.selected) return toast('병합할 문제를 선택하세요.');
  if (!confirm(`선택한 ${summary.selected}개 문제를 문제은행에 병합할까요?`)) return;
  localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(createBankSnapshot(bank)));
  const result = mergeStagedQuestions(bank, rows, { status: $('mergeStatus').value });
  bank = result.bank;
  localStorage.setItem(EDITOR_KEY, JSON.stringify(bank));
  rows = rows.filter(row => !(row.selected && !row.errors.length && row.classification !== 'duplicate'));
  persistStaging();
  render();
  toast(`${result.added}개 문제를 병합했습니다. 직전 상태로 되돌릴 수 있습니다.`);
}

function restoreSnapshot() {
  const snapshot = JSON.parse(localStorage.getItem(SNAPSHOT_KEY) || 'null');
  if (!snapshot?.bank) return toast('복원할 직전 병합 스냅샷이 없습니다.');
  if (!confirm('직전 병합 전 문제은행 상태로 되돌릴까요?')) return;
  assertShape(snapshot.bank);
  bank = snapshot.bank;
  localStorage.setItem(EDITOR_KEY, JSON.stringify(bank));
  localStorage.removeItem(SNAPSHOT_KEY);
  toast('직전 병합을 되돌렸습니다.');
}

function persistStaging() {
  localStorage.setItem(STAGING_KEY, JSON.stringify(rows));
}

function restoreStaging() {
  try {
    const saved = JSON.parse(localStorage.getItem(STAGING_KEY) || '[]');
    if (Array.isArray(saved)) rows = saved;
  } catch {
    localStorage.removeItem(STAGING_KEY);
  }
}

function label(value) {
  return ({ new: '신규', review: '검토', duplicate: '중복', error: '오류' })[value] || value;
}

function assertShape(value) {
  if (!value || !Array.isArray(value.questions) || !Array.isArray(value.subjects) || !Array.isArray(value.chapters)) throw new Error('올바른 ALP 문제은행 형식이 아닙니다.');
}

function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $('toast').classList.remove('show'), 2400);
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(console.error);
}

document.addEventListener('DOMContentLoaded', () => init().catch(error => toast(error.message)));
