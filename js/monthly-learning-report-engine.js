import {normalizeLearningState} from './platform-learning-store.js';
import {collectLearningAttemptEvents,collectPlanExamEvents,collectPlanFlashcardEvents} from './platform-study-plan-analytics.js';
import {buildStudyPlanHistoryReport} from './study-plan-history-engine.js';

const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const array=value=>Array.isArray(value)?value:[];
const clamp=(value,min,max)=>Math.max(min,Math.min(max,Number(value)||min));
const percent=(part,total)=>total?Math.round(part/total*100):0;
const round=value=>Math.round((Number(value)||0)*10)/10;
const timestamp=value=>{const parsed=typeof value==='number'?value:Date.parse(value||'');return Number.isFinite(parsed)?parsed:null};
const pad=value=>String(value).padStart(2,'0');
const monthKey=value=>{const date=new Date(value);return Number.isNaN(date.getTime())?null:`${date.getFullYear()}-${pad(date.getMonth()+1)}`};
const dayKey=value=>{const date=new Date(value);return Number.isNaN(date.getTime())?null:`${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`};
const addMonths=(value,offset)=>{const date=new Date(value);date.setDate(1);date.setMonth(date.getMonth()+offset);return date};
const daysInMonth=value=>{const date=new Date(value);return new Date(date.getFullYear(),date.getMonth()+1,0).getDate()};
const bilingualName=(value,fallback='분류 없음')=>value?.name?.ko||value?.name?.en||value?.ko||value?.en||fallback;

export function normalizeMonthlyLearningReportOptions(value={}){
  return {months:clamp(value.months||6,3,12),chapterLimit:clamp(value.chapterLimit||8,3,20)};
}

function buildContext(bank={}){
  const questions=new Map(array(bank.questions).filter(row=>row?.id&&row.status==='active').map(row=>[String(row.id),row]));
  const chapters=new Map(array(bank.chapters).filter(row=>row?.id).map(row=>[String(row.id),row]));
  const subjects=new Map(array(bank.subjects).filter(row=>row?.id).map(row=>[String(row.id),row]));
  return {datasetId:String(bank.dataset?.id||''),questions,questionIds:new Set(questions.keys()),chapters,subjects};
}

function collectAttempts(state={},learningRecords={}){
  const rows=collectLearningAttemptEvents(learningRecords),seen=new Set(rows.map(row=>`${row.questionId}|${row.occurredAt}`));
  for(const [questionId,answerValue] of Object.entries(object(normalizeLearningState(state).answers))){
    const answer=object(answerValue),occurredAt=timestamp(answer.answeredAt);if(occurredAt==null)continue;
    const signature=`${questionId}|${occurredAt}`;if(seen.has(signature))continue;seen.add(signature);
    rows.push({questionId:String(questionId),occurredAt,mode:String(answer.mode||'latest'),correct:Boolean(answer.correct),selected:answer.selected??null,bankId:String(answer.bankId||'unknown')});
  }
  return rows.sort((a,b)=>a.occurredAt-b.occurredAt||a.questionId.localeCompare(b.questionId));
}

function collectExamHistoryEvents(value=[]){
  return array(value).map(record=>{const result=object(record?.result),occurredAt=timestamp(record?.submittedAt||record?.completedAt||record?.startedAt);return {id:String(record?.id||''),occurredAt,total:Math.max(0,Number(result.total??record?.total)||0),correct:Math.max(0,Number(result.correctCount??record?.correct)||0),score:Number.isFinite(Number(result.percentage??record?.score))?Number(result.percentage??record?.score):null,passed:Boolean(result.passed??record?.passed),datasetId:String(record?.datasetId||record?.bankId||'unknown'),questionIds:array(record?.questionIds).map(String)};}).filter(row=>row.occurredAt!=null);
}

function mergeExamEvents(state={},examHistory=[]){
  const rows=[...collectPlanExamEvents(state),...collectExamHistoryEvents(examHistory)],deduped=new Map();
  for(const row of rows){const key=row.id||`${row.occurredAt}|${row.total}|${row.score}`;if(!deduped.has(key)||array(row.questionIds).length>array(deduped.get(key)?.questionIds).length)deduped.set(key,row);}
  return [...deduped.values()].sort((a,b)=>a.occurredAt-b.occurredAt);
}

function matchesContext(row,context){
  const ids=array(row.questionIds?.length?row.questionIds:Object.keys(object(row.ratings))).map(String);
  if(ids.length&&context.questionIds.size)return ids.some(id=>context.questionIds.has(id));
  const explicit=String(row.datasetId||row.bankId||'unknown');
  return !context.datasetId||explicit==='unknown'||explicit===context.datasetId;
}

function buildMonths(now,months){
  const current=new Date(now),rows=[];
  current.setDate(1);current.setHours(0,0,0,0);
  for(let offset=months-1;offset>=0;offset-=1){const start=addMonths(current,-offset),key=monthKey(start);rows.push({key,label:`${start.getFullYear()}년 ${start.getMonth()+1}월`,year:start.getFullYear(),month:start.getMonth()+1,startAt:start.getTime(),endAt:addMonths(start,1).getTime()-1,current:key===monthKey(now)});}
  return rows;
}

