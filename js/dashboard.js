import { QuestionEngine } from './question-engine.js';
import { examStorageKeys } from './exam-session.js';

const STUDY_KEY = 'alp-v0.2-state';
const SETTINGS_KEY = 'alp-dashboard-settings-v1';
const el = id => document.getElementById(id);

function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

function escapeHtml(value = '') {
  return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
}

function dayKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}

function percentage(correct, total) { return total ? Math.round((correct / total) * 100) : 0; }

async function init() {
  const response = await fetch('data/questions.json');
  if (!response.ok) throw new Error('Question data unavailable');
  const engine = new QuestionEngine(await response.json());
  const questionMap = new Map(engine.questions.map(question => [question.id, question]));
  const study = readJson(STUDY_KEY, { answers:{}, wrongIds:[], favoriteIds:[], stats:{answered:0,correct:0} });
  const history = readJson(examStorageKeys.history, []);
  const settings = { dailyGoal:30, ...readJson(SETTINGS_KEY,{}) };

  const analytics = buildAnalytics({ engine, questionMap, study, history });
  renderSummary(analytics, settings);
  renderSubjects(analytics, engine);
  renderChapters(analytics, engine);
  renderHeatmap(analytics, settings);
  renderHistory(history);
  renderRecommendation(analytics, engine);
  bindGoal(settings, analytics);
  registerServiceWorker();
}

function buildAnalytics({ engine, questionMap, study, history }) {
  const attempts = [];
  Object.entries(study.answers || {}).forEach(([questionId, answer]) => {
    if (!answer?.checked || !questionMap.has(questionId)) return;
    attempts.push({ questionId, correct:Boolean(answer.correct), at:answer.answeredAt, source:'study' });
  });
  history.forEach(record => {
    (record.result?.rows || []).forEach(row => {
      if (!questionMap.has(row.questionId)) return;
      attempts.push({ questionId:row.questionId, correct:Boolean(row.correct), at:record.submittedAt, source:'exam' });
    });
  });

  const subject = new Map();
  const chapter = new Map();
  const activity = new Map();
  let correct = 0;
  attempts.forEach(attempt => {
    const question = questionMap.get(attempt.questionId);
    if (attempt.correct) correct += 1;
    addStat(subject, question.subjectId, attempt.correct);
    addStat(chapter, question.chapterId, attempt.correct);
    const key = dayKey(attempt.at);
    if (key) activity.set(key, (activity.get(key) || 0) + 1);
  });

  const activityDates = [...activity.keys()].sort();
  const today = dayKey(new Date());
  return {
    attempts,
    correct,
    total:attempts.length,
    subject,
    chapter,
    activity,
    todayCount:activity.get(today) || 0,
    streak:calculateStreak(activityDates),
    latestExam:history[0] || null
  };
}

function addStat(map, id, correct) {
  const row = map.get(id) || { total:0, correct:0 };
  row.total += 1;
  if (correct) row.correct += 1;
  map.set(id,row);
}

function calculateStreak(keys) {
  if (!keys.length) return 0;
  const set = new Set(keys);
  const cursor = new Date();
  let streak = 0;
  if (!set.has(dayKey(cursor))) cursor.setDate(cursor.getDate()-1);
  while (set.has(dayKey(cursor))) { streak += 1; cursor.setDate(cursor.getDate()-1); }
  return streak;
}

function renderSummary(analytics, settings) {
  const goalPercent = Math.min(100, percentage(analytics.todayCount, settings.dailyGoal));
  el('goalPercent').textContent = `${goalPercent}%`;
  el('goalCount').textContent = `${analytics.todayCount} / ${settings.dailyGoal}`;
  el('goalRing').style.setProperty('--progress', `${goalPercent * 3.6}deg`);
  el('totalAnswered').textContent = analytics.total;
  el('overallAccuracy').textContent = `${percentage(analytics.correct, analytics.total)}%`;
  el('overallCorrect').textContent = `${analytics.correct} correct`;
  el('streakDays').textContent = `${analytics.streak}일`;
  const latest = analytics.latestExam;
  el('latestExamScore').textContent = latest ? `${latest.result.percentage}%` : '-';
  el('latestExamStatus').textContent = latest ? `${latest.result.passed ? 'PASS' : 'FAIL'} · ${formatDate(latest.submittedAt)}` : 'No exam';
  el('greeting').textContent = greeting();
}

function renderSubjects(analytics, engine) {
  const rows = [...analytics.subject.entries()]
    .map(([id,stat]) => ({ id, ...stat, score:percentage(stat.correct,stat.total), item:engine.getSubject(id) }))
    .filter(row => row.item)
    .sort((a,b) => b.total-a.total);
  el('subjectAnalytics').innerHTML = rows.length ? rows.map(row => `
    <div class="analytics-row">
      <div class="analytics-label"><strong>${escapeHtml(row.item.name.ko)}</strong><small>${row.correct} / ${row.total}</small></div>
      <div class="bar-track"><div class="bar-fill" style="width:${row.score}%"></div></div>
      <div class="analytics-score">${row.score}%</div>
    </div>`).join('') : '<div class="empty-state">학습 기록이 쌓이면 과목별 분석이 표시됩니다.</div>';
}

