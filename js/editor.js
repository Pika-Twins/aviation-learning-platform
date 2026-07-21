'use strict';

const EDITOR_KEY = 'alp-v0.3-editor-bank';
const DRAFT_KEY = 'alp-v0.3-editor-draft';
const $ = (id) => document.getElementById(id);
const h = (value = '') => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#039;');

let bank;
let selectedId = null;
let hasUnsavedChanges = false;
let draftTimer = null;

const blank = () => ({
  id: '',
  bank: 'ATPL',
  authority: 'ALP',
  subjectId: bank?.subjects?.[0]?.id || '',
  chapterId: '',
  learningObjective: '',
  difficulty: 2,
  type: 'single-choice',
  status: 'draft',
  content: {
    ko: { question: '', choices: ['', '', '', ''], explanation: '' },
    en: { question: '', choices: ['', '', '', ''], explanation: '' }
  },
  answer: { correctChoice: 0 },
  tags: [],
  source: { type: 'editor', reference: 'ALP v0.3 editor' },
  revision: { version: 1, updatedAt: today() }
});

function today() {
  return new Date().toISOString().slice(0, 10);
}

async function init() {
  bank = JSON.parse(localStorage.getItem(EDITOR_KEY) || 'null')
    || await fetch('data/questions.json').then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    });

  assertBankShape(bank);
  renderSelects();
  renderChoiceInputs();
  bind();
  renderList();
  newQuestion({ restoreDraft: true });
}

function bind() {
  $('questionForm').addEventListener('submit', save);
  $('newBtn').onclick = () => newQuestion();
  $('deleteBtn').onclick = remove;
  $('duplicateBtn').onclick = duplicate;
  $('exportBtn').onclick = exportJson;
  $('importInput').onchange = importJson;
  $('resetEditorBtn').onclick = resetEditor;
  $('listSearch').oninput = renderList;
  $('subjectId').onchange = () => {
    renderChapters();
    onFormInput();
  };

  document.querySelectorAll('#questionForm input, #questionForm select, #questionForm textarea')
    .forEach((element) => element.addEventListener('input', onFormInput));

  document.querySelectorAll('[data-lang-tab]')
    .forEach((button) => button.onclick = () => switchLang(button.dataset.langTab));

  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      $('questionForm').requestSubmit();
    }
  });

  window.addEventListener('beforeunload', (event) => {
    if (!hasUnsavedChanges) return;
    event.preventDefault();
    event.returnValue = '';
  });
}

function onFormInput() {
  hasUnsavedChanges = true;
  updateDraftStatus('저장되지 않은 변경사항 · 자동 임시저장 중');
  preview();
  clearTimeout(draftTimer);
  draftTimer = setTimeout(saveDraft, 250);
}

function renderSelects() {
  $('subjectId').innerHTML = bank.subjects
    .map((subject) => `<option value="${h(subject.id)}">${h(subject.id)} · ${h(subject.name.ko)}</option>`)
    .join('');
  renderChapters();
}

function renderChapters(value) {
  const subjectId = $('subjectId').value || bank.subjects[0]?.id;
  const chapters = bank.chapters.filter((chapter) => chapter.subjectId === subjectId);
  $('chapterId').innerHTML = chapters
    .map((chapter) => `<option value="${h(chapter.id)}">${h(chapter.id)} · ${h(chapter.name.ko)}</option>`)
    .join('');

  const requested = value || $('chapterId').value;
  if (chapters.some((chapter) => chapter.id === requested)) {
    $('chapterId').value = requested;
  } else {
    $('chapterId').value = chapters[0]?.id || '';
  }
}

function renderChoiceInputs() {
  for (const lang of ['ko', 'en']) {
    $(`${lang}Choices`).innerHTML = ['A', 'B', 'C', 'D']
      .map((label, index) => `<label class="choice-row"><strong>${label}</strong><input id="${lang}Choice${index}" required></label>`)
      .join('');
  }
}

function value(id) {
  return $(id).value.trim();
}

function collect() {
  return {
    id: value('id'),
    bank: value('bank'),
    authority: value('authority'),
    subjectId: value('subjectId'),
    chapterId: value('chapterId'),
    learningObjective: value('learningObjective'),
    difficulty: Number(value('difficulty')),
    type: 'single-choice',
    status: value('status'),
    content: {
      ko: {
        question: value('koQuestion'),
        choices: [0, 1, 2, 3].map((index) => value(`koChoice${index}`)),
        explanation: value('koExplanation')
      },
      en: {
        question: value('enQuestion'),
        choices: [0, 1, 2, 3].map((index) => value(`enChoice${index}`)),
        explanation: value('enExplanation')
      }
    },
    answer: { correctChoice: Number(value('correctChoice')) },
    tags: value('tags').split(',').map((tag) => tag.trim()).filter(Boolean),
    source: { type: 'editor', reference: 'ALP v0.3 editor' },
    revision: {
      version: (bank.questions.find((question) => question.id === selectedId)?.revision?.version || 0) + 1,
      updatedAt: today()
    }
  };
}

