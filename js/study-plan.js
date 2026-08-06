import {describeQuestionBankSource,loadQuestionBank,readContentMode,writeContentMode} from './content-loader.js';
import {readPlatformLearningState} from './platform-learning-store.js';
import {buildWeeklyStudyPlan,normalizeWeeklyStudyPlan,summarizeStudyPlanProgress,toggleStudyPlanTask} from './study-plan-engine.js';
import {buildAdaptivePlanRecommendation,buildAdaptiveWeeklyStudyPlan,summarizeAdaptivePlan} from './study-plan-adaptive-engine.js';
import {archiveStudyPlan,normalizeStudyPlanHistory} from './study-plan-history-engine.js';
import {buildMonthlyLearningReport} from './monthly-learning-report-engine.js';
import {buildMonthlyLearningGoalForecast,findMonthlyLearningGoal} from './monthly-learning-goal-engine.js';
import {buildMonthlyGoalLinkedAdaptiveRecommendation,buildMonthlyGoalLinkedAdaptiveWeeklyStudyPlan,buildMonthlyGoalLinkedWeeklyStudyPlan,buildMonthlyGoalPlanRecommendation,summarizeMonthlyGoalPlanLink} from './study-plan-monthly-goal-engine.js';

const SETTINGS_KEY='alp.platform.settings.v1';
const LEARNING_RECORDS_KEY='alp-learning-records-v1';
const EXAM_HISTORY_KEY='alp-exam-history-v1';
const $=id=>document.getElementById(id);
let bank=null;
let learning=null;
let learningRecords={};
let settings={};
let plan=null;
let adaptiveRecommendation=null;
let monthlyGoalForecast={hasGoal:false,status:{id:'not-set',label:'목표 미설정'},metrics:{}};
let monthlyGoalRecommendation=null;

function readJson(key,fallback){try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}}
function writeSettings(){localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings))}
function escapeHtml(value=''){return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;')}
function toast(message){const node=$('toast');node.textContent=message;node.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.classList.remove('show'),2400)}
function localDate(date=new Date()){const offset=date.getTimezoneOffset()*60000;return new Date(date.getTime()-offset).toISOString().slice(0,10)}
function formatDate(value){return new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'short'}).format(new Date(`${value}T00:00:00`))}
function typeLabel(type){return {review:'복습',adaptive:'취약',new:'신규',practice:'혼합',flashcards:'카드',exam:'시험'}[type]||type}
function refreshEvidence(){learning=readPlatformLearningState(localStorage);learningRecords=readJson(LEARNING_RECORDS_KEY,{})}
function ensureSelectValue(select,value){const text=String(value);if(![...select.options].some(option=>option.value===text)){const option=document.createElement('option');option.value=text;option.textContent=`${text}일 (자동 조정)`;select.append(option);}select.value=text}
function currentDatasetId(){return String(bank?.dataset?.id||'unknown')}
function goalLinkEnabled(){return Boolean($('planUseMonthlyGoal')?.checked&&monthlyGoalForecast.hasGoal)}

function setupContentSource(){
  const mode=readContentMode(localStorage),source=describeQuestionBankSource(localStorage),select=$('contentSource');
  const base=select.querySelector('option[value="base"]'),golden=select.querySelector('option[value="golden-airspace"]');
  if(base)base.textContent=source.type==='local'?`내 문제은행 (${source.questionCount}문제)`:'기본 샘플 문제은행';
  if(golden)golden.textContent=source.type==='local'?'내 문제은행 + Golden Airspace':'샘플 + Golden Airspace';
  select.value=mode;
  $('contentSourceStatus').textContent=source.type==='local'?`${source.label} · 활성 ${source.questionCount}문제`:'번들 샘플 데이터 사용 중';
}

function options(){return {startDate:$('planStartDate').value,days:Number($('planDays').value),dailyQuestions:Number($('planDailyQuestions').value),includeMockExam:$('planIncludeExam').checked}}
function savePlan(){settings={...settings,weeklyStudyPlan:plan};writeSettings()}
function archiveCurrentPlan(now=Date.now()){
  const sourcePlan=normalizeWeeklyStudyPlan(settings.weeklyStudyPlan||plan||{});
  if(!sourcePlan.id)return false;
  refreshEvidence();
  const history=archiveStudyPlan(settings.weeklyStudyPlanHistory||[],{plan:sourcePlan,state:learning,learningRecords,bank,now});
  settings={...settings,weeklyStudyPlanHistory:history};
  return history.some(row=>row.planId===sourcePlan.id);
}

