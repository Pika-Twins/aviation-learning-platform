const text=value=>String(value??'').trim();
const list=value=>Array.isArray(value)?value:[];
const clone=value=>JSON.parse(JSON.stringify(value??{}));

export function normalizeStudioQuestion(question={}){
  const next=clone(question);
  next.content=next.content||{};
  for(const language of ['en','ko']){
    next.content[language]=next.content[language]||{};
    next.content[language].question=text(next.content[language].question);
    next.content[language].explanation=text(next.content[language].explanation);
    next.content[language].choices=list(next.content[language].choices).slice(0,4);
    while(next.content[language].choices.length<3)next.content[language].choices.push('');
  }
  next.answer=next.answer||{correctChoice:0};
  next.source=next.source||{};
  next.pedagogy=next.pedagogy||{};
  next.tags=list(next.tags);
  next.terminology=[...new Set(list(next.terminology).map(text).filter(Boolean))];
  next.media=list(next.media);
  next.review=next.review||{required:true,status:'draft',reasons:[]};
  next.revision=next.revision||{version:1};
  return next;
}

export function validateStudioQuestion(question={}){
  const q=normalizeStudioQuestion(question);
  const checks=[];
  const add=(key,label,valid)=>checks.push({key,label,valid:Boolean(valid)});
  for(const language of ['en','ko']){
    const label=language==='en'?'영문':'한글';
    add(`content.${language}.question`,`${label} 질문`,q.content[language].question);
    add(`content.${language}.choices`,`${label} 보기`,q.content[language].choices.length>=3&&q.content[language].choices.every(text));
    add(`content.${language}.explanation`,`${label} 해설`,q.content[language].explanation);
  }
  add('answer.correctChoice','정답',Number.isInteger(Number(q.answer.correctChoice))&&Number(q.answer.correctChoice)>=0&&Number(q.answer.correctChoice)<q.content.en.choices.length);
  add('learningObjective','학습목표',q.learningObjective);
  add('source.reference','출처 Reference',q.source.reference);
  add('source.page','원본 페이지',q.source.pdfPage||q.source.printedPage);
  add('source.translation','번역 상태',q.source.translation&&q.source.translation!=='not-started');
  add('pedagogy.conceptId','Concept',q.pedagogy.conceptId);
  add('terminology','Terminology',q.terminology.length);
  const passed=checks.filter(item=>item.valid).length;
  return {valid:passed===checks.length,passed,total:checks.length,completionRate:Math.round((passed/checks.length)*100),checks,missing:checks.filter(item=>!item.valid).map(item=>item.key)};
}

export function applyStudioPatch(question={},patch={}){
  const next=normalizeStudioQuestion(question);
  for(const [path,value] of Object.entries(patch)){
    const parts=path.split('.');
    let target=next;
    for(const part of parts.slice(0,-1))target=target[part]||(target[part]={});
    target[parts.at(-1)]=value;
  }
  next.revision.version=Number(next.revision.version||0)+1;
  next.revision.updatedAt=new Date().toISOString().slice(0,10);
  return normalizeStudioQuestion(next);
}

export function replaceQuestionInDataset(document={},question={}){
  const next=clone(document);
  next.questions=list(next.questions);
  const index=next.questions.findIndex(item=>item?.id===question?.id);
  if(index<0)throw new Error(`Question not found: ${question?.id||'(empty)'}`);
  next.questions[index]=normalizeStudioQuestion(question);
  if(next.dataset)next.dataset.updatedAt=new Date().toISOString().slice(0,10);
  return next;
}
