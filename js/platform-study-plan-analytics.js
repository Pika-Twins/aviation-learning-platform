import {normalizeLearningState} from './platform-learning-store.js';
import {normalizeWeeklyStudyPlan} from './study-plan-engine.js';

const DAY=86400000;
const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const array=value=>Array.isArray(value)?value:[];
const percent=(part,total)=>total?Math.round(part/total*100):0;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,Number(value)||min));
const timestamp=value=>{const parsed=typeof value==='number'?value:Date.parse(value||'');return Number.isFinite(parsed)?parsed:null};
const pad=value=>String(value).padStart(2,'0');
const dateKey=value=>{const date=new Date(value);return Number.isNaN(date.getTime())?null:`${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`};
const endOfDate=value=>{const parsed=new Date(`${value}T23:59:59.999`).getTime();return Number.isFinite(parsed)?parsed:null};
const startOfDate=value=>{const parsed=new Date(`${value}T00:00:00`).getTime();return Number.isFinite(parsed)?parsed:null};
const bilingualName=(value,fallback='분류 없음')=>value?.name?.ko||value?.name?.en||value?.ko||value?.en||fallback;
const latestBy=(events,key='questionId')=>{
  const rows=new Map();
  for(const event of events){const id=event[key];if(!id)continue;const previous=rows.get(id);if(!previous||event.occurredAt>=previous.occurredAt)rows.set(id,event);}
  return rows;
};

export function normalizeStudyPlanAnalyticsOptions(value={}){
  return {taskLimit:clamp(value.taskLimit||10,3,30),chapterLimit:clamp(value.chapterLimit||8,3,20)};
}

export function collectLearningAttemptEvents(value={}){
  const store=object(value),records=object(store.records||store),events=[],seen=new Set();
  for(const [recordId,recordValue] of Object.entries(records)){
    const record=object(recordValue),questionId=String(record.questionId||recordId||'');
    if(!questionId)continue;
    for(const history of array(record.history)){
      const occurredAt=timestamp(history?.at||history?.answeredAt);if(occurredAt==null)continue;
      const mode=String(history?.mode||'study'),correct=Boolean(history?.correct),signature=`${questionId}|${occurredAt}|${mode}|${history?.selected??''}`;
      if(seen.has(signature))continue;seen.add(signature);
      events.push({questionId,occurredAt,mode,correct,selected:history?.selected??null});
    }
  }
  return events.sort((a,b)=>a.occurredAt-b.occurredAt||a.questionId.localeCompare(b.questionId));
}

export function collectPlanFlashcardEvents(state={}){
  const events=[];
  for(const session of array(normalizeLearningState(state).sessions)){
    if(session?.type!=='flashcards')continue;
    const occurredAt=timestamp(session.endedAt||session.completedAt||session.updatedAt||session.startedAt);if(occurredAt==null)continue;
    for(const [questionId,rating] of Object.entries(object(session.ratings))){
      if(!questionId||!['again','hard','known'].includes(rating))continue;
      events.push({questionId:String(questionId),rating,occurredAt,datasetId:String(session.datasetId||session.bankId||'unknown'),sessionId:String(session.id||'')});
    }
  }
  return events.sort((a,b)=>a.occurredAt-b.occurredAt||a.questionId.localeCompare(b.questionId));
}

export function collectPlanExamEvents(state={}){
  return array(normalizeLearningState(state).sessions).filter(session=>session?.type==='exam').map(session=>{
    const occurredAt=timestamp(session.completedAt||session.submittedAt||session.updatedAt||session.startedAt);
    return {id:String(session.id||''),occurredAt,total:Math.max(0,Number(session.total)||0),correct:Math.max(0,Number(session.correct)||0),score:Number.isFinite(Number(session.score))?Number(session.score):null,passed:Boolean(session.passed),datasetId:String(session.datasetId||session.bankId||'unknown'),questionIds:array(session.questionIds).map(String)};
  }).filter(row=>row.occurredAt!=null).sort((a,b)=>a.occurredAt-b.occurredAt);
}