function loadStoredPlan(){
  const stored=normalizeWeeklyStudyPlan(settings.weeklyStudyPlan||{}),datasetId=currentDatasetId();
  if(!stored.id||stored.datasetId!==datasetId)return null;
  return stored;
}

function applyOptions(value={}){
  const source=value.options||value;
  $('planStartDate').value=source.startDate||localDate();
  ensureSelectValue($('planDays'),source.days||7);
  $('planDailyQuestions').value=String(source.dailyQuestions||settings.dailyGoal||20);
  $('planIncludeExam').checked=source.includeMockExam!==false;
}

function refreshMonthlyGoalForecast(now=Date.now()){
  const report=buildMonthlyLearningReport({state:learning,learningRecords,examHistory:readJson(EXAM_HISTORY_KEY,[]),planHistory:settings.weeklyStudyPlanHistory||[],currentPlan:settings.weeklyStudyPlan||{},bank,options:{months:3},now});
  const goal=findMonthlyLearningGoal(settings.monthlyLearningGoals||[],{datasetId:currentDatasetId(),now});
  monthlyGoalForecast=buildMonthlyLearningGoalForecast({report,goal,datasetId:currentDatasetId(),now});
  return monthlyGoalForecast;
}

function renderMonthlyGoalPlanRecommendation(){
  const toggle=$('planUseMonthlyGoal'),status=$('monthlyGoalPlanStatus'),metricsNode=$('monthlyGoalPlanMetrics'),changesNode=$('monthlyGoalPlanChanges'),residual=$('monthlyGoalPlanResidual');
  if(!toggle||!status)return;
  monthlyGoalRecommendation=buildMonthlyGoalPlanRecommendation({options:options(),forecast:monthlyGoalForecast,now:Date.now()});
  toggle.disabled=!monthlyGoalForecast.hasGoal;
  const enabled=toggle.checked&&monthlyGoalForecast.hasGoal,recommendation=monthlyGoalRecommendation;
  status.dataset.status=enabled?recommendation.status.id:monthlyGoalForecast.hasGoal?'disabled':'not-set';
  status.textContent=enabled?recommendation.status.label:monthlyGoalForecast.hasGoal?'자동 반영 꺼짐':'월간 목표 없음';
  if(!monthlyGoalForecast.hasGoal){
    $('monthlyGoalPlanDetail').textContent='플랫폼 통계에서 현재 문제은행의 월간 목표를 먼저 저장하세요.';
    metricsNode.innerHTML='<p class="monthly-goal-plan-placeholder">저장된 월간 목표가 없습니다.</p>';
    changesNode.innerHTML='<p class="monthly-goal-plan-placeholder">월간 목표를 저장하면 이번 계획에 필요한 학습량을 계산합니다.</p>';
    residual.classList.add('hidden');
    return;
  }
  const q=monthlyGoalForecast.metrics.questions,d=monthlyGoalForecast.metrics.activeDays,a=monthlyGoalForecast.metrics.accuracy;
  $('monthlyGoalPlanDetail').textContent=`${monthlyGoalForecast.month} · 월말까지 ${monthlyGoalForecast.daysAvailable}일 · ${monthlyGoalForecast.status.label}`;
  metricsNode.innerHTML=`<article><span>남은 문제</span><strong>${q.remaining}회</strong><small>현재 ${q.actual}/${q.target}회</small></article><article><span>남은 활동일</span><strong>${d.remaining}일</strong><small>현재 ${d.actual}/${d.target}일</small></article><article><span>정답률</span><strong>${a.status==='evidence-wait'?'-':`${a.actual}%`}</strong><small>목표 ${a.target}%</small></article>`;
  if(!enabled){
    changesNode.innerHTML='<p class="monthly-goal-plan-placeholder">체크하면 현재 입력값을 안전 범위에서 자동 조정합니다.</p>';
    residual.classList.add('hidden');
    return;
  }
  changesNode.innerHTML=recommendation.changes.length?recommendation.changes.map(row=>`<article><span>${escapeHtml(row.label)}</span><strong>${escapeHtml(String(row.before))} → ${escapeHtml(String(row.after))}${escapeHtml(row.unit||'')}</strong></article>`).join(''):'<p class="monthly-goal-plan-placeholder">현재 입력값으로 월간 목표를 반영할 수 있습니다.</p>';
  const allocation=recommendation.allocation||{},hasResidual=Boolean(recommendation.bounded&&(allocation.residualQuestions||allocation.residualActiveDays));
  residual.classList.toggle('hidden',!hasResidual);
  if(hasResidual)residual.textContent=`안전 범위 적용 후에도 월간 목표 ${allocation.residualQuestions||0}문제 · ${allocation.residualActiveDays||0}활동일이 다음 계획에 남습니다.`;
}

