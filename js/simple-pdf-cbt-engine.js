const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
const clone=value=>JSON.parse(JSON.stringify(value));
const today=value=>String(value||new Date().toISOString()).slice(0,10);

export const SIMPLE_PDF_IMPORT_KEY='alp-simple-pdf-import-v1';
export const SIMPLE_PDF_LANGUAGE_MODES=Object.freeze(['auto','en','ko']);

export function slugifyQuestionBankTitle(value){
  const ascii=clean(value).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9가-힣]+/g,'-').replace(/^-+|-+$/g,'');
  return (ascii||`pdf-bank-${today().replaceAll('-','')}`).slice(0,80);
}

export function detectPdfTextLanguage(value){
  const text=String(value??'');
  const korean=(text.match(/[가-힣]/g)||[]).length;
  const latin=(text.match(/[A-Za-z]/g)||[]).length;
  if(korean===0&&latin===0)return {language:'unknown',korean,latin,confidence:0};
  const total=korean+latin;
  const language=korean/total>=0.18?'ko':'en';
  const confidence=Math.round(Math.max(korean,latin)/total*100);
  return {language,korean,latin,confidence};
}

function localeFromParsed(question,language){
  const source=language==='ko'?'ko':'en';
  return {
    question:clean(question?.question?.[source]||question?.question?.en||question?.question?.ko),
    choices:(Array.isArray(question?.choices)?question.choices:[]).map(choice=>clean(choice?.[source]||choice?.en||choice?.ko)),
    explanation:clean(question?.explanation?.[source]||question?.explanation?.en||question?.explanation?.ko)
  };
}

export function normalizeSimpleReviewQuestion(question,index,{sourceLanguage='en'}={}){
  const source=sourceLanguage==='ko'?'ko':'en';
  const original=localeFromParsed(question,source);
  const translated=source==='en'?{
    question:clean(question?.question?.ko),
    choices:(Array.isArray(question?.choices)?question.choices:[]).map(choice=>clean(choice?.ko)),
    explanation:clean(question?.explanation?.ko)
  }:clone(original);
  return {
    id:clean(question?.id)||`PDF-Q-${String(index+1).padStart(3,'0')}`,
    sourceLanguage:source,
    sourceNumber:Number.isInteger(question?.sourceNumber)?question.sourceNumber:null,
    page:Number.isInteger(question?.source?.page)?question.source.page:null,
    original,
    translated,
    answer:Number.isInteger(question?.answer)?question.answer:null,
    parserIssues:Array.isArray(question?.review?.issues)?[...question.review.issues]:[]
  };
}

export function simpleQuestionIssues(question,{requireTranslation=true}={}){
  const issues=[];
  const source=question?.original||{};
  const choices=Array.isArray(source.choices)?source.choices:[];
  if(!clean(source.question))issues.push('문제 내용이 없습니다.');
  if(choices.length<3||choices.length>4||choices.some(choice=>!clean(choice)))issues.push('보기는 3개 또는 4개가 필요합니다.');
  if(!Number.isInteger(question?.answer)||question.answer<0||question.answer>=choices.length)issues.push('정답을 선택해야 합니다.');
  if(question?.sourceLanguage==='en'&&requireTranslation){
    const ko=question?.translated||{};
    if(!clean(ko.question))issues.push('한글 문제 번역이 필요합니다.');
    if(!Array.isArray(ko.choices)||ko.choices.length!==choices.length||ko.choices.some(choice=>!clean(choice)))issues.push('한글 보기 번역이 필요합니다.');
    if(clean(source.explanation)&&!clean(ko.explanation))issues.push('한글 해설 번역이 필요합니다.');
  }
  return issues;
}

export function summarizeSimpleReview(questions=[]){
  const rows=questions.map(question=>simpleQuestionIssues(question));
  return {
    total:questions.length,
    ready:rows.filter(issues=>issues.length===0).length,
    review:rows.filter(issues=>issues.length>0).length,
    unresolvedAnswers:questions.filter(question=>!Number.isInteger(question.answer)).length,
    translationPending:questions.filter(question=>question.sourceLanguage==='en'&&simpleQuestionIssues(question).some(issue=>issue.includes('번역'))).length
  };
}

function localizedTitle(title,sourceLanguage){
  return sourceLanguage==='ko'?{ko:title,en:title}:{en:title,ko:title};
}

export function buildSimpleQuestionBank({title,sourceFile='',checksum='',sourceLanguage='ko',questions=[],createdAt=new Date().toISOString()}={}){
  const name=clean(title);
  if(!name)throw new Error('문제은행 제목이 필요합니다.');
  if(!questions.length)throw new Error('저장할 문제가 없습니다.');
  const summary=summarizeSimpleReview(questions);
  if(summary.review){const error=new Error(`검수가 필요한 문제가 ${summary.review}개 있습니다.`);error.summary=summary;throw error;}
  const datasetId=slugifyQuestionBankTitle(name);
  const subjectId=`${datasetId}-GENERAL`;
  const chapterId=`${datasetId}-ALL`;
  const updatedAt=today(createdAt);
  const canonicalQuestions=questions.map((row,index)=>{
    const en=row.sourceLanguage==='en'?row.original:row.original;
    const ko=row.sourceLanguage==='en'?row.translated:row.original;
    return {
      id:`${datasetId}-Q-${String(index+1).padStart(4,'0')}`,
      bank:datasetId,
      authority:'User PDF',
      subjectId,
      chapterId,
      learningObjective:`${name} 문제 풀이`,
      difficulty:3,
      type:'single-choice',
      status:'active',
      content:{
        en:{question:clean(en.question),choices:en.choices.map(clean),explanation:clean(en.explanation)||'No explanation provided.'},
        ko:{question:clean(ko.question),choices:ko.choices.map(clean),explanation:clean(ko.explanation)||'해설이 제공되지 않았습니다.'}
      },
      answer:{correctChoice:row.answer},
      tags:['pdf-import'],
      source:{reference:`${sourceFile||name}${row.page?` p.${row.page}`:''}`,fileName:sourceFile||null,checksum:checksum||null,page:row.page},
      revision:{version:1,updatedAt}
    };
  });
  return {
    schemaVersion:'1.0.0',
    dataset:{
      id:datasetId,
      title:localizedTitle(name,sourceLanguage),
      updatedAt,
      version:'1.0.0',
      languageMode:sourceLanguage==='ko'?'ko':'bilingual',
      source:{type:'pdf',fileName:sourceFile||null,checksum:checksum||null}
    },
    subjects:[{id:subjectId,name:sourceLanguage==='ko'?{ko:'전체 문제',en:'전체 문제'}:{en:'All Questions',ko:'전체 문제'},order:1}],
    chapters:[{id:chapterId,subjectId,name:sourceLanguage==='ko'?{ko:'전체 문제',en:'전체 문제'}:{en:'All Questions',ko:'전체 문제'},order:1}],
    questions:canonicalQuestions
  };
}
