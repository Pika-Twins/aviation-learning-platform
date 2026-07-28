import {normalizeLearningState} from './platform-learning-store.js';

const DAY=86400000;
const pad=value=>String(value).padStart(2,'0');
const dayKey=value=>{const date=new Date(value);return Number.isNaN(date.getTime())?null:`${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`};

export function collectActivityDays(state={}){
  const current=normalizeLearningState(state),counts={};
  const add=(value,amount=1)=>{const key=dayKey(value);if(key)counts[key]=(counts[key]||0)+amount};
  Object.values(current.answers).forEach(answer=>add(answer?.answeredAt));
  current.sessions.forEach(session=>add(session.completedAt||session.submittedAt||session.updatedAt||session.startedAt,Number(session.total)||1));
  return counts;
}

export function calculateStudyStreak(state={},now=Date.now()){
  const active=new Set(Object.keys(collectActivityDays(state))),today=new Date(now);today.setHours(0,0,0,0);
  let cursor=today;if(!active.has(dayKey(cursor)))cursor=new Date(cursor.getTime()-DAY);
  let current=0;while(active.has(dayKey(cursor))){current+=1;cursor=new Date(cursor.getTime()-DAY)}
  const sorted=[...active].sort();let longest=0,run=0,previous=null;
  sorted.forEach(key=>{const time=new Date(`${key}T00:00:00`).getTime();run=previous!==null&&time-previous===DAY?run+1:1;longest=Math.max(longest,run);previous=time});
  return {current,longest,activeDays:active.size};
}

export function buildActivityHeatmap(state={},now=Date.now(),days=84){
  const counts=collectActivityDays(state),end=new Date(now);end.setHours(0,0,0,0);const rows=[];
  for(let offset=days-1;offset>=0;offset--){const date=new Date(end.getTime()-offset*DAY),key=dayKey(date),count=counts[key]||0;rows.push({date:key,count,level:count===0?0:count<5?1:count<15?2:count<30?3:4})}
  return rows;
}

export function buildSessionTimeline(state={},limit=12){
  const current=normalizeLearningState(state);
  return [...current.sessions].sort((a,b)=>Date.parse(b.completedAt||b.submittedAt||b.updatedAt||b.startedAt||0)-Date.parse(a.completedAt||a.submittedAt||a.updatedAt||a.startedAt||0)).slice(0,limit).map(session=>({
    id:session.id||'',type:session.type||'study',title:session.type==='exam'?'모의시험':'학습 세션',date:session.completedAt||session.submittedAt||session.updatedAt||session.startedAt||'',score:Number.isFinite(Number(session.score))?`${Number(session.score)}%`:'',detail:`${Number(session.total)||0}문제 · ${Math.round((Number(session.durationSeconds)||0)/60)}분`,status:session.type==='exam'?(session.passed?'합격':'불합격'):'완료'
  }));
}