function generatePlan(){
  const now=Date.now();
  refreshEvidence();
  refreshMonthlyGoalForecast(now);
  archiveCurrentPlan(now);
  if(goalLinkEnabled()){
    const result=buildMonthlyGoalLinkedWeeklyStudyPlan({bank,state:learning,options:options(),forecast:monthlyGoalForecast,now});
    plan=result.plan;
    monthlyGoalRecommendation=result.recommendation;
  }else plan=buildWeeklyStudyPlan({bank,state:learning,options:options(),now});
  savePlan();
  applyOptions(plan);
  renderPlan();
  renderMonthlyGoalPlanRecommendation();
  renderAdaptiveRecommendation();
  toast(goalLinkEnabled()?'월간 목표를 반영하고 직전 계획을 이력에 보관했습니다.':'직전 계획을 이력에 보관하고 새 주간 계획을 생성했습니다.');
}

function generateAdaptivePlan(){
  const now=Date.now();
  refreshEvidence();
  refreshMonthlyGoalForecast(now);
  adaptiveRecommendation=goalLinkEnabled()?buildMonthlyGoalLinkedAdaptiveRecommendation({plan,state:learning,learningRecords,bank,forecast:monthlyGoalForecast,now}):buildAdaptivePlanRecommendation({plan,state:learning,learningRecords,bank,now});
  if(!adaptiveRecommendation.available){toast(adaptiveRecommendation.strategy.detail);return;}
  const goalText=adaptiveRecommendation.monthlyGoal?.available?' 월간 목표도 안전 범위에서 함께 반영됩니다.':'';
  const message=`${adaptiveRecommendation.strategy.label}으로 다음 계획을 생성할까요? 현재 계획 결과는 이력에 보관됩니다.${goalText}`;
  if(!confirm(message))return;
  const result=goalLinkEnabled()?buildMonthlyGoalLinkedAdaptiveWeeklyStudyPlan({plan,state:learning,learningRecords,bank,forecast:monthlyGoalForecast,now}):{plan:buildAdaptiveWeeklyStudyPlan({plan,state:learning,learningRecords,bank,now})};
  archiveCurrentPlan(now);
  plan=result.plan;
  savePlan();
  applyOptions(plan);
  renderPlan();
  renderMonthlyGoalPlanRecommendation();
  renderAdaptiveRecommendation();
  toast(`${plan.adaptation.strategy.label}을 생성하고 직전 계획을 보관했습니다.`);
}

function resetPlan(){
  if(!plan&&!settings.weeklyStudyPlan)return;
  if(!confirm('현재 주간 계획을 결과 이력에 보관한 뒤 초기화할까요?'))return;
  const archived=archiveCurrentPlan(Date.now());
  plan=null;
  adaptiveRecommendation=null;
  settings={...settings};
  delete settings.weeklyStudyPlan;
  writeSettings();
  refreshMonthlyGoalForecast();
  renderPlan();
  renderMonthlyGoalPlanRecommendation();
  renderAdaptiveRecommendation();
  toast(archived?'현재 계획을 이력에 보관하고 초기화했습니다.':'주간 계획을 초기화했습니다.');
}

