import {loadQuestionBank,readContentMode} from './content-loader.js';
import {readPlatformLearningState} from './platform-learning-store.js';
import {buildFlashcardAnalytics} from './platform-flashcard-analytics.js';
import {mountStudyPlanAnalytics} from './platform-study-plan-analytics-ui.js';
import {mountStudyPlanHistoryAnalytics} from './platform-study-plan-history-ui.js';

const $=id=>document.getElementById(id);
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const dayLabel=date=>{const [,month,day]=String(date).split('-');return `${Number(month)}/${Number(day)}`};
const cardHref=row=>`flashcards.html?mode=priority&count=20${row.chapterId&&row.chapterId!=='unknown'?`&chapter=${encodeURIComponent(row.chapterId)}`:''}`;
let bank={};
let mounted=false;

function ensureStylesheet(){
  if(document.querySelector('link[data-flashcard-analytics]'))return;
  const link=document.createElement('link');link.rel='stylesheet';link.href='css/flashcard-analytics.css';link.dataset.flashcardAnalytics='true';document.head.append(link);
}

function panelMarkup(){return `<section id="flashcardAnalyticsPanel" class="panel flashcard-analytics-panel" aria-labelledby="flashcardAnalyticsHeading">
  <div class="panel-head flashcard-analytics-head"><div><p class="eyebrow">FLASHCARD ANALYTICS</p><h2 id="flashcardAnalyticsHeading">어려운 카드 추세</h2><p id="flashcardAnalyticsRange" class="flashcard-analytics-copy">플래시카드 자기평가 기록을 분석합니다.</p></div><div class="flashcard-analytics-controls"><label for="flashcardAnalyticsWindow">분석 기간</label><select id="flashcardAnalyticsWindow"><option value="14">14일</option><option value="28" selected>28일</option><option value="60">60일</option><option value="90">90일</option></select><a id="flashcardAnalyticsStart" class="primary-link" href="flashcards.html?mode=priority&count=20">어려운 카드 학습</a></div></div>
  <div id="flashcardAnalyticsEmpty" class="flashcard-analytics-empty hidden"><strong>아직 플래시카드 평가 기록이 없습니다.</strong><p>카드의 정답과 해설을 확인한 뒤 다시 / 어려움 / 알겠음으로 평가하면 추세가 표시됩니다.</p><a class="primary-link" href="flashcards.html">첫 플래시카드 시작</a></div>
  <div id="flashcardAnalyticsContent">
    <div id="flashcardAnalyticsKpis" class="flashcard-analytics-kpis" aria-label="플래시카드 분석 요약"></div>
    <div class="flashcard-trend-header"><div><strong id="flashcardTrendLabel">추세 계산 중</strong><span id="flashcardTrendDetail"></span></div><div class="flashcard-legend" aria-label="범례"><span data-rating="known">알겠음</span><span data-rating="hard">어려움</span><span data-rating="again">다시</span></div></div>
    <div id="flashcardTrendChart" class="flashcard-trend-chart" aria-label="일별 플래시카드 평가 추세"></div>
    <div class="flashcard-analytics-grid"><section><div class="flashcard-section-head"><div><p class="eyebrow">DIFFICULT CARDS</p><h3>현재 어려운 카드</h3></div><span id="flashcardDifficultCount">0개</span></div><div id="flashcardDifficultCards" class="flashcard-difficult-list"></div></section><section><div class="flashcard-section-head"><div><p class="eyebrow">CHAPTER BREAKDOWN</p><h3>단원별 어려움 비율</h3></div></div><div id="flashcardChapterAnalytics" class="flashcard-chapter-list"></div></section></div>
  </div>
</section>`}

function renderKpis(summary){
  const rows=[['완료 세션',`${summary.sessions}회`],['평가 카드',`${summary.ratings}개`],['회상 성공',`${summary.recallRate}%`],['어려운 카드',`${summary.difficultCards}개`],['개선 중',`${summary.improvedCards}개`]];
  $('flashcardAnalyticsKpis').innerHTML=rows.map(([label,value])=>`<article><span>${label}</span><strong>${value}</strong></article>`).join('');
}