function monthPace(row,now){
  const start=new Date(row.startAt),elapsed=row.current?Math.max(1,Math.min(daysInMonth(start),new Date(now).getDate())):daysInMonth(start);
  return {questionPace:round(row.questions/elapsed),activeRate:percent(row.activeDays,elapsed),elapsedDays:elapsed};
}

function compareMonths(rows,now){
  const active=rows.filter(row=>row.questions||row.flashcards||row.exams||row.plans);
  if(active.length<2)return {available:false,trend:{id:'insufficient',label:'비교할 이전 활동 월 없음'},deltas:{}};
  const latest=active.at(-1),previous=active.at(-2),latestPace=monthPace(latest,now),previousPace=monthPace(previous,now);
  const rawPaceDelta=previousPace.questionPace?Math.round((latestPace.questionPace-previousPace.questionPace)/previousPace.questionPace*100):latestPace.questionPace?100:0,paceDelta=Math.max(-100,Math.min(100,rawPaceDelta));
  const deltas={questionPace:paceDelta,accuracy:latest.questions&&previous.questions?latest.accuracy-previous.accuracy:0,activeRate:latestPace.activeRate-previousPace.activeRate,examScore:latest.exams&&previous.exams?latest.examAverage-previous.examAverage:0,planExecution:latest.plans&&previous.plans?latest.planExecution-previous.planExecution:0};
  const components=[[deltas.questionPace,.3],[deltas.accuracy,.4],[deltas.activeRate,.2]];if(latest.plans&&previous.plans)components.push([deltas.planExecution,.1]);
  const score=components.reduce((sum,[value,weight])=>sum+value*weight,0),trend=score>=8?{id:'improving',label:'장기 성과 개선'}:score<=-8?{id:'declining',label:'장기 성과 하락'}:{id:'stable',label:'장기 성과 유지'};
  return {available:true,latestKey:latest.key,previousKey:previous.key,latestPace,previousPace,deltas,score:Math.round(score),trend};
}

function buildChapterTrends(attempts,planEntries,context,monthKeys,limit){
  const rows=new Map();
  for(const event of attempts){const question=context.questions.get(event.questionId);if(!question)continue;const chapterId=String(question.chapterId||'unknown'),subjectId=String(question.subjectId||'unknown'),key=monthKey(event.occurredAt);if(!monthKeys.has(key))continue;
    const row=rows.get(chapterId)||{chapterId,chapter:bilingualName(context.chapters.get(chapterId),chapterId),subjectId,subject:bilingualName(context.subjects.get(subjectId),subjectId),attempts:0,correct:0,incorrect:0,months:new Map(),planOccurrences:0,planRemaining:0};
    row.attempts+=1;if(event.correct)row.correct+=1;else row.incorrect+=1;const month=row.months.get(key)||{attempts:0,correct:0};month.attempts+=1;if(event.correct)month.correct+=1;row.months.set(key,month);rows.set(chapterId,row);
  }
  for(const entry of planEntries){for(const chapter of array(entry.focusChapters)){const chapterId=String(chapter.chapterId||'unknown'),row=rows.get(chapterId)||{chapterId,chapter:String(chapter.chapter||chapterId),subjectId:String(chapter.subjectId||'unknown'),subject:String(chapter.subject||chapter.subjectId||'분류 없음'),attempts:0,correct:0,incorrect:0,months:new Map(),planOccurrences:0,planRemaining:0};row.planOccurrences+=1;row.planRemaining+=Math.max(0,Number(chapter.remaining)||0);rows.set(chapterId,row);}}
  return [...rows.values()].map(row=>{const ordered=[...row.months.entries()].sort((a,b)=>a[0].localeCompare(b[0])),latest=ordered.at(-1)?.[1]||{attempts:0,correct:0},previous=ordered.at(-2)?.[1]||null,accuracy=percent(row.correct,row.attempts),latestAccuracy=percent(latest.correct,latest.attempts),accuracyDelta=previous?latestAccuracy-percent(previous.correct,previous.attempts):0;return {...row,months:ordered.length,accuracy,latestAccuracy,accuracyDelta};}).filter(row=>row.incorrect>0||row.planRemaining>0).sort((a,b)=>{
    const severityA=(100-(a.latestAccuracy||a.accuracy))+a.incorrect*4+a.planOccurrences*3+a.planRemaining;
    const severityB=(100-(b.latestAccuracy||b.accuracy))+b.incorrect*4+b.planOccurrences*3+b.planRemaining;
    return severityB-severityA||b.attempts-a.attempts||a.chapter.localeCompare(b.chapter);
  }).slice(0,limit);
}

