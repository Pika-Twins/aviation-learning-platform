import {buildWeeklyStudyPlan,normalizeStudyPlanOptions} from './study-plan-engine.js';
import {buildAdaptivePlanRecommendation} from './study-plan-adaptive-engine.js';

const DAY=86400000;
const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const array=value=>Array.isArray(value)?value:[];
const clamp=(value,min,max,fallback=min)=>Math.max(min,Math.min(max,Number.isFinite(Number(value))?Number(value):fallback));
const dateKey=value=>{const date=new Date(value);return Number.isNaN(date.getTime())?null:date.toISOString().slice(0,10)};
const dateAt=value=>Date.parse(`${value}T00:00:00Z`);
const monthFromDate=value=>String(value||'').slice(0,7);
const monthEndDate=month=>{const match=/^(\d{4})-(\d{2})$/.exec(String(month||''));if(!match)return null;return new Date(Date.UTC(Number(match[1]),Number(match[2]),0)).toISOString().slice(0,10)};
const roundUpStep=(value,step=5)=>Math.max(step,Math.ceil(Number(value||0)/step)*step);

export function normalizeMonthlyGoalPlanPolicy(value={}){
  return {
    maxDailyIncrease:Math.round(clamp(value.maxDailyIncrease,0,50,15)),
    maxDaysIncrease:Math.round(clamp(value.maxDaysIncrease,0,7,3)),
    dailyStep:Math.round(clamp(value.dailyStep,1,20,5)),
    maxDailyQuestions:Math.round(clamp(value.maxDailyQuestions,20,100,100)),
    maxPlanDays:Math.round(clamp(value.maxPlanDays,3,14,14))
  };
}

function unavailable(base,reason,label){return {available:false,applied:false,bounded:false,reason,status:{id:reason,label},options:base,changes:[],allocation:null};}
function change(field,label,before,after,unit){return before===after?null:{field,label,before,after,unit};}
function mergeChanges(primary=[],secondary=[]){
  const rows=new Map(array(primary).map(row=>[String(row.field),{...row}]));
  for(const row of array(secondary)){
    const key=String(row.field),previous=rows.get(key);
    rows.set(key,previous?{...previous,after:row.after,reason:'monthly-goal'}:{...row,reason:'monthly-goal'});
  }
  return [...rows.values()].filter(row=>String(row.before)!==String(row.after));
}

export function buildMonthlyGoalPlanRecommendation({options={},forecast={},policy={},now=Date.now()}={}){
  const base=normalizeStudyPlanOptions(options),normalizedPolicy=normalizeMonthlyGoalPlanPolicy(policy),goal=object(forecast.goal),metrics=object(forecast.metrics);
  if(!forecast.hasGoal||!goal.id)return unavailable(base,'not-set','연동할 월간 목표 없음');
  const month=String(forecast.month||goal.month||''),startDate=dateKey(dateAt(base.startDate));
  if(!month||!startDate||monthFromDate(startDate)!==month)return unavailable(base,'outside-month','계획 시작일이 목표 월 밖에 있음');
  const endDate=monthEndDate(month),availableCalendarDays=endDate?Math.max(0,Math.floor((dateAt(endDate)-dateAt(startDate))/DAY)+1):0;
  if(!availableCalendarDays)return unavailable(base,'month-ended','목표 월에 배정할 날짜 없음');

  const remainingQuestions=Math.max(0,Number(metrics.questions?.remaining)||0),remainingActiveDays=Math.max(0,Number(metrics.activeDays?.remaining)||0),forecastStatus=String(forecast.status?.id||'unknown');
  const achieved=remainingQuestions===0&&remainingActiveDays===0;
  if(achieved){
    return {available:true,applied:false,bounded:false,reason:'achieved',status:{id:'achieved',label:'월간 목표 달성'},options:base,changes:[],allocation:{month,goalId:String(goal.id),remainingQuestions:0,remainingActiveDays:0,availableCalendarDays,plannedInMonthDays:Math.min(base.days,availableCalendarDays),plannedQuestions:0,residualQuestions:0,residualActiveDays:0,desiredDailyQuestions:base.dailyQuestions,desiredPlanDays:base.days,forecastStatus}};
  }

  const desiredPlanDays=Math.max(base.days,Math.min(availableCalendarDays,remainingActiveDays||base.days)),maxPlanDays=Math.min(normalizedPolicy.maxPlanDays,base.days+normalizedPolicy.maxDaysIncrease),nextDays=Math.min(maxPlanDays,desiredPlanDays);
  const plannedInMonthDays=Math.max(1,Math.min(nextDays,availableCalendarDays)),remainingStudyDays=Math.max(1,remainingActiveDays||Number(forecast.daysAvailable)||availableCalendarDays),desiredDailyQuestions=remainingQuestions?roundUpStep(Math.ceil(remainingQuestions/remainingStudyDays),normalizedPolicy.dailyStep):base.dailyQuestions;
  const maxDaily=Math.min(normalizedPolicy.maxDailyQuestions,base.dailyQuestions+normalizedPolicy.maxDailyIncrease),nextDailyQuestions=Math.max(base.dailyQuestions,Math.min(maxDaily,desiredDailyQuestions));
  const plannedQuestions=Math.min(remainingQuestions,nextDailyQuestions*plannedInMonthDays),residualQuestions=Math.max(0,remainingQuestions-plannedQuestions),residualActiveDays=Math.max(0,remainingActiveDays-plannedInMonthDays),bounded=desiredPlanDays>nextDays||desiredDailyQuestions>nextDailyQuestions;
  const next=normalizeStudyPlanOptions({...base,days:nextDays,dailyQuestions:nextDailyQuestions}),changes=[change('dailyQuestions','일일 문제 목표',base.dailyQuestions,next.dailyQuestions,'문제'),change('days','계획 기간',base.days,next.days,'일')].filter(Boolean),applied=changes.length>0;
  const status=bounded?{id:'bounded',label:'안전 범위 내 일부 반영'}:applied?{id:'adjusted',label:'월간 목표 자동 반영'}:{id:'aligned',label:'현재 설정으로 목표 반영 가능'};
  return {available:true,applied,bounded,reason:status.id,status,options:next,changes,allocation:{month,goalId:String(goal.id),remainingQuestions,remainingActiveDays,availableCalendarDays,plannedInMonthDays,plannedQuestions,residualQuestions,residualActiveDays,desiredDailyQuestions,desiredPlanDays,forecastStatus}};
}

