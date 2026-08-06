import {loadQuestionBank,readContentMode} from './content-loader.js';
import {readPlatformLearningState} from './platform-learning-store.js';
import {buildMonthlyLearningReport} from './monthly-learning-report-engine.js';
import {buildMonthlyLearningGoalForecast,findMonthlyLearningGoal,suggestMonthlyLearningGoal,upsertMonthlyLearningGoal} from './monthly-learning-goal-engine.js';

const SETTINGS_KEY='alp.platform.settings.v1';
const LEARNING_RECORDS_KEY='alp-learning-records-v1';
const EXAM_HISTORY_KEY='alp-exam-history-v1';
const $=id=>document.getElementById(id);
const readJson=(key,fallback={})=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}};
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const pad=value=>String(value).padStart(2,'0');
const monthKey=value=>{const date=new Date(value);return `${date.getFullYear()}-${pad(date.getMonth()+1)}`};
const monthLabel=value=>{const [year,month]=String(value||'').split('-');return `${year}년 ${Number(month)}월`};
let mounted=false;
let bank={};
let report={};
let recommendation=null;

function ensureStylesheet(){
  if(document.querySelector('link[data-monthly-learning-goal]'))return;
  const link=document.createElement('link');link.rel='stylesheet';link.href='css/monthly-learning-goal.css';link.dataset.monthlyLearningGoal='true';document.head.append(link);
}

function markup(){return `<section id="monthlyLearningGoalPanel" class="monthly-learning-goal-panel" aria-labelledby="monthlyLearningGoalHeading">
  <div class="monthly-learning-goal-head"><div><p class="eyebrow">MONTHLY TARGET</p><h3 id="monthlyLearningGoalHeading">이번 달 목표와 달성 예상</h3><p id="monthlyLearningGoalCopy">현재 학습 속도를 월말까지 투영합니다.</p></div><span id="monthlyLearningGoalStatus" data-status="not-set">목표 미설정</span></div>
  <form id="monthlyLearningGoalForm" class="monthly-learning-goal-form">
    <label>문제 풀이 목표<input id="monthlyLearningGoalQuestions" type="number" min="10" max="10000" step="10" inputmode="numeric"><span>회</span></label>
    <label>활동일 목표<input id="monthlyLearningGoalDays" type="number" min="1" max="31" step="1" inputmode="numeric"><span>일</span></label>
    <label>정답률 목표<input id="monthlyLearningGoalAccuracy" type="number" min="50" max="100" step="1" inputmode="numeric"><span>%</span></label>
    <div class="monthly-learning-goal-actions"><button id="monthlyLearningGoalRecommend" class="secondary-button" type="button">추천 목표 적용</button><button class="primary-button" type="submit">목표 저장</button></div>
  </form>
  <div id="monthlyLearningGoalMessage" class="monthly-learning-goal-message" role="status"></div>
  <div id="monthlyLearningGoalForecast" class="monthly-learning-goal-forecast"></div>
</section>`}

function currentDatasetId(){return String(bank.dataset?.id||'unknown')}
function currentMonth(){return monthKey(Date.now())}

function buildReport(){
  const settings=readJson(SETTINGS_KEY,{}),months=Number($('monthlyLearningReportWindow')?.value||6);
  report=buildMonthlyLearningReport({state:readPlatformLearningState(localStorage),learningRecords:readJson(LEARNING_RECORDS_KEY,{}),examHistory:readJson(EXAM_HISTORY_KEY,[]),planHistory:settings.weeklyStudyPlanHistory||[],currentPlan:settings.weeklyStudyPlan||{},bank,options:{months},now:Date.now()});
  recommendation=suggestMonthlyLearningGoal({report,datasetId:currentDatasetId(),now:Date.now()});
  return {settings,report};
}

function fillForm(goal){
  $('monthlyLearningGoalQuestions').value=goal.questions;
  $('monthlyLearningGoalDays').value=goal.activeDays;
  $('monthlyLearningGoalDays').max=String(new Date(new Date().getFullYear(),new Date().getMonth()+1,0).getDate());
  $('monthlyLearningGoalAccuracy').value=goal.accuracy;
}

function metricMarkup(label,row,unit,detail){
  const projected=row.status==='evidence-wait'?'근거 없음':`월말 예상 ${row.projected}${unit}`;
  return `<article data-status="${escapeHtml(row.status)}"><div><span>${escapeHtml(label)}</span><strong>${row.actual}${unit} <small>/ ${row.target}${unit}</small></strong></div><div class="monthly-learning-goal-track"><i style="width:${Math.min(100,row.progress)}%"></i><b style="left:${Math.min(100,row.forecastProgress)}%" aria-hidden="true"></b></div><p>${escapeHtml(projected)} · ${escapeHtml(detail)}</p></article>`;
}

