import {buildWeeklyStudyPlan,normalizeStudyPlanOptions,normalizeWeeklyStudyPlan} from './study-plan-engine.js';
import {buildStudyPlanAnalytics} from './platform-study-plan-analytics.js';

const DAY=86400000;
const array=value=>Array.isArray(value)?value:[];
const clamp=(value,min,max)=>Math.max(min,Math.min(max,Number(value)||min));
const unique=values=>[...new Set(values.filter(Boolean).map(String))];
const dateKey=value=>{const date=new Date(value);return Number.isNaN(date.getTime())?new Date().toISOString().slice(0,10):date.toISOString().slice(0,10)};
const addDays=(date,days)=>dateKey(Date.parse(`${date}T00:00:00Z`)+days*DAY);
const roundStep=(value,step=5)=>Math.max(step,Math.round(Number(value||step)/step)*step);
const decreaseStep=(value,factor)=>Math.max(5,Math.min(Number(value)-5,roundStep(Number(value)*factor)));
const increaseStep=(value,factor)=>Math.min(100,Math.max(Number(value)+5,roundStep(Number(value)*factor)));

export function normalizeAdaptivePlanPolicy(value={}){
  return {
    weakAccuracy:clamp(value.weakAccuracy||75,50,90),
    growthAccuracy:clamp(value.growthAccuracy||85,70,100),
    growthExecution:clamp(value.growthExecution||90,70,100),
    maxFocusChapters:clamp(value.maxFocusChapters||3,1,5)
  };
}

function nextStartDate(plan,now){
  const today=dateKey(now),lastDate=plan.days.at(-1)?.date||plan.options.startDate||today,next=addDays(lastDate,1);
  return next>today?next:today;
}

function chapterPriority(rows=[],policy){
  return [...rows]
    .filter(row=>row.remaining>0||(row.attempted>0&&row.accuracy<policy.weakAccuracy))
    .sort((a,b)=>b.remaining-a.remaining||a.accuracy-b.accuracy||b.planned-a.planned||String(a.chapterId).localeCompare(String(b.chapterId)))
    .slice(0,policy.maxFocusChapters)
    .map(row=>({chapterId:String(row.chapterId),chapter:String(row.chapter||row.chapterId),remaining:Number(row.remaining)||0,accuracy:Number(row.accuracy)||0,planned:Number(row.planned)||0}));
}

function strategyFor(summary,base,status,policy){
  const execution=Number(summary.executionRate)||0,accuracy=Number(summary.accuracy)||0,activeDays=Number(summary.activeDays)||0,graded=Number(summary.gradedItems)||0;
  if(status?.id==='upcoming'||(!activeDays&&!graded))return {id:'evidence-wait',label:'현재 설정 유지',detail:'아직 실행 근거가 부족해 기존 학습량을 유지합니다.',dailyQuestions:base.dailyQuestions,days:base.days,includeMockExam:base.includeMockExam};
  if(execution<50)return {id:'recovery',label:'회복형 계획',detail:'실행 가능한 수준으로 하루 분량을 줄이고 학습 기간을 늘립니다.',dailyQuestions:decreaseStep(base.dailyQuestions,.7),days:base.days+3,includeMockExam:false};
  if(execution<75)return {id:'stabilize',label:'안정화 계획',detail:'미실행 작업을 회수할 수 있도록 하루 분량을 낮추고 기간을 소폭 늘립니다.',dailyQuestions:decreaseStep(base.dailyQuestions,.85),days:base.days+2,includeMockExam:accuracy>=policy.weakAccuracy&&base.includeMockExam};
  if(graded>0&&accuracy<70)return {id:'remediation',label:'취약 보완 계획',detail:'새 문제 확대보다 오답과 취약 단원 보완에 집중합니다.',dailyQuestions:decreaseStep(base.dailyQuestions,.9),days:base.days+1,includeMockExam:false};
  if(execution>=policy.growthExecution&&accuracy>=policy.growthAccuracy&&activeDays>=Math.max(2,Math.floor(base.days*.5)))return {id:'growth',label:'점진 확장 계획',detail:'실행률과 정답률이 안정적이므로 하루 목표를 한 단계 높입니다.',dailyQuestions:increaseStep(base.dailyQuestions,1.1),days:base.days,includeMockExam:base.includeMockExam};
  return {id:'balanced',label:'균형 유지 계획',detail:'현재 학습량을 유지하면서 미달 단원을 우선 배치합니다.',dailyQuestions:base.dailyQuestions,days:base.days,includeMockExam:base.includeMockExam};
}