function buildContext(bank={}){
  const questions=new Map(array(bank.questions).filter(row=>row?.id&&row.status==='active').map(row=>[String(row.id),row]));
  const chapters=new Map(array(bank.chapters).filter(row=>row?.id).map(row=>[String(row.id),row]));
  const subjects=new Map(array(bank.subjects).filter(row=>row?.id).map(row=>[String(row.id),row]));
  return {questions,chapters,subjects,questionIds:new Set(questions.keys())};
}

function sessionMatchesContext(row,datasetId,questionIds){
  const ids=array(row.questionIds?.length?row.questionIds:Object.keys(object(row.ratings))).map(String);
  if(ids.length&&questionIds.size)return ids.some(id=>questionIds.has(id));
  return !datasetId||row.datasetId==='unknown'||row.datasetId===datasetId;
}

function planRange(plan){
  const dates=plan.days.map(day=>day.date).filter(Boolean),startDate=dates[0]||plan.options.startDate,endDate=dates.at(-1)||plan.options.startDate;
  return {startDate,endDate,startAt:startOfDate(startDate),endAt:endOfDate(endDate)};
}

function buildTaskOutcome({task,day,plan,attempts,flashcards,exams,now}){
  const planned=Math.max(0,Number(task.count)||0),questionIds=array(task.questionIds).map(String),scheduledAt=endOfDate(day.date),manualCompleted=Boolean(plan.completions?.[task.id]);
  let actual=0,correct=0,graded=0,detail='',score=null;
  if(task.type==='flashcards'){
    const events=flashcards.filter(event=>dateKey(event.occurredAt)===day.date);actual=events.length;correct=events.filter(event=>event.rating==='known').length;graded=events.length;detail=events.length?`알겠음 ${correct}개 · 다시/어려움 ${events.length-correct}개`:'평가 기록 없음';
  }else if(task.type==='exam'){
    const session=[...exams].reverse().find(event=>dateKey(event.occurredAt)===day.date);
    if(session){actual=session.total;correct=session.correct;graded=session.total;score=session.score;detail=`${session.total}문제 · ${session.score??percent(session.correct,session.total)}%${session.passed?' · 합격':' · 불합격'}`;}else detail='시험 기록 없음';
  }else if(questionIds.length){
    const relevant=attempts.filter(event=>questionIds.includes(event.questionId)),latest=latestBy(relevant);actual=latest.size;correct=[...latest.values()].filter(event=>event.correct).length;graded=actual;detail=actual?`${actual}/${planned}문제 실행 · 정답 ${correct}개`:'풀이 기록 없음';
  }else{
    const relevant=attempts.filter(event=>event.mode==='study'&&dateKey(event.occurredAt)===day.date);actual=relevant.length;correct=relevant.filter(event=>event.correct).length;graded=actual;detail=actual?`${actual}문제 실행 · 정답 ${correct}개`:'풀이 기록 없음';
  }
  const fulfilled=Math.min(planned,actual),executionRate=percent(fulfilled,planned),overdue=scheduledAt!=null&&scheduledAt<now&&!manualCompleted&&fulfilled<planned;
  const status=fulfilled>=planned&&planned>0?'verified':fulfilled>0?'partial':overdue?'missed':manualCompleted?'manual':'pending';
  return {id:String(task.id||''),dayIndex:day.index,date:day.date,type:String(task.type||'practice'),title:String(task.title||'학습 작업'),target:String(task.target||''),planned,actual,fulfilled,executionRate,correct,graded,accuracy:percent(correct,graded),score,manualCompleted,completionAt:plan.completions?.[task.id]||null,overdue,status,detail,questionIds};
}

