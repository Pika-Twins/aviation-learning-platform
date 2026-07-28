import {normalizeLearningState} from './platform-learning-store.js';

const DAY=86400000;
const asTime=value=>{const time=Date.parse(value||'');return Number.isFinite(time)?time:0};
const addDays=(time,days)=>new Date(time+days*DAY).toISOString();

export function scheduleAnswer(questionId,answer,now=Date.now()){
  const answeredAt=asTime(answer?.answeredAt)||now;
  const correct=answer?.correct===true;
  const intervalDays=correct?(answer?.reviewCount>=2?30:answer?.reviewCount===1?14:7):1;
  return {questionId,correct,intervalDays,dueAt:addDays(answeredAt,intervalDays),answeredAt:new Date(answeredAt).toISOString()};
}

export function buildReviewSchedule(state={},now=Date.now()){
  const current=normalizeLearningState(state),favoriteSet=new Set(current.favorites||[]),flagSet=new Set(current.flags||[]);
  return Object.entries(current.answers).map(([questionId,answer])=>{
    const item=scheduleAnswer(questionId,answer,now);
    if(favoriteSet.has(questionId)&&item.intervalDays>3){item.intervalDays=3;item.dueAt=addDays(asTime(item.answeredAt),3)}
    if(flagSet.has(questionId)&&item.intervalDays>2){item.intervalDays=2;item.dueAt=addDays(asTime(item.answeredAt),2)}
    item.overdueDays=Math.max(0,Math.floor((now-asTime(item.dueAt))/DAY));
    item.due=asTime(item.dueAt)<=now;
    return item;
  }).sort((a,b)=>asTime(a.dueAt)-asTime(b.dueAt));
}

export function buildDueReviewPlan(state={},options={}){
  const now=options.now??Date.now(),limit=Math.max(1,Number(options.limit)||20),schedule=buildReviewSchedule(state,now),due=schedule.filter(item=>item.due).slice(0,limit);
  const ids=due.map(item=>item.questionId);
  const href=`index.html?mode=spaced${ids.length?`&ids=${encodeURIComponent(ids.join(','))}`:''}`;
  const next=schedule.find(item=>!item.due);
  return {count:due.length,totalScheduled:schedule.length,questions:due,href,nextDueAt:next?.dueAt||null,summary:due.length?`오늘 복습할 문제 ${due.length}개가 준비되었습니다.`:next?`오늘 예정된 복습이 없습니다. 다음 복습은 ${new Date(next.dueAt).toLocaleDateString('ko-KR')}입니다.`:'풀이 기록이 쌓이면 복습 일정이 자동 생성됩니다.'};
}
