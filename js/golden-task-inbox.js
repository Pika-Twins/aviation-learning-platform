const list=value=>Array.isArray(value)?value:[];
const text=value=>String(value??'').trim();

const TASKS={
  'content.en.question':{label:'영문 질문 작성',kind:'authoring',weight:70,target:'editor'},
  'content.en.choices':{label:'영문 보기 작성',kind:'authoring',weight:68,target:'editor'},
  'content.en.explanation':{label:'영문 해설 작성',kind:'authoring',weight:66,target:'editor'},
  'content.ko.question':{label:'한글 질문 작성',kind:'translation',weight:64,target:'editor'},
  'content.ko.choices':{label:'한글 보기 작성',kind:'translation',weight:62,target:'editor'},
  'content.ko.explanation':{label:'한글 해설 작성',kind:'translation',weight:60,target:'editor'},
  'source.reference':{label:'출처 Reference 입력',kind:'source',weight:88,target:'editor'},
  'source.page':{label:'원본 페이지 입력',kind:'source',weight:84,target:'editor'},
  'source.translation':{label:'번역 상태 갱신',kind:'translation',weight:55,target:'editor'},
  'pedagogy.conceptId':{label:'Concept 연결',kind:'concept',weight:48,target:'editor'},
  terminology:{label:'Terminology 연결',kind:'terminology',weight:42,target:'editor'},
  learningObjective:{label:'학습목표 입력',kind:'authoring',weight:58,target:'editor'},
  tags:{label:'태그 입력',kind:'authoring',weight:40,target:'editor'}
};

export function buildQuestionTaskUrl(task={}){
  const id=encodeURIComponent(text(task.questionId));
  return task.target==='review'?`review.html?question=${id}`:`content-studio.html?question=${id}&field=${encodeURIComponent(text(task.field))}`;
}

export function buildGoldenTaskInbox(model={},options={}){
  const maxItems=Number(options.maxItems)||50;
  const tasks=[];
  for(const question of list(model.grid)){
    if(question.state==='missing')continue;
    for(const field of list(question.missing)){
      const meta=TASKS[field]||{label:field,kind:'other',weight:30,target:'editor'};
      const blocking=list(question.errors).length>0;
      const nearRelease=(question.completionRate||0)>=75;
      const priority=meta.weight+(blocking?40:0)+(nearRelease?15:0);
      const task={id:`${question.id}:${field}`,questionId:text(question.id),batchId:text(question.batchId||question.file),field,label:meta.label,kind:meta.kind,target:meta.target,priority,blocking,completionRate:question.completionRate||0};
      task.url=buildQuestionTaskUrl(task);
      tasks.push(task);
    }
    if(question.state==='review'&&!question.reviewApproved){
      const task={id:`${question.id}:review.approval`,questionId:text(question.id),batchId:text(question.batchId||question.file),field:'review.approval',label:'교육 검수 승인',kind:'review',target:'review',priority:95,blocking:false,completionRate:question.completionRate||0};
      task.url=buildQuestionTaskUrl(task);tasks.push(task);
    }
  }
  tasks.sort((a,b)=>b.priority-a.priority||b.completionRate-a.completionRate||a.questionId.localeCompare(b.questionId));
  const counts=tasks.reduce((acc,item)=>{acc[item.kind]=(acc[item.kind]||0)+1;return acc;},{});
  return {total:tasks.length,counts,tasks:tasks.slice(0,maxItems)};
}

export function appendGoldenHistory(history=[],snapshot={},options={}){
  const limit=Number(options.limit)||90;
  const date=text(snapshot.date)||new Date().toISOString().slice(0,10);
  const next={date,created:Number(snapshot.created)||0,approved:Number(snapshot.approved)||0,health:Number(snapshot.health)||0};
  const rows=list(history).filter(item=>text(item.date)!==date).concat(next).sort((a,b)=>text(a.date).localeCompare(text(b.date)));
  return rows.slice(-limit);
}

export function calculateGoldenVelocity(history=[],remaining=0){
  const rows=list(history).slice().sort((a,b)=>text(a.date).localeCompare(text(b.date)));
  if(rows.length<2)return {perDay:0,estimatedDays:null,trend:0};
  const recent=rows.slice(-8);
  const gains=[];
  for(let index=1;index<recent.length;index++)gains.push(Math.max(0,(recent[index].created||0)-(recent[index-1].created||0)));
  const perDay=gains.length?Math.round((gains.reduce((sum,value)=>sum+value,0)/gains.length)*10)/10:0;
  const estimatedDays=perDay>0?Math.ceil(Math.max(0,Number(remaining)||0)/perDay):null;
  const midpoint=Math.max(1,Math.floor(gains.length/2));
  const earlier=gains.slice(0,midpoint);const later=gains.slice(midpoint);
  const avg=items=>items.length?items.reduce((sum,value)=>sum+value,0)/items.length:0;
  const trend=Math.round((avg(later)-avg(earlier))*10)/10;
  return {perDay,estimatedDays,trend};
}