export function buildMonthlyLearningReport({state={},learningRecords={},examHistory=[],planHistory=[],currentPlan={},bank={},options={},now=Date.now()}={}){
  const normalizedOptions=normalizeMonthlyLearningReportOptions(options),context=buildContext(bank),months=buildMonths(now,normalizedOptions.months),monthMap=new Map(months.map(row=>[row.key,{...row,questions:0,correct:0,flashcards:0,known:0,exams:0,examTotal:0,examPassed:0,plans:0,planExecutionTotal:0,planAccuracyTotal:0,planAccuracyCount:0,activeDateSet:new Set()}])),monthKeys=new Set(monthMap.keys());
  const attempts=collectAttempts(state,learningRecords).filter(event=>monthKeys.has(monthKey(event.occurredAt))).filter(event=>!context.questionIds.size||context.questionIds.has(event.questionId));
  const flashcards=collectPlanFlashcardEvents(state).filter(event=>monthKeys.has(monthKey(event.occurredAt))).filter(event=>matchesContext({...event,ratings:{[event.questionId]:event.rating}},context));
  const exams=mergeExamEvents(state,examHistory).filter(event=>monthKeys.has(monthKey(event.occurredAt))).filter(event=>matchesContext(event,context));
  const planReport=buildStudyPlanHistoryReport({history:planHistory,currentPlan,state,learningRecords,bank,now}),planEntries=planReport.entries.filter(entry=>monthKeys.has(monthKey(entry.range.startDate||entry.archivedAt)));
  for(const event of attempts){const row=monthMap.get(monthKey(event.occurredAt));row.questions+=1;if(event.correct)row.correct+=1;row.activeDateSet.add(dayKey(event.occurredAt));}
  for(const event of flashcards){const row=monthMap.get(monthKey(event.occurredAt));row.flashcards+=1;if(event.rating==='known')row.known+=1;row.activeDateSet.add(dayKey(event.occurredAt));}
  for(const event of exams){const row=monthMap.get(monthKey(event.occurredAt));row.exams+=1;row.examTotal+=Number.isFinite(event.score)?event.score:percent(event.correct,event.total);if(event.passed)row.examPassed+=1;row.activeDateSet.add(dayKey(event.occurredAt));}
  for(const entry of planEntries){const row=monthMap.get(monthKey(entry.range.startDate||entry.archivedAt));row.plans+=1;row.planExecutionTotal+=entry.summary.executionRate;if(entry.summary.gradedItems){row.planAccuracyTotal+=entry.summary.accuracy;row.planAccuracyCount+=1;}}
  const monthly=months.map(base=>{const row=monthMap.get(base.key),activeDays=row.activeDateSet.size;return {...base,questions:row.questions,correct:row.correct,accuracy:percent(row.correct,row.questions),flashcards:row.flashcards,known:row.known,recallRate:percent(row.known,row.flashcards),exams:row.exams,examAverage:row.exams?Math.round(row.examTotal/row.exams):0,examPassed:row.examPassed,plans:row.plans,planExecution:row.plans?Math.round(row.planExecutionTotal/row.plans):0,planAccuracy:row.planAccuracyCount?Math.round(row.planAccuracyTotal/row.planAccuracyCount):0,activeDays,...monthPace({...base,questions:row.questions,activeDays},now)};});
  const activeDates=new Set(monthly.flatMap(row=>[...monthMap.get(row.key).activeDateSet])),totalQuestions=monthly.reduce((sum,row)=>sum+row.questions,0),totalCorrect=monthly.reduce((sum,row)=>sum+row.correct,0),totalFlashcards=monthly.reduce((sum,row)=>sum+row.flashcards,0),totalKnown=monthly.reduce((sum,row)=>sum+row.known,0),totalExams=monthly.reduce((sum,row)=>sum+row.exams,0),totalPlans=monthly.reduce((sum,row)=>sum+row.plans,0);
  const summary={questions:totalQuestions,correct:totalCorrect,accuracy:percent(totalCorrect,totalQuestions),activeDays:activeDates.size,flashcards:totalFlashcards,recallRate:percent(totalKnown,totalFlashcards),exams:totalExams,examAverage:totalExams?Math.round(monthly.reduce((sum,row)=>sum+row.examAverage*row.exams,0)/totalExams):0,plans:totalPlans,planExecution:totalPlans?Math.round(monthly.reduce((sum,row)=>sum+row.planExecution*row.plans,0)/totalPlans):0};
  const chapterTrends=buildChapterTrends(attempts,planEntries,context,monthKeys,normalizedOptions.chapterLimit),comparison=compareMonths(monthly,now),empty=!summary.questions&&!summary.flashcards&&!summary.exams&&!summary.plans;
  return {options:normalizedOptions,datasetId:context.datasetId||null,range:{startMonth:months[0]?.key||null,endMonth:months.at(-1)?.key||null},summary,monthly,comparison,chapterTrends,empty,evidence:{attempts:attempts.length,flashcards:flashcards.length,exams:exams.length,plans:planEntries.length}};
}
