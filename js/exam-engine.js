import { QuestionEngine } from './question-engine.js';
import { ExamSession } from './exam-session.js';

const PASS_PERCENT = 70;
const el = id => document.getElementById(id);
let engine;
let questions = [];
let session = null;
let timerId = null;

function escapeHtml(value = '') {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
}

async function init() {
  const response = await fetch('data/questions.json');
  if (!response.ok) throw new Error('Question data unavailable');
  engine = new QuestionEngine(await response.json());
  questions = engine.questions;
  bindEvents();
  populateSetup();
  restoreDraft();
  registerServiceWorker();
}

function bindEvents() {
  el('examSubjectSelect').addEventListener('change', () => { populateChapters(); updateSetupSummary(); });
  el('examChapterSelect').addEventListener('change', updateSetupSummary);
  el('questionCountInput').addEventListener('input', updateSetupSummary);
  el('timeLimitInput').addEventListener('input', updateSetupSummary);
  el('startExamBtn').addEventListener('click', startExam);
  el('prevExamBtn').addEventListener('click', () => navigate(-1));
  el('nextExamBtn').addEventListener('click', () => navigate(1));
  el('skipExamBtn').addEventListener('click', skipQuestion);
  el('flagExamBtn').addEventListener('click', toggleFlag);
  el('finishExamBtn').addEventListener('click', () => confirmFinish(false));
  el('newExamBtn').addEventListener('click', resetToSetup);
  window.addEventListener('beforeunload', () => session?.save());
}

function populateSetup() {
  el('examSubjectSelect').innerHTML = '<option value="all">전체 과목</option>' + [...engine.subjects.values()].map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name.ko)} / ${escapeHtml(s.name.en)}</option>`).join('');
  populateChapters();
  updateSetupSummary();
}

function populateChapters() {
  const subjectId = el('examSubjectSelect').value;
  const chapters = [...engine.chapters.values()].filter(c => subjectId === 'all' || c.subjectId === subjectId);
  el('examChapterSelect').innerHTML = '<option value="all">전체 챕터</option>' + chapters.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name.ko)} / ${escapeHtml(c.name.en)}</option>`).join('');
}

function filteredQuestions() {
  return engine.filter({ subjectId: el('examSubjectSelect').value, chapterId: el('examChapterSelect').value });
}

function updateSetupSummary() {
  const available = filteredQuestions().length;
  const requested = Math.max(1, Number(el('questionCountInput').value) || 1);
  el('questionCountInput').max = String(Math.max(1, available));
  el('setupSummary').textContent = `사용 가능 문항: ${available}개 · 출제 문항: ${Math.min(requested, available)}개`;
}

function startExam() {
  const pool = filteredQuestions();
  if (!pool.length) return showToast('선택한 범위에 출제 가능한 문항이 없습니다.');
  const count = Math.min(Math.max(1, Number(el('questionCountInput').value) || 1), pool.length);
  const durationSeconds = Math.max(1, Number(el('timeLimitInput').value) || 1) * 60;
  const selected = shuffle(pool).slice(0, count);
  session = new ExamSession({ questions: selected, settings: { subjectId: el('examSubjectSelect').value, chapterId: el('examChapterSelect').value, count }, durationSeconds });
  session.save();
  showExam();
}

function restoreDraft() {
  const draft = ExamSession.load();
  if (!draft) return;
  session = draft;
  showToast('저장된 시험을 복원했습니다.');
  showExam();
}

function showExam() {
  el('setupView').classList.add('hidden');
  el('resultView').classList.add('hidden');
  el('examView').classList.remove('hidden');
  renderQuestion();
  startTimer();
}

function renderQuestion() {
  const q = session.currentQuestion();
  const selected = session.answers[q.id]?.selected;
  el('examProgressText').textContent = `${session.currentIndex + 1} / ${session.questions.length}`;
  el('examProgressBar').style.width = `${((session.currentIndex + 1) / session.questions.length) * 100}%`;
  el('examSubjectBadge').textContent = engine.getSubject(q.subjectId).name.ko;
  el('examChapterBadge').textContent = engine.getChapter(q.chapterId).name.ko;
  el('examQuestionText').textContent = q.content.ko.question;
  el('examChoices').innerHTML = q.content.ko.choices.map((choice, index) => `<button class="choice ${selected === index ? 'selected' : ''}" type="button" data-index="${index}"><span class="choice-letter">${String.fromCharCode(65 + index)}</span><span>${escapeHtml(choice)}</span></button>`).join('');
  document.querySelectorAll('#examChoices .choice').forEach(button => button.addEventListener('click', () => selectAnswer(Number(button.dataset.index))));
  el('prevExamBtn').disabled = session.currentIndex === 0;
  el('nextExamBtn').textContent = session.currentIndex === session.questions.length - 1 ? '마지막' : '다음';
  el('flagExamBtn').classList.toggle('active-flag', session.flagged.includes(q.id));
  renderNavigator();
  autoSave();
}

