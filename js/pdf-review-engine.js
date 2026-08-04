const clean=value=>String(value??'').trim();
const clone=value=>JSON.parse(JSON.stringify(value??{}));
const list=value=>Array.isArray(value)?value:[];

export const PDF_REVIEW_STORAGE_KEY='alp-pdf-review-v1';
export const IMPORT_HANDOFF_STORAGE_KEY='alp-import-handoff-v1';

export function normalizePdfReviewQuestion(question={}){
  const next=clone(question);
  next.id=clean(next.id);
  next.sourceNumber=next.sourceNumber!==null&&next.sourceNumber!==''&&Number.isFinite(Number(next.sourceNumber))?Number(next.sourceNumber):null;
  next.question={en:clean(next.question?.en),ko:clean(next.question?.ko)};
  next.choices=list(next.choices).map(choice=>({en:clean(choice?.en??choice),ko:clean(choice?.ko)}));
  while(next.choices.length<2)next.choices.push({en:'',ko:''});
  next.answer=next.answer!==null&&next.answer!==''&&Number.isInteger(Number(next.answer))?Number(next.answer):null;
  next.explanation={en:clean(next.explanation?.en),ko:clean(next.explanation?.ko)};
  next.source={...(next.source||{}),page:Number(next.source?.page)||null,evidencePending:!Number(next.source?.page)};
  next.review={...(next.review||{}),required:true,issues:list(next.review?.issues),confidence:Number(next.review?.confidence)||0};
  return next;
}

export function validatePdfReviewQuestion(question={}){
  const item=normalizePdfReviewQuestion(question);
  const issues=[];
  const warnings=[];
  if(!item.id)issues.push('id-missing');
  if(!item.question.en)issues.push('question-missing');
  if(item.choices.length<2||item.choices.some(choice=>!choice.en))issues.push('choices-incomplete');
  if(!Number.isInteger(item.answer)||item.answer<0||item.answer>=item.choices.length)issues.push('answer-unresolved');
  if(!item.source.page)issues.push('page-unresolved');
  if(!item.explanation.en)warnings.push('explanation-missing');
  return {valid:issues.length===0,issues,warnings,item};
}

export function updatePdfReviewQuestion(question={},patch={}){
  const next=normalizePdfReviewQuestion(question);
  for(const [path,value] of Object.entries(patch)){
    const parts=path.split('.');
    let target=next;
    for(const part of parts.slice(0,-1))target=target[part]||(target[part]={});
    target[parts.at(-1)]=value;
  }
  return normalizePdfReviewQuestion(next);
}

export function summarizePdfReview(questions=[]){
  return questions.reduce((summary,question)=>{
    const validation=validatePdfReviewQuestion(question);
    summary.total+=1;
    if(validation.valid)summary.ready+=1;else summary.review+=1;
    if(validation.issues.includes('answer-unresolved'))summary.unresolvedAnswers+=1;
    if(validation.issues.includes('page-unresolved'))summary.unresolvedPages+=1;
    summary.warnings+=validation.warnings.length;
    return summary;
  },{total:0,ready:0,review:0,unresolvedAnswers:0,unresolvedPages:0,warnings:0});
}

function normalizeDefaults(defaults={}){
  return {
    subjectId:clean(defaults.subjectId),
    chapterId:clean(defaults.chapterId),
    authority:clean(defaults.authority)||'PDF-IMPORT',
    learningObjectivePrefix:clean(defaults.learningObjectivePrefix),
    difficulty:Math.min(5,Math.max(1,Number(defaults.difficulty)||3)),
    tags:list(defaults.tags).map(clean).filter(Boolean),
    referencePrefix:clean(defaults.referencePrefix)
  };
}

export function validatePdfReviewDefaults(defaults={}){
  const value=normalizeDefaults(defaults);
  const issues=[];
  if(!value.subjectId)issues.push('subject-missing');
  if(!value.chapterId)issues.push('chapter-missing');
  if(!value.learningObjectivePrefix)issues.push('objective-prefix-missing');
  return {valid:issues.length===0,issues,value};
}