function renderChapters(analytics, engine) {
  const rows = [...analytics.chapter.entries()]
    .map(([id,stat]) => ({ id, ...stat, score:percentage(stat.correct,stat.total), item:engine.getChapter(id) }))
    .filter(row => row.item && row.total > 0)
    .sort((a,b) => a.score-b.score || b.total-a.total)
    .slice(0,6);
  el('chapterAnalytics').innerHTML = rows.length ? rows.map(row => `
    <article class="chapter-card"><strong>${escapeHtml(row.item.name.ko)}</strong><span>${row.correct} / ${row.total} 정답</span><div class="bar-track"><div class="bar-fill" style="width:${row.score}%"></div></div><b>${row.score}%</b></article>`).join('') : '<div class="empty-state">챕터별 분석 데이터가 아직 없습니다.</div>';
}

function renderHeatmap(analytics, settings) {
  const days = [];
  for (let offset=13; offset>=0; offset-=1) { const date=new Date(); date.setDate(date.getDate()-offset); days.push(date); }
  el('activityHeatmap').innerHTML = days.map(date => {
    const count = analytics.activity.get(dayKey(date)) || 0;
    const ratio = count / Math.max(1, settings.dailyGoal);
    const level = count === 0 ? 0 : ratio < .34 ? 1 : ratio < .67 ? 2 : ratio < 1 ? 3 : 4;
    return `<div class="heat-day"><div class="heat-cell level-${level}" title="${dayKey(date)}: ${count}문제"></div><span>${date.getMonth()+1}/${date.getDate()}</span></div>`;
  }).join('');
}

function renderHistory(history) {
  el('examHistory').innerHTML = history.length ? history.slice(0,5).map(record => `
    <div class="history-item"><div><strong>${record.result.percentage}%</strong><small>${formatDate(record.submittedAt)} · ${record.result.correctCount}/${record.result.total}</small></div><span class="${record.result.passed ? 'status-pass':'status-fail'}">${record.result.passed ? 'PASS':'FAIL'}</span></div>`).join('') : '<div class="empty-state">완료한 모의시험이 없습니다.</div>';
}

function renderRecommendation(analytics, engine) {
  const weak = [...analytics.subject.entries()]
    .filter(([,stat]) => stat.total >= 1)
    .map(([id,stat]) => ({ id, ...stat, score:percentage(stat.correct,stat.total), item:engine.getSubject(id) }))
    .filter(row => row.item)
    .sort((a,b) => a.score-b.score || b.total-a.total)[0];
  if (!weak) {
    el('weakSubjectCard').innerHTML = '<strong>첫 학습을 시작하세요</strong><p>문제를 풀면 취약 과목과 추천 학습 범위를 자동으로 계산합니다.</p>';
    el('recommendationText').textContent = '오늘의 첫 문제부터 학습 루프를 시작해 보세요.';
    return;
  }
  el('weakSubjectCard').innerHTML = `<span>취약 과목</span><strong>${escapeHtml(weak.item.name.ko)}</strong><p>현재 정답률 ${weak.score}% · ${weak.total}문제 분석</p>`;
  el('recommendationText').textContent = `${weak.item.name.ko} 복습을 우선하면 전체 정답률을 가장 빠르게 높일 수 있습니다.`;
  el('recommendedStudyLink').href = `index.html?subject=${encodeURIComponent(weak.id)}`;
}

function bindGoal(settings, analytics) {
  const input = el('dailyGoalInput');
  input.value = settings.dailyGoal;
  input.addEventListener('change', () => {
    settings.dailyGoal = Math.min(500, Math.max(1, Number(input.value) || 30));
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    renderSummary(analytics,settings);
    renderHeatmap(analytics,settings);
    showToast('일일 목표를 저장했습니다.');
  });
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'GOOD MORNING';
  if (hour < 18) return 'GOOD AFTERNOON';
  return 'GOOD EVENING';
}

function formatDate(value) { return new Date(value).toLocaleDateString('ko-KR',{month:'short',day:'numeric'}); }
function showToast(message) { const toast=el('toast'); toast.textContent=message; toast.classList.add('show'); clearTimeout(showToast.timer); showToast.timer=setTimeout(()=>toast.classList.remove('show'),2200); }
function registerServiceWorker() { if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(console.error); }

document.addEventListener('DOMContentLoaded',()=>init().catch(error=>showToast(error.message)));
