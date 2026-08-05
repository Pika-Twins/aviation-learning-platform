import {normalizeLearningState} from './platform-learning-store.js';
import {buildReviewSchedule} from './platform-spaced-repetition.js';
import {latestFlashcardRating} from './flashcard-engine.js';

const DAY=86400000;
const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const array=value=>Array.isArray(value)?value:[];
const clamp=(value,min,max)=>Math.max(min,Math.min(max,Number(value)||min));
const dateOnly=value=>{const date=new Date(value);if(Number.isNaN(date.getTime()))return new Date().toISOString().slice(0,10);return date.toISOString().slice(0,10)};
const addDays=(date,days)=>dateOnly(Date.parse(`${date}T00:00:00Z`)+days*DAY);
const unique=values=>[...new Set(values.filter(Boolean))];
const defaultWhenBlank=(value,fallback)=>value===undefined||value===null||value===''?fallback:value;

export function normalizeStudyPlanOptions(value={}){
  return {
    startDate:dateOnly(defaultWhenBlank(value.startDate,Date.now())),
    days:clamp(defaultWhenBlank(value.days,7),3,14),
    dailyQuestions:clamp(defaultWhenBlank(value.dailyQuestions,20),5,100),
    includeMockExam:value.includeMockExam!==false,
    preferredChapterIds:unique(array(value.preferredChapterIds).map(String)).slice(0,5)
  };
}

function href(path,params={}){const query=new URLSearchParams();for(const [key,value] of Object.entries(params)){if(value===undefined||value===null||value==='')continue;query.set(key,Array.isArray(value)?value.join(','):String(value));}return `${path}${query.size?`?${query.toString()}`:''}`;}
function take(pool,count,used=new Set()){const selected=[];for(const id of pool){if(selected.length>=count)break;if(used.has(id))continue;used.add(id);selected.push(id);}return selected;}
function topicLabel(question,chapters){const chapter=chapters.get(question?.chapterId);return chapter?.name?.ko||chapter?.name?.en||question?.chapterId||'전체 범위';}
function prioritizePool(pool,byId,preferredChapterIds=[]){
  const source=unique(pool),order=new Map(source.map((id,index)=>[id,index])),rank=new Map(preferredChapterIds.map((id,index)=>[String(id),index]));
  if(!rank.size)return source;
  return source.sort((a,b)=>{
    const chapterA=String(byId.get(a)?.chapterId||''),chapterB=String(byId.get(b)?.chapterId||''),rankA=rank.has(chapterA)?rank.get(chapterA):-1,rankB=rank.has(chapterB)?rank.get(chapterB):-1;
    if(rankA>=0&&rankB<0)return -1;if(rankA<0&&rankB>=0)return 1;if(rankA>=0&&rankB>=0&&rankA!==rankB)return rankA-rankB;
    return order.get(a)-order.get(b);
  });
}