export function buildPdfImportQuestion(question,intake={},defaults={},index=0){
  const validation=validatePdfReviewQuestion(question);
  if(!validation.valid)throw new Error(`${validation.item.id||`row-${index+1}`}: ${validation.issues.join(', ')}`);
  const settings=validatePdfReviewDefaults(defaults);
  if(!settings.valid)throw new Error(settings.issues.join(', '));
  const item=validation.item;
  const source=intake.source||{};
  const bankId=clean(intake.target?.bankId)||'UNASSIGNED';
  const sequence=item.sourceNumber??index+1;
  const referenceBase=settings.value.referencePrefix||source.title||source.fileName||intake.intakeId||'PDF source';
  const parserIssues=list(item.review?.issues).filter(issue=>!['answer-unresolved','page-unresolved','question-missing','choices-incomplete'].includes(issue));
  return {
    id:item.id,
    bank:bankId,
    authority:settings.value.authority,
    subjectId:settings.value.subjectId,
    chapterId:settings.value.chapterId,
    learningObjective:`${settings.value.learningObjectivePrefix}.${String(sequence).padStart(3,'0')}`,
    difficulty:settings.value.difficulty,
    type:'single-choice',
    status:'draft',
    content:{
      en:{question:item.question.en,choices:item.choices.map(choice=>choice.en),explanation:item.explanation.en},
      ko:{question:item.question.ko,choices:item.choices.map(choice=>choice.ko),explanation:item.explanation.ko}
    },
    answer:{correctChoice:item.answer},
    tags:[...new Set(['pdf-import',...settings.value.tags])],
    terminology:[],
    pedagogy:{conceptId:'',reviewState:'imported-draft'},
    media:[],
    source:{
      type:'pdf-import',publisher:clean(source.publisher),edition:clean(source.edition),pdfPage:item.source.page,
      printedPage:null,originalNumber:String(item.sourceNumber??sequence),reference:`${referenceBase} p.${item.source.page}`,
      language:'en',translation:item.question.ko?'draft':'not-started',intakeId:clean(intake.intakeId),checksum:clean(source.checksum)
    },
    review:{required:true,status:'draft',reasons:[...new Set([...parserIssues,'Source verification required',...(item.question.ko?[]:['Translation required'])])]},
    revision:{version:1,updatedAt:new Date().toISOString().slice(0,10)}
  };
}

export function buildPdfImportContract({intake={},questions=[],defaults={},createdAt=new Date().toISOString()}={}){
  if(!intake?.intakeId)throw new Error('PDF Intake가 필요합니다.');
  const defaultsValidation=validatePdfReviewDefaults(defaults);
  if(!defaultsValidation.valid)throw new Error(defaultsValidation.issues.join(', '));
  const normalized=list(questions).map(normalizePdfReviewQuestion);
  if(!normalized.length)throw new Error('검수할 문항이 없습니다.');
  const invalid=normalized.map((question,index)=>({index,validation:validatePdfReviewQuestion(question)})).filter(row=>!row.validation.valid);
  if(invalid.length)throw new Error(`미해결 문항 ${invalid.length}개가 있습니다.`);
  const ids=new Set(),duplicates=new Set();
  for(const question of normalized){if(ids.has(question.id))duplicates.add(question.id);ids.add(question.id);}
  if(duplicates.size)throw new Error(`중복 문제 ID: ${[...duplicates].join(', ')}`);
  const source=intake.source||{};
  return {
    contractVersion:'1.0.0',
    source:{type:'pdf-review-handoff',intakeId:intake.intakeId,bankId:intake.target?.bankId||'UNASSIGNED',fileName:source.fileName||'',title:source.title||'',publisher:source.publisher||'',edition:source.edition||'',checksum:source.checksum||'',pageRange:source.pageRange||null},
    metadata:{generatedAt:createdAt,workflow:'pdf-intake-to-review-to-import-preview',reviewSummary:summarizePdfReview(normalized)},
    questions:normalized.map((question,index)=>buildPdfImportQuestion(question,intake,defaultsValidation.value,index))
  };
}

export function createImportHandoff(payload,{fileName='',createdAt=new Date().toISOString()}={}){
  if(!payload?.questions?.length)throw new Error('전달할 Import payload가 없습니다.');
  const safeName=(clean(fileName)||`${payload.source?.intakeId||'pdf-review'}-import.json`).replace(/[^A-Za-z0-9._-]+/g,'-');
  return {version:1,source:'pdf-review',createdAt,fileName:safeName.endsWith('.json')?safeName:`${safeName}.json`,payload};
}