function validate(question, { checkDuplicate = true } = {}) {
  const errors = [];
  if (!question.id) errors.push('문제 ID가 필요합니다.');
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(question.id)) {
    errors.push('문제 ID에는 영문, 숫자, 점, 밑줄, 하이픈만 사용할 수 있습니다.');
  }
  if (checkDuplicate && bank.questions.some((item) => item.id === question.id && item.id !== selectedId)) {
    errors.push('중복된 문제 ID입니다.');
  }
  if (!bank.subjects.some((item) => item.id === question.subjectId)) {
    errors.push('유효한 과목을 선택하세요.');
  }
  if (!bank.chapters.some((item) => item.id === question.chapterId && item.subjectId === question.subjectId)) {
    errors.push('과목에 맞는 챕터를 선택하세요.');
  }
  if (!Number.isInteger(question.difficulty) || question.difficulty < 1 || question.difficulty > 5) {
    errors.push('난이도는 1~5의 정수여야 합니다.');
  }
  if (![0, 1, 2, 3].includes(question.answer.correctChoice)) {
    errors.push('정답은 A~D 중 하나여야 합니다.');
  }
  for (const lang of ['ko', 'en']) {
    if (!question.content[lang].question) errors.push(`${lang.toUpperCase()} 문제를 입력하세요.`);
    if (question.content[lang].choices.length !== 4 || question.content[lang].choices.some((choice) => !choice)) {
      errors.push(`${lang.toUpperCase()} 선택지 4개를 입력하세요.`);
    }
    if (!question.content[lang].explanation) errors.push(`${lang.toUpperCase()} 해설을 입력하세요.`);
  }
  return errors;
}

function validateBank(data) {
  assertBankShape(data);
  const errors = [];
  const seen = new Set();

  const originalBank = bank;
  bank = data;

  data.questions.forEach((question, index) => {
    if (seen.has(question.id)) errors.push(`${index + 1}번째 문제: 중복 ID ${question.id}`);
    seen.add(question.id);
    validate(question, { checkDuplicate: false })
      .forEach((error) => errors.push(`${question.id || index + 1}: ${error}`));
  });

  bank = originalBank;

  return errors;
}

function save(event) {
  event.preventDefault();
  const question = collect();
  const errors = validate(question);
  showErrors(errors);
  if (errors.length) return;

  const index = bank.questions.findIndex((item) => item.id === selectedId);
  if (index >= 0) bank.questions[index] = question;
  else bank.questions.push(question);

  selectedId = question.id;
  persistBank();
  clearDraft();
  hasUnsavedChanges = false;
  updateDraftStatus(`저장됨 · revision ${question.revision.version}`);
  renderList();
  toast('문제를 저장했습니다.');
}

function load(question) {
  if (hasUnsavedChanges && !confirm('저장되지 않은 변경사항이 있습니다. 다른 문제를 열까요?')) return;

  selectedId = question.id || null;
  $('id').value = question.id || '';
  $('bank').value = question.bank || 'ATPL';
  $('authority').value = question.authority || 'ALP';
  $('subjectId').value = question.subjectId || bank.subjects[0]?.id || '';
  renderChapters(question.chapterId);
  $('learningObjective').value = question.learningObjective || '';
  $('difficulty').value = question.difficulty ?? 2;
  $('status').value = question.status || 'draft';
  $('tags').value = (question.tags || []).join(', ');
  $('correctChoice').value = question.answer?.correctChoice ?? 0;

  for (const lang of ['ko', 'en']) {
    $(`${lang}Question`).value = question.content?.[lang]?.question || '';
    $(`${lang}Explanation`).value = question.content?.[lang]?.explanation || '';
    const choices = question.content?.[lang]?.choices || ['', '', '', ''];
    choices.forEach((choice, index) => $(`${lang}Choice${index}`).value = choice || '');
  }

  $('formTitle').textContent = question.id || '새 문제';
  showErrors([]);
  hasUnsavedChanges = false;
  updateDraftStatus(question.id ? '저장된 문제' : '새 문제');
  preview();
  renderList();
}

function newQuestion({ restoreDraft = false } = {}) {
  if (hasUnsavedChanges && !confirm('저장되지 않은 변경사항을 버리고 새 문제를 만들까요?')) return;
  const draft = restoreDraft ? readDraft() : null;
  load(draft || blank());
  if (draft) {
    hasUnsavedChanges = true;
    updateDraftStatus('이전 자동 임시저장 복원됨');
    toast('저장되지 않았던 편집 내용을 복원했습니다.');
  } else {
    clearDraft();
  }
}

function remove() {
  if (!selectedId) return;
  if (!confirm(`${selectedId} 문제를 삭제할까요?`)) return;
  bank.questions = bank.questions.filter((question) => question.id !== selectedId);
  persistBank();
  clearDraft();
  hasUnsavedChanges = false;
  renderList();
  load(blank());
  toast('삭제했습니다.');
}

function duplicate() {
  const question = collect();
  const baseId = question.id ? `${question.id}-COPY` : '';
  question.id = nextAvailableId(baseId);
  question.revision = { version: 1, updatedAt: today() };
  selectedId = null;
  load(question);
  hasUnsavedChanges = true;
  saveDraft();
  $('formTitle').textContent = '복제된 새 문제';
}