function renderTimeline(result){
  const max=Math.max(1,...result.timeline.map(row=>row.total));
  $('flashcardTrendChart').innerHTML=result.timeline.map(row=>{
    const height=value=>`${Math.round(value/max*100)}%`,label=`${row.date}: 알겠음 ${row.known}, 어려움 ${row.hard}, 다시 ${row.again}`;
    return `<article class="flashcard-trend-day${row.total?' active':''}" title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}"><div class="flashcard-trend-column"><i data-rating="known" style="height:${height(row.known)}"></i><i data-rating="hard" style="height:${height(row.hard)}"></i><i data-rating="again" style="height:${height(row.again)}"></i></div><small>${dayLabel(row.date)}</small></article>`;
  }).join('');
}

function renderDifficultCards(result){
  $('flashcardDifficultCount').textContent=`${result.summary.difficultCards}개`;
  $('flashcardDifficultCards').innerHTML=result.difficultCards.length?result.difficultCards.map(row=>`<article class="flashcard-difficult-card" data-rating="${row.latestRating}"><div><strong>${escapeHtml(row.label)}</strong><small>${escapeHtml(row.subject)} · ${escapeHtml(row.chapter)} · 최근 ${escapeHtml(row.latestLabel)}</small><div class="flashcard-rating-counts"><span>다시 ${row.again}</span><span>어려움 ${row.hard}</span><span>알겠음 ${row.known}</span><span data-trend="${row.trend}">${escapeHtml(row.trendLabel)}</span></div></div><a class="secondary-link" href="${cardHref(row)}">단원 카드</a></article>`).join(''):'<p class="flashcard-analytics-placeholder">현재 다시 또는 어려움 상태인 카드가 없습니다.</p>';
}

function renderChapters(result){
  $('flashcardChapterAnalytics').innerHTML=result.chapters.length?result.chapters.slice(0,8).map(row=>`<article class="flashcard-chapter-row"><div><strong>${escapeHtml(row.chapter)}</strong><small>${escapeHtml(row.subject)} · 평가 ${row.total}회</small></div><div class="flashcard-chapter-meter"><i style="width:${row.difficultRate}%"></i></div><span>${row.difficultRate}%</span><a href="flashcards.html?mode=priority&count=20&chapter=${encodeURIComponent(row.chapterId)}" aria-label="${escapeHtml(row.chapter)} 플래시카드 학습">학습</a></article>`).join(''):'<p class="flashcard-analytics-placeholder">단원별로 집계할 카드 기록이 없습니다.</p>';
}

function render(){
  const days=Number($('flashcardAnalyticsWindow')?.value||28),result=buildFlashcardAnalytics({state:readPlatformLearningState(localStorage),bank,options:{days,difficultLimit:12},now:Date.now()});
  $('flashcardAnalyticsRange').textContent=`${result.range.startDate} ~ ${result.range.endDate} · 완료된 플래시카드 세션 기준`;
  $('flashcardAnalyticsEmpty').classList.toggle('hidden',!result.empty);$('flashcardAnalyticsContent').classList.toggle('hidden',result.empty);
  if(result.empty)return;
  renderKpis(result.summary);renderTimeline(result);renderDifficultCards(result);renderChapters(result);
  $('flashcardTrendLabel').textContent=result.trend.label;$('flashcardTrendLabel').dataset.trend=result.trend.id;
  $('flashcardTrendDetail').textContent=`활동 ${result.summary.activeDays}일 · 어려움 ${result.summary.difficultRate}% · 알겠음 ${result.summary.known}개`;
  $('flashcardAnalyticsStart').href=`flashcards.html?mode=priority&count=${Math.min(50,Math.max(10,result.summary.difficultCards||20))}`;
}

async function reloadBank(){
  try{bank=await loadQuestionBank({mode:readContentMode(localStorage),storage:localStorage})}catch(error){console.warn('Flashcard analytics question bank unavailable:',error);bank={};}
  render();
}

export function mountFlashcardAnalytics(){
  if(mounted)return;const view=document.getElementById('analyticsView');if(!view)return;
  mounted=true;ensureStylesheet();view.insertAdjacentHTML('beforeend',panelMarkup());
  $('flashcardAnalyticsWindow').addEventListener('change',render);
  document.querySelector('[data-view="analytics"]')?.addEventListener('click',render);
  window.addEventListener('hashchange',()=>{if(location.hash==='#analytics')render()});
  window.addEventListener('storage',event=>{if(!event.key||['alp.platform.state.v2','alp-v0.3-editor-bank','alp-content-mode-v1'].includes(event.key))reloadBank()});
  reloadBank();
  mountStudyPlanAnalytics();
  mountStudyPlanHistoryAnalytics();
}
