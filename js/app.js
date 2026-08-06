import { QuestionEngine } from './question-engine.js';

'use strict';

const STORAGE_KEY = 'alp-v0.2-state';
const DEFAULT_STATE = {
  language: 'ko',
  mode: 'all',
  subject: 'all',
  chapter: 'all',
  difficulty: 'all',
  tag: 'all',
  query: '',
  sessionQuestionIds: [],
  currentIndex: 0,
  answers: {},
  wrongIds: [],
  favoriteIds: [],
  stats: { answered: 0, correct: 0 },
  updatedAt: null
};

const i18n = {
  ko: {
    studySettings: '학습 설정', subject: '과목', chapter: '챕터', difficulty: '난이도', tag: '태그', search: '문제 검색', allSubjects: '전체 과목', allDifficulties: '전체 난이도', allTags: '전체 태그', matched: '검색 결과', allChapters: '전체 챕터', allQuestions: '전체 문제', wrongOnly: '오답만', favorites: '즐겨찾기',
    startStudy: '학습 시작', resume: '이어풀기', learningStats: '학습 통계', answered: '풀이 수', correct: '정답 수', accuracy: '정답률',
    wrongSaved: '저장된 오답', favoriteCount: '즐겨찾기', dataManagement: '데이터 관리', backup: '학습기록 백업', restore: '학습기록 복원',
    printNotes: '오답노트 인쇄 / PDF', resetData: '학습기록 초기화', welcomeTitle: 'ATPL 학습을 시작하세요',
    welcomeBody: '챕터와 학습 모드를 선택한 후 학습 시작을 누르세요. 학습 진행 상황은 자동으로 저장됩니다.',
    checkAnswer: '정답 확인', showExplanation: '해설 보기', hideExplanation: '해설 닫기', previous: '이전', next: '다음',
    noQuestionsTitle: '해당 조건의 문제가 없습니다', noQuestionsBody: '다른 챕터 또는 학습 모드를 선택하세요.',
    correctResult: '정답입니다.', wrongResult: '오답입니다.', selectAnswer: '답안을 먼저 선택하세요.', savedFavorite: '즐겨찾기에 저장했습니다.',
    removedFavorite: '즐겨찾기에서 삭제했습니다.', noResume: '이어 풀 학습기록이 없습니다.', restored: '학습기록을 복원했습니다.',
    invalidBackup: '올바른 백업 파일이 아닙니다.', resetConfirm: '모든 학습기록을 초기화할까요?', resetDone: '학습기록을 초기화했습니다.',
    noWrongNotes: '인쇄할 오답이 없습니다.', completed: '마지막 문제입니다.', install: '앱 설치', questionLabel: '문제', answerLabel: '정답', explanationLabel: '해설'
  },
  en: {
    studySettings: 'Study Settings', subject: 'Subject', chapter: 'Chapter', difficulty: 'Difficulty', tag: 'Tag', search: 'Search Questions', allSubjects: 'All Subjects', allDifficulties: 'All Difficulties', allTags: 'All Tags', matched: 'Matched', allChapters: 'All Chapters', allQuestions: 'All Questions', wrongOnly: 'Wrong Only', favorites: 'Favorites',
    startStudy: 'Start Study', resume: 'Resume', learningStats: 'Learning Stats', answered: 'Answered', correct: 'Correct', accuracy: 'Accuracy',
    wrongSaved: 'Saved Wrong', favoriteCount: 'Favorites', dataManagement: 'Data Management', backup: 'Backup Records', restore: 'Restore Records',
    printNotes: 'Print / Save Wrong Notes as PDF', resetData: 'Reset Records', welcomeTitle: 'Start Your ATPL Study',
    welcomeBody: 'Choose a chapter and study mode, then press Start Study. Your progress is saved automatically.',
    checkAnswer: 'Check Answer', showExplanation: 'Show Explanation', hideExplanation: 'Hide Explanation', previous: 'Previous', next: 'Next',
    noQuestionsTitle: 'No Questions Found', noQuestionsBody: 'Choose another chapter or study mode.',
    correctResult: 'Correct.', wrongResult: 'Incorrect.', selectAnswer: 'Select an answer first.', savedFavorite: 'Added to favorites.',
    removedFavorite: 'Removed from favorites.', noResume: 'No saved session is available.', restored: 'Learning records restored.',
    invalidBackup: 'This is not a valid backup file.', resetConfirm: 'Reset all learning records?', resetDone: 'Learning records reset.',
    noWrongNotes: 'There are no wrong answers to print.', completed: 'This is the last question.', install: 'Install App', questionLabel: 'Question', answerLabel: 'Answer', explanationLabel: 'Explanation'
  }
};