function confidenceFor(summary){
  const evidence=(Number(summary.gradedItems)||0)+(Number(summary.activeDays)||0)*5;
  if(evidence>=50)return {id:'high',label:'근거 충분'};
  if(evidence>=15)return {id:'medium',label:'근거 보통'};
  return {id:'low',label:'근거 부족'};
}

function buildChanges(base,next,focus){
  const changes=[];
  if(base.dailyQuestions!==next.dailyQuestions)changes.push({field:'dailyQuestions',label:'일일 문제 목표',before:base.dailyQuestions,after:next.dailyQuestions,unit:'문제'});
  if(base.days!==next.days)changes.push({field:'days',label:'계획 기간',before:base.days,after:next.days,unit:'일'});
  if(base.includeMockExam!==next.includeMockExam)changes.push({field:'includeMockExam',label:'마지막 날 모의시험',before:base.includeMockExam?'포함':'제외',after:next.includeMockExam?'포함':'제외',unit:''});
  if(focus.length)changes.push({field:'preferredChapterIds',label:'우선 단원',before:'자동 분산',after:focus.map(row=>row.chapter).join(', '),unit:''});
  return changes;
}

export function buildAdaptivePlanRecommendation({plan={},state={},learningRecords={},bank={},policy={},now=Date.now()}={}){
  const normalizedPlan=normalizeWeeklyStudyPlan(plan),normalizedPolicy=normalizeAdaptivePlanPolicy(policy),analytics=buildStudyPlanAnalytics({plan:normalizedPlan,state,learningRecords,bank,now});
  if(!analytics.hasPlan||analytics.datasetMismatch){
    return {available:false,datasetMismatch:Boolean(analytics.datasetMismatch),analytics,strategy:{id:'unavailable',label:'분석할 계획 없음',detail:analytics.status?.detail||'주간 계획을 먼저 생성하세요.'},confidence:{id:'low',label:'근거 없음'},focusChapters:[],changes:[],options:null};
  }
  const base=normalizeStudyPlanOptions(normalizedPlan.options),strategy=strategyFor(analytics.summary,base,analytics.status,normalizedPolicy),focusChapters=chapterPriority(analytics.chapters,normalizedPolicy);
  const options=normalizeStudyPlanOptions({
    startDate:nextStartDate(normalizedPlan,now),
    days:clamp(strategy.days,3,14),
    dailyQuestions:clamp(strategy.dailyQuestions,5,100),
    includeMockExam:strategy.includeMockExam,
    preferredChapterIds:focusChapters.map(row=>row.chapterId)
  });
  const confidence=confidenceFor(analytics.summary),changes=buildChanges(base,options,focusChapters);
  return {available:true,datasetMismatch:false,analytics,strategy,confidence,focusChapters,changes,options,sourcePlanId:normalizedPlan.id,generatedAt:new Date(now).toISOString()};
}

export function buildAdaptiveWeeklyStudyPlan({plan={},state={},learningRecords={},bank={},policy={},now=Date.now()}={}){
  const recommendation=buildAdaptivePlanRecommendation({plan,state,learningRecords,bank,policy,now});
  if(!recommendation.available)throw new Error(recommendation.strategy.detail);
  const next=buildWeeklyStudyPlan({bank,state,options:recommendation.options,now});
  return {
    ...next,
    adaptation:{
      schemaVersion:1,
      sourcePlanId:recommendation.sourcePlanId,
      generatedAt:recommendation.generatedAt,
      strategy:{...recommendation.strategy},
      confidence:{...recommendation.confidence},
      previousSummary:{...recommendation.analytics.summary},
      preferredChapters:recommendation.focusChapters.map(row=>({...row})),
      changes:recommendation.changes.map(row=>({...row}))
    }
  };
}

export function summarizeAdaptivePlan(value={}){
  const plan=normalizeWeeklyStudyPlan(value),adaptation=plan.adaptation||{};
  return {adaptive:Boolean(adaptation.sourcePlanId),strategy:adaptation.strategy||null,confidence:adaptation.confidence||null,preferredChapterIds:unique(plan.options.preferredChapterIds),sourcePlanId:String(adaptation.sourcePlanId||'')};
}
