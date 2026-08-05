import {loadQuestionBank,readContentMode} from './content-loader.js';
import {readPlatformLearningState} from './platform-learning-store.js';
import {buildStudyPlanAnalytics} from './platform-study-plan-analytics.js';

const SETTINGS_KEY='alp.platform.settings.v1';
const LEARNING_RECORDS_KEY='alp-learning-records-v1';
const $=id=>document.getElementById(id);
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const readJson=(key,fallback={})=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}};
const shortDate=value=>{const [,month,day]=String(value||'').split('-');return month&&day?`${Number(month)}/${Number(day)}`:String(value||'')};
const statusLabel=status=>({verified:'실행 확인',partial:'일부 실행',missed:'미실행',manual:'완료 표시',pending:'대기'}[status]||status);
let bank={};
let mounted=false;

function ensureStylesheet(){
  if(document.querySelector('link[data-study-plan-analytics]'))return;
  const link=document.createElement('link');link.rel='stylesheet';link.href='css/study-plan-analytics.css';link.dataset.studyPlanAnalytics='true';document.head.append(link);
}

function panelMarkup(){return `<section id="studyPlanAnalyticsPanel" class="panel study-plan-analytics-panel" aria-labelledby="studyPlanAnalyticsHeading">
  <div class="panel-head study-plan-analytics-head"><div><p class="eyebrow">WEEKLY PLAN OUTCOMES</p><h2 id="studyPlanAnalyticsHeading">주간 계획 결과</h2><p id="studyPlanAnalyticsRange" class="study-plan-analytics-copy">저장된 계획과 실제 학습기록을 비교합니다.</p></div><div class="study-plan-analytics-actions"><span id="studyPlanAnalyticsStatus" class="study-plan-status" data-status="empty">계획 없음</span><a class="primary-link" href="study-plan.html">주간 계획 열기</a></div></div>
  <div id="studyPlanAnalyticsEmpty" class="study-plan-analytics-empty hidden"><strong id="studyPlanAnalyticsEmptyTitle">주간 학습계획이 없습니다.</strong><p id="studyPlanAnalyticsEmptyCopy">현재 학습기록으로 계획을 생성하면 실제 실행량과 성과를 비교할 수 있습니다.</p><a class="primary-link" href="study-plan.html">주간 계획 만들기</a></div>
  <div id="studyPlanAnalyticsContent" class="hidden">
    <div id="studyPlanAnalyticsKpis" class="study-plan-analytics-kpis" aria-label="주간 계획 결과 요약"></div>
    <section class="study-plan-outcome-callout"><div><p class="eyebrow">NEXT ACTION</p><strong id="studyPlanRecommendationTitle">다음 학습 추천</strong><span id="studyPlanRecommendationDetail"></span></div><a id="studyPlanRecommendationLink" class="secondary-link" href="study-plan.html">계획 확인</a></section>
    <section class="study-plan-results-section"><div class="study-plan-section-head"><div><p class="eyebrow">DAILY EXECUTION</p><h3>날짜별 계획 대비 실행량</h3></div><span id="studyPlanActiveDays">활동 0일</span></div><div id="studyPlanDailyResults" class="study-plan-daily-results"></div></section>
    <div class="study-plan-analytics-grid"><section class="study-plan-results-section"><div class="study-plan-section-head"><div><p class="eyebrow">TASK EVIDENCE</p><h3>작업별 실행 근거</h3></div><span id="studyPlanTaskCount">0개 작업</span></div><div id="studyPlanTaskResults" class="study-plan-task-results"></div></section><section class="study-plan-results-section"><div class="study-plan-section-head"><div><p class="eyebrow">CHAPTER GAPS</p><h3>미달·취약 단원</h3></div></div><div id="studyPlanChapterResults" class="study-plan-chapter-results"></div></section></div>
  </div>
</section>`}

function renderKpis(summary){
  const rows=[['완료 표시',`${summary.manualCompletionRate||0}%`,`${summary.completedTasks||0}/${summary.plannedTasks||0}개 작업`],['실제 실행',`${summary.executionRate||0}%`,`${summary.fulfilledItems||0}/${summary.plannedItems||0}개 목표`],['계획 정답률',`${summary.accuracy||0}%`,`${summary.correctItems||0}/${summary.gradedItems||0}개 정답`],['목표 달성일',`${summary.onTrackDays||0}일`,`활동 ${summary.activeDays||0}일`],['남은 학습량',`${summary.remainingItems||0}개`,`기한 경과 ${summary.overdueTasks||0}개 작업`]];
  $('studyPlanAnalyticsKpis').innerHTML=rows.map(([label,value,detail])=>`<article><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong><small>${escapeHtml(detail)}</small></article>`).join('');
}

