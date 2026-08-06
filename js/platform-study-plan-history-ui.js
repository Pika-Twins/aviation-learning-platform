import {loadQuestionBank,readContentMode} from './content-loader.js';
import {readPlatformLearningState} from './platform-learning-store.js';
import {buildStudyPlanHistoryReport} from './study-plan-history-engine.js';
import {mountMonthlyLearningReport} from './platform-monthly-learning-report-ui.js';
import {mountMonthlyLearningGoalForecast} from './platform-monthly-learning-goal-ui.js';

const SETTINGS_KEY='alp.platform.settings.v1';
const LEARNING_RECORDS_KEY='alp-learning-records-v1';
const $=id=>document.getElementById(id);
const readJson=(key,fallback={})=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}};
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const shortDate=value=>{const parts=String(value||'').split('-');return parts.length===3?`${Number(parts[1])}/${Number(parts[2])}`:String(value||'')};
const delta=value=>`${value>0?'+':''}${value}`;
let bank={};
let mounted=false;

function ensureStylesheet(){
  if(document.querySelector('link[data-study-plan-history]'))return;
  const link=document.createElement('link');link.rel='stylesheet';link.href='css/study-plan-history.css';link.dataset.studyPlanHistory='true';document.head.append(link);
}

function panelMarkup(){return `<section id="studyPlanHistoryPanel" class="panel study-plan-history-panel" aria-labelledby="studyPlanHistoryHeading">
  <div class="panel-head study-plan-history-head"><div><p class="eyebrow">PLAN HISTORY</p><h2 id="studyPlanHistoryHeading">주차별 계획 성과</h2><p class="study-plan-history-copy">새 계획으로 교체된 이전 계획의 결과를 보관하고 주차별 변화를 비교합니다.</p></div><a class="secondary-link" href="study-plan.html">주간 계획 관리</a></div>
  <div id="studyPlanHistoryEmpty" class="study-plan-history-empty hidden"><strong>아직 비교할 계획 이력이 없습니다.</strong><p>현재 계획을 완료한 뒤 새 계획을 생성하면 직전 결과가 자동으로 보관됩니다.</p></div>
  <div id="studyPlanHistoryContent" class="hidden">
    <div id="studyPlanHistoryKpis" class="study-plan-history-kpis"></div>
    <section id="studyPlanHistoryComparison" class="study-plan-history-comparison"></section>
    <div class="study-plan-history-grid"><section><div class="study-plan-history-section-head"><div><p class="eyebrow">WEEKLY TREND</p><h3>계획별 성과</h3></div><span id="studyPlanHistoryCount"></span></div><div id="studyPlanHistoryTimeline" class="study-plan-history-timeline"></div></section><section><div class="study-plan-history-section-head"><div><p class="eyebrow">CHAPTER TREND</p><h3>반복 취약 단원</h3></div></div><div id="studyPlanHistoryChapters" class="study-plan-history-chapters"></div></section></div>
  </div>
</section>`}

function renderKpis(report){
  const rows=[['비교 계획',`${report.summary.plans}개`],['평균 실행률',`${report.average.executionRate}%`],['평균 정답률',`${report.average.accuracy}%`],['목표 달성 계획',`${report.summary.successfulPlans}개`]];
  $('studyPlanHistoryKpis').innerHTML=rows.map(([label,value])=>`<article><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></article>`).join('');
}

function renderComparison(report){
  const node=$('studyPlanHistoryComparison'),comparison=report.comparison,current=report.entries[0],previous=report.entries[1];
  if(!comparison.available){node.innerHTML='<div><p class="eyebrow">WEEK-OVER-WEEK</p><strong>이전 계획이 추가되면 변화가 표시됩니다.</strong><span>현재 계획 결과는 다음 계획 생성 시 자동 보관됩니다.</span></div>';node.dataset.trend='insufficient';return;}
  node.dataset.trend=comparison.trend.id;
  node.innerHTML=`<div><p class="eyebrow">WEEK-OVER-WEEK</p><strong>${escapeHtml(comparison.trend.label)}</strong><span>${escapeHtml(shortDate(previous.range.startDate))} 계획 대비 ${escapeHtml(shortDate(current.range.startDate))} 계획</span></div><div class="study-plan-history-deltas"><span>실행률 <b>${delta(comparison.deltas.executionRate)}%p</b></span><span>정답률 <b>${delta(comparison.deltas.accuracy)}%p</b></span><span>완료율 <b>${delta(comparison.deltas.manualCompletionRate)}%p</b></span><span>남은 문제 <b>${delta(comparison.deltas.remainingItems)}개</b></span></div>`;
}

