import {loadQuestionBank,readContentMode} from './content-loader.js';
import {readPlatformLearningState} from './platform-learning-store.js';
import {buildMonthlyLearningReport} from './monthly-learning-report-engine.js';
import {applyMonthlyReportPrintState,buildMonthlyReportPrintMetadata,clearMonthlyReportPrintState} from './monthly-learning-report-print.js';

const SETTINGS_KEY='alp.platform.settings.v1';
const LEARNING_RECORDS_KEY='alp-learning-records-v1';
const EXAM_HISTORY_KEY='alp-exam-history-v1';
const $=id=>document.getElementById(id);
const readJson=(key,fallback={})=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}};
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const signed=(value,suffix='')=>`${value>0?'+':''}${value}${suffix}`;
let bank={};
let mounted=false;
let currentReport=null;
let printState=null;
let printRequested=false;

function ensureStylesheet(){
  if(document.querySelector('link[data-monthly-learning-report]'))return;
  const link=document.createElement('link');link.rel='stylesheet';link.href='css/monthly-learning-report.css';link.dataset.monthlyLearningReport='true';document.head.append(link);
}

function panelMarkup(){return `<section id="monthlyLearningReportPanel" class="panel monthly-learning-report-panel" aria-labelledby="monthlyLearningReportHeading">
  <header id="monthlyLearningReportPrintHeader" class="monthly-learning-report-print-header" aria-hidden="true"><div><p class="eyebrow">AVIATION LEARNING PLATFORM · LOCAL EDITION</p><h1 id="monthlyLearningReportPrintTitle">월간 학습 리포트</h1><p id="monthlyLearningReportPrintSummary"></p></div><dl><div><dt>문제은행</dt><dd id="monthlyLearningReportPrintDataset"></dd></div><div><dt>분석기간</dt><dd id="monthlyLearningReportPrintRange"></dd></div><div><dt>생성시각</dt><dd id="monthlyLearningReportPrintGenerated"></dd></div></dl></header>
  <div class="panel-head monthly-learning-report-head"><div><p class="eyebrow">LONG-TERM REPORT</p><h2 id="monthlyLearningReportHeading">월간 학습 리포트</h2><p id="monthlyLearningReportRange" class="monthly-learning-report-copy">풀이·시험·플래시카드·계획 이력을 월별로 비교합니다.</p></div><div class="monthly-learning-report-controls"><label for="monthlyLearningReportWindow">분석 기간</label><select id="monthlyLearningReportWindow"><option value="3">최근 3개월</option><option value="6" selected>최근 6개월</option><option value="12">최근 12개월</option></select><button id="monthlyLearningReportPrint" class="secondary-button monthly-learning-report-print-button" type="button" disabled>인쇄·PDF 저장</button><a class="secondary-link" href="study-plan.html">다음 계획 관리</a></div></div>
  <div id="monthlyLearningReportEmpty" class="monthly-learning-report-empty hidden"><strong>아직 월간 리포트를 만들 학습기록이 없습니다.</strong><p>문제 풀이, 플래시카드, 모의시험 또는 주간계획을 실행하면 장기 추세가 표시됩니다.</p></div>
  <div id="monthlyLearningReportContent" class="hidden">
    <div id="monthlyLearningReportKpis" class="monthly-learning-report-kpis"></div>
    <section id="monthlyLearningReportComparison" class="monthly-learning-report-comparison"></section>
    <section class="monthly-learning-report-section"><div class="monthly-learning-report-section-head"><div><p class="eyebrow">MONTHLY TREND</p><h3>월별 학습량과 성과</h3></div><span id="monthlyLearningReportEvidence"></span></div><div id="monthlyLearningReportTimeline" class="monthly-learning-report-timeline"></div></section>
    <div class="monthly-learning-report-grid"><section class="monthly-learning-report-section"><div class="monthly-learning-report-section-head"><div><p class="eyebrow">PERSISTENT GAPS</p><h3>장기 취약 단원</h3></div></div><div id="monthlyLearningReportChapters" class="monthly-learning-report-chapters"></div></section><section class="monthly-learning-report-section"><div class="monthly-learning-report-section-head"><div><p class="eyebrow">STUDY MIX</p><h3>기간 내 학습 구성</h3></div></div><div id="monthlyLearningReportMix" class="monthly-learning-report-mix"></div></section></div>
  </div>
  <footer id="monthlyLearningReportPrintFooter" class="monthly-learning-report-print-footer" aria-hidden="true"><span>ALP Local Edition</span><span>브라우저 인쇄 화면에서 PDF로 저장할 수 있습니다.</span></footer>
</section>`}

