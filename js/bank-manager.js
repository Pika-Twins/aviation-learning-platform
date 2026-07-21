import { filterQuestions, sortQuestions, findDuplicateGroups, bankStatistics, bulkSetStatus } from './bank-cms-engine.js';

const EDITOR_KEY = 'alp-v0.3-editor-bank';
const $ = id => document.getElementById(id);
const escapeHtml = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');

let bank;
let visibleQuestions = [];
const selectedIds = new Set();

async function init() {
  bank = JSON.parse(localStorage.getItem(EDITOR_KEY) || 'null') || await fetch('data/questions.json').then(response => {
    if (!response.ok) throw new Error('문제은행을 불러올 수 없습니다.');
    return response.json();
  });
  assertShape(bank);
  populateSubjects();
  bind();
  renderAll();
  registerServiceWorker();
}

function bind() {
  ['bankSearch','bankStatus','bankDifficulty','bankSort'].forEach(id => $(id).addEventListener(id === 'bankSearch' ? 'input' : 'change', renderList));
  $('bankSubject').addEventListener('change', () => { populateChapters(); renderList(); });
  $('bankChapter').addEventListener('change', renderList);
  $('selectAllQuestions').addEventListener('change', event => {
    visibleQuestions.forEach(question => event.target.checked ? selectedIds.add(question.id) : selectedIds.delete(question.id));
    renderList();
  });
  $('applyBulkStatus').addEventListener('click', applyBulkStatus);
  $('refreshAudit').addEventListener('click', () => { renderAudit(); toast('품질 검사를 다시 실행했습니다.'); });
}

function populateSubjects() {
  $('bankSubject').innerHTML = '<option value="all">전체 과목</option>' + bank.subjects.map(subject => `<option value="${escapeHtml(subject.id)}">${escapeHtml(subject.id)} · ${escapeHtml(subject.name?.ko || subject.name?.en || '')}</option>`).join('');
  populateChapters();
}

function populateChapters() {
  const subjectId = $('bankSubject').value || 'all';
  const chapters = bank.chapters.filter(chapter => subjectId === 'all' || chapter.subjectId === subjectId);
  const current = $('bankChapter').value;
  $('bankChapter').innerHTML = '<option value="all">전체 챕터</option>' + chapters.map(chapter => `<option value="${escapeHtml(chapter.id)}">${escapeHtml(chapter.id)} · ${escapeHtml(chapter.name?.ko || chapter.name?.en || '')}</option>`).join('');
  $('bankChapter').value = chapters.some(chapter => chapter.id === current) ? current : 'all';
}

function filters() {
  return {
    query: $('bankSearch').value,
    subjectId: $('bankSubject').value,
    chapterId: $('bankChapter').value,
    status: $('bankStatus').value,
    difficulty: $('bankDifficulty').value
  };
}

function renderAll() {
  renderStats();
  renderList();
  renderAudit();
}

function renderStats() {
  const stats = bankStatistics(bank);
  $('statTotal').textContent = stats.total;
  $('statActive').textContent = stats.byStatus.active || 0;
  $('statDraft').textContent = stats.byStatus.draft || 0;
  $('statRetired').textContent = stats.byStatus.retired || 0;
  $('statDuplicates').textContent = stats.duplicateGroups;
  $('statTranslation').textContent = stats.missingEnglish + stats.missingKorean;
}

function renderList() {
  visibleQuestions = sortQuestions(filterQuestions(bank.questions, filters()), $('bankSort').value);
  $('visibleCount').textContent = `${visibleQuestions.length}문제 표시 · ${selectedIds.size}개 선택`;
  $('selectAllQuestions').checked = visibleQuestions.length > 0 && visibleQuestions.every(question => selectedIds.has(question.id));
  $('selectAllQuestions').indeterminate = visibleQuestions.some(question => selectedIds.has(question.id)) && !visibleQuestions.every(question => selectedIds.has(question.id));
  $('bankQuestionList').innerHTML = visibleQuestions.length ? visibleQuestions.map(question => {
    const subject = bank.subjects.find(item => item.id === question.subjectId);
    const chapter = bank.chapters.find(item => item.id === question.chapterId);
    const title = question.content?.ko?.question || question.content?.en?.question || '질문 없음';
    return `<article class="bank-row">
      <input type="checkbox" data-select-id="${escapeHtml(question.id)}" ${selectedIds.has(question.id) ? 'checked' : ''} aria-label="${escapeHtml(question.id)} 선택" />
      <div class="bank-row-main"><strong>${escapeHtml(question.id)}</strong><span>${escapeHtml(title)}</span><small>${escapeHtml(subject?.name?.ko || question.subjectId)} · ${escapeHtml(chapter?.name?.ko || question.chapterId)} · 수정 ${escapeHtml(question.revision?.updatedAt || '-')}</small></div>
      <div class="bank-row-meta"><span class="mini-badge ${escapeHtml(question.status)}">${escapeHtml(question.status)}</span><span class="mini-badge">${'★'.repeat(Number(question.difficulty || 0))}</span><a class="mini-badge" href="admin.html?question=${encodeURIComponent(question.id)}">편집</a></div>
    </article>`;
  }).join('') : '<div class="empty-state">조건에 맞는 문제가 없습니다.</div>';

  document.querySelectorAll('[data-select-id]').forEach(input => input.addEventListener('change', () => {
    input.checked ? selectedIds.add(input.dataset.selectId) : selectedIds.delete(input.dataset.selectId);
    renderList();
  }));
}

function renderAudit() {
  const duplicates = findDuplicateGroups(bank.questions);
  $('duplicateGroups').innerHTML = duplicates.length ? duplicates.slice(0, 12).map(ids => `<div class="audit-item"><strong>${ids.length}개 유사 문제</strong><small>${ids.map(escapeHtml).join(' · ')}</small></div>`).join('') : '<div class="empty-state">동일한 질문 또는 보기 조합이 발견되지 않았습니다.</div>';
  const stats = bankStatistics(bank);
  const subjectRows = Object.entries(stats.bySubject).sort((a,b) => b[1]-a[1]);
  $('subjectDistribution').innerHTML = subjectRows.length ? subjectRows.map(([id,count]) => {
    const subject = bank.subjects.find(item => item.id === id);
    return `<div class="audit-item"><strong>${escapeHtml(subject?.name?.ko || id)}</strong><small>${count}문제 · 전체의 ${stats.total ? Math.round(count / stats.total * 100) : 0}%</small></div>`;
  }).join('') : '<div class="empty-state">문제가 없습니다.</div>';
}

function applyBulkStatus() {
  if (!selectedIds.size) return toast('상태를 변경할 문제를 먼저 선택하세요.');
  const status = $('bulkStatus').value;
  if (!confirm(`선택한 ${selectedIds.size}개 문제를 ${status} 상태로 변경할까요?`)) return;
  const result = bulkSetStatus(bank, [...selectedIds], status);
  bank = result.bank;
  bank.dataset = { ...(bank.dataset || {}), updatedAt: new Date().toISOString().slice(0,10) };
  localStorage.setItem(EDITOR_KEY, JSON.stringify(bank));
  selectedIds.clear();
  renderAll();
  toast(`${result.changed}개 문제의 상태를 변경했습니다.`);
}

function assertShape(value) {
  if (!value || !Array.isArray(value.questions) || !Array.isArray(value.subjects) || !Array.isArray(value.chapters)) throw new Error('올바른 ALP 문제은행 형식이 아닙니다.');
}

function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $('toast').classList.remove('show'), 2200);
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(console.error);
}

document.addEventListener('DOMContentLoaded', () => init().catch(error => toast(error.message)));