function nextAvailableId(baseId) {
  if (!baseId || !bank.questions.some((question) => question.id === baseId)) return baseId;
  let suffix = 2;
  let candidate = `${baseId}-${suffix}`;
  while (bank.questions.some((question) => question.id === candidate)) {
    suffix += 1;
    candidate = `${baseId}-${suffix}`;
  }
  return candidate;
}

function renderList() {
  const search = $('listSearch').value.toLowerCase();
  const questions = bank.questions.filter((question) =>
    `${question.id} ${question.content.ko.question} ${question.content.en.question} ${(question.tags || []).join(' ')}`
      .toLowerCase()
      .includes(search)
  );

  $('questionList').innerHTML = questions.map((question) => `
    <button data-id="${h(question.id)}" class="${question.id === selectedId ? 'active' : ''}">
      <strong>${h(question.id)}</strong>
      <small>${h(question.content.ko.question.slice(0, 55))}</small>
    </button>`).join('');

  document.querySelectorAll('[data-id]').forEach((button) => {
    button.onclick = () => load(bank.questions.find((question) => question.id === button.dataset.id));
  });

  const active = bank.questions.filter((question) => question.status === 'active').length;
  const draft = bank.questions.filter((question) => question.status === 'draft').length;
  $('validationSummary').textContent = `총 ${bank.questions.length}문제 · active ${active} · draft ${draft} · 표시 ${questions.length}`;
}

function preview() {
  const question = collect();
  $('preview').innerHTML = `
    <p class="preview-question">${h(question.content.ko.question || '문제를 입력하세요.')}</p>
    ${question.content.ko.choices.map((choice, index) => `
      <div class="preview-choice ${index === question.answer.correctChoice ? 'correct' : ''}">
        <strong>${'ABCD'[index]}.</strong> ${h(choice || '선택지')}
      </div>`).join('')}
    <p class="tool-note">${h(question.content.ko.explanation || '해설 미리보기')}</p>`;
}

function showErrors(errors) {
  $('formErrors').classList.toggle('hidden', !errors.length);
  $('formErrors').innerHTML = errors.map((error) => `<div>• ${h(error)}</div>`).join('');
}

function persistBank() {
  bank.dataset = bank.dataset || {};
  bank.dataset.updatedAt = today();
  localStorage.setItem(EDITOR_KEY, JSON.stringify(bank));
}

function saveDraft() {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(collect()));
    updateDraftStatus('저장되지 않은 변경사항 · 브라우저에 임시저장됨');
  } catch (error) {
    console.error(error);
    updateDraftStatus('자동 임시저장 실패');
  }
}

function readDraft() {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
  } catch {
    localStorage.removeItem(DRAFT_KEY);
    return null;
  }
}

function clearDraft() {
  localStorage.removeItem(DRAFT_KEY);
}

function updateDraftStatus(message) {
  $('draftStatus').textContent = message;
}

function exportJson() {
  const errors = validateBank(bank);
  if (errors.length) {
    showErrors(errors.slice(0, 20));
    toast(`내보내기 중단: 데이터 오류 ${errors.length}건`);
    return;
  }

  const blob = new Blob([JSON.stringify(bank, null, 2)], { type: 'application/json' });
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(blob);
  anchor.download = 'questions.json';
  anchor.click();
  URL.revokeObjectURL(anchor.href);
  toast('검증을 통과한 questions.json을 내보냈습니다.');
}

async function importJson(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    const data = JSON.parse(await file.text());
    const errors = validateBank(data);
    if (errors.length) throw new Error(errors.slice(0, 10).join('\n'));
    bank = data;
    persistBank();
    clearDraft();
    hasUnsavedChanges = false;
    renderSelects();
    renderList();
    load(blank());
    toast('검증을 통과한 JSON을 가져왔습니다.');
  } catch (error) {
    console.error(error);
    toast('가져오기 실패: 올바른 ALP 문제은행 JSON인지 확인하세요.');
  } finally {
    event.target.value = '';
  }
}

function assertBankShape(data) {
  if (!data || !Array.isArray(data.questions) || !Array.isArray(data.subjects) || !Array.isArray(data.chapters)) {
    throw new Error('Invalid ALP question bank structure');
  }
}

function resetEditor() {
  if (!confirm('브라우저의 편집본과 자동 임시저장을 삭제하고 저장소 기본 JSON으로 되돌릴까요?')) return;
  localStorage.removeItem(EDITOR_KEY);
  clearDraft();
  hasUnsavedChanges = false;
  location.reload();
}

function switchLang(lang) {
  document.querySelectorAll('[data-lang-tab]').forEach((element) =>
    element.classList.toggle('active', element.dataset.langTab === lang));
  document.querySelectorAll('[data-lang-panel]').forEach((element) =>
    element.classList.toggle('hidden', element.dataset.langPanel !== lang));
}

function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('show');
  setTimeout(() => $('toast').classList.remove('show'), 1800);
}

init().catch((error) => {
  console.error(error);
  toast('문제은행을 불러오지 못했습니다.');
});
