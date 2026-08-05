const isObject=value=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value);
const clean=value=>String(value??'').trim();
const unique=values=>[...new Set((Array.isArray(values)?values:[]).map(clean).filter(Boolean))];

export const QUESTION_BANK_SCHEMA_VERSION='1.0.0';
export const QUESTION_BANK_SCHEMA_ID='alp-question-bank-v1';
export const QUESTION_PROFILES=Object.freeze({BANK:'bank',IMPORT:'import'});
export const QUESTION_STATUSES=Object.freeze(['active','draft','retired']);
export const QUESTION_TYPES=Object.freeze(['single-choice']);

export function normalizeCanonicalQuestion(question={}){
  const source=isObject(question)?question:{};
  const normalizeLocale=value=>{
    const locale=isObject(value)?value:{};
    return {...locale,question:clean(locale.question),choices:Array.isArray(locale.choices)?locale.choices.map(clean):[],explanation:clean(locale.explanation)};
  };
  return {
    ...source,
    id:clean(source.id),bank:clean(source.bank),authority:clean(source.authority),subjectId:clean(source.subjectId),chapterId:clean(source.chapterId),learningObjective:clean(source.learningObjective),
    difficulty:Number.isInteger(source.difficulty)?source.difficulty:Number(source.difficulty),type:clean(source.type)||'single-choice',status:clean(source.status)||'draft',
    content:{...(isObject(source.content)?source.content:{}),en:normalizeLocale(source.content?.en),ko:normalizeLocale(source.content?.ko)},
    answer:{...(isObject(source.answer)?source.answer:{}),correctChoice:Number.isInteger(source.answer?.correctChoice)?source.answer.correctChoice:Number(source.answer?.correctChoice)},
    tags:unique(source.tags),source:isObject(source.source)?{...source.source}:{},revision:isObject(source.revision)?{...source.revision}:{}
  };
}

function validateLocale(question,lang,{required}){
  const errors=[];const content=question.content?.[lang];const label=`content.${lang}`;
  const present=Boolean(clean(content?.question)||content?.choices?.length||clean(content?.explanation));
  if(!present&&!required)return {errors,present:false,choiceCount:null};
  const choices=Array.isArray(content?.choices)?content.choices:[];
  if(!clean(content?.question))errors.push(`${label}.question`);
  if(choices.length<3||choices.length>4||choices.some(choice=>!clean(choice)))errors.push(`${label}.choices`);
  if(required&&!clean(content?.explanation))errors.push(`${label}.explanation`);
  return {errors,present:true,choiceCount:choices.length};
}

export function validateCanonicalQuestion(value,{profile=QUESTION_PROFILES.BANK,label='question'}={}){
  const question=normalizeCanonicalQuestion(value);const errors=[];const warnings=[];
  if(!isObject(value))return {valid:false,question,errors:[`${label}: 문제 객체가 아닙니다.`],warnings,choiceCount:null};
  if(!question.id)errors.push(`${label}: 문제 ID가 없습니다.`);
  else if(/\s/.test(question.id))warnings.push(`${label}: 문제 ID에 공백이 포함되어 있습니다.`);
  if(!question.subjectId)errors.push(`${label}: subjectId가 없습니다.`);
  if(!question.chapterId)errors.push(`${label}: chapterId가 없습니다.`);
  if(!QUESTION_TYPES.includes(question.type))errors.push(`${label}: 지원하지 않는 문제 유형입니다.`);
  if(profile===QUESTION_PROFILES.BANK){
    if(!Number.isInteger(question.difficulty)||question.difficulty<1||question.difficulty>5)errors.push(`${label}: difficulty는 1~5 정수여야 합니다.`);
    if(!QUESTION_STATUSES.includes(question.status))errors.push(`${label}: status는 active, draft 또는 retired여야 합니다.`);
  }
  const en=validateLocale(question,'en',{required:profile===QUESTION_PROFILES.BANK});
  const ko=validateLocale(question,'ko',{required:profile===QUESTION_PROFILES.BANK});
  if(profile===QUESTION_PROFILES.IMPORT&&!en.present&&!ko.present)errors.push(`${label}: 한국어 또는 영어 질문이 필요합니다.`);
  for(const issue of [...en.errors,...ko.errors])errors.push(`${label}: ${issue} 형식이 올바르지 않습니다.`);
  const counts=[en.choiceCount,ko.choiceCount].filter(Number.isInteger);
  if(counts.length>1&&new Set(counts).size>1)errors.push(`${label}: 영문과 한글 보기 수가 다릅니다.`);
  const choiceCount=counts[0]??null;const answer=question.answer?.correctChoice;
  if(!Number.isInteger(answer))errors.push(`${label}: correctChoice 정수가 필요합니다.`);
  else if(choiceCount!==null&&(answer<0||answer>=choiceCount))errors.push(`${label}: correctChoice가 보기 범위를 벗어났습니다.`);
  if(!question.learningObjective)warnings.push(`${label}: learningObjective가 없습니다.`);
  if(!clean(question.source?.reference))warnings.push(`${label}: source.reference가 없습니다.`);
  return {valid:errors.length===0,question,errors,warnings,choiceCount};
}

