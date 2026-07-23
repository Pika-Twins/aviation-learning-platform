const text=value=>String(value??'').trim();
const list=value=>Array.isArray(value)?value:[];

function languageComplete(content={}){
  return Boolean(text(content.question)&&text(content.explanation)&&list(content.choices).length>=3&&list(content.choices).length<=4&&list(content.choices).every(choice=>text(choice)));
}

export function evaluateGoldenQuestion(question={}){
  const errors=[];
  const warnings=[];
  const ko=question.content?.ko||{};
  const en=question.content?.en||{};
  const koComplete=languageComplete(ko);
  const enComplete=languageComplete(en);
  if(!text(question.id))errors.push('문제 ID가 없습니다.');
  if(!text(question.subjectId))errors.push('subjectId가 없습니다.');
  if(!text(question.chapterId))errors.push('chapterId가 없습니다.');
  if(!text(question.learningObjective))errors.push('learningObjective가 없습니다.');
  if(!koComplete)errors.push('한국어 질문·보기·해설이 완전하지 않습니다.');
  if(!enComplete)errors.push('영어 질문·보기·해설이 완전하지 않습니다.');
  if(koComplete&&enComplete&&ko.choices.length!==en.choices.length)errors.push('한국어와 영어 보기 개수가 다릅니다.');
  const choiceCount=enComplete?en.choices.length:koComplete?ko.choices.length:0;
  if(!Number.isInteger(question.answer?.correctChoice)||question.answer.correctChoice<0||question.answer.correctChoice>=choiceCount)errors.push('정답 인덱스가 보기 범위를 벗어났습니다.');
  if(!list(question.tags).length)errors.push('태그가 없습니다.');
  if(!text(question.source?.publisher))errors.push('출판사 정보가 없습니다.');
  if(!text(question.source?.edition))warnings.push('판본 정보가 없습니다.');
  if(!text(question.source?.reference))errors.push('규정 또는 출처 Reference가 없습니다.');
  if(!question.source?.pdfPage&&!question.source?.printedPage)warnings.push('원본 페이지 정보가 없습니다.');
  if(!text(question.source?.translation))warnings.push('번역 검수 상태가 없습니다.');
  if(!text(question.pedagogy?.conceptId))warnings.push('Concept 연결이 없습니다.');
  if(!list(question.terminology).length)warnings.push('항공용어 연결이 없습니다.');
  const pendingMedia=list(question.media).filter(item=>item?.status==='pending-extraction').length;
  if(pendingMedia)warnings.push(`추출 대기 미디어 ${pendingMedia}개`);
  const reviewApproved=question.review?.required!==true||question.review?.status==='approved';
  if(!reviewApproved)warnings.push('교육 검수 승인이 완료되지 않았습니다.');
  return {id:text(question.id),valid:errors.length===0,errors,warnings,pendingMedia,bilingual:koComplete&&enComplete,reviewApproved};
}

export function evaluateGoldenDataset(document={},file=''){
  const questions=list(document.questions);
  const results=questions.map(evaluateGoldenQuestion);
  const ids=new Set();
  const duplicates=[];
  for(const result of results){if(!result.id)continue;if(ids.has(result.id))duplicates.push(result.id);ids.add(result.id);}
  const errors=[];
  if(!text(document.schemaVersion))errors.push('schemaVersion이 없습니다.');
  if(!text(document.dataset?.id))errors.push('dataset.id가 없습니다.');
  if(!questions.length)errors.push('문제가 없습니다.');
  duplicates.forEach(id=>errors.push(`중복 문제 ID: ${id}`));
  const questionErrors=results.reduce((sum,item)=>sum+item.errors.length,0);
  const warningCount=results.reduce((sum,item)=>sum+item.warnings.length,0);
  const bilingualCount=results.filter(item=>item.bilingual).length;
  const approvedCount=results.filter(item=>item.reviewApproved).length;
  const pendingMedia=results.reduce((sum,item)=>sum+item.pendingMedia,0);
  return {
    file,
    datasetId:text(document.dataset?.id),
    status:text(document.dataset?.status),
    valid:errors.length===0&&questionErrors===0,
    errors,
    results,
    summary:{questions:questions.length,bilingual:bilingualCount,approved:approvedCount,questionErrors,warnings:warningCount,pendingMedia,duplicates:duplicates.length}
  };
}

export function summarizeGoldenDatasets(reports=[]){
  return reports.reduce((summary,report)=>{
    summary.files+=1;
    summary.questions+=report.summary?.questions||0;
    summary.bilingual+=report.summary?.bilingual||0;
    summary.approved+=report.summary?.approved||0;
    summary.errors+=(report.errors?.length||0)+(report.summary?.questionErrors||0);
    summary.warnings+=report.summary?.warnings||0;
    summary.pendingMedia+=report.summary?.pendingMedia||0;
    if(!report.valid)summary.failedFiles+=1;
    return summary;
  },{files:0,questions:0,bilingual:0,approved:0,errors:0,warnings:0,pendingMedia:0,failedFiles:0});
}
