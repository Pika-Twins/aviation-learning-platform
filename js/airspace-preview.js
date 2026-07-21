import { LearningEngine } from './learning-engine.js';
import { renderMediaAsset } from './media-viewer.js';
import {
  loadGoldenStudyState,
  saveGoldenStudyState,
  setGoldenAnswer,
  toggleGoldenFavorite
} from './golden-study-state.js';

const DATASETS = [
  'data/golden/gleim-atp-su6-airspace-review-01.json',
  'data/golden/gleim-atp-su6-airspace-review-02.json',
  'data/golden/gleim-atp-su6-airspace-review-03.json',
  'data/golden/gleim-atp-su6-airspace-review-04a.json',
  'data/golden/gleim-atp-su6-airspace-review-04b.json'
];
const el = id => document.getElementById(id);
const learningEngine = new LearningEngine();
let questions = [];
let mediaAssets = [];
let state;
let currentIndex = 0;
let selectedChoice = null;
let checked = false;

async function init() {
  try {
    const [datasets, media] = await Promise.all([
      Promise.all(DATASETS.map(async path => {
        const response = await fetch(path);
        if (!response.ok) throw new Error(`Unable to load ${path}`);
        return response.json();
      })),
      fetch('data/media-assets.json').then(response => {
        if (!response.ok) throw new Error('Unable to load media registry');
        return response.json();
      })
    ]);
    questions = datasets.flatMap(item => item.questions || [])
      .sort((a, b) => Number(a.source?.originalNumber || 0) - Number(b.source?.originalNumber || 0));
    mediaAssets = media.assets || [];
    state = loadGoldenStudyState(localStorage, questions.map(question => question.id));
    currentIndex = state.currentIndex;
    populateQuestionSelect();
    bindEvents();
    render();
    updateSummary();
  } catch (error) {
    el('datasetStatus').textContent = `로드 실패: ${error.message}`;
  }
}

function bindEvents() {
  el('questionSelect').addEventListener('change', event => {
    currentIndex = Number(event.target.value);
    persistPosition();
    restoreAnswer();
    render();
  });
  el('languageSelect').addEventListener('change', render);
  el('prevQuestionBtn').addEventListener('click', () => navigate(-1));
  el('nextQuestionBtn').addEventListener('click', () => navigate(1));
  el('checkAnswerBtn').addEventListener('click', checkAnswer);
  el('favoriteQuestionBtn').addEventListener('click', toggleFavorite);
  el('wrongOnlyBtn').addEventListener('click', openWrongQuestion);
  el('toggleDetailBtn').addEventListener('click', () => {
    const hidden = el('detailPanel').classList.toggle('hidden');
    el('toggleDetailBtn').textContent = hidden ? '해설 보기' : '해설 닫기';
  });
}

function populateQuestionSelect() {
  el('questionSelect').innerHTML = questions.map((q, index) =>
    `<option value="${index}">${escapeHtml(q.id)} — Q${escapeHtml(q.source?.originalNumber || index + 1)}</option>`
  ).join('');
}

function currentQuestion() {
  return questions[currentIndex];
}

function render() {
  const q = currentQuestion();
  if (!q) return;
  const lang = el('languageSelect').value;
  const content = q.content?.[lang] || q.content?.en;
  const saved = state.answers[q.id];
  selectedChoice = Number.isInteger(saved?.selected) ? saved.selected : null;
  checked = Boolean(saved?.checked);

  el('questionSelect').value = String(currentIndex);
  el('questionId').textContent = q.id;
  el('reviewState').textContent = q.pedagogy?.reviewState || q.review?.status || 'draft';
  el('difficulty').textContent = '★'.repeat(Number(q.difficulty || 1));
  el('questionText').textContent = content?.question || '';
  el('choices').innerHTML = (content?.choices || []).map((choice, index) =>
    `<button class="choice" type="button" data-index="${index}"><span class="choice-letter">${String.fromCharCode(65 + index)}</span><span>${escapeHtml(choice)}</span></button>`
  ).join('');
  el('choices').querySelectorAll('.choice').forEach(button =>
    button.addEventListener('click', () => selectChoice(Number(button.dataset.index)))
  );
  el('explanation').textContent = content?.explanation || '';
  el('easyExplanation').textContent = q.pedagogy?.easyExplanation?.[lang] || q.pedagogy?.easyExplanation?.en || '';
  el('sourceReference').textContent = [q.source?.reference, q.source?.publisher, q.source?.edition, `Q${q.source?.originalNumber || ''}`].filter(Boolean).join(' · ');
  el('terminologyLinks').innerHTML = (q.terminology || []).map(term =>
    `<a class="term-link" href="glossary.html?term=${encodeURIComponent(term)}"><span>${escapeHtml(term)}</span></a>`
  ).join('') || '<span>연결된 용어 없음</span>';
  const mediaRef = (q.media || [])[0];
  const asset = mediaAssets.find(item => item.id === mediaRef?.assetId);
  renderMediaAsset(el('mediaRegion'), asset, { language: lang });
  el('answerResult').className = 'result-box hidden';
  el('detailPanel').classList.add('hidden');
  el('toggleDetailBtn').textContent = '해설 보기';
  el('prevQuestionBtn').disabled = currentIndex === 0;
  el('nextQuestionBtn').disabled = currentIndex === questions.length - 1;
  el('favoriteQuestionBtn').textContent = state.favoriteIds.includes(q.id) ? '★ 즐겨찾기' : '☆ 즐겨찾기';
  el('favoriteQuestionBtn').classList.toggle('active', state.favoriteIds.includes(q.id));

  if (selectedChoice !== null) markSelected();
  if (checked) showCheckedState();
  updateSummary();
}