let questions = [];
let engine = null;
let state = loadState();
let sessionQuestions = [];
let selectedChoice = null;
let checked = false;
let deferredPrompt = null;
let bankLanguageMode = 'bilingual';

const el = id => document.getElementById(id);

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('\"', '&quot;')
    .replaceAll("'", '&#039;');
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return { ...structuredClone(DEFAULT_STATE), ...saved, stats: { ...DEFAULT_STATE.stats, ...(saved?.stats || {}) } };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState() {
  state.updatedAt = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  updateStats();
}

async function init() {
  try {
    const response = await fetch('data/questions.json');
    if (!response.ok) throw new Error('Question data unavailable');
    const data = await response.json();
    bankLanguageMode = data.dataset?.languageMode || 'bilingual';
    if (bankLanguageMode === 'ko') state.language = 'ko';
    engine = new QuestionEngine(data);
    questions = engine.questions.map(q => ({
      ...q,
      chapter: q.chapterId,
      chapterName: engine.getChapter(q.chapterId).name,
      subjectName: engine.getSubject(q.subjectId).name,
      question: { en: q.content.en.question, ko: q.content.ko.question },
      choices: { en: q.content.en.choices, ko: q.content.ko.choices },
      explanation: { en: q.content.en.explanation, ko: q.content.ko.explanation },
      answer: q.answer.correctChoice
    }));
    if (engine.errors.length) console.warn('Question validation errors:', engine.errors);
  } catch (error) {
    showToast(location.protocol === 'file:'
      ? 'README 안내에 따라 로컬 서버로 실행하세요. (python -m http.server)'
      : error.message);
    return;
  }

  bindEvents();
  const languageToggle = el('langToggle');
  if (languageToggle && bankLanguageMode === 'ko') { languageToggle.classList.add('hidden'); languageToggle.setAttribute('aria-hidden', 'true'); }
  populateFilters();
  applyLanguage();
  updateStats();
  updateModeButtons();
  registerServiceWorker();
}

function bindEvents() {
  el('langToggle').addEventListener('click', () => {
    if (bankLanguageMode === 'ko') return;
    state.language = state.language === 'ko' ? 'en' : 'ko';
    saveState();
    populateFilters();
    applyLanguage();
    if (!el('quizView').classList.contains('hidden')) renderQuestion();
  });

  el('subjectSelect').addEventListener('change', event => { state.subject = event.target.value; state.chapter = 'all'; saveState(); populateFilters(); });
  el('chapterSelect').addEventListener('change', event => { state.chapter = event.target.value; saveState(); updateMatchCount(); });
  el('difficultySelect').addEventListener('change', event => { state.difficulty = event.target.value; saveState(); updateMatchCount(); });
  el('tagSelect').addEventListener('change', event => { state.tag = event.target.value; saveState(); updateMatchCount(); });
  el('searchInput').addEventListener('input', event => { state.query = event.target.value; saveState(); updateMatchCount(); });
  el('allModeBtn').addEventListener('click', () => setMode('all'));
  el('wrongModeBtn').addEventListener('click', () => setMode('wrong'));
  el('favoriteModeBtn').addEventListener('click', () => setMode('favorite'));
  el('startBtn').addEventListener('click', startSession);
  el('resumeBtn').addEventListener('click', resumeSession);
  el('checkBtn').addEventListener('click', checkAnswer);
  el('explanationBtn').addEventListener('click', toggleExplanation);
  el('prevBtn').addEventListener('click', () => navigate(-1));
  el('nextBtn').addEventListener('click', () => navigate(1));
  el('favoriteBtn').addEventListener('click', toggleFavorite);
  el('backupBtn').addEventListener('click', backupRecords);
  el('restoreInput').addEventListener('change', restoreRecords);
  el('printBtn').addEventListener('click', printWrongNotes);
  el('resetBtn').addEventListener('click', resetRecords);
  el('installBtn').addEventListener('click', installPwa);

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
    el('installBtn').classList.remove('hidden');
  });
}

