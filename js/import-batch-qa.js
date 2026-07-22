const text=value=>String(value??'').trim();

function isQuestionComplete(question={}){
  const ko=question.content?.ko||{};
  const en=question.content?.en||{};
  const languageComplete=content=>Boolean(content.question&&content.explanation&&Array.isArray(content.choices)&&content.choices.length>=3&&content.choices.every(Boolean));
  return Boolean(question.id&&question.subjectId&&question.chapterId&&question.learningObjective&&Number.isInteger(question.answer?.correctChoice)&&Array.isArray(question.tags)&&question.tags.length&&(languageComplete(ko)||languageComplete(en)));
}

export function evaluateImportBatchQa({batchId='',questions=[],reviewStore={}}={}){
  const target=text(batchId);
  const batchQuestions=(Array.isArray(questions)?questions:[]).filter(question=>text(question?.source?.importBatchId||question?.source?.batchId)===target);
  const incompleteIds=[];
  const changesRequestedIds=[];
  const unapprovedIds=[];
  batchQuestions.forEach(question=>{
    const state=reviewStore?.[question.id]?.state||'draft';
    if(!isQuestionComplete(question))incompleteIds.push(question.id);
    if(state==='changes-requested')changesRequestedIds.push(question.id);
    if(state!=='approved')unapprovedIds.push(question.id);
  });
  const blockers=[];
  if(!batchQuestions.length)blockers.push('배치에 연결된 문제가 없습니다.');
  if(incompleteIds.length)blockers.push(`미완성 문제 ${incompleteIds.length}개`);
  if(changesRequestedIds.length)blockers.push(`수정 요청 문제 ${changesRequestedIds.length}개`);
  if(unapprovedIds.length)blockers.push(`미승인 문제 ${unapprovedIds.length}개`);
  return {batchId:target,total:batchQuestions.length,eligible:blockers.length===0,blockers,incompleteIds,changesRequestedIds,unapprovedIds};
}

export function batchQaLinks(result={}){
  const batch=encodeURIComponent(text(result.batchId));
  const question=id=>`review.html?batch=${batch}&question=${encodeURIComponent(id)}`;
  return {
    review:`review.html?batch=${batch}`,
    incomplete:result.incompleteIds?.[0]?question(result.incompleteIds[0]):'',
    changesRequested:result.changesRequestedIds?.[0]?question(result.changesRequestedIds[0]):''
  };
}