function renderTimeline(report){
  $('studyPlanHistoryCount').textContent=`현재 포함 ${report.summary.plans}개`;
  $('studyPlanHistoryTimeline').innerHTML=report.entries.slice(0,10).map((row,index)=>{
    const strategy=row.adaptation?.strategy?.label||'기본 계획',range=`${shortDate(row.range.startDate)} ~ ${shortDate(row.range.endDate)}`;
    return `<article class="study-plan-history-row${row.current?' current':''}"><div class="study-plan-history-index"><strong>${index+1}</strong><span>${row.current?'현재':'보관'}</span></div><div class="study-plan-history-main"><div><strong>${escapeHtml(range)}</strong><small>${escapeHtml(strategy)} · 하루 ${row.options.dailyQuestions}문제 · ${row.options.days}일</small></div><div class="study-plan-history-meters"><span>실행 <i><b style="width:${Math.min(100,row.summary.executionRate)}%"></b></i><em>${row.summary.executionRate}%</em></span><span>정답 <i><b style="width:${Math.min(100,row.summary.accuracy)}%"></b></i><em>${row.summary.accuracy}%</em></span></div></div><div class="study-plan-history-meta"><strong>${row.summary.remainingItems}개 남음</strong><small>활동 ${row.summary.activeDays}일 · 기한 경과 ${row.summary.overdueTasks}</small></div></article>`;
  }).join('');
}

function renderChapters(report){
  $('studyPlanHistoryChapters').innerHTML=report.chapterTrends.length?report.chapterTrends.map(row=>`<article><div><strong>${escapeHtml(row.chapter)}</strong><small>${escapeHtml(row.subject)} · ${row.occurrences}개 계획 등장</small></div><div class="study-plan-history-chapter-stats"><span>미실행 ${row.remaining}</span><span>정답률 ${row.accuracy}%</span>${row.occurrences>1?`<b data-direction="${row.accuracyDelta>0?'up':row.accuracyDelta<0?'down':'flat'}">${delta(row.accuracyDelta)}%p</b>`:''}</div><a href="index.html?mode=adaptive&chapter=${encodeURIComponent(row.chapterId)}">보완</a></article>`).join(''):'<p class="study-plan-history-placeholder">계획 이력이 쌓이면 반복 취약 단원이 표시됩니다.</p>';
}

function render(){
  const settings=readJson(SETTINGS_KEY,{}),report=buildStudyPlanHistoryReport({history:settings.weeklyStudyPlanHistory||[],currentPlan:settings.weeklyStudyPlan||{},state:readPlatformLearningState(localStorage),learningRecords:readJson(LEARNING_RECORDS_KEY,{}),bank,now:Date.now()});
  const empty=$('studyPlanHistoryEmpty'),content=$('studyPlanHistoryContent');
  empty.classList.toggle('hidden',!report.empty);content.classList.toggle('hidden',report.empty);
  if(report.empty)return;
  renderKpis(report);renderComparison(report);renderTimeline(report);renderChapters(report);
}

async function reload(){
  try{bank=await loadQuestionBank({mode:readContentMode(localStorage),storage:localStorage})}catch(error){console.warn('Study plan history bank unavailable:',error);bank={};}
  render();
}

export function mountStudyPlanHistoryAnalytics(){
  if(mounted)return;const view=document.getElementById('analyticsView');if(!view)return;
  mounted=true;ensureStylesheet();view.insertAdjacentHTML('beforeend',panelMarkup());
  document.querySelector('[data-view="analytics"]')?.addEventListener('click',render);
  window.addEventListener('hashchange',()=>{if(location.hash==='#analytics')render()});
  window.addEventListener('storage',event=>{if(!event.key||[SETTINGS_KEY,LEARNING_RECORDS_KEY,'alp.platform.state.v2','alp-v0.3-editor-bank','alp-content-mode-v1'].includes(event.key))reload()});
  reload();
  mountMonthlyLearningReport();
  mountMonthlyLearningGoalForecast();
}