function populateFilters() {
  const lang = state.language;
  const subjectSelect = el('subjectSelect');
  const subjects = [...engine.subjects.values()].sort((a, b) => (a.order || 0) - (b.order || 0));
  subjectSelect.innerHTML = `<option value="all">${i18n[lang].allSubjects}</option>` + subjects.map(item => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name[lang])}</option>`).join('');
  subjectSelect.value = subjects.some(item => item.id === state.subject) ? state.subject : 'all';
  state.subject = subjectSelect.value;

  const chapterSelect = el('chapterSelect');
  const chapters = [...engine.chapters.values()].filter(item => state.subject === 'all' || item.subjectId === state.subject).sort((a, b) => (a.order || 0) - (b.order || 0));
  chapterSelect.innerHTML = `<option value="all">${i18n[lang].allChapters}</option>` + chapters.map(item => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name[lang])}</option>`).join('');
  chapterSelect.value = chapters.some(item => item.id === state.chapter) ? state.chapter : 'all';
  state.chapter = chapterSelect.value;

  el('difficultySelect').innerHTML = `<option value="all">${i18n[lang].allDifficulties}</option>` + [1,2,3,4,5].map(level => `<option value="${level}">${'★'.repeat(level)}</option>`).join('');
  el('difficultySelect').value = String(state.difficulty);
  el('tagSelect').innerHTML = `<option value="all">${i18n[lang].allTags}</option>` + engine.getTags().map(tag => `<option value="${escapeHtml(tag)}">${escapeHtml(tag)}</option>`).join('');
  el('tagSelect').value = state.tag;
  el('searchInput').value = state.query;
  updateMatchCount();
}

function updateMatchCount() {
  if (!engine) return;
  el('matchCount').textContent = `${i18n[state.language].matched}: ${getFilteredQuestions().length}`;
}
function applyLanguage() {
  document.documentElement.lang = state.language;
  document.querySelectorAll('[data-i18n]').forEach(node => {
    node.textContent = i18n[state.language][node.dataset.i18n] || node.textContent;
  });
  el('installBtn').textContent = i18n[state.language].install;
  el('searchInput').placeholder = state.language === 'ko' ? 'ID, 문제, 태그' : 'ID, question, tag';
  updateMatchCount();
}

function setMode(mode) {
  state.mode = mode;
  saveState();
  updateModeButtons();
  updateMatchCount();
}

function updateModeButtons() {
  ['all', 'wrong', 'favorite'].forEach(mode => {
    const id = mode === 'all' ? 'allModeBtn' : mode === 'wrong' ? 'wrongModeBtn' : 'favoriteModeBtn';
    el(id).classList.toggle('active', state.mode === mode);
  });
}

function getFilteredQuestions() {
  const modeIds = state.mode === 'wrong' ? state.wrongIds : state.mode === 'favorite' ? state.favoriteIds : null;
  const validIds = engine.filter({ subjectId: state.subject, chapterId: state.chapter, difficulty: state.difficulty, tag: state.tag, query: state.query, ids: modeIds }).map(q => q.id);
  return questions.filter(q => validIds.includes(q.id));
}

function startSession() {
  sessionQuestions = getFilteredQuestions();
  if (!sessionQuestions.length) return showEmpty();
  state.sessionQuestionIds = sessionQuestions.map(q => q.id);
  state.currentIndex = 0;
  saveState();
  showQuiz();
  renderQuestion();
}

function resumeSession() {
  sessionQuestions = state.sessionQuestionIds.map(id => questions.find(q => q.id === id)).filter(Boolean);
  if (!sessionQuestions.length) return showToast(i18n[state.language].noResume);
  state.currentIndex = Math.min(state.currentIndex, sessionQuestions.length - 1);
  showQuiz();
  renderQuestion();
}

