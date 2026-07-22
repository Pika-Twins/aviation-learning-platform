import { QuestionEngine } from './question-engine.js';
import { examStorageKeys } from './exam-session.js';
import { LearningEngine } from './learning-engine.js';
import { downloadUnifiedBackup, restoreUnifiedBackupFile, clearAllLearningRecords } from './storage-manager.js';
import { renderDashboardVisualizations } from './dashboard-visualizations.js';

const STUDY_KEY = 'alp-v0.2-state';
const SETTINGS_KEY = 'alp-dashboard-settings-v1';
const el = id => document.getElementById(id);
let currentEngine = null;
let currentQuestionMap = new Map();
let currentHistory = [];
let currentLearning = null;

function readJson(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
function escapeHtml(value = '') { return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;'); }
function dayKey(value) { const date=new Date(value); if(Number.isNaN(date.getTime())) return null; return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`; }
function percentage(correct,total){ return total ? Math.round((correct/total)*100) : 0; }
function masteryLabel(value){ return value < 30 ? '매우 취약' : value < 60 ? '복습 필요' : value < 80 ? '학습 중' : '숙달'; }

async function init() {
  const response = await fetch('data/questions.json');
  if (!response.ok) throw new Error('Question data unavailable');
  currentEngine = new QuestionEngine(await response.json());
  currentQuestionMap = new Map(currentEngine.questions.map(question => [question.id, question]));
  const study = readJson(STUDY_KEY,{answers:{},wrongIds:[],favoriteIds:[],stats:{answered:0,correct:0}});
  currentHistory = readJson(examStorageKeys.history,[]);
  currentLearning = new LearningEngine(localStorage);
  currentLearning.migrate({ studyState: study, examHistory: currentHistory });
  const settings={dailyGoal:30,...readJson(SETTINGS_KEY,{})};
  const analytics=buildAnalytics({questionMap:currentQuestionMap,records:currentLearning.all(),history:currentHistory});
  renderSummary(analytics,settings,currentLearning.summary(currentQuestionMap));
  renderDashboardVisualizations({ analytics, learning: currentLearning, engine: currentEngine });
  renderSubjects(analytics,currentEngine);
  renderChapters(analytics,currentEngine);
  renderHeatmap(analytics,settings);
  renderHistory(currentHistory);
  renderRecommendation(currentLearning);
  renderQuestionProgress(currentLearning);
  bindGoal(settings,analytics);
  bindDataControls();
  bindReviewDialog();
  registerServiceWorker();
}

function buildAnalytics({questionMap,records,history}) {
  const attempts=[];
  records.forEach(record => {
    if (!questionMap.has(record.questionId)) return;
    (record.history || []).forEach(item => attempts.push({ questionId:record.questionId, correct:Boolean(item.correct), at:item.at, source:item.mode }));
  });
  const subject=new Map(), chapter=new Map(), activity=new Map(); let correct=0;
  attempts.forEach(attempt=>{ const question=questionMap.get(attempt.questionId); if(attempt.correct) correct+=1; addStat(subject,question.subjectId,attempt.correct); addStat(chapter,question.chapterId,attempt.correct); const key=dayKey(attempt.at); if(key) activity.set(key,(activity.get(key)||0)+1); });
  const activityDates=[...activity.keys()].sort(); const today=dayKey(new Date());
  return {attempts,records,correct,total:attempts.length,subject,chapter,activity,todayCount:activity.get(today)||0,streak:calculateStreak(activityDates),latestExam:history[0]||null};
}
function addStat(map,id,correct){ const row=map.get(id)||{total:0,correct:0}; row.total+=1; if(correct) row.correct+=1; map.set(id,row); }
function calculateStreak(keys){ if(!keys.length) return 0; const set=new Set(keys); const cursor=new Date(); let streak=0; if(!set.has(dayKey(cursor))) cursor.setDate(cursor.getDate()-1); while(set.has(dayKey(cursor))){streak+=1;cursor.setDate(cursor.getDate()-1);} return streak; }

function renderSummary(analytics,settings,learningSummary){ const goalPercent=Math.min(100,percentage(analytics.todayCount,settings.dailyGoal)); el('goalPercent').textContent=`${goalPercent}%`; el('goalCount').textContent=`${analytics.todayCount} / ${settings.dailyGoal}`; el('goalRing').style.setProperty('--progress',`${goalPercent*3.6}deg`); el('totalAnswered').textContent=analytics.total; el('overallAccuracy').textContent=`${percentage(analytics.correct,analytics.total)}%`; el('overallCorrect').textContent=`${analytics.correct} correct`; el('averageMastery').textContent=`${learningSummary.averageMastery}%`; el('masteryCoverage').textContent=`${learningSummary.questionsSeen} questions seen`; el('streakDays').textContent=`${analytics.streak}일`; const latest=analytics.latestExam; el('latestExamScore').textContent=latest?`${latest.result.percentage}%`:'-'; el('latestExamStatus').textContent=latest?`${latest.result.passed?'PASS':'FAIL'} · ${formatDate(latest.submittedAt)}`:'No exam'; el('greeting').textContent=greeting(); }
function renderSubjects(analytics,engine){ const rows=[...analytics.subject.entries()].map(([id,stat])=>({id,...stat,score:percentage(stat.correct,stat.total),item:engine.getSubject(id)})).filter(row=>row.item).sort((a,b)=>b.total-a.total); el('subjectAnalytics').innerHTML=rows.length?rows.map(row=>`<div class="analytics-row"><div class="analytics-label"><strong>${escapeHtml(row.item.name.ko)}</strong><small>${row.correct} / ${row.total}</small></div><div class="bar-track"><div class="bar-fill" style="width:${row.score}%"></div></div><div class="analytics-score">${row.score}%</div></div>`).join(''):'<div class="empty-state">학습 기록이 쌓이면 과목별 분석이 표시됩니다.</div>'; }
function renderChapters(analytics,engine){ const rows=[...analytics.chapter.entries()].map(([id,stat])=>({id,...stat,score:percentage(stat.correct,stat.total),item:engine.getChapter(id)})).filter(row=>row.item&&row.total>0).sort((a,b)=>a.score-b.score||b.total-a.total).slice(0,6); el('chapterAnalytics').innerHTML=rows.length?rows.map(row=>`<article class="chapter-card"><strong>${escapeHtml(row.item.name.ko)}</strong><span>${row.correct} / ${row.total} 정답</span><div class="bar-track"><div class="bar-fill" style="width:${row.score}%"></div></div><b>${row.score}%</b><a href="adaptive.html?chapter=${encodeURIComponent(row.id)}">맞춤 복습</a></article>`).join(''):'<div class="empty-state">챕터별 분석 데이터가 아직 없습니다.</div>'; }
function renderHeatmap(analytics,settings){ const days=[]; for(let offset=13;offset>=0;offset-=1){const date=new Date();date.setDate(date.getDate()-offset);days.push(date);} el('activityHeatmap').innerHTML=days.map(date=>{const count=analytics.activity.get(dayKey(date))||0;const ratio=count/Math.max(1,settings.dailyGoal);const level=count===0?0:ratio<.34?1:ratio<.67?2:ratio<1?3:4;return `<div class="heat-day"><div class="heat-cell level-${level}" title="${dayKey(date)}: ${count}문제"></div><span>${date.getMonth()+1}/${date.getDate()}</span></div>`;}).join(''); }
function renderHistory(history){ el('examHistory').innerHTML=history.length?history.slice(0,8).map((record,index)=>`<button class="history-item history-button" type="button" data-history-index="${index}"><div><strong>${record.result.percentage}%</strong><small>${formatDate(record.submittedAt)} · ${record.result.correctCount}/${record.result.total}</small></div><span class="${record.result.passed?'status-pass':'status-fail'}">${record.result.passed?'PASS':'FAIL'}</span></button>`).join(''):'<div class="empty-state">완료한 모의시험이 없습니다.</div>'; document.querySelectorAll('[data-history-index]').forEach(button=>button.addEventListener('click',()=>openExamReview(Number(button.dataset.historyIndex)))); }
function renderRecommendation(learning){ const recommendation=learning.recommendations(currentQuestionMap,20)[0]; if(!recommendation){el('weakSubjectCard').innerHTML='<strong>첫 학습을 시작하세요</strong><p>문제를 풀면 취약 문제와 추천 학습 범위를 자동으로 계산합니다.</p>';el('recommendationText').textContent='오늘의 첫 문제부터 학습 루프를 시작해 보세요.';return;} const question=currentQuestionMap.get(recommendation.questionId); const subject=currentEngine.getSubject(question.subjectId); el('weakSubjectCard').innerHTML=`<span>우선 복습 문제</span><strong>${escapeHtml(subject?.name.ko||question.subjectId)}</strong><p>숙련도 ${recommendation.mastery}% · ${recommendation.wrong}회 오답</p>`;el('recommendationText').textContent=`최근 성과를 기준으로 ${recommendation.questionId} 문제를 먼저 복습하는 것이 좋습니다.`;el('recommendedStudyLink').href=`adaptive.html?subject=${encodeURIComponent(question.subjectId)}&count=10`; }
function renderQuestionProgress(learning){ const records=learning.recommendations(currentQuestionMap,8); el('questionProgress').innerHTML=records.length?records.map(record=>{const question=currentQuestionMap.get(record.questionId);const subject=currentEngine.getSubject(question.subjectId);const latest=record.history?.[0];return `<article class="question-progress-item"><div><span class="mastery-pill mastery-${record.mastery<30?'very-weak':record.mastery<60?'review':record.mastery<80?'learning':'mastered'}">${masteryLabel(record.mastery)}</span><strong>${escapeHtml(record.questionId)} · ${escapeHtml(subject?.name.ko||question.subjectId)}</strong><p>${escapeHtml(question.content.ko.question)}</p><small>${record.attempts}회 풀이 · ${record.wrong}회 오답 · 최근 ${latest?formatDateTime(latest.at):'기록 없음'}</small></div><div class="question-progress-score"><b>${record.mastery}%</b><a href="index.html?question=${encodeURIComponent(record.questionId)}">다시 학습</a></div></article>`;}).join(''):'<div class="empty-state">문제를 풀면 문제별 숙련도와 이력이 표시됩니다.</div>'; }

function bindGoal(settings,analytics){ const input=el('dailyGoalInput'); input.value=settings.dailyGoal; input.addEventListener('change',()=>{settings.dailyGoal=Math.min(500,Math.max(1,Number(input.value)||30));localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));renderSummary(analytics,settings,currentLearning.summary(currentQuestionMap));renderHeatmap(analytics,settings);showToast('일일 목표를 저장했습니다.');}); }
function bindDataControls(){ el('unifiedBackupBtn').addEventListener('click',()=>{downloadUnifiedBackup();showToast('전체 학습 기록을 백업했습니다.');}); el('unifiedRestoreInput').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{await restoreUnifiedBackupFile(file);showToast('전체 기록을 복원했습니다. 새로고침합니다.');setTimeout(()=>location.reload(),700);}catch(error){showToast(error.message);}finally{event.target.value='';}}); el('clearAllRecordsBtn').addEventListener('click',()=>{if(!confirm('학습, 시험, Dashboard 기록을 모두 초기화할까요?'))return;clearAllLearningRecords();showToast('전체 기록을 초기화했습니다.');setTimeout(()=>location.reload(),700);}); }
function bindReviewDialog(){ el('closeReviewBtn').addEventListener('click',()=>el('examReviewDialog').close()); }
function openExamReview(index){ const record=currentHistory[index]; if(!record)return; const subject=record.settings?.subjectId==='all'?'전체 과목':currentEngine.getSubject(record.settings?.subjectId)?.name.ko||record.settings?.subjectId; el('reviewDialogTitle').textContent=`${formatDate(record.submittedAt)} · ${record.result.percentage}%`; el('reviewDialogSummary').innerHTML=`<div><strong>${record.result.correctCount}/${record.result.total}</strong><span>정답</span></div><div><strong>${record.result.unansweredCount}</strong><span>미응답</span></div><div><strong>${Math.round(record.result.elapsedSeconds/60)}분</strong><span>소요 시간</span></div><div><strong>${escapeHtml(subject)}</strong><span>범위</span></div>`; el('reviewDialogQuestions').innerHTML=(record.result.rows||[]).map(row=>{const q=currentQuestionMap.get(row.questionId);if(!q)return'';const selected=row.selected===null?'미응답':`${String.fromCharCode(65+row.selected)}. ${q.content.ko.choices[row.selected]}`;const correct=`${String.fromCharCode(65+q.answer.correctChoice)}. ${q.content.ko.choices[q.answer.correctChoice]}`;return `<article class="review-question ${row.correct?'correct':'incorrect'}"><h3>${escapeHtml(q.content.ko.question)}</h3><p><b>내 답:</b> ${escapeHtml(selected)}</p><p><b>정답:</b> ${escapeHtml(correct)}</p><p><b>해설:</b> ${escapeHtml(q.content.ko.explanation)}</p><a href="index.html?question=${encodeURIComponent(q.id)}">이 문제 다시 학습</a></article>`;}).join('')||'<div class="empty-state">상세 기록이 없습니다.</div>'; el('examReviewDialog').showModal(); }

function greeting(){const hour=new Date().getHours();if(hour<12)return'GOOD MORNING';if(hour<18)return'GOOD AFTERNOON';return'GOOD EVENING';}
function formatDate(value){return new Date(value).toLocaleDateString('ko-KR',{month:'short',day:'numeric'});}
function formatDateTime(value){return new Date(value).toLocaleString('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});}
function showToast(message){const toast=el('toast');toast.textContent=message;toast.classList.add('show');clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toast.classList.remove('show'),2200);}
function registerServiceWorker(){if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(console.error);}
document.addEventListener('DOMContentLoaded',()=>init().catch(error=>showToast(error.message)));
