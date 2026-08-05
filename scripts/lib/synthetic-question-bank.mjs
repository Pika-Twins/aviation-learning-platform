import {QUESTION_BANK_SCHEMA_VERSION} from '../../js/question-bank-schema.js';

const pad=(value,size=5)=>String(value).padStart(size,'0');
export function createSyntheticQuestionBank(questionCount,{subjectCount=10,chaptersPerSubject=10}={}){
  const count=Math.max(0,Math.floor(Number(questionCount)||0));
  const subjects=Array.from({length:subjectCount},(_,index)=>({id:`S${pad(index+1,2)}`,name:{en:`Synthetic Subject ${index+1}`,ko:`가상 과목 ${index+1}`},order:(index+1)*10}));
  const chapters=subjects.flatMap((subject,subjectIndex)=>Array.from({length:chaptersPerSubject},(_,chapterIndex)=>({id:`${subject.id}-C${pad(chapterIndex+1,2)}`,subjectId:subject.id,name:{en:`Synthetic Chapter ${subjectIndex+1}-${chapterIndex+1}`,ko:`가상 챕터 ${subjectIndex+1}-${chapterIndex+1}`},order:(chapterIndex+1)*10})));
  const questions=Array.from({length:count},(_,index)=>{
    const subjectIndex=index%subjectCount,chapterIndex=Math.floor(index/subjectCount)%chaptersPerSubject,subject=subjects[subjectIndex],chapter=chapters[subjectIndex*chaptersPerSubject+chapterIndex],number=index+1;
    return {id:`SYN-${pad(number)}`,bank:'SYNTHETIC',authority:'ALP',subjectId:subject.id,chapterId:chapter.id,learningObjective:`${subject.id}.${chapterIndex+1}.${number}`,difficulty:number%5+1,type:'single-choice',status:'active',content:{en:{question:`Synthetic aviation question ${number} about deterministic scale validation?`,choices:[`Correct option ${number}`,`Distractor A ${number}`,`Distractor B ${number}`,`Distractor C ${number}`],explanation:`Synthetic explanation ${number} confirms deterministic Local Edition processing.`},ko:{question:`대용량 검증을 위한 가상 항공 문제 ${number}의 정답은 무엇인가?`,choices:[`정답 ${number}`,`오답 A ${number}`,`오답 B ${number}`,`오답 C ${number}`],explanation:`가상 해설 ${number}은 Local Edition 처리 결과를 검증한다.`}},answer:{correctChoice:0},tags:['synthetic','scale',subject.id.toLowerCase()],source:{type:'synthetic',reference:'ALP Local Edition scale fixture'},revision:{version:1,updatedAt:'2026-08-05'}};
  });
  return {schemaVersion:QUESTION_BANK_SCHEMA_VERSION,dataset:{id:`alp-synthetic-${count}`,title:{en:`ALP Synthetic ${count}`,ko:`ALP 가상 ${count}문제`},authority:'ALP',license:'Generated test data only',updatedAt:'2026-08-05'},subjects,chapters,questions};
}

export function createSyntheticLearningState(bank){
  const answers={};const wrong=[];const favorites=[];const flags=[];
  for(const [index,question] of bank.questions.entries()){
    const correct=index%4!==0;answers[question.id]={correct,selected:correct?0:1,bankId:bank.dataset.id,topic:question.chapterId,durationMs:1500+index%500,answeredAt:'2026-08-05T00:00:00.000Z'};
    if(!correct)wrong.push(question.id);if(index%20===0)favorites.push(question.id);if(index%37===0)flags.push(question.id);
  }
  return {version:2,answers,wrong,favorites,flags,sessions:[],resume:{},updatedAt:'2026-08-05T00:00:00.000Z'};
}

const positiveInteger=(value,fallback)=>{const parsed=Math.floor(Number(value));return Number.isFinite(parsed)&&parsed>0?parsed:fallback};
export const SYNTHETIC_BANK_DEFAULTS=Object.freeze({questionCount:1000,subjectCount:10,chaptersPerSubject:10,updatedAt:'2026-08-05',datasetId:'alp-synthetic-scale'});

export function syntheticQuestionStatus(index){
  if(index>0&&index%211===0)return 'retired';
  if(index>0&&index%137===0)return 'draft';
  return 'active';
}