export function buildStudyPools(bank={},state={},now=Date.now(),options={}){
  const normalizedOptions=normalizeStudyPlanOptions(options),learning=normalizeLearningState(state),active=array(bank.questions).filter(question=>question?.id&&question.status==='active'),byId=new Map(active.map(question=>[question.id,question])),chapters=new Map(array(bank.chapters).map(item=>[item.id,item]));
  const due=buildReviewSchedule(learning,now).filter(item=>item.due&&byId.has(item.questionId)).map(item=>item.questionId);
  const weak=unique([...learning.wrong,...learning.flags,...Object.entries(learning.answers).filter(([,row])=>row?.correct===false).map(([id])=>id)]).filter(id=>byId.has(id));
  const difficult=active.filter(question=>['again','hard'].includes(latestFlashcardRating(question.id,learning))).map(question=>question.id);
  const unseen=active.filter(question=>!learning.answers[question.id]).map(question=>question.id);
  const general=active.map(question=>question.id);
  const focusCounts=new Map();
  for(const id of [...due,...weak,...difficult]){
    const question=byId.get(id),chapterId=String(question?.chapterId||'unknown'),row=focusCounts.get(chapterId)||{chapterId,label:topicLabel(question,chapters),count:0};row.count+=1;focusCounts.set(chapterId,row);
  }
  for(const chapterId of normalizedOptions.preferredChapterIds){if(!focusCounts.has(chapterId)&&chapters.has(chapterId))focusCounts.set(chapterId,{chapterId,label:topicLabel({chapterId},chapters),count:0});}
  const preferredRank=new Map(normalizedOptions.preferredChapterIds.map((id,index)=>[id,index]));
  const focus=[...focusCounts.values()].sort((a,b)=>{
    const rankA=preferredRank.has(a.chapterId)?preferredRank.get(a.chapterId):-1,rankB=preferredRank.has(b.chapterId)?preferredRank.get(b.chapterId):-1;
    if(rankA>=0&&rankB<0)return -1;if(rankA<0&&rankB>=0)return 1;if(rankA>=0&&rankB>=0&&rankA!==rankB)return rankA-rankB;
    return b.count-a.count||a.label.localeCompare(b.label);
  });
  return {
    active,byId,chapters,
    due:prioritizePool(due,byId,normalizedOptions.preferredChapterIds),
    weak:prioritizePool(weak,byId,normalizedOptions.preferredChapterIds),
    difficult:prioritizePool(difficult,byId,normalizedOptions.preferredChapterIds),
    unseen:prioritizePool(unseen,byId,normalizedOptions.preferredChapterIds),
    general:prioritizePool(general,byId,normalizedOptions.preferredChapterIds),
    focus
  };
}

function task({dayIndex,type,title,description,count,questionIds=[],href:target}){return {id:`day-${dayIndex+1}-${type}`,type,title,description,count,questionIds,target};}

export function buildWeeklyStudyPlan({bank={},state={},options={},now=Date.now()}={}){
  const normalized=normalizeStudyPlanOptions(options),pools=buildStudyPools(bank,state,now,normalized),used=new Set(),days=[];
  for(let index=0;index<normalized.days;index+=1){
    const date=addDays(normalized.startDate,index),isExam=normalized.includeMockExam&&index===normalized.days-1,tasks=[];
    if(isExam){
      tasks.push(task({dayIndex:index,type:'exam',title:'주간 모의시험',description:`이번 주 학습 범위에서 ${normalized.dailyQuestions}문제를 시간 제한으로 점검합니다.`,count:normalized.dailyQuestions,href:href('exam.html',{preset:'custom',count:normalized.dailyQuestions})}));
    }else{
      const flashcardTarget=pools.difficult.length?Math.min(10,Math.max(5,Math.round(normalized.dailyQuestions*.2))):0;
      const questionTarget=Math.max(1,normalized.dailyQuestions-flashcardTarget),reviewTarget=Math.round(questionTarget*.4),weakTarget=Math.round(questionTarget*.3);
      const reviewIds=take(pools.due,reviewTarget,used),weakIds=take(pools.weak,weakTarget,used),newIds=take(pools.unseen,questionTarget-reviewIds.length-weakIds.length,used);
      const remaining=questionTarget-reviewIds.length-weakIds.length-newIds.length,generalIds=take(pools.general,remaining,used);
      if(reviewIds.length)tasks.push(task({dayIndex:index,type:'review',title:'복습 예정 문제',description:'간격 반복 일정이 도래한 문제를 먼저 해결합니다.',count:reviewIds.length,questionIds:reviewIds,href:href('index.html',{mode:'spaced',ids:reviewIds})}));
      if(weakIds.length)tasks.push(task({dayIndex:index,type:'adaptive',title:'취약 영역 보완',description:'오답과 플래그가 누적된 문제를 집중 학습합니다.',count:weakIds.length,questionIds:weakIds,href:href('index.html',{mode:'adaptive',ids:weakIds})}));
      if(newIds.length)tasks.push(task({dayIndex:index,type:'new',title:'새 문제 학습',description:'아직 풀지 않은 문제로 학습 범위를 확장합니다.',count:newIds.length,questionIds:newIds,href:href('index.html',{mode:'all',ids:newIds})}));
      if(generalIds.length)tasks.push(task({dayIndex:index,type:'practice',title:'혼합 문제 연습',description:'현재 문제은행에서 추가 문제를 혼합해 풉니다.',count:generalIds.length,questionIds:generalIds,href:href('index.html',{mode:'all',ids:generalIds})}));
      if(flashcardTarget)tasks.push(task({dayIndex:index,type:'flashcards',title:'어려운 카드 회상',description:'최근 `다시` 또는 `어려움`으로 평가한 카드를 능동 회상합니다.',count:flashcardTarget,href:href('flashcards.html',{mode:'priority',count:flashcardTarget})}));
      if(!tasks.length)tasks.push(task({dayIndex:index,type:'practice',title:'자유 학습',description:'현재 활성 문제은행에서 오늘 목표만큼 학습합니다.',count:normalized.dailyQuestions,href:href('index.html',{mode:'all'})}));
    }
    const focus=pools.focus[index%Math.max(1,pools.focus.length)]?.label||'전체 범위';
    days.push({index,date,focus,tasks,total:tasks.reduce((sum,row)=>sum+Number(row.count||0),0)});
  }
  const createdAt=new Date(now).toISOString(),datasetId=String(bank.dataset?.id||'unknown');
  return {id:`weekly-${datasetId}-${normalized.startDate}`,type:'weekly-study-plan',schemaVersion:1,datasetId,createdAt,updatedAt:createdAt,options:normalized,days,completions:{},summary:{days:days.length,tasks:days.reduce((sum,row)=>sum+row.tasks.length,0),questions:days.flatMap(row=>row.tasks).filter(row=>row.type!=='flashcards').reduce((sum,row)=>sum+Number(row.count||0),0),flashcards:days.flatMap(row=>row.tasks).filter(row=>row.type==='flashcards').reduce((sum,row)=>sum+Number(row.count||0),0),focus:pools.focus.slice(0,3)}};
}