function renderSummary(){
  if(!plan)return;
  const progress=summarizeStudyPlanProgress(plan),summary=plan.summary||{},adaptive=summarizeAdaptivePlan(plan),goalLink=summarizeMonthlyGoalPlanLink(plan),historyCount=normalizeStudyPlanHistory(settings.weeklyStudyPlanHistory||[]).length;
  $('planOverview').classList.remove('hidden');
  $('planTitle').textContent=`${formatDate(plan.options.startDate)} 시작 · ${plan.options.days}일 계획`;
  const strategy=adaptive.adaptive&&adaptive.strategy?.label?` · ${adaptive.strategy.label}`:'',goalText=goalLink.linked?' · 월간 목표 연동':'';
  $('planMeta').textContent=`${bank.dataset?.title?.ko||bank.dataset?.title?.en||plan.datasetId} · 하루 ${plan.options.dailyQuestions}문제 목표${strategy}${goalText}`;
  $('planPercent').textContent=`${progress.percent}%`;
  $('planProgressBar').style.width=`${progress.percent}%`;
  document.querySelector('.plan-progress-ring')?.style.setProperty('--plan-progress',`${progress.percent}%`);
  const focus=(summary.focus||[]).map(row=>row.label).join(', ')||'전체 범위';
  const rows=[['완료',`${progress.completed}/${progress.total}`],['문제 목표',`${summary.questions||0}개`],['카드 목표',`${summary.flashcards||0}개`],['우선 영역',focus],['계획 이력',`${historyCount}개`]];
  if(adaptive.adaptive)rows.push(['자동 조정',adaptive.strategy?.label||'적응형 계획']);
  if(goalLink.linked)rows.push(['월간 목표 연동',`${goalLink.plannedQuestions}문제 · ${goalLink.plannedInMonthDays}일`]);
  if(goalLink.residualQuestions||goalLink.residualActiveDays)rows.push(['다음 계획 이월',`${goalLink.residualQuestions}문제 · ${goalLink.residualActiveDays}일`]);
  $('planSummary').innerHTML=rows.map(([label,value])=>`<div><strong>${escapeHtml(value)}</strong><span>${escapeHtml(label)}</span></div>`).join('');
}

function renderPlan(){
  const container=$('planDaysContainer');
  if(!plan){
    $('planOverview').classList.add('hidden');
    container.innerHTML='<div class="study-plan-panel empty-plan">설정을 확인하고 주간 계획을 생성하세요. 이전 계획 결과는 플랫폼 통계의 계획 이력에서 확인할 수 있습니다.</div>';
    return;
  }
  renderSummary();
  const today=localDate();
  container.innerHTML=plan.days.map(day=>`<article class="plan-day ${day.date===today?'today':''}"><div class="day-head"><div><p class="eyebrow dark">DAY ${day.index+1}${day.date===today?' · TODAY':''}</p><h3>${escapeHtml(formatDate(day.date))}</h3><p>집중 영역: ${escapeHtml(day.focus)}</p></div><span class="day-total">${day.total}개 목표</span></div><div class="task-list">${day.tasks.map(row=>{const completed=Boolean(plan.completions?.[row.id]);return `<div class="plan-task ${completed?'completed':''}" data-task-row="${escapeHtml(row.id)}"><input type="checkbox" data-task-complete="${escapeHtml(row.id)}" ${completed?'checked':''} aria-label="${escapeHtml(row.title)} 완료"><div class="task-copy"><strong><span class="type-badge ${escapeHtml(row.type)}">${escapeHtml(typeLabel(row.type))}</span>${escapeHtml(row.title)} · ${row.count}개</strong><small>${escapeHtml(row.description)}</small></div><a class="btn btn-secondary task-link" href="${escapeHtml(row.target||'#')}">시작</a></div>`}).join('')}</div></article>`).join('');
}