function showQuiz() {
  el('welcomeView').classList.add('hidden');
  el('emptyView').classList.add('hidden');
  el('quizView').classList.remove('hidden');
}

function showEmpty() {
  el('welcomeView').classList.add('hidden');
  el('quizView').classList.add('hidden');
  el('emptyView').classList.remove('hidden');
}

function currentQuestion() { return sessionQuestions[state.currentIndex]; }

function renderQuestion() {
  const q = currentQuestion();
  if (!q) return;
  const lang = state.language;
  const savedAnswer = state.answers[q.id];
  selectedChoice = Number.isInteger(savedAnswer?.selected) ? savedAnswer.selected : null;
  checked = Boolean(savedAnswer?.checked);

  el('subjectBadge').textContent = q.subjectName[lang];
  el('chapterBadge').textContent = q.chapterName[lang];
  el('difficultyBadge').textContent = '★'.repeat(q.difficulty);
  el('progressText').textContent = `${state.currentIndex + 1} / ${sessionQuestions.length}`;
  el('progressBar').style.width = `${((state.currentIndex + 1) / sessionQuestions.length) * 100}%`;
  el('questionText').textContent = q.question[lang];
  el('choices').innerHTML = q.choices[lang].map((choice, index) => `
    <button class="choice" type="button" data-index="${index}">
      <span class="choice-letter">${String.fromCharCode(65 + index)}</span><span>${escapeHtml(choice)}</span>
    </button>`).join('');

  document.querySelectorAll('.choice').forEach(button => button.addEventListener('click', () => selectChoice(Number(button.dataset.index))));
  el('favoriteBtn').classList.toggle('active', state.favoriteIds.includes(q.id));
  el('favoriteBtn').textContent = state.favoriteIds.includes(q.id) ? '★' : '☆';
  el('prevBtn').disabled = state.currentIndex === 0;
  el('nextBtn').textContent = state.currentIndex === sessionQuestions.length - 1 ? '✓' : i18n[lang].next;
  el('resultBox').className = 'result-box hidden';
  el('explanationBox').classList.add('hidden');
  el('explanationBtn').classList.add('hidden');
  el('explanationBtn').textContent = i18n[lang].showExplanation;

  if (selectedChoice !== null) markSelected();
  if (checked) showCheckedState(false);
}

function selectChoice(index) {
  if (checked) return;
  selectedChoice = index;
  markSelected();
}

function markSelected() {
  document.querySelectorAll('.choice').forEach((button, index) => button.classList.toggle('selected', index === selectedChoice));
}

function checkAnswer() {
  if (selectedChoice === null) return showToast(i18n[state.language].selectAnswer);
  const q = currentQuestion();
  const wasPreviouslyChecked = Boolean(state.answers[q.id]?.checked);
  const isCorrect = selectedChoice === q.answer;
  checked = true;
  state.answers[q.id] = { selected: selectedChoice, checked: true, correct: isCorrect, answeredAt: new Date().toISOString() };

  if (!wasPreviouslyChecked) {
    state.stats.answered += 1;
    if (isCorrect) state.stats.correct += 1;
  }

  if (isCorrect) state.wrongIds = state.wrongIds.filter(id => id !== q.id);
  else if (!state.wrongIds.includes(q.id)) state.wrongIds.push(q.id);
  saveState();
  showCheckedState(true);
}

function showCheckedState(announce) {
  const q = currentQuestion();
  const isCorrect = selectedChoice === q.answer;
  document.querySelectorAll('.choice').forEach((button, index) => {
    button.classList.remove('selected');
    if (index === q.answer) button.classList.add('correct');
    if (index === selectedChoice && !isCorrect) button.classList.add('incorrect');
    button.disabled = true;
  });
  const box = el('resultBox');
  box.className = `result-box ${isCorrect ? 'correct' : 'incorrect'}`;
  box.textContent = isCorrect ? i18n[state.language].correctResult : i18n[state.language].wrongResult;
  el('explanationBtn').classList.remove('hidden');
  if (announce) showToast(box.textContent);
}