function selectChoice(index) {
  if (checked) return;
  selectedChoice = index;
  markSelected();
}

function markSelected() {
  el('choices').querySelectorAll('.choice').forEach((button, index) =>
    button.classList.toggle('selected', index === selectedChoice)
  );
}

function checkAnswer() {
  if (selectedChoice === null) return;
  const q = currentQuestion();
  const correctChoice = q.answer?.correctChoice;
  const isCorrect = selectedChoice === correctChoice;
  const wasChecked = Boolean(state.answers[q.id]?.checked);
  checked = true;
  state = setGoldenAnswer(state, q.id, {
    selected: selectedChoice,
    checked: true,
    correct: isCorrect,
    answeredAt: new Date().toISOString()
  });
  state.currentIndex = currentIndex;
  state = saveGoldenStudyState(state);
  if (!wasChecked) {
    learningEngine.recordAttempt({
      questionId: q.id,
      correct: isCorrect,
      mode: 'study',
      selected: selectedChoice,
      correctChoice
    });
  }
  showCheckedState();
  updateSummary();
}

function showCheckedState() {
  const q = currentQuestion();
  const correct = q.answer?.correctChoice;
  const isCorrect = selectedChoice === correct;
  el('choices').querySelectorAll('.choice').forEach((button, index) => {
    button.classList.remove('selected');
    if (index === correct) button.classList.add('correct');
    if (index === selectedChoice && !isCorrect) button.classList.add('incorrect');
    button.disabled = true;
  });
  const result = el('answerResult');
  result.className = `result-box ${isCorrect ? 'correct' : 'incorrect'}`;
  result.textContent = isCorrect ? '정답입니다.' : '오답입니다.';
}

function toggleFavorite() {
  const q = currentQuestion();
  state = toggleGoldenFavorite(state, q.id);
  state.currentIndex = currentIndex;
  state = saveGoldenStudyState(state);
  render();
}

function openWrongQuestion() {
  const nextWrong = state.wrongIds
    .map(id => questions.findIndex(question => question.id === id))
    .find(index => index >= 0 && index !== currentIndex);
  if (nextWrong === undefined) return;
  currentIndex = nextWrong;
  persistPosition();
  render();
}

function navigate(delta) {
  const next = currentIndex + delta;
  if (next < 0 || next >= questions.length) return;
  currentIndex = next;
  persistPosition();
  render();
}

function restoreAnswer() {
  const saved = state.answers[currentQuestion()?.id];
  selectedChoice = Number.isInteger(saved?.selected) ? saved.selected : null;
  checked = Boolean(saved?.checked);
}

function persistPosition() {
  state.currentIndex = currentIndex;
  state = saveGoldenStudyState(state);
}

function updateSummary() {
  if (!state) return;
  const answered = Object.values(state.answers).filter(answer => answer.checked).length;
  const correct = Object.values(state.answers).filter(answer => answer.checked && answer.correct).length;
  const accuracy = answered ? Math.round((correct / answered) * 100) : 0;
  el('datasetStatus').textContent = [
    `Golden Airspace ${questions.length}문제`,
    `풀이 ${answered} · 정답률 ${accuracy}%`,
    `오답 ${state.wrongIds.length} · 즐겨찾기 ${state.favoriteIds.length}`,
    '상태: content-complete / reference-review-pending'
  ].join('\n');
  el('wrongOnlyBtn').disabled = state.wrongIds.length === 0;
}

function escapeHtml(value = '') {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
}

init();
