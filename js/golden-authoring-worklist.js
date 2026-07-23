const list=value=>Array.isArray(value)?value:[];
const text=value=>String(value??'').trim();

const FIELD_LABELS={
  'content.en.question':'영문 질문 작성','content.en.choices':'영문 보기 작성','content.en.explanation':'영문 해설 작성',
  'content.ko.question':'한글 질문 작성','content.ko.choices':'한글 보기 작성','content.ko.explanation':'한글 해설 작성',
  learningObjective:'학습목표 입력',tags:'태그 입력','source.reference':'출처 Reference 입력','source.page':'원본 페이지 입력',
  'source.translation':'번역 상태 갱신','pedagogy.conceptId':'Concept 연결',terminology:'Terminology 연결',id:'문제 ID 입력'
};

export function buildAuthoringWorklist(reports=[]){
  const batches=list(reports).map(report=>{
    const missingCounts={};
    const questions=list(report.results).filter(item=>!item.complete).map(item=>{
      for(const field of list(item.missing))missingCounts[field]=(missingCounts[field]||0)+1;
      return {id:text(item.id),completionRate:item.completionRate||0,skeleton:Boolean(item.skeleton),reviewApproved:Boolean(item.reviewApproved),missing:list(item.missing),nextTasks:list(item.missing).map(field=>FIELD_LABELS[field]||field)};
    });
    const tasks=Object.entries(missingCounts).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([field,count])=>({field,label:FIELD_LABELS[field]||field,count}));
    if((report.summary?.authored||0)>(report.summary?.approved||0))tasks.push({field:'review.approval',label:'교육 검수 승인',count:(report.summary.authored||0)-(report.summary.approved||0)});
    return {file:text(report.file),datasetId:text(report.datasetId),batchId:text(report.batchId),status:text(report.status),completionRate:report.summary?.completionRate||0,complete:report.status==='complete',remainingQuestions:questions.length,tasks,questions};
  });
  const nextBatch=batches.find(batch=>!batch.complete)||null;
  return {complete:batches.every(batch=>batch.complete),batchCount:batches.length,completedBatches:batches.filter(batch=>batch.complete).length,remainingBatches:batches.filter(batch=>!batch.complete).length,nextBatch,batches};
}