export function validateQuestionBank(value,{profile=QUESTION_PROFILES.BANK}={}){
  const bank=isObject(value)?value:{};const errors=[];const warnings=[];
  if(bank.schemaVersion!==QUESTION_BANK_SCHEMA_VERSION)errors.push(`Unsupported schemaVersion: ${bank.schemaVersion??'missing'}`);
  if(!isObject(bank.dataset)||!clean(bank.dataset.id))warnings.push('dataset.id is missing');
  const subjects=Array.isArray(bank.subjects)?bank.subjects:[];const chapters=Array.isArray(bank.chapters)?bank.chapters:[];const questions=Array.isArray(bank.questions)?bank.questions:[];
  if(!Array.isArray(bank.subjects))errors.push('subjects must be an array');
  if(!Array.isArray(bank.chapters))errors.push('chapters must be an array');
  if(!Array.isArray(bank.questions))errors.push('questions must be an array');
  const subjectMap=new Map();subjects.forEach((subject,index)=>{const id=clean(subject?.id);if(!id)errors.push(`subjects[${index}]: id`);else if(subjectMap.has(id))errors.push(`subjects[${index}] (${id}): duplicate id`);else subjectMap.set(id,subject)});
  const chapterMap=new Map();chapters.forEach((chapter,index)=>{const id=clean(chapter?.id),subjectId=clean(chapter?.subjectId);if(!id)errors.push(`chapters[${index}]: id`);else if(chapterMap.has(id))errors.push(`chapters[${index}] (${id}): duplicate id`);else chapterMap.set(id,chapter);if(!subjectMap.has(subjectId))errors.push(`chapters[${index}] (${id||'unknown'}): subjectId`)});
  const ids=new Set();const questionResults=[];questions.forEach((raw,index)=>{
    const label=`questions[${index}] (${clean(raw?.id)||'unknown'})`;const result=validateCanonicalQuestion(raw,{profile,label});const localErrors=[...result.errors];
    if(result.question.id&&ids.has(result.question.id))localErrors.push(`${label}: duplicate id`);else if(result.question.id)ids.add(result.question.id);
    if(result.question.subjectId&&!subjectMap.has(result.question.subjectId))localErrors.push(`${label}: subjectId`);
    const chapter=chapterMap.get(result.question.chapterId);if(result.question.chapterId&&(!chapter||clean(chapter.subjectId)!==result.question.subjectId))localErrors.push(`${label}: chapterId`);
    questionResults.push({...result,valid:localErrors.length===0,errors:localErrors,index});errors.push(...localErrors);warnings.push(...result.warnings);
  });
  return {valid:errors.length===0,errors,warnings,questionResults,counts:{subjects:subjects.length,chapters:chapters.length,questions:questions.length,active:questionResults.filter(row=>row.valid&&row.question.status==='active').length}};
}

export function assertQuestionBank(bank,options){const result=validateQuestionBank(bank,options);if(!result.valid){const error=new Error(result.errors[0]||'Invalid question bank');error.validation=result;throw error}return result}
export function createQuestionLookup(bank){return new Map((bank?.questions||[]).map(question=>[question.id,question]))}
export function estimateSerializedBytes(value){return new TextEncoder().encode(JSON.stringify(value)).byteLength}
export function chunkQuestionBank(bank,{maxQuestions=1000}={}){
  const limit=Math.max(1,Math.floor(Number(maxQuestions)||1000)),questions=Array.isArray(bank?.questions)?bank.questions:[];const chunks=[];
  for(let offset=0;offset<questions.length;offset+=limit)chunks.push({schemaVersion:QUESTION_BANK_SCHEMA_VERSION,dataset:{...bank.dataset,chunk:{index:chunks.length+1,offset,count:Math.min(limit,questions.length-offset),total:questions.length}},subjects:bank.subjects||[],chapters:bank.chapters||[],questions:questions.slice(offset,offset+limit)});
  return chunks;
}
