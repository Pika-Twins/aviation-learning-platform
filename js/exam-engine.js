import { QuestionEngine } from './question-engine.js';
import { ExamSession } from './exam-session.js';
import { LearningEngine } from './learning-engine.js';
import { selectExamQuestions } from './exam-selection.js';

const $ = id => document.getElementById(id);
let engine;
let session = null;
let timerId = null;
let learning = null;

function escapeHtml(value = '') {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
}

function toast(message) {
  const node = $('toast');
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.remove('show'), 2200);
}

async function init() {
  const response = await fetch('data/questions.json');
  if (!response.ok) throw new Error('문제 데이터를 불러올 수 없습니다.');
  engine = new QuestionEngine(await response.json());
  learning = new LearningEngine(localStorage);
  bindEvents();
  populateSubjects();
  const restored = ExamSession.restore();
  if (restored) {
    session = restored;
    toast('진행 중이던 시험을 복원했습니다.');
    showExam();
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(console.error);
}

function bindEvents() {
  $('examSubject').addEventListener('change', () => { populateChapters(); updateSummary(); });
  $('examChapter').addEventListener('change', updateSummary);
  $('examMode').addEventListener('change', updateSummary);
  $('examCount').addEventListener('input', updateSummary);
  $('examMinutes').addEventListener('input', updateSummary);
  $('startExam').addEventListener('click', startExam);
  $('prevExam').addEventListener('click', () => move(-1));
  $('nextExam').addEventListener('click', () => move(1));
  $('clearExamAnswer').addEventListener('click', clearAnswer);
  $('flagExam').addEventListener('click', toggleFlag);
  $('finishExam').addEventListener('click', () => finishExam('manual'));
  $('newExam').addEventListener('click', resetExam);
  window.addEventListener('beforeunload', () => {
    if (session?.status === 'active') session.save();
  });
}

function populateSubjects() {
  $('examSubject').innerHTML = '<option value="all">전체 과목</option>' + [...engine.subjects.values()]
    .map(subject => `<option value="${escapeHtml(subject.id)}">${escapeHtml(subject.name.ko)} / ${escapeHtml(subject.name.en)}</option>`).join('');
  populateChapters();
  updateSummary();
}

function populateChapters() {
  const subjectId = $('examSubject').value;
  const chapters = [...engine.chapters.values()].filter(chapter => subjectId === 'all' || chapter.subjectId === subjectId);
  $('examChapter').innerHTML = '<option value="all">전체 챕터</option>' + chapters
    .map(chapter => `<option value="${escapeHtml(chapter.id)}">${escapeHtml(chapter.name.ko)} / ${escapeHtml(chapter.name.en)}</option>`).join('');
}

function pool() {
  return engine.filter({ subjectId: $('examSubject').value, chapterId: $('examChapter').value });
}

function updateSummary() {
  const available = pool().length;
  const requested = Math.max(1, Number($('examCount').value) || 1);
  const weakCount = pool().filter(question => learning?.get(question.id).attempts > 0 && learning.get(question.id).mastery < 60).length;
  $('examCount').max = String(Math.max(1, available));
  const modeText = $('examMode').value === 'weak' ? `취약 기록 ${weakCount}문항 우선` : '전체 범위 무작위';
  $('setupSummary').textContent = `사용 가능 ${available}문항 · 출제 ${Math.min(requested, available)}문항 · ${modeText}`;
}

function startExam() {
  const questions = pool();
  if (!questions.length) return toast('선택한 범위에 문제가 없습니다.');
  const count = Math.min(Math.max(1, Number($('examCount').value) || 1), questions.length);
  const minutes = Math.max(1, Number($('examMinutes').value) || 1);
  const mode = $('examMode').value;
  const selectedQuestions = selectExamQuestions({
    questions,
    count,
    mode,
    learningRecords: learning.all()
  });
  session = new ExamSession({
    questions: selectedQuestions,
    settings: { subjectId: $('examSubject').value, chapterId: $('examChapter').value, passPercent: 70, selectionMode: mode },
    durationSeconds: minutes * 60
  });
  session.save();
  showExam();
}

function showExam() {
  $('setupView').classList.add('hidden');
  $('resultView').classList.add('hidden');
  $('examView').classList.remove('hidden');
  renderQuestion();
  startTimer();
}

function renderQuestion() {
  const question = session.currentQuestion();
  const selected = session.answers[question.id]?.selected;
  $('examProgress').textContent = `${session.currentIndex + 1} / ${session.questions.length}`;
  $('examProgressBar').style.width = `${((session.currentIndex + 1) / session.questions.length) * 100}%`;
  $('examSubjectBadge').textContent = engine.getSubject(question.subjectId)?.name.ko ?? question.subjectId;
  $('examChapterBadge').textContent = engine.getChapter(question.chapterId)?.name.ko ?? question.chapterId;
  $('examQuestion').textContent = question.content.ko.question;
  $('examChoices').innerHTML = question.content.ko.choices.map((choice, index) => `<button class="choice ${selected === index ? 'selected' : ''}" type="button" data-choice="${index}"><span class="choice-letter">${String.fromCharCode(65 + index)}</span><span>${escapeHtml(choice)}</span></button>`).join('');
  document.querySelectorAll('[data-choice]').forEach(button => button.addEventListener('click', () => {
    session.answer(question.id, Number(button.dataset.choice));
    session.save();
    renderQuestion();
  }));
  $('prevExam').disabled = session.currentIndex === 0;
  $('nextExam').disabled = session.currentIndex === session.questions.length - 1;
  $('flagExam').classList.toggle('active-flag', session.flagged.includes(question.id));
  renderNavigator();
  const savedAt = session.save();
  $('saveStatus').textContent = savedAt ? `자동 저장 ${new Date(savedAt).toLocaleTimeString('ko-KR')}` : '';
}

function renderNavigator() {
  $('examNavigator').innerHTML = session.questions.map((question, index) => {
    const classes = ['nav-dot'];
    if (session.answers[question.id]) classes.push('answered');
    if (session.flagged.includes(question.id)) classes.push('flagged');
    if (index === session.currentIndex) classes.push('current');
    return `<button type="button" class="${classes.join(' ')}" data-nav="${index}">${index + 1}</button>`;
  }).join('');
  document.querySelectorAll('[data-nav]').forEach(button => button.addEventListener('click', () => {
    session.currentIndex = Number(button.dataset.nav);
    renderQuestion();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
}

function move(delta) {
  const next = session.currentIndex + delta;
  if (next < 0 || next >= session.questions.length) return;
  session.currentIndex = next;
  renderQuestion();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function clearAnswer() {
  session.clearAnswer(session.currentQuestion().id);
  renderQuestion();
}

function toggleFlag() {
  session.toggleFlag(session.currentQuestion().id);
  renderQuestion();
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
  $('examTimer').textContent = `${minutes}:${seconds}`;
  $('examTimer').classList.toggle('danger', remaining <= 60);
  if (remaining === 0) finishExam('time-expired', true);
}

function finishExam(reason, skipConfirm = false) {
  if (!session || session.status !== 'active') return;
  if (!skipConfirm && !confirm('시험을 종료하고 제출할까요?')) return;
  clearInterval(timerId);
  const record = session.submit({ reason });
  renderResults(record);
  session = null;
  if (reason === 'time-expired') toast('시간이 종료되어 자동 제출되었습니다.');
}

function renderResults(record) {
  const { result } = record;
  $('examView').classList.add('hidden');
  $('setupView').classList.add('hidden');
  $('resultView').classList.remove('hidden');
  $('scoreGrid').innerHTML = [
    ['점수', `${result.correctCount} / ${result.total}`],
    ['정답률', `${result.percentage}%`],
    ['판정', result.passed ? 'PASS' : 'FAIL'],
    ['소요 시간', `${Math.floor(result.elapsedSeconds / 60)}분 ${result.elapsedSeconds % 60}초`]
  ].map(([label, value]) => `<div class="score-card"><span>${label}</span><strong>${value}</strong></div>`).join('');

  const questionsById = new Map(engine.questions.map(question => [question.id, question]));
  const rows = result.rows.map(row => ({ ...row, question: questionsById.get(row.questionId) }));
  $('wrongList').innerHTML = rows.filter(row => !row.correct).map(reviewTemplate).join('') || '<p>오답이 없습니다.</p>';
  $('reviewList').innerHTML = rows.map(reviewTemplate).join('');
}

function reviewTemplate(row) {
  const question = row.question;
  if (!question) return '';
  const selectedText = row.selected === null ? '미응답' : `${String.fromCharCode(65 + row.selected)}. ${question.content.ko.choices[row.selected]}`;
  const correctText = `${String.fromCharCode(65 + row.correctChoice)}. ${question.content.ko.choices[row.correctChoice]}`;
  return `<article class="review-item ${row.correct ? 'correct' : 'incorrect'}"><h4>${row.index + 1}. ${escapeHtml(question.content.ko.question)}</h4><p><strong>내 답:</strong> ${escapeHtml(selectedText)}</p><p><strong>정답:</strong> ${escapeHtml(correctText)}</p><p><strong>해설:</strong> ${escapeHtml(question.content.ko.explanation)}</p></article>`;
}

function resetExam() {
  clearInterval(timerId);
  session = null;
  $('resultView').classList.add('hidden');
  $('examView').classList.add('hidden');
  $('setupView').classList.remove('hidden');
  updateSummary();
}

document.addEventListener('DOMContentLoaded', () => init().catch(error => toast(error.message)));