export function attachMonthlyGoalPlanLink(plan={},recommendation={},now=Date.now()){
  if(!recommendation.available||!recommendation.allocation||recommendation.reason==='achieved')return plan;
  const allocation={...recommendation.allocation},month=String(allocation.month||''),monthDays=array(plan.days).filter(day=>String(day.date||'').startsWith(month));
  const plannedQuestions=monthDays.flatMap(day=>array(day.tasks)).filter(task=>task.type!=='flashcards').reduce((sum,task)=>sum+Math.max(0,Number(task.count)||0),0),plannedInMonthDays=monthDays.length;
  allocation.plannedQuestions=Math.min(allocation.remainingQuestions,plannedQuestions);
  allocation.plannedInMonthDays=plannedInMonthDays;
  allocation.residualQuestions=Math.max(0,allocation.remainingQuestions-plannedQuestions);
  allocation.residualActiveDays=Math.max(0,allocation.remainingActiveDays-plannedInMonthDays);
  const bounded=Boolean(recommendation.bounded||allocation.residualQuestions||allocation.residualActiveDays);
  return {...plan,monthlyGoal:{schemaVersion:1,linkedAt:new Date(now).toISOString(),status:{...(bounded?{id:'bounded',label:'안전 범위 내 일부 반영'}:recommendation.status)},bounded,applied:Boolean(recommendation.applied),changes:array(recommendation.changes).map(row=>({...row})),allocation}};
}

export function buildMonthlyGoalLinkedWeeklyStudyPlan({bank={},state={},options={},forecast={},policy={},now=Date.now()}={}){
  const recommendation=buildMonthlyGoalPlanRecommendation({options,forecast,policy,now}),plan=buildWeeklyStudyPlan({bank,state,options:recommendation.available?recommendation.options:options,now});
  return {plan:attachMonthlyGoalPlanLink(plan,recommendation,now),recommendation};
}

export function buildMonthlyGoalLinkedAdaptiveRecommendation({plan={},state={},learningRecords={},bank={},forecast={},adaptivePolicy={},monthlyGoalPolicy={},now=Date.now()}={}){
  const adaptive=buildAdaptivePlanRecommendation({plan,state,learningRecords,bank,policy:adaptivePolicy,now});
  if(!adaptive.available)return {...adaptive,monthlyGoal:unavailable(normalizeStudyPlanOptions({}),'adaptive-unavailable','적응형 추천 없음')};
  const monthlyGoal=buildMonthlyGoalPlanRecommendation({options:adaptive.options,forecast,policy:{maxDailyIncrease:5,maxDaysIncrease:2,...monthlyGoalPolicy},now}),options=monthlyGoal.available?monthlyGoal.options:adaptive.options,changes=mergeChanges(adaptive.changes,monthlyGoal.changes);
  return {...adaptive,options,changes,monthlyGoal};
}

export function buildMonthlyGoalLinkedAdaptiveWeeklyStudyPlan({plan={},state={},learningRecords={},bank={},forecast={},adaptivePolicy={},monthlyGoalPolicy={},now=Date.now()}={}){
  const recommendation=buildMonthlyGoalLinkedAdaptiveRecommendation({plan,state,learningRecords,bank,forecast,adaptivePolicy,monthlyGoalPolicy,now});
  if(!recommendation.available)throw new Error(recommendation.strategy.detail);
  const next=buildWeeklyStudyPlan({bank,state,options:recommendation.options,now}),adaptivePlan={...next,adaptation:{schemaVersion:1,sourcePlanId:recommendation.sourcePlanId,generatedAt:recommendation.generatedAt,strategy:{...recommendation.strategy},confidence:{...recommendation.confidence},previousSummary:{...recommendation.analytics.summary},preferredChapters:recommendation.focusChapters.map(row=>({...row})),changes:recommendation.changes.map(row=>({...row}))}};
  return {plan:attachMonthlyGoalPlanLink(adaptivePlan,recommendation.monthlyGoal,now),recommendation};
}

export function summarizeMonthlyGoalPlanLink(value={}){
  const link=object(value?.monthlyGoal),allocation=object(link.allocation);
  return {linked:Boolean(allocation.goalId),status:object(link.status),bounded:Boolean(link.bounded),applied:Boolean(link.applied),month:String(allocation.month||''),goalId:String(allocation.goalId||''),plannedQuestions:Math.max(0,Number(allocation.plannedQuestions)||0),plannedInMonthDays:Math.max(0,Number(allocation.plannedInMonthDays)||0),residualQuestions:Math.max(0,Number(allocation.residualQuestions)||0),residualActiveDays:Math.max(0,Number(allocation.residualActiveDays)||0)};
}