function renderAdaptiveRecommendation(){
  const panel=$('adaptivePlanPanel');
  if(!plan){panel.classList.add('hidden');return;}
  refreshEvidence();
  refreshMonthlyGoalForecast();
  adaptiveRecommendation=goalLinkEnabled()?buildMonthlyGoalLinkedAdaptiveRecommendation({plan,state:learning,learningRecords,bank,forecast:monthlyGoalForecast,now:Date.now()}):buildAdaptivePlanRecommendation({plan,state:learning,learningRecords,bank,now:Date.now()});
  if(!adaptiveRecommendation.available){panel.classList.add('hidden');return;}
  panel.classList.remove('hidden');
  const summary=adaptiveRecommendation.analytics.summary||{},strategy=adaptiveRecommendation.strategy,goalRecommendation=adaptiveRecommendation.monthlyGoal;
  $('adaptivePlanStrategy').textContent=strategy.label;
  $('adaptivePlanConfidence').textContent=adaptiveRecommendation.confidence.label;
  $('adaptivePlanConfidence').dataset.confidence=adaptiveRecommendation.confidence.id;
  const goalDetail=goalRecommendation?.available?` 월간 목표 연동: ${goalRecommendation.status.label}.`:'';
  $('adaptivePlanDetail').textContent=`${strategy.detail} 다음 시작일은 ${formatDate(adaptiveRecommendation.options.startDate)}입니다.${goalDetail}`;
  const metrics=[['실제 실행',`${summary.executionRate||0}%`,`${summary.fulfilledItems||0}/${summary.plannedItems||0}개`],['계획 정답률',`${summary.accuracy||0}%`,`${summary.correctItems||0}/${summary.gradedItems||0}개`],['활동 일수',`${summary.activeDays||0}일`,`${summary.onTrackDays||0}일 목표 달성`],['기한 경과',`${summary.overdueTasks||0}개`,`남은 ${summary.remainingItems||0}개`]];
  $('adaptivePlanMetrics').innerHTML=metrics.map(([label,value,detail])=>`<article><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong><small>${escapeHtml(detail)}</small></article>`).join('');
  $('adaptivePlanChanges').innerHTML=adaptiveRecommendation.changes.length?adaptiveRecommendation.changes.map(row=>`<article class="adaptive-plan-change"><span>${escapeHtml(row.label)}</span><strong>${escapeHtml(String(row.before))} → ${escapeHtml(String(row.after))}${escapeHtml(row.unit||'')}</strong></article>`).join(''):'<p class="adaptive-plan-placeholder">현재 기간과 학습량을 유지합니다.</p>';
  $('adaptivePlanFocus').innerHTML=adaptiveRecommendation.focusChapters.length?adaptiveRecommendation.focusChapters.map(row=>`<article><div><strong>${escapeHtml(row.chapter)}</strong><small>미실행 ${row.remaining}문제 · 정답률 ${row.accuracy}%</small></div><b>우선 배치</b></article>`).join(''):'<p class="adaptive-plan-placeholder">특정 취약 단원이 없어 전체 범위를 균형 있게 배치합니다.</p>';
}

function toggleTask(taskId,completed){plan=toggleStudyPlanTask(plan,taskId,completed);savePlan();renderPlan();renderAdaptiveRecommendation()}
function refreshRecommendations(){refreshEvidence();settings=readJson(SETTINGS_KEY,settings);refreshMonthlyGoalForecast();renderMonthlyGoalPlanRecommendation();renderAdaptiveRecommendation()}
function bindEvents(){
  $('contentSource').addEventListener('change',()=>{writeContentMode($('contentSource').value,localStorage);location.reload()});
  $('generatePlan').addEventListener('click',generatePlan);
  $('generateAdaptivePlan').addEventListener('click',generateAdaptivePlan);
  $('resetPlan').addEventListener('click',resetPlan);
  for(const id of ['planStartDate','planDays','planDailyQuestions','planIncludeExam','planUseMonthlyGoal'])$(id).addEventListener('change',()=>{renderMonthlyGoalPlanRecommendation();renderAdaptiveRecommendation()});
  $('planDaysContainer').addEventListener('change',event=>{const taskId=event.target?.dataset?.taskComplete;if(taskId)toggleTask(taskId,event.target.checked)});
  window.addEventListener('storage',event=>{if(!event.key||[SETTINGS_KEY,LEARNING_RECORDS_KEY,EXAM_HISTORY_KEY,'alp.platform.state.v2'].includes(event.key))refreshRecommendations()});
}

async function init(){
  setupContentSource();
  bank=await loadQuestionBank({mode:readContentMode(localStorage),storage:localStorage});
  refreshEvidence();
  settings=readJson(SETTINGS_KEY,{});
  refreshMonthlyGoalForecast();
  plan=loadStoredPlan();
  applyOptions(plan||{dailyQuestions:settings.dailyGoal||20,startDate:localDate(),days:7,includeMockExam:true});
  bindEvents();
  renderPlan();
  renderMonthlyGoalPlanRecommendation();
  renderAdaptiveRecommendation();
  if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(console.error);
}

document.addEventListener('DOMContentLoaded',()=>init().catch(error=>{console.error(error);toast(error.message||'학습계획을 불러올 수 없습니다.')}));