function renderKpis(report){
  const rows=[['문제 풀이',`${report.summary.questions}회`,`${report.summary.correct}회 정답`],['전체 정답률',`${report.summary.accuracy}%`,`${report.summary.activeDays}일 활동`],['모의시험',`${report.summary.exams}회`,report.summary.exams?`평균 ${report.summary.examAverage}%`:'기록 없음'],['플래시카드',`${report.summary.flashcards}장`,report.summary.flashcards?`회상 ${report.summary.recallRate}%`:'기록 없음'],['계획 실행률',report.summary.plans?`${report.summary.planExecution}%`:'-',`${report.summary.plans}개 계획`]];
  $('monthlyLearningReportKpis').innerHTML=rows.map(([label,value,detail])=>`<article><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong><small>${escapeHtml(detail)}</small></article>`).join('');
}

function renderComparison(report){
  const node=$('monthlyLearningReportComparison'),comparison=report.comparison;
  if(!comparison.available){node.dataset.trend='insufficient';node.innerHTML='<div><p class="eyebrow">MONTH-OVER-MONTH</p><strong>비교할 이전 활동 월이 필요합니다.</strong><span>두 달 이상 학습기록이 쌓이면 학습 속도와 성과 변화를 비교합니다.</span></div>';return;}
  const latest=report.monthly.find(row=>row.key===comparison.latestKey),previous=report.monthly.find(row=>row.key===comparison.previousKey);node.dataset.trend=comparison.trend.id;
  node.innerHTML=`<div><p class="eyebrow">MONTH-OVER-MONTH</p><strong>${escapeHtml(comparison.trend.label)}</strong><span>${escapeHtml(previous?.label||comparison.previousKey)} 대비 ${escapeHtml(latest?.label||comparison.latestKey)} · 현재 월은 경과일 기준 속도 보정</span></div><div class="monthly-learning-report-deltas"><span>일일 풀이 속도 <b>${signed(comparison.deltas.questionPace,'%')}</b></span><span>정답률 <b>${signed(comparison.deltas.accuracy,'%p')}</b></span><span>활동 빈도 <b>${signed(comparison.deltas.activeRate,'%p')}</b></span><span>계획 실행률 <b>${signed(comparison.deltas.planExecution,'%p')}</b></span></div>`;
}

function renderTimeline(report){
  const maxQuestions=Math.max(1,...report.monthly.map(row=>row.questions));
  $('monthlyLearningReportEvidence').textContent=`풀이 ${report.evidence.attempts} · 카드 ${report.evidence.flashcards} · 시험 ${report.evidence.exams} · 계획 ${report.evidence.plans}`;
  $('monthlyLearningReportTimeline').innerHTML=report.monthly.map(row=>`<article class="monthly-learning-report-row${row.current?' current':''}"><div class="monthly-learning-report-month"><strong>${escapeHtml(row.label)}</strong><small>${row.current?'진행 중 · ':''}활동 ${row.activeDays}일</small></div><div class="monthly-learning-report-volume"><span>문제 ${row.questions}회</span><i><b style="width:${Math.round(row.questions/maxQuestions*100)}%"></b></i><small>일 ${row.questionPace}회</small></div><div class="monthly-learning-report-accuracy"><span>정답률</span><i><b style="width:${row.accuracy}%"></b></i><strong>${row.questions?`${row.accuracy}%`:'-'}</strong></div><div class="monthly-learning-report-meta"><span>시험 <b>${row.exams?`${row.examAverage}%`:'-'}</b></span><span>카드 <b>${row.flashcards?`${row.recallRate}%`:'-'}</b></span><span>계획 <b>${row.plans?`${row.planExecution}%`:'-'}</b></span></div></article>`).join('');
}

function renderChapters(report){
  $('monthlyLearningReportChapters').innerHTML=report.chapterTrends.length?report.chapterTrends.map(row=>`<article><div><strong>${escapeHtml(row.chapter)}</strong><small>${escapeHtml(row.subject)} · ${row.months}개월 활동 · ${row.attempts}회 풀이</small></div><div class="monthly-learning-report-chapter-stats"><span>누적 오답 ${row.incorrect}</span><span>최근 정답률 ${row.months?row.latestAccuracy:row.accuracy}%</span>${row.planOccurrences?`<span>계획 등장 ${row.planOccurrences}회</span>`:''}${row.months>1?`<b data-direction="${row.accuracyDelta>0?'up':row.accuracyDelta<0?'down':'flat'}">${signed(row.accuracyDelta,'%p')}</b>`:''}</div><a href="index.html?mode=adaptive&chapter=${encodeURIComponent(row.chapterId)}">보완</a></article>`).join(''):'<p class="monthly-learning-report-placeholder">반복 오답이나 미완료 계획 단원이 없습니다.</p>';
}