function buildChapterRows(taskRows,attempts,context){
  const latest=latestBy(attempts),rows=new Map();
  for(const task of taskRows){
    for(const questionId of task.questionIds){
      const question=context.questions.get(questionId);if(!question)continue;
      const chapterId=String(question.chapterId||'unknown'),subjectId=String(question.subjectId||'unknown'),row=rows.get(chapterId)||{chapterId,chapter:bilingualName(context.chapters.get(chapterId),chapterId),subjectId,subject:bilingualName(context.subjects.get(subjectId),subjectId),questionIds:new Set(),attemptedIds:new Set(),correct:0};
      if(row.questionIds.has(questionId))continue;row.questionIds.add(questionId);
      const event=latest.get(questionId);if(event){row.attemptedIds.add(questionId);if(event.correct)row.correct+=1;}
      rows.set(chapterId,row);
    }
  }
  return [...rows.values()].map(row=>{const planned=row.questionIds.size,attempted=row.attemptedIds.size;return {...row,questionIds:[...row.questionIds],attemptedIds:[...row.attemptedIds],planned,attempted,remaining:Math.max(0,planned-attempted),executionRate:percent(attempted,planned),accuracy:percent(row.correct,attempted)};}).sort((a,b)=>b.remaining-a.remaining||a.accuracy-b.accuracy||b.planned-a.planned||a.chapter.localeCompare(b.chapter));
}

function buildStatus(plan,range,summary,now){
  const start=range.startAt,end=range.endAt;
  if(now<start)return {id:'upcoming',label:'시작 전',detail:`${range.startDate}부터 계획이 시작됩니다.`};
  if(now<=end){
    if(summary.executionRate>=100)return {id:'on-track',label:'목표 달성',detail:'현재까지 계획한 학습량을 모두 실행했습니다.'};
    if(summary.executionRate>=70)return {id:'progressing',label:'진행 중',detail:'계획 대비 실행량이 안정적으로 진행되고 있습니다.'};
    return {id:'behind',label:'보완 필요',detail:'남은 기간에 미실행 작업을 우선 배치하세요.'};
  }
  if(summary.executionRate>=100)return {id:'completed',label:'계획 완료',detail:'계획 기간의 실행 목표를 달성했습니다.'};
  if(summary.executionRate>=70)return {id:'mostly-completed',label:'대부분 완료',detail:'남은 작업을 다음 계획의 첫 복습으로 이어가세요.'};
  return {id:'incomplete',label:'계획 미달',detail:'미실행 작업과 취약 단원을 다음 계획에 다시 포함하세요.'};
}

function buildRecommendation(summary,chapters,status){
  const weak=chapters.find(row=>row.attempted&&row.accuracy<70)||chapters.find(row=>row.remaining>0);
  if(status.id==='upcoming')return {label:'계획 확인',detail:'시작일과 일일 목표를 확인한 뒤 첫 작업부터 진행하세요.',href:'study-plan.html'};
  if(summary.overdueTasks>0)return {label:'미실행 작업 보완',detail:`기한이 지난 작업 ${summary.overdueTasks}개를 먼저 완료하세요.`,href:'study-plan.html'};
  if(weak)return {label:`${weak.chapter} 보완`,detail:weak.remaining?`계획 문제 ${weak.remaining}개가 아직 실행되지 않았습니다.`:`계획 실행 정답률이 ${weak.accuracy}%입니다.`,href:`index.html?mode=adaptive&chapter=${encodeURIComponent(weak.chapterId)}`};
  if(summary.accuracy<80&&summary.gradedItems>0)return {label:'오답 복습',detail:`계획 학습 정답률 ${summary.accuracy}%를 오답 복습으로 보완하세요.`,href:'index.html?mode=wrong'};
  return {label:'다음 계획 준비',detail:'현재 계획 결과를 유지하면서 다음 주 학습량을 생성하세요.',href:'study-plan.html'};
}