function toggleExplanation() {
  const box = el('explanationBox');
  const hidden = box.classList.toggle('hidden');
  if (!hidden) box.textContent = currentQuestion().explanation[state.language];
  el('explanationBtn').textContent = hidden ? i18n[state.language].showExplanation : i18n[state.language].hideExplanation;
}

function navigate(delta) {
  const nextIndex = state.currentIndex + delta;
  if (nextIndex < 0) return;
  if (nextIndex >= sessionQuestions.length) return showToast(i18n[state.language].completed);
  state.currentIndex = nextIndex;
  saveState();
  renderQuestion();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleFavorite() {
  const id = currentQuestion().id;
  if (state.favoriteIds.includes(id)) {
    state.favoriteIds = state.favoriteIds.filter(item => item !== id);
    showToast(i18n[state.language].removedFavorite);
  } else {
    state.favoriteIds.push(id);
    showToast(i18n[state.language].savedFavorite);
  }
  saveState();
  renderQuestion();
}

function updateStats() {
  const answered = state.stats.answered || 0;
  const correct = state.stats.correct || 0;
  el('answeredStat').textContent = answered;
  el('correctStat').textContent = correct;
  el('accuracyStat').textContent = answered ? `${Math.round((correct / answered) * 100)}%` : '0%';
  el('wrongStat').textContent = state.wrongIds.length;
  el('favoriteStat').textContent = state.favoriteIds.length;
}

function backupRecords() {
  const payload = { app: 'Aviation Learning Platform', version: '0.2.0', exportedAt: new Date().toISOString(), state };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `alp-backup-${new Date().toISOString().slice(0,10)}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function restoreRecords(event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const payload = JSON.parse(await file.text());
    if (payload.app !== 'Aviation Learning Platform' || !payload.state) throw new Error();
    state = { ...structuredClone(DEFAULT_STATE), ...payload.state, stats: { ...DEFAULT_STATE.stats, ...(payload.state.stats || {}) } };
    saveState();
    populateFilters();
    applyLanguage();
    updateModeButtons();
    showToast(i18n[state.language].restored);
  } catch {
    showToast(i18n[state.language].invalidBackup);
  } finally {
    event.target.value = '';
  }
}

function printWrongNotes() {
  const wrongQuestions = state.wrongIds.map(id => questions.find(q => q.id === id)).filter(Boolean);
  if (!wrongQuestions.length) return showToast(i18n[state.language].noWrongNotes);
  const lang = state.language;
  el('printDate').textContent = new Date().toLocaleString(lang === 'ko' ? 'ko-KR' : 'en-US');
  el('printQuestions').innerHTML = wrongQuestions.map((q, index) => {
    const answer = state.answers[q.id];
    const selectedText = Number.isInteger(answer?.selected) ? q.choices[lang][answer.selected] : '-';
    return `<article class="print-item">
      <h2>${index + 1}. ${q.question[lang]}</h2>
      <p><strong>${i18n[lang].answerLabel}:</strong> ${String.fromCharCode(65 + q.answer)}. ${q.choices[lang][q.answer]}</p>
      <p><strong>Your answer:</strong> ${selectedText}</p>
      <p><strong>${i18n[lang].explanationLabel}:</strong> ${q.explanation[lang]}</p>
    </article>`;
  }).join('');
  window.print();
}

function resetRecords() {
  if (!confirm(i18n[state.language].resetConfirm)) return;
  const lang = state.language;
  state = structuredClone(DEFAULT_STATE);
  state.language = lang;
  saveState();
  populateFilters();
  updateModeButtons();
  el('quizView').classList.add('hidden');
  el('emptyView').classList.add('hidden');
  el('welcomeView').classList.remove('hidden');
  showToast(i18n[state.language].resetDone);
}

async function installPwa() {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  el('installBtn').classList.add('hidden');
}

function showToast(message) {
  const toast = el('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2300);
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(console.error);
  }
}

document.addEventListener('DOMContentLoaded', init);