function renderDays(result){
  $('studyPlanActiveDays').textContent=`활동 ${result.summary.activeDays}일 · 목표 달성 ${result.summary.onTrackDays}일`;
  $('studyPlanDailyResults').innerHTML=result.days.map(day=>`<article class="study-plan-day-result${day.onTrack?' on-track':''}"><div><strong>${escapeHtml(shortDate(day.date))}</strong><small>${escapeHtml(day.focus||'전체 범위')}</small></div><div class="study-plan-day-meter" title="계획 ${day.planned}개, 실행 ${day.actual}개"><i style="width:${Math.min(100,day.executionRate)}%"></i></div><span>${day.fulfilled}/${day.planned}</span><b>${day.executionRate}%</b></article>`).join('');
}

function renderTasks(result){
  $('studyPlanTaskCount').textContent=`${result.summary.plannedTasks}개 작업`;
  $('studyPlanTaskResults').innerHTML=result.tasks.length?result.tasks.map(row=>`<article class="study-plan-task-result" data-status="${escapeHtml(row.status)}"><div class="study-plan-task-result-head"><span>${escapeHtml(shortDate(row.date))}</span><strong>${escapeHtml(row.title)}</strong><em>${escapeHtml(statusLabel(row.status))}</em></div><p>${escapeHtml(row.detail)}</p><div class="study-plan-task-meta"><span>계획 ${row.planned}</span><span>실행 ${row.actual}</span>${row.graded?`<span>정답률 ${row.accuracy}%</span>`:''}${row.manualCompleted?'<span>완료 체크</span>':''}</div>${row.target?`<a href="${escapeHtml(row.target)}">이 작업 열기</a>`:''}</article>`).join(''):'<p class="study-plan-placeholder">분석할 계획 작업이 없습니다.</p>';
}

function renderChapters(result){
  $('studyPlanChapterResults').innerHTML=result.chapters.length?result.chapters.map(row=>`<article class="study-plan-chapter-result"><div><strong>${escapeHtml(row.chapter)}</strong><small>${escapeHtml(row.subject)} · 계획 ${row.planned}문제</small></div><div class="study-plan-chapter-meter"><i style="width:${row.executionRate}%"></i></div><span>${row.attempted}/${row.planned}</span><b>${row.attempted?`${row.accuracy}%`:'미실행'}</b><a href="index.html?mode=adaptive&chapter=${encodeURIComponent(row.chapterId)}" aria-label="${escapeHtml(row.chapter)} 보완 학습">보완</a></article>`).join(''):'<p class="study-plan-placeholder">문항이 지정된 계획 작업이 없습니다.</p>';
}

function render(){
  const settings=readJson(SETTINGS_KEY,{}),learningRecords=readJson(LEARNING_RECORDS_KEY,{}),result=buildStudyPlanAnalytics({plan:settings.weeklyStudyPlan||{},state:readPlatformLearningState(localStorage),learningRecords,bank,now:Date.now()});
  const empty=$('studyPlanAnalyticsEmpty'),content=$('studyPlanAnalyticsContent'),status=$('studyPlanAnalyticsStatus');
  status.textContent=result.status.label;status.dataset.status=result.status.id;
  if(!result.hasPlan||result.datasetMismatch){
    empty.classList.remove('hidden');content.classList.add('hidden');
    $('studyPlanAnalyticsEmptyTitle').textContent=result.datasetMismatch?'현재 문제은행과 계획이 다릅니다.':'주간 학습계획이 없습니다.';
    $('studyPlanAnalyticsEmptyCopy').textContent=result.status.detail;
    $('studyPlanAnalyticsRange').textContent='저장된 계획과 실제 학습기록을 비교합니다.';
    return;
  }
  empty.classList.add('hidden');content.classList.remove('hidden');
  $('studyPlanAnalyticsRange').textContent=`${result.range.startDate} ~ ${result.range.endDate} · ${result.status.detail}`;
  renderKpis(result.summary);renderDays(result);renderTasks(result);renderChapters(result);
  $('studyPlanRecommendationTitle').textContent=result.recommendation.label;
  $('studyPlanRecommendationDetail').textContent=result.recommendation.detail;
  $('studyPlanRecommendationLink').href=result.recommendation.href;
  $('studyPlanRecommendationLink').textContent=result.recommendation.label;
}

async function reloadBank(){
  try{bank=await loadQuestionBank({mode:readContentMode(localStorage),storage:localStorage})}catch(error){console.warn('Study plan analytics question bank unavailable:',error);bank={};}
  render();
}

export function mountStudyPlanAnalytics(){
  if(mounted)return;const view=document.getElementById('analyticsView');if(!view)return;
  mounted=true;ensureStylesheet();view.insertAdjacentHTML('beforeend',panelMarkup());
  document.querySelector('[data-view="analytics"]')?.addEventListener('click',render);
  window.addEventListener('hashchange',()=>{if(location.hash==='#analytics')render()});
  window.addEventListener('storage',event=>{if(!event.key||[SETTINGS_KEY,LEARNING_RECORDS_KEY,'alp.platform.state.v2','alp-v0.3-editor-bank','alp-content-mode-v1'].includes(event.key))reloadBank()});
  reloadBank();
}