function selectAnswer(index) { session.answer(session.currentQuestion().id, index); renderQuestion(); }
function skipQuestion() { session.skip(); navigate(1); }
function toggleFlag() { session.toggleFlag(); renderQuestion(); }

function navigate(delta) {
  const next = session.currentIndex + delta;
  if (next < 0 || next >= session.questions.length) return;
  session.currentIndex = next;
  renderQuestion();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderNavigator() {
  el('navigator').innerHTML = session.questions.map((q, index) => {
    const status = session.answers[q.id] ? 'answered' : 'unanswered';
    const flagged = session.flagged.includes(q.id) ? ' flagged' : '';
    const current = index === session.currentIndex ? ' current' : '';
    return `<button class="nav-dot ${status}${flagged}${current}" type="button" data-index="${index}" aria-label="문항 ${index + 1}">${index + 1}</button>`;
  }).join('');
  document.querySelectorAll('.nav-dot').forEach(button => button.addEventListener('click', () => { session.currentIndex = Number(button.dataset.index); renderQuestion(); }));
}

function startTimer() {
  clearInterval(timerId);
  updateTimer();
  timerId = setInterval(updateTimer, 1000);
}

function updateTimer() {
  const remaining = session.remainingSeconds();
  const minutes = String(Math.floor(remaining / 60)).padStart(2, '0');
  const seconds = String(remaining % 60).padStart(2, '0');
  el('timer').textContent = `${minutes}:${seconds}`;
  el('timer').classList.toggle('danger', remaining <= 60);
  if (remaining === 0) confirmFinish(true);
}

function autoSave() {
  const savedAt = session.save();
  el('autosaveStatus').textContent = `자동 저장 ${new Date(savedAt).toLocaleTimeString('ko-KR')}`;
}

function confirmFinish(auto) {
  if (!auto && !confirm('시험을 종료하고 결과를 제출할까요?')) return;
  clearInterval(timerId);
  const results = session.submit();
  renderResults(results, auto);
  session.clear();
}

function renderResults(results, autoSubmitted) {
  el('examView').classList.add('hidden');
  el('setupView').classList.add('hidden');
  el('resultView').classList.remove('hidden');
  el('scoreGrid').innerHTML = [
    ['점수', `${results.correctCount} / ${results.total}`], ['백분율', `${results.percentage}%`], ['판정', results.passed ? 'PASS' : 'FAIL'], ['기준', `${PASS_PERCENT}% 이상`]
  ].map(([label, value]) => `<div class="score-card"><span>${label}</span><strong>${value}</strong></div>`).join('');
  if (autoSubmitted) showToast('시간이 종료되어 자동 제출되었습니다.');
  const wrongRows = results.rows.filter(row => !row.correct);
  el('wrongAnswers').innerHTML = wrongRows.length ? wrongRows.map(row => `<p>${row.index + 1}. ${escapeHtml(row.question.content.ko.question)}</p>`).join('') : '<p>오답이 없습니다.</p>';
  el('reviewList').innerHTML = results.rows.map(row => reviewTemplate(row)).join('');
}

function reviewTemplate(row) {
  const q = row.question;
  const user = row.selected === null ? '미응답' : `${String.fromCharCode(65 + row.selected)}. ${q.content.ko.choices[row.selected]}`;
  const correct = `${String.fromCharCode(65 + q.answer.correctChoice)}. ${q.content.ko.choices[q.answer.correctChoice]}`;
  return `<article class="review-item ${row.correct ? 'correct' : 'incorrect'}"><h4>${row.index + 1}. ${escapeHtml(q.content.ko.question)}</h4><p><strong>사용자 답안:</strong> ${escapeHtml(user)}</p><p><strong>정답:</strong> ${escapeHtml(correct)}</p><p><strong>해설:</strong> ${escapeHtml(q.content.ko.explanation)}</p></article>`;
}

function resetToSetup() { session = null; clearInterval(timerId); el('resultView').classList.add('hidden'); el('setupView').classList.remove('hidden'); updateSetupSummary(); }
function shuffle(items) { return [...items].sort(() => Math.random() - 0.5); }
function showToast(message) { const toast = el('toast'); toast.textContent = message; toast.classList.add('show'); clearTimeout(showToast.timer); showToast.timer = setTimeout(() => toast.classList.remove('show'), 2300); }
function registerServiceWorker() { if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(console.error); }

document.addEventListener('DOMContentLoaded', () => init().catch(error => showToast(error.message)));
