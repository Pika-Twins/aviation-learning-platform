import {normalizeLearningState} from './platform-learning-store.js';

const DAY=86400000;
const clamp=value=>Math.max(0,Math.min(100,Math.round(value)));
const time=value=>{const parsed=Date.parse(value||'');return Number.isFinite(parsed)?parsed:0};

export function buildTopicMastery(state={},options={}){
  const learning=normalizeLearningState(state),now=options.now||Date.now();
  const groups=new Map();
  for(const [questionId,answer] of Object.entries(learning.answers)){
    const topic=answer?.topic||'미분류';
    const row=groups.get(topic)||{topic,total:0,correct:0,wrong:0,recent:0,flagged:0,bookmarked:0,questionIds:[]};
    row.total+=1;row.correct+=answer?.correct===true?1:0;row.wrong+=answer?.correct===false?1:0;
    row.recent+=time(answer?.answeredAt)&&now-time(answer.answeredAt)<=7*DAY?1:0;
    row.flagged+=learning.flags.includes(questionId)?1:0;row.bookmarked+=learning.favorites.includes(questionId)?1:0;row.questionIds.push(questionId);groups.set(topic,row);
  }
  return [...groups.values()].map(row=>{
    const accuracy=row.total?row.correct/row.total:0;
    const coverage=Math.min(1,row.total/10);
    const recency=row.total?row.recent/row.total:0;
    const reviewHealth=Math.max(0,1-((row.wrong+row.flagged*.5)/Math.max(1,row.total)));
    const score=clamp(accuracy*50+coverage*25+recency*15+reviewHealth*10);
    const level=score>=85?'mastered':score>=70?'proficient':score>=50?'developing':'weak';
    return {...row,accuracy:clamp(accuracy*100),coverage:clamp(coverage*100),recency:clamp(recency*100),reviewHealth:clamp(reviewHealth*100),score,level};
  }).sort((a,b)=>a.score-b.score||b.total-a.total||a.topic.localeCompare(b.topic));
}

export function buildMasterySummary(state={},options={}){
  const topics=buildTopicMastery(state,options);
  const totalWeight=topics.reduce((sum,row)=>sum+Math.max(1,row.total),0);
  const readiness=totalWeight?clamp(topics.reduce((sum,row)=>sum+row.score*Math.max(1,row.total),0)/totalWeight):0;
  const mastered=topics.filter(row=>row.level==='mastered').length;
  const weak=topics.filter(row=>row.level==='weak').length;
  const status=readiness>=85?'시험 준비 완료':readiness>=70?'마무리 학습 단계':readiness>=50?'기초 보완 필요':'학습 시작 단계';
  return {readiness,status,mastered,weak,totalTopics:topics.length,topics};
}

export function buildMasteryStudyUrl(summary,limit=20){
  const ids=(summary?.topics||[]).filter(row=>row.level!=='mastered').flatMap(row=>row.questionIds).slice(0,limit);
  const params=new URLSearchParams({mode:'mastery'});if(ids.length)params.set('ids',ids.join(','));return `index.html?${params.toString()}`;
}