export function buildStudyPlanAnalytics({plan={},state={},learningRecords={},bank={},options={},now=Date.now()}={}){
  const normalizedOptions=normalizeStudyPlanAnalyticsOptions(options),normalizedPlan=normalizeWeeklyStudyPlan(plan),context=buildContext(bank),datasetId=String(bank.dataset?.id||''),hasPlan=Boolean(normalizedPlan.id&&normalizedPlan.days.length),datasetMismatch=Boolean(hasPlan&&datasetId&&normalizedPlan.datasetId!==datasetId);
  if(!hasPlan||datasetMismatch)return {hasPlan,datasetMismatch,datasetId:datasetId||null,planId:normalizedPlan.id||null,options:normalizedOptions,summary:{},days:[],tasks:[],chapters:[],status:{id:datasetMismatch?'dataset-mismatch':'empty',label:datasetMismatch?'다른 문제은행 계획':'계획 없음',detail:datasetMismatch?'현재 문제은행으로 계획을 다시 생성하세요.':'주간 학습계획을 먼저 생성하세요.'},recommendation:{label:'주간 계획 만들기',detail:'현재 학습기록을 기준으로 날짜별 목표를 생성합니다.',href:'study-plan.html'},empty:true};
  const range=planRange(normalizedPlan),inRange=event=>event.occurredAt>=range.startAt&&event.occurredAt<=range.endAt;
  const attempts=collectLearningAttemptEvents(learningRecords).filter(inRange).filter(event=>!context.questionIds.size||context.questionIds.has(event.questionId));
  const flashcards=collectPlanFlashcardEvents(state).filter(inRange).filter(event=>sessionMatchesContext({...event,ratings:{[event.questionId]:event.rating}},datasetId,context.questionIds));
  const exams=collectPlanExamEvents(state).filter(inRange).filter(event=>sessionMatchesContext(event,datasetId,context.questionIds));
  const tasks=normalizedPlan.days.flatMap(day=>day.tasks.map(task=>buildTaskOutcome({task,day,plan:normalizedPlan,attempts,flashcards,exams,now})));
  const days=normalizedPlan.days.map(day=>{
    const rows=tasks.filter(task=>task.dayIndex===day.index),planned=rows.reduce((sum,row)=>sum+row.planned,0),actual=rows.reduce((sum,row)=>sum+row.actual,0),fulfilled=rows.reduce((sum,row)=>sum+row.fulfilled,0),completedTasks=rows.filter(row=>row.manualCompleted).length,verifiedTasks=rows.filter(row=>row.status==='verified').length;
    return {index:day.index,date:day.date,focus:day.focus,planned,actual,fulfilled,executionRate:percent(fulfilled,planned),tasks:rows.length,completedTasks,verifiedTasks,onTrack:planned>0&&fulfilled>=planned};
  });
  const plannedItems=tasks.reduce((sum,row)=>sum+row.planned,0),actualItems=tasks.reduce((sum,row)=>sum+row.actual,0),fulfilledItems=tasks.reduce((sum,row)=>sum+row.fulfilled,0),correctItems=tasks.reduce((sum,row)=>sum+row.correct,0),gradedItems=tasks.reduce((sum,row)=>sum+row.graded,0),completedTasks=tasks.filter(row=>row.manualCompleted).length,overdueTasks=tasks.filter(row=>row.overdue).length;
  const activeDates=new Set([...attempts,...flashcards,...exams].map(event=>dateKey(event.occurredAt)).filter(Boolean));
  const summary={plannedTasks:tasks.length,completedTasks,manualCompletionRate:percent(completedTasks,tasks.length),verifiedTasks:tasks.filter(row=>row.status==='verified').length,plannedItems,actualItems,fulfilledItems,executionRate:percent(fulfilledItems,plannedItems),correctItems,gradedItems,accuracy:percent(correctItems,gradedItems),activeDays:activeDates.size,onTrackDays:days.filter(row=>row.onTrack).length,overdueTasks,remainingItems:Math.max(0,plannedItems-fulfilledItems),flashcardRatings:flashcards.length,examSessions:exams.length,studyAttempts:attempts.length};
  const chapters=buildChapterRows(tasks,attempts,context),status=buildStatus(normalizedPlan,range,summary,now),recommendation=buildRecommendation(summary,chapters,status);
  return {hasPlan:true,datasetMismatch:false,datasetId:datasetId||normalizedPlan.datasetId,planId:normalizedPlan.id,range:{startDate:range.startDate,endDate:range.endDate},options:normalizedOptions,summary,status,recommendation,days,tasks:tasks.slice(0,normalizedOptions.taskLimit),allTasks:tasks,chapters:chapters.slice(0,normalizedOptions.chapterLimit),evidence:{attempts:attempts.length,flashcards:flashcards.length,exams:exams.length},empty:attempts.length+flashcards.length+exams.length===0};
}
