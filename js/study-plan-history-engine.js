import {normalizeWeeklyStudyPlan} from './study-plan-engine.js';
import {buildStudyPlanAnalytics} from './platform-study-plan-analytics.js';

const HISTORY_LIMIT=24;
const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const array=value=>Array.isArray(value)?value:[];
const clone=value=>JSON.parse(JSON.stringify(value??null));
const average=(total,count)=>count?Math.round(total/count):0;
const timestamp=value=>{const parsed=Date.parse(value||'');return Number.isFinite(parsed)?parsed:0};
const number=value=>Number.isFinite(Number(value))?Number(value):0;

function compactSummary(value={}){
  const row=object(value);
  return {plannedTasks:number(row.plannedTasks),completedTasks:number(row.completedTasks),manualCompletionRate:number(row.manualCompletionRate),verifiedTasks:number(row.verifiedTasks),plannedItems:number(row.plannedItems),fulfilledItems:number(row.fulfilledItems),executionRate:number(row.executionRate),correctItems:number(row.correctItems),gradedItems:number(row.gradedItems),accuracy:number(row.accuracy),activeDays:number(row.activeDays),onTrackDays:number(row.onTrackDays),overdueTasks:number(row.overdueTasks),remainingItems:number(row.remainingItems)};
}

function compactChapter(row={}){
  return {chapterId:String(row.chapterId||'unknown'),chapter:String(row.chapter||row.chapterId||'분류 없음'),subjectId:String(row.subjectId||'unknown'),subject:String(row.subject||row.subjectId||'분류 없음'),planned:number(row.planned),attempted:number(row.attempted),remaining:number(row.remaining),executionRate:number(row.executionRate),accuracy:number(row.accuracy)};
}

export function normalizeStudyPlanHistory(value=[]){
  const rows=array(value).filter(item=>item&&typeof item==='object').map(item=>({
    id:String(item.id||`${item.planId||'plan'}@${item.archivedAt||item.updatedAt||item.createdAt||'snapshot'}`),planId:String(item.planId||item.id||''),datasetId:String(item.datasetId||'unknown'),archivedAt:String(item.archivedAt||item.updatedAt||item.createdAt||''),createdAt:String(item.createdAt||''),updatedAt:String(item.updatedAt||''),range:{startDate:String(item.range?.startDate||item.options?.startDate||''),endDate:String(item.range?.endDate||'')},options:{startDate:String(item.options?.startDate||''),days:Math.max(0,number(item.options?.days)),dailyQuestions:Math.max(0,number(item.options?.dailyQuestions)),includeMockExam:item.options?.includeMockExam!==false,preferredChapterIds:array(item.options?.preferredChapterIds).map(String)},summary:compactSummary(item.summary),status:{id:String(item.status?.id||'archived'),label:String(item.status?.label||'보관됨')},focusChapters:array(item.focusChapters).slice(0,12).map(compactChapter),adaptation:item.adaptation?clone(item.adaptation):null
  })).filter(row=>row.planId);
  const deduped=new Map();
  for(const row of rows.sort((a,b)=>timestamp(b.archivedAt)-timestamp(a.archivedAt)))if(!deduped.has(row.id))deduped.set(row.id,row);
  return [...deduped.values()].slice(0,HISTORY_LIMIT);
}

export function archiveStudyPlan(history=[],{plan={},state={},learningRecords={},bank={},now=Date.now()}={}){
  const normalizedPlan=normalizeWeeklyStudyPlan(plan);
  if(!normalizedPlan.id)return normalizeStudyPlanHistory(history);
  const analytics=buildStudyPlanAnalytics({plan:normalizedPlan,state,learningRecords,bank,now});
  if(!analytics.hasPlan||analytics.datasetMismatch)return normalizeStudyPlanHistory(history);
  const archivedAt=new Date(now).toISOString(),entry={id:`${normalizedPlan.id}@${archivedAt}`,planId:normalizedPlan.id,datasetId:normalizedPlan.datasetId,archivedAt,createdAt:normalizedPlan.createdAt||'',updatedAt:normalizedPlan.updatedAt||'',range:{...analytics.range},options:clone(normalizedPlan.options),summary:compactSummary(analytics.summary),status:{...analytics.status},focusChapters:analytics.chapters.slice(0,12).map(compactChapter),adaptation:normalizedPlan.adaptation?clone(normalizedPlan.adaptation):null};
  return normalizeStudyPlanHistory([entry,...normalizeStudyPlanHistory(history)]);
}