export function generateSyntheticQuestionBank(options={}){
  const questionCount=positiveInteger(options.questionCount,SYNTHETIC_BANK_DEFAULTS.questionCount);
  const subjectCount=Math.min(questionCount,positiveInteger(options.subjectCount,SYNTHETIC_BANK_DEFAULTS.subjectCount));
  const chaptersPerSubject=positiveInteger(options.chaptersPerSubject,SYNTHETIC_BANK_DEFAULTS.chaptersPerSubject);
  const updatedAt=String(options.updatedAt||SYNTHETIC_BANK_DEFAULTS.updatedAt);
  const datasetId=String(options.datasetId||`${SYNTHETIC_BANK_DEFAULTS.datasetId}-${questionCount}`);
  const subjects=Array.from({length:subjectCount},(_,index)=>{const number=index+1,id=`S${pad(number,2)}`;return {id,name:{en:`Synthetic Subject ${number}`,ko:`합성 과목 ${number}`},order:number*10};});
  const chapters=subjects.flatMap((subject,subjectIndex)=>Array.from({length:chaptersPerSubject},(_,chapterIndex)=>{const number=chapterIndex+1;return {id:`${subject.id}-C${pad(number,2)}`,subjectId:subject.id,name:{en:`Synthetic Chapter ${subjectIndex+1}-${number}`,ko:`합성 챕터 ${subjectIndex+1}-${number}`},order:number*10};}));
  const questions=Array.from({length:questionCount},(_,index)=>{
    const number=index+1,subjectIndex=index%subjectCount,chapterIndex=Math.floor(index/subjectCount)%chaptersPerSubject;
    const subject=subjects[subjectIndex],chapterId=`${subject.id}-C${pad(chapterIndex+1,2)}`,difficulty=index%5+1,correctChoice=index%4;
    const media=index%20===0?[{type:'figure',assetId:`synthetic-figure-${pad(Math.floor(index/20)+1,4)}`,status:'available'}]:[];
    return {id:`SYN-${pad(number,6)}`,bank:'SYNTHETIC',authority:'ALP-SCALE-VALIDATION',subjectId:subject.id,chapterId,learningObjective:`SCALE.${pad(subjectIndex+1,2)}.${pad(chapterIndex+1,2)}.${pad(number,6)}`,difficulty,type:'single-choice',status:syntheticQuestionStatus(index),content:{en:{question:`Synthetic aviation question ${number} for deterministic scale validation.`,choices:[`Option A ${number}`,`Option B ${number}`,`Option C ${number}`,`Option D ${number}`],explanation:`Deterministic explanation for synthetic question ${number}.`},ko:{question:`결정적 규모 검증용 합성 항공 문제 ${number}번입니다.`,choices:[`보기 A ${number}`,`보기 B ${number}`,`보기 C ${number}`,`보기 D ${number}`],explanation:`합성 문제 ${number}번의 결정적 해설입니다.`}},answer:{correctChoice},tags:['synthetic-scale',`scale-group-${pad(index%20+1,2)}`,`difficulty-${difficulty}`],...(media.length?{media}:{}),source:{type:'synthetic',reference:`ALP deterministic scale fixture ${number}`},revision:{version:1,updatedAt}};
  });
  return {schemaVersion:QUESTION_BANK_SCHEMA_VERSION,dataset:{id:datasetId,title:{en:`ALP Synthetic Scale Bank ${questionCount}`,ko:`ALP 합성 규모 검증 문제은행 ${questionCount}`},authority:'ALP',license:'Generated test data only',updatedAt},subjects,chapters,questions};
}

export function summarizeSyntheticBank(bank){
  const questions=Array.isArray(bank?.questions)?bank.questions:[];
  return {datasetId:bank?.dataset?.id||null,questions:questions.length,active:questions.filter(question=>question.status==='active').length,draft:questions.filter(question=>question.status==='draft').length,retired:questions.filter(question=>question.status==='retired').length,mediaLinked:questions.filter(question=>Array.isArray(question.media)&&question.media.length).length,subjects:Array.isArray(bank?.subjects)?bank.subjects.length:0,chapters:Array.isArray(bank?.chapters)?bank.chapters.length:0};
}
