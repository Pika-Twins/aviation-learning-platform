import { createUnifiedBackup, downloadUnifiedBackup, normalizeBackup, restoreUnifiedBackup, clearAllLearningRecords } from './storage-manager.js';
import { LearningEngine } from './learning-engine.js';

const STUDY_KEY = 'alp-v0.2-state';
const EXAM_HISTORY_KEY = 'alp-exam-history-v1';
const el = id => document.getElementById(id);
const learningEngine = new LearningEngine(localStorage);
let previousStudyState = readJson(STUDY_KEY, {});

function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

function migrateExistingRecords() {
  learningEngine.migrate({
    studyState: readJson(STUDY_KEY, {}),
    examHistory: readJson(EXAM_HISTORY_KEY, [])
  });
}

function captureNewStudyAttempts(nextState) {
  const previousAnswers = previousStudyState?.answers || {};
  const nextAnswers = nextState?.answers || {};
  Object.entries(nextAnswers).forEach(([questionId, answer]) => {
    if (!answer?.checked || previousAnswers[questionId]?.checked) return;
    learningEngine.recordAttempt({
      questionId,
      correct: Boolean(answer.correct),
      mode: 'study',
      at: answer.answeredAt || new Date().toISOString(),
      selected: Number.isInteger(answer.selected) ? answer.selected : null
    });
  });
  previousStudyState = nextState;
}

function observeStudyStorage() {
  const originalSetItem = localStorage.setItem.bind(localStorage);
  localStorage.setItem = (key, value) => {
    originalSetItem(key, value);
    if (key !== STUDY_KEY) return;
    try { captureNewStudyAttempts(JSON.parse(value)); } catch { /* ignore malformed transient state */ }
  };
}

function waitForOptions(id, timeoutMs = 4000) {
  return new Promise(resolve => {
    const started = Date.now();
    const check = () => {
      const node = el(id);
      if (node && node.options.length) return resolve(node);
      if (Date.now() - started >= timeoutMs) return resolve(null);
      setTimeout(check, 40);
    };
    check();
  });
}

async function applyDeepLink() {
  const params = new URLSearchParams(location.search);
  const subject = params.get('subject');
  const chapter = params.get('chapter');
  const questionId = params.get('question');
  const mode = params.get('mode');
  const autoStart = params.get('start') !== '0' && Boolean(subject || chapter || questionId || mode);
  if (!autoStart) return;

  const subjectSelect = await waitForOptions('subjectSelect');
  if (!subjectSelect) return;

  if (subject && [...subjectSelect.options].some(option => option.value === subject)) {
    subjectSelect.value = subject;
    subjectSelect.dispatchEvent(new Event('change', { bubbles: true }));
  }

  const chapterSelect = await waitForOptions('chapterSelect');
  if (chapter && chapterSelect && [...chapterSelect.options].some(option => option.value === chapter)) {
    chapterSelect.value = chapter;
    chapterSelect.dispatchEvent(new Event('change', { bubbles: true }));
  }

  if (mode === 'wrong') el('wrongModeBtn')?.click();
  if (mode === 'favorite') el('favoriteModeBtn')?.click();
  if (mode === 'all') el('allModeBtn')?.click();

  if (questionId) {
    const input = el('searchInput');
    if (input) {
      input.value = questionId;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  el('startBtn')?.click();
}

function interceptDataControls() {
  el('backupBtn')?.addEventListener('click', event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    downloadUnifiedBackup(localStorage);
  }, true);

  el('restoreInput')?.addEventListener('change', async event => {
    event.stopImmediatePropagation();
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const normalized = normalizeBackup(JSON.parse(await file.text()));
      restoreUnifiedBackup({
        app: 'Aviation Learning Platform',
        format: 'alp-unified-backup',
        records: normalized
      }, localStorage);
      alert('학습·시험·설정 기록을 복원했습니다. 화면을 새로고침합니다.');
      location.reload();
    } catch {
      alert('올바른 ALP 백업 파일이 아닙니다.');
    } finally {
      event.target.value = '';
    }
  }, true);

  el('resetBtn')?.addEventListener('click', event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!confirm('학습 기록, 모의시험 기록과 Dashboard 설정을 모두 초기화할까요?')) return;
    clearAllLearningRecords(localStorage);
    location.reload();
  }, true);
}

migrateExistingRecords();
observeStudyStorage();

document.addEventListener('DOMContentLoaded', () => {
  interceptDataControls();
  applyDeepLink().catch(console.error);
});