function renderForecast(forecast){
  const node=$('monthlyLearningGoalForecast'),status=$('monthlyLearningGoalStatus');
  status.dataset.status=forecast.status.id;status.textContent=forecast.status.label;
  if(!forecast.hasGoal){
    node.innerHTML='<div class="monthly-learning-goal-placeholder"><strong>목표를 저장하면 월말 예상치가 표시됩니다.</strong><p>최근 완료 월의 학습량과 정답률을 기준으로 추천값을 준비했습니다.</p></div>';
    return;
  }
  const q=forecast.metrics.questions,d=forecast.metrics.activeDays,a=forecast.metrics.accuracy;
  const qDetail=q.remaining?`남은 ${forecast.daysAvailable}일 · 하루 ${q.requiredPerDay}회 필요`:'문제 목표 달성';
  const dDetail=d.remaining?`추가 ${d.remaining}일 활동 필요`:'활동일 목표 달성';
  const aDetail=a.status==='evidence-wait'?'문제를 풀면 예상치 계산':a.remaining?`목표까지 ${a.remaining}%p`:'정답률 목표 달성';
  node.innerHTML=`<div class="monthly-learning-goal-summary" data-status="${escapeHtml(forecast.status.id)}"><div><strong>${escapeHtml(forecast.status.label)}</strong><span>${monthLabel(forecast.month)} · ${forecast.elapsedDays}/${forecast.totalDays}일 경과</span></div><p>${forecast.actions.map(escapeHtml).join(' · ')}</p></div><div class="monthly-learning-goal-metrics">${metricMarkup('문제 풀이',q,'회',qDetail)}${metricMarkup('활동일',d,'일',dDetail)}${metricMarkup('정답률',a,'%',aDetail)}</div>`;
}

function render({preserveForm=false}={}){
  const {settings}=buildReport(),goal=findMonthlyLearningGoal(settings.monthlyLearningGoals||[],{month:currentMonth(),datasetId:currentDatasetId(),now:Date.now()});
  $('monthlyLearningGoalHeading').textContent=`${monthLabel(currentMonth())} 목표와 달성 예상`;
  $('monthlyLearningGoalCopy').textContent=`${bank.dataset?.name?.ko||bank.dataset?.name?.en||currentDatasetId()} · 현재 월 경과일 기준`;
  if(!preserveForm)fillForm(goal||recommendation);
  renderForecast(buildMonthlyLearningGoalForecast({report,goal,datasetId:currentDatasetId(),now:Date.now()}));
}

function applyRecommendation(){
  if(!recommendation)return;
  fillForm(recommendation);
  $('monthlyLearningGoalMessage').textContent='최근 학습기록을 기준으로 추천 목표를 입력했습니다. 저장하면 적용됩니다.';
}

function saveGoal(event){
  event.preventDefault();
  const settings=readJson(SETTINGS_KEY,{}),existing=findMonthlyLearningGoal(settings.monthlyLearningGoals||[],{month:currentMonth(),datasetId:currentDatasetId(),now:Date.now()}),now=new Date().toISOString();
  const goal={id:existing?.id,month:currentMonth(),datasetId:currentDatasetId(),questions:Number($('monthlyLearningGoalQuestions').value),activeDays:Number($('monthlyLearningGoalDays').value),accuracy:Number($('monthlyLearningGoalAccuracy').value),createdAt:existing?.createdAt||now,updatedAt:now};
  const monthlyLearningGoals=upsertMonthlyLearningGoal(settings.monthlyLearningGoals||[],goal,{now:Date.now()});
  localStorage.setItem(SETTINGS_KEY,JSON.stringify({...settings,monthlyLearningGoals}));
  $('monthlyLearningGoalMessage').textContent='이번 달 목표를 저장했습니다.';
  render();
}

async function reload(){
  try{bank=await loadQuestionBank({mode:readContentMode(localStorage),storage:localStorage})}catch(error){console.warn('Monthly learning goal bank unavailable:',error);bank={};}
  render();
}

export function mountMonthlyLearningGoalForecast(){
  if(mounted)return;const anchor=$('monthlyLearningReportEmpty');if(!anchor)return;
  mounted=true;ensureStylesheet();anchor.insertAdjacentHTML('beforebegin',markup());
  $('monthlyLearningGoalForm').addEventListener('submit',saveGoal);
  $('monthlyLearningGoalRecommend').addEventListener('click',applyRecommendation);
  $('monthlyLearningReportWindow')?.addEventListener('change',()=>render({preserveForm:true}));
  document.querySelector('[data-view="analytics"]')?.addEventListener('click',render);
  window.addEventListener('hashchange',()=>{if(location.hash==='#analytics')render()});
  window.addEventListener('storage',event=>{if(!event.key||[SETTINGS_KEY,LEARNING_RECORDS_KEY,EXAM_HISTORY_KEY,'alp.platform.state.v2','alp-v0.3-editor-bank','alp-content-mode-v1'].includes(event.key))reload()});
  reload();
}
