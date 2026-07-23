const text=value=>String(value??'').trim();
const list=value=>Array.isArray(value)?value:[];

const PLACEHOLDER_RE=/^(todo|tbd|작성 필요|미작성|placeholder)$/i;
const REQUIRED_AUTHORING_FIELDS=14;
const filled=value=>Boolean(text(value)&&!PLACEHOLDER_RE.test(text(value)));

function languageAuthoringState(content={}){
  const choices=list(content.choices);
  return {
    question:filled(content.question),
    explanation:filled(content.explanation),
    choices:choices.length>=3&&choices.length<=4&&choices.every(filled),
    choiceCount:choices.length
  };
}

export function evaluateGoldenAuthoringQuestion(question={}){
  const ko=languageAuthoringState(question.content?.ko||{});
  const en=languageAuthoringState(question.content?.en||{});
  const missing=[];
  if(!filled(question.id))missing.push('id');
  if(!en.question)missing.push('content.en.question');
  if(!en.choices)missing.push('content.en.choices');
  if(!en.explanation)missing.push('content.en.explanation');
  if(!ko.question)missing.push('content.ko.question');
  if(!ko.choices)missing.push('content.ko.choices');
  if(!ko.explanation)missing.push('content.ko.explanation');
  if(!filled(question.learningObjective))missing.push('learningObjective');
  if(!list(question.tags).length)missing.push('tags');
  if(!filled(question.source?.reference))missing.push('source.reference');
  if(!question.source?.pdfPage&&!question.source?.printedPage)missing.push('source.page');
  if(!filled(question.source?.translation)||question.source?.translation==='not-started')missing.push('source.translation');
  if(!filled(question.pedagogy?.conceptId))missing.push('pedagogy.conceptId');
  if(!list(question.terminology).length)missing.push('terminology');
  const reviewApproved=question.review?.status==='approved';
  const contentComplete=missing.filter(item=>item!=='source.translation').length===0;
  const authored=missing.length===0;
  const complete=authored&&reviewApproved;
  const skeleton=missing.length>=6&&(!en.question||!ko.question)&&!filled(question.source?.reference);
  return {
    id:text(question.id),
    skeleton,
    authored,
    contentComplete,
    reviewApproved,
    complete,
    missing,
    completionRate:Math.max(0,Math.round(((REQUIRED_AUTHORING_FIELDS-missing.length)/REQUIRED_AUTHORING_FIELDS)*100))
  };
}

export function evaluateGoldenAuthoringDocument(document={},file=''){
  const results=list(document.questions).map(evaluateGoldenAuthoringQuestion);
  const summary={
    questions:results.length,
    skeletons:results.filter(item=>item.skeleton).length,
    authored:results.filter(item=>item.authored).length,
    approved:results.filter(item=>item.reviewApproved).length,
    complete:results.filter(item=>item.complete).length,
    incomplete:results.filter(item=>!item.complete).length
  };
  summary.completionRate=summary.questions?Math.round((summary.complete/summary.questions)*100):0;
  return {
    file,
    datasetId:text(document.dataset?.id),
    batchId:text(document.dataset?.batchId),
    status:summary.complete===summary.questions&&summary.questions>0?'complete':summary.authored?'in-review':summary.skeletons===summary.questions&&summary.questions>0?'scaffold':'in-progress',
    valid:summary.skeletons===0,
    summary,
    results
  };
}

export function summarizeGoldenAuthoring(reports=[]){
  const summary=list(reports).reduce((acc,report)=>{
    for(const key of ['questions','skeletons','authored','approved','complete','incomplete'])acc[key]+=report.summary?.[key]||0;
    if(!report.valid)acc.filesWithSkeletons+=1;
    return acc;
  },{files:list(reports).length,filesWithSkeletons:0,questions:0,skeletons:0,authored:0,approved:0,complete:0,incomplete:0});
  summary.completionRate=summary.questions?Math.round((summary.complete/summary.questions)*100):0;
  return summary;
}