function liveEntry({plan,state,learningRecords,bank,now}){
  const normalizedPlan=normalizeWeeklyStudyPlan(plan);
  if(!normalizedPlan.id)return null;
  const analytics=buildStudyPlanAnalytics({plan:normalizedPlan,state,learningRecords,bank,now});
  if(!analytics.hasPlan||analytics.datasetMismatch)return null;
  return {id:`current:${normalizedPlan.id}`,planId:normalizedPlan.id,datasetId:normalizedPlan.datasetId,archivedAt:null,createdAt:normalizedPlan.createdAt||'',updatedAt:normalizedPlan.updatedAt||'',range:{...analytics.range},options:clone(normalizedPlan.options),summary:compactSummary(analytics.summary),status:{...analytics.status},focusChapters:analytics.chapters.slice(0,12).map(compactChapter),adaptation:normalizedPlan.adaptation?clone(normalizedPlan.adaptation):null,current:true};
}

export function compareStudyPlanEntries(current,previous){
  if(!current||!previous)return {available:false,deltas:{},trend:{id:'insufficient',label:'비교할 이전 계획 없음'}};
  const deltas={executionRate:current.summary.executionRate-previous.summary.executionRate,accuracy:current.summary.accuracy-previous.summary.accuracy,manualCompletionRate:current.summary.manualCompletionRate-previous.summary.manualCompletionRate,activeDays:current.summary.activeDays-previous.summary.activeDays,remainingItems:current.summary.remainingItems-previous.summary.remainingItems};
  const score=deltas.executionRate+deltas.accuracy-deltas.remainingItems/Math.max(1,current.summary.plannedItems)*100;
  const trend=score>=10?{id:'improving',label:'성과 개선'}:score<=-10?{id:'declining',label:'성과 하락'}:{id:'stable',label:'성과 유지'};
  return {available:true,deltas,trend,score:Math.round(score)};
}

export function buildStudyPlanHistoryReport({history=[],currentPlan={},state={},learningRecords={},bank={},now=Date.now()}={}){
  const datasetId=String(bank.dataset?.id||''),current=liveEntry({plan:currentPlan,state,learningRecords,bank,now}),archived=normalizeStudyPlanHistory(history).filter(row=>!datasetId||row.datasetId===datasetId);
  const entries=[...(current?[current]:[]),...archived].sort((a,b)=>Number(Boolean(b.current))-Number(Boolean(a.current))||timestamp(b.range.startDate||b.archivedAt)-timestamp(a.range.startDate||a.archivedAt)||timestamp(b.archivedAt)-timestamp(a.archivedAt));
  const comparison=compareStudyPlanEntries(entries[0],entries[1]);
  const completed=entries.filter(row=>row.summary.executionRate>=80&&(!row.summary.gradedItems||row.summary.accuracy>=75)).length;
  const averageSummary={executionRate:average(entries.reduce((sum,row)=>sum+row.summary.executionRate,0),entries.length),accuracy:average(entries.reduce((sum,row)=>sum+row.summary.accuracy,0),entries.length),manualCompletionRate:average(entries.reduce((sum,row)=>sum+row.summary.manualCompletionRate,0),entries.length)};
  const chapterMap=new Map();
  for(const entry of entries){for(const chapter of entry.focusChapters){const rows=chapterMap.get(chapter.chapterId)||[];rows.push({...chapter,planId:entry.planId,startDate:entry.range.startDate});chapterMap.set(chapter.chapterId,rows)}}
  const chapterTrends=[...chapterMap.entries()].map(([chapterId,rows])=>{const latest=rows[0],previous=rows[1],accuracyDelta=previous?latest.accuracy-previous.accuracy:0,remainingDelta=previous?latest.remaining-previous.remaining:0;return {...latest,chapterId,occurrences:rows.length,accuracyDelta,remainingDelta};}).sort((a,b)=>b.remaining-a.remaining||a.accuracy-b.accuracy||b.occurrences-a.occurrences).slice(0,8);
  return {datasetId:datasetId||null,entries,comparison,average:averageSummary,chapterTrends,summary:{plans:entries.length,archived:archived.length,successfulPlans:completed,currentIncluded:Boolean(current)},empty:entries.length===0};
}

export const studyPlanHistoryLimit=HISTORY_LIMIT;
