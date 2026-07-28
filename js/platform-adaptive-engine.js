import {normalizeLearningState} from './platform-learning-store.js';

const DAY=86400000;
const ageDays=value=>{const time=Date.parse(value||0);return Number.isFinite(time)?Math.max(0,(Date.now()-time)/DAY):365};
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export function buildTopicWeakness(state={}){
  const current=normalizeLearningState(state),topics=new Map();
  Object.entries(current.answers).forEach(([questionId,row])=>{
    const topic=row?.topic||'미분류',item=topics.get(topic)||{topic,total:0,correct:0,wrong:0,score:0,questionIds:[]};
    item.total+=1;item.correct+=row?.correct?1:0;item.wrong+=row?.correct?0:1;item.questionIds.push(questionId);
    item.score+=row?.correct?0:2;item.score+=Math.min(3,ageDays(row?.answeredAt)/14);topics.set(topic,item);
  });
  return [...topics.values()].map(item=>({...item,accuracy:item.total?Math.round(item.correct/item.total*100):0,weakness:Math.round((item.wrong/item.total*70+clamp(item.score/item.total*10,0,30)))})).sort((a,b)=>b.weakness-a.weakness||a.accuracy-b.accuracy);
}

export function rankAdaptiveQuestions(state={},limit=20){
  const current=normalizeLearningState(state),weakByTopic=new Map(buildTopicWeakness(current).map(item=>[item.topic,item.weakness]));
  return Object.entries(current.answers).map(([questionId,row])=>{
    const wrong=row?.correct===false,days=ageDays(row?.answeredAt),topic=row?.topic||'미분류';
    const priority=(wrong?60:0)+(weakByTopic.get(topic)||0)*0.35+Math.min(25,days)+(current.flags.includes(questionId)?10:0)+(current.favorites.includes(questionId)?5:0);
    return {questionId,topic,priority:Math.round(priority),reason:wrong?'최근 오답':days>=14?'오래된 학습':`취약 단원: ${topic}`};
  }).sort((a,b)=>b.priority-a.priority).slice(0,Math.max(1,limit));
}

export function buildAdaptivePlan(state={},options={}){
  const limit=clamp(Number(options.limit)||20,5,50),questions=rankAdaptiveQuestions(state,limit),topics=buildTopicWeakness(state).slice(0,3);
  const ids=questions.map(item=>item.questionId),href=ids.length?`index.html?mode=adaptive&ids=${encodeURIComponent(ids.join(','))}`:'index.html?source=golden-airspace';
  return {count:questions.length,questions,topics,href,summary:topics.length?`${topics.map(item=>item.topic).join(', ')} 중심으로 ${questions.length}문제를 추천합니다.`:'학습 기록이 쌓이면 취약 영역을 자동 추천합니다.'};
}