function renderMix(report){
  const rows=[['객관식 풀이',report.summary.questions,'회'],['플래시카드 평가',report.summary.flashcards,'장'],['모의시험',report.summary.exams,'회'],['주간계획',report.summary.plans,'개'],['활동일',report.summary.activeDays,'일']],max=Math.max(1,...rows.map(([,value])=>value));
  $('monthlyLearningReportMix').innerHTML=rows.map(([label,value,unit])=>`<article><span>${escapeHtml(label)}</span><i><b style="width:${Math.round(value/max*100)}%"></b></i><strong>${value}${unit}</strong></article>`).join('');
}

function render(){
  const settings=readJson(SETTINGS_KEY,{}),months=Number($('monthlyLearningReportWindow')?.value||6),report=buildMonthlyLearningReport({state:readPlatformLearningState(localStorage),learningRecords:readJson(LEARNING_RECORDS_KEY,{}),examHistory:readJson(EXAM_HISTORY_KEY,[]),planHistory:settings.weeklyStudyPlanHistory||[],currentPlan:settings.weeklyStudyPlan||{},bank,options:{months},now:Date.now()});
  currentReport=report;
  $('monthlyLearningReportRange').textContent=`${report.range.startMonth} ~ ${report.range.endMonth} · 현재 문제은행 학습기록 기준`;
  $('monthlyLearningReportEmpty').classList.toggle('hidden',!report.empty);$('monthlyLearningReportContent').classList.toggle('hidden',report.empty);
  $('monthlyLearningReportPrint').disabled=report.empty;
  if(report.empty)return;
  renderKpis(report);renderComparison(report);renderTimeline(report);renderChapters(report);renderMix(report);
}

function preparePrint(){
  if(!printRequested||!currentReport||currentReport.empty)return false;
  const metadata=buildMonthlyReportPrintMetadata({report:currentReport,bank,now:Date.now()});
  if(!printState)printState=applyMonthlyReportPrintState(document,metadata);
  $('monthlyLearningReportPrintHeader')?.setAttribute('aria-hidden','false');
  $('monthlyLearningReportPrintFooter')?.setAttribute('aria-hidden','false');
  return true;
}

function cleanupPrint(){
  if(printState)clearMonthlyReportPrintState(document,printState);
  printState=null;
  printRequested=false;
  $('monthlyLearningReportPrintHeader')?.setAttribute('aria-hidden','true');
  $('monthlyLearningReportPrintFooter')?.setAttribute('aria-hidden','true');
}

function requestPrint(){
  printRequested=true;
  if(!preparePrint()){printRequested=false;return;}
  const invoke=()=>{try{window.print()}catch(error){cleanupPrint();throw error}};
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(invoke);else invoke();
}

async function reload(){
  try{bank=await loadQuestionBank({mode:readContentMode(localStorage),storage:localStorage})}catch(error){console.warn('Monthly learning report bank unavailable:',error);bank={};}
  render();
}

export function mountMonthlyLearningReport(){
  if(mounted)return;const view=document.getElementById('analyticsView');if(!view)return;
  mounted=true;ensureStylesheet();view.insertAdjacentHTML('beforeend',panelMarkup());
  $('monthlyLearningReportWindow').addEventListener('change',render);
  $('monthlyLearningReportPrint').addEventListener('click',requestPrint);
  document.querySelector('[data-view="analytics"]')?.addEventListener('click',render);
  window.addEventListener('beforeprint',preparePrint);
  window.addEventListener('afterprint',cleanupPrint);
  window.addEventListener('pagehide',cleanupPrint);
  window.addEventListener('hashchange',()=>{if(location.hash==='#analytics')render()});
  window.addEventListener('storage',event=>{if(!event.key||[SETTINGS_KEY,LEARNING_RECORDS_KEY,EXAM_HISTORY_KEY,'alp.platform.state.v2','alp-v0.3-editor-bank','alp-content-mode-v1'].includes(event.key))reload()});
  reload();
}