export function normalizeWeeklyStudyPlan(value={}){
  const plan=object(value),options=normalizeStudyPlanOptions(plan.options),days=array(plan.days).map((day,index)=>({index:Number(day.index??index),date:dateOnly(day.date||addDays(options.startDate,index)),focus:String(day.focus||'전체 범위'),tasks:array(day.tasks).map(row=>({...object(row),id:String(row.id||`day-${index+1}-task`),count:Math.max(0,Number(row.count)||0),questionIds:unique(array(row.questionIds).map(String))})),total:Math.max(0,Number(day.total)||0)}));
  const normalized={...plan,id:String(plan.id||''),type:'weekly-study-plan',schemaVersion:1,datasetId:String(plan.datasetId||'unknown'),options,days,completions:object(plan.completions),summary:object(plan.summary)};
  if(plan.adaptation&&typeof plan.adaptation==='object'&&!Array.isArray(plan.adaptation))normalized.adaptation={...object(plan.adaptation),sourcePlanId:String(plan.adaptation.sourcePlanId||''),preferredChapters:array(plan.adaptation.preferredChapters).map(row=>({...object(row),chapterId:String(row?.chapterId||'')})).filter(row=>row.chapterId),changes:array(plan.adaptation.changes).map(row=>({...object(row)}))};
  return normalized;
}

export function toggleStudyPlanTask(value,taskId,completed=true,now=Date.now()){
  const plan=normalizeWeeklyStudyPlan(value),completions={...plan.completions};if(completed)completions[taskId]=new Date(now).toISOString();else delete completions[taskId];return {...plan,completions,updatedAt:new Date(now).toISOString()};
}

export function summarizeStudyPlanProgress(value={}){
  const plan=normalizeWeeklyStudyPlan(value),tasks=plan.days.flatMap(day=>day.tasks),completed=tasks.filter(row=>plan.completions[row.id]).length,total=tasks.length;
  return {completed,total,remaining:Math.max(0,total-completed),percent:total?Math.round(completed/total*100):0,complete:total>0&&completed===total};
}
