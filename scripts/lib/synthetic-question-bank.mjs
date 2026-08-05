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